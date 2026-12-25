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
import { cardDone, type FxId, type KeyCard, type KeyFxSteer } from '../sim/keyfx';
import { TALENTS, type TalentId } from '../sim/content/emberwright';
import { TRICKS, trickName, trickText, type TrickId } from '../sim/content/tricks';
import { newEffectLine } from '../sim/content/words5n';
import { chestTrickOf } from '../sim/content/chesttricks';
import { ALT_OPTIONS, CLASSES } from '../sim/content/classes';
import { KEYS } from '../sim/content/keys';
import { ALL_DAMAGE, ALL_DAMAGE_TIP, addMoves, altsOn, betterGear, copyWords, heroMaxLevel, rarityWords, rollWords, tradesFor, wearVerdict, wearWords, type HeroProfile, type RunRewards, type TreasureNote } from '../sim/hero';
import { fxShort, ITEM_LINES, keyFxValue, RARITY, RING_FX, TREASURES, type Item, type Rarity, type Slot } from '../sim/content/items';
import { ENCOUNTERS } from '../sim/content/dungeon';
import { classHp } from '../sim/statsheet';
import { pieceKey, WEAPON_PIX } from './weaponpix';
import { candleFlames, CHEST_W, chestArt, ground, SEAM, Shaft, vault, VAULT_FLOOR, type ChestLook } from './chestart';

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
  trick: ['.....kk.....', '....kYk.....', '....kyyk....', '...kyoyk....', '...kyook....', '....koyk....', '..kkkkkkkk..', '.kWwwwwwwwk.', '..kWwwwwwk..', '..kwbbbbwk..', '.kWwwwwwwwk.', '.kkkkkkkkkk.'],
  hourglass: ['kkkkkkkkkk', 'kWwwwwwwwk', '.kG....gk.', '.kGssssgk.', '..kGsssk..', '...kssk...', '...kGsk...', '..kG.s.k..', '.kG..ssgk.', '.kGsssssk.', 'kWwwwwwwwk', 'kkkkkkkkkk'],
  swords: ['kk........kk', 'kBk......kbk', '.kBk....kbk.', '..kBk..kbk..', '...kBkkbk...', '....kBbk....', '....kbBk....', '...kbkkBk...', '.gkkk..kkkg.', '..gk....kg..', '.kg......gk.', 'kk........kk'],
  flame: ['....k.....', '...kok....', '...kork...', '..korrk.k.', '..koyrkkok', '.koyyorkok', '.koyyyorrk', 'kroyyyyork', 'kroyyyyork', 'kroyYyyrk.', '.krooyork.', '..kkkkkk..'],
  // The rising pieces, one per slot, 16 wide.
  ring: ['......kkkk......', '.....kcCCck.....', '.....kccCck.....', '......kcck......', '....kkkggkkk....', '...kgGGggggdk...', '..kgGkkkkkkgdk..', '.kgGk......kgdk.', '.kgGk......kgdk.', '.kgdk......kgdk.', '..kgdkkkkkkgdk..', '...kgddddddgk...', '....kkkkkkkk....'],
  weapon: ['.............kk.', '............kBk.', '...........kBbk.', '..........kBbk..', '.........kBbk...', '........kBbk....', '.......kBbk.....', '..kk..kBbk......', '..kgkkBbk.......', '...kgBbk........', '....kgdk........', '...kwkgdk.......', '..kwk.kgdk......', '.kwk...kk.......', 'kkk.............'],
  head: ['.....kkkkkk.....', '...kkBBBBBbkk...', '..kBBbbbbbbbbk..', '.kBbbbbbbbbbbdk.', '.kBbbbbbbbbbbdk.', 'kBbbbkkkkkkbbbdk', 'kBbbk......kbbdk', 'kBbbkkk..kkkbbdk', 'kBbbbbk..kbbbbdk', 'kBbbbbk..kbbbbdk', '.kbbbbk..kbbbdk.', '..kkkkk..kkkkk..'],
  chest: ['..kkk......kkk..', '.kBBbk....kBbdk.', 'kBBbbbkkkkbbbbdk', 'kBbbbbbbbbbbbbdk', 'kBbbbbbbbbbbbbdk', '.kBbbbggggbbbdk.', '.kBbbbgddgbbbdk.', '.kBbbbbbbbbbbdk.', '.kBbbbbbbbbbbdk.', '..kBbbbbbbbbdk..', '..kBbbbbbbbbdk..', '...kkkkkkkkkk...'],
  hands: ['....kk.kk.kk....', '...kBkkBkkBkk...', '...kBkkBkkBkbk..', '...kBkkBkkBkbk..', 'kk.kBbbbbbbbbk..', 'kBkkBbbbbbbbbk..', 'kBbkBbbbbbbbdk..', '.kBbbbbbbbbbdk..', '..kBbbbbbbbdk...', '...kggggggggk...', '...kgddddddgk...', '...kkkkkkkkkk...'],
  // A weapon wears the kind its name says (weaponpix.ts pieceKey); `weapon` is the empty slot's.
  ...WEAPON_PIX,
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

/**
 * A hand-lettered word centred on `cx`, its top row at `y`: ramp fill, lit top edge, and a side one row deep under every
 * stroke, all inside one ink outline, so a letter is a solid thing. (Batch 18 step 8: a brown shadow lay two rows down
 * before; only its last row showed under the outline, and all three testers read the dashes as a glitch.)
 */
