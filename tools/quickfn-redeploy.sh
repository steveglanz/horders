#!/usr/bin/env bash
# Batch 9 step 4 (16 Dec 2026): rebuild the Quick Delve server check (tools/quickfn.ts) and put it live again when the
# sim has changed. The function only replays runs from its own sim (tools/simhash.ts), so after every merge that
# changes sim/ it must be rebuilt, or every post answers wrong_build. The GitHub job .github/workflows/quick-delve.yml
# runs this on main; by hand it is the same one command, from the repo root:
#
#   SUPABASE_ACCESS_TOKEN=<token> bash tools/quickfn-redeploy.sh
#
# It does nothing (one line) while no SUPABASE_ACCESS_TOKEN is set: the check stays off until Steve turns it on
# (docs/design/quick-delve.md "Turning the check on"). It never creates the function: it only redeploys one that is
# already there (creating it, after migration 0011, is the turning-on step). It skips the upload when the live
# function already answers this sim's hash, and after an upload it waits until it does.
set -euo pipefail
cd "$(dirname "$0")/.."

REF=gadnkjsxpnchmvsjgnum                         # client/cloud.ts URL_BASE
URL="https://$REF.supabase.co/functions/v1/quick-delve"
KEY=$(grep -o "sb_publishable_[A-Za-z0-9_]*" client/cloud.ts | head -1)   # the public key the client sends
CLI="npx --yes supabase@3.6.0"
TSX="npx --yes tsx@4.20.6"

if [ -z "${SUPABASE_ACCESS_TOKEN:-}" ]; then
  echo "Quick Delve check is off (no SUPABASE_ACCESS_TOKEN): nothing deployed."
  exit 0
fi

want=$($TSX tools/simhash.ts)
# The hash the live function answers (GET), or "missing" when there is no function yet.
live_hash() {
  local body code
  body=$(mktemp)
  code=$(curl -sS -o "$body" -w '%{http_code}' -H "apikey: $KEY" "$URL" || echo 000)
  if [ "$code" = 404 ]; then echo missing; else node -e 'try{console.log(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).sim||"unknown")}catch{console.log("unknown")}' "$body"; fi
  rm -f "$body"
}

have=$(live_hash)
echo "Quick Delve: this sim $want, live function $have."
if [ "$have" = missing ]; then
  echo "The quick-delve function doesn't exist yet: nothing deployed. Create it once by hand (docs/design/quick-delve.md)."
  exit 0
fi
if [ "$have" = "$want" ]; then
  echo "Already live on this sim: nothing to do."
  exit 0
fi

$TSX tools/quickfn.ts
# supabase/config.toml sets verify_jwt = false: the function signs the player in itself (server/quick-delve.ts), and
# its GET (the hash check above) must answer without a player. --use-api bundles on Supabase's side (no Docker).
$CLI functions deploy quick-delve --project-ref "$REF" --use-api

for i in 1 2 3 4 5 6; do
  have=$(live_hash)
  if [ "$have" = "$want" ]; then echo "Live function now answers sim $want."; exit 0; fi
  sleep $((i * 5))
done
echo "Deployed, but the live function still answers $have, not $want." >&2
exit 1
