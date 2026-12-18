#!/usr/bin/env bash
# Batch 10 step 5: runs migration 0013 (the First Seal on the server) on a THROWAWAY local Postgres, never a live
# database, and checks what seal-verify relies on: a stored purchase breaks the Seal for its save and for places linked
# to it (load_save's `seal`), a refund re-seals and keeps the row, a purchase shown from another save moves there and
# the old save reads known + not broken (re-seal), a place that never bought reads not known, players can't call the
# seal functions or read the tables, and Delete my account's cascade removes the rows. Same scratch set-up as
# tools/savewipe-db.sh (tools/savewipe-stub.sql, migrations 0001 + 0009). Exits 1 on the first failed check.
# Security batch S step 5 adds 0018 (purchases bound to the player): a purchase lands on or moves to a save only with
# proof (p_proven) or that save's own account token, and seal_account() agrees with server/sealcheck.ts sealAccount().
set -euo pipefail
cd "$(dirname "$0")/.."
PGBIN=$(dirname "$(command -v initdb 2>/dev/null || ls /usr/lib/postgresql/*/bin/initdb | tail -1)")
TMP=$(mktemp -d)
chmod 777 "$TMP"
AS=""
if [ "$(id -u)" = 0 ]; then AS="runuser -u postgres --"; fi
cleanup() { $AS "$PGBIN/pg_ctl" -D "$TMP/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf -- "${TMP:?}"; }
trap cleanup EXIT
$AS "$PGBIN/initdb" -D "$TMP/data" -U postgres -A trust >/dev/null
$AS "$PGBIN/pg_ctl" -D "$TMP/data" -o "-k $TMP -p 54331 -c listen_addresses=''" -l "$TMP/log" -w start >/dev/null
PSQL=("$PGBIN/psql" -h "$TMP" -p 54331 -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt)

"${PSQL[@]}" -f tools/savewipe-stub.sql >/dev/null
for m in 0001_cloud_saves_world_boss 0009_link_saves 0013_seal 0018_seal_bound; do
  "${PSQL[@]}" -f "supabase/migrations/$m.sql" >/dev/null
done

A=00000000-0000-0000-0000-00000000000a   # bought on this place
L=00000000-0000-0000-0000-00000000000b   # a second place linked to A's save
B=00000000-0000-0000-0000-00000000000c   # another save (a reinstall), shows A's receipt later
N=00000000-0000-0000-0000-00000000000d   # never bought
"${PSQL[@]}" -c "insert into auth.users values ('$A'), ('$L'), ('$B'), ('$N');
  insert into public.hero_saves (user_id, hero) values ('$A', '{\"version\":1}'), ('$B', '{\"version\":1}'), ('$N', '{\"version\":1}');
  insert into public.save_links (user_id, owner_id) values ('$L', '$A');" >/dev/null

FAIL=0
check() { # name, sql, want
  local got; got=$("${PSQL[@]}" -c "$2" 2>&1 | tr -d '\n' || true)
  if [ "$got" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1: got [$got] want [$3]"; FAIL=1; fi
}
as_player() { # place, sql: runs as the authenticated role with auth.uid() = place
  echo "set role authenticated; set test.uid = '$1'; $2"
}
j() { echo "select ($1)::jsonb->>'$2'"; }

check "a place that never bought: not broken, not known" "select (public.seal_status('$N')::jsonb->>'broken') || ' ' || (public.seal_status('$N')::jsonb->>'known')" "false false"
check "store a purchase" "$(j "public.seal_store('$A', 'apple:2000000123', 'apple', '2000000123', false, null, true)" broken)" "true"
check "storing it again changes nothing" "select (public.seal_store('$A', 'apple:2000000123', 'apple', '2000000123', false, null, true)::jsonb - 'ok')::text" '{"moved": false, "broken": true}'
check "load_save gives seal true" "$(as_player "$A" "select public.load_save()::jsonb->>'seal'")" "true"
check "a linked place loads seal true" "$(as_player "$L" "select public.load_save()::jsonb->>'seal'")" "true"
check "the linked place's status: broken" "$(j "public.seal_status('$L')" broken)" "true"
check "status lists the live purchase" "select public.seal_status('$A')::jsonb->'live'->0->>'proof'" "2000000123"
check "the linked place showing it again doesn't move it" "$(j "public.seal_store('$L', 'apple:2000000123', 'apple', '2000000123', false, null, true)" moved)" "false"
check "it stays on A" "select user_id from public.seal_purchases" "$A"
check "another save, never bought: load_save seal false" "$(as_player "$B" "select public.load_save()::jsonb->>'seal'")" "false"
check "refund: not broken" "$(j "public.seal_store('$A', 'apple:2000000123', 'apple', '2000000123', true, null, true)" broken)" "false"
check "refund: known, so the phone re-seals" "select (public.seal_status('$A')::jsonb->>'broken') || ' ' || (public.seal_status('$A')::jsonb->>'known')" "false true"
check "refund: row kept, no live purchase" "select count(*) || ' ' || json_array_length(public.seal_status('$A')->'live') from public.seal_purchases where refunded" "1 0"
check "bought again on Google" "$(j "public.seal_store('$A', 'google:GPA.1234-5678', 'google', 'tok-abcdefghij', false, null, true)" broken)" "true"
check "shown from another save: it moves" "$(j "public.seal_store('$B', 'google:GPA.1234-5678', 'google', 'tok-abcdefghij', false, null, true)" moved)" "true"
check "the new save is broken" "$(as_player "$B" "select public.load_save()::jsonb->>'seal'")" "true"
check "the old save: known, not broken (re-seal)" "select (public.seal_status('$A')::jsonb->>'broken') || ' ' || (public.seal_status('$A')::jsonb->>'known')" "false true"
check "the linked place follows its save" "$(as_player "$L" "select public.load_save()::jsonb->>'seal'")" "false"
refused() { # name, sql, text the error must hold
  local got; got=$("${PSQL[@]}" -c "$2" 2>&1 || true)
  if grep -qF -- "$3" <<<"$got"; then echo "ok   $1"; else echo "FAIL $1: got [$got] want an error with [$3]"; FAIL=1; fi
}
refused "players can't call seal_store" "$(as_player "$A" "select public.seal_store('$A', 'apple:1', 'apple', '1', false, null, true)")" "permission denied for function seal_store"
refused "players can't call seal_status" "$(as_player "$A" "select public.seal_status('$A')")" "permission denied for function seal_status"
refused "players can't read purchases" "$(as_player "$A" "select count(*) from public.seal_purchases")" "permission denied for table seal_purchases"
refused "players can't read holds" "$(as_player "$A" "select count(*) from public.seal_holds")" "permission denied for table seal_holds"
refused "a bad purchase id is refused" "select public.seal_store('$A', 'paypal:1', 'apple', '1', false, null, true)" "seal_purchases_purchase_id_check"
# Step 5 (0018): bound to the player. TOK_A/TOK_L are server/sealcheck.ts sealAccount() of A and L (worked out by the
# TypeScript, so a drift between the two derivations fails here).
TOK_A=3bc14cd4-484f-8ba7-a40c-f63f5b5971dc
TOK_L=8547a3dc-4e7f-859d-b0de-0e7768751128
check "seal_account matches sealAccount() (A)" "select public.seal_account('$A')" "$TOK_A"
check "seal_account matches sealAccount() (L)" "select public.seal_account('$L')" "$TOK_L"
check "not proven, no token: refused" "select public.seal_store('$N', 'apple:3000000001', 'apple', '3000000001', false, null, false)::jsonb->>'reason'" "not_yours"
check "not proven, another save's token: refused" "select public.seal_store('$N', 'apple:3000000001', 'apple', '3000000001', false, '$TOK_A', false)::jsonb->>'reason'" "not_yours"
check "refused left nothing" "select count(*) from public.seal_purchases where purchase_id = 'apple:3000000001'" "0"
check "N's Seal still stands" "$(as_player "$N" "select public.load_save()::jsonb->>'seal'")" "false"
check "not proven, this save's own token: stored" "$(j "public.seal_store('$A', 'apple:3000000001', 'apple', '3000000001', false, '$TOK_A', false)" broken)" "true"
check "a linked place's token counts for its save (upper case too)" "$(j "public.seal_store('$A', 'apple:3000000002', 'apple', '3000000002', false, upper('$TOK_L'), false)" broken)" "true"
check "A's token shown from N, not proven: it doesn't move" "select public.seal_store('$N', 'apple:3000000001', 'apple', '3000000001', false, '$TOK_A', false)::jsonb->>'reason'" "not_yours"
check "it stays on A" "select user_id from public.seal_purchases where purchase_id = 'apple:3000000001'" "$A"
check "A's own place again, not proven: fine (no move)" "$(j "public.seal_store('$A', 'apple:3000000001', 'apple', '3000000001', false, null, false)" moved)" "false"
check "proven (a restore on a fresh install): it moves" "$(j "public.seal_store('$N', 'apple:3000000001', 'apple', '3000000001', false, '$TOK_A', true)" moved)" "true"
check "the old 5-argument seal_store is gone" "select count(*) from pg_proc where proname = 'seal_store'" "1"
refused "players can't call seal_account_is_save" "$(as_player "$A" "select public.seal_account_is_save('$A', '$TOK_A')")" "permission denied for function seal_account_is_save"
check "Delete my account removes B's rows" "delete from auth.users where id = '$B'; select count(*) from public.seal_purchases where user_id = '$B'" "0"

exit $FAIL
