-- Quick Delve check cheaper to call (security batch S step 8, docs/design/security.md L1). NOT APPLIED: applying it is
-- Steve's, with 0011 and before (or with) the quick-delve function deploy. Needs 0001-0010 (live); before or after
-- 0011-0017.
--
-- The quick-delve Edge Function (server/quick-delve.ts) replays a whole run before it posts a time, and until now the
-- one-post-a-minute limit sat in submit_bounty_checked, AFTER the replay: a script could send claim after claim and
-- each cost a full replay. Now the function calls quick_claim_gate first: one claim a minute per player reaches the
-- replay, whatever it holds (a lost run, a made-up log, a real win); anything sooner is answered 'too_soon' with no
-- replay. The game posts once, after a won Quick Delve (client/main.ts submitBounty), so players never meet it.
-- Only the function's secret key may call it, like submit_bounty_checked.

create table if not exists public.quick_claims (
  user_id uuid primary key references auth.users (id) on delete cascade,
  last_at timestamptz not null default now(),
  claims  int not null default 1
);
alter table public.quick_claims enable row level security;
revoke all on public.quick_claims from anon, authenticated;

-- One row per player: the claim goes through (and is counted) only if the last one was a minute ago or more. One
-- statement, so two claims at once can't both pass.
create or replace function public.quick_claim_gate(p_user uuid)
returns json
language plpgsql security definer set search_path = ''
as $$
begin
  if p_user is null then
    return json_build_object('ok', false, 'reason', 'bad_input');
  end if;
  insert into public.quick_claims as q (user_id) values (p_user)
  on conflict (user_id) do update set last_at = now(), claims = q.claims + 1
    where q.last_at <= now() - interval '60 seconds';
  if not found then
    return json_build_object('ok', false, 'reason', 'too_soon');
  end if;
  return json_build_object('ok', true);
end;
$$;

revoke all on function public.quick_claim_gate(uuid) from public, anon, authenticated;
grant execute on function public.quick_claim_gate(uuid) to service_role;
