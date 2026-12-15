# Store screenshots and graphics (batch 4 step 7, 15 Dec 2026)

Made from main in 3D on 15 Dec 2026 with `npm run build && node tools/storeshots.cjs <out> phone phonemid ipad feature`.
The full-size files are in the project files under `horders/visuals/store/v5/` (too big for the repo).
Nothing has been uploaded.

## What each store asks for (read 15 Dec 2026)

| Store slot | Rule | Our files |
| --- | --- | --- |
| App Store, iPhone "Dynamic Island (medium display)" | **Required**: at least one iPhone screenshot at this size. 1179 x 2556 or 1206 x 2622 portrait; up to 10; PNG or JPEG, no alpha ([screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications)) | `phonemid-*.png`, 1206 x 2622 |
| App Store, iPhone "Dynamic Island (large display)" | 1260 x 2736, 1290 x 2796 or 1320 x 2868 portrait; optional (Apple scales from another size if missing) | `phone-*.png`, 1290 x 2796 |
| App Store, iPad 13" | **Required while the app runs on iPad.** The iOS target is iPhone and iPad (`TARGETED_DEVICE_FAMILY = "1,2"` in `ios/App/App.xcodeproj/project.pbxproj`). 2064 x 2752 or 2048 x 2732 portrait | `ipad-*.png`, 2064 x 2752 |
| Google Play phone | 2 to 8, PNG or JPEG up to 8 MB, 24-bit PNG no alpha, each side 320-3,840 px, long side at most 2.3x the short; for games at least three 9:16 portrait at 1080 x 1920 or more ([preview assets](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en)) | `phone-*.png` (2796 / 1290 = 2.17) |
| Google Play icon | 512 x 512, 32-bit PNG, up to 1,024 KB | `icon-512.png` from `node tools/storeshots.cjs <out> icons` (unchanged since 27 Nov) |
| Google Play feature graphic | 1024 x 500, JPEG or 24-bit PNG, no alpha | `feature-1b-kilnmother.png`: the Kiln Mother fight with the HUD hidden |
| Google Play tablets and Chromebooks | Optional; at least 4, 1,080-7,680 px, 16:9 or 9:16 | not made; the iPad set can be cropped to 9:16 if wanted |

Apple's page on 15 Dec names the medium Dynamic Island size as the required iPhone one, and says that
if the UI is the same across sizes only the highest required resolution is needed. Check the page again
the day of upload; the script makes every size above, so a change is one command.

Every file is RGB (no alpha), checked with Pillow when made.

**iPad looks weak.** At 1032 x 1376 the game uses its desktop layout: the HUD and ability bar are small
and the fight fills the middle. That is how the game really looks on an iPad today, so the shots are
honest, but they sell it poorly. Either the iPad layout gets a pass before upload, or the app ships
iPhone-only (`TARGETED_DEVICE_FAMILY = "1"`) and needs no iPad shots; that is part of the iPad on/off
decision already on the CP7 list.

Under load some fights missed their freeze condition within the script's time limit (the log says
`timeout <scene>`) and were shot at that moment instead of mid-wind-up; every frame was looked at and
shows the boss and the party in a fight.

## The shots, in store order

1. `1-hub`: the Town of Wick at night with the Hearth, Forge, Trade Hall, Long Hall and Notice Board.
2. `1b-kilnmother`: the Kiln Mother breathing fire, the red cone telling you to get behind her.
3. `2-nhevra`: the Banked Queen in the Coldmarrow winding up the Long Night.
4. `3-ondrel-party`: the Iron Uncle with a party of four in the Hammerdeep.
5. `4-lensmother`: the Glass Heir sweeping her lens in the Glarewell.
6. `5-maelra`: Dowager Bellows over her steam vents in the Drowned Foundry.
7. `6-raid`: Grandmother Slag's Ladle Pour in the Crucible raid, a party of four.
8. `7-ysmeret`: Cousin Fork in the Ashvents with a Slagbinder-led party.

Google Play takes at most 8 phone shots, so all eight fit; Apple takes up to 10.

## Script changes (15 Dec 2026)

- `serve()` now serves `dist/` as files. It used to answer every path with `index.html`, which left the
  3D view without `hd2d.js` once the 3D code moved to its own file.
- The page first saves a hero that has delved, so phones open on the town, not the first-time
  "Tap to wake" title.
- New sizes `phonemid`, `ipad`, `feature`, and the Kiln Mother scene.
