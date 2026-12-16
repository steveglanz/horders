-- The one save wipe before launch (roadmap batch 7 step 6, docs/design/save-wipe.md). NOT APPLIED. Applying this file
-- wipes nothing: it only adds the function below and makes store_save refuse a save from an older epoch than the one
-- stored. The wipe itself runs only when someone calls, at Checkpoint 7 and only on Steve's go:
--
--   select public.wipe_saves_for_launch(1, 'the Early Kindler');
--
-- It does to every hero_saves row what sim/savewipe.ts wipeSave does to a save in the app: a save whose epoch (hero
-- ->'epoch', none = 0) is below p_epoch becomes a brand new hero at p_epoch with one more reset, and keeps the
-- thank-you title (earned and worn) if it played any delve. A row already at p_epoch is left alone, so a second call
-- changes nothing. save_links and link_codes (migration 0009) are not touched, so every link code keeps working.
-- tools/savewipe-db.sh runs this on a throwaway local Postgres against the same fixtures as tests/savewipe.test.ts.

-- Delves played across every class on a save (sim/hero.ts savedRuns): the played character plus the roster.
create or replace function public.hero_runs(p_hero jsonb)
returns int
language sql immutable set search_path = ''
as $$
  select coalesce((p_hero->>'runs')::int, 0)
    + coalesce((select sum(coalesce((c->>'runs')::int, 0))::int
                  from jsonb_each(case when jsonb_typeof(p_hero->'roster') = 'object' then p_hero->'roster' else '{}'::jsonb end) r(k, c)
                 where jsonb_typeof(c) = 'object'), 0);
$$;
revoke all on function public.hero_runs(jsonb) from public, anon, authenticated;

-- A save as the launch build holds it (sim/savewipe.ts wipeSave). Same keys and values as newHero() there.
create or replace function public.wiped_hero(p_hero jsonb, p_epoch int, p_title text)
returns jsonb
language sql immutable set search_path = ''
as $$
  select case
    when coalesce((p_hero->>'epoch')::int, 0) >= p_epoch then p_hero
    else jsonb_build_object(
      'version', 1, 'level', 1, 'xp', 0, 'passives', '{}'::jsonb, 'embers', 0, 'inventory', '[]'::jsonb,
      'equipped', '{}'::jsonb, 'pity', 0, 'runs', 0, 'wins', 0, 'bestTime', 0, 'nextItemId', 1, 'maxTier', 1,
      'epoch', p_epoch, 'resets', coalesce((p_hero->>'resets')::int, 0) + 1
    ) || case when public.hero_runs(p_hero) > 0
              then jsonb_build_object('titles', jsonb_build_array(p_title), 'wear', jsonb_build_object('title', p_title))
              else '{}'::jsonb end
  end;
$$;
revoke all on function public.wiped_hero(jsonb, int, text) from public, anon, authenticated;

-- The wipe. Only the database owner or the service role can call it (no grant to players). Returns how many saves it
-- wiped and how many of those kept the title.
create or replace function public.wipe_saves_for_launch(p_epoch int, p_title text)
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  wiped int;
  titled int;
begin
  if p_epoch is null or p_epoch < 1 or coalesce(btrim(p_title), '') = '' then
    raise exception 'wipe_saves_for_launch needs an epoch of 1 or more and a title';
  end if;
  select count(*)::int, count(*) filter (where public.hero_runs(hero) > 0)::int into wiped, titled
    from public.hero_saves where coalesce((hero->>'epoch')::int, 0) < p_epoch;
  update public.hero_saves
     set hero = public.wiped_hero(hero, p_epoch, p_title), updated_at = now()
   where coalesce((hero->>'epoch')::int, 0) < p_epoch;
  return json_build_object('wiped', wiped, 'titled', titled);
end;
$$;
revoke all on function public.wipe_saves_for_launch(int, text) from public, anon, authenticated;
grant execute on function public.wipe_saves_for_launch(int, text) to service_role;

-- A save from an older epoch can't replace a newer one (an app from before launch, still open on a phone, pushing the
-- old progress back over the wiped save). Same as migration 0009's store_save otherwise.
create or replace function public.store_save(p_hero jsonb)
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  owner uuid := public.save_owner();
  have int;
begin
  if owner is null then
    raise exception 'sign in first' using errcode = '28000';
  end if;
  if p_hero is null or jsonb_typeof(p_hero) <> 'object' then
    return json_build_object('ok', false, 'reason', 'bad_input');
  end if;
  select coalesce((hero->>'epoch')::int, 0) into have from public.hero_saves where user_id = owner;
  if have is not null and coalesce((p_hero->>'epoch')::int, 0) < have then
    return json_build_object('ok', false, 'reason', 'old_save');
  end if;
  insert into public.hero_saves (user_id, hero, updated_at) values (owner, p_hero, now())
    on conflict (user_id) do update set hero = excluded.hero, updated_at = excluded.updated_at;
  return json_build_object('ok', true);
end;
$$;
