-- Checkpoint 7's weekly report (batch 9 step 6), for the Supabase dashboard SQL editor. Read-only: one select on
-- public.play_events. Same rules as tools/weeklyreport.ts (read its header); its sections 1 to 9 are the `section` column.
-- tools/weeklysqlcheck.sh checks this gives the same rows as the script on tests/fixtures/cp7-events.json.
-- Report time: now(). To look back, put a time in place of now() on the next line, e.g. timestamptz '2026-12-20 00:00Z'.
with params as (select now() as now_at),
ev as (select e.* from public.play_events e, params p where e.at <= p.now_at),
wk as (select e.* from ev e, params p where e.at > p.now_at - interval '7 days'),
-- 1. The five gate numbers, as tools/cp7numbers.sql (keep the two the same; 6 = FREE_LAST_TIER).
players as (
  select user_id, min(at) as first_at
  from ev where event = 'app_open' and coalesce((data->>'first')::boolean, false)
  group by user_id
),
finished as (select distinct user_id from ev where event = 'tutorial_step' and data->>'step' = 'opening_home'),
free_end as (
  select distinct e.user_id
  from ev e
  join ev s on s.event = 'run_start' and s.user_id = e.user_id and s.data->>'run' = e.data->>'run'
  where e.event = 'run_end' and coalesce((e.data->>'won')::boolean, false)
    and (s.data->>'tier')::int >= 6 and s.data->>'mode' = 'delve'
),
returns as (             -- day N: players at least N + 1 days old, and whether any open fell N to N + 1 days after the first
  select d.n, pl.user_id, pl.first_at,
    exists (select 1 from ev o
            where o.event = 'app_open' and o.user_id = pl.user_id
              and o.at >= pl.first_at + d.n * interval '1 day' and o.at < pl.first_at + (d.n + 1) * interval '1 day') as back
  from players pl cross join (values (1), (7)) as d(n), params p
  where p.now_at - pl.first_at >= (d.n + 1) * interval '1 day'
),
crash_all as (
  select session,
    bool_or(coalesce((data->'errors'->>'error')::int, 0) + coalesce((data->'errors'->>'rejection')::int, 0)
            + coalesce((data->'errors'->>'glLost')::int, 0) > 0
            or coalesce((data->>'gone')::boolean, false)) as crashed
  from ev where event = 'session_end'
  group by session
),
gates as (
  select 1 as ord, 'Tutorial finished' as k1, count(f.user_id) as n, count(*) as of_total
    from players pl left join finished f using (user_id)
  union all
  select 2, 'Reached the free end (won tier 6+)', count(fe.user_id), count(*)
    from players pl left join free_end fe using (user_id)
  union all
  select 2 + d.n, 'Day-' || d.n || ' return', count(r.user_id) filter (where r.back), count(r.user_id)
    from (values (1), (7)) as d(n) left join returns r on r.n = d.n
    group by d.n
  union all
  select 10, 'Crash-free sessions', count(*) filter (where not crashed), count(*) from crash_all
),
-- Where each run was: its run_start (same run, same player) up to the report time.
starts as (
  select distinct on (user_id, data->>'run') user_id, data->>'run' as run, data->>'dungeon' as place, data->>'cls' as cls,
    data->>'mode' as mode, (data->>'key')::int as key, coalesce((data->>'keyLower')::boolean, false) as lower
  from ev where event = 'run_start' and data->>'run' is not null
  order by user_id, data->>'run', at
),
-- 2. Top 5 causes of death by place: losing run_ends with a cause this week, placed by their run_start.
deaths as (
  select s.place, e.data->>'cause' as cause, count(*) as n
  from wk e join starts s on s.user_id = e.user_id and s.run = e.data->>'run'
  where e.event = 'run_end' and not coalesce((e.data->>'won')::boolean, false) and e.data->>'cause' is not null
  group by 1, 2
),
deaths_ranked as (
  select place, cause, n, sum(n) over (partition by place) as losses,
    row_number() over (partition by place order by n desc, cause collate "C") as rk
  from deaths
),
-- 3. Dead Sparks: offered this week, never picked this week.
offers as (
  select o.id, count(*) as offered
  from wk e, jsonb_array_elements_text(case when jsonb_typeof(e.data->'offered') = 'array' then e.data->'offered' else '[]'::jsonb end) as o(id)
  where e.event = 'draft_pick'
  group by o.id
),
picks as (select distinct data->>'picked' as id from wk where event = 'draft_pick' and data->>'picked' is not null),
-- 4. Fight medians by place, class and kind: won fights' seconds; of = every placed fight this week.
fights as (
  select s.place, s.cls, e.data->>'kind' as kind,
    count(*) filter (where coalesce((e.data->>'won')::boolean, false)) as n, count(*) as of_total,
    round((percentile_cont(0.5) within group (order by (e.data->>'secs')::float8)
           filter (where coalesce((e.data->>'won')::boolean, false)))::numeric, 2) as val
  from wk e join starts s on s.user_id = e.user_id and s.run = e.data->>'run'
  where e.event = 'fight_end'
  group by 1, 2, 3
),
-- 5. D1 and D7 by first-open week (Monday 00:00 UTC).
cohorts as (select user_id, to_char(date_trunc('week', first_at at time zone 'UTC'), 'YYYY-MM-DD') as week from players),
-- 6. Crash-free sessions by build: sessions with a session_end this week; build of the earliest such row.
sess as (
  select session,
    (array_agg(coalesce(build, '') order by at, coalesce(build, '') collate "C"))[1] as build,
    bool_or(coalesce((data->'errors'->>'error')::int, 0) + coalesce((data->'errors'->>'rejection')::int, 0)
            + coalesce((data->'errors'->>'glLost')::int, 0) > 0
            or coalesce((data->>'gone')::boolean, false)) as crashed
  from wk where event = 'session_end'
  group by session
),
-- 7. Checkpoint 8's buy rate: new players who finished the tutorial, and those of them with a `broken` purchase row.
buyers as (select distinct user_id from ev where event = 'purchase' and data->>'kind' = 'broken'),
buy as (
  select count(b.user_id) as n, count(*) as of_total
  from players pl join finished f using (user_id) left join buyers b using (user_id)
),
-- 8. The loot chase: won chests by kind (Keys apart), Delver's Craft by player, Refires by delve.
chests as (
  select case when s.mode = 'keys' then 'keys' else 'other' end as mode, e.data->>'chest' as kind,
    count(*) filter (where coalesce((e.data->>'better')::boolean, false)) as n, count(*) as of_total
  from wk e join starts s on s.user_id = e.user_id and s.run = e.data->>'run'
  where e.event = 'run_end' and coalesce((e.data->>'won')::boolean, false) and e.data->>'chest' is not null
  group by 1, 2
),
crafts as (
  select user_id, max((data->>'craft')::int) as rank
  from wk where event = 'run_start' and data->>'craft' is not null
  group by user_id
),
refires as (
  select count(*) filter (where coalesce((data->>'refires')::int, 0) > 0) as n, count(*) as of_total,
    coalesce(sum((data->>'refires')::int), 0) as total
  from wk where event = 'run_start' and data->>'craft' is not null
),
-- 9. Key runs by place, at the hero's own Key or a lower pick, with the median level.
keyruns as (
  select s.place, case when s.lower then 'lower' else 'own' end as pick,
    count(*) filter (where coalesce((e.data->>'won')::boolean, false)) as n, count(*) as of_total,
    round((percentile_cont(0.5) within group (order by s.key::float8))::numeric, 2) as val
  from wk e join starts s on s.user_id = e.user_id and s.run = e.data->>'run'
  where e.event = 'run_end' and s.key > 0
  group by 1, 2
),
page as (
  select '1 gate' as section, ord as o1, '' as o2, k1, '' as k2, '' as k3, n, of_total,
    round(100.0 * n / nullif(of_total, 0), 2) as val
  from gates
  union all
  select '2 death', 0, place || ' ' || lpad(rk::text, 3, '0'), place, cause, '', n, losses, null from deaths_ranked where rk <= 5
  union all
  select '3 dead spark', -o.offered, o.id, o.id, '', '', 0, o.offered, null
  from offers o where o.id not in (select id from picks)
  union all
  select '4 fight', 0, place || ' ' || cls || ' ' || kind, place, cls, kind, n, of_total, val from fights
  union all
  select '5 cohort', 0, c.week || ' ' || x.ord, c.week, x.k2, '', x.n, x.of_total, x.val
  from (select distinct week from cohorts) c
  cross join lateral (
    select 0 as ord, 'players' as k2, (select count(*) from cohorts c2 where c2.week = c.week) as n, null::bigint as of_total, null::numeric as val
    union all
    select d.n, 'D' || d.n, count(r.user_id) filter (where r.back), count(r.user_id),
      round(100.0 * count(r.user_id) filter (where r.back) / nullif(count(r.user_id), 0), 2)
    from (values (1), (7)) as d(n)
    left join (returns r join cohorts c3 using (user_id)) on r.n = d.n and c3.week = c.week
    group by d.n
  ) x
  union all
  select '6 build', 0, build, build, '', '', count(*) filter (where not crashed), count(*),
    round(100.0 * count(*) filter (where not crashed) / count(*), 2)
  from sess group by build
  union all
  select '7 buy', 0, '', 'Tutorial finishers who buy', '', '', n, of_total, round(100.0 * n / nullif(of_total, 0), 2) from buy
  union all
  select '8 loot', 0, mode || ' ' || kind, 'chest', mode, kind, n, of_total, round(100.0 * n / of_total, 2) from chests
  union all
  select '8 loot', 1, rank::text, 'craft', 'rank ' || rank, '', count(*), sum(count(*)) over (),
    round(100.0 * count(*) / sum(count(*)) over (), 2)
  from crafts group by rank
  union all
  select '8 loot', 2, '', 'refires', '', '', n, of_total, round(total::numeric, 2) from refires
  union all
  select '9 key', 0, place || ' ' || pick, place, pick, '', n, of_total, val from keyruns
)
select section, k1, k2, k3, n, of_total, val from page order by section, o1, o2 collate "C";
