#!/usr/bin/env bash
# Batch 7 step 6 (docs/design/save-wipe.md): runs migration 0012's save wipe on a THROWAWAY local Postgres, never a live
# database. It starts a scratch server in a temp folder (socket only, no TCP), stubs Supabase's auth schema and roles,
# applies migrations 0001 + 0009 (hero_saves, save_links, store_save) and 0012, loads tests/fixtures/savewipe/*.json,
# calls the wipe twice and checks every row against sim/savewipe.ts wipeSave (via vite-node), that link rows stay, and
# the store_save epoch guard. Needs Postgres 14+ binaries (initdb, pg_ctl, psql) on PATH or in
# /usr/lib/postgresql/*/bin. As root it runs the server as the `postgres` user.
set -euo pipefail
cd "$(dirname "$0")/.."
PGBIN=$(dirname "$(command -v initdb 2>/dev/null || ls /usr/lib/postgresql/*/bin/initdb | tail -1)")
EPOCH=1
TITLE='the Early Kindler'
TMP=$(mktemp -d)
chmod 777 "$TMP"
AS=""
if [ "$(id -u)" = 0 ]; then AS="runuser -u postgres --"; fi
cleanup() { $AS "$PGBIN/pg_ctl" -D "$TMP/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$TMP"; }
trap cleanup EXIT
$AS "$PGBIN/initdb" -D "$TMP/data" -U postgres -A trust >/dev/null
$AS "$PGBIN/pg_ctl" -D "$TMP/data" -o "-k $TMP -p 54329 -c listen_addresses=''" -l "$TMP/log" -w start >/dev/null
PSQL=("$PGBIN/psql" -h "$TMP" -p 54329 -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt)

# Supabase's pieces the migrations lean on: the roles, auth.users and auth.uid() (here read from a session setting).
"${PSQL[@]}" -f tools/savewipe-stub.sql >/dev/null
for m in 0001_cloud_saves_world_boss 0009_link_saves 0012_save_wipe; do
  "${PSQL[@]}" -f "supabase/migrations/$m.sql" >/dev/null
done

# One player per fixture.
i=0
declare -A UID_OF
for f in tests/fixtures/savewipe/*.json; do
  i=$((i+1)); n=$(basename "$f" .json); u=$(printf '00000000-0000-0000-0000-%012d' "$i"); UID_OF[$n]=$u
  "${PSQL[@]}" -v u="$u" -v h="$(cat "$f")" -f tools/savewipe-load.sql >/dev/null
done
# A link from a second place to the old played save: it must survive the wipe.
LINKED=00000000-0000-0000-0000-000000000099
"${PSQL[@]}" -v u="$LINKED" -v o="${UID_OF[old-played]}" -f tools/savewipe-link.sql >/dev/null

echo "first call:  $("${PSQL[@]}" -c "select public.wipe_saves_for_launch($EPOCH, '$TITLE')")"
echo "second call: $("${PSQL[@]}" -c "select public.wipe_saves_for_launch($EPOCH, '$TITLE')")"

fail=0
for f in tests/fixtures/savewipe/*.json; do
  n=$(basename "$f" .json)
  got=$("${PSQL[@]}" -c "select hero from public.hero_saves where user_id = '${UID_OF[$n]}'")
  want=$(npx vite-node tools/savewipe-expect.ts "$f" "$EPOCH" "$TITLE")
  same=$(echo "select (:'a')::jsonb = (:'b')::jsonb" | "${PSQL[@]}" -v a="$got" -v b="$want")
  if [ "$same" = t ]; then echo "PASS $n matches wipeSave"; else echo "FAIL $n"; echo "  sql: $got"; echo "  ts:  $want"; fail=1; fi
done

links=$("${PSQL[@]}" -c "select count(*) from public.save_links")
if [ "$links" = 1 ]; then echo "PASS link row kept"; else echo "FAIL link rows $links"; fail=1; fi

# store_save as the linked place: pushing the old save back over the wiped one must be refused; a new-epoch save is stored.
push() { "${PSQL[@]}" -v uid="$LINKED" -v h="$1" -f tools/savewipe-push.sql | tail -1; }
r1=$(push "$(cat tests/fixtures/savewipe/old-played.json)")
r2=$(push '{"version":1,"runs":1,"epoch":1}')
echo "old save pushed after wipe: $r1"
echo "new save pushed after wipe: $r2"
case "$r1" in *old_save*) echo "PASS old save refused";; *) echo "FAIL old save not refused"; fail=1;; esac
case "$r2" in *'"ok" : true'*) echo "PASS new save stored";; *) echo "FAIL new save"; fail=1;; esac
if [ $fail = 0 ]; then echo "ALL PASS"; else echo "FAILED"; exit 1; fi
