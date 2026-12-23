/**
 * The town of Wick, the hub as one scene (docs/design/town.md, roadmap "Next batch" step 7).
 *
 * One 128x160 pixel canvas of Wick at night, drawn in code from the glaze ramps (tools/kit/glaze.py) and scaled by a
 * whole number only (art direction rule 1, one pixel grid). A building is dark until its system unlocks; then its
 * windows light and the hub puts a name plate over it. The checks are the ones today's tabs and chips use, so no
 * unlock trigger and no save field changes.
 *
 * Art: the four houses (Long Hall, Trade Hall, Journal, Forge) are Kenney's "Tiny Town" tiles (CC0, hand-made, no AI),
 * cut and re-joined and mapped into the glaze ramps by tools/kit/townkit.py (client/townkit.ts). Its front-on top-down
 * view and 16 px tiles match this scene's angle and grid; the pixel-1992 pack checked on 11 Dec did not (128 px
 * houses, AI-made concepts). The square, the Hearth, the Hearthkeeper, the Notice Board, the anvil and the Hoard's mouth
 * are still drawn here. Material rule (world.md): Wick is iron, cloth, brass, timber and stone; the only clay is the
 * Hoard's mouth, the one Court thing in town.
 *
 * Kept free of the DOM so tests can check the lit set; the hub owns the canvas, the plates and the timers.
 */
import { HeroProfile } from '../sim/hero';
import { savedRuns } from '../sim/hero';
import { boardOpen, NOTICE_BOARD_RUNS } from '../sim/noticeboard';
import { bossesFelled, JOURNAL_BOSSES, journalOpen } from '../sim/journal';
import { homeHub } from './opening';
import { TOWN_PAL, TOWN_SPRITES } from './townkit';

export const TOWN_W = 128;
export const TOWN_H = 160;

export type Building = 'forge' | 'trade' | 'long' | 'board' | 'journal';
export const BUILDINGS: readonly Building[] = ['forge', 'trade', 'long', 'board', 'journal'];
export const BUILDING_NAME: Record<Building, string> = {
  forge: 'Forge', trade: 'Trade Hall', long: 'Long Hall', board: 'Notice Board', journal: 'Journal',
};
/** Clarity pass (12 Dec, kid playtest): what each building is for, in two or three plain words under its name. */
export const BUILDING_DOES: Record<Building, string> = {
  forge: 'Upgrade gear', trade: 'Classes & talents', long: 'Play with friends', board: 'Daily runs', journal: 'Your records',
};

/** Hearth size by the hero's top tier (world.md: it burns brighter as embers come home): 1-3, 4-6, 7-9, 10 and up. */
export type Heat = 1 | 2 | 3 | 4;
export function hearthHeat(maxTier: number): Heat {
  return maxTier >= 10 ? 4 : maxTier >= 7 ? 3 : maxTier >= 4 ? 2 : 1;
}

export interface TownState {
  lit: Record<Building, boolean>;
  heat: Heat;
}

/**
 * Which buildings are lit. Same moments as today's tabs and chips (town.md "The buildings"): the Forge from the first
 * hub visit (the hub is never shown before the opening), the Trade Hall and Long Hall when the home hub ends (the
 * Hero and Group tabs), the Notice Board at 3 finished delves, the Journal at a second boss felled.
 */
export function townState(h: HeroProfile): TownState {
  const wide = !homeHub(h);
  return {
    lit: { forge: true, trade: wide, long: wide, board: boardOpen(h), journal: journalOpen(h) },
    heat: hearthHeat(h.maxTier ?? 1),
  };
}

/**
 * Batch 15 step 13d (panel: the new player tapped the place pill twice, the kid tapped the board and the houses, and
 * nothing happened). A dark building still looks like a house you can tap, so a tap on one gets the Hearthkeeper's
 * line on when it opens, as the hero chip does on the home hub (batch 14 fix 7g). Her voice: no "!", 15 words at most.
 */
