# Store screenshots and graphics (v7, batch 10 step 8, 17 Dec 2026)

v7 made from main e426a6c in 3D on 17 Dec 2026 with `npm run build && node tools/storeshots.cjs <out> phonemid phone feature`
(about 30 minutes on software GL). Full-size files and a contact sheet are in the project files under
`horders/visuals/store/v7/`. 23 files, all RGB (checked with Pillow): 11 `phonemid-*` (1206 x 2622), 11 `phone-*` (1290 x 2796),
`feature-1b-kilnmother.png` (1024 x 500); every scene met its freeze condition (log: no errors). Nothing has been uploaded.

What v7 adds over v6, as the roadmap step asks:
- **Batch 9's landmarks in frame.** The four later raid and group shots now use scene option `stage` (below), so each
  boss room's standing landmark is on screen: the Crucible's brim-full molten pot (`6-raid`), the Ashvents' twin vent
  stacks (`7-ysmeret`), and two new shots, the Smeltery's Colossus legs over the molten river (`9-colossus`) and the
  Flue's round chimney stack (`10-regent`). In v6 the camera followed the fight to the room's south side and none of
  them showed.
- **The Seal shot (fix step 8a, 17 Dec 2026).** `phonemid-11-seal.png` and `phone-11-seal.png`, made on top of batch 10
  step 3 (PR #1335) with `node tools/storeshots.cjs <out> seal`: a hero who has won tier 6, `?seal=1`, the Delve
  sheet's "The Court's First Seal · See what's behind ›" tapped, so the sheet shows the sealed door, what's behind it,
  the promise and Break the Seal. It backs the listing's "one purchase opens every door" line. The button reads
  "Break the Seal · Not on sale yet" because no store answers here (no product exists yet); re-shoot this one scene
  once Steve's `horders.seal` product exists, in a store build, so the button shows the store's own price. No price was
  made up for the shot. Contact sheet redone in the store order below (25 files now).
- The 3D accessibility pass (batch 9 step 7) changes nothing in these shots: they use the default palette.

Store order for v7 (Apple takes up to 10, Google Play up to 8):
1. `1-hub`, 2. `1b-kilnmother`, 3. `5-maelra`, 4. `9-colossus`, 5. `6-raid`, 6. `10-regent`, 7. `8-pressworks`,
8. `11-seal` (Google Play stops here), 9. `7-ysmeret`, 10. `3-ondrel-party` (Apple stops here); `2-nhevra` and
`4-lensmother` are spares.

## Script changes (17 Dec 2026, v7)

- Scene option `stage: true | { hy, by }`: when the boss has been in for 7 s, put the party just south of the room's
  middle (y `hy`, default 60) and the boss beside them (x 130, y `by`, default 70), run at normal speed until a boss
  wind-up is 40% done (or 20 s), then freeze. The camera follows the hero, so this keeps the north-rim landmark under
  the boss panel instead of off the top. The Crucible uses `{ hy: -40, by: -20 }` (its pot sits further in).
- New scenes `9-colossus` (Smeltery, tier 10) and `10-regent` (Flue, tier 11), each a party of four with bots.
- New target `seal` (in the default set): `sealShot()` loads `?seal=1` with a saved hero at maxTier 7, taps the Delve
  sheet's Seal row and shoots `phonemid-11-seal` and `phone-11-seal`; it logs an error if the row or the sheet is missing.

---

# v6 (batch 7 step 8, 16 Dec 2026)

v6 made from main 6cb1df3 in 3D on 16 Dec 2026 with `npm run build && node tools/storeshots.cjs <out> phonemid phone feature`
(about 25 minutes on software GL). The full-size files are in the project files under `horders/visuals/store/v6/`
(too big for the repo). v5 (15 Dec, before the clay rooms reached every place, the Pressworks' clay press tools and
the Court's taunts) stays in `v5/` for comparison. Nothing has been uploaded.

What v6 adds over v5, as the roadmap step asks:
- **A Court boss mid-taunt:** `5-maelra` freezes while Dowager Bellows' line is in the banner, with her beside the hero
  (scene option `say` in `tools/storeshots.cjs`: the name on the banner, her within 190 px of the hero).
- **Clay rooms:** `8-pressworks` is a room of the Pressworks' clay press tools (Press Weight mid-slam, the Mallet) with a
  party of four, a few seconds in.
- **A raid with bots:** `6-raid` (Grandmother Slag's Ladle Pour in the Crucible, three bot allies), as in v5.

In the v6 run `7-ysmeret` (both sizes) and the large `2-nhevra` missed their freeze condition within the time limit
and were shot at that moment; each frame was looked at and shows the boss and the party mid-fight (the Banked Queen's
Long Night bar is up). Every file is RGB, no alpha (checked with Pillow). 19 files: 9 `phone-*`, 9 `phonemid-*`,
`feature-1b-kilnmother.png`.

Earlier set (v5, batch 4 step 7, 15 Dec 2026): made the same way, `v5/`.
## What each store asks for (read 15 Dec 2026)

| Store slot | Rule | Our files |
| --- | --- | --- |
| App Store, iPhone "Dynamic Island (medium display)" | **Required**: at least one iPhone screenshot at this size. 1179 x 2556 or 1206 x 2622 portrait; up to 10; PNG or JPEG, no alpha ([screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications)) | `phonemid-*.png`, 1206 x 2622 |
| App Store, iPhone "Dynamic Island (large display)" | 1260 x 2736, 1290 x 2796 or 1320 x 2868 portrait; optional (Apple scales from another size if missing) | `phone-*.png`, 1290 x 2796 |
| Google Play phone | 2 to 8, PNG or JPEG up to 8 MB, 24-bit PNG no alpha, each side 320-3,840 px, long side at most 2.3x the short; for games at least three 9:16 portrait at 1080 x 1920 or more ([preview assets](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en)) | `phone-*.png` (2796 / 1290 = 2.17) |
| Google Play icon | 512 x 512, 32-bit PNG, up to 1,024 KB | `icon-512.png` from `node tools/storeshots.cjs <out> icons` (unchanged since 27 Nov) |
| Google Play feature graphic | 1024 x 500, JPEG or 24-bit PNG, no alpha | `feature-1b-kilnmother.png`: the Kiln Mother fight with the HUD hidden |
| Google Play tablets and Chromebooks | Optional; at least 4, 1,080-7,680 px, 16:9 or 9:16 | not made; `tools/storeshots.cjs <out> ipad` makes a tablet set that could be cropped to 9:16 if wanted |

Apple's page on 15 Dec names the medium Dynamic Island size as the required iPhone one, and says that
if the UI is the same across sizes only the highest required resolution is needed. Check the page again
the day of upload; the script makes every size above, so a change is one command.

Every file is RGB (no alpha), checked with Pillow when made.

**No iPad shots: 1.0 is iPhone only** (batch 5 step 7, 15 Dec 2026). Apple's page says iPad shots
are "Required if app runs on iPad", and "iPad (if your app supports iPadOS): At least one screenshot for
iPad 13-inch display". The iOS target is now iPhone only (`TARGETED_DEVICE_FAMILY = 1` in
`ios/App/App.xcodeproj/project.pbxproj`), so the App Store needs no iPad set. Why: on an iPad
(1032 x 1376) the game uses its desktop layout, with a small HUD and ability bar, so the shots sold it
poorly; Steve plays on an iPhone 15 Pro Max. iPad comes back after launch with a layout pass and its
own shots. The `ipad-*.png` files in `v5/` are kept for that, not for upload; `storeshots.cjs` still
makes them on request (`ipad` target), so leave it out of the command for 1.0.

Under load some fights missed their freeze condition within the script's time limit (the log says
`timeout <scene>`) and were shot at that moment instead of mid-wind-up; every frame was looked at and
shows the boss and the party in a fight.

## The shots, in store order (v6)

1. `1-hub`: the Town of Wick at night with the Hearth, Forge, Trade Hall, Long Hall and Notice Board.
2. `1b-kilnmother`: the Kiln Mother breathing fire, the red cone telling you to get behind her.
3. `5-maelra`: Dowager Bellows over her steam vents in the Drowned Foundry, saying her piece in the banner.
4. `6-raid`: Grandmother Slag's Ladle Pour in the Crucible raid, a party of four with bots.
5. `8-pressworks`: a Press Weight's slam and a Mallet in the Pressworks, a party of four with bots.
6. `3-ondrel-party`: the Iron Uncle with a party of four in the Hammerdeep.
7. `2-nhevra`: the Banked Queen in the Coldmarrow winding up the Long Night.
8. `4-lensmother`: the Glass Heir sweeping her lens in the Glarewell.
9. `7-ysmeret`: Cousin Fork in the Ashvents with a Slagbinder-led party (Apple only: Google Play takes at most 8).

Apple takes up to 10, so all nine go there; Google Play takes 1-8.

## Script changes (15 Dec 2026)

- `serve()` now serves `dist/` as files. It used to answer every path with `index.html`, which left the
  3D view without `hd2d.js` once the 3D code moved to its own file.
- The page first saves a hero that has delved, so phones open on the town, not the first-time
  "Tap to wake" title.
- New sizes `phonemid`, `ipad`, `feature`, and the Kiln Mother scene.

## Script changes (16 Dec 2026, v6)

- Scene option `say: '<boss name>'`: freeze while that boss's taunt (GameScene `bossSay`) is in the banner, with the
  boss within 190 px of the hero so both are in frame. The taunt scene's hero is the Cutwick (melee), so the boss
  stays close; with the Lumen she kited out of frame.
- New scene `8-pressworks`: the Pressworks' `weightMallet` pack at tier 10 with a party of four (the `mouldWeight`
  pack filled the frame with "Warded!" floaters).
