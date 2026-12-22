-- Checked world boss and Key credit, part 1 (security batch S step 7, docs/design/security.md H3 + H4). NOT APPLIED:
-- applying it is Steve's, and only AFTER a build with this step's client is published (client/cloud.ts startRun), or
-- the live site's strikes stop counting until it is. Needs 0001-0010 (live); before or after 0011-0016.
--
-- H3, the world boss. Until now strike_world_boss took the damage a client said, clamped per run (60,000 a delve plus
-- 3 x 36,000 from hits on the boss, at most 400 and 600 a second) and one strike a minute: one script on one account
-- could take about 240M a day off a boss everyone shares. Now:
--   W1. A strike needs a run the server saw start: start_run() hands the player a ticket when a delve begins; the strike
--       names it, and each ticket strikes once. The claimed play time can't be longer than the time since the ticket
--       (plus 10 s slack), so a script can't claim a long run's credit straight away.
--   W2. A player's credit is capped per UTC day at 2,000,000: about 33 full-credit delves, more than a long day's play
--       (an honest t8-t15 solo delve of 2-5 min reaches the 60,000 per-run clamp; measured 18 Dec 2026 with
--       tools/heroes). A script on one account now does no more than a player who plays all day.
--   W3. The old strike_world_boss answers 'needs_check' and counts nothing.
--   The per-run clamps stay as they are (the boss's health is sized for them).
--
-- H4, the Delver's Keys board. A level is still what the client says (+2 a post), so until Key runs are replayed on the
-- server like Quick Delve (step 7 part 2), top_keys shows each player only their own row: no stranger sees a claimed
-- Key 99. submit_key and the player's own rank are unchanged.

-- W1: one open ticket per player; a new delve replaces the last one.
create table if not exists public.run_tickets (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  ticket     uuid not null,
  started_at timestamptz not null default now(),
  used       boolean not null default false
);
alter table public.run_tickets enable row level security;
revoke all on public.run_tickets from anon, authenticated;

-- W2: credit per player per UTC day (days since 1 Jan 1970).
create table if not exists public.strike_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     int  not null,
  damage  bigint not null default 0,
  primary key (user_id, day)
);
alter table public.strike_days enable row level security;
revoke all on public.strike_days from anon, authenticated;

create or replace function public.start_run()
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  t   uuid := gen_random_uuid();
begin
  if uid is null then
    raise exception 'sign in first' using errcode = '28000';
  end if;
  insert into public.run_tickets (user_id, ticket, started_at, used) values (uid, t, now(), false)
  on conflict (user_id) do update set ticket = excluded.ticket, started_at = excluded.started_at, used = false;
  return json_build_object('ok', true, 'ticket', t);
end;
$$;

create or replace function public.strike_world_boss_checked(
  p_ticket uuid, p_damage bigint, p_seconds int, p_shadow_damage bigint default 0, p_shadow_seconds int default 0
)
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  day_cap constant bigint := 2000000;
  uid    uuid := auth.uid();
  run    public.run_tickets;
  b      public.world_bosses;
  delve  bigint;
  shadow bigint;
  dmg    bigint;
  today  int := floor(extract(epoch from now()) / 86400)::int;
  spent  bigint;
  last   timestamptz;
