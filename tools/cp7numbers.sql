-- Checkpoint 7 numbers (batch 6 step 8), for the Supabase dashboard SQL editor. Read-only: one select on public.play_events.
-- Same rules as tools/cp7numbers.ts (read its header); tools/cp7sqlcheck.sh checks both agree on tests/fixtures/cp7-events.json.
-- Report time: now(). To look back, put a time in place of now() on the next line, e.g. timestamptz '2026-12-20 00:00Z'.
with params as (select now() as now_at),
ev as (select e.* from public.play_events e, params p where e.at <= p.now_at),
players as (             -- new players: the earliest open that says first: true
  select user_id, min(at) as first_at
  from ev where event = 'app_open' and coalesce((data->>'first')::boolean, false)
  group by user_id
),
finished as (select distinct user_id from ev where event = 'tutorial_step' and data->>'step' = 'opening_home'),
free_end as (            -- a won run_end whose run_start (same run id, same player) was a tier 6+ delve, any place
  select distinct e.user_id
  from ev e
  join ev s on s.event = 'run_start' and s.user_id = e.user_id and s.data->>'run' = e.data->>'run'
  where e.event = 'run_end' and coalesce((e.data->>'won')::boolean, false)
    and (s.data->>'tier')::int >= 6 and s.data->>'mode' = 'delve'   -- 6 = FREE_LAST_TIER in tools/cp7numbers.ts
),
returns as (             -- day N: players at least N + 1 days old, and whether any open fell N to N + 1 days after the first
  select d.n, pl.user_id,
    exists (select 1 from ev o
            where o.event = 'app_open' and o.user_id = pl.user_id
              and o.at >= pl.first_at + d.n * interval '1 day' and o.at < pl.first_at + (d.n + 1) * interval '1 day') as back
  from players pl cross join (values (1), (7)) as d(n), params p
  where p.now_at - pl.first_at >= (d.n + 1) * interval '1 day'
),
sessions as (            -- a session crashed if any of its session_end rows shows an error, rejection, lost WebGL or gone
  select session,
    bool_or(coalesce((data->'errors'->>'error')::int, 0) + coalesce((data->'errors'->>'rejection')::int, 0)
            + coalesce((data->'errors'->>'glLost')::int, 0) > 0
            or coalesce((data->>'gone')::boolean, false)) as crashed
  from ev where event = 'session_end'
  group by session
),
m as (
  select 1 as ord, 'Tutorial finished' as measure, count(f.user_id) as hit, count(*) as of_total, 90.0 as target
    from players pl left join finished f using (user_id)
  union all
  select 2, 'Reached the free end (won tier 6+)', count(fe.user_id), count(*), 40.0
    from players pl left join free_end fe using (user_id)
  union all
  select 2 + d.n, 'Day-' || d.n || ' return', count(r.user_id) filter (where r.back), count(r.user_id), null
    from (values (1), (7)) as d(n) left join returns r on r.n = d.n
    group by d.n
  union all
  select 10, 'Crash-free sessions', count(*) filter (where not crashed), count(*), 99.5 from sessions
)
select measure, hit, of_total, round(100.0 * hit / nullif(of_total, 0), 2) as pct, target,
  case when target is null then '' when of_total = 0 then 'no data'
       when 100.0 * hit / of_total >= target then 'PASS' else 'FAIL' end as result
from m order by ord;
