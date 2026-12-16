#!/bin/bash
# Flue map room + boss room as the place-naming panel sees them (390x844, 4 heroes, HUD hidden). TAG=before|after.
# Usage: npm run build && TAG=after bash docs/art/flue-smoke/run.sh [outDir]
cd "$(dirname "$0")/../../.."
OUT=${1:-/tmp/flue-smoke}; TAG=${TAG:-after}
DUNGEON=flue BOSS=regent TIER=15 PARTY=1 MAP=1 FOCUS=1 NOHUD=1 VW=${VW:-390} VH=${VH:-844} DSF=1 NAME=flue-trash-$TAG node docs/art/place-names/shots.cjs dist "$OUT" x 2>&1 | grep -v ERR_FAILED
DUNGEON=flue BOSS=regent TIER=15 PARTY=1 FOCUS=1 NOHUD=1 VW=${VW:-390} VH=${VH:-844} DSF=1 NAME=flue-boss-$TAG node docs/art/place-names/shots.cjs dist "$OUT" x 2>&1 | grep -v ERR_FAILED
