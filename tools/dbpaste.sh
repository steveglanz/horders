#!/usr/bin/env bash
# Prints the migrations from a number on (default 0015: 0011-0014 were live on 25 Dec 2026) as ONE piece of SQL, in file
# order, inside one transaction: if any line fails, nothing changes. For Steve to paste into Supabase > SQL Editor
# (docs/store/closed-test.md, phase F). It only prints; it never talks to a database.
#   bash tools/dbpaste.sh [first] > paste.sql
# tools/securitysqlcheck.sh runs this same text, twice, on a scratch Postgres in the state the live database is in.
set -euo pipefail
cd "$(dirname "$0")/.."
first=${1:-0015}
echo "-- Horders database, migrations from $first on, one transaction. Made by tools/dbpaste.sh."
echo "begin;"
for f in supabase/migrations/[0-9]*.sql; do
  n=$(basename "$f"); n=${n%%_*}
  if [[ ! "$n" < "$first" ]]; then echo; echo "-- ===== $(basename "$f") ====="; cat "$f"; echo; fi
done
echo "commit;"