export function darkLine(b: Building, h: HeroProfile): string {
  if (b === 'board') {
    const n = Math.max(1, NOTICE_BOARD_RUNS - savedRuns(h));
    return `The Notice Board opens after ${n} more ${n === 1 ? 'delve' : 'delves'}. It posts daily runs.`;
  }
  if (b === 'journal') {
    const n = Math.max(1, JOURNAL_BOSSES - bossesFelled(h).length);
    return `The Journal opens when you fell ${n === 1 ? 'one more boss' : `${n} more bosses`}.`;
  }
  if (b === 'trade') return 'The Trade Hall opens after your next delve, with the other classes.';
  if (b === 'long') return 'The Long Hall opens after your next delve. Friends delve with you there.';
  return 'The Forge is open. Tap its sign.';
}
/** The Hearthkeeper's answers on the home hub, where the place pill and the Hearth don't open the Delve sheet yet. */
export const HOME_TAP_LINES = {
  pill: 'More places and tiers open after your next delve. Tap Delve to go down.',
  hearth: 'The Hearth picks your delve once Wick wakes. For now, tap Delve.',
};

/** Each building's logical rect (the tap area) and where its name plate's top-centre sits. */
export interface Spot { x: number; y: number; w: number; h: number; px: number; py: number }
export const TOWN_SPOTS: Record<Building, Spot> = {
  long: { x: 40, y: 30, w: 48, h: 36, px: 64, py: 67 },
  trade: { x: 0, y: 50, w: 40, h: 32, px: 20, py: 79 },
  journal: { x: 88, y: 50, w: 40, h: 32, px: 108, py: 79 },
  forge: { x: 2, y: 90, w: 48, h: 32, px: 24, py: 123 },
  board: { x: 88, y: 98, w: 34, h: 24, px: 105, py: 120 },
};
/**
 * At x2 (320-375 px phones) a plate is 30 px tall but the Long Hall's plate sits only 24 px above the Trade Hall's and
 * the Journal's, so they overlapped (14 Dec phone panel, 320x568). Lift it this many logical px at x2 only.
 */
export const TIGHT_LIFT: Partial<Record<Building, number>> = { long: 5 };
/** Top of a building's plate in CSS px at scale s. */
export function plateTop(b: Building, s: number): number {
  return (TOWN_SPOTS[b].py - (s < 3 ? TIGHT_LIFT[b] ?? 0 : 0)) * s;
}
/** The Hearthkeeper's head, for the speech bubble's pointer, and the Hearth's centre. */
export const KEEPER_AT = { x: 80, y: 99 };
export const HEARTH_AT = { x: 64, y: 106 };
/**
 * The Hearth's own plate (Steve 14 Dec on his iPhone: "There's no way of knowing you can tap the middle of the town").
 * Tapping the Hearth opens the Delve sheet, but only the buildings had plates. Same plate look as a building, on the
 * Hearth's stone ring under the flames; the Notice Board's plate sits 2 px lower (py 120) so the two never touch at x2. Not on the home hub, where the Hearth
 * does nothing yet (the Delve button is the one way down).
 */
export const HEARTH_PLATE = { px: 62, py: 104, name: 'Hearth', does: 'Pick a delve' };

/**
 * Batch 16 step 5zd (small phone panel, 20 Dec, 320x568 with Large text): a two-row Hearthkeeper line or a "New" place
 * pill made the foot ~16 px taller, the box fell to 309 px (x2 needs 320) and the scene dropped to x1, where the six
 * name plates sat on each other. On a phone held upright the scene may lose up to this many logical px of night sky off
 * its top (the Long Hall's roof starts at y 30) to keep the bigger scale; the box clips the sky (clay.css #town).
 */
export const SKY_CROP = 26;
/** Batch 17 step 6: an upright phone may also lose this many logical px of width (half each side, bare cobbles and an
 * eave), so a 375 px phone gets the same x3 scene as a 390 one. */
export const SIDE_CROP = 4;
/** The whole-number scale that fits the scene in a box (town.md: 390x844 gives x3, 320x568 gives x2). `crop`: logical
 * px of sky the box may cut off the scene's top, `side` of its width (SKY_CROP and SIDE_CROP on an upright phone, 0
 * elsewhere). */
