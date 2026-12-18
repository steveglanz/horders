#!/bin/bash
# Every place against the Kiln (batch 14 step 6): trash (map room 1), named (the named gate, else pack C) and boss room per place, 390x844, 3D.
# Usage from the repo root after npm run build: OUT=/tmp/pp bash docs/art/place-polish/run.sh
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
O=${OUT:-/tmp/pp}
echo "$L" | while read d b t p; do
  P=""; [ "$p" = 1 ] && P=1
  for k in trash named boss; do
    case $k in trash) X="MAP=1";; named) X="ROLE=named";; boss) X="";; esac
    ( env $X DUNGEON=$d BOSS=$b TIER=$t PARTY=$P FOCUS=1 NOHUD=1 VW=390 VH=844 DSF=1 NAME=$d-$k timeout 600 node docs/art/place-polish/shots.cjs dist $O x 2>&1 | grep -v ERR_FAILED ) &
    while [ $(jobs -r | wc -l) -ge 4 ]; do sleep 2; done
  done
done
wait
