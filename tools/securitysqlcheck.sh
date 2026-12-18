#!/usr/bin/env bash
# Security batch step 2: runs migrations 0001-0014 (supabase/migrations/0014_lock_down.sql) on a THROWAWAY local
# Postgres, never a live database, with Supabase's default grants on the public schema copied in first (anon,
# authenticated and service_role get every privilege on new tables, functions and sequences, as on a Supabase project).
# Checks: players save through store_save but can't write hero_saves straight through the table, still read their own
# row; anon and players can't touch key_bests / bounty_bests tables but the board functions still answer; a function or
# table made after 0014 is closed to anon and players and open to service_role. Then the same with 0014 applied BEFORE
# 0011-0013 (Steve may apply it first): their functions keep the grants they name. Exits 1 on the first failed check.
set -euo pipefail
cd "$(dirname "$0")/.."
PGBIN=$(dirname "$(command -v initdb 2>/dev/null || ls /usr/lib/postgresql/*/bin/initdb | tail -1)")
FAIL=0

run_order() { # label, migration names in order
  local label=$1; shift
  local TMP; TMP=$(mktemp -d); chmod 777 "$TMP"
  local AS=""; if [ "$(id -u)" = 0 ]; then AS="runuser -u postgres --"; fi
  $AS "$PGBIN/initdb" -D "$TMP/data" -U postgres -A trust >/dev/null
  $AS "$PGBIN/pg_ctl" -D "$TMP/data" -o "-k $TMP -p 54332 -c listen_addresses=''" -l "$TMP/log" -w start >/dev/null
  local PSQL=("$PGBIN/psql" -h "$TMP" -p 54332 -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt)
  "${PSQL[@]}" -f tools/savewipe-stub.sql >/dev/null
  "${PSQL[@]}" -c "grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
    alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;" >/dev/null
  for m in "$@"; do "${PSQL[@]}" -f supabase/migrations/$m*.sql >/dev/null 2>"$TMP/err" || { echo "FAIL $label: migration $m: $(cat "$TMP/err")"; FAIL=1; }; done

  local A=00000000-0000-0000-0000-00000000000a
  "${PSQL[@]}" -c "insert into auth.users values ('$A')" >/dev/null
  as() { echo "set role $1; set test.uid = '$A'; $2"; }
  check() { local got; got=$("${PSQL[@]}" -c "$2" 2>&1 | tr -d '\n' || true)
    if [ "$got" = "$3" ]; then echo "ok   $label: $1"; else echo "FAIL $label: $1: got [$got] want [$3]"; FAIL=1; fi; }
  refused() { local got; got=$("${PSQL[@]}" -c "$2" 2>&1 || true)
    if grep -qF -- "permission denied" <<<"$got"; then echo "ok   $label: $1"; else echo "FAIL $label: $1: got [$got] want permission denied"; FAIL=1; fi; }

  check "a player saves through store_save" "$(as authenticated "select public.store_save('{\"version\":1}'::jsonb)->>'ok'")" "true"
  check "and reads the own row" "$(as authenticated "select count(*) from public.hero_saves")" "1"
  check "and loads it" "$(as authenticated "select public.load_save()->'hero'->>'version'")" "1"
  refused "a player can't update hero_saves directly" "$(as authenticated "update public.hero_saves set hero = '{}' where user_id = '$A'")"
  refused "a player can't insert hero_saves directly" "$(as authenticated "insert into public.hero_saves (user_id, hero) values ('$A', '{}')")"
  refused "anon can't read hero_saves" "$(as anon "select count(*) from public.hero_saves")"
  refused "anon can't read key_bests" "$(as anon "select count(*) from public.key_bests")"
  refused "a player can't write key_bests" "$(as authenticated "insert into public.key_bests (user_id, dungeon, cls, level, seconds) values ('$A', 'kiln', 'lumen', 1, 60)")"
  refused "anon can't read bounty_bests" "$(as anon "select count(*) from public.bounty_bests")"
  check "a player still posts a key" "$(as authenticated "select public.submit_key('kiln', 'lumen', 3, 120)->>'ok'")" "true"
  check "anon still reads the key board" "$(as anon "select json_array_length(public.top_keys('kiln')->'top')")" "1"
  check "anon still reads the bounty board" "$(as anon "select public.top_bounty(1)->>'tier'")" "1"
  "${PSQL[@]}" -c "create function public.zz_new() returns int language sql as 'select 1'; create table public.zz_t (x int);" >/dev/null
  refused "a new function is closed to players" "$(as authenticated "select public.zz_new()")"
  refused "a new function is closed to anon" "$(as anon "select public.zz_new()")"
  check "a new function is open to service_role" "$(as service_role "select public.zz_new()")" "1"
  refused "a new table is closed to anon" "$(as anon "select count(*) from public.zz_t")"
  if [ -f supabase/migrations/0011_quick_delve_check.sql ] && [[ " $* " == *" 0011"* ]]; then
    check "service_role can call submit_bounty_checked" "$(as service_role "select has_function_privilege('service_role', 'public.submit_bounty_checked(uuid,int,int,text,text,int,text)', 'execute')")" "t"
    check "players can't call submit_bounty_checked" "$(as service_role "select has_function_privilege('authenticated', 'public.submit_bounty_checked(uuid,int,int,text,text,int,text)', 'execute')")" "f"
  fi
  if [[ " $* " == *" 0013"* ]]; then
    check "service_role can call seal_store" "$(as service_role "select has_function_privilege('service_role', 'public.seal_store(uuid,text,text,text,boolean)', 'execute')")" "t"
    check "players can call load_save" "$(as service_role "select has_function_privilege('authenticated', 'public.load_save()', 'execute')")" "t"
  fi
  $AS "$PGBIN/pg_ctl" -D "$TMP/data" -m immediate stop >/dev/null 2>&1 || true
  rm -rf -- "${TMP:?}"
}

run_order "in order" 0001 0002 0003 0004 0005 0006 0007 0008 0009 0010 0011 0012 0013 0014
run_order "0014 first" 0001 0002 0003 0004 0005 0006 0007 0008 0009 0010 0014 0011 0012 0013
exit $FAIL
