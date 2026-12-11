# Clay glaze UI, screen group 1: hub, Bags & Forge, sheets, tab bar

Art direction "fired clay, one hand" (11 Dec 2026, /mnt/project-files/horders/teams/visuals.md item 9) applied to the menus.

- `client/clay.css` (imported from `client/main.ts`, loads after `client/index.html`'s styles). Scoped to `#title`, `#bag`, `.sheet`, `#tabbar` and `#tip`, so the in-run HUD, draft, pause and end screens are untouched until their own pass.
- One palette: the glaze ramps from `tools/kit/glaze.py` (ink, ash, sand, clay, gold, celadon, ember). The old tokens (`--card`, `--line`, `--btn`, `--gold`, ...) are re-pointed inside the scope.
- Pixel-crisp frames: square corners (3-4 px), 2 px ink outline, 1 px bevel (lit top-left, shaded bottom-right), hard 2 px drop shadow, no blur, no glow.
- Buttons are glazed clay slabs (light lip, body, darker foot, hard steps) that press down 2 px. Picks are a gold inner ring inside the ink outline.
- No full-screen warm wash: the hub's breathing furnace glow is gone, the arch stays at half strength, embers are square pixels. Screens are ink with a faint 2 px checker.
- Ember colour only for embers (coin) and danger; rarity colours unchanged.

Shots at iPhone 15 Pro Max size (430x932 CSS px, x2): `before-after.jpg` (top row main, bottom row this PR: Delve, Hero, a chip sheet, Settings, Bags, item sheet) and `after/`.
Re-run: `npx vite build && node docs/ux/clay-hub/shots.cjs <outDir>` (`VW=320 VH=568` for the small phone).
