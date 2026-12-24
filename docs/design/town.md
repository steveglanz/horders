# The town of Wick: the hub as a town at night (spec for the build)

*Design + visuals, 11 Dec 2026. Roadmap "Next batch (11 Dec 2026, evening)" step 6; step 7 builds it. Pillars 1 (a dungeon night in your pocket) and 5 (one world, one voice). Sources: [world.md](world.md) "Wick, the last town", [unlock-curve.md](unlock-curve.md), roadmap "What changes" (Hub row), art direction "fired clay, one hand" (teams/visuals.md item 9; UI kit `client/clay.css`). Decided by the design team under Steve's standing "answer all open questions" (25 Nov) and "nothing waits on me" (11 Dec). New names and lines are listed at the end for Steve's veto.*

**Mock:** [shots/town/](shots/town/) (390x844 and 320x568). `mock.html` is a layout mock, not the art: the buildings are placeholders drawn in the glaze palette so the layout, the unlock states and the sizes can be judged. `node docs/design/shots/town/shot.cjs <outDir>` re-takes the shots.

| File | What it shows |
|---|---|
| `town-home-390x844.png`, `town-home-320x568.png` | A new player after the opening: the Hearth, the Forge (with its Upgrade badge), every other building dark |
| `town-full-390x844.png`, `town-full-320x568.png` | Every building lit (Forge, Trade Hall, Long Hall, Notice Board, Journal) |
| `town-sheet-390x844.png` | The Delve sheet open over the town (place, tier, prep chips) |

## The idea in one paragraph

The hub stops being four tabs of panels and becomes **one fixed scene**: Wick at night, seen from above the square. The **Hearth** burns in the middle, the **mouth of the Hoard** glows at the bottom of the hill, and the buildings stand round the square. A building is **dark until its system unlocks**; then its windows light, it gets a name plate, and tapping it opens what today's tab or chip opens. Under the scene sit the Hearthkeeper's line, the place-and-tier pill and one big **Delve** button. A new player sees Delve plus one lit building (the Forge). Nothing locked is ever labelled.

## Screen layout (portrait, 390x844 and down to 320x568)

Top to bottom:

