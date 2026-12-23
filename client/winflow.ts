/**
 * The win screen, hand-crafted UI step 1 (Steve 20 Dec 2026, idea 3 "the loot is the prize"; prototype
 * https://claude.ai/artifact/VLM2ArLPZkeosA3urzgbW5, brief teams/visuals.md). A won delve no longer opens on the long end
 * screen. Two short screens play over it first:
 *
 *  1. Victory: the run's boss, cooled dark with its cracks still glowing, the hero standing in front, the hand-lettered
 *     word VICTORY and one line of voice. It moves on by itself after 2.6 s, or on a tap.
 *  2. The chest: a closed chest shakes, harder and harder, until it is tapped. The lid flies, light and sparks burst out
 *     and the run's best piece rises out of it with its own pixel icon, its name, its line and what it does for you.
 *     Then the run's numbers and the ways on: Delve again (big, gold), Back to town and More about this delve.
 *
 * Everything is drawn on a 1x pixel canvas (ART_W wide, scaled up with image-rendering: pixelated) under DOM text, so the
 * words stay sharp, readable and selectable by screen readers. The buttons press the end screen's own buttons (#againBtn,
 * #menuBtn, .eqUp), so every rule behind them stays in one place; "More about this delve" lifts this layer off the end
 * screen underneath, which keeps every detail it had. This file changes no loot rule: it shows what the run gave.
 *
 * Reduced motion (the OS setting, or screen shake Off): no shake, no rays and no auto advance; a tap opens the chest.
 */
import './winflow.css';
import type { World } from '../sim/world';
import { asWorn } from '../sim/forge';
import { cardDone, type KeyFxCard, type KeyFxSteer } from '../sim/keyfx';
import { KEYS } from '../sim/content/keys';
import { addMoves, copyWords, gearUpgrades, effectLed, statUpgrades, rollWords, type HeroProfile, type RunRewards, type TreasureNote } from '../sim/hero';
import { fxShort, ITEM_LINES, keyFxValue, RARITY, RING_FX, TREASURES, type Item, type Rarity, type RingFxId, type Slot } from '../sim/content/items';
import { ENCOUNTERS } from '../sim/content/dungeon';
import { classHp } from '../sim/statsheet';

/** The pixel grid's width; every art position below is in these pixels. */
export const ART_W = 130;
/** The art's height: the splash (boss, hero, VICTORY) and the chest scene both fit in it. */
export const ART_H = 128;
/** How long Victory stands before the chest replaces it (ms), unless tapped first. */
export const SPLASH_MS = 2600;
/** How long the chest takes to burst open and the piece to rise, before the run's numbers and the ways on (ms). */
export const OPEN_MS = 1100;
/** The chest drops in and lands (ms) before it starts to shake. */
export const DROP_MS = 520;
/** Epic and better: the chest jolts three times this long before it bursts (ms). */
export const TEASE_MS = 660;
/** After this long from the burst, every moving part has come to rest (ms). */
export const SETTLE_MS = 2400;
/** The rarities that get the tease, the bigger flash and more coins. */
const BIG: Rarity[] = ['epic', 'legendary', 'mythic'];

// ---------------------------------------------------------------- the hand-pixeled parts

/** Ink, the clay ramp, the gold ramp and the ash greys (clay.css's glaze ramps, in pixels). */
export const C = {
  ink: '#140f12', ink2: '#241b1f', ash: '#4a4044', ash2: '#6f6467', ash3: '#9b8f8c', bone: '#efe5d6',
  clay1: '#4f2417', clay2: '#7c3b22', clay3: '#a95a36', clay4: '#cf8253',
  gold0: '#7c4a1c', gold1: '#a8792c', gold2: '#ddb255', gold3: '#f6e19a', gold4: '#fff6c8',
  ember: '#ff9440', ember2: '#ffd870', red: '#e0502a', glaze: '#4a8a70', glaze2: '#cbeccd',
};

/** Icons, one character a pixel (k = ink outline). Drawn by hand on their own grid, not stamped from a library. */
export const ICONS: Record<string, string[]> = {
  hourglass: ['kkkkkkkkkk', 'kWwwwwwwwk', '.kG....gk.', '.kGssssgk.', '..kGsssk..', '...kssk...', '...kGsk...', '..kG.s.k..', '.kG..ssgk.', '.kGsssssk.', 'kWwwwwwwwk', 'kkkkkkkkkk'],
  swords: ['kk........kk', 'kBk......kbk', '.kBk....kbk.', '..kBk..kbk..', '...kBkkbk...', '....kBbk....', '....kbBk....', '...kbkkBk...', '.gkkk..kkkg.', '..gk....kg..', '.kg......gk.', 'kk........kk'],
  flame: ['....k.....', '...kok....', '...kork...', '..korrk.k.', '..koyrkkok', '.koyyorkok', '.koyyyorrk', 'kroyyyyork', 'kroyyyyork', 'kroyYyyrk.', '.krooyork.', '..kkkkkk..'],
  // The rising pieces, one per slot, 16 wide.
  ring: ['......kkkk......', '.....kcCCck.....', '.....kccCck.....', '......kcck......', '....kkkggkkk....', '...kgGGggggdk...', '..kgGkkkkkkgdk..', '.kgGk......kgdk.', '.kgGk......kgdk.', '.kgdk......kgdk.', '..kgdkkkkkkgdk..', '...kgddddddgk...', '....kkkkkkkk....'],
  weapon: ['.............kk.', '............kBk.', '...........kBbk.', '..........kBbk..', '.........kBbk...', '........kBbk....', '.......kBbk.....', '..kk..kBbk......', '..kgkkBbk.......', '...kgBbk........', '....kgdk........', '...kwkgdk.......', '..kwk.kgdk......', '.kwk...kk.......', 'kkk.............'],
  head: ['.....kkkkkk.....', '...kkBBBBBbkk...', '..kBBbbbbbbbbk..', '.kBbbbbbbbbbbdk.', '.kBbbbbbbbbbbdk.', 'kBbbbkkkkkkbbbdk', 'kBbbk......kbbdk', 'kBbbkkk..kkkbbdk', 'kBbbbbk..kbbbbdk', 'kBbbbbk..kbbbbdk', '.kbbbbk..kbbbdk.', '..kkkkk..kkkkk..'],
  chest: ['..kkk......kkk..', '.kBBbk....kBbdk.', 'kBBbbbkkkkbbbbdk', 'kBbbbbbbbbbbbbdk', 'kBbbbbbbbbbbbbdk', '.kBbbbggggbbbdk.', '.kBbbbgddgbbbdk.', '.kBbbbbbbbbbbdk.', '.kBbbbbbbbbbbdk.', '..kBbbbbbbbbdk..', '..kBbbbbbbbbdk..', '...kkkkkkkkkk...'],
  hands: ['....kk.kk.kk....', '...kBkkBkkBkk...', '...kBkkBkkBkbk..', '...kBkkBkkBkbk..', 'kk.kBbbbbbbbbk..', 'kBkkBbbbbbbbbk..', 'kBbkBbbbbbbbdk..', '.kBbbbbbbbbbdk..', '..kBbbbbbbbdk...', '...kggggggggk...', '...kgddddddgk...', '...kkkkkkkkkk...'],
  trinket: ['...kk......kk...', '...kgk....kgk...', '....kgk..kgk....', '.....kgkkgk.....', '......kggk......', '.....kkkkkk.....', '....kcCCCcck....', '...kcCCcccccdk..', '...kcCccccccdk..', '...kccccccccdk..', '....kccccccdk...', '.....kkkkkk.....'],
};
export const IPAL: Record<string, string> = {
  k: C.ink, W: C.clay4, w: C.clay2, G: C.glaze2, g: C.gold2, s: C.gold3, B: C.bone, b: C.ash3, o: C.ember, r: C.red,
  y: C.ember2, Y: C.gold4, c: C.glaze, C: C.glaze2, d: C.gold1, i: C.ash2,
};

