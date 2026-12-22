#!/bin/bash
# Batch 14 fix 6a shots: the rooms step 6 flagged (docs/art/place-polish), 390x844, 3D, with docs/art/place-polish/shots.cjs.
# Usage from the repo root after npm run build: OUT=/tmp/cb bash docs/art/clay-beasts/run.sh
# Frame sheets: python3 -I tools/kit/beastsdrawn.py client/hd2d/beastsdrawn.ts frames.png key-frames.png
#               ZOOM=4 node tools/foeframes.cjs out.png ashbuck,ballast
O=${OUT:-/tmp/cb}
for spec in "foundry maelra 5 named ROLE=named" "glarewell lensmother 7 trash MAP=1" "wrackline hessa 13 trash MAP=1" "glarewell lensmother 7 trash2 MAP=2"; do
  set -- $spec
  ( env $5 DUNGEON=$1 BOSS=$2 TIER=$3 FOCUS=1 NOHUD=1 VW=390 VH=844 DSF=1 NAME=$1-$4 timeout 600 node docs/art/place-polish/shots.cjs dist $O x 2>&1 | grep -v ERR_FAILED ) &
done
wait