export function drawWord(c: Ctx, s: string, cx: number, y: number, ramp = GOLD, ink = C.ink, side = shade(ramp[ramp.length - 1], -0.35)): void {
  const on = new Set<string>();
  let x = Math.round(cx - wordWidth(s) / 2);
  for (const ch of s) {
    const g = LETTERS[ch];
    if (g) g.forEach((r, j) => [...r].forEach((v, i) => { if (v === 'k') on.add(`${x + i},${y + j}`); }));
    x += (g?.[0].length ?? 4) + 2;
  }
  const pts = [...on].map((k) => k.split(',').map(Number) as [number, number]);
  const has = (a: number, b: number) => on.has(`${a},${b}`);
  for (const [a, b] of pts) P(c, a - 1, b - 1, 3, 4, ink);
  for (const [a, b] of pts) P(c, a, b + 1, 1, 1, side);
  // A stroke's top edge catches light, less of it lower down: a letter's foot must not turn into a pale line.
  for (const [a, b] of pts) P(c, a, b, 1, 1, ramp[Math.min(ramp.length - 1, Math.max(0, b - y - (has(a, b - 1) ? 0 : 3)))]);
}

/** The chest's look follows the loot design's chest kinds (docs/design/loot-chase.md section 6, RunRewards.chest.kind). */
export type { ChestLook } from './chestart';

/** Where the chest stands on the drawing grid: its picture's corner, and the row its lid meets the box on. */
const CHEST_X = (ART_W - CHEST_W) / 2;
const CHEST_Y = VAULT_FLOOR - 48;
const MOUTH = CHEST_Y + SEAM;

/** The shut chest, `lift` rows off the floor and `shake` to the side; light leaks out of the seam as it moves. */
function chestShut(c: Ctx, lift: number, shake: number, look: ChestLook): void {
  const x = CHEST_X + shake, y = CHEST_Y - lift;
  // Its shadow draws in and thins as it leaves the floor.
  const w = Math.max(20, 56 - lift);
  c.globalAlpha = Math.max(0.25, 0.75 - lift / 90);
  P(c, Math.round(CHEST_X + CHEST_W / 2 - w / 2), VAULT_FLOOR - 1, w, 3, C.ink);
  P(c, Math.round(CHEST_X + CHEST_W / 2 - w / 2) + 3, VAULT_FLOOR + 2, w - 6, 1, C.ink);
  c.globalAlpha = 1;
  c.drawImage(chestArt(look).shut, x, y);
  if (shake || lift) for (const [i, n] of [[7, 11], [20, 6], [38, 6], [46, 11]]) P(c, x + i, y + SEAM, n, 1, C.ember2);
}

/**
 * The lid, `u` ms after the burst: thrown up and off to the right, turning over as it goes (face, edge, underside, edge).
 * Gone off the top of the art by about 0.4 s.
 */
function lidFlying(c: Ctx, u: number, look: ChestLook): void {
  const art = chestArt(look);
  const lx = Math.round(CHEST_X + 0.11 * u), ly = Math.round(CHEST_Y - 6 - 0.36 * u + 0.0003 * u * u);
  if (ly < -SEAM - 4) return;
  const turn = Math.floor(u / 70) % 4;
  if (turn % 2) c.drawImage(art.lid, 0, SEAM - 8, CHEST_W, 8, lx, ly + 9, CHEST_W, 5);
  else c.drawImage(turn ? art.under : art.lid, lx, ly);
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
  /** What it does for you: "Your ring goes up: iLvl 4 to 5", "Better than your worn helm: +9 health, +4.2% damage". */
  up?: string;
  /** Batch 20 step 2: the skill trick this chest taught leads; its button puts it on (unless a better piece's does). */
  trick?: TrickId;
  /** Batch 16 step 5zzzzl: the effects a won Key offers to work on. */
  steer?: KeyFxSteer;
  /** How many pieces the Wear button puts on (main.ts presses the end screen's own Equip upgrade button). */
  wear?: number;
  /** Batch 16 step 5zzn: the slot the Wear button names when its one piece isn't the one shown ("Wear the helm"). */
  wearSlot?: Slot;
  /** Batch 16 step 5zzzzzs: what the Wear button does in all, when it puts on more than one piece; under a new trick, the one it takes the place of. */
  wearDoes?: string;
  /** Batch 16 step 5zzzzzm: the shown piece is a trade (it takes health, damage or an effect for what it gives). */
  trade?: boolean;
  /** Batch 16 step 5zzzzzs: that trade's id when nothing better waits: a plain button, never a green one, offers it. Batch 20 step 2: or a made piece that is stronger at the same item level, which had no button. */
  swapId?: string;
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
  /** The Journal had that Treasure before this run (found once, since gone from the bags), so it isn't called new. */
  metBefore?: boolean;
  /** Long lines here: a (spare) copy that lowers a stat names it, or two better pieces each say what they cost (step 5zzzzzg). */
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
  /** Batch 19 step 6: past the caps, finds weaker than what you wear, broken down on the spot ("2 weaker pieces broke down for 40 embers"). */
  broke?: string;
}

