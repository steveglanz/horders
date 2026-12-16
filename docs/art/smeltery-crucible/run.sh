#!/bin/bash
# usage: bash docs/art/smeltery-crucible/run.sh <dist> <outDir>  (390x844 shots, then 320x568 4-hero draw counts)
cd "$(dirname "$0")/../../.."
bash docs/art/warm-places/run.sh "$1" "$2" crucible smeltery
for pl in crucible:grandmotherSlag:10 smeltery:colossus:12; do IFS=: read p b t <<<"$pl"
  DUNGEON=$p BOSS=$b TIER=$t PARTY=1 MAP=1 FOCUS=1 NOHUD=1 VW=320 VH=568 DSF=1 NAME=$p-trash-320 node docs/art/place-names/shots.cjs "$1" "$2" x 2>&1 | grep draws
  DUNGEON=$p BOSS=$b TIER=$t PARTY=1 FOCUS=1 NOHUD=1 VW=320 VH=568 DSF=1 NAME=$p-boss-320 node docs/art/place-names/shots.cjs "$1" "$2" x 2>&1 | grep draws
done
