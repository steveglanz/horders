-- Play event log (1.0 CP2, engineering queue item 4; spec docs/design/event-log.md).
-- Anonymous play stats: which place and tier a delve was, how long fights took, how runs
-- ended, which in-run picks were taken. Rows carry only the anonymous auth id the game
-- already makes for cloud saves. No name, email, device id, advertising id, IP address,
-- location or free text: the table has no column for any of them.
--
-- Players can't read the table, not even their own rows. Writes go through log_events(),
-- which takes the user id from the sign-in token, never from the client. Rows are kept
-- 13 months (prune_play_events, run daily by pg_cron when it is on), and Delete my account
-- removes a player's rows at once.

create table public.play_events (
  id       bigint generated always as identity primary key,
  user_id  uuid not null references auth.users (id) on delete cascade,
  session  uuid not null,
  event    text not null check (event in ('app_open','tutorial_step','run_start','fight_end','run_end','draft_pick',
                                         'ability_option','system_seen','quit_mid_run','offer_viewed','purchase','session_end')),
  build    text not null check (length(build) <= 16),
  platform text not null check (platform in ('web','ios','android')),
  data     jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 1024),
  at       timestamptz not null default now()
);
create index play_events_event_at on public.play_events (event, at);
-- The daily cap in log_events and the Delete my account delete look rows up by player.
create index play_events_user_at on public.play_events (user_id, at);

alter table public.play_events enable row level security;
revoke all on public.play_events from anon, authenticated;
-- No policies: only the functions below and the project owner (dashboard) touch the table.

-- Up to 50 events a call, at most 2,000 rows per player a day (a broken client can't fill the
-- free tier). Events with an unknown name or bad fields are dropped, never the whole batch.
create or replace function public.log_events(p_events jsonb)
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  today int;
  room int;
  kept int := 0;
begin
  if uid is null then
    raise exception 'sign in first' using errcode = '28000';
  end if;
  if p_events is null or jsonb_typeof(p_events) <> 'array' then
    return json_build_object('ok', false, 'reason', 'bad_input');
  end if;
  select count(*) into today from public.play_events where user_id = uid and at > now() - interval '1 day';
  room := greatest(0, 2000 - today);
  if room = 0 then
    return json_build_object('ok', true, 'kept', 0, 'capped', true);
  end if;
  insert into public.play_events (user_id, session, event, build, platform, data)
  select uid, (e->>'session')::uuid, e->>'event', e->>'build', e->>'platform', coalesce(e->'data', '{}'::jsonb)
  from (
    select e, i from jsonb_array_elements(p_events) with ordinality as t(e, i)
    where i <= 50 and jsonb_typeof(e) = 'object'
  ) as batch
  where e->>'event' in ('app_open','tutorial_step','run_start','fight_end','run_end','draft_pick',
                        'ability_option','system_seen','quit_mid_run','offer_viewed','purchase','session_end')
    and coalesce(e->>'session', '') ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    and length(coalesce(e->>'build', '')) between 1 and 16
    and e->>'platform' in ('web','ios','android')
    and (e->'data' is null or (jsonb_typeof(e->'data') = 'object' and pg_column_size(e->'data') <= 1024))
  order by i
  limit room;
  get diagnostics kept = row_count;
  return json_build_object('ok', true, 'kept', kept);
end;
$$;

revoke all on function public.log_events(jsonb) from public, anon;
grant execute on function public.log_events(jsonb) to authenticated;

-- 13 months, then deleted. Owner only (pg_cron, or a manual `select public.prune_play_events();`).
create or replace function public.prune_play_events()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  n int;
begin
  delete from public.play_events where at < now() - interval '13 months';
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.prune_play_events() from public, anon, authenticated;

-- Daily at 03:17 UTC. Supabase offers pg_cron on every plan; if it can't be turned on here,
-- the notice says so and the weekly manual run above stands in (engineering brief).
do $$
begin
  create extension if not exists pg_cron with schema pg_catalog;
  perform cron.schedule('prune-play-events', '17 3 * * *', 'select public.prune_play_events()');
exception when others then
  raise notice 'pg_cron not available (%), run select public.prune_play_events(); weekly instead', sqlerrm;
end;
$$;

-- Delete my account (0008, links since 0009) now also clears the play events.
create or replace function public.delete_my_account()
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'sign in first' using errcode = '28000';
  end if;
  delete from public.play_events  where user_id = uid;
  delete from public.save_links   where user_id = uid or owner_id = uid;
  delete from public.link_codes   where owner_id = uid;
  delete from public.hero_saves   where user_id = uid;
  delete from public.boss_strikes where user_id = uid;
  delete from public.key_bests    where user_id = uid;
  delete from public.bounty_bests where user_id = uid;
  delete from auth.users where id = uid;
  return json_build_object('ok', true);
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