export function townScale(boxW: number, boxH: number, crop = 0, side = 0): number {
  return Math.max(1, Math.floor(Math.min(boxW / (TOWN_W - side), boxH / (TOWN_H - crop))));
}

// Glaze ramps (tools/kit/glaze.py RAMPS), only the steps the town uses.
const C = {
  k0: '#0c090b', i0: '#140f12', i1: '#241b1f',
  a0: '#2c2427', a1: '#4a4044', a2: '#6f6467', a3: '#9b8f8c', a4: '#c9bcb2', a5: '#efe5d6',
  s0: '#2f2522', s1: '#4d3d35', s2: '#74604f', s3: '#9c826a',
  c0: '#2e1611', c1: '#4f2417', c2: '#7c3b22', c3: '#a95a36', c4: '#cf8253', c5: '#ebb283',
  e0: '#5c1010', e1: '#a3221b', e2: '#e0502a', e3: '#ff9440', e4: '#ffd870',
  g0: '#3d2a10', g1: '#6e4c1a', g2: '#a8792c', g3: '#ddb255', g4: '#f6e19a',
  n0: '#1a1c20', n1: '#2e3238', n2: '#464c55', n3: '#646c76', n4: '#8a929c',
  // The five trades' cloth: the hero ramps (cool or bright, the hero side of the palette).
  cob: '#3a5c9e', cel: '#4a8a70', plum: '#76407a', gold: '#a8792c', olive: '#5e6d3a', plum1: '#482552',
};

/** The two calls the drawing needs, so a test can pass a stub. */
export type Paint = Pick<CanvasRenderingContext2D, 'fillRect'> & { fillStyle: string | CanvasGradient | CanvasPattern };

class Pen {
  constructor(private c: Paint) {}
  r(x: number, y: number, w: number, h: number, col: string): void {
    if (w <= 0 || h <= 0) return;
    this.c.fillStyle = col;
    this.c.fillRect(x, y, w, h);
  }
  p(x: number, y: number, col: string): void { this.r(x, y, 1, 1, col); }
  /** Ordered 2x2 dither: every m-th pixel on the diagonal lattice. */
  d(x: number, y: number, w: number, h: number, col: string, m = 2): void {
    this.c.fillStyle = col;
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if ((i + j) % m === 0) this.c.fillRect(i, j, 1, 1);
  }
  /** A sprite from client/townkit.ts, lit or dark, one fillRect per run of one colour, clipped to the scene. */
  blit(name: keyof typeof TOWN_SPRITES, x: number, y: number, on: boolean): void {
    const sp = TOWN_SPRITES[name], px = on ? sp.lit : sp.dark;
    for (let j = 0; j < sp.h; j++) {
      const yy = y + j;
      if (yy < 0 || yy >= TOWN_H) continue;
      let i = 0;
      while (i < sp.w) {
        const ch = px[j * sp.w + i];
        let k = i + 1;
        while (k < sp.w && px[j * sp.w + k] === ch) k++;
        if (ch !== '.') {
          const x0 = Math.max(0, x + i), x1 = Math.min(TOWN_W, x + k);
          if (x1 > x0) this.r(x0, yy, x1 - x0, 1, TOWN_PAL[ch.charCodeAt(0) - 65]);
        }
        i = k;
      }
    }
  }
  /** A dithered ellipse (warm pools of light on the ground). */
  pool(cx: number, cy: number, rx: number, ry: number, col: string, m = 2): void {
    this.c.fillStyle = col;
    for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) {
      if ((i * i) / (rx * rx) + (j * j) / (ry * ry) <= 1 && (cx + i + cy + j) % m === 0) this.c.fillRect(cx + i, cy + j, 1, 1);
    }
  }
}

/** Night sky (ink with the 2 px checker the screens use) from row `y0` down, and the far hills, between two columns. */
function skyAndHills(p: Pen, x0: number, x1: number, y0: number): void {
  p.r(x0, y0, x1 - x0, TOWN_H - y0, C.i0);
  p.d(x0, y0, x1 - x0, 60 - y0, C.k0, 2);
  for (let i = x0; i < x1; i++) {
    const hh = Math.round(38 + 5 * Math.sin(i / 9) + 3 * Math.sin(i / 4 + 1));
    p.r(i, hh, 1, 70 - hh, C.i1);
  }
}

