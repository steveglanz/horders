#!/usr/bin/env bash
# Security batch step 2: runs migrations 0001-0014 (supabase/migrations/0014_lock_down.sql) on a THROWAWAY local
# Postgres, never a live database, with Supabase's default grants on the public schema copied in first (anon,
# authenticated and service_role get every privilege on new tables, functions and sequences, as on a Supabase project).
# Checks: players save through store_save but can't write hero_saves straight through the table, still read their own
# row; anon and players can't touch key_bests / bounty_bests tables but the board functions still answer; a function or
# table made after 0014 is closed to anon and players and open to service_role. Then the same with 0014 applied BEFORE
# 0011-0013 (Steve may apply it first): their functions keep the grants they name. Step 4 adds 0015 (board names made
# by the server, before 0011 in the second order); step 6 adds 0016 (private Realtime channels, policies on a stand-in
# realtime.messages from tools/realtime-stub.sql; first in the second order); step 7 adds 0017 (world boss credit only
# from runs the server saw start, a day cap, the Key board own-row-only; after 0014 in the second order); step 8 adds
# 0018 (quick-delve's one-claim-a-minute gate before the replay; first in the second order). Batch 20 step 7: 0019 is in both orders, and a third order starts from the state the LIVE
# database was found in on 25 Dec 2026 (0001-0014 applied, with saves, board rows and a world boss in it) and runs the
# rest as Steve would paste it: tools/dbpaste.sh's one transaction, twice. Exits 1 if any check failed.
set -euo pipefail
cd "$(dirname "$0")/.."
PGBIN=$(dirname "$(command -v initdb 2>/dev/null || ls /usr/lib/postgresql/*/bin/initdb | tail -1)")
FAIL=0

# The live database's rows, then everything not live yet in one paste, twice. O is a player from before it.
paste_on_live() {
  local O=00000000-0000-0000-0000-0000000000aa before after
  "${PSQL[@]}" -c "insert into auth.users values ('$O');
    insert into public.hero_saves (user_id, hero) values ('$O', '{\"version\":1,\"level\":12}');
    insert into public.key_bests (user_id, dungeon, cls, level, seconds, name) values ('$O', 'zzlive', 'bulwark', 9, 90, 'Bulwark 12'), ('$O', 'zzfree', 'bulwark', 9, 90, 'free words');
    insert into public.bounty_bests (user_id, day, tier, dungeon, cls, name, seconds, checked) values ('$O', 20000, 7, 'kiln', 'lumen', 'Lumen 9', 200, true);
    update public.world_bosses set max_hp = 57750000, hp = 23124740;
    insert into public.boss_strikes (boss_id, user_id, damage, runs) select max(id), '$O', 90000, 3 from public.world_bosses" >/dev/null
  bash tools/dbpaste.sh 0015 > "$TMP/paste.sql"; PASTED=1
  rows() { "${PSQL[@]}" -c "select (select json_agg(h) from public.hero_saves h), (select json_agg(k order by dungeon) from public.key_bests k), (select json_agg(b) from public.bounty_bests b), (select json_agg(w) from public.world_bosses w), (select json_agg(s) from public.boss_strikes s), (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where nspname = 'public'), (select count(*) from pg_policies)"; }
  "${PSQL[@]}" -f "$TMP/paste.sql" >/dev/null 2>"$TMP/err" || { echo "FAIL $label: the paste: $(cat "$TMP/err")"; FAIL=1; }
  before=$(rows)
  "${PSQL[@]}" -f "$TMP/paste.sql" >/dev/null 2>"$TMP/err" || { echo "FAIL $label: the paste again: $(cat "$TMP/err")"; FAIL=1; }
  after=$(rows)
  if [ "$before" = "$after" ]; then echo "ok   $label: pasting it a second time changes nothing"; else echo "FAIL $label: a second paste changed rows"; FAIL=1; fi
  same() { local got; got=$("${PSQL[@]}" -c "$2"); if [ "$got" = "$3" ]; then echo "ok   $label: $1"; else echo "FAIL $label: $1: got [$got] want [$3]"; FAIL=1; fi; }
  same "the player's save is untouched" "select hero->>'level' from public.hero_saves where user_id = '$O'" "12"
  same "the Keys stand, only the free words go" "select string_agg(name || ' +' || level, ', ' order by dungeon) from public.key_bests where user_id = '$O'" "A hero +9, Bulwark 12 +9"
  same "the checked Quick Delve time stands" "select name || ' ' || seconds || ' ' || checked from public.bounty_bests where user_id = '$O'" "Lumen 9 200 true"
  same "the 57.75M boss is cut to 500k, the player's damage kept" "select max_hp || ' ' || hp from public.world_bosses" "500000 410000"
}