/** Hand-drawn wordmark letters, 9 rows (k = letter), drawn with a ramp, an ink outline and a drop shadow (word()). */
export const LETTERS: Record<string, string[]> = {
  A: ['..kkk..', '.kk.kk.', 'kk...kk', 'kk...kk', 'kk...kk', 'kkkkkkk', 'kk...kk', 'kk...kk', 'kk...kk'],
  B: ['kkkkkk.', 'kk...kk', 'kk...kk', 'kk..kk.', 'kkkkk..', 'kk..kk.', 'kk...kk', 'kk...kk', 'kkkkkk.'],
  C: ['.kkkkk.', 'kk...kk', 'kk.....', 'kk.....', 'kk.....', 'kk.....', 'kk.....', 'kk...kk', '.kkkkk.'],
  D: ['kkkkk..', 'kk..kk.', 'kk...kk', 'kk...kk', 'kk...kk', 'kk...kk', 'kk...kk', 'kk..kk.', 'kkkkk..'],
  E: ['kkkkkkk', 'kk.....', 'kk.....', 'kk.....', 'kkkkkk.', 'kk.....', 'kk.....', 'kk.....', 'kkkkkkk'],
  F: ['kkkkkkk', 'kk.....', 'kk.....', 'kk.....', 'kkkkkk.', 'kk.....', 'kk.....', 'kk.....', 'kkk....'],
  G: ['.kkkkk.', 'kk...kk', 'kk.....', 'kk.....', 'kk.kkkk', 'kk...kk', 'kk...kk', 'kk...kk', '.kkkkk.'],
  H: ['kk...kk', 'kk...kk', 'kk...kk', 'kk...kk', 'kkkkkkk', 'kk...kk', 'kk...kk', 'kk...kk', 'kk...kk'],
  I: ['kkkk', '.kk.', '.kk.', '.kk.', '.kk.', '.kk.', '.kk.', '.kk.', 'kkkk'],
  K: ['kk...kk', 'kk..kk.', 'kk.kk..', 'kkkk...', 'kkk....', 'kkkk...', 'kk.kk..', 'kk..kk.', 'kk...kk'],
  L: ['kk.....', 'kk.....', 'kk.....', 'kk.....', 'kk.....', 'kk.....', 'kk.....', 'kk.....', 'kkkkkkk'],
  M: ['kk...kk', 'kkk.kkk', 'kkkkkkk', 'kk.k.kk', 'kk...kk', 'kk...kk', 'kk...kk', 'kk...kk', 'kk...kk'],
  N: ['kk...kk', 'kkk..kk', 'kkkk.kk', 'kk.kkkk', 'kk..kkk', 'kk...kk', 'kk...kk', 'kk...kk', 'kk...kk'],
  O: ['.kkkkk.', 'kk...kk', 'kk...kk', 'kk...kk', 'kk...kk', 'kk...kk', 'kk...kk', 'kk...kk', '.kkkkk.'],
  P: ['kkkkkk.', 'kk...kk', 'kk...kk', 'kk...kk', 'kkkkkk.', 'kk.....', 'kk.....', 'kk.....', 'kkk....'],
  R: ['kkkkkk.', 'kk...kk', 'kk...kk', 'kk...kk', 'kkkkkk.', 'kk.kk..', 'kk..kk.', 'kk...kk', 'kkk..kkk'],
  S: ['.kkkkk.', 'kk...kk', 'kk.....', '.kk....', '..kkk..', '....kk.', '.....kk', 'kk...kk', '.kkkkk.'],
  T: ['kkkkkkkk', 'k..kk..k', '...kk...', '...kk...', '...kk...', '...kk...', '...kk...', '...kk...', '..kkkk..'],
  U: ['kk...kk', 'kk...kk', 'kk...kk', 'kk...kk', 'kk...kk', 'kk...kk', 'kk...kk', 'kk...kk', '.kkkkk.'],
  W: ['kk...kk', 'kk...kk', 'kk...kk', 'kk...kk', 'kk.k.kk', 'kk.k.kk', 'kkkkkkk', 'kkk.kkk', 'kk...kk'],
  V: ['kk...kk', 'kk...kk', 'kk...kk', 'kk...kk', '.kk.kk.', '.kk.kk.', '..kkk..', '..kkk..', '...k...'],
  Y: ['kkk.kkk', '.kk.kk.', '.kk.kk.', '..kkk..', '..kkk..', '..kkk..', '..kkk..', '..kkk..', '.kkkkk.'],
};

/** The gold ramp a wordmark is filled with, one colour a row, light at the top. */
export const GOLD = [C.gold4, C.gold3, C.gold3, C.gold2, C.gold2, C.gold2, C.gold1, C.gold1, C.gold0];

/** A small seeded random, so the sparks and the rays' grain repeat from frame to frame. */
export function rng(s: number): () => number {
  let v = Math.max(1, Math.floor(s) % 2147483647);
  return () => (v = (v * 16807) % 2147483647) / 2147483647;
}

export type Ctx = CanvasRenderingContext2D;
export const P = (c: Ctx, x: number, y: number, w: number, h: number, col: string): void => { c.fillStyle = col; c.fillRect(x, y, w, h); };

export function drawIcon(c: Ctx, name: string, x: number, y: number): void {
  const rows = ICONS[name];
  if (!rows) return;
  rows.forEach((r, j) => [...r].forEach((ch, i) => { const col = IPAL[ch]; if (col) P(c, x + i, y + j, 1, 1, col); }));
}

/** A word's width in pixels (letters 2 apart). */
export function wordWidth(s: string): number {
  return [...s].reduce((a, ch) => a + (LETTERS[ch]?.[0].length ?? 4) + 2, -2);
}

/** A hand-lettered word centred on `cx`, its top row at `y`: shadow 2 px down, ink outline, ramp fill, lit top edge. */
export function drawWord(c: Ctx, s: string, cx: number, y: number, ramp = GOLD, ink = C.ink, shadow = C.clay1): void {
  const on = new Set<string>();
  let x = Math.round(cx - wordWidth(s) / 2);
  for (const ch of s) {
    const g = LETTERS[ch];
    if (g) g.forEach((r, j) => [...r].forEach((v, i) => { if (v === 'k') on.add(`${x + i},${y + j}`); }));
    x += (g?.[0].length ?? 4) + 2;
  }
  const pts = [...on].map((k) => k.split(',').map(Number) as [number, number]);
  const has = (a: number, b: number) => on.has(`${a},${b}`);
  for (const [a, b] of pts) P(c, a - 1, b + 1, 3, 2, shadow);
  for (const [a, b] of pts) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) if (!has(a + dx, b + dy)) P(c, a + dx, b + dy, 1, 1, ink);
  for (const [a, b] of pts) P(c, a, b, 1, 1, has(a, b - 1) ? ramp[Math.min(ramp.length - 1, b - y)] : ramp[0]);
}

/**
 * The chest's looks, for the loot design's chest steps (docs/design/loot-chase.md section 6, RunRewards.chest.kind: a
 * better chest for a harder door or a higher Key). Today every win's chest is wooden; the other three are ready.
 */
export type ChestLook = 'wooden' | 'iron' | 'gilded' | 'hoard';
const CHEST: Record<ChestLook, { body: string; hi: string; shade: string; band: string; lock: string }> = {
  wooden: { body: C.clay3, hi: C.clay4, shade: C.clay2, band: C.ash3, lock: C.gold2 },
  iron: { body: '#5d5a63', hi: '#8a8790', shade: '#3a3840', band: C.ash, lock: C.gold2 },
  gilded: { body: C.clay3, hi: C.clay4, shade: C.clay2, band: C.gold2, lock: C.gold3 },
  hoard: { body: C.gold1, hi: C.gold3, shade: C.gold0, band: C.bone, lock: C.ember2 },
};

/** The closed chest, 36 wide, its lid's top at y - 8; `shake` moves it sideways a pixel or few. */
function chestClosed(c: Ctx, x: number, y: number, shake: number, look: ChestLook): void {
  const k = CHEST[look];
  x += shake;
  P(c, x, y - 8, 36, 9, C.ink); P(c, x + 1, y - 7, 34, 7, k.body); P(c, x + 1, y - 7, 34, 2, k.hi);
  P(c, x + 4, y - 7, 3, 7, k.band); P(c, x + 29, y - 7, 3, 7, k.band);
  P(c, x, y + 1, 36, 21, C.ink); P(c, x + 1, y + 2, 34, 19, k.body); P(c, x + 1, y + 2, 34, 1, k.shade); P(c, x + 1, y + 18, 34, 3, k.shade);
  P(c, x + 4, y + 2, 3, 19, k.band); P(c, x + 29, y + 2, 3, 19, k.band);
  // A chipped corner and a nail head or two: the chest is a made thing, not a box.
  P(c, x + 34, y + 20, 2, 2, C.ink); P(c, x + 5, y + 5, 1, 1, C.ink); P(c, x + 30, y + 15, 1, 1, C.ink);
  P(c, x + 15, y - 2, 6, 8, C.ink); P(c, x + 16, y - 1, 4, 6, k.lock); P(c, x + 17, y + 1, 2, 2, C.ink);
  // Light leaking out of the seam while it shakes.
  if (shake) P(c, x + 2, y, 32, 1, C.ember2);
}

/** The open chest's body: no lid (it flew off, lidFlying), gold glowing inside. */
function chestBody(c: Ctx, x: number, y: number, look: ChestLook): void {
  const k = CHEST[look];
  P(c, x + 2, y - 1, 32, 3, C.ember2); P(c, x + 4, y - 2, 28, 1, C.gold4);
  P(c, x, y + 2, 36, 20, C.ink); P(c, x + 1, y + 3, 34, 18, k.body); P(c, x + 1, y + 3, 34, 2, k.hi); P(c, x + 1, y + 18, 34, 3, k.shade);
  P(c, x + 4, y + 3, 3, 18, k.band); P(c, x + 29, y + 3, 3, 18, k.band);
  P(c, x + 34, y + 20, 2, 2, C.ink);
  P(c, x + 15, y + 8, 6, 7, C.ink); P(c, x + 16, y + 9, 4, 5, k.lock);
}

/**
 * The lid, `u` ms after the burst: thrown up and off to the right, turning over as it goes (face, edge, underside, edge).
 * Gone off the top of the art by about 0.4 s.
 */
