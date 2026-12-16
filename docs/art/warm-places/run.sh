#!/bin/bash
# usage: bash docs/art/warm-places/run.sh <dist> <outDir> [places...]  (place-names shots.cjs, 390x844, 3D, HUD hidden)
cd /home/user/horders
D=$1; O=$2; shift 2
L="kiln kilnMother 2 0
ashvents ysmeret 8 1
crucible grandmotherSlag 10 1
smeltery colossus 12 1
flue regent 15 1
foundry maelra 5 0
pressworks oskel 12 1"
echo "$L" | while read d b t p; do
  [ -n "$*" ] && ! echo " $* " | grep -q " $d " && continue
  P=""; [ "$p" = 1 ] && P=1
  ( DUNGEON=$d BOSS=$b TIER=$t PARTY=$P MAP=1 FOCUS=1 NOHUD=1 VW=390 VH=844 DSF=1 NAME=$d-trash node docs/art/place-names/shots.cjs $D $O x 2>&1 | grep -v ERR_FAILED
    DUNGEON=$d BOSS=$b TIER=$t PARTY=$P FOCUS=1 NOHUD=1 VW=390 VH=844 DSF=1 NAME=$d-boss node docs/art/place-names/shots.cjs $D $O x 2>&1 | grep -v ERR_FAILED ) &
  while [ $(jobs -r | wc -l) -ge 3 ]; do sleep 2; done
done
wait