/** The square's cobbles, between two columns. */
function cobbles(p: Pen, x0: number, x1: number): void {
  p.r(x0, 62, x1 - x0, TOWN_H - 62, C.a0);
  p.d(x0, 62, x1 - x0, TOWN_H - 62, C.i1, 3);
  for (let j = 66; j < TOWN_H; j += 4) {
    const at = (j >> 2) % 2 ? 1 : 3;
    for (let i = at + Math.ceil((x0 - at) / 5) * 5; i < x1; i += 5) p.p(i, j, C.a1);
  }
}

/**
 * Batch 17 step 6: the night and the square go on past the scene's edges, so the town fills the screen instead of
 * standing on it as a dark box. Drawn behind the scene on its own canvas, `padX` logical px wider on each side and
 * `padTop` taller; (0, 0) stays the scene's corner. Nothing here can be tapped.
 */
export function drawTownWings(ctx: Paint, padX: number, padTop: number): void {
  const p = new Pen(ctx);
  const x0 = -padX, x1 = TOWN_W + padX;
  skyAndHills(p, x0, x1, -padTop);
  // Stars on a loose lattice, each nudged off it so they don't read as a pattern.
  for (let cy = -padTop + 5; cy < 34; cy += 13) for (let cx = x0 + 4; cx < x1; cx += 19) {
    const n = Math.abs(Math.round(Math.sin(cx * 12.9 + cy * 78.2) * 1000));
    if (n % 5 < 2) continue;
    p.p(cx + (n % 14), cy + (n % 9), n % 7 === 0 ? C.a4 : C.a2);
  }
  cobbles(p, x0, x1);
}

