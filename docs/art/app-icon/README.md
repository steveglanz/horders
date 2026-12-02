# App icon and splash

Steve picked this icon on 02 Dec 2026 (round 9, option A, in the "Design a new app icon" thread; the old hoard beast
emblem from PR #850 read as an ant's face). It shows what the game is: our tank, the **Bulwark**, braced with his
shield in front of the **Iron Uncle**, the Hammerdeep boss, who has his axe raised. Both are the game's own sprites
(Bulwark: CraftPix Free Fantasy Knight, Iron Uncle: chierit Boss: Minotaur, CC BY 4.0; see docs/art/credits.md). The
knight is repainted with the boss's colours (navy lines instead of black, softer value steps) so the two read as one
picture. No text, so no font and no name check.

## Making it

```
python3 -I tools/kit/appicon.py
```

reads `client/hd2d/kitsprites.ts` and `kitbosses.ts` (no packs needed), builds a 128 px pixel-art scene and writes:

| File | Used for |
| --- | --- |
| `assets/icon-only.png` (1024, 8x nearest) | source for `npx @capacitor/assets generate` |
| `assets/icon-foreground.png`, `assets/icon-background.jpg` | Android adaptive layers (figures shrunk into the safe zone over the glow) |
| `assets/splash.jpg` (2732) | splash source |
| `client/public/apple-touch-icon.png` (180) | iPhone Home Screen |
| favicon in `client/index.html` | 64 px PNG data URI |
| `docs/store/icons/icon-*.png` | store listing sizes |
| `ios/.../AppIcon-512@2x.png` | iOS app icon |
| `android/.../mipmap-*/ic_launcher*.png` | Android launcher icons, every density |
| `android/.../drawable*/splash.png` | Android splash |

The iOS splash images in `ios/App/App/Assets.xcassets/Splash.imageset` are still Capacitor's defaults (they never had
our art); regenerate them with `npx @capacitor/assets generate` when the iOS build is set up.

`pixel-icon-outputs.png` shows the 1024 icon, the Android round and legacy icons, a 48 px icon and a phone splash.
Mockups from every round are in the project files, horders/visuals/icon-options/.