/** Batch 19 step 6: the words for finds that broke down (RunRewards.broke). */
export function brokeWords(b: { pieces: number; embers: number }): string {
  return `${b.pieces} weaker ${b.pieces === 1 ? 'piece' : 'pieces'} broke down for ${b.embers} ${b.embers === 1 ? 'ember' : 'embers'}`;
}

/**
 * The line under the piece about the rest: "Also in your Bags: 1 more from the chest, 6 found on foes". Under a foe's
 * piece the chest's own is named first: "From the chest: Coat. From foes: 6 more".
 */
export function moreLine(p: ChestPick): string {
  return [heldLine(p), p.broke].filter(Boolean).join('. ');
}

function heldLine(p: ChestPick): string {
  const foes = p.foes ?? 0;
  const fromChest = p.more - foes;
  const copies = p.copies ?? 0;
  const bits: string[] = [];
  if (fromChest > 0) bits.push(`${fromChest} ${p.found ? '' : 'more '}from the chest`);
  if (foes > 0) bits.push(`${foes} found on foes`);
  const copyLine = copies > 0 ? copies === 1 ? '1 copy of a Treasure you already have' : `${copies} copies of Treasures you already have` : '';
  // Short, for a 320 px phone with Large text: "From the chest: Coat and 1 more. From foes: 3 more". Batch 16 step 5zzzza
  // (veteran: "New Treasure: ... From the chest: 1 more. Also: 1 copy of ..." reads like a log): what the chest held is one list.
  const named = p.newTreasure ? `${p.newTreasure} (${p.metBefore ? '' : 'new '}Treasure)` : p.chestHeld;
  if (named && fromChest > 0) {
    const held = [named, fromChest > 1 ? `${fromChest - 1} more` : '', copies > 0 ? `${copies} Treasure ${copies === 1 ? 'copy' : 'copies'}` : ''].filter(Boolean);
    const list = held.length > 1 ? `${held.slice(0, -1).join(', ')} and ${held[held.length - 1]}` : held[0];
    return `${p.newTreasure ? 'Also in the chest' : 'From the chest'}: ${list}${foes > 0 ? `. From foes: ${foes} more` : ''}`;
  }
  if (!bits.length) return p.trade && !p.swapId ? `It waits in your Bags${copyLine ? `. Also: ${copyLine}` : ''}` : copyLine ? `Also: ${copyLine}` : '';
  return `${p.trade && !p.swapId ? 'It waits in your Bags, with' : 'Also in your Bags:'} ${bits.join(', ')}${copyLine ? `. ${copyLine[0].toUpperCase()}${copyLine.slice(1)}` : ''}`;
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
  const ups = hero ? betterGear(hero, all) : [];
  const isWorn = (it: Item) => hero?.equipped[it.slot] === it.id;
  const order = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
  const rarest = (a: Item, b: Item) => Number(!!b.treasure) - Number(!!a.treasure) || order.indexOf(b.rarity) - order.indexOf(a.rarity) || b.ilvl - a.ilvl;
  const kindOf = (it: Item) => `${it.treasure ? 'Treasure' : RARITY[it.rarity].name} ${SLOT_WORD[it.slot]}`;
  /** Batch 16 step 5zzzzzm: what wearing a piece gives and takes ("+9 health, -6.1% damage"), the words the item card and Equip best use. */
  const moves = (it: Item) => (hero ? wearWords(hero, [it]) : '');
  /** What is for you: ready to wear first (it waits on a tap), then what is on you already; the best of each first. */
  const forYou = [...all.filter((i) => ups.some((u) => u.item.id === i.id)).sort(rarest), ...all.filter(isWorn).sort(rarest)];
  const heldOf = (n: TreasureNote) => hero?.inventory.find((i) => i.treasure === n.treasure);
  const raises = (n: TreasureNote) => !!n.ilvl || !!n.rarity || n.embers === undefined;
  /** The worn Treasures copies raised, one note each (two copies: from the first's level to the last's), best news first. */
  const wornUp: TreasureNote[] = [];
  for (const n of notes) {
    const h = heldOf(n);
    if (!h || !isWorn(h) || !raises(n)) continue;
    const had = wornUp.find((x) => x.treasure === n.treasure);
    if (!had) { wornUp.push({ ...n }); continue; }
    had.ilvl = n.ilvl ? [had.ilvl?.[0] ?? n.ilvl[0], n.ilvl[1]] : had.ilvl;
    if (n.rarity) had.rarity = [had.rarity?.[0] ?? n.rarity[0], n.rarity[1]];
    had.rank = Math.max(had.rank, n.rank);
    // Both a rank and a roll: the roll is said (it is the last thing the held one took).
    had.roll = n.roll ?? had.roll;
    if (n.moves) had.moves = addMoves(had.moves, n.moves);
  }
  /** The copies no line here tells: they only ranked a spare up, or broke down for embers. */
  const untold = notes.filter((n) => !(raises(n) && wornUp.some((x) => x.treasure === n.treasure)));
  const news = (n: TreasureNote) => (n.ilvl || n.rarity ? 0 : n.roll ? 2 : 1);
  wornUp.sort((a, b) => news(a) - news(b));
  /** The rank a Treasure had before this run's copies. */
  const rankWas = (n: TreasureNote) => (notes.find((x) => x.treasure === n.treasure)?.rank ?? n.rank) - 1;
  /** A worn piece that went up, when another piece leads: "your weapon, iLvl 54 to 55". */
  const upShort = (n: TreasureNote) => `your ${SLOT_WORD[heldOf(n)!.slot]}, ${n.ilvl ? `iLvl ${n.ilvl[0]} to ${n.ilvl[1]}${copyWords(n, true)}` : n.rarity ? rarityWords(n.rarity) : n.roll ? `better roll (${rollWords(n, true)})` : `rank ${rankWas(n)} to ${n.rank}`}`;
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
    // Batch 16 step 5zzzzzs: a chest Treasure that gave way to a better piece is named too, not only counted.
    const besides = !p.found ? bags.find((i) => i.treasure && (!rewards?.chest || inChest.has(i.id))) : undefined;
    const held = p.found ? bags.filter((i) => inChest.has(i.id)).sort(rarest)[0] : undefined;
    const h = rewards?.wornHp;
    const hpOf = h && hero ? classHp(hero.cls ?? 'emberwright') : 0;
    const lost = h ? `ax health ${Math.round(hpOf + h.from)} to ${Math.round(hpOf + h.to)}` : '';
    // The health a named piece cost goes on its own line, so the screen gains one line, not two.
    const withOther = !!h && !!other && h.by === other.id;
    const by = h && h.by !== shown ? all.find((i) => i.id === h.by)?.name : undefined;
    const otherLine = other ? `${isWorn(other) ? 'Also on you' : 'Better than yours'}: ${other.name} (${kindOf(other)}${withOther ? `, m${lost}` : ''}${isWorn(other) ? '' : `: ${moves(other)}`})${others > 0 ? ` and ${others} more` : ''}` : '';
    return {
      ...p, ...(rewards?.keySteer ? { steer: rewards.keySteer } : {}), more: bags.length, foes: rewards?.chest ? bags.filter((i) => !inChest.has(i.id)).length : 0,
      chestHeld: held?.name, longRoll: longRoll || (!!other && !isWorn(other)) || undefined,
      wear: ups.length || undefined, wearDoes: hero && ups.length > 1 ? wearWords(hero, ups.map((u) => u.item)) : undefined, wearSlot: up && up.id !== shown ? up.slot : undefined,
      also: [alsoUp.length ? `Also up: ${alsoUp.join('; ')}` : '', otherLine].filter(Boolean).join('. ') || undefined,
      broke: rewards?.broke ? brokeWords(rewards.broke) : undefined,
      newTreasure: besides?.name, metBefore: (!!besides?.treasure && !!rewards?.foundBefore?.includes(besides.treasure)) || undefined,
      // Batch 16 step 5zzzzj: the piece comes first. "Max health 259 to 240: Bed Warmer" read as the ring shown above it.
      hp: h && !withOther ? (by ? `${by}, put on mid-run: m${lost}` : `M${lost}`) : undefined,
    };
  };
  const fromItem = (it: Item): ChestPick => {
    const t = it.treasure ? TREASURES[it.treasure] : undefined;
    const rare = RARITY[it.rarity].name;
    const w = worn(it.slot);
    const upgrade = ups.find((u) => u.item.id === it.id);
    // One gear verdict (sim/hero.ts wearVerdict), the one its row in the Bags gives. Batch 16 step 5zz part 2: a piece with
    // stronger stats but a lower item level is not "better" (it would lower gear score): the line says both.
    const verdict = hero && w && w.id !== it.id ? wearVerdict(hero, it).kind : undefined;
    const lower = verdict && hero ? w!.ilvl - asWorn(hero, it).ilvl : 0;
    // Batch 16 step 5zzn: a piece the run put on says what it replaced, both ways when its item level is lower.
    const from = rewards?.wornInRun?.find((x) => x.id === it.id)?.from;
    const up = w && w.id === it.id ? `You are wearing it: ${from === undefined ? '' : from > it.ilvl ? `stronger stats, iLvl ${from} to ` : from < it.ilvl ? `iLvl ${from} to ` : 'stronger stats, same '}${from !== undefined && from !== it.ilvl ? it.ilvl : `iLvl ${it.ilvl}`}`
      // Batch 16 step 5zzzzzm: better names what goes up, and a piece that takes something for it is a trade, not better.
      : w && (upgrade || ((verdict === 'better' || verdict === 'trade') && lower < 0)) ? `${verdict === 'trade' ? 'A trade for' : 'Better than'} your worn ${SLOT_WORD[it.slot]}: ${moves(it)}`
        : upgrade ? `Fills your empty ${SLOT_WORD[it.slot]} slot: ${moves(it)}`
          // Batch 18 step 12 (2 of 3 testers: "iLvl 13 to 11" after "but" read as filled in by a machine): both halves, said plainly.
          : verdict === 'better' || verdict === 'trade' ? `${verdict === 'trade' ? 'A trade for' : 'Stronger than'} your ${SLOT_WORD[it.slot]}, ${lower > 0 ? `${lower} iLvl lower` : 'same iLvl'}: ${moves(it)}`
            : w ? `The ${SLOT_WORD[it.slot]} you wear ${be(it.slot)} better` : `iLvl ${it.ilvl}`;
    const found = !!rewards?.chest && !inChest.has(it.id);
    // Batch 20 step 2 (all of its veterans who were offered a trade: "a new effect" hid the one thing that decides it): the
    // effect in its own words, first. The piece's flavour line gives way.
    const gives = verdict === 'trade' && w && up.includes('a new effect') ? newEffectLine(it, w) : '';
    return finish({
      heading: t ? 'TREASURE' : rare.toUpperCase(),
      kind: `${kindOf(it)}${found ? ', found on a foe' : ''}`,
      name: it.name, icon: pieceKey(it.slot, it.name), rarity: it.rarity, line: gives ? undefined : ITEM_LINES[it.name], up: gives ? `${gives}\n${up.replace(/a new effect, |, a new effect/, '')}` : up, trade: verdict === 'trade' || undefined, swapId: (verdict === 'trade' || (verdict === 'better' && it.rival)) && !ups.length ? it.id : undefined,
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
      : n.rarity ? `Your ${spare ? 'spare ' : ''}${SLOT_WORD[slot]} ${slot === 'hands' ? 'go' : 'goes'} up: ${rarityWords(n.rarity)}`
      : n.roll ? `${spare ? 'Your spare one: better' : 'Better'} roll: ${rollWords(n, true)}`
      : n.embers !== undefined ? `Yours is already rank 3: it broke down for ${n.embers} embers`
        : held && isWorn(held) ? `Your ${SLOT_WORD[slot]} ${slot === 'hands' ? 'go' : 'goes'} up: rank ${rankWas(n)} to ${n.rank}`
          : `A second copy: yours is now rank ${n.rank}`;
    return finish({ heading: 'TREASURE', kind: `Treasure ${SLOT_WORD[slot]}`, name, icon: pieceKey(slot, name), rarity: held?.rarity, line: ITEM_LINES[name], up, more: 0, copies: untold.filter((x) => x !== n).length, copy: true }, undefined, n);
  };
  // Batch 20 step 2: a skill trick new to this hero is the biggest news a late chest holds, so it leads over any piece. A
  // better piece keeps the button under it (finish): then the trick waits on the Hero tab, and the line says so.
  if (rewards?.trick && hero) {
    const cls = hero.cls ?? 'emberwright', alts = altsOn(cls, hero), slot = chestTrickOf(rewards.trick)!.slot;
    const skill = (ALT_OPTIONS[cls].find((o) => o.slot === slot && alts.includes(o.id))?.def ?? CLASSES[cls].abilities[slot]).name;
    const p = finish({
      heading: 'SKILL TRICK', kind: `For ${skill}`, name: trickName(rewards.trick), icon: 'trick', rarity: 'legendary', trick: rewards.trick,
      up: trickText(rewards.trick, cls, alts), more: 0, copies: untold.length,
    });
    if (!p.wear) p.wearDoes = hero.tricks && hero.tricks.on !== rewards.trick ? `in place of ${trickName(hero.tricks.on)}` : undefined;
    else p.also = ['Use it from the Hero tab', p.also].filter(Boolean).join('. ');
    return p;
  }
  // Batch 19 step 6: the piece made as a real question leads over a worn piece that only went up by a level or so, which is
  // named under it. A rarity, a rank or a better roll on a worn piece is bigger news and still leads.
  const rival = rewards?.rival && !ups.length ? all.find((i) => i.id === rewards.rival && !isWorn(i)) : undefined;
  if (rival && wornUp.every((n) => n.ilvl && !n.rarity && !n.roll && n.embers !== undefined)) return fromItem(rival);
  const forMe = (it: Item) => forYou.some((i) => i.id === it.id);
  const newTreasure = items.find((i) => i.treasure && forMe(i)) ?? items.find((i) => i.treasure);
  // Batch 16 step 5zzzzzs (a control tester: the chest named one helm, "The helm you wear is better", and its button wore
  // another): when a better piece for the same slot is there, that one is shown and the Treasure is named under it.
  const instead = newTreasure && !forMe(newTreasure) ? ups.find((u) => u.item.slot === newTreasure.slot)?.item : undefined;
  if (newTreasure && (!wornUp.length || forMe(newTreasure))) return fromItem(instead ?? newTreasure);
  if (wornUp.length) return fromNote(wornUp[0]);
  const raised = notes.find((n) => n.ilvl || n.rarity) ?? notes.find((n) => n.embers === undefined);
  if (raised) return fromNote(raised);
  // The upgrades come from every piece the run found (Wear it puts them all on), but the one shown is the chest's.
  const up = ups.find((u) => items.some((i) => i.id === u.item.id));
  if (up) return fromItem(up.item);
  // Batch 16 step 5zzzzzs: with nothing better anywhere, a trade leads: the chest's own, else (below) a foe's.
  const swapOf = (from: Item[]) => (!ups.length && hero ? tradesFor(hero, from).sort(rarest)[0] : undefined);
  const swap = swapOf(items);
  if (swap) return fromItem(swap);
  // Batch 16 step 5zzn: nothing in the chest beats what you wear, so what is for you leads: the chest's piece already on
  // you (it filled an empty slot), then the best find of the run.
  const mine = items.filter(isWorn).sort(rarest)[0] ?? forYou[0] ?? swapOf(all);
  if (mine) return fromItem(mine);
  const best = [...items].sort((a, b) => order.indexOf(b.rarity) - order.indexOf(a.rarity) || b.ilvl - a.ilvl)[0];
  if (best) return fromItem(best);
  // Batch L step L7g (L7d panel: "the big reveal is the bit that does nothing"): a copy that only broke down for embers
  // is the headline only when the chest holds nothing else.
  if (notes[0]) return fromNote(notes[0]);
  const n = rewards?.embersGained ?? 0;
  if (rewards?.broke) return { heading: 'EMBERS', kind: 'Nothing here beat what you wear', name: `${n} ${n === 1 ? 'ember' : 'embers'}`, icon: 'flame', up: 'Embers buy upgrades at the Forge in town', more: 0, broke: brokeWords(rewards.broke), ...(rewards.keySteer ? { steer: rewards.keySteer } : {}) };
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
  /** The hero has opened a few chests: no "Tap the chest to open it" (client/mystery.ts). */
  past?: boolean;
  /** The chest's look (default wooden, every win's chest until the loot design's chest steps land). */
  look?: ChestLook;
  /** Batch 16 step 5zzzzl: an effect's card was tapped (main.ts moves the won Key's step there and saves). */
  onSteer?: (id: FxId) => void;
  /** Batch 20 step 2: the button under a new skill trick was tapped (main.ts puts it on and saves). */
  onTrick?: (id: TrickId) => void;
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
  private shaft = new Shaft();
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
      cell.append(ic, Object.assign(document.createElement('b'), {}), Object.assign(document.createElement('span'), { textContent: cls === 'damage' ? 'your damage' : cls }));
      ledger.appendChild(cell);
    }
    root.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('.wf-go')) return this.press('#againBtn');
      if (t.closest('.wf-back')) return this.press('#menuBtn');
      if (t.closest('.wf-more')) return this.close(true);
      if (t.closest('.wf-wear')) return this.wear();
      const fx = t.closest<HTMLElement>('[data-fx]')?.dataset.fx as FxId | undefined;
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
    this.root.classList.toggle('past', !!input.past);
    this.q('.wf-loot').hidden = true;
    this.root.classList.remove('opening', 'opened', 'after', 'skipped', 'flash', 'flashbig');
    this.burst = false;
    this.tease = 0;
    for (const id of [this.burstTimer, this.afterTimer, this.flashTimer]) clearTimeout(id);
    this.root.classList.toggle('still', reduced());
    this.root.hidden = false;
    this.phase = 'splash';
    this.root.classList.add('waiting');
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
    if (this.trickButton ? this.input?.hero?.tricks?.on === this.trickButton : !this.q('.wf-wear').hidden && !document.querySelector('#rewards .eqUp:not(:disabled)')) this.worn();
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

  /** Whether the player has tapped one of the cards: until then the win only waits on the marked one. */
  private steerTapped = false;

  /** Batch 16 step 5zzzzl: a tap on an effect's card sends this win there; the win is on the marked one until then. */
  private steer(id: FxId): void {
    const moves = id !== this.pick?.steer?.picked;
    if (!moves && this.steerTapped) return;
    this.steerTapped = true;
    if (moves) this.input?.onSteer?.(id);
    this.steerCards();
    this.q(`[data-fx="${id}"]`).focus({ preventScroll: true });
  }

  /**
   * The effects' cards: what each does now and next, how many of its wins are in, and what this win would make of it.
   * Batch 16 step 5zzzzza: the win can still move, so no card says "Learned" and none is ticked before a tap (5zzzzy's
   * veteran took the marked trick as banked and tapped the other as a second prize). A lone card has nowhere to move to.
   */
  private steerCards(): void {
    const box = this.q('.wf-steer'), st = this.pick?.steer;
    box.hidden = !st;
    if (!st) { box.innerHTML = ''; return; }
    const lone = st.cards.length < 2;
    const card = (c: KeyCard) => {
      const on = c.id === st.picked, sure = on && (this.steerTapped || lone), trick = 'trick' in c;
      const name = trick ? TALENTS[c.id].name : RING_FX[c.id].name;
      const fx = trick ? undefined : fxShort(c.id, c.now, keyFxValue(c));
      const does = fx ? `${fx.what}: <span class="sn">${fx.num}</span>` : TRICKS[c.id as TalentId]!.short;
      const pips = Array.from({ length: KEYS.fxWins }, (_, k) => `<i class="${k < c.had ? 'in' : k > c.had ? '' : sure ? 'now' : 'next'}"></i>`).join('');
      const gain = cardDone(c) ? (trick ? 'learned' : `rank ${c.rank}`) : `${c.had + 1} of ${KEYS.fxWins}`;
      // Step 5zzzzzk: once you have tapped it, it is; and a trick learned beside a worn one says it isn't worn yet.
      const spare = trick && sure && cardDone(c) && this.input?.hero?.tricks?.on !== c.id;
      const goal = sure ? `${gain.replace(/^./, (ch) => ch.toUpperCase())}${spare ? '. Wear it on the Hero tab' : ''}` : `Would be ${gain}`;
      return `<button type="button" data-fx="${c.id}" data-sfx="select" aria-pressed="${on}"><b>${sure ? '<span aria-hidden="true">✓ </span>' : ''}${name}</b>`
        + `<span class="sw">${does}</span><span class="sp" role="img" aria-label="${goal}">${pips}</span>`
        + `<span class="sg" aria-hidden="true">${goal}</span></button>`;
    };
    const tricks = st.cards.filter((c) => 'trick' in c).length;
    const head = lone ? `The last ${tricks ? 'trick' : 'effect'} to work on` : 'Put this win on one';
    box.innerHTML = `<p id="wfSteer">${head}</p><div class="sr">${st.cards.map(card).join('')}</div>`;
  }

  /** Whether the button under the piece puts the new trick on (a better piece's Wear button comes first). */
  private get trickButton(): TrickId | undefined { return this.pick?.wear ? undefined : this.pick?.trick; }

  private wear(): void {
    if (this.trickButton) {
      this.input?.onTrick?.(this.trickButton);
      this.worn();
      return;
    }
    const eq = document.querySelector<HTMLButtonElement>('#rewards .eqUp');
    eq?.click();
    this.worn();
  }

  private worn(): void {
    const b = this.q<HTMLButtonElement>('.wf-wear');
    b.disabled = true;
    b.textContent = this.trickButton ? 'You use it now' : 'Wearing it now';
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
    // Batch 16 step 5zzzzl: a won Key's cards can fill a small phone (and, batch 20 step 2, a trade's effect with Large text): then small lines go, and the art shrinks further.
    const over = () => this.root.scrollHeight > this.root.clientHeight + 1;
    if (!over()) return;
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
    // Batch 18 step 8: until the chest is opened there is only a line of words under the picture, so both wait lower, in
    // the middle of the screen; they rise to their place as it opens (.waiting, winflow.css).
    const free = landscape ? 0 : this.root.clientHeight - ART_H * k - 90;
    this.root.style.setProperty('--drop', `${Math.max(0, Math.round(free * 0.42))}px`);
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
    this.q('.wf-up').toggleAttribute('data-tip', !!p.up?.includes(ALL_DAMAGE));
    if (p.up?.includes(ALL_DAMAGE)) this.q('.wf-up').setAttribute('data-tip', ALL_DAMAGE_TIP);
    this.q('.wf-up').classList.toggle('trade', !!p.trade);
    this.steerTapped = false;
    this.steerCards();
    this.q('.wf-hp').textContent = p.hp ?? '';
    this.q('.wf-also').textContent = p.also ?? '';
    const rest = moreLine(p);
    // A short phone drops the piece's flavour line to make room for these (winflow.css).
    this.root.classList.toggle('full', !!(p.hp || p.also || p.steer || p.chestHeld || (rest && (p.wear || p.swapId || p.trick))));
    const wear = this.q<HTMLButtonElement>('.wf-wear');
    const trick = this.trickButton;
    wear.hidden = !p.wear && !p.swapId && !trick;
    wear.classList.toggle('swap', !!p.swapId || !!trick);
    wear.disabled = false;
    wear.textContent = trick ? 'Use this trick' : p.swapId ? (p.trade ? 'Make the trade' : 'Wear it') : p.wear === 1 ? (p.wearSlot ? `Wear the ${SLOT_WORD[p.wearSlot]}` : 'Wear it') : p.wear === 2 ? 'Wear both' : `Wear all ${p.wear}`;
    // Several pieces: what they do together, as Equip best says it.
    if (p.wearDoes) wear.insertAdjacentHTML('beforeend', `<span class="does">${p.wearDoes}</span>`);
    // With a Wear button as well, a landscape phone (and a short one with Large text) leaves the run's numbers to More.
    this.root.classList.toggle('packed', !!(p.hp || p.also || p.steer || p.chestHeld || rest) && !wear.hidden);
    // A roll that names what it lowers and what it raises needs the numbers' or the flavour line's room on a short or landscape phone.
    this.root.classList.toggle('long-roll', !!p.longRoll);
    // Batch 16 step 5zzzzj: one piece's fall in health under another, with a third named too, is two lines more.
    this.root.classList.toggle('hp-other', !!(p.hp && p.also));
    // Batch 16 step 5zzp: a Key's effects are the news; the run's numbers wait under More on any short or landscape phone.
    this.root.classList.toggle('found-fx', !!p.steer);
    this.root.classList.toggle('new-treasure', !!p.newTreasure);
    this.q('.wf-moreitems').textContent = rest;
    const s = this.input.world.summary();
    const r = this.input.rewards;
    const dmg = s.damageDealt >= 100_000 ? s.damageDealt.toLocaleString(undefined, { notation: 'compact', maximumFractionDigits: 1 }) : s.damageDealt.toLocaleString();
    this.q('.wf-time b').textContent = clock(s.time);
    this.q('.wf-slain b').textContent = String(s.kills);
    this.q('.wf-damage b').textContent = dmg;
    const bits: string[] = [];
    if (r?.embersGained) bits.push(`+${r.embersGained} embers`);
    // Batch 20 step 3 (three veterans): "+437 XP" means nothing at the top level, unless this run reached it.
    if (r?.heroXp && (r.levelsGained || (this.input.hero?.level ?? 1) < heroMaxLevel())) bits.push(`+${r.heroXp.toLocaleString()} XP`);
    if (r?.levelsGained && this.input.hero) bits.push(`Hero level ${this.input.hero.level}!`);
    this.q('.wf-embers').textContent = bits.join('   ');
    this.waysOn();
    // The rising piece's icon, on its own little canvas (drawn squeezed while it turns).
    const ic = ICONS[p.icon] ?? ICONS.ring;
    const art = document.createElement('canvas');
    art.width = ic[0].length; art.height = ic.length;
    drawIcon(art.getContext('2d')!, p.icon in ICONS ? p.icon : 'ring', 0, 0);
    this.iconArt = art;
    // Paint the vault in the piece's light now, so the burst doesn't wait for it.
    for (const beat of [0, 1, 2]) vault(ART_W, ART_H, beat, p.rarity ? RARITY[p.rarity].color : C.gold2);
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
    this.root.classList.remove('waiting');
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
    // The stones the boss fell on.
    ground(c, ART_W, 104, C.ember);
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
    const cx = ART_W / 2, x = CHEST_X + 5, y = MOUTH;
    // The candles' light takes three sizes, at a slow, uneven beat.
    const flick = still ? 0 : now, beat = still ? 1 : [1, 2, 1, 0, 1, 2, 2, 0][Math.floor(now / 170) % 8];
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
      c.drawImage(vault(ART_W, ART_H, beat), 0, 0);
      candleFlames(c, flick);
      // Dust where it landed.
      if (!still && this.phase === 'chest' && t >= 380 && t < 760) {
        const d = t - 380;
        const R = rng(31);
        for (let i = 0; i < 14; i++) {
          const v = 0.03 + R() * 0.05, up = Math.round(R() * 4 + d / 120);
          if (R() < 1 - d / 380) { P(c, Math.round(x - 1 - d * v), VAULT_FLOOR - up, 1, 1, C.ash3); P(c, Math.round(x + 54 + d * v), VAULT_FLOOR - up, 1, 1, C.ash3); }
        }
      }
      chestShut(c, lift, sh, look);
      // Light motes leaking up out of the seam while it waits.
      if (!still && t >= DROP_MS) {
        const R = rng(40 + Math.floor(t / 140));
        for (let i = 0; i < 4; i++) P(c, x + 4 + Math.floor(R() * 46), CHEST_Y - lift - 1 - Math.floor(R() * 12), 1, 1, R() < 0.5 ? C.ember2 : C.gold3);
      }
      drawWord(c, CHEST_WORD[look], cx, 4);
      return;
    }
    const col = p.rarity ? RARITY[p.rarity].color : C.gold2;
    const big = !!p.rarity && BIG.includes(p.rarity);
    const top = p.rarity === 'legendary' || p.rarity === 'mythic';
    const u = still ? SETTLE_MS * 4 : now - this.openAt - this.tease;
    c.drawImage(vault(ART_W, ART_H, beat, col), 0, 0);
    candleFlames(c, flick);
    // The light in the piece's colour, standing up out of the chest, with rays turning in it.
    this.shaft.draw(c, { cx, foot: y + 2, top: 14, w: ART_W, wide: big ? 19 : 15, col, grow: still ? 1 : 0.2 + 0.8 * Math.min(1, u / 260), fan: big ? 0.55 : 0.36, t: still ? 0 : u });
    P(c, x - 1, VAULT_FLOOR - 1, 56, 3, C.ink); P(c, x + 2, VAULT_FLOOR + 2, 50, 1, C.ink);
    // A ring of light running out along the floor.
    if (!still && u < 480) {
      const r = 8 + u * 0.14;
      const R = rng(55);
      for (let a = 0; a < 360; a += 4) {
        if (R() > 1 - u / 520) continue;
        const rad = (a * Math.PI) / 180;
        P(c, Math.round(cx + r * Math.cos(rad)), Math.round(VAULT_FLOOR - 2 + r * 0.32 * Math.sin(rad)), 1, 1, u < 200 ? C.gold4 : col);
      }
    }
    c.drawImage(chestArt(look).open, CHEST_X, CHEST_Y);
    if (!still) lidFlying(c, u, look);
    // Coins and embers thrown out: each flies, lands, bounces once and lies there (embers burn out instead).
    if (!still) {
      const n = top ? 44 : big ? 32 : 20;
      const g = 0.0006;
      for (let i = 0; i < n; i++) {
        const R = rng(100 + i * 977);
        R(); R(); // near seeds start near each other: let the stream run first, or every coin flies the same way
        const vx = (R() - 0.5) * (top ? 0.2 : 0.15), vy = -(0.11 + R() * 0.15), x0 = cx + (R() - 0.5) * 22, y0 = y - 2, land = VAULT_FLOOR + 3 + (i * 5) % 8;
        const ember = i % 3 === 2;
        if (ember && u > 700 + R() * 300) continue;
        const hit = (-vy + Math.sqrt(vy * vy - 2 * g * (y0 - land))) / g;
        let px: number, py: number;
        if (u < hit) { px = x0 + vx * u; py = y0 + vy * u + (g * u * u) / 2; }
        else {
          const vy2 = -(vy + g * hit) * 0.35, t2 = Math.min(u - hit, (-2 * vy2) / g);
          px = x0 + vx * hit + vx * 0.5 * t2; py = Math.min(land, land + vy2 * t2 + (g * t2 * t2) / 2);
        }
        // Each stops at its own place short of the edge, or the far-flung ones pile into a column.
        const rim = 12 + (i * 7) % 17;
        px = Math.max(rim, Math.min(ART_W - 2 - rim, Math.round(px)));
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
    const ry = Math.round(y - 6 - 39 * back) + bob;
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