run_order() { # label, migration names in order
  local label=$1 PASTED=""; shift
  local TMP; TMP=$(mktemp -d); chmod 777 "$TMP"
  local AS=""; if [ "$(id -u)" = 0 ]; then AS="runuser -u postgres --"; fi
  $AS "$PGBIN/initdb" -D "$TMP/data" -U postgres -A trust >/dev/null
  $AS "$PGBIN/pg_ctl" -D "$TMP/data" -o "-k $TMP -p 54332 -c listen_addresses=''" -l "$TMP/log" -w start >/dev/null
  local PSQL=("$PGBIN/psql" -h "$TMP" -p 54332 -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt)
  "${PSQL[@]}" -f tools/savewipe-stub.sql >/dev/null
  "${PSQL[@]}" -f tools/realtime-stub.sql >/dev/null
  "${PSQL[@]}" -c "grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
    alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;" >/dev/null
  for m in "$@"; do
    if [ "$m" = PASTE ]; then paste_on_live; continue; fi
    [ -n "$PASTED" ] && continue # in the paste already; named so the checks below know it is there
    "${PSQL[@]}" -f supabase/migrations/$m*.sql >/dev/null 2>"$TMP/err" || { echo "FAIL $label: migration $m: $(cat "$TMP/err")"; FAIL=1; }
  done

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
  # Step 7 (0017): the Key board shows each player only their own row, so anon sees none and the player sees theirs.
  check "anon reads the key board, empty until Keys are checked" "$(echo "set role anon; select json_array_length(public.top_keys('kiln')->'top')")" "0"
  check "a player sees their own key row" "$(as authenticated "select json_array_length(public.top_keys('kiln')->'top')")" "1"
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
    local SEAL='uuid,text,text,text,boolean'; if [[ " $* " == *" 0019"* ]]; then SEAL="$SEAL,text,boolean"; fi
    check "service_role can call seal_store" "$(as service_role "select has_function_privilege('service_role', 'public.seal_store($SEAL)', 'execute')")" "t"
    check "players can't call seal_store" "$(as service_role "select has_function_privilege('authenticated', 'public.seal_store($SEAL)', 'execute')")" "f"
    check "players can call load_save" "$(as service_role "select has_function_privilege('authenticated', 'public.load_save()', 'execute')")" "t"
  fi
  if [[ " $* " == *" 0015"* ]]; then # security batch step 4: board names made by the server
    check "the game's own key name stands" "$(as authenticated "select public.submit_key('foundry', 'lumen', 3, 120, 0, 'Lumen 7')->>'ok'; select public.top_keys('foundry')->'top'->0->>'name'")" "trueLumen 7"
    check "Cutwick is the duskblade's name" "$(as authenticated "select public.submit_key('hammerdeep', 'duskblade', 3, 120, 0, 'Cutwick 20')->>'ok'; select public.top_keys('hammerdeep')->'top'->0->>'name'")" "trueCutwick 20"
    check "free words on a key become A hero" "$(as authenticated "select public.submit_key('glarewell', 'lumen', 3, 120, 0, 'buy gold at example dot com')->>'ok'; select public.top_keys('glarewell')->'top'->0->>'name'")" "trueA hero"
    check "another class's name becomes A hero" "$(as authenticated "select public.submit_key('coldmarrow', 'lumen', 3, 120, 0, 'Bulwark 7')->>'ok'; select public.top_keys('coldmarrow')->'top'->0->>'name'")" "trueA hero"
    check "a name past level 99 becomes A hero" "$(as authenticated "select public.submit_key('wrackline', 'lumen', 3, 120, 0, 'Lumen 100')->>'ok'; select public.top_keys('wrackline')->'top'->0->>'name'")" "trueA hero"
    check "a player can't call board_name" "$(as service_role "select has_function_privilege('authenticated', 'public.board_name(text,text)', 'execute')")" "f"
    if [[ " $* " == *" 0011"* ]]; then
      check "a checked bounty keeps the game's name" "$(as service_role "select public.submit_bounty_checked('$A', public.bounty_day_now(), 2, 'kiln', 'slagbinder', 300, 'Slagbinder 12')->>'ok'; reset role; select name from public.bounty_bests where tier = 2")" "trueSlagbinder 12"
      "${PSQL[@]}" -c "update public.bounty_bests set updated_at = now() - interval '2 minutes'" >/dev/null
      check "free words on a bounty become A hero" "$(as service_role "select public.submit_bounty_checked('$A', public.bounty_day_now(), 3, 'kiln', 'slagbinder', 300, 'Slagbinder 12 lol')->>'ok'; reset role; select name from public.bounty_bests where tier = 3")" "trueA hero"
    fi
    "${PSQL[@]}" -c "alter table public.key_bests disable trigger board_name;
      insert into public.key_bests (user_id, dungeon, cls, level, seconds, name) values ('$A', 'zzold', 'bulwark', 2, 90, 'old free words');
      alter table public.key_bests enable trigger board_name;" >/dev/null
    "${PSQL[@]}" -f supabase/migrations/0015_board_names.sql >/dev/null
    check "0015 again cleans a name posted before it" "select name from public.key_bests where dungeon = 'zzold'" "A hero"
  fi
  if [[ " $* " == *" 0016"* ]]; then # security batch step 6: private Realtime channels for co-op
    blocked() { local got; got=$("${PSQL[@]}" -c "$2" 2>&1 || true)
      if grep -qF -- "violates row-level security" <<<"$got"; then echo "ok   $label: $1"; else echo "FAIL $label: $1: got [$got] want an RLS refusal"; FAIL=1; fi; }
    rt() { echo "set role $1; set realtime.topic = '$2'; $3"; } # role, channel topic, sql
    check "a player joins the lobby" "$(rt authenticated horders-lobby "select count(*) from realtime.messages")" "2"
    check "the public key alone can't join the lobby" "$(rt anon horders-lobby "select count(*) from realtime.messages")" "0"
    check "a player advertises in the lobby" "$(rt authenticated horders-lobby "insert into realtime.messages (extension) values ('presence') returning 1")" "1"
    blocked "no broadcasting in the lobby" "$(rt authenticated horders-lobby "insert into realtime.messages (extension) values ('broadcast')")"
    blocked "the public key alone can't advertise" "$(rt anon horders-lobby "insert into realtime.messages (extension) values ('presence')")"
    check "a player with the code joins the party" "$(rt authenticated horders-party-K7QWZ "select count(*) from realtime.messages where extension = 'broadcast'")" "1"
    check "and sends on it" "$(rt authenticated horders-party-K7QWZ "insert into realtime.messages (extension) values ('broadcast') returning 1")" "1"
    check "the public key alone can't join a party" "$(rt anon horders-party-K7QWZ "select count(*) from realtime.messages")" "0"
    blocked "the public key alone can't send to a party" "$(rt anon horders-party-K7QWZ "insert into realtime.messages (extension) values ('broadcast')")"
    check "a topic that isn't a party code is closed" "$(rt authenticated horders-party-K7QW0 "select count(*) from realtime.messages")" "0"
    check "a topic of our own making is closed" "$(rt authenticated spam "select count(*) from realtime.messages")" "0"
    blocked "no sending on a topic of our own making" "$(rt authenticated spam "insert into realtime.messages (extension) values ('broadcast')")"
  fi
  if [[ " $* " == *" 0017"* ]]; then # security batch step 7: world boss credit from runs the server saw start
    local B=00000000-0000-0000-0000-00000000000b
    "${PSQL[@]}" -c "insert into auth.users values ('$B'); insert into public.key_bests (user_id, dungeon, cls, level, seconds) values ('$B', 'kiln', 'bulwark', 99, 61)" >/dev/null
    check "nobody else's claimed Key 99 shows" "$(as authenticated "select public.top_keys('kiln')->'top'->0->>'level' || ' ' || json_array_length(public.top_keys('kiln')->'top')")" "2 1"
    strike() { echo "select public.strike_world_boss_checked($1)->>'reason'"; }
    refused "anon can't start a run" "$(as anon "select public.start_run()")"
    refused "a player can't read run tickets" "$(as authenticated "select count(*) from public.run_tickets")"
    refused "a player can't read the day's credit" "$(as authenticated "select count(*) from public.strike_days")"
    check "the old strike counts nothing" "$(as authenticated "select public.strike_world_boss(60000, 300)->>'reason'")" "needs_check"
    check "a strike without a run is refused" "$(as authenticated "$(strike "gen_random_uuid(), 1000000, 300")")" "no_run"
    T=$("${PSQL[@]}" -c "$(as authenticated "select public.start_run()->>'ticket'")")
    check "a run the server saw start can't claim more time than has passed" "$(as authenticated "$(strike "'$T', 1000000, 300")")" "too_fast"
    "${PSQL[@]}" -c "update public.run_tickets set started_at = now() - interval '6 minutes'" >/dev/null
    check "a scripted 1M strike from a real run gets the per-run cap only" "$(as authenticated "select public.strike_world_boss_checked('$T', 1000000, 300)->>'dealt'")" "60000"
    "${PSQL[@]}" -c "update public.boss_strikes set last_hit_at = now() - interval '2 minutes'" >/dev/null
    check "each run strikes once" "$(as authenticated "$(strike "'$T', 1000, 300")")" "no_run"
    T=$("${PSQL[@]}" -c "$(as authenticated "select public.start_run()->>'ticket'")")
    "${PSQL[@]}" -c "update public.run_tickets set started_at = now() - interval '6 minutes'; update public.strike_days set damage = 1990000" >/dev/null
    check "the day's cap trims the last strike" "$(as authenticated "select public.strike_world_boss_checked('$T', 50000, 300)->>'dealt'")" "10000"
    T=$("${PSQL[@]}" -c "$(as authenticated "select public.start_run()->>'ticket'")")
    "${PSQL[@]}" -c "update public.run_tickets set started_at = now() - interval '6 minutes'; update public.boss_strikes set last_hit_at = now() - interval '2 minutes'" >/dev/null
    check "and refuses past it" "$(as authenticated "$(strike "'$T', 50000, 300")")" "day_cap"
    T=$("${PSQL[@]}" -c "$(as authenticated "select public.start_run()->>'ticket'")")
    "${PSQL[@]}" -c "update public.run_tickets set started_at = now() - interval '6 minutes'; update public.boss_strikes set last_hit_at = now() - interval '2 minutes'; update public.strike_days set day = day - 1" >/dev/null
    check "an honest delve counts again the next day" "$(as authenticated "select public.strike_world_boss_checked('$T', 42000, 150)->>'dealt'")" "42000"
  fi
  if [[ " $* " == *" 0018"* ]]; then # security batch step 8: one Quick Delve claim a minute reaches the replay
    gate() { echo "select public.quick_claim_gate($1)->>'reason'"; }
    check "the first claim passes the gate" "$(as service_role "$(gate "'$A'")")" ""
    check "a second claim within a minute is refused" "$(as service_role "$(gate "'$A'")")" "too_soon"
    "${PSQL[@]}" -c "update public.quick_claims set last_at = now() - interval '61 seconds'" >/dev/null
    check "a claim a minute later passes and is counted" "$(as service_role "$(gate "'$A'"); reset role; select claims from public.quick_claims")" "2"
    check "no player gives no pass" "$(as service_role "$(gate null)")" "bad_input"
    refused "a player can't call the gate" "$(as authenticated "select public.quick_claim_gate('$A')")"
    refused "anon can't call the gate" "$(as anon "select public.quick_claim_gate('$A')")"
    refused "a player can't read the claim times" "$(as authenticated "select count(*) from public.quick_claims")"
    refused "a player can't clear the claim times" "$(as authenticated "delete from public.quick_claims")"
  fi
  if [[ " $* " == *" 0020"* ]]; then # an honest world boss: sized by returning players, not one-delve test accounts
    "${PSQL[@]}" -c "delete from public.boss_strikes; delete from public.world_bosses; select public.spawn_world_boss();
      insert into auth.users select ('10000000-0000-0000-0000-' || lpad(g::text, 12, '0'))::uuid from generate_series(1, 1167) g;
      insert into public.boss_strikes (boss_id, user_id, damage, runs, last_hit_at)
        select (select max(id) from public.world_bosses), id, case when id::text like '%000000000001' then 120000 else 29998 end,
               case when id::text like '%000000000001' then 4 else 1 end, now() from auth.users where id::text like '1000%';
      update public.world_bosses set max_hp = 57750000, hp = 23479491" >/dev/null
    "${PSQL[@]}" -f supabase/migrations/0020_honest_world_boss.sql >/dev/null
    check "the living boss is cut to its returning players' size" "select max_hp || ' ' || hp from public.world_bosses" "500000 380000"
    "${PSQL[@]}" -f supabase/migrations/0020_honest_world_boss.sql >/dev/null
    check "0020 again changes nothing" "select max_hp || ' ' || hp from public.world_bosses" "500000 380000"
    check "no strike is deleted" "select count(*) from public.boss_strikes" "1167"
    "${PSQL[@]}" -c "update public.world_bosses set defeated_at = now(), hp = 0; update public.boss_strikes set runs = 2 where user_id::text like '10000000-0000-0000-0000-00000000000%'" >/dev/null
    check "nine returning players make the next boss 2.25M" "select max_hp from public.spawn_world_boss()" "2250000"
    refused "a player can't call world_boss_health" "$(as authenticated "select public.world_boss_health(1)")"
    refused "a player can't spawn a boss" "$(as authenticated "select public.spawn_world_boss()")"
  fi
  $AS "$PGBIN/pg_ctl" -D "$TMP/data" -m immediate stop >/dev/null 2>&1 || true
  rm -rf -- "${TMP:?}"
}

run_order "in order" 0001 0002 0003 0004 0005 0006 0007 0008 0009 0010 0011 0012 0013 0014 0015 0016 0017 0018 0019 0020
run_order "0014 first" 0001 0002 0003 0004 0005 0006 0007 0008 0009 0010 0018 0016 0014 0017 0015 0011 0020 0012 0013 0019
run_order "from the live state" 0001 0002 0003 0004 0005 0006 0007 0008 0009 0010 0011 0012 0013 0014 PASTE 0015 0016 0017 0018 0019 0020
exit $FAIL
