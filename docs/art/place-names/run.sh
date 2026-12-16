#!/bin/bash
# place boss tier party
cd /home/user/horders
L="kiln kilnMother 2 0
foundry maelra 5 0
glarewell lensmother 7 0
coldmarrow nhevra 10 0
wrackline hessa 13 0
hammerdeep ondrel 5 1
ashvents ysmeret 8 1
pressworks oskel 12 1
crucible grandmotherSlag 10 1
hoard vorhulm 10 1
smeltery colossus 12 1
flue regent 15 1"
echo "$L" | while read d b t p; do
  P=""; [ "$p" = 1 ] && P=1
  ( DUNGEON=$d BOSS=$b TIER=$t PARTY=$P MAP=1 FOCUS=1 NOHUD=1 VW=390 VH=844 DSF=1 NAME=$d-trash node docs/art/place-names/shots.cjs dist ${OUT:-/tmp/pn/raw} x 2>&1 | grep -v ERR_FAILED
    DUNGEON=$d BOSS=$b TIER=$t PARTY=$P FOCUS=1 NOHUD=1 VW=390 VH=844 DSF=1 NAME=$d-boss node docs/art/place-names/shots.cjs dist ${OUT:-/tmp/pn/raw} x 2>&1 | grep -v ERR_FAILED ) &
  while [ $(jobs -r | wc -l) -ge 3 ]; do sleep 2; done
done
wait
