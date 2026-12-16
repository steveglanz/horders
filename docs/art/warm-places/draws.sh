#!/bin/bash
# usage: bash docs/art/warm-places/draws.sh <dist> <outDir>  (4 heroes, 320x568: prints hd2d draw calls per room)
cd /home/user/horders
D=$1; O=$2
L="kiln kilnMother 2
ashvents ysmeret 8
crucible grandmotherSlag 10
smeltery colossus 12
flue regent 15
foundry maelra 5"
echo "$L" | while read d b t; do
  ( DUNGEON=$d BOSS=$b TIER=$t PARTY=1 MAP=1 FOCUS=1 NOHUD=1 VW=320 VH=568 DSF=1 NAME=$d-trash node docs/art/place-names/shots.cjs $D $O x 2>&1 | grep draws
    DUNGEON=$d BOSS=$b TIER=$t PARTY=1 FOCUS=1 NOHUD=1 VW=320 VH=568 DSF=1 NAME=$d-boss node docs/art/place-names/shots.cjs $D $O x 2>&1 | grep draws ) &
  while [ $(jobs -r | wc -l) -ge 3 ]; do sleep 2; done
done
wait
