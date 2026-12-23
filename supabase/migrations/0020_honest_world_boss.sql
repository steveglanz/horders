-- A world boss sized by the people who fight it (23 Dec 2026, docs/design/world-boss.md). NOT APPLIED: applying it is
-- Steve's. Needs 0001-0007 (live); before or after any of 0011-0019.
--
-- Until 23 Dec our own automated checks (tools/cooprejoincheck.cjs in CI, twice a run) finished delves against the live
-- server, each as a new anonymous account. spawn_world_boss() gives a boss 250,000 health for every account that struck
-- the last one, so those checks made the third boss 57,750,000 strong, and would have made the next about 290,000,000:
-- no handful of players ever fells that.
--   B1. The next boss counts only accounts that struck the last one in at least two delves. A check's account struck once.
--   B2. The living boss is resized by the same rule, keeping the damage those returning players dealt. It is never
--       felled here (1 health at least), so the last blow is a player's.
-- Nothing is deleted: every strike row and every unclaimed reward stays.

create or replace function public.world_boss_health(p_boss_id bigint)
returns bigint
language sql stable security definer set search_path = ''
as $$
  select greatest(500000, 250000::bigint * count(*)) from public.boss_strikes where boss_id = p_boss_id and runs >= 2;
$$;
revoke all on function public.world_boss_health(bigint) from public, anon, authenticated;

-- B1: as 0007, with the health from world_boss_health.
create or replace function public.spawn_world_boss()
returns public.world_bosses
language plpgsql security definer set search_path = ''
as $$
declare
  names  text[] := array['Grandmother Slag', 'The Cinder Colossus', 'Old Vorhulm', 'The Furnace Regent'];
  titles text[] := array['Mother of Kilns', 'Walking Forge', 'Eater of Embers', 'Lord of the Deep Bellows'];
  omens  text[] := array['kindledDead', 'warded', 'sharedPain', 'quickened'];
  n      int;
  hp     bigint;
  b      public.world_bosses;
begin
  select count(*) into n from public.world_bosses;
  hp := public.world_boss_health((select max(id) from public.world_bosses));
  insert into public.world_bosses (name, title, max_hp, hp, omen)
  values (names[1 + n % array_length(names, 1)], titles[1 + n % array_length(titles, 1)], hp, hp,
          omens[1 + n % array_length(omens, 1)])
  returning * into b;
  return b;
end;
$$;

-- B2: only ever smaller, so running this file twice changes nothing more than the strikes since.
update public.world_bosses w
   set max_hp = s.size, hp = greatest(1, least(w.hp, s.size - s.dealt))
  from (select b.id, public.world_boss_health(b.id) as size,
               coalesce((select sum(k.damage) from public.boss_strikes k where k.boss_id = b.id and k.runs >= 2), 0)::bigint as dealt
          from public.world_bosses b where b.defeated_at is null) s
 where w.id = s.id and s.size < w.max_hp;
