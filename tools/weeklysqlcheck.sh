#!/usr/bin/env bash
# Runs tools/weeklyreport.sql on tests/fixtures/cp7-events.json in a throwaway local Postgres (never the live database)
# and checks it gives the same rows, in the same order, as `tools/weeklyreport.ts --rows` (batch 9 step 6). Select only:
# public.play_events is swapped for the fixture's rows read straight from the JSON, so nothing is stored. Needs
# Postgres's initdb/pg_ctl and psql. Exits 1 on any difference.
#   bash tools/weeklysqlcheck.sh [report time ...; default 2026-12-20T00:00:00Z and 2026-12-18T11:00:00Z]
set -euo pipefail
cd "$(dirname "$0")/.."
TIMES=("$@"); [ ${#TIMES[@]} -gt 0 ] || TIMES=(2026-12-20T00:00:00Z 2026-12-18T11:00:00Z)
BIN="$(dirname "$(ls /usr/lib/postgresql/*/bin/initdb 2>/dev/null | tail -1 || command -v initdb)")"
DIR="$(mktemp -d)"; PORT=55438
RUN=""; [ "$(id -u)" = 0 ] && { chown postgres "$DIR"; RUN="runuser -u postgres --"; }
cleanup() { $RUN "$BIN/pg_ctl" -D "$DIR/data" stop -m fast >/dev/null 2>&1 || true; rm -rf -- "${DIR:?}"; }
trap cleanup EXIT
$RUN "$BIN/initdb" -D "$DIR/data" -A trust -U postgres >/dev/null
$RUN "$BIN/pg_ctl" -D "$DIR/data" -o "-p $PORT -k $DIR -c listen_addresses=''" -l "$DIR/log" start -w >/dev/null
ROWS="(select * from jsonb_to_recordset(\$j\$$(cat tests/fixtures/cp7-events.json)\$j\$::jsonb)
  as x(user_id uuid, session uuid, event text, build text, platform text, data jsonb, at timestamptz))"
FAIL=0
for NOW in "${TIMES[@]}"; do
  SQL_OUT="$(sed -e "/^--/d" -e "s/select now() as now_at/select timestamptz '$NOW' as now_at/" tools/weeklyreport.sql \
    | awk -v rows="$ROWS" '{ gsub(/public\.play_events/, rows); print }' \
    | psql -X -q --csv -h "$DIR" -p "$PORT" -U postgres -v ON_ERROR_STOP=1 -P pager=off | tail -n +2)"
  TS_OUT="$(npx --yes tsx tools/weeklyreport.ts tests/fixtures/cp7-events.json "$NOW" --rows)"
  if [ "$SQL_OUT" = "$TS_OUT" ]; then
    echo "== $NOW: SQL = TS ($(printf '%s\n' "$SQL_OUT" | wc -l) rows, same order)"
  else
    echo "== $NOW: SQL and TS differ (< SQL, > TS)"
    diff <(printf '%s\n' "$SQL_OUT") <(printf '%s\n' "$TS_OUT") || true
    FAIL=1
  fi
done
exit $FAIL