function lidFlying(c: Ctx, x: number, y: number, u: number, look: ChestLook): void {
  const k = CHEST[look];
  const lx = Math.round(x + 0.11 * u), ly = Math.round(y - 14 - 0.36 * u + 0.0003 * u * u);
  if (ly < -16) return;
  const turn = Math.floor(u / 70) % 4;
  if (turn % 2) { P(c, lx, ly + 5, 36, 4, C.ink); P(c, lx + 1, ly + 6, 34, 2, k.band); return; }
  P(c, lx, ly, 36, 14, C.ink);
  P(c, lx + 1, ly + 1, 34, 12, turn ? k.shade : k.body); P(c, lx + 1, ly + 1, 34, 2, turn ? k.body : k.hi);
  P(c, lx + 4, ly + 1, 3, 12, k.band); P(c, lx + 29, ly + 1, 3, 12, k.band);
}

/** The floor the chest stands on: one lit edge and a soft shadow under the chest. */
const FLOOR = 114;
function floor(c: Ctx, x: number, lift: number): void {
  P(c, 14, FLOOR, 102, 1, C.ash);
  P(c, 18, FLOOR + 1, 94, 1, C.ink2);
  const w = Math.max(16, 34 - lift * 2);
  P(c, Math.round(x + 18 - w / 2), FLOOR - 1, w, 2, C.ink);
}

