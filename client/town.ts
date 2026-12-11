/**
 * The town of Wick, the hub as one scene (docs/design/town.md, roadmap "Next batch" step 7).
 *
 * One 128x160 pixel canvas of Wick at night, drawn in code from the glaze ramps (tools/kit/glaze.py) and scaled by a
 * whole number only (art direction rule 1, one pixel grid). A building is dark until its system unlocks; then its
 * windows light and the hub puts a name plate over it. The checks are the ones today's tabs and chips use, so no
 * unlock trigger and no save field changes.
 *
 * Art: code-drawn (town.md "Art" 2). The candidate free pack (pixel-1992 "Medieval Castle Houses 30x") was checked on
 * 11 Dec: front-on single houses at 128x128 each (a whole building would be the whole scene), painterly with grass
 * tufts, and its page says its concepts were AI-generated, which the art direction keeps out. Houses are boxes, roofs
 * and windows, which code draws well. Material rule (world.md): Wick is iron, cloth, brass, timber and stone; the only
 * clay is the Hoard's mouth, the one Court thing in town.
 *
 * Kept free of the DOM so tests can check the lit set; the hub owns the canvas, the plates and the timers.
 */
import { HeroProfile } from '../sim/hero';
import { boardOpen } from '../sim/noticeboard';
import { journalOpen } from '../sim/journal';
import { homeHub } from './opening';

export const TOWN_W = 128;
export const TOWN_H = 160;

export type Building = 'forge' | 'trade' | 'long' | 'board' | 'journal';
export const BUILDINGS: readonly Building[] = ['forge', 'trade', 'long', 'board', 'journal'];
export const BUILDING_NAME: Record<Building, string> = {
  forge: 'Forge', trade: 'Trade Hall', long: 'Long Hall', board: 'Notice Board', journal: 'Journal',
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

/** Each building's logical rect (the tap area) and where its name plate's top-centre sits. */
export interface Spot { x: number; y: number; w: number; h: number; px: number; py: number }
export const TOWN_SPOTS: Record<Building, Spot> = {
  long: { x: 38, y: 38, w: 52, h: 26, px: 64, py: 58 },
  trade: { x: 3, y: 52, w: 37, h: 28, px: 22, py: 75 },
  journal: { x: 88, y: 52, w: 37, h: 28, px: 106, py: 75 },
  forge: { x: 3, y: 88, w: 44, h: 32, px: 22, py: 113 },
  board: { x: 88, y: 98, w: 34, h: 24, px: 105, py: 118 },
};
/** The Hearthkeeper's head, for the speech bubble's pointer, and the Hearth's centre. */
export const KEEPER_AT = { x: 80, y: 99 };
export const HEARTH_AT = { x: 64, y: 106 };

/** The whole-number scale that fits the scene in a box (town.md: 390x844 gives x3, 320x568 gives x2). */
export function townScale(boxW: number, boxH: number): number {
  return Math.max(1, Math.floor(Math.min(boxW / TOWN_W, boxH / TOWN_H)));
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
  /** A dithered ellipse (warm pools of light on the ground). */
  pool(cx: number, cy: number, rx: number, ry: number, col: string, m = 2): void {
    this.c.fillStyle = col;
    for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) {
      if ((i * i) / (rx * rx) + (j * j) / (ry * ry) <= 1 && (cx + i + cy + j) % m === 0) this.c.fillRect(cx + i, cy + j, 1, 1);
    }
  }
}

/** A window: ink frame, a cross mullion; lit = gold glass with a top-left glint, dark = ink glass with an ash sill. */
function win(p: Pen, x: number, y: number, on: boolean, w = 4, h = 4): void {
  p.r(x - 1, y - 1, w + 2, h + 2, C.i0);
  if (on) {
    p.r(x, y, w, h, C.g3);
    p.r(x, y + h - 1, w, 1, C.g2);
    p.p(x, y, C.g4); p.p(x + 1, y, C.g4); p.p(x, y + 1, C.g4);
  } else {
    p.r(x, y, w, h, C.i1);
    p.p(x + w - 1, y, C.a0);
  }
  if (w >= 4) p.r(x + (w >> 1), y, 1, h, C.i0);
  if (h >= 4) p.r(x, y + (h >> 1), w, 1, C.i0);
  p.r(x - 1, y + h + 1, w + 2, 1, on ? C.a3 : C.a1);
}

/** A timber door in a stone frame, with a brass ring; lit = a warm line of light under it. */
function door(p: Pen, x: number, y: number, on: boolean, w = 5, h = 7): void {
  p.r(x - 1, y - 1, w + 2, h + 1, C.i0);
  p.r(x, y, w, h, on ? C.s2 : C.s1);
  for (let i = x + 1; i < x + w; i += 2) p.r(i, y, 1, h, on ? C.s1 : C.s0);
  p.p(x + w - 2, y + (h >> 1), on ? C.g3 : C.g1);
  if (on) { p.r(x, y + h - 1, w, 1, C.g3); p.p(x + 1, y + h - 1, C.g4); }
}