/** The static part of the scene (everything but the fire, embers and smoke). */
export function drawTownBase(ctx: Paint, st: TownState): void {
  const p = new Pen(ctx);
  const L = st.lit;
  // Night sky, a few stars, a thin moon.
  skyAndHills(p, 0, TOWN_W, 0);
  for (const [x, y] of [[8, 6], [23, 14], [40, 4], [61, 10], [77, 3], [96, 12], [113, 6], [120, 20], [5, 26], [52, 22], [88, 24], [30, 30], [104, 32]]) p.p(x, y, C.a2);
  p.p(70, 16, C.a4); p.p(17, 20, C.a3);
  // A thin crescent moon.
  p.r(107, 7, 2, 1, C.a4); p.r(106, 8, 1, 4, C.a4); p.r(107, 8, 1, 4, C.a3); p.r(107, 12, 2, 1, C.a4);
  // The town wall's broken line on the hills.
  for (const [x, w, hh] of [[12, 3, 9], [46, 2, 6], [98, 3, 11], [118, 2, 7]] as const) {
    p.r(x, 44 - hh, w, hh, C.i0); p.p(x, 44 - hh - 1, C.a0);
  }
  // The square: cobbles on a slope down to the Hoard.
  cobbles(p, 0, TOWN_W);
  // The path down: wider and lighter as it nears the mouth.
  for (let j = 114; j < TOWN_H; j++) {
    const w = 9 + Math.floor((j - 114) / 3);
    p.r(64 - w, j, w * 2, 1, C.a1);
    if (j % 3 === 0) for (let i = 64 - w + 2; i < 64 + w - 1; i += 4) p.p(i + (j % 2), j, C.a0);
  }
  p.d(46, 116, 36, 24, C.a0, 3);

  // Warm pools: the Hearth's grows with the heat; each lit door has a small one.
  const hr = [0, 14, 18, 22, 26][st.heat], hy = [0, 6, 8, 10, 12][st.heat];
  p.pool(HEARTH_AT.x, HEARTH_AT.y, hr, hy, C.c1, 2);
  p.pool(HEARTH_AT.x, HEARTH_AT.y, Math.floor(hr * 0.6), Math.floor(hy * 0.6), C.c2, 2);
  if (L.forge) p.pool(24, 123, 12, 4, C.c1, 2);
  if (L.trade) p.pool(21, 83, 9, 3, C.c1, 2);
  if (L.long) p.pool(64, 67, 10, 3, C.c1, 2);
  if (L.journal) p.pool(109, 83, 9, 3, C.c1, 2);
  if (L.board) p.pool(105, 125, 10, 3, C.c1, 2);

  // The houses: Kenney's Tiny Town tiles in the glaze ramps (client/townkit.ts), lit or dark.
  const at = (b: 'long' | 'trade' | 'journal' | 'forge') => TOWN_SPOTS[b];
  p.blit('long', at('long').x, at('long').y, L.long);
  p.blit('trade', at('trade').x, at('trade').y, L.trade);
  p.blit('journal', at('journal').x, at('journal').y, L.journal);
  p.blit('forge', at('forge').x, at('forge').y, L.forge);
  // The Trade Hall's five pennants under the eave, one cloth per trade; the Long Hall's cobalt muster banner.
  [C.cob, C.cel, C.plum, C.gold, C.olive].forEach((col, k) => {
    const x = 3 + k * 7 + (k > 1 ? 6 : 0);
    if (k === 2) return;
    p.r(x, 66, 3, 3, C.i0);
    p.r(x, 66, 3, 2, L.trade ? col : C.n1);
    p.p(x + 1, 68, L.trade ? col : C.n1);
  });
  p.r(46, 50, 5, 6, C.i0); p.r(47, 50, 3, 5, L.long ? C.cob : C.n1); if (L.long) p.p(48, 51, C.a4);
  // Anvil in front of the Forge: iron horn and face on a timber block.
  p.r(50, 124, 12, 3, C.i0); p.r(51, 124, 10, 1, C.n4); p.r(51, 125, 9, 1, C.n3);
  p.r(48, 125, 3, 1, C.i0); p.p(49, 125, C.n3);
  p.r(53, 127, 6, 2, C.i0); p.r(54, 127, 4, 2, C.n2);
  p.r(52, 129, 8, 4, C.i0); p.r(53, 129, 6, 3, C.s1); p.r(53, 129, 6, 1, C.s2);
  if (L.forge) p.p(51, 124, C.g4);

  // The Notice Board (lower right): two posts, an iron cap, papers pinned with brass.
  p.r(93, 104, 2, 21, C.i0); p.r(115, 104, 2, 21, C.i0);
  p.p(93, 104, C.s1); p.p(115, 104, C.s1);
  p.r(91, 102, 28, 15, C.i0);
  p.r(92, 103, 26, 13, L.board ? C.s2 : C.s1);
  for (let i = 93; i < 118; i += 3) p.r(i, 103, 1, 13, L.board ? C.s1 : C.s0);
  if (L.board) {
    for (const [x, y, w, hh] of [[94, 105, 5, 6], [101, 104, 6, 5], [109, 106, 6, 7], [101, 110, 5, 4]]) {
      p.r(x, y, w, hh, C.a5); p.r(x + 1, y + 2, w - 2, 1, C.a3); p.r(x + 1, y + 4 < y + hh ? y + 4 : y + 2, w - 3, 1, C.a3);
      p.p(x + (w >> 1), y, C.g3);
    }
  } else {
    p.r(96, 106, 4, 4, C.a1); p.r(108, 108, 5, 4, C.a1);
  }
  p.r(89, 99, 32, 3, C.i0); p.r(90, 99, 30, 1, C.n3); p.r(90, 100, 30, 1, C.n2);

  // The Hearth's stone ring and iron grate (the fire is drawn live on top).
  p.r(53, 104, 22, 9, C.i0); p.r(54, 104, 20, 8, C.a2); p.d(54, 105, 20, 7, C.a1, 2); p.r(54, 104, 20, 1, C.a3);
  for (let i = 55; i < 73; i += 4) p.p(i, 108, C.a0);

  // The Hearthkeeper beside it: grey hood, plum shawl, a poker.
  p.r(77, 99, 6, 13, C.i0);
  p.r(78, 100, 4, 3, C.a4); p.p(79, 101, C.i0); p.p(81, 101, C.a3);
  p.r(78, 103, 4, 4, C.plum); p.p(78, 103, C.plum1); p.r(78, 107, 4, 4, C.s2); p.p(81, 108, C.s1);
  p.r(76, 104, 1, 8, C.i0); p.p(76, 104, C.n3);

  // The Hoard's mouth: Court clay arch with ember cracks, the one clay thing in Wick.
  p.r(45, 139, 38, 21, C.i0);
  for (let j = 0; j < 20; j++) {
    const w = 18 - Math.round(Math.max(0, 6 - j) * 1.6);
    p.r(64 - w, 140 + j, w * 2, 1, j < 2 ? C.c4 : j < 8 ? C.c3 : C.c2);
  }
  for (let j = 4; j < 20; j++) {
    const w = 11 - Math.round(Math.max(0, 9 - j) * 1.1);
    p.r(64 - w, 140 + j, w * 2, 1, C.k0);
  }
  p.d(54, 152, 20, 8, C.e0, 3);
  for (const [x, y] of [[50, 146], [51, 147], [52, 149], [76, 145], [77, 147], [75, 150], [49, 153], [79, 154]]) p.p(x, y, C.e3);
  p.p(51, 148, C.e1); p.p(76, 146, C.e1);
  p.d(47, 141, 34, 2, C.c5, 4);
}

