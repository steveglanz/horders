#!/usr/bin/env bash
# Runs tools/cp7numbers.sql on tests/fixtures/cp7-events.json in a throwaway local Postgres (never the live database) and
# prints it next to tools/cp7numbers.ts, so the two can be compared. Select only: public.play_events is swapped for the
# fixture's rows read straight from the JSON, so nothing is stored. Needs Postgres's initdb/pg_ctl and psql.
#   bash tools/cp7sqlcheck.sh [report time, default 2026-12-20T00:00:00Z]
set -euo pipefail
cd "$(dirname "$0")/.."
NOW="${1:-2026-12-20T00:00:00Z}"
BIN="$(dirname "$(ls /usr/lib/postgresql/*/bin/initdb 2>/dev/null | tail -1 || command -v initdb)")"
DIR="$(mktemp -d)"; PORT=55437
RUN=""; [ "$(id -u)" = 0 ] && { chown postgres "$DIR"; RUN="runuser -u postgres --"; }
cleanup() { $RUN "$BIN/pg_ctl" -D "$DIR/data" stop -m fast >/dev/null 2>&1 || true; rm -rf "$DIR"; }
trap cleanup EXIT
$RUN "$BIN/initdb" -D "$DIR/data" -A trust -U postgres >/dev/null
$RUN "$BIN/pg_ctl" -D "$DIR/data" -o "-p $PORT -k $DIR -c listen_addresses=''" -l "$DIR/log" start -w >/dev/null
ROWS="(select * from jsonb_to_recordset(\$j\$$(cat tests/fixtures/cp7-events.json)\$j\$::jsonb)
  as x(user_id uuid, session uuid, event text, build text, platform text, data jsonb, at timestamptz))"
echo "== SQL (tools/cp7numbers.sql) at $NOW"
sed -e "/^--/d" -e "s/select now() as now_at/select timestamptz '$NOW' as now_at/" tools/cp7numbers.sql \
  | awk -v rows="$ROWS" '{ gsub(/public\.play_events/, rows); print }' \
  | psql -X -q -h "$DIR" -p "$PORT" -U postgres -v ON_ERROR_STOP=1 -P pager=off
echo "== TS (tools/cp7numbers.ts) at $NOW"
npx --yes tsx tools/cp7numbers.ts tests/fixtures/cp7-events.json "$NOW"
