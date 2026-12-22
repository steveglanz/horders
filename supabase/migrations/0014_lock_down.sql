-- Lock-down before anyone pays (security batch step 2, docs/design/security.md findings D1-D3). NOT APPLIED: applying
-- it is Steve's (Supabase dashboard > SQL editor, or `supabase db push`). It needs only migrations 0001-0010, which are
-- live; it can go before or after 0011-0013. It changes no data and no answer a current client gets:
--
-- D1. hero_saves: players can still READ their own row, but no longer write it straight through the table API. Since
--     migration 0009 the game saves with store_save() (client/cloud.ts writes the table only on a server from before
--     0009), and 0012's store_save() refuses a save from an older epoch than the one stored. A direct
--     POST /rest/v1/hero_saves went round that check (and round 0009's link codes, writing the place's own row).
-- D2. key_bests and bounty_bests: RLS was on with no policies, so nothing leaked, but Supabase's default grants still
--     gave anon and authenticated every table privilege (an anon GET answered [] instead of "permission denied",
--     checked 18 Dec 2026). Reads and writes go through the functions only; take the table grants away so a policy
--     added by mistake later can't open them.
-- D3. New functions and tables in public stop being open by default. Postgres grants EXECUTE on every new function to
--     PUBLIC, and Supabase's default privileges grant anon and authenticated every privilege on new tables and
--     functions in public. Every migration here already revokes and grants by hand; from now on a forgotten revoke
--     fails closed (nobody but the owner and service_role can call it) instead of open. Grant to anon/authenticated
--     explicitly in each new migration, as 0001-0013 do.
--
-- tools/securitysqlcheck.sh runs 0001-0014 on a throwaway local Postgres with Supabase's default grants copied in, and
-- checks each point (never the live database).

-- D1
revoke insert, update, delete on public.hero_saves from anon, authenticated;
revoke all on public.hero_saves from anon;
grant select on public.hero_saves to authenticated;

-- D2
revoke all on public.key_bests from anon, authenticated;
revoke all on public.bounty_bests from anon, authenticated;

-- D3 (for objects the migration role creates from now on; existing grants are untouched)
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