/** Frames of the idle motion: the Hearth flickers on 3 frames at 6 fps (town.md "States and motion"). */
export const TOWN_FPS = 6;
export const TOWN_FRAMES = 6;

/** The live part: the fire (size by heat, 3 flicker frames), rising embers, a pixel of Forge smoke. */
export function drawTownLive(ctx: Paint, st: TownState, frame: number): void {
  const p = new Pen(ctx);
  const f = ((frame % TOWN_FRAMES) + TOWN_FRAMES) % TOWN_FRAMES;
  const cx = HEARTH_AT.x, base = 104;
  // Clear the fire's box back to the sky/square underneath is done by the caller redrawing the base; here we only add.
  const fh = [0, 6, 9, 12, 15][st.heat] + [0, 1, -1][f % 3];
  for (let j = 0; j < fh; j++) {
    const w = Math.max(1, Math.round(((fh - j) / fh) * (st.heat + 4)));
    const sway = j > fh * 0.5 ? [0, 1, -1][(f + j) % 3] : 0;
    const col = j < fh * 0.3 ? C.e1 : j < fh * 0.55 ? C.e2 : j < fh * 0.8 ? C.e3 : C.e4;
    p.r(cx - w + sway, base - j, w * 2, 1, col);
    if (j % 3 === 1) p.p(cx - w + sway, base - j, C.e1);
  }
  // Iron grate bars in front of the fire.
  p.r(55, 103, 18, 1, C.i0);
  for (let i = 56; i < 73; i += 3) p.r(i, 101, 1, 3, C.i0);
  // Embers rising: two or three pixels, more at higher heat.
  const n = st.heat >= 3 ? 3 : 2;
  for (let k = 0; k < n; k++) {
    const t = (f + k * 2) % TOWN_FRAMES;
    p.p(cx - 4 + k * 4 + (t % 2), base - fh - 2 - t * 3, t < 4 ? C.e4 : C.e3);
  }
  // A pixel of smoke from the Forge chimney, only while it is lit.
  if (st.lit.forge) {
    const t = f % 3;
    p.p(12 + (t === 2 ? 1 : 0), 87 - t * 2, t === 0 ? C.a2 : C.a1);
  }
}

/**
 * First light (town.md): a building's windows light one by one over ~0.6 s the first visit after its trigger. The
 * hub redraws the base with that building dark until `t` reaches 1; this returns the state for a moment `t` in 0..1
 * (dark before the halfway point, lit after, so the swap reads as the lights coming on).
 */
export function lightingState(st: TownState, b: Building, t: number): TownState {
  if (t >= 0.5) return st;
  return { ...st, lit: { ...st.lit, [b]: false } };
}

/** localStorage key per building for the first-light beat (one each, like BOARD_READ_KEY / JOURNAL_READ_KEY). */
export const litKey = (b: Building): string => `wick.lit.${b}`;