begin
  if uid is null then
    raise exception 'sign in first' using errcode = '28000';
  end if;
  if coalesce(p_seconds, -1) < 0 or coalesce(p_shadow_seconds, 0) < 0 or coalesce(p_shadow_seconds, 0) > p_seconds then
    return json_build_object('ok', false, 'reason', 'bad_input');
  end if;

  select * into run from public.run_tickets where user_id = uid for update;
  if not found or run.used or p_ticket is null or run.ticket <> p_ticket then
    return json_build_object('ok', false, 'reason', 'no_run');
  end if;
  -- Play time runs no faster than the clock: a run can't have lasted longer than it has been since it started.
  if now() < run.started_at + (p_seconds - 10) * interval '1 second' then
    return json_build_object('ok', false, 'reason', 'too_fast');
  end if;

  -- Clamp each part to what a run could plausibly deal (as migration 0002).
  delve  := greatest(0, least(coalesce(p_damage, 0), greatest(0, coalesce(p_seconds, 0)) * 400::bigint, 60000));
  shadow := greatest(0, least(coalesce(p_shadow_damage, 0), greatest(0, least(coalesce(p_shadow_seconds, 0), 60)) * 600::bigint, 36000));
  dmg := delve + 3 * shadow;

  select * into b from public.world_bosses where defeated_at is null order by id desc limit 1 for update;
  if not found then
    b := public.spawn_world_boss();
  end if;

  select last_hit_at into last from public.boss_strikes where boss_id = b.id and user_id = uid;
  if last is not null and last > now() - interval '60 seconds' then
    return json_build_object('ok', false, 'reason', 'too_soon', 'id', b.id, 'hp', b.hp, 'max_hp', b.max_hp);
  end if;

  select coalesce(damage, 0) into spent from public.strike_days where user_id = uid and day = today for update;
  dmg := least(dmg, day_cap - coalesce(spent, 0));
  if dmg <= 0 then
    update public.run_tickets set used = true where user_id = uid;
    return json_build_object('ok', false, 'reason', 'day_cap', 'id', b.id, 'hp', b.hp, 'max_hp', b.max_hp);
  end if;

  update public.run_tickets set used = true where user_id = uid;
  insert into public.strike_days as d (user_id, day, damage) values (uid, today, dmg)
  on conflict (user_id, day) do update set damage = d.damage + excluded.damage;

  update public.world_bosses
     set hp = greatest(0, hp - dmg),
         defeated_at = case when hp - dmg <= 0 then now() end
   where id = b.id
  returning * into b;

  insert into public.boss_strikes as s (boss_id, user_id, damage, runs, last_hit_at)
  values (b.id, uid, dmg, 1, now())
  on conflict (boss_id, user_id) do update
     set damage = s.damage + excluded.damage, runs = s.runs + 1, last_hit_at = now();

  if b.defeated_at is not null then
    perform public.spawn_world_boss();
  end if;

  return json_build_object('ok', true, 'id', b.id, 'name', b.name, 'dealt', dmg, 'shadow', least(3 * shadow, dmg),
    'hp', b.hp, 'max_hp', b.max_hp, 'defeated', b.defeated_at is not null, 'today', coalesce(spent, 0) + dmg);
end;
$$;

-- W3: clients from before the check get a clear no instead of unchecked credit.
create or replace function public.strike_world_boss(
  p_damage bigint, p_seconds int, p_shadow_damage bigint default 0, p_shadow_seconds int default 0
)
returns json
language plpgsql security definer set search_path = ''
as $$
begin
  return json_build_object('ok', false, 'reason', 'needs_check');
end;
$$;

-- H4: each player sees only their own row (and rank) until Key runs are checked.
create or replace function public.top_keys(p_dungeon text, p_limit int default 10, p_season int default null)
returns json
language plpgsql stable security definer set search_path = ''
as $$
declare
  ssn  int := coalesce(p_season, public.key_season_now());
  mine json;
begin
  if auth.uid() is not null then
    select json_build_object('rank', public.key_rank(auth.uid(), p_dungeon, ssn), 'name', name, 'cls', cls,
                             'level', level, 'seconds', seconds)
      into mine from public.key_bests where user_id = auth.uid() and dungeon = p_dungeon and season = ssn;
  end if;
  return json_build_object('dungeon', p_dungeon, 'season', ssn, 'own_only', true,
    'top', case when mine is null then '[]'::json else json_build_array(mine) end, 'me', mine);
end;
$$;

revoke all on function public.start_run() from public, anon;
grant execute on function public.start_run() to authenticated;
revoke all on function public.strike_world_boss_checked(uuid, bigint, int, bigint, int) from public, anon;
grant execute on function public.strike_world_boss_checked(uuid, bigint, int, bigint, int) to authenticated;
revoke all on function public.strike_world_boss(bigint, int, bigint, int) from public, anon;
grant execute on function public.strike_world_boss(bigint, int, bigint, int) to authenticated;
revoke all on function public.top_keys(text, int, int) from public;
grant execute on function public.top_keys(text, int, int) to anon, authenticated;
