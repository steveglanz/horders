#!/bin/bash
# Batch 6 fix 7b: boss-room shots of the group/raid places, 390x844 HUD hidden + 320x568 draw counts, 4 heroes.
# usage: run.sh <dist> <out> <tag>   (uses docs/art/place-names/shots.cjs)
D=$1; O=$2; T=$3
cd "$(dirname "$0")/../../.."
L="hammerdeep ondrel 5
ashvents ysmeret 8
pressworks oskel 12
crucible grandmotherSlag 10
hoard vorhulm 10
smeltery colossus 12
flue regent 15"
echo "$L" | while read d b t; do
  ( DUNGEON=$d BOSS=$b TIER=$t PARTY=1 FOCUS=1 NOHUD=1 VW=390 VH=844 DSF=1 NAME=$d-boss-$T node docs/art/place-names/shots.cjs $D $O x 2>&1 | grep -v ERR_FAILED
    DUNGEON=$d BOSS=$b TIER=$t PARTY=1 FOCUS=1 VW=320 VH=568 DSF=1 NAME=$d-boss-320-$T node docs/art/place-names/shots.cjs $D $O x 2>&1 | grep -v ERR_FAILED ) &
  while [ $(jobs -r | wc -l) -ge 3 ]; do sleep 2; done
done
wait
