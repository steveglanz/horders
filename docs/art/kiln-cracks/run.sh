#!/bin/bash
# Re-makes the before/after shots: run.sh <before-dist> <after-dist> <outDir>
# Uses docs/art/place-names/shots.cjs (the place panel's own framing: 390x844, 3D, HUD hidden).
cd "$(dirname "$0")/../../.."
for D in "$1:before" "$2:after"; do dd=${D%%:*}; tg=${D##*:}
  DUNGEON=kiln BOSS=kilnMother TIER=2 MAP=1 FOCUS=1 NOHUD=1 VW=390 VH=844 DSF=1 NAME=trash-$tg node docs/art/place-names/shots.cjs "$dd" "$3" x
  DUNGEON=kiln BOSS=kilnMother TIER=2 FOCUS=1 NOHUD=1 VW=390 VH=844 DSF=1 NAME=boss-$tg node docs/art/place-names/shots.cjs "$dd" "$3" x
  # Draw check: 4 heroes at 320x568, map room and boss room.
  for M in 1 ""; do DUNGEON=kiln BOSS=kilnMother TIER=2 PARTY=1 MAP=$M FOCUS=1 NOHUD=1 VW=320 VH=568 DSF=1 NAME=p4-$tg-m$M node docs/art/place-names/shots.cjs "$dd" "$3" x; done
done
