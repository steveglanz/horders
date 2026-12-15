#!/bin/bash
# usage: run.sh <dist> <out> <tag> [places]
D=$1; O=$2; T=$3; P=${4:-"ashvents:ysmeret:8 crucible:grandmotherSlag:10 smeltery:colossus:12"}
cd /home/user/horders
for e in $P; do IFS=: read d b t <<<"$e"
 ( DUNGEON=$d BOSS=$b TIER=$t PARTY=1 MAP=1 FOCUS=1 NOHUD=1 VW=390 VH=844 DSF=1 NAME=$d-trash-$T node docs/art/place-landmarks/shots.cjs $D $O $T 2>&1 | grep -v ERR_FAILED
   DUNGEON=$d BOSS=$b TIER=$t PARTY=1 MAP=1 FOCUS=1 VW=320 VH=568 DSF=1 NAME=$d-trash-320-$T node docs/art/place-landmarks/shots.cjs $D $O $T 2>&1 | grep -v ERR_FAILED ) &
done; wait