1. **Top bar** (one row, clay pills, ~44 px): embers (today's `#emberCount` pill), the hero chip (class glyph, class name, level: today's `#heroStrip`; the class name drops below 360 px wide), settings (today's `#setBtn`). The **Bags** pill goes: the Forge building is the door to Bags & Forge.
2. **The scene**: one `<canvas>`, drawn at a fixed logical size of **192 x 240 pixels** (128 x 160 until 23 Dec 2026), scaled so an art pixel is a whole number of screen pixels (rule 1, one pixel grid; `townScale`: 390x844 gives x2, 320x568 gives x1.5): `s = floor(min(width / 128, (height - top - bottom) / 160))`. 390x844 gives x3 (384 x 480), 320x568 gives x2 (256 x 320). *Batch 17 step 6: 375 px phones get x3 too (`SIDE_CROP`), and the sky and square run on to the screen's edges (`drawTownWings`).* The scene sits on the bottom edge of its box (the Hoard's mouth touches the line under it); the space above is night sky (ink with the 2 px checker `clay.css` already uses for screens).
3. **Name plates**: HTML buttons over the canvas, one per lit building (and, past the home hub, a grey one per shut building: batch 16 step 5zzzza), placed at the building's logical spot x `s`. Each is a clay pill (`.pill` look) at least 44 px tall in its hit area (the plate plus the building under it). A badge sits on the plate (see Badges).
4. **Under the scene**, in a fixed foot:
   - **The Hearthkeeper's line** (today's `#keeperLine`), as a light clay speech bubble pointing up at her figure by the Hearth. Shown only when she has a line (as today). Below 700 px tall it runs her name inline, wraps to at most two rows (every line fits, `tools/keeperfit.cjs`) and fades after 6 s, so it never covers the Hoard's mouth for long.
   - **The place pill**: "Drowned Foundry · Tier 6 · 2 Omens ▾". Tapping it opens the **Delve sheet**. On the home hub it reads "Kiln Depths · Tier 1" with no arrow (nothing to choose yet), which keeps the 11 Dec playtest ruling that the home hub names the Kiln Depths.
   - **The Delve button** (today's `#startBtn`, same text rules: "Delve · Foundry 6", "Needs a party or bots").

The **tab bar (`#tabbar`) goes**. Its four tabs become the Hearth (Delve sheet), the Trade Hall (Hero), the Forge (Bags) and the Long Hall (Group).

**Wide screens** (today's non-tab layout, wider than 899 px and taller than 599 px): the scene sits in the left column at a larger whole-number scale, and the open building's pane fills the right column (the Delve pane is open by default). No separate desktop design. *Built 11 Dec (shots [shots/town/wide/](shots/town/wide/)): the place pill is hidden there (the Delve pane is already open), the Bags pill goes as on phones, and the back button reads "Delve".*

## The buildings

Each building is one system. "Today" names the hub code it replaces; the build keeps that code and only moves the door to it (roadmap step 7: "the old hub tabs keep working behind the buildings").

| Building | Spot in the scene | System | Lit when (the check in code) | Opens | Replaces today |
|---|---|---|---|---|---|
| **The Hearth** (+ the Delve button) | Middle of the square | Delve: place, tier, Omens, Dares, the Court's Mood, Delver's Key, party and Grit lines | Always (it is the Play button) | The **Delve sheet**: today's Delve pane (`[data-pane="delve"]`: `#tiers` with the dungeon cards, the tier row, `tierRuleLine`, `partyLine`, `gritLine`, `prepChips`) moved into a bottom sheet, opened from the place pill | The Delve tab, `#heroStrip`'s spot, the "Choose a delve" header |
| **The Forge** | Lower left, chimney and anvil | Bags, gear, Upgrade, Temper, Salvage | After the opening (the hub is never shown before it; `opening.ts` sends a save with no delves to the wake screen) | `hub.openBag()` (today's Bags & Forge overlay, `#bag`) | `#bagBtn`, the tab bar's Bags tab, `#homeNext`'s Upgrade button |
| **The Trade Hall** | Upper left; five small windows, one per trade | The hero: class switch, talents, ability options, gear summary | `!homeHub(h)` (from the second delve; today the Hero tab shows from then too) | The Hero pane (`[data-pane="hero"]`: `#heroCard`, `#classes`) as a full-screen building view | The tab bar's Hero tab, `#heroStrip` (the top-bar hero chip opens the Trade Hall once it is lit) |
| **The Long Hall** | Top middle, the long roof | Play together: Quick join, host, join by code, Fill with bots for a host; the world boss card | `!homeHub(h)` (same moment; the Group tab shows from then today) | The Group pane (`[data-pane="group"]`: `#worldBoss`, `#coop`) as a building view | The tab bar's Group tab, `#groupBadge`, the party chip (`[data-group]`) |
| **The Notice Board** | Lower right, a board on two posts | Quick Delve, Boss Rush, the Weekly Cache | `boardOpen(h)` (`sim/noticeboard.ts`: 3 finished delves) | The Notice Board sheet (`openPrep('board')`, `boardLine(true)` with `quickLine`, `rushLine`, the Cache) | The Notice Board prep chip (`board-chip`); its "New" / "pick N" / "+embers" tag moves to the plate |
| **The Journal** (the Hearthkeeper's house) | Upper right, a book sign over the door | Places, Treasures, Deeds | `journalOpen(h)` (`sim/journal.ts`: a second boss felled) | The Journal sheet (today's `journalButton()` handler) | The Journal button inside `#heroCard` |

**Order a new player meets them:** the opening, then the Forge (Play + 1). Second delve: the Trade Hall and the Long Hall (Play + 3; two new at once, inside the unlock curve's "at most 2 new things at once"). Third delve: the Notice Board. Second boss: the Journal. This is exactly when today's tabs and chips appear, so no unlock trigger changes and no save changes.

**Not buildings** (they stay where they are): Settings (top bar gear), the Omens / Dares / Mood / Key chips (inside the Delve sheet), the season chip (removed by batch step 5; no building for seasons until Season 1 is designed).

**Dark buildings** are drawn as plain dark houses: no plate, no badge, no tap, no "unlocks at" text (unlock-curve rule: nothing locked is labelled). They are scenery until they light.

## States and motion

- **Lit vs dark:** lit = gold windows with a 1-pixel highlight, a door glow, and a small warm pool of dithered clay on the ground at the door. Dark = ink windows, no pool. Ambient stays cool and dim; warm light only at fires and lit doors (art direction rule 5). No full-screen warm wash, no blur, no glow.
- **The Hearth burns brighter as embers come home** (world.md). Four fire sizes by the hero's top tier: tiers 1-3 small, 4-6, 7-9, 10 and up roaring (`h.maxTier`; one rule, no new save field). The warm pool round it grows with it.
- **A building lighting for the first time** (the first hub visit after its trigger): its windows light one by one over ~0.6 s with the `open` sound, its plate drops in with a "New" badge, and the Hearthkeeper says that building's first line (see Lines). Shown once, kept in localStorage like today's `BOARD_READ_KEY` / `JOURNAL_READ_KEY` (one key per building, e.g. `wick.lit.<building>`).
- **Since 23 Dec 2026 the town is alive** (Steve: "Improve town styling / animation to feel more alive"; `client/townscene.ts`): the Hearth's light breathes over walls and faces, chimneys smoke, the flag and the board's papers move in the wind, the smith strikes sparks, a porter and a neighbour walk their rounds, the trader minds the stall, the Hearthkeeper tends the fire and your hero stands by it. Each lit building brings its own people out, so the town fills as it wakes. It replaces the next line. Reduced motion still holds one frame.
- **Idle motion until then (one quiet motion per place):** the Hearth flickers (2-3 frames, 6 fps), two or three ember pixels rise from it, the Forge chimney gives a pixel of smoke. Nothing else moves. `prefers-reduced-motion`: the fire holds one frame.

## Badges (on the plates)

Badges move from the tab bar and chips to the plates, same rules as today:

| Plate | Badge | Today's source |
|---|---|---|
| Forge | "+N" gold when an unseen item beats what you wear, else a count of new items; "Upgrade" on the home hub | `#bagBadge` logic in `renderTabs` (`newItems`, `newUpgradeGain`); `homeForgeBuy` |
| Trade Hall | "N pts" when talent points are unspent | `#heroBadge` (`pointsAvailable`) |
| Long Hall | a dot when a world boss reward is unclaimed; "In a party · N" while in one | `#groupBadge`, the party chip |
| Notice Board | "New" until first read, then "pick N" (Cache) or "+N" (today's Quick Delve unpaid) | the `board-chip` tag |
| Journal | "New" until first read | `journalButton()`'s fresh flag |

## Opening a building

Tapping a plate (or the building) opens its pane as today's tab does, full screen over the town, with a back arrow in the top-left that returns to the town (Escape and the phone back gesture do the same). The Forge keeps its own overlay. The Notice Board and Journal keep their bottom sheets. The Delve sheet is a bottom sheet too, with its own Delve button so a player can pick and go in one place.

## The home hub (after the opening)

Today `homeHub(h)` hides everything but Delve and the Forge and shows `#homeNext` (the next-goal line and the Upgrade pointer). In the town:
- Only the Forge is lit; its plate carries the "Upgrade" badge, and tapping it runs today's `[data-hnup]` path (open the bags, open that item's card on phones).
- The next-goal line becomes the Hearthkeeper's bubble (`HOME_HUB_LINES.next`, reworded below to fit her voice; `HOME_HUB_LINES.forge` stays on the Forge's Upgrade card).
- The place pill reads "Kiln Depths · Tier 1", no arrow.

## Art (how the real buildings get drawn)

The mock's buildings are placeholders. For the build:
1. **Source:** a free, commercially usable pixel town pack, glazed into our ramps like the foes (`tools/kit/glaze.py`), in line with Steve's 11 Dec pick B (unify free packs, no hiring, no paid art). Candidate found 11 Dec: [pixel-1992 "Medieval Castle Houses 30x"](https://pixel-1992.itch.io/medieval-castle-houses-30x-free-pixel-art), whose page says "100% FREE for commercial use & editing", not for resale, 128x128 images. Its view angle is not stated on the page: the build thread checks the art fits a 3/4 view from above and records the licence in `docs/art/credits.md` before using it. [Untied Games' Medieval Village](https://untiedgames.itch.io/medieval-village-pixel-art-tileset) is paid ($2.50 minimum) and side-on, so it is out.
2. **If no pack fits:** draw the six buildings on the 128x160 grid in code from the glaze ramps. Buildings are boxes, roofs and windows, which code draws well; Steve's two rejections of code-drawn art were figures (limbs, poses), not houses.
*Built 11 Dec (follow-up to step 7): the pixel-1992 pack was rejected (128 px front-on houses, AI-made concepts) and the houses were first drawn in code; Steve has turned down code-drawn sprites twice, so the four houses (Long Hall, Trade Hall, Journal, Forge) now use [Kenney's Tiny Town](https://kenney.nl/assets/tiny-town) (CC0, hand-made, 16 px tiles in the same front-on top-down view as this scene), cut and re-joined and mapped into the glaze ramps by `tools/kit/townkit.py`. Still drawn in code: the square, the Hearth, the Hearthkeeper, the Notice Board, the anvil, pennants and banner, the Hoard's mouth. Shots: [shots/town/kenney/](shots/town/kenney/).*
3. **Material rule (world.md):** Wick is iron, cloth and brass: iron roofs, timber and stone walls, brass lamps. The only clay in the scene is the **Hoard's mouth** (Court clay with ember cracks), so the one Court thing in town is the door down.
4. **The Hearthkeeper:** a small figure (about 5x12 logical pixels) beside the Hearth; if the pack has a fitting townsfolk figure, glaze it; else a code-drawn silhouette (it is small and still).
5. **One draw, no three.js:** the scene is a 2D canvas drawn once per hub render (and on the flicker timer), not part of the hd2d renderer, so it adds nothing to the 96-draw budget. The hd2d view must stay paused or hidden on the hub as today.

## Build plan for step 7 (one PR, client only, no sim or save changes)

1. **New `client/town.ts`:** `drawTown(ctx, state)` for the 128x160 scene (buildings lit or dark, Hearth size, idle frame), `TOWN_SPOTS` (each building's logical rect and plate anchor), `townState(h)` (which buildings are lit, using `homeHub`, `boardOpen`, `journalOpen`; the Hearth size from `h.maxTier`). Pure apart from the canvas, so a unit test can check the lit set for a fresh save, a home-hub save, a 3-delve save and a 2-boss save.
2. **`client/index.html`:** a `#town` block inside `#title .hub`: canvas, plate layer, foot (keeper bubble, place pill, `#startBtn` moved in). Remove `#tabbar` and `#bagBtn`; keep `#heroCard`, `#classes`, `#tiers`, `#worldBoss`, `#coop`, `#homeNext` (hidden; its parts move as above) where they are, inside panes.
3. **`client/hub.ts`:** `HubTab` gains `'town'` as the default; `go('delve')` opens the Delve sheet; `go('hero' | 'group')` shows that pane full screen with a back arrow; `go('bags')` stays `openBag()`. `renderTabs` writes badges to the plates instead of the tab bar. `renderKeeper` writes into the bubble. The place pill's text comes from `this.dungeon`, `this.tier` and `carriedOmens`. First-light beats (localStorage key per building) and the Hearthkeeper's building lines.
4. **`client/clay.css`:** the plates, bubble, place pill and back arrow in the existing glaze tokens. Remove the tab bar styles and `body.tabs` pane rules that only served the tab bar.
5. **Checks to update and pass:** `tools/openingcheck.cjs` (home hub: the Forge plate is shown with its Upgrade badge, the Upgrade path opens the item card, the pill names the Kiln Depths, no other plate; it lists shown ids at line ~178), the journal and board shot tools, the "new player sees Delve plus at most 2 buildings" check, 390x844 and 320x568 shots, `npm test`, `CHECK=1` unaffected (client only).

**Out of scope for step 7:** the wake/title screen using the same scene (a good follow-up: the opening's "cold town, one hearth guttering" could be this canvas with every building dark), trade halls per class, more townsfolk, weather, a day/night change.

## New names and lines (listed for Steve's veto; they don't wait on him)

- **The Trade Hall** (world.md listed "the trade halls", one per class; one building keeps the town to six pieces and the rule simple).
- **The Long Hall** (new: the group building; plain word, not a WoW name; "Muster" is taken by an ability option).
- Hearthkeeper, home hub: "One ember, and the Forge woke. Delve again, and more of Wick wakes." (replaces `HOME_HUB_LINES.next` on the town; the plain goal still shows on the Forge card).
- Hearthkeeper, first light lines (one line a visit, as today): the Trade Hall uses her existing `classes` line ("Others in Wick want to go down too. Lend one your coal.", sim/keeper.ts, already due at the second delve); the Long Hall gets one new line, said on the next visit: "Folk meet in the Long Hall before they go down together."; the Notice Board keeps `NOTICE_BOARD_FIRST_LINE`, the Journal keeps `JOURNAL_FIRST_LINE`.