/** A brass lamp on an iron bracket, lit only at a lit door (warm light only at fires and lit doors). */
function lamp(p: Pen, x: number, y: number, on: boolean): void {
  p.r(x, y, 3, 1, C.n2);
  p.r(x + 2, y + 1, 1, 1, C.n1);
  p.r(x + 1, y + 1, 3, 3, C.i0);
  p.p(x + 2, y + 2, on ? C.g4 : C.n1);
  if (on) { p.p(x + 2, y + 1, C.g2); p.p(x + 2, y + 3, C.g2); }
}

/** An iron roof: corrugated ribs, ridge highlight, eaves overhang with an ink line under. */
function roof(p: Pen, x: number, y: number, w: number, rh: number, on: boolean): void {
  for (let j = 0; j < rh; j++) {
    const inset = Math.round(((rh - j) * (w / 2) * 0.86) / rh);
    const x0 = x + inset - 1, ww = w - 2 * inset + 2;
    p.r(x0, y + j, ww, 1, C.i0);
    for (let i = x0 + 1; i < x0 + ww - 1; i++) p.p(i, y + j, (i % 3 === 0) ? C.n1 : j === 0 ? C.n4 : (i % 3 === 1 ? C.n3 : C.n2));
  }
  p.r(x - 2, y + rh, w + 4, 2, C.i0);
  p.r(x - 1, y + rh, w + 2, 1, on ? C.n3 : C.n2);
  // A few rust-dark seams so the iron reads old, not new.
  p.p(x + (w >> 2), y + rh - 2, C.n1); p.p(x + w - (w >> 2), y + rh - 3, C.n1);
}

/** Walls: a stone footing (three courses) under timber-framed plaster. Lit walls catch a little of their own light. */
function walls(p: Pen, x: number, y: number, w: number, h: number, on: boolean): void {
  p.r(x - 1, y, w + 2, h + 1, C.i0);
  const top = h - 5;
  p.r(x, y, w, top, on ? C.s2 : C.s1);
  p.d(x, y, w, top, on ? C.s1 : C.s0, 3);
  // Timber: a sill beam, corner posts and a post every ~10 px.
  p.r(x, y, w, 1, C.s0);
  p.r(x, y + top - 1, w, 1, C.s0);
  for (let i = x; i < x + w; i += 10) p.r(i, y, 1, top, C.s0);
  p.r(x + w - 1, y, 1, top, C.s0);
  // Stone footing.
  p.r(x, y + top, w, 5, on ? C.a2 : C.a1);
  for (let j = 0; j < 5; j += 2) for (let i = x + ((j >> 1) % 2 ? 2 : 0); i < x + w; i += 4) p.p(i, y + top + j, C.a0);
  p.r(x, y + top, w, 1, on ? C.a3 : C.a2);
}