/** A colour lightened (f > 0, towards white) or darkened (f < 0, towards black). */
export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f)));
  return `#${ch.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** A wordmark ramp from one colour (the rarity's), light at the top like GOLD. */
export function rampOf(hex: string): string[] {
  return [shade(hex, 0.6), shade(hex, 0.35), shade(hex, 0.35), hex, hex, hex, shade(hex, -0.25), shade(hex, -0.25), shade(hex, -0.5)];
}

/** A hand-lettered word whose letters drop in one by one, `u` ms after the burst, each landing with a small bounce. */
export function drawWordDrop(c: Ctx, s: string, cx: number, y: number, u: number, ramp: string[]): void {
  let x = Math.round(cx - wordWidth(s) / 2);
  [...s].forEach((ch, i) => {
    const gw = LETTERS[ch]?.[0].length ?? 4;
    const t = u - 140 - i * 45;
    if (t >= 0 && LETTERS[ch]) {
      const dy = t < 150 ? -Math.round(16 * (1 - t / 150) ** 2) : t < 230 ? -Math.round(2 * Math.sin(((t - 150) / 80) * Math.PI)) : 0;
      drawWord(c, ch, x + gw / 2, y + dy, ramp);
    }
    x += gw + 2;
  });
}

/** The chest kinds' words over a closed chest (it does not say what is inside until it opens). */
export const CHEST_WORD: Record<ChestLook, string> = { wooden: 'WOODEN CHEST', iron: 'IRON CHEST', gilded: 'GILDED CHEST', hoard: 'HOARD CHEST' };

/** The run's boss cooled: every pixel that isn't hot (orange to yellow) darkened to 30%, so only the cracks glow. */
export function cooled(src: HTMLCanvasElement): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = src.width; out.height = src.height;
  const g = out.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, out.width, out.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const r = d[i], gg = d[i + 1], b = d[i + 2];
    const hot = r >= 200 && gg >= 70 && b <= 140 && r - b >= 110;
    if (hot) continue;
    d[i] = Math.round(r * 0.3); d[i + 1] = Math.round(gg * 0.3); d[i + 2] = Math.round(b * 0.3 + 4);
  }
  // A dim warm rim where the figure meets the air above and to its right (the side the hero and the light are on),
  // so the cooled body still stands apart from the dark room.
  const W = out.width, H = out.height, a = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : d[(y * W + x) * 4 + 3]);
  const rim: number[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a(x, y) && (!a(x, y - 1) || !a(x + 1, y))) rim.push((y * W + x) * 4);
  for (const i of rim) if (d[i] < 120) { d[i] = 0x6a; d[i + 1] = 0x30; d[i + 2] = 0x20; }
  g.putImageData(img, 0, 0);
  return out;
}

/** A frame's opaque box (sets carry padding round the figure). */
export function opaqueBox(c: HTMLCanvasElement): { x: number; y: number; w: number; h: number } {
  const d = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    if (d[(y * c.width + x) * 4 + 3] < 40) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < 0 ? { x: 0, y: 0, w: c.width, h: c.height } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Draws a figure with its feet on `foot`, centred on `cx`, at most `maxW` x `maxH` (whole-pixel steps down when too big). */
export function drawFigure(c: Ctx, src: HTMLCanvasElement, cx: number, foot: number, maxW: number, maxH: number): void {
  const b = opaqueBox(src);
  let k = 1;
  while (b.w / k > maxW || b.h / k > maxH) k++;
  const w = Math.round(b.w / k), h = Math.round(b.h / k);
  c.drawImage(src, b.x, b.y, b.w, b.h, Math.round(cx - w / 2), foot - h, w, h);
}

// ---------------------------------------------------------------- what the chest holds

/** The words for a slot ("Your ring goes up", "a Rare helm"). */
export const SLOT_WORD: Record<Slot, string> = { weapon: 'weapon', head: 'helm', chest: 'chest piece', hands: 'gloves', ring: 'ring', trinket: 'amulet' };

export interface ChestPick {
  /** The hand-lettered word over the chest: TREASURE, the rarity, or EMBERS when the chest holds only embers. */
  heading: string;
  /** The small line over the name ("Treasure ring", "Epic helm"). */
  kind: string;
  name: string;
  /** The icon that rises out of the chest (a slot's, or the flame for embers). */
  icon: string;
  rarity?: Rarity;
  /** The item's line, if it has one (ITEM_LINES). */
  line?: string;
  /** What it does for you: "Your ring goes up: iLvl 4 to 5", "Better than your worn helm: iLvl 12 to 15". */
  up?: string;
  /** Batch 16 step 5zzzzl: the effects a won Key offers to work on. */
  steer?: KeyFxSteer;
  /** How many pieces the Wear button puts on (main.ts presses the end screen's own Equip upgrade button). */
  wear?: number;
  /** Batch 16 step 5zzn: the slot the Wear button names when its one piece isn't the one shown ("Wear the helm"). */
  wearSlot?: Slot;
  /** Batch 16 step 5zzn: the best other find, by name: "Also on you: The Sweep's Ring (Epic ring)". */
  also?: string;
  /** Batch 16 step 5zzn: "Max health 565 to 427" ("Bed Warmer, put on mid-run: max ..." when another piece did it), when the pieces the run put on lowered it (said in `also` when that piece did it). */
  hp?: string;
  /** Batch 16 step 5zzn: the piece shown was found on a foe, so none of the chest's pieces is "more". */
  found?: boolean;
  /**
   * Batch 16 step 5zzzl (5zzzb casual: "I expected the chest to show what was in the chest", under a Treasure from a foe
   * and "1 from the chest"): when a foe's piece leads, the chest's own best waiting piece by name.
   */
  chestHeld?: string;
  /** Batch 16 step 5zzzn: a worn Treasure that went up leads; the Treasure new to your bags in the same chest, by name. */
  newTreasure?: string;
  /** Batch 16 steps 5zzzze and 5zzzzr: a better roll or a higher copy here lowers a stat, so its line names that and more rises, three to five stats in all. */
  longRoll?: boolean;
  /** Batch 16 step 5zzzn: the piece shown is a Treasure you held that a copy changed, not one of the run's pieces. */
  copy?: true;
  /** Other pieces this run found, waiting in the Bags (not worn, and not named in `also`). */
  more: number;
  /** Of `more`, the pieces foes dropped during the delve (not from the chest). */
  foes?: number;
  /**
   * Batch 16 step 5zzd (5zza panel: chest "8 more from the chest" while the end screen's Loot said "2 items"): Treasure
   * copies (other than the one shown) that went into a Treasure you hold, so they are not pieces in the Bags.
   */
  copies?: number;
}

/**
 * The line under the piece about the rest: "Also in your Bags: 1 more from the chest, 6 found on foes". Under a foe's
 * piece the chest's own is named first: "From the chest: Coat. From foes: 6 more".
 */
export function moreLine(p: ChestPick): string {
  const foes = p.foes ?? 0;
  const fromChest = p.more - foes;
  const copies = p.copies ?? 0;
  const bits: string[] = [];
  if (fromChest > 0) bits.push(`${fromChest} ${p.found ? '' : 'more '}from the chest`);
  if (foes > 0) bits.push(`${foes} found on foes`);
  const copyLine = copies > 0 ? copies === 1 ? '1 copy of a Treasure you already have' : `${copies} copies of Treasures you already have` : '';
  // Short, for a 320 px phone with Large text: "From the chest: Coat and 1 more. From foes: 3 more". Batch 16 step 5zzzza
  // (veteran: "New Treasure: ... From the chest: 1 more. Also: 1 copy of ..." reads like a log): what the chest held is one list.
  const named = p.newTreasure ? `${p.newTreasure} (new Treasure)` : p.chestHeld;
  if (named && fromChest > 0) {
    const held = [named, fromChest > 1 ? `${fromChest - 1} more` : '', copies > 0 ? `${copies} Treasure ${copies === 1 ? 'copy' : 'copies'}` : ''].filter(Boolean);
    const list = held.length > 1 ? `${held.slice(0, -1).join(', ')} and ${held[held.length - 1]}` : held[0];
    return `${p.newTreasure ? 'Also in the chest' : 'From the chest'}: ${list}${foes > 0 ? `. From foes: ${foes} more` : ''}`;
  }
  if (!bits.length) return copyLine ? `Also: ${copyLine}` : '';
  return `Also in your Bags: ${bits.join(', ')}${copyLine ? `. ${copyLine[0].toUpperCase()}${copyLine.slice(1)}` : ''}`;
}

/** "is" or "are" for a slot's word (gloves are). */
const be = (slot: Slot) => (slot === 'hands' ? 'are' : 'is');

/**
 * The run's one piece the chest shows (the rest wait in the Bags, and on More about this delve): a Treasure first (a new
 * one, or a copy that raised yours), then the chest's piece that most improves what you wear, then the rarest and highest.
 *
 * Batch 16 step 5zzzn (5zzzm veteran: "The ring you wear is better" on the chest while the worn weapon had gone from iLvl
 * 54 to 55): what you wear going up leads over a new Treasure that isn't better than yours, which is named under it. A
 * new Treasure that is for you still leads. Every other worn piece that went up is named in `also`, whatever leads.
 *
 * Batch 16 step 5zzn (5zzl panel, all 3 party testers: "The helm you wear is better" while a better Epic found on a foe
 * was already on them, or waited under More): when the chest holds nothing you would wear, the best find that is for you
 * (ready to wear, or put on by the run) rises instead, and says where it came from. When the chest's own piece leads,
 * the best such find is named under it (`also`). Only pieces that really wait in the Bags are counted there.
 */
export function chestPick(rewards: RunRewards | undefined, hero: HeroProfile | undefined): ChestPick {
  const all = rewards?.items ?? [];
  const notes = rewards?.treasures ?? [];
  // Batch L: the chest shows what came out of the chest. Pieces foes dropped on the way (tiers 1-5) wait in the Bags and
  // are counted apart, so the piece rising out of the chest is never one picked up mid-run.
  const inChest = new Set((rewards?.chest?.items ?? []).map((i) => i.id));
  const chestOnly = all.filter((i) => inChest.has(i.id));
  const items = rewards?.chest ? chestOnly : all;
  const worn = (slot: Slot): Item | undefined => {
    const id = hero?.equipped[slot];
    return id ? hero?.inventory.find((i) => i.id === id) : undefined;
  };
  const ups = hero ? gearUpgrades(hero, all) : [];
  const isWorn = (it: Item) => hero?.equipped[it.slot] === it.id;
  const order = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
  const rarest = (a: Item, b: Item) => Number(!!b.treasure) - Number(!!a.treasure) || order.indexOf(b.rarity) - order.indexOf(a.rarity) || b.ilvl - a.ilvl;
  const kindOf = (it: Item) => `${it.treasure ? 'Treasure' : RARITY[it.rarity].name} ${SLOT_WORD[it.slot]}`;
  /** What is for you: ready to wear first (it waits on a tap), then what is on you already; the best of each first. */
  const forYou = [...all.filter((i) => ups.some((u) => u.item.id === i.id)).sort(rarest), ...all.filter(isWorn).sort(rarest)];
  const heldOf = (n: TreasureNote) => hero?.inventory.find((i) => i.treasure === n.treasure);
  const raises = (n: TreasureNote) => !!n.ilvl || n.embers === undefined;
  /** The worn Treasures copies raised, one note each (two copies: from the first's level to the last's), best news first. */
  const wornUp: TreasureNote[] = [];
  for (const n of notes) {
    const h = heldOf(n);
    if (!h || !isWorn(h) || !raises(n)) continue;
    const had = wornUp.find((x) => x.treasure === n.treasure);
    if (!had) { wornUp.push({ ...n }); continue; }
    had.ilvl = n.ilvl ? [had.ilvl?.[0] ?? n.ilvl[0], n.ilvl[1]] : had.ilvl;
    had.rank = Math.max(had.rank, n.rank);
    // Both a rank and a roll: the roll is said (it is the last thing the held one took).
    had.roll = n.roll ?? had.roll;
    if (n.moves) had.moves = addMoves(had.moves, n.moves);
  }
  /** The copies no line here tells: they only ranked a spare up, or broke down for embers. */
  const untold = notes.filter((n) => !(raises(n) && wornUp.some((x) => x.treasure === n.treasure)));
  const news = (n: TreasureNote) => (n.ilvl ? 0 : n.roll ? 2 : 1);
  wornUp.sort((a, b) => news(a) - news(b));
  /** The rank a Treasure had before this run's copies. */
  const rankWas = (n: TreasureNote) => (notes.find((x) => x.treasure === n.treasure)?.rank ?? n.rank) - 1;
  /** A worn piece that went up, when another piece leads: "your weapon, iLvl 54 to 55". */
  const upShort = (n: TreasureNote) => `your ${SLOT_WORD[heldOf(n)!.slot]}, ${n.ilvl ? `iLvl ${n.ilvl[0]} to ${n.ilvl[1]}${copyWords(n, true)}` : n.roll ? `better roll (${rollWords(n, true)})` : `rank ${rankWas(n)} to ${n.rank}`}`;
  /** Fills in everything about the run's other pieces, for the one shown (`shown`: its id, or none for a raised copy). */
  const finish = (p: ChestPick, shown?: string, noted?: TreasureNote): ChestPick => {
    const beside = wornUp.filter((n) => n.treasure !== noted?.treasure);
    const alsoUp = beside.map(upShort);
    const longRoll = [noted, ...beside].some((n) => (!!n?.roll || !!n?.ilvl) && (n.moves ?? []).some((m) => m.by < 0));
    const other = forYou.find((i) => i.id !== shown);
    // Others ready to wear are counted by the Wear button and in the Bags; others already on you only here.
    const others = other && isWorn(other) ? forYou.filter((i) => i.id !== shown).length - 1 : 0;
    const bags = all.filter((i) => i.id !== shown && i.id !== other?.id && !isWorn(i));
    const up = ups.length === 1 ? ups[0].item : undefined;
    const held = p.found ? bags.filter((i) => inChest.has(i.id)).sort(rarest)[0] : undefined;
    const h = rewards?.wornHp;
    const hpOf = h && hero ? classHp(hero.cls ?? 'emberwright') : 0;
    const lost = h ? `ax health ${Math.round(hpOf + h.from)} to ${Math.round(hpOf + h.to)}` : '';
    // The health a named piece cost goes on its own line, so the screen gains one line, not two.
    const withOther = !!h && !!other && h.by === other.id;
    const by = h && h.by !== shown ? all.find((i) => i.id === h.by)?.name : undefined;
    const otherLine = other ? `${isWorn(other) ? 'Also on you' : 'Better than yours'}: ${other.name} (${kindOf(other)}${withOther ? `, m${lost}` : ''})${others > 0 ? ` and ${others} more` : ''}` : '';
    return {
      ...p, ...(rewards?.keySteer ? { steer: rewards.keySteer } : {}), more: bags.length, foes: rewards?.chest ? bags.filter((i) => !inChest.has(i.id)).length : 0,
      chestHeld: held?.name, longRoll: longRoll || undefined,
      wear: ups.length || undefined, wearSlot: up && up.id !== shown ? up.slot : undefined,
      also: [alsoUp.length ? `Also up: ${alsoUp.join('; ')}` : '', otherLine].filter(Boolean).join('. ') || undefined,
      newTreasure: noted ? bags.find((i) => i.treasure && (!rewards?.chest || inChest.has(i.id)))?.name : undefined,
      // Batch 16 step 5zzzzj: the piece comes first. "Max health 259 to 240: Bed Warmer" read as the ring shown above it.
      hp: h && !withOther ? (by ? `${by}, put on mid-run: m${lost}` : `M${lost}`) : undefined,
    };
  };
  const fromItem = (it: Item): ChestPick => {
    const t = it.treasure ? TREASURES[it.treasure] : undefined;
    const rare = RARITY[it.rarity].name;
    const w = worn(it.slot);
    const upgrade = ups.find((u) => u.item.id === it.id);
    // Batch 16 step 5zz part 2: one gear verdict (sim/hero.ts statUpgrades). A piece with stronger stats but a lower item
    // level is not "better" (it would lower gear score) and the worn one is not better either: the line says both.
    const stronger = !upgrade && w && w.id !== it.id && hero && statUpgrades(hero, [it]).length > 0;
    // Batch 16 step 5zzzc: the "better" line too names the level it goes on at (it said the level before Forge levels carry over).
    const asIlvl = (stronger || upgrade) && hero ? asWorn(hero, it).ilvl : it.ilvl;
    // Batch 16 step 5zzn: a piece the run put on says what it replaced, both ways when its item level is lower.
    const from = rewards?.wornInRun?.find((x) => x.id === it.id)?.from;
    const up = w && w.id === it.id ? `You are wearing it: ${from === undefined ? '' : from > it.ilvl ? `stronger stats, iLvl ${from} to ` : from < it.ilvl ? `iLvl ${from} to ` : 'stronger stats, same '}${from !== undefined && from !== it.ilvl ? it.ilvl : `iLvl ${it.ilvl}`}`
      : upgrade && w ? `Better than your worn ${SLOT_WORD[it.slot]}: iLvl ${w.ilvl} to ${asIlvl}`
        : upgrade ? `Fills your empty ${SLOT_WORD[it.slot]} slot: iLvl ${it.ilvl}`
          : stronger && w ? `Stronger ${effectLed(hero!, asWorn(hero!, it), w) ? 'effect' : 'stats'} than your worn ${SLOT_WORD[it.slot]}, but ${asIlvl < w.ilvl ? `iLvl ${w.ilvl} to ${asIlvl}` : `the same iLvl ${asIlvl}`}`
            : w ? `The ${SLOT_WORD[it.slot]} you wear ${be(it.slot)} better` : `iLvl ${it.ilvl}`;
    const found = !!rewards?.chest && !inChest.has(it.id);
    return finish({
      heading: t ? 'TREASURE' : rare.toUpperCase(),
      kind: `${kindOf(it)}${found ? ', found on a foe' : ''}`,
      name: it.name, icon: it.slot, rarity: it.rarity, line: ITEM_LINES[it.name], up,
      found: found || undefined, more: 0, copies: untold.length,
    }, it.id);
  };
  const fromNote = (n: TreasureNote): ChestPick => {
    const t = TREASURES[n.treasure];
    const held = hero?.inventory.find((i) => i.treasure === n.treasure);
    const name = held?.name ?? t?.name ?? 'Treasure';
    // Batch 16 step 5zzzg (5zzzb veteran: the Shawl worn as a ring read "Your spare chest piece goes up"): a Mythic power
    // rolls on any slot and convertBag makes that piece the Treasure where it is, so the slot is the held piece's own.
    const slot = held?.slot ?? t?.slot ?? 'trinket';
    // Batch 16 step 5zz part 2 (veteran: "Your gloves go up: iLvl 27 to 33" while the Hero tab's worn gloves read 47): a
    // raised Treasure you hold but don't wear is the spare one, and the line names what you wear.
    const wornId = hero?.equipped[slot];
    const spare = !!held && !!wornId && wornId !== held.id ? hero?.inventory.find((i) => i.id === wornId) : undefined;
    const up = n.ilvl && spare ? `Your spare ${SLOT_WORD[slot]} ${slot === 'hands' ? 'go' : 'goes'} up: iLvl ${n.ilvl[0]} to ${n.ilvl[1]} (you wear ${spare.ilvl})`
      : n.ilvl ? `Your ${SLOT_WORD[slot]} ${slot === 'hands' ? 'go' : 'goes'} up: iLvl ${n.ilvl[0]} to ${n.ilvl[1]}${copyWords(n, true)}`
      : n.roll ? `${spare ? 'Your spare one: better' : 'Better'} roll: ${rollWords(n, true)}`
      : n.embers !== undefined ? `Yours is already rank 3: it broke down for ${n.embers} embers`
        : held && isWorn(held) ? `Your ${SLOT_WORD[slot]} ${slot === 'hands' ? 'go' : 'goes'} up: rank ${rankWas(n)} to ${n.rank}`
          : `A second copy: yours is now rank ${n.rank}`;
    return finish({ heading: 'TREASURE', kind: `Treasure ${SLOT_WORD[slot]}`, name, icon: slot, rarity: held?.rarity, line: ITEM_LINES[name], up, more: 0, copies: untold.filter((x) => x !== n).length, copy: true }, undefined, n);
  };
  const newTreasure = items.find((i) => i.treasure);
  const forMe = (it: Item) => forYou.some((i) => i.id === it.id);
  if (newTreasure && (!wornUp.length || forMe(newTreasure))) return fromItem(newTreasure);
  if (wornUp.length) return fromNote(wornUp[0]);
  const raised = notes.find((n) => n.ilvl) ?? notes.find((n) => n.embers === undefined);
  if (raised) return fromNote(raised);
  // The upgrades come from every piece the run found (Wear it puts them all on), but the one shown is the chest's.
  const up = ups.find((u) => items.some((i) => i.id === u.item.id));
  if (up) return fromItem(up.item);
  // Batch 16 step 5zzn: nothing in the chest beats what you wear, so what is for you leads: the chest's piece already on
  // you (it filled an empty slot), then the best find of the run.
  const mine = items.filter(isWorn).sort(rarest)[0] ?? forYou[0];
  if (mine) return fromItem(mine);
  const best = [...items].sort((a, b) => order.indexOf(b.rarity) - order.indexOf(a.rarity) || b.ilvl - a.ilvl)[0];
  if (best) return fromItem(best);
  // Batch L step L7g (L7d panel: "the big reveal is the bit that does nothing"): a copy that only broke down for embers
  // is the headline only when the chest holds nothing else.
  if (notes[0]) return fromNote(notes[0]);
  const n = rewards?.embersGained ?? 0;
  return { heading: 'EMBERS', kind: 'No gear this time', name: `${n} ${n === 1 ? 'ember' : 'embers'}`, icon: 'flame', up: 'Embers buy upgrades at the Forge in town', more: 0 };
}

/** Minutes and seconds, as the end screen writes a time. */
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

// ---------------------------------------------------------------- the layer

export interface WinFlowInput {
  world: World;
  rewards?: RunRewards;
  hero?: HeroProfile;
  /** The boss's and the hero's standing frames (renderer.ts standingFrame), or null in the 2D look. */
  boss: HTMLCanvasElement | null;
  heroArt: HTMLCanvasElement | null;
  /** Screen shake Off in Settings: played as still as reduced motion (main.ts passes display.shake === 'off'). */
  still?: boolean;
  /** The chest's look (default wooden, every win's chest until the loot design's chest steps land). */
  look?: ChestLook;
  /** Batch 16 step 5zzzzl: an effect's card was tapped (main.ts moves the won Key's step there and saves). */
  onSteer?: (id: RingFxId) => void;
  /** The chest burst open (main.ts plays the loot sounds the end screen's deal-in used to). */
  onOpen?: (p: ChestPick) => void;
}

type Phase = 'splash' | 'chest' | 'open';

let shakeOff = false;
/** Screen shake Off in Settings plays both end layers (this one and client/lossflow.ts) as still as reduced motion. */
export const setShakeOff = (off: boolean): void => { shakeOff = off; };
export const reduced = (): boolean => shakeOff || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);

class WinFlow {
  private root: HTMLElement;
  private cv: HTMLCanvasElement;
  private ctx: Ctx;
  private phase: Phase = 'splash';
  private t0 = 0;
  private openAt = 0;
  private raf = 0;
  private timer = 0;
  /** Epic and better: how long the chest jolts before it bursts (TEASE_MS, or 0). */
  private tease = 0;
  private burstTimer = 0;
  private afterTimer = 0;
  private flashTimer = 0;
  private burst = false;
  /** The rising piece's icon, drawn once, so it can be squeezed as it turns. */
  private iconArt: HTMLCanvasElement | null = null;
  private input: WinFlowInput | null = null;
  private pick: ChestPick | null = null;
  private bossArt: HTMLCanvasElement | null = null;
  private watch: MutationObserver | null = null;

  constructor() {
    const root = document.createElement('div');
    root.id = 'winflow';
    root.hidden = true;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Victory');
    root.innerHTML = `
      <div class="wf-stage"><canvas class="wf-art" width="${ART_W}" height="${ART_H}" aria-hidden="true"></canvas>
        <button type="button" class="wf-chest" data-sfx="open" aria-label="Open your chest" hidden></button></div>
      <div class="wf-body">
        <div class="wf-splash"><p class="wf-voice"></p><p class="wf-hint">Tap to see your loot</p></div>
        <div class="wf-loot" hidden>
          <p class="wf-hint wf-taphint">Tap the chest to open it</p>
          <div class="wf-item" aria-live="polite">
            <p class="wf-kind"></p><p class="wf-name"></p><p class="wf-line"></p><p class="wf-up"></p><p class="wf-hp"></p><p class="wf-also"></p><div class="wf-steer" role="group" aria-labelledby="wfSteer" hidden></div>
            <button type="button" class="wf-wear" data-sfx="equip" hidden></button>
            <p class="wf-moreitems"></p>
          </div>
          <div class="wf-after">
            <div class="wf-ledger"></div>
            <p class="wf-embers"></p>
            <button type="button" class="wf-go" data-sfx="confirm">Delve again</button>
            <div class="wf-row"><button type="button" class="wf-back" data-sfx="back">Back to town</button><button type="button" class="wf-more">More about this delve</button></div>
          </div>
        </div>
      </div>`;
    document.body.appendChild(root);
    this.root = root;
    this.cv = root.querySelector('.wf-art')!;
    this.ctx = this.cv.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;
    // The ledger's three icons, drawn once.
    const ledger = root.querySelector('.wf-ledger')!;
    for (const [icon, cls] of [['hourglass', 'time'], ['swords', 'slain'], ['flame', 'damage']]) {
      const cell = document.createElement('div');
      cell.className = `wf-cell wf-${cls}`;
      const ic = document.createElement('canvas');
      ic.width = ICONS[icon][0].length; ic.height = ICONS[icon].length;
      ic.className = 'wf-icon';
      ic.setAttribute('aria-hidden', 'true');
      drawIcon(ic.getContext('2d')!, icon, 0, 0);
      cell.append(ic, Object.assign(document.createElement('b'), {}), Object.assign(document.createElement('span'), { textContent: cls }));
      ledger.appendChild(cell);
    }
    root.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('.wf-go')) return this.press('#againBtn');
      if (t.closest('.wf-back')) return this.press('#menuBtn');
      if (t.closest('.wf-more')) return this.close(true);
      if (t.closest('.wf-wear')) return this.wear();
      const fx = t.closest<HTMLElement>('[data-fx]')?.dataset.fx as RingFxId | undefined;
      if (fx) return this.steer(fx);
      if (this.phase === 'splash') return this.toChest();
      if (this.phase === 'chest' || this.phase === 'open') return this.open();
    });
    root.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !(e.target as HTMLElement).closest('button')) { e.preventDefault(); root.click(); }
    });
    addEventListener('resize', () => { if (!this.root.hidden) this.fit(); });
    // The pixel fonts change the words' height when they arrive: fit again then.
    document.fonts?.ready.then(() => { if (!this.root.hidden) this.fit(); });
  }

  get showing(): boolean { return !this.root.hidden; }

  show(input: WinFlowInput): void {
    this.input = input;
    setShakeOff(!!input.still);
    this.pick = chestPick(input.rewards, input.hero);
    this.bossArt = input.boss ? cooled(input.boss) : null;
    this.lifted = false;
    this.cover(document.getElementById('end'));
    const w = input.world;
    const boss = ENCOUNTERS[w.dungeonDef.boss]?.name.split(',')[0] ?? 'The boss';
    this.q('.wf-voice').textContent = `${boss} is broken.`;
    this.q('.wf-splash').hidden = false;
    this.q('.wf-loot').hidden = true;
    this.root.classList.remove('opening', 'opened', 'after', 'skipped', 'flash', 'flashbig');
    this.burst = false;
    this.tease = 0;
    for (const id of [this.burstTimer, this.afterTimer, this.flashTimer]) clearTimeout(id);
    this.root.classList.toggle('still', reduced());
    this.root.hidden = false;
    this.phase = 'splash';
    this.t0 = performance.now();
    this.fit();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame((n) => this.frame(n));
    clearTimeout(this.timer);
    if (!reduced()) this.timer = window.setTimeout(() => { if (this.phase === 'splash') this.toChest(); }, SPLASH_MS);
    this.root.tabIndex = -1;
    this.root.focus({ preventScroll: true });
  }

  /**
   * Lifts this layer off the end screen. `expand`: More about this delve opens the end screen at its whole length; the
   * end screen closing, or drawn again for another result (Hud.showEnd), just takes the layer away.
   */
  close(expand = false): void {
    this.lifted = expand && !this.root.hidden;
    if (this.root.hidden) return;
    this.root.hidden = true;
    cancelAnimationFrame(this.raf);
    for (const id of [this.timer, this.burstTimer, this.afterTimer, this.flashTimer]) clearTimeout(id);
    this.watch?.disconnect();
    this.watch = null;
    const end = document.getElementById('end');
    end?.classList.remove('flowing');
    document.body.classList.remove('wf-on');
    // Opened from here, the end screen shows its whole length at once (the same as tapping its own More).
    if (expand && end && !end.hidden && !end.classList.contains('more')) (document.getElementById('endMore') as HTMLButtonElement | null)?.click();
  }

  /** More about this delve lifted this layer: Show less puts it back (reopen). */
  private lifted = false;

  /**
   * Batch 16 step 5zzzzf (5zzzzb casual: "Show less" landed on another Victory screen than the one they left): back to the
   * opened chest as it stood, with nothing played again. False when More didn't open the end screen from here.
   */
  reopen(): boolean {
    const end = document.getElementById('end');
    if (!this.lifted || !end || end.hidden || !this.pick) return false;
    this.lifted = false;
    this.cover(end);
    this.waysOn();
    // Put on from the full list meanwhile: nothing is left to wear.
    if (!this.q('.wf-wear').hidden && !document.querySelector('#rewards .eqUp:not(:disabled)')) this.worn();
    this.openAt = performance.now() - this.tease - SETTLE_MS;
    this.root.hidden = false;
    this.fit();
    this.raf = requestAnimationFrame((n) => this.frame(n));
    this.q('.wf-more').focus({ preventScroll: true });
    return true;
  }

  /** Lays this layer over the end screen; whatever leaves that (Delve again, Back to town, Android's back) takes it along. */
  private cover(end: HTMLElement | null): void {
    end?.classList.add('flowing');
    document.body.classList.add('wf-on');
    this.watch?.disconnect();
    if (!end) return;
    this.watch = new MutationObserver(() => { if (end.hidden) this.close(); });
    this.watch.observe(end, { attributes: true, attributeFilter: ['hidden'] });
  }

  /** The words on the ways on, as the end screen's own buttons have them. */
  private waysOn(): void {
    this.q('.wf-go').textContent = document.getElementById('againBtn')?.textContent?.trim() || 'Delve again';
    // The Deeper Door's card waits on the end screen; its button there is the way in.
    this.q('.wf-more').textContent = document.getElementById('endDeeper')?.hidden === false ? 'Go deeper, or see more' : 'More about this delve';
  }

  private q<T extends HTMLElement = HTMLElement>(sel: string): T { return this.root.querySelector<T>(sel)!; }

  private press(sel: string): void {
    const b = document.querySelector<HTMLButtonElement>(sel);
    this.close();
    b?.click();
  }

  /** Batch 16 step 5zzzzl: a tap on an effect's card sends this win there; the win is on the marked one until then. */
  private steer(id: RingFxId): void {
    if (id === this.pick?.steer?.picked) return;
    this.input?.onSteer?.(id);
    this.steerCards();
    this.q(`[data-fx="${id}"]`).focus({ preventScroll: true });
  }

  /** The effects' cards: what each does now and next, and how many of its wins are in, this one lit. */
  private steerCards(): void {
    const box = this.q('.wf-steer'), st = this.pick?.steer;
    box.hidden = !st;
    if (!st) { box.innerHTML = ''; return; }
    const card = (c: KeyFxCard) => {
      const on = c.id === st.picked, { what, num } = fxShort(c.id, c.now, keyFxValue(c));
      const pips = Array.from({ length: KEYS.fxWins }, (_, k) => `<i class="${k < c.had ? 'in' : k === c.had ? 'now' : ''}"></i>`).join('');
      const goal = cardDone(c) ? `Rank ${c.rank} now` : `${c.had + 1} of ${KEYS.fxWins} wins`;
      return `<button type="button" data-fx="${c.id}" data-sfx="select" aria-pressed="${on}"><b>${on ? '<span aria-hidden="true">✓ </span>' : ''}${RING_FX[c.id].name}</b>`
        + `<span class="sw">${what}: <span class="sn">${num}</span></span><span class="sp" role="img" aria-label="${goal}">${pips}</span>`
        + `<span class="sg" aria-hidden="true">${goal}</span></button>`;
    };
    box.innerHTML = `<p id="wfSteer">${st.cards.length > 1 ? 'Pick an effect to work on' : 'The last effect to work on'}</p><div class="sr">${st.cards.map(card).join('')}</div>`;
  }

  private wear(): void {
    const eq = document.querySelector<HTMLButtonElement>('#rewards .eqUp');
    eq?.click();
    this.worn();
  }

  private worn(): void {
    const b = this.q<HTMLButtonElement>('.wf-wear');
    b.disabled = true;
    b.textContent = 'Wearing it now';
  }

  /**
   * The canvas fills the stage's width in whole-ish steps, never more than about half the screen's height, and (Steve's
   * 20 Dec iPhone playtest: he had to scroll to reach Back to town) never so tall that the words and buttons under it
   * don't fit: the art gives up height first. The words are measured at their natural height, with the opened piece and
   * the ways on already laid out (hidden), so the chest doesn't jump when it opens.
   */
  private fit(): void {
    this.root.classList.remove('tight', 'tighter');
    this.size(1);
    // Batch 16 step 5zzzzl: a won Key's cards can fill a small phone: then small lines go, and the art shrinks further.
    const over = () => this.root.scrollHeight > this.root.clientHeight + 1;
    if (!this.pick?.steer || !over()) return;
    this.root.classList.add('tight');
    this.size(1);
    if (!over()) return;
    this.root.classList.add('tighter');
    this.size(0.6);
  }

  private size(least: number): void {
    const W = innerWidth, H = innerHeight;
    const landscape = W > H && H <= 500;
    const share = H <= W ? 0.62 : H < 700 ? 0.37 : 0.5;
    let k = Math.min(W / ART_W, (H * share) / ART_H);
    if (!landscape) {
      const body = this.q('.wf-body');
      body.style.flex = 'none';
      const need = body.offsetHeight;
      body.style.flex = '';
      const cs = getComputedStyle(this.root);
      const stage = parseFloat(getComputedStyle(this.q('.wf-stage')).marginTop) || 0;
      const room = this.root.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - stage - need - 2;
      k = Math.min(k, room / ART_H);
    }
    k = Math.max(least, k);
    this.cv.style.width = `${Math.floor(ART_W * k)}px`;
    this.cv.style.height = `${Math.floor(ART_H * k)}px`;
    this.root.style.setProperty('--px', `${k}px`);
  }

  private toChest(): void {
    if (this.phase !== 'splash') return;
    this.phase = 'chest';
    this.t0 = performance.now();
    this.q('.wf-splash').hidden = true;
    this.q('.wf-loot').hidden = false;
    this.fill();
    this.fit();
    // Batch L step L7c: the kind is drawn over the chest (CHEST_WORD); a screen reader and the play driver hear it too.
    const kind = CHEST_WORD[this.input?.look ?? 'wooden'].toLowerCase().replace(/^./, (ch) => ch.toUpperCase());
    this.root.setAttribute('aria-label', `Your ${kind}`);
    this.q('.wf-chest').setAttribute('aria-label', `Open your ${kind}`);
    // Not focused here: a focus ring round the art on a tap reads as a bug. Enter or Space on the layer opens it.
    this.q<HTMLButtonElement>('.wf-chest').hidden = false;
  }

  /** Writes the piece and the run's numbers in, still hidden, so the layout (and fit) already holds them. */
  private fill(): void {
    if (!this.pick || !this.input) return;
    const p = this.pick;
    this.q('.wf-kind').textContent = p.kind;
    const name = this.q('.wf-name');
    name.textContent = p.name;
    name.style.setProperty('--rc', p.rarity ? RARITY[p.rarity].color : '#f6e19a');
    this.q('.wf-kind').style.setProperty('--rc', p.rarity ? RARITY[p.rarity].color : '#ddb255');
    this.q('.wf-line').textContent = p.line ?? '';
    this.q('.wf-line').hidden = !p.line;
    this.q('.wf-up').textContent = p.up ?? '';
    this.steerCards();
    this.q('.wf-hp').textContent = p.hp ?? '';
    this.q('.wf-also').textContent = p.also ?? '';
    // A short phone drops the piece's flavour line to make room for these (winflow.css).
    this.root.classList.toggle('full', !!(p.hp || p.also || p.steer || p.chestHeld));
    // With a Wear button as well, a landscape phone (and a short one with Large text) leaves the run's numbers to More.
    this.root.classList.toggle('packed', !!(p.hp || p.also || p.steer || p.chestHeld) && !!p.wear);
    // A roll that names what it lowers and what it raises needs the numbers' or the flavour line's room on a short or landscape phone.
    this.root.classList.toggle('long-roll', !!p.longRoll);
    // Batch 16 step 5zzzzj: one piece's fall in health under another, with a third named too, is two lines more.
    this.root.classList.toggle('hp-other', !!(p.hp && p.also));
    // Batch 16 step 5zzp: a Key's effects are the news; the run's numbers wait under More on any short or landscape phone.
    this.root.classList.toggle('found-fx', !!p.steer);
    this.root.classList.toggle('new-treasure', !!p.newTreasure);
    const wear = this.q<HTMLButtonElement>('.wf-wear');
    wear.hidden = !p.wear;
    wear.disabled = false;
    wear.textContent = p.wear === 1 ? (p.wearSlot ? `Wear the ${SLOT_WORD[p.wearSlot]}` : 'Wear it') : `Wear all ${p.wear} upgrades`;
    this.q('.wf-moreitems').textContent = moreLine(p);
    const s = this.input.world.summary();
    const r = this.input.rewards;
    const dmg = s.damageDealt >= 100_000 ? s.damageDealt.toLocaleString(undefined, { notation: 'compact', maximumFractionDigits: 1 }) : s.damageDealt.toLocaleString();
    this.q('.wf-time b').textContent = clock(s.time);
    this.q('.wf-slain b').textContent = String(s.kills);
    this.q('.wf-damage b').textContent = dmg;
    const bits: string[] = [];
    if (r?.embersGained) bits.push(`+${r.embersGained} embers`);
    if (r?.heroXp) bits.push(`+${r.heroXp.toLocaleString()} XP`);
    if (r?.levelsGained && this.input.hero) bits.push(`Hero level ${this.input.hero.level}!`);
    this.q('.wf-embers').textContent = bits.join('   ');
    this.waysOn();
    // The rising piece's icon, on its own little canvas (drawn squeezed while it turns).
    const ic = ICONS[p.icon] ?? ICONS.ring;
    const art = document.createElement('canvas');
    art.width = ic[0].length; art.height = ic.length;
    drawIcon(art.getContext('2d')!, p.icon in ICONS ? p.icon : 'ring', 0, 0);
    this.iconArt = art;
  }

  /** The tap on the chest. Epic and better jolt TEASE_MS first; a tap while it plays skips to the end. */
  private open(): void {
    if (!this.pick || !this.input) return;
    if (this.phase === 'open') return this.skip();
    if (this.phase !== 'chest') return;
    this.phase = 'open';
    this.burst = false;
    this.openAt = performance.now();
    const big = !!this.pick.rarity && BIG.includes(this.pick.rarity);
    this.tease = reduced() || !big ? 0 : TEASE_MS;
    this.q<HTMLButtonElement>('.wf-chest').hidden = true;
    this.root.classList.add('opening');
    clearTimeout(this.burstTimer);
    if (this.tease) this.burstTimer = window.setTimeout(() => this.doBurst(), this.tease);
    else this.doBurst();
  }

  /** The lid flies: flash, the piece's words fade in, the sound; the ways on after OPEN_MS. */
  private doBurst(): void {
    if (this.burst || !this.pick || !this.input) return;
    this.burst = true;
    const p = this.pick;
    const still = reduced();
    this.root.classList.add('opened');
    if (!still) {
      this.root.classList.remove('flash', 'flashbig');
      void this.root.offsetWidth;
      this.root.classList.add('flash');
      if (p.rarity && BIG.includes(p.rarity)) this.root.classList.add('flashbig');
      clearTimeout(this.flashTimer);
      this.flashTimer = window.setTimeout(() => this.root.classList.remove('flash', 'flashbig'), 400);
    }
    this.root.setAttribute('aria-label', `Your loot: ${p.name}`);
    clearTimeout(this.afterTimer);
    this.afterTimer = window.setTimeout(() => this.showAfter(), still ? 0 : OPEN_MS);
    this.input.onOpen?.(p);
  }

  private showAfter(): void {
    if (this.root.classList.contains('after')) return;
    this.root.classList.add('after');
    this.q<HTMLButtonElement>('.wf-go').focus({ preventScroll: true });
  }

  /** A tap while the chest is opening: straight to the end (the piece up, the words and the ways on shown). */
  private skip(): void {
    if (!this.burst) { clearTimeout(this.burstTimer); this.doBurst(); }
    this.openAt = performance.now() - this.tease - SETTLE_MS;
    this.root.classList.add('skipped');
    clearTimeout(this.afterTimer);
    this.showAfter();
  }

  private frame(now: number): void {
    if (this.root.hidden) return;
    const t = now - this.t0;
    if (this.phase === 'splash') this.drawSplash(t);
    else this.drawChest(now);
    this.raf = requestAnimationFrame((n) => this.frame(n));
  }

  private drawSplash(t: number): void {
    const c = this.ctx;
    const still = reduced();
    c.clearRect(0, 0, ART_W, ART_H);
    // The floor the boss fell on, and its long shadow.
    P(c, 6, 104, 118, 1, C.ash);
    P(c, 10, 105, 110, 5, C.ink);
    if (this.bossArt) drawFigure(c, this.bossArt, 50, 106, 100, 104);
    // Embers still drifting up off her.
    const r = rng(3 + (still ? 0 : Math.floor(t / 120)));
    for (let i = 0; i < 14; i++) {
      const x = 8 + Math.floor(r() * 84), y = 104 - Math.floor((r() * 88 + (still ? 0 : t / 20)) % 88);
      P(c, x, y, 1, 1, r() < 0.5 ? C.ember2 : C.ember);
    }
    if (this.input?.heroArt) drawFigure(c, this.input.heroArt, 100, 108, 40, 56);
    const rise = still ? 0 : Math.max(0, 8 - Math.floor(t / 60));
    drawWord(c, 'VICTORY', ART_W / 2, 113 + rise);
  }

  /**
   * The chest scene (Steve 20 Dec: "kind of expected a little more of a fun animation"). Closed: it drops in and lands
   * in a puff of dust, then shakes and hops with light leaking out of its seam. Opened: Epic and better jolt three times
   * first; then a flash, the lid flies off turning over, a ring of light runs along the floor, coins and embers fountain
   * out and bounce, a beam in the piece's rarity colour stands up, the piece rises turning and settles with a glint, and
   * the rarity's word drops in letter by letter.
   */
  private drawChest(now: number): void {
    const c = this.ctx;
    const still = reduced();
    const p = this.pick!;
    const look = this.input?.look ?? 'wooden';
    c.clearRect(0, 0, ART_W, ART_H);
    const x = 47, y = 92, cx = ART_W / 2;
    if (this.phase === 'chest' || (this.phase === 'open' && !this.burst)) {
      const t = now - this.t0;
      let lift = 0, sh = 0;
      if (this.phase === 'open') {
        // The tease: three jolts, each a hop with the seam flaring.
        const j = (now - this.openAt) % (TEASE_MS / 3);
        lift = j < 110 ? Math.round(5 * Math.sin((j / 110) * Math.PI)) : 0;
        sh = j < 110 ? (Math.floor(j / 30) % 2 ? 2 : -2) : 0;
      } else if (!still && t < DROP_MS) {
        // Dropping in, landing at 0.38 s, one small bounce.
        lift = t < 380 ? Math.round(70 * (1 - (t / 380) ** 2)) : Math.round(3 * Math.sin(((t - 380) / (DROP_MS - 380)) * Math.PI));
      } else if (!still) {
        const q = (t - DROP_MS) % 1500;
        const amp = Math.min(3, 1 + (t - DROP_MS) / 700);
        if (q < 220) lift = Math.round(4 * Math.sin((q / 220) * Math.PI));
        else sh = Math.round(Math.sin(t / (70 - Math.min(40, t / 60))) * amp * (Math.sin(t / 400) > -0.2 ? 1 : 0));
      }
      floor(c, x, lift);
      // Dust where it landed.
      if (!still && this.phase === 'chest' && t >= 380 && t < 760) {
        const d = t - 380;
        const R = rng(31);
        for (let i = 0; i < 8; i++) {
          const v = 0.03 + R() * 0.05, up = Math.round(R() * 4 + d / 120);
          if (R() < 1 - d / 380) { P(c, Math.round(x - 1 - d * v), FLOOR - 1 - up, 1, 1, C.ash3); P(c, Math.round(x + 36 + d * v), FLOOR - 1 - up, 1, 1, C.ash3); }
        }
      }
      chestClosed(c, x, y - lift, sh, look);
      // Light motes leaking up out of the seam while it waits.
      if (!still && t >= DROP_MS) {
        const R = rng(40 + Math.floor(t / 140));
        for (let i = 0; i < 4; i++) P(c, x + 4 + Math.floor(R() * 28), y - lift - 10 - Math.floor(R() * 10), 1, 1, R() < 0.5 ? C.ember2 : C.gold3);
      }
      drawWord(c, CHEST_WORD[look], cx, 4);
      return;
    }
    const col = p.rarity ? RARITY[p.rarity].color : C.gold2;
    const big = !!p.rarity && BIG.includes(p.rarity);
    const top = p.rarity === 'legendary' || p.rarity === 'mythic';
    const u = still ? SETTLE_MS * 4 : now - this.openAt - this.tease;
    // Rays: a turning fan of dithered spokes.
    if (!still) {
      const R = rng(9);
      const reach = 12 + 46 * Math.min(1, u / 500);
      const turn = u / 80;
      for (let a = 0; a < 360; a += 30) {
        const rot = ((a + turn) * Math.PI) / 180;
        for (let s = 12; s < reach; s++) {
          if (R() < 0.7 - s / 90) P(c, Math.round(cx + s * Math.cos(rot)), Math.round(86 + s * 0.8 * Math.sin(rot)), 1, 1, s < 30 ? shade(col, -0.55) : C.clay1);
        }
      }
    }
    // The beam in the piece's colour, standing up out of the chest.
    {
      const w = still ? 12 : Math.min(big ? 16 : 12, 2 + u * 0.05);
      const pulse = still ? 0 : 0.08 * Math.sin(u / 140);
      // Four bands, fainter towards the top, so the beam rises out of the chest rather than standing as a bar.
      for (let b = 0; b < 4; b++) {
        const y0 = Math.round((y * b) / 4), y1 = Math.round((y * (b + 1)) / 4), fade = Math.min(1, u / 200) * (0.4 + 0.2 * b);
        c.globalAlpha = fade * (0.22 + pulse);
        P(c, Math.round(cx - w / 2), y0, Math.round(w), y1 - y0, col);
        c.globalAlpha = fade * (0.45 + pulse);
        P(c, Math.round(cx - w / 4), y0, Math.max(1, Math.round(w / 2)), y1 - y0, shade(col, 0.4));
      }
      c.globalAlpha = 1;
    }
    floor(c, x, 0);
    // A ring of light running out along the floor.
    if (!still && u < 480) {
      const r = 8 + u * 0.14;
      const R = rng(55);
      for (let a = 0; a < 360; a += 4) {
        if (R() > 1 - u / 520) continue;
        const rad = (a * Math.PI) / 180;
        P(c, Math.round(cx + r * Math.cos(rad)), Math.round(FLOOR - 4 + r * 0.32 * Math.sin(rad)), 1, 1, u < 200 ? C.gold4 : col);
      }
    }
    chestBody(c, x, y, look);
    if (!still) lidFlying(c, x, y, u, look);
    // Coins and embers thrown out: each flies, lands, bounces once and lies there (embers burn out instead).
    if (!still) {
      const n = top ? 44 : big ? 32 : 20;
      const g = 0.0006;
      for (let i = 0; i < n; i++) {
        const R = rng(100 + i * 977);
        R(); R(); // near seeds start near each other: let the stream run first, or every coin flies the same way
        const vx = (R() - 0.5) * (top ? 0.2 : 0.15), vy = -(0.11 + R() * 0.15), x0 = cx + (R() - 0.5) * 22, y0 = y - 2;
        const ember = i % 3 === 2;
        if (ember && u > 700 + R() * 300) continue;
        const hit = (-vy + Math.sqrt(vy * vy - 2 * g * (y0 - (FLOOR - 1)))) / g;
        let px: number, py: number;
        if (u < hit) { px = x0 + vx * u; py = y0 + vy * u + (g * u * u) / 2; }
        else {
          const vy2 = -(vy + g * hit) * 0.35, t2 = Math.min(u - hit, (-2 * vy2) / g);
          px = x0 + vx * hit + vx * 0.5 * t2; py = Math.min(FLOOR - 1, FLOOR - 1 + vy2 * t2 + (g * t2 * t2) / 2);
        }
        px = Math.max(15, Math.min(ART_W - 17, Math.round(px)));
        py = Math.round(py);
        if (ember) P(c, px, py, 1, 1, R() < 0.5 ? C.ember2 : C.ember);
        else {
          const flat = u > hit && (Math.floor(u / 90) + i) % 3 !== 0;
          P(c, px, py, flat ? 2 : 1, 1, C.gold3); P(c, px, py + 1, flat ? 2 : 1, 1, C.gold1);
        }
      }
    }
    // The piece rises out of the light, turning, overshoots a little and settles, then bobs.
    const k = Math.min(1, u / 520);
    const back = 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2;
    const bob = still || u < 700 ? 0 : Math.round(Math.sin((u - 700) / 320));
    const ry = Math.round(86 - 36 * back) + bob;
    const R3 = rng(11);
    for (let j = -12; j <= 12; j++) for (let i = -12; i <= 12; i++) {
      const d = Math.hypot(i, j);
      if (d < 12 * k && R3() < 0.5 - d / 30) P(c, cx + i, ry + j + 6, 1, 1, d < 7 ? C.ember2 : shade(col, 0.3));
    }
    const art = this.iconArt;
    if (art) {
      const spin = still || u >= 760 ? 1 : Math.abs(Math.cos((u / 760) * Math.PI * 3));
      const w = Math.max(1, Math.round(art.width * spin));
      c.drawImage(art, 0, 0, art.width, art.height, Math.round(cx - w / 2), ry, w, art.height);
    }
    // Glints round the piece once it has settled.
    if (!still && u > 600) {
      for (let i = 0; i < (big ? 4 : 3); i++) {
        const cyc = (u + i * 230) % 920;
        if (cyc >= 260) continue;
        const R = rng(70 + i * 977 + Math.floor((u + i * 230) / 920) * 4093);
        R();
        const gx = Math.round(cx + (R() - 0.5) * 40), gy = Math.round(ry + 7 + (R() - 0.5) * 28);
        const arm = cyc < 130 ? 1 + Math.floor(cyc / 45) : Math.max(0, 3 - Math.floor((cyc - 130) / 45));
        P(c, gx, gy, 1, 1, C.bone);
        for (let s = 1; s <= arm; s++) { P(c, gx + s, gy, 1, 1, C.gold4); P(c, gx - s, gy, 1, 1, C.gold4); P(c, gx, gy + s, 1, 1, C.gold4); P(c, gx, gy - s, 1, 1, C.gold4); }
      }
    }
    // The word: the rarity in its own colour (TREASURE and EMBERS in gold), dropping in a letter at a time.
    const ramp = p.heading === 'TREASURE' || !p.rarity ? GOLD : rampOf(col);
    if (still) drawWord(c, p.heading, cx, 4, ramp);
    else drawWordDrop(c, p.heading, cx, 4, u, ramp);
  }
}

let flow: WinFlow | null = null;

/** Plays the win screen over the end screen (main.ts runEnded, after hud.showEnd). */
export function showWinFlow(input: WinFlowInput): void {
  flow ??= new WinFlow();
  flow.show(input);
}

/** Takes the win screen away (a new run, or the end screen left by any way). */
export function hideWinFlow(): void {
  flow?.close();
}

/** Show less on the end screen: back to the chest More was tapped on (false: it wasn't opened from there). */
export function reopenWinFlow(): boolean {
  return flow?.reopen() ?? false;
}

export function winFlowShowing(): boolean {
  return !!flow?.showing;
}
