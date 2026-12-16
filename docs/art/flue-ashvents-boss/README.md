# Flue and Ashvents recognisable (batch 6 fix steps 7k + 7l, 16 Dec 2026)

The place-naming second re-run (project files `horders/playtesters/reports/2026-12-16-places-rerun2/SUMMARY.md`) named
the Flue boss room 0 of 4 (four small mouths at the ring read as pale hex blocks; the chimney was in map rooms only)
and the Ashvents 2 of 4 on both shots (the sulphur-yellow floor read as the Strongroom's gold).

- **7k Flue boss room** (`renderer.ts`): one great flue mouth under the fight (`FLUE_MOUTH` 6.6 across, room centre)
  instead of four small ones, its shaft of daylight with soot specks falling in it (`landmarkDressing`, gain
  `FLUE_SHAFT` 0.5, half the map rooms', since it stands between the camera and the boss), and a darker floor tint
  (`FLUE_CLAY.floor` #9a9aa2, was #dcdcdc, which the warm back light turned brown).
- **7l Ashvents** (`kilnroom.ts PLACE_RAMP.vent`): grey-green vent ash floors (map + boss room) and grate crusts; the
  sulphur ramp stays for the crystals round each grate and the yellow fume. The boss room now has the map rooms' flame
  jets on its four grates.
- **Shared:** the flame jets / shaft code moved from `halls3d.ts` to `landmarks.ts landmarkDressing()`, used by both.
  In the boss room it is drawn before the sprites (`renderOrder` -0.5), so it never washes a foe or hero standing in it.
- **Fix found on the way:** in every group/raid boss room the floor landmark had `polygonOffset` on, which at the boss
  camera pulled it over the feet rings (2.4 cm above it): a hero or boss standing on a landmark lost their ring. The boss
  room's landmarks now draw without it (map rooms unchanged; their rings showed). Seen in the Flue shot, the only one
  where the fight stands on a landmark.

Shots: `before-after-boss.jpg`, `before-after-trash.jpg` (each pair before | after, Ashvents then Flue; 390x844, 3D,
HUD hidden, seed 3; the place-names framing). Draws, 4 heroes at 320x568, before -> after (map/boss): Ashvents 75/64 ->
75/66, Flue 67/76 -> 66/79. Max 79 of 96.

Re-make: `npm run build && bash docs/art/warm-places/run.sh dist /tmp/fa/after ashvents flue` (and a build of the base
for before). Judge with the place-names panel (docs/art/place-names/run.sh, new shuffle, places may repeat, 6 testers).