/** The static part of the scene (everything but the fire, embers and smoke). */
export function drawTownBase(ctx: Paint, st: TownState): void {
  const p = new Pen(ctx);
  const L = st.lit;
  // Night sky: ink with the 2 px checker the screens use, a few stars, a thin moon.
  p.r(0, 0, TOWN_W, TOWN_H, C.i0);
  p.d(0, 0, TOWN_W, 60, C.k0, 2);
  for (const [x, y] of [[8, 6], [23, 14], [40, 4], [61, 10], [77, 3], [96, 12], [113, 6], [120, 20], [5, 26], [52, 22], [88, 24], [30, 30], [104, 32]]) p.p(x, y, C.a2);
  p.p(70, 16, C.a4); p.p(17, 20, C.a3);
  // A thin crescent moon.
  p.r(107, 7, 2, 1, C.a4); p.r(106, 8, 1, 4, C.a4); p.r(107, 8, 1, 4, C.a3); p.r(107, 12, 2, 1, C.a4);
  // Far hills and the slag heaps of the old works, then the town wall's broken line.
  for (let i = 0; i < TOWN_W; i++) {
    const hh = Math.round(38 + 5 * Math.sin(i / 9) + 3 * Math.sin(i / 4 + 1));
    p.r(i, hh, 1, 70 - hh, C.i1);
  }
  for (const [x, w, hh] of [[12, 3, 9], [46, 2, 6], [98, 3, 11], [118, 2, 7]] as const) {
    p.r(x, 44 - hh, w, hh, C.i0); p.p(x, 44 - hh - 1, C.a0);
  }
  // The square: cobbles on a slope down to the Hoard.
  p.r(0, 62, TOWN_W, TOWN_H - 62, C.a0);
  p.d(0, 62, TOWN_W, TOWN_H - 62, C.i1, 3);
  for (let j = 66; j < TOWN_H; j += 4) for (let i = (j >> 2) % 2 ? 1 : 3; i < TOWN_W; i += 5) p.p(i, j, C.a1);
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
  if (L.forge) p.pool(20, 120, 12, 4, C.c1, 2);
  if (L.trade) p.pool(22, 81, 9, 3, C.c1, 2);
  if (L.long) p.pool(64, 65, 10, 3, C.c1, 2);
  if (L.journal) p.pool(106, 81, 9, 3, C.c1, 2);
  if (L.board) p.pool(105, 125, 10, 3, C.c1, 2);

  // The Long Hall (top middle): the long roof, four windows, the cobalt muster banner over the door.
  roof(p, 40, 40, 48, 9, L.long);
  walls(p, 40, 51, 48, 13, L.long);
  for (const x of [44, 53, 71, 80]) win(p, x, 54, L.long);
  door(p, 62, 57, L.long, 5, 7);
  p.r(61, 50, 7, 6, C.i0);
  p.r(62, 51, 5, 4, L.long ? C.cob : C.n1);
  p.p(62, 55, L.long ? C.cob : C.n1); p.p(66, 55, L.long ? C.cob : C.n1);
  if (L.long) p.p(64, 52, C.a4);
  lamp(p, 57, 55, L.long);

  // The Trade Hall (upper left): five pennants under the eave, one cloth per trade.
  roof(p, 5, 54, 33, 9, L.trade);
  walls(p, 5, 65, 33, 15, L.trade);
  win(p, 9, 68, L.trade); win(p, 29, 68, L.trade);
  door(p, 19, 73, L.trade);
  [C.cob, C.cel, C.plum, C.gold, C.olive].forEach((col, k) => {
    const x = 9 + k * 5;
    p.r(x, 65, 3, 3, C.i0);
    p.r(x, 65, 3, 2, L.trade ? col : C.n1);
    p.p(x + 1, 67, L.trade ? col : C.n1);
  });
  lamp(p, 25, 71, L.trade);

  // The Journal, the Hearthkeeper's house (upper right): a round window and a book sign on a bracket.
  roof(p, 90, 54, 33, 9, L.journal);
  walls(p, 90, 65, 33, 15, L.journal);
  p.r(94, 67, 6, 6, C.i0); p.r(95, 68, 4, 4, L.journal ? C.g3 : C.i1); p.p(94, 67, C.a1); p.p(99, 67, C.a1); p.p(94, 72, C.a1); p.p(99, 72, C.a1);
  if (L.journal) { p.p(95, 68, C.g4); p.r(97, 68, 1, 4, C.i0); }
  win(p, 113, 68, L.journal);
  door(p, 104, 73, L.journal);
  p.r(101, 66, 9, 1, C.n2); p.p(109, 67, C.n1);
  p.r(102, 67, 7, 5, C.i0); p.r(103, 68, 5, 3, L.journal ? C.a5 : C.a1);
  p.r(105, 68, 1, 3, L.journal ? C.plum : C.a0);
  if (L.journal) p.p(103, 68, C.a4);

  // The Forge (lower left): a stone chimney, the forge mouth, an anvil on a block.
  p.r(31, 82, 7, 14, C.i0); p.r(32, 83, 5, 13, C.a2); p.d(32, 84, 5, 12, C.a1, 3); p.r(31, 82, 7, 1, C.a3);
  roof(p, 5, 92, 36, 8, L.forge);
  walls(p, 5, 102, 36, 17, L.forge);
  win(p, 9, 106, L.forge);
  door(p, 17, 111, L.forge, 5, 8);
  // The mouth: glows when lit (fire is the one warm thing).
  p.r(28, 107, 10, 7, C.i0);
  if (L.forge) { p.r(29, 108, 8, 6, C.e1); p.r(30, 109, 6, 5, C.e2); p.r(31, 110, 4, 3, C.e3); p.r(32, 111, 2, 1, C.e4); }
  else p.r(29, 108, 8, 6, C.i1);
  lamp(p, 13, 108, L.forge);
  // Anvil: iron horn and face on a timber block.
  p.r(41, 115, 12, 3, C.i0); p.r(42, 115, 10, 1, C.n4); p.r(42, 116, 9, 1, C.n3);
  p.r(39, 116, 3, 1, C.i0); p.p(40, 116, C.n3);
  p.r(44, 118, 6, 2, C.i0); p.r(45, 118, 4, 2, C.n2);
  p.r(43, 120, 8, 4, C.i0); p.r(44, 120, 6, 3, C.s1); p.r(44, 120, 6, 1, C.s2);
  if (L.forge) p.p(42, 115, C.g4);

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
    p.p(34 + (t === 2 ? 1 : 0), 80 - t * 2, t === 0 ? C.a2 : C.a1);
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

