-- Quick Delve server check (1.0 CP6, docs/design/quick-delve.md "Leaderboard"). Until now submit_bounty took any
-- time a signed-in player sent. From here only the Edge Function quick-delve (server/quick-delve.ts) posts times: it
-- replays the run from its inputs (sim/quickcheck.ts) and calls submit_bounty_checked with the project's secret key.
-- Boards show checked times only, so times posted before this (unchecked) drop off today's board.

alter table public.bounty_bests add column if not exists checked boolean not null default false;

-- Ranks count checked times only.
create or replace function public.bounty_rank(p_user uuid, p_day int, p_tier int)
returns int
language sql stable security definer set search_path = ''
as $$
  select r from (
    select user_id, rank() over (order by seconds asc, updated_at asc)::int as r
      from public.bounty_bests where day = p_day and tier = p_tier and checked
  ) t where user_id = p_user;
$$;

-- The old entry point: clients from before the check get a clear no instead of an unchecked time on the board.
create or replace function public.submit_bounty(
  p_day int, p_tier int, p_dungeon text, p_cls text, p_seconds int, p_name text default 'A hero'
)
returns json
language plpgsql security definer set search_path = ''
as $$
begin
  return json_build_object('ok', false, 'reason', 'needs_check');
end;
$$;

-- What the quick-delve function calls after a replayed win: the same rules as migration 0006's submit_bounty
-- (today only, 40-1,800 s, one post a minute, best time kept), for the player the function signed in as.
create or replace function public.submit_bounty_checked(
  p_user uuid, p_day int, p_tier int, p_dungeon text, p_cls text, p_seconds int, p_name text default 'A hero'
)
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  today int  := public.bounty_day_now();
  prev  public.bounty_bests;
  last  timestamptz;
  nm    text;
begin
  if p_user is null then
    return json_build_object('ok', false, 'reason', 'bad_input');
  end if;
  if p_day is null or not (p_day = today or (p_day = today - 1 and now() < (today::bigint * 86400 + 1800) * interval '1 second' + timestamptz 'epoch')) then
    return json_build_object('ok', false, 'reason', 'wrong_day');
  end if;
  if p_dungeon !~ '^[a-z]{2,24}$' or p_cls not in ('emberwright', 'duskblade', 'bulwark', 'lumen', 'slagbinder')
     or coalesce(p_tier, 0) < 1 or p_tier > 99 then
    return json_build_object('ok', false, 'reason', 'bad_input');
  end if;
  if coalesce(p_seconds, 0) < 40 or p_seconds > 1800 then
    return json_build_object('ok', false, 'reason', 'bad_input');
  end if;
  nm := left(btrim(regexp_replace(coalesce(p_name, ''), '[^[:alnum:] ''.-]', '', 'g')), 40);
  if nm = '' then nm := 'A hero'; end if;

  perform 1 from public.bounty_bests where user_id = p_user for update;
  select max(updated_at) into last from public.bounty_bests where user_id = p_user;
  if last is not null and last > now() - interval '60 seconds' then
    return json_build_object('ok', false, 'reason', 'too_soon');
  end if;

  select * into prev from public.bounty_bests where user_id = p_user and day = p_day and tier = p_tier;
  if not found then
    insert into public.bounty_bests (user_id, day, tier, dungeon, cls, name, seconds, checked)
    values (p_user, p_day, p_tier, p_dungeon, p_cls, nm, p_seconds, true);
  elsif not prev.checked or p_seconds < prev.seconds then
    -- An unchecked time from before this migration never stands against a checked one.
    update public.bounty_bests
       set dungeon = p_dungeon, cls = p_cls, name = nm, seconds = p_seconds, runs = prev.runs + 1, updated_at = now(), checked = true
     where user_id = p_user and day = p_day and tier = p_tier;
  else
    update public.bounty_bests set runs = prev.runs + 1, updated_at = now()
     where user_id = p_user and day = p_day and tier = p_tier;
    return json_build_object('ok', true, 'best', false, 'seconds', prev.seconds,
      'rank', public.bounty_rank(p_user, p_day, p_tier));
  end if;
  return json_build_object('ok', true, 'best', true, 'seconds', p_seconds,
    'rank', public.bounty_rank(p_user, p_day, p_tier));
end;
$$;

-- The fastest N for a day and tier (today by default), plus the caller's own row and rank: checked times only.
create or replace function public.top_bounty(p_tier int, p_limit int default 5, p_day int default null)
returns json
language plpgsql stable security definer set search_path = ''
as $$
declare
  d    int := coalesce(p_day, public.bounty_day_now());
  top  json;
  mine json;
begin
  select coalesce(json_agg(row_to_json(t)), '[]'::json) into top from (
    select rank() over (order by seconds asc, updated_at asc)::int as rank, name, cls, seconds
      from public.bounty_bests where day = d and tier = p_tier and checked
     order by seconds asc, updated_at asc
     limit greatest(1, least(coalesce(p_limit, 5), 50))
  ) t;
  if auth.uid() is not null then
    select json_build_object('rank', public.bounty_rank(auth.uid(), d, p_tier), 'name', name, 'cls', cls, 'seconds', seconds)
      into mine from public.bounty_bests where user_id = auth.uid() and day = d and tier = p_tier and checked;
  end if;
  return json_build_object('day', d, 'tier', p_tier, 'top', top, 'me', mine);
end;
$$;

revoke all on function public.bounty_rank(uuid, int, int) from public, anon, authenticated;
revoke all on function public.submit_bounty_checked(uuid, int, int, text, text, int, text) from public, anon, authenticated;
grant execute on function public.submit_bounty_checked(uuid, int, int, text, text, int, text) to service_role;
revoke all on function public.top_bounty(int, int, int) from public;
grant execute on function public.top_bounty(int, int, int) to anon, authenticated;
