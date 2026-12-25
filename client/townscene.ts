/**
 * Wick, painted: one frame of the town as pixels (client/town.ts keeps what is lit, where to tap and what is said).
 *
 * The houses, props and people are ArMM1998's hand-drawn CC0 set (client/townsprites.ts). They are drawn in daylight
 * colours into a buffer of palette numbers, then lit: every pixel has a light level, from night (0) to firelight (LEVELS-1),
 * out of the Hearth, lit windows, lanterns and the forge, and each colour has its own ramp from moonlit blue to warm.
 * So the fire's breathing moves over the walls and faces near it, and the town brightens as its buildings wake.
 *
 * A frame is a pure function of the state and the frame number (nothing is random at run time), so a still, a test and
 * the live town agree. No DOM here: the hub puts the pixels on its canvas.
 */
import type { TownState } from './town';
import { TOWN_ART, TOWN_COLORS, type TownSpriteId } from './townsprites';

export const SCENE_W = 192;
export const SCENE_H = 240;
/** Frames a second, and the length of the whole loop: everything below repeats inside it. */
export const SCENE_FPS = 8;

// ---- Colour: a ramp per palette entry. ----
const LEVELS = 8;
type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const colours: string[] = [...TOWN_COLORS];
const own = (h: string): number => { colours.push(h); return colours.length - 1; };
/** Colours that are light or sky: drawn as they are, at every level. */
const flat = new Set<number>();
const glow = (h: string): number => { const k = own(h); flat.add(k); return k; };

const G = {
  pane: glow('#ffe08a'), pane2: glow('#f2a744'), door: glow('#c8692c'), door2: glow('#8c3d1d'),
  dark: own('#4a4656'), dark2: own('#38343f'), hole: own('#1c1820'),
  maw: glow('#120808'), maw2: glow('#3a0d0a'), maw3: glow('#7a1c10'), coal: glow('#e0502a'), hot: glow('#ff9440'), white: glow('#fff1b8'),
  ember: glow('#ffb04a'), ember2: glow('#d4521f'),
  star: glow('#6d7396'), star2: glow('#c9cbe0'), moon: glow('#e9e4d0'), moon2: glow('#c3bfb4'), moon3: glow('#9d9aa0'),
  sky: ['#0d0e1c', '#11121f', '#151527', '#1b1a2f', '#231f38', '#2e2540', '#3d2c44', '#523445'].map(glow),
  cloud: glow('#22233a'), cloud2: glow('#2f2e48'), cloud3: glow('#3c3752'),
  far: glow('#1a1829'), far2: glow('#14131f'), farlit: glow('#d08a3c'),
  smoke: glow('#6f6a85'), smoke2: glow('#575470'), smoke3: glow('#43415c'),
  grass: own('#4f8a4a'), grass2: own('#3f7443'), grass3: own('#6fa456'), grass4: own('#2f5c3c'),
  pave: [own('#8b7f78'), own('#75696a'), own('#5b5158'), own('#a3978b')], earth: own('#6b5548'), earth2: own('#574339'),
  iron: own('#5b626e'), iron2: own('#3b404a'), iron3: own('#98a2ad'), wood: own('#7a5638'), wood2: own('#573a28'), wood3: own('#a07a4e'),
  paper: own('#efe5d6'), paper2: own('#b8ab9c'), brass: own('#ddb255'), ink: own('#171519'),
  flag: own('#9a93d8'), flag2: own('#5f5a9c'), steel: own('#c3ccd4'), cat: glow('#4a4460'), eye: glow('#f6e19a'), eyeRed: glow('#ff6a3a'),
  // Cloth, hair and skin for the people.
  grey: own('#c9c3bd'), grey2: own('#8f8a8c'), plum: own('#8a4a88'), plum2: own('#5c2f5e'), cob: own('#4a74c0'), cob2: own('#2f4f8e'),
  cel: own('#4f9a7c'), cel2: own('#2f6a55'), gold: own('#d0982f'), gold2: own('#94671c'), olive: own('#7f9148'), olive2: own('#56632d'),
  red: own('#c04a35'), red2: own('#80291f'), sand: own('#c9a26a'), sand2: own('#8f6c41'), fair: own('#d9a441'), fair2: own('#a06f24'),
  black: own('#3a3036'), black2: own('#241e24'), leather: own('#8a5a36'), leather2: own('#5c3a24'),
  skin: own('#c68e64'), skin2: own('#96643f'), deep: own('#8a5a3c'), deep2: own('#613c28'),
};
const AIR = new Set([...G.sky, G.star, G.star2, G.moon, G.moon2, G.moon3, G.cloud, G.cloud2, G.cloud3]);
const LUT: Uint32Array[] = Array.from({ length: LEVELS }, (_, l) => {
  // Moonlight takes most of the red out; firelight takes the blue. The steps are even to the eye, not in numbers.
  const t = l / (LEVELS - 1), night: RGB = [0.27, 0.33, 0.53], fire: RGB = [1.08, 0.84, 0.6];
  const ramp = new Uint32Array(colours.length);
  colours.forEach((h, k) => {
    const c = hex(h);
    const [r, g, b] = flat.has(k) ? c : c.map((v, i) => Math.min(255, Math.round(v * (night[i] + (fire[i] - night[i]) * t) + (1 - t) * [3, 4, 9][i])));
    ramp[k] = (255 << 24 | b << 16 | g << 8 | r) >>> 0;
  });
  return ramp;
});

const colourAt = (h: string): number => {
  const c = hex(h);
  let best = 0, d = Infinity;
  TOWN_COLORS.forEach((o, k) => { const q = hex(o), e = Math.abs(q[0] - c[0]) + Math.abs(q[1] - c[1]) + Math.abs(q[2] - c[2]); if (e < d) { d = e; best = k; } });
  return best;
};
const CLEAR = 255, SHADE = 254;
const ART = new Map<TownSpriteId, { w: number; h: number; px: Uint8Array }>();
const art = (id: TownSpriteId): { w: number; h: number; px: Uint8Array } => {
  let a = ART.get(id);
  if (!a) {
    const [w, h, s] = TOWN_ART[id];
    const px = new Uint8Array(w * h);
    for (let i = 0; i < px.length; i++) { const c = s.charCodeAt(i); px[i] = c === 46 ? CLEAR : c === 126 ? SHADE : c - 48 - (c > 92 ? 1 : 0); }
    ART.set(id, a = { w, h, px });
  }
  return a;
};
const MARK = ['#fe0001', '#fe0002', '#fe0003', '#fe0004', '#fe0005'].map((h) => TOWN_COLORS.indexOf(h));

/** A fixed scatter: the same number for the same place, always. */
const hash = (x: number, y: number): number => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const wave = (x: number): number => Math.sin(x) * 0.6 + Math.sin(x * 2.3 + 1.7) * 0.3 + Math.sin(x * 4.1 + 0.6) * 0.1;

/** wave(v / d) for whole v, each worked out once: the ground asks for the same rows and columns ~50,000 times (cold start, batch 19 step 1a). */
const waveOver = (d: number): ((v: number) => number) => {
  const kept = new Map<number, number>();
  return (v) => { let w = kept.get(v); if (w === undefined) kept.set(v, (w = wave(v / d))); return w; };
};
const rowWave = waveOver(9), colWave = waveOver(8), grassWave = waveOver(13);

type Swap = Record<number, number>;
interface Light { x: number; y: number; r: number; k: number }

/** The drawing buffer. (0, 0) is the scene's corner; the sky and the ground run past it by the pads. */
class Easel {
  readonly w: number; readonly h: number; readonly px: Uint8Array; readonly shade: Uint8Array;
  constructor(readonly padX: number, readonly padTop: number) {
    this.w = SCENE_W + padX * 2; this.h = SCENE_H + padTop;
    this.px = new Uint8Array(this.w * this.h); this.shade = new Uint8Array(this.w * this.h);
  }
  set(x: number, y: number, c: number): void {
    x += this.padX; y += this.padTop;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    if (c === SHADE) this.shade[i] = 1; else { this.px[i] = c; this.shade[i] = 0; }
  }
  rect(x: number, y: number, w: number, h: number, c: number): void { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c); }
  /** Only where the sky still shows: the moon and the clouds pass behind the roofs. */
  sky(x: number, y: number, c: number): void {
    const X = x + this.padX, Y = y + this.padTop;
    if (X >= 0 && Y >= 0 && X < this.w && Y < this.h && AIR.has(this.px[Y * this.w + X])) this.px[Y * this.w + X] = c;
  }
  /** Rows of characters, each a colour by `key`; '.' is clear. For the few things the pack doesn't have. */
  rows(x: number, y: number, rows: readonly string[], key: Record<string, number>): void {
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') this.set(x + i, y + j, key[r[i]]); });
  }
  /** A sprite with its bottom row on `foot`. `swap` changes colours; `top`/`h` draw part of it. */
  put(id: TownSpriteId, x: number, foot: number, swap?: Swap, h?: number): void {
    const a = art(id), y0 = foot - a.h;
    for (let j = 0; j < (h ?? a.h); j++) for (let i = 0; i < a.w; i++) {
      const c = a.px[j * a.w + i];
      if (c === CLEAR) continue;
      this.set(x + i, y0 + j, swap && c in swap ? swap[c] : c);
    }
  }
}

// ---- Where things stand. ----
const FIRE = { x: 96, y: 158 };
/** For the title (client/wakescene.ts): the fire, and the air over the Hearthkeeper's head, where her words come from. */
export const WAKE_SPOT = { fire: FIRE, keeper: { x: FIRE.x + 27, y: FIRE.y - 27 } };
const HALL = { x: 59, foot: 101 }, STALL = { x: -13, foot: 126 }, TOWER = { x: 145, foot: 126 }, FORGE = { x: -7, foot: 184 }, GATE = { x: 63, foot: 242 };
const ANVIL = { x: 64, y: 184 }, BOARD = { x: 136, y: 150 };
const LAMPS = [{ x: 71, y: 121 }, { x: 137, y: 121 }] as const;

/** An open door: the room's light, deepest at the lintel, brightest on the floor. */
function doorway(e: Easel, x: number, foot: number): void {
  for (let j = 0; j < 27; j++) for (let i = 0; i < 18; i++) {
    const X = x + i, Y = foot - 27 + j;
    if (e.px[(Y + e.padTop) * e.w + X + e.padX] !== MARK[2]) continue;
    const t = j / 27 + (hash(X, Y) - 0.5) * 0.08;
    e.set(X, Y, t < 0.42 ? G.maw3 : t < 0.66 ? G.door2 : t < 0.88 ? G.door : G.pane2);
  }
}

const lit = (on: boolean): Swap => (on
  ? { [MARK[0]]: G.pane, [MARK[1]]: G.pane2 }
  : { [MARK[0]]: G.dark, [MARK[1]]: G.dark2, [MARK[2]]: G.hole });

// ---- The sky and the ground: painted once for a size and a state. ----
function paintSky(e: Easel, st: TownState): void {
  const top = -e.padTop, horizon = 60;
  for (let y = top; y < horizon; y++) {
    const t = (y - top) / (horizon - top) * (G.sky.length - 0.01);
    for (let x = -e.padX; x < SCENE_W + e.padX; x++) {
      // Bands with a loose, brushed edge between them.
      const k = Math.min(G.sky.length - 1, Math.max(0, Math.floor(t + (hash(x >> 1, y) - 0.5) * 0.55 * (t % 1 > 0.7 || t % 1 < 0.3 ? 1 : 0))));
      e.set(x, y, G.sky[k]);
    }
  }
  // The far wall of the old city, broken, with its ruined towers; then the near hills and their firs.
  for (let x = -e.padX; x < SCENE_W + e.padX; x++) {
    const h = Math.round(30 - wave(x / 23 + 2) * 6 - (hash(x >> 3, 9) > 0.72 ? 5 : 0) - (hash(x >> 2, 4) > 0.8 ? 2 : 0));
    e.rect(x, h, 1, horizon - h, G.far);
  }
  for (const [x, w, h] of [[14, 9, 26], [40, 6, 17], [139, 7, 20], [168, 11, 31], [-40, 9, 24], [230, 10, 27]] as const) {
    e.rect(x, 34 - h + 6, w, h, G.far);
    for (let i = 0; i < w; i++) if (hash(x + i, 3) > 0.45) e.set(x + i, 34 - h + 5, G.far);
    if (hash(x, 1) > 0.3) e.rect(x + (w >> 1), 34 - h + 12, 1, 3, G.sky[5]);
  }
  for (let x = -e.padX; x < SCENE_W + e.padX; x++) {
    const h = Math.round(45 - wave(x / 31) * 5);
    e.rect(x, h, 1, horizon - h + 8, G.far2);
    if (x % 5 === 0 && hash(x, 77) > 0.25) {
      const t = 6 + Math.floor(hash(x, 78) * 7);
      for (let j = 0; j < t; j++) { const w = Math.floor((j % 4) * 0.7 + j / 4); e.rect(x - w, h - t + j + 1, w * 2 + 1, 1, G.far2); }
    }
  }
  // Other people's windows on the hill: more of them as Wick wakes.
  const woken = Object.values(st.lit).filter(Boolean).length;
  [[26, 52], [48, 49], [135, 50], [31, 55], [8, 50], [141, 55], [-30, 52], [215, 50], [240, 54], [-60, 51]].forEach(([x, y], k) => { if (k < woken * 2 - 1) e.set(x, y, G.farlit); });
}

/** The square's outline: an uneven round of paving with a way to each door and down to the gate. */
function paved(x: number, y: number): number {
  const w = wave(Math.atan2(y - 158, x - 96) * 3) * 0.1;
  const round = 1 - (((x - 96) / 62) ** 2 + ((y - 152) / 38) ** 2) + w;
  const road = (cx: number, half: number, y0: number, y1: number): number => (y < y0 || y > y1 ? -1 : (half - Math.abs(x - cx - rowWave(y) * 1.6)) / 12);
  const lane = (cy: number, half: number, x0: number, x1: number): number => (x < x0 || x > x1 ? -1 : (half - Math.abs(y - cy - colWave(x) * 1.6)) / 12);
  return Math.max(round, road(96, 11, 96, 130), road(97, 17, 180, 240), lane(134, 7, 0, 70), lane(134, 7, 120, 192), lane(193, 6, 20, 96));
}
function paintGround(e: Easel): void {
  const slab = art('paving');
  const tone = new Map<number, number>();
  // The pack's paving is orange brick: the same stones in Wick's grey, by lightness.
  for (const c of slab.px) if (!tone.has(c)) { const q = hex(colours[c]), l = (q[0] * 3 + q[1] * 6 + q[2]) / 10; tone.set(c, l > 146 ? G.pave[3] : l > 118 ? G.pave[0] : l > 92 ? G.pave[1] : G.pave[2]); }
  for (let y = 54; y < SCENE_H; y++) for (let x = -e.padX; x < SCENE_W + e.padX; x++) {
    const p = paved(x, y) + (hash(x >> 2, y >> 2) - 0.5) * 0.12;
    let c: number;
    if (p > 0.02) c = tone.get(slab.px[((y + 320) % 32) * 32 + ((x + 320) % 32)])!;
    else if (p > -0.045) c = hash(x, y) > 0.3 ? G.earth : G.earth2;
    else c = wave(x / 17 + y / 29) + grassWave(y) > 0.45 ? G.grass2 : G.grass;
    // A few stones are gone and the earth shows.
    if (p > 0.05 && p < 0.35 && hash((x + 3) >> 3, (y + (((x + 3) >> 3) % 2) * 3) >> 2) > 0.93) c = G.earth;
    e.set(x, y, c);
  }
  // Tufts, kept off the paving.
  const tuft = ['a.a.a', 'bababa', '.bbb.'], blade = ['a..', 'aba', '.b.'];
  for (let y = 60; y < SCENE_H; y += 6) for (let x = -e.padX; x < SCENE_W + e.padX; x += 8) {
    const n = hash(x, y), gx = x + Math.floor(n * 7), gy = y + Math.floor(hash(y, x) * 5);
    if (n > 0.5 && paved(gx + 2, gy + 2) < -0.12) e.rows(gx, gy, n > 0.8 ? tuft : blade, { a: G.grass3, b: G.grass4 });
  }
}

const LAMP = ['..k..', '.kik.', 'kbgbk', 'kgwgk', 'kbgbk', '.kik.', '..k..', '..i..', '..i..', '..i..', '..i..', '..i..', '..i..', '..i..', '..i..', '..i..', '.kik.', 'kiiik'];

/** Everything that never moves, lowest first. */
function paintStill(e: Easel, st: TownState): void {
  const L = st.lit;
  paintSky(e, st);
  paintGround(e);
  // Between the houses.
  e.put('shed', 40, 84); e.put('bush', 30, 78); e.put('bush', 126, 80); e.put('fence', 128, 92);
  if (e.padX > 8) for (let k = 0; k * 46 < e.padX; k++) {
    for (const s of [-1, 1]) {
      const x = s < 0 ? -34 - k * 46 : SCENE_W + 6 + k * 46;
      e.put('bush', x, 92 + (k % 3) * 22); if (k % 2) e.put('shed', x - 4, 150 + (k % 3) * 9); else e.put('fence', x, 196);
      if (k % 3 === 1) e.put('stump', x, 214);
    }
  }
  e.put('hall', HALL.x, HALL.foot, lit(L.long));
  if (L.long) doorway(e, HALL.x + 28, HALL.foot - 2);
  e.put('chimney', HALL.x + 54, HALL.foot - 56);
  e.put('tower', TOWER.x, TOWER.foot, lit(L.journal));
  if (L.journal) doorway(e, TOWER.x + 15, TOWER.foot - 1);
  e.put('stall', STALL.x, STALL.foot);
  if (L.trade) { e.put('goods', STALL.x + 21, STALL.foot - 19); e.put('pot', STALL.x + 62, STALL.foot - 19); }
  else {
    // Shut: a cloth down over the counter.
    for (let x = STALL.x + 8; x < STALL.x + 72; x++) e.rect(x, STALL.foot - 45, 1, 24 + (x % 9 < 4 ? 1 : 0), x % 9 === 0 ? G.dark2 : G.dark);
  }
  e.put('barrel', 126, 104); e.put('barrel', 119, 108); e.put('sack', 136, 107);
  e.put('forge', FORGE.x, FORGE.foot);
  e.put('chimney', FORGE.x + 9, FORGE.foot - 55);
  e.put('bush', 176, 146); e.put('flower', 139, 128); e.put('flower', 132, 131);
  e.put('bench', 128, 212); e.put('stump', 160, 224); e.put('grave', 12, 214); e.put('grave', 31, 221); e.put('grave', -6, 226); e.put('fence', 160, 240); e.put('bush', 28, 246);
  e.put('gate', GATE.x, GATE.foot);
  // The Notice Board: two posts, a shingle over the papers.
  const bx = BOARD.x, by = BOARD.y;
  for (const x of [bx + 3, bx + 42]) { e.rect(x - 1, by + 4, 5, 36, G.ink); e.rect(x, by + 4, 3, 35, G.wood); e.rect(x + 2, by + 4, 1, 35, G.wood2); }
  e.rect(bx, by + 5, 48, 26, G.ink); e.rect(bx + 1, by + 6, 46, 24, G.wood);
  for (let j = 0; j < 24; j += 6) { e.rect(bx + 1, by + 6 + j, 46, 1, G.wood3); e.rect(bx + 1, by + 11 + j, 46, 1, G.wood2); for (let k = 0; k < 5; k++) e.set(bx + 3 + Math.floor(hash(k, j) * 42), by + 8 + j, G.wood2); }
  for (let j = 0; j < 8; j++) e.rect(bx - 1 - (j >> 1), by - 2 + j, 50 + (j >> 1) * 2, 1, j === 0 || j === 7 ? G.ink : j % 3 === 0 ? G.iron2 : G.iron);
  for (let x = bx; x < bx + 48; x += 6) { e.rect(x, by - 1, 1, 2, G.iron2); e.rect(x + 3, by + 2, 1, 3, G.iron2); }
  e.rect(bx + 2, by - 1, 20, 1, G.iron3);
  // Lamp posts, cold until the Trade Hall and the Long Hall bring people out.
  const lamp = L.trade || L.long;
  for (const p of LAMPS) e.rows(p.x, p.y - 17, LAMP, { k: G.ink, i: G.iron2, b: G.iron, g: lamp ? G.pane2 : G.dark2, w: lamp ? G.white : G.dark });
}

// ---- The people. ----
const FOLK = { hair: colourAt('#6a4834'), hair2: colourAt('#432e27'), skin: colourAt('#e8d4b2'), skin2: colourAt('#bfa787'), shirt: colourAt('#c43c3c'), shirt2: colourAt('#882e2e'), legs: colourAt('#65659b'), legs2: colourAt('#5586b9') };
const dress = (hair: [number, number], cloth: [number, number], legs: [number, number], skin?: [number, number]): Swap => ({
  [FOLK.hair]: hair[0], [FOLK.hair2]: hair[1], [FOLK.shirt]: cloth[0], [FOLK.shirt2]: cloth[1], [FOLK.legs]: legs[0], [FOLK.legs2]: legs[1],
  ...(skin ? { [FOLK.skin]: skin[0], [FOLK.skin2]: skin[1] } : {}),
});
const DRESS = {
  keeper: dress([G.grey, G.grey2], [G.plum, G.plum2], [G.plum2, G.plum2]),
  smith: dress([G.black, G.black2], [G.leather, G.leather2], [G.iron2, G.iron2], [G.deep, G.deep2]),
  trader: dress([G.fair, G.fair2], [G.cel, G.cel2], [G.sand2, G.sand2]),
  porter: dress([G.black, G.black2], [G.sand, G.sand2], [G.wood2, G.wood2], [G.skin, G.skin2]),
  neighbour: dress([G.leather, G.leather2], [G.cob, G.cob2], [G.cob2, G.cob2]),
  reader: dress([G.leather, G.leather2], [G.olive, G.olive2], [G.wood2, G.wood2], [G.deep, G.deep2]),
};
/** Your own hero at the fire, in the trade's cloth (the awning's five, in the same order). */
const YOURS = {
  bulwark: dress([G.sand, G.sand2], [G.cob, G.cob2], [G.iron, G.iron2]),
  lumen: dress([G.fair, G.fair2], [G.paper, G.paper2], [G.gold2, G.gold2]),
  emberwright: dress([G.red, G.red2], [G.red, G.red2], [G.black, G.black2]),
  duskblade: dress([G.black, G.black2], [G.plum2, G.black2], [G.black2, G.black2]),
  slagbinder: dress([G.black, G.black2], [G.olive, G.olive2], [G.wood2, G.wood2], [G.skin, G.skin2]),
} as const;

type Face = 'd' | 'r' | 'u' | 'l';
/** A walk round the town: stops, how long to stand at each and which way to look. Straight lines between them. */
interface Stop { x: number; y: number; wait: number; face: Face; load?: boolean }
interface Where { x: number; y: number; face: Face; step: number; load: boolean }
export function along(stops: readonly Stop[], frame: number): Where {
  const legs = stops.map((a, k) => { const b = stops[(k + 1) % stops.length]; return { a, b, n: Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) }; });
  let t = frame % legs.reduce((n, l) => n + l.a.wait + l.n, 0);
  for (const { a, b, n } of legs) {
    if (t < a.wait) return { x: a.x, y: a.y, face: a.face, step: -1, load: !!a.load };
    t -= a.wait;
    if (t < n) {
      const dx = b.x - a.x, dy = b.y - a.y;
      return { x: Math.round(a.x + dx * t / n), y: Math.round(a.y + dy * t / n), face: Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'd' : 'u', step: (t >> 1) % 4, load: !!a.load };
    }
    t -= n;
  }
  return { x: stops[0].x, y: stops[0].y, face: stops[0].face, step: -1, load: false };
}
/** From the crates by the stall, round the fire to the board's corner, and back for more. */
const PORTER: readonly Stop[] = [
  { x: 72, y: 136, wait: 14, face: 'l', load: true }, { x: 104, y: 134, wait: 0, face: 'r', load: true }, { x: 122, y: 144, wait: 0, face: 'r', load: true }, { x: 142, y: 196, wait: 10, face: 'd' },
  { x: 122, y: 180, wait: 0, face: 'u' }, { x: 122, y: 140, wait: 0, face: 'u' }, { x: 100, y: 130, wait: 16, face: 'd' }, { x: 80, y: 134, wait: 0, face: 'l' },
];
const NEIGHBOUR: readonly Stop[] = [
  { x: 96, y: 106, wait: 26, face: 'd' }, { x: 92, y: 126, wait: 0, face: 'd' }, { x: 74, y: 146, wait: 70, face: 'r' }, { x: 80, y: 130, wait: 0, face: 'u' }, { x: 110, y: 126, wait: 0, face: 'r' }, { x: 146, y: 136, wait: 34, face: 'u' }, { x: 110, y: 124, wait: 0, face: 'l' },
];

const CAT = [['.k...k', '.kkkkk', '.kykyk', '.kkkkk', 'k.kkkk', 'kkkkkk', '.kkkkk'], ['.k...k', '.kkkkk', '.kykyk', 'kkkkkk', 'k.kkkk', '.kkkkk', '.kkkkk'], ['.k...k', '.kkkkk', '.kkkkk', '.kkkkk', 'k.kkkk', 'kkkkkk', '.kkkkk']];
const BAT = [['k...k', 'kk.kk', '.kkk.'], ['.....', '.kkk.', 'kk.kk'], ['.....', 'kkkkk', '..k..']];
const HAMMER_UP = ['iii', 'sss', '.w.', '.w.', '.w.'], HAMMER_DOWN = ['wwwis', '...is', '...is'];
const ANVIL_ART = ['.kkkkkkkkkkk.', 'ksssssssssiik', '.kkiiiiiiikk.', '...kkiiik....', '...kiiiiik...', '..kwwwwwwwk..', '..kvwwvwwvk..', '..kkkkkkkkk..'];

/** A puff of smoke: a lumpy disc with a lit side, which thins to a few pixels as it ages. */
function puff(e: Easel, x: number, y: number, age: number, seed: number, thin: boolean): void {
  const r = 1.5 + age * 3.4 + hash(seed, 3) * 1.4;
  for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
    const d = Math.hypot(i, j * 1.15) + (hash(i + seed * 7, j) - 0.5) * 1.1;
    if (d > r || (age > 0.55 && hash(i + seed, j + 40) < (age - 0.55) * 2)) continue;
    e.set(x + i, y + j, i + j < -r * 0.5 ? (thin ? G.smoke2 : G.smoke) : i + j > r * 0.6 || thin ? G.smoke3 : G.smoke2);
  }
}
function plume(e: Easel, x: number, y: number, f: number, n: number, tall: number): void {
  const life = Math.round(tall * 0.8);
  for (let k = 0; k < n; k++) {
    const t = (f + k * life / n) % life, a = t / life, s = Math.floor((f + k * life / n) / life) * 5 + k;
    puff(e, x + Math.round(a * a * 26 + wave(a * 6 + k) * 2), y - Math.round(a * tall), a, s, tall < 60);
  }
}

/** Everything that moves, over the still layer. */
function paintLive(e: Easel, st: TownState, f: number): void {
  const L = st.lit, top = -e.padTop;
  // Stars that breathe, a moon, and long clouds that cross it.
  for (let cy = top + 4; cy < 22; cy += 11) for (let cx = -e.padX + 3; cx < SCENE_W + e.padX; cx += 15) {
    const n = hash(cx, cy);
    if (n < 0.42) continue;
    const x = cx + Math.floor(n * 13), y = cy + Math.floor(hash(cy, cx) * 9);
    if (y > 18) continue;
    const blink = (f + Math.floor(n * 97)) % 40;
    e.sky(x, y, n > 0.88 ? (blink < 3 ? G.star : G.star2) : G.star);
    if (n > 0.95 && blink > 20 && blink < 26) for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) e.sky(x + i, y + j, G.star);
  }
  const mx = 152, my = Math.max(top + 46, -62);
  for (let j = -11; j <= 11; j++) for (let i = -11; i <= 11; i++) {
    if (i * i + j * j > 122) continue;
    const shade = (i + 4) ** 2 + (j + 3) ** 2 > 118 ? G.moon3 : hash(i >> 1, j >> 1) > 0.8 || (i + 3) ** 2 + (j - 2) ** 2 < 7 || (i - 4) ** 2 + (j + 4) ** 2 < 5 ? G.moon2 : G.moon;
    e.sky(mx + i, my + j, shade);
  }
  const span = e.w + 120;
  [[10, my + 9, 58, 0.5], [130, my - 24, 40, 0.3], [90, my + 34, 74, 0.36], [210, 8, 52, 0.62], [40, -16, 36, 0.44]].forEach(([x0, y, w, v], k) => {
    const x = Math.floor((x0 + f * v * 0.5) % span) - e.padX - 80;
    for (let i = 0; i < w; i++) {
      const u = i / w, hump = Math.max(0, Math.sin(u * Math.PI)) * (3 + wave(i / 6 + k * 3) * 2.4), base = Math.sin(u * Math.PI) * 2;
      for (let j = -Math.round(hump); j <= Math.round(base * 0.6); j++) e.sky(x + i, y + j, j === -Math.round(hump) ? G.cloud3 : j < 0 ? G.cloud2 : G.cloud);
    }
  });
  // Every so often three bats leave the tower.
  const b = f % 360;
  if (b < 120) for (let k = 0; k < 3; k++) {
    const t = b - k * 7;
    if (t > 0) e.rows(168 - Math.round(t * 1.7), 24 - Math.round(t * 0.7 + Math.sin(t / 3 + k) * 4), BAT[(t + k) % 3], { k: G.far2 });
  }

  // The houses that breathe: smoke, the flag, the forge's mouth, someone passing a window.
  if (L.long) plume(e, HALL.x + 61, HALL.foot - 80, f, 22, 96);
  if (L.forge) plume(e, FORGE.x + 16, FORGE.foot - 82, f + 20, 5, 22);
  e.put(`flag${(f >> 1) % 5}` as TownSpriteId, HALL.x + 34, HALL.foot - 66, BANNER);
  if (L.long) { const p = f % 210; if (p > 30 && p < 46) e.rect(HALL.x + 11 + ((p - 30) >> 1), HALL.foot - 23, 5, 10, G.door2); }
  const swing = f % 12, struck = swing === 7;
  const fx = FORGE.x + 21, ff = FORGE.foot;
  for (let j = 0; j < 20; j++) for (let i = 0; i < 25; i++) {
    const X = fx + 3 + i, Y = ff - 28 + j, a = e.px[(Y + e.padTop) * e.w + X + e.padX];
    if (a !== MARK[3] && a !== MARK[4]) continue;
    const heat = j / 20 + (hash(i >> 1, (j + f * 2) >> 1) - 0.5) * 0.5 + (struck ? 0.15 : 0);
    e.set(X, Y, !L.forge ? G.hole : heat > 0.85 ? G.white : heat > 0.62 ? G.hot : heat > 0.4 ? G.coal : heat > 0.2 ? G.maw3 : G.maw2);
  }
  // The Hoard breathes: its glow rises and falls, and once in a while something looks out.
  const breath = 0.5 + 0.5 * Math.sin(f / 9);
  for (let j = 0; j < 46; j++) for (let i = 0; i < 40; i++) {
    const X = GATE.x + 13 + i, Y = GATE.foot - 44 + j;
    if (Y >= SCENE_H) continue;
    const a = e.px[(Y + e.padTop) * e.w + X + e.padX];
    if (a !== MARK[3] && a !== MARK[4]) continue;
    const g = (j - 14) / 26 + breath * 0.22 + (hash(i >> 1, j) - 0.5) * 0.16 - Math.abs(i - 20) / 80;
    e.set(X, Y, g > 0.92 ? G.coal : g > 0.6 ? G.maw3 : g > 0.32 ? G.maw2 : G.maw);
  }
  const look = f % 190;
  if (look > 120 && look < 158 && look !== 138 && look !== 139) { const dx = look > 146 ? 2 : 0; for (const x of [91, 92, 100, 101]) e.set(x + dx, GATE.foot - 26, G.eyeRed); }

  // The board's papers lift at a corner when the wind comes through.
  const gust = f % 48;
  ([[5, 9, 9, 10], [16, 8, 11, 8], [30, 9, 10, 12], [17, 18, 9, 9]] as const).forEach(([x, y, w, h], k) => {
    if (!L.board && k !== 1) return;
    const X = BOARD.x + x, Y = BOARD.y + y, up = L.board && gust > 30 + k * 2 && gust < 38 + k * 2 ? (gust % 2 ? 2 : 1) : 0;
    e.rect(X, Y, w, h, G.paper); e.rect(X, Y + h - 1, w, 1, G.paper2);
    for (let r = 3; r < h - 2; r += 2) e.rect(X + 2, Y + r, w - 4 - ((r * 3 + k) % 3), 1, G.paper2);
    for (let q = 0; q < up; q++) e.rect(X + w - 1 - q, Y + h - 1 - (up - q), 1, up - q + 1, q ? G.paper2 : G.wood2);
    e.set(X + (w >> 1), Y, G.red);
  });

  // The Hearth and the people, back to front by where their feet are.
  const acts: { y: number; go: () => void }[] = [];
  const who = (x: number, y: number, face: Face, step: number, swap: Swap, load = false, after?: () => void): void => {
    acts.push({ y, go: () => {
      const k = step < 0 ? 0 : step;
      const bob = k % 2;
      if (load && face === 'u') crate(e, x - 6, y - 11 + bob);
      e.put(`walk_${face}${k}` as TownSpriteId, x - 8, y + 1, swap);
      if (load && face !== 'u') {
        // Held against the chest, a hand on each side of it (or the near hand under it, from the side). It used to ride above
        // the head with a gap under it, and read as a box floating there (batch 18 step 12).
        const skin = art('walk_d0').px[10 * 16 + 4], hand = swap[skin] ?? skin, top = y - 10 + bob;
        const left = face === 'd' ? x - 6 : face === 'r' ? x - 1 : x - 11;
        crate(e, left, top);
        const grip = (gx: number, gy: number): void => { e.rect(gx - 1, gy - 1, 4, 4, G.ink); e.rect(gx, gy, 2, 2, hand); };
        if (face === 'd') { grip(left - 1, top + 4); grip(left + 11, top + 4); } else grip(face === 'r' ? left + 3 : left + 7, top + 6);
      }
      after?.();
    } });
  };
  const F = FIRE;
  acts.push({ y: F.y + 4, go: () => {
    // A ring of field stones round an iron fire bowl.
    for (let k = 0; k < 13; k++) {
      const a = Math.PI * (k / 13) * 2 + 0.2, X = Math.round(F.x + Math.cos(a) * 18), Y = Math.round(F.y + Math.sin(a) * 7);
      e.rows(X - 3, Y - 2, k % 3 ? ['.kkk..', 'kaabk.', 'kabbck', '.kkkk.'] : ['..kkk.', '.kaabk', 'kabbck', '.kkkk.'], { k: G.ink, a: G.pave[3], b: G.pave[0], c: G.pave[2] });
    }
    for (let j = 0; j < 7; j++) { const w = 13 - Math.round(j * j / 5); e.rect(F.x - w, F.y - 5 + j, w * 2, 1, j === 0 ? G.iron3 : j > 5 ? G.ink : j > 3 ? G.iron2 : G.iron); }
    e.rect(F.x - 11, F.y - 6, 22, 1, G.ink);
    // Three logs and their coals.
    e.rect(F.x - 9, F.y - 8, 18, 3, G.wood2); e.rect(F.x - 7, F.y - 9, 8, 1, G.wood); e.rect(F.x + 2, F.y - 8, 6, 1, G.coal);
    for (let i = -8; i < 8; i += 2) e.set(F.x + i, F.y - 6, hash(i, f >> 2) > 0.5 ? G.hot : G.coal);
    // Flames: more tongues as the Hearth grows.
    const burn: [number, number, number][] = [[0, 0, 0], [-6, 1, 3], [6, 1, 5], [-1, -6, 2], [3, -8, 4]];
    burn.slice(0, st.heat + 1).reverse().forEach(([dx, dy, ph]) => fire(e, F.x - 8 + dx, F.y - 5 + dy, (f + ph) % 7));
  } });
  // The Hearthkeeper feeds the fire, then turns to you.
  const kp = f % 96;
  who(F.x + 27, F.y + 3, 'd', kp > 70 && kp < 76 ? 1 : -1, DRESS.keeper, false, () => {
    // Her long skirt, and the poker.
    const x = F.x + 19, y = F.y + 4;
    e.rect(x + 3, y - 5, 9, 4, G.plum2); e.rect(x + 4, y - 6, 6, 3, G.plum); e.rect(x + 2, y - 2, 11, 1, G.ink);
    if (kp < 60) for (let i = 0; i < 9; i++) e.set(x + 1 - i, y - 8 + (i >> 2) - (kp % 20 < 3 ? 1 : 0), G.iron3);
  });
  if (st.cls) who(F.x - 28, F.y + 6, f % 150 < 104 ? 'r' : 'd', -1, YOURS[st.cls]);
  if (L.forge) {
    const up = swing < 5;
    acts.push({ y: ANVIL.y, go: () => {
      e.put('walk_l0', ANVIL.x - 2 + 7, ANVIL.y - 1, DRESS.smith);
      const hx = ANVIL.x + 3;
      if (up) e.rows(hx + 1, ANVIL.y - 26 + (swing > 3 ? -1 : 0), HAMMER_UP, { i: G.iron2, s: G.iron3, w: G.wood });
    } });
  }
  acts.push({ y: ANVIL.y + 1, go: () => {
    e.rows(ANVIL.x - 8, ANVIL.y - 7, ANVIL_ART, { k: G.ink, s: G.steel, i: G.iron, w: G.wood, v: G.wood2 });
    if (!L.forge) return;
    e.rect(ANVIL.x - 5, ANVIL.y - 7, 6, 1, swing > 6 && swing < 10 ? G.white : G.hot);
    if (swing >= 5) e.rows(ANVIL.x - 1, ANVIL.y - (swing === 7 || swing === 8 ? 10 : 13), HAMMER_DOWN.map((r) => [...r].reverse().join('')), { i: G.iron2, s: G.iron3, w: G.wood });
    // Sparks fly out and drop.
    const s = swing - 7;
    if (s >= 0 && s < 4) for (let k = 0; k < 7; k++) { const vx = (k - 3) * 1.7 + hash(k, f - s) * 1.4; e.set(Math.round(ANVIL.x - 3 + vx * (s + 1)), Math.round(ANVIL.y - 9 - (4.2 - Math.abs(k - 3)) * (s + 1) * 0.9 + s * s * 1.3), s < 2 ? G.white : G.ember); }
  } });
  if (L.trade) {
    const p = along(PORTER, f);
    who(p.x, p.y, p.face, p.step, DRESS.porter, p.load);
  }
  if (L.long) { const n = along(NEIGHBOUR, f + 40); who(n.x, n.y, n.face, n.step, DRESS.neighbour); }
  if (L.board) who(BOARD.x - 6, BOARD.y + 33, f % 130 < 110 ? 'r' : 'd', -1, DRESS.reader);
  acts.sort((p, q) => p.y - q.y).forEach((a) => a.go());
  // The trader stands behind the counter: only what shows over it.
  if (L.trade) {
    const t = f % 88;
    e.put(`walk_${t < 60 ? 'd' : 'r'}${t > 40 && t < 48 ? 1 : 0}` as TownSpriteId, STALL.x + 47, STALL.foot - 15, DRESS.trader, 16);
  }
  // Embers off the fire, on the wind.
  for (let k = 0; k < 4 + st.heat * 2; k++) {
    const life = 26 + (k % 5) * 6, t = (f + k * 11) % life, a = t / life, s = Math.floor((f + k * 11) / life);
    if (a > 0.9) continue;
    e.set(F.x + Math.round((hash(k, s) - 0.5) * 16 + a * a * 14 + wave(a * 9 + k) * 3), F.y - 16 - Math.round(a * (34 + st.heat * 9)), a < 0.4 ? G.white : a < 0.7 ? G.ember : G.ember2);
  }
  // The cat has the stall's awning.
  const c = f % 70;
  e.rows(STALL.x + 60, STALL.foot - 91, CAT[c > 64 ? 2 : (c >> 3) % 2], { k: G.cat, y: G.eye });
}
/** The town's flag, a step paler than the pack's so it reads against the night. */
const BANNER: Swap = { [colourAt('#5d5da3')]: G.flag, [colourAt('#404077')]: G.flag2 };
function crate(e: Easel, x: number, y: number): void {
  e.rect(x, y, 12, 9, G.ink); e.rect(x + 1, y + 1, 10, 7, G.wood); e.rect(x + 1, y + 1, 10, 1, G.wood3); e.rect(x + 1, y + 5, 10, 1, G.wood2);
  for (let i = 0; i < 5; i++) e.set(x + 3 + i, y + 2 + i, G.wood3);
}
/** One of the pack's seven flames, in the Hearth's own colours (the pack's are yellow). */
const FLAME: Swap = {};
function fire(e: Easel, x: number, foot: number, k: number): void {
  const id = `fire${k}` as TownSpriteId;
  for (const c of art(id).px) if (c !== CLEAR && c !== SHADE && !(c in FLAME)) { const q = hex(colours[c]); FLAME[c] = q[2] > 120 ? G.white : q[1] > 200 ? G.pane : q[1] > 140 ? G.hot : G.coal; }
  e.put(id, x, foot, FLAME);
}

// ---- Light. ----
function lights(st: TownState): Light[] {
  const L = st.lit, out: Light[] = [];
  const add = (x: number, y: number, r: number, k: number): void => { out.push({ x, y, r, k }); };
  if (L.long) { add(HALL.x + 21, HALL.foot - 14, 24, 0.5); add(HALL.x + 56, HALL.foot - 14, 24, 0.5); add(HALL.x + 38, HALL.foot + 1, 30, 0.75); }
  if (L.trade) { add(STALL.x + 20, STALL.foot - 28, 26, 0.6); add(STALL.x + 56, STALL.foot - 28, 28, 0.65); }
  if (L.journal) { add(TOWER.x + 24, TOWER.foot - 2, 26, 0.6); add(TOWER.x + 25, TOWER.foot - 40, 16, 0.5); }
  if (L.board) add(BOARD.x + 24, BOARD.y + 4, 34, 0.55);
  if (L.trade || L.long) for (const p of LAMPS) add(p.x + 2, p.y - 12, 30, 0.7);
  add(97, 222, 34, 0.34);
  return out;
}
/** The dither between two light levels: a 4x4 lattice, so a band's edge is a pattern a hand could place. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v / 16 - 0.47) * 0.5);

/** The painter for one size of canvas. `frame(st, f)` fills and returns `rgba`, w x h. */
export class TownPainter {
  readonly w: number; readonly h: number;
  readonly rgba: Uint8ClampedArray<ArrayBuffer>;
  private out: Uint32Array;
  private e: Easel; private still: Easel;
  private base: Float32Array; private near: Float32Array; private forge: Float32Array;
  private key = '';
  constructor(readonly padX: number, readonly padTop: number) {
    this.e = new Easel(padX, padTop); this.still = new Easel(padX, padTop);
    this.w = this.e.w; this.h = this.e.h;
    const n = this.w * this.h;
    this.rgba = new Uint8ClampedArray(n * 4); this.out = new Uint32Array(this.rgba.buffer);
    this.base = new Float32Array(n); this.near = new Float32Array(n); this.forge = new Float32Array(n);
  }
  frame(st: TownState, f: number): Uint8ClampedArray<ArrayBuffer> {
    const key = JSON.stringify(st), { w, h, padX, padTop } = this;
    if (key !== this.key) {
      this.key = key;
      paintStill(this.still, st);
      const ls = lights(st), r = [52, 74, 88, 102, 116][st.heat];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const X = x - padX, Y = y - padTop, i = y * w + x;
        // Things on the hill and in the sky keep the night; the ground's light falls off faster up the screen than across.
        const at = (cx: number, cy: number, R: number): number => Math.max(0, 1 - Math.hypot(X - cx, (Y - cy) * 1.3) / R);
        let v = 0;
        for (const l of ls) v = Math.max(v, at(l.x, l.y, l.r) * l.k * 1.5) + 0;
        this.base[i] = v; this.near[i] = at(FIRE.x, FIRE.y - 8, r); this.forge[i] = st.lit.forge ? at(FORGE.x + 40, FORGE.foot + 1, 46) : 0;
      }
    }
    this.e.px.set(this.still.px); this.e.shade.set(this.still.shade);
    paintLive(this.e, st, f);
    const { px, shade } = this.e, { out, base, near, forge } = this;
    // The fire breathes on two slow beats and a quick one; the forge flares on the hammer.
    const beat = 0.94 + 0.05 * Math.sin(f / 5) + 0.04 * Math.sin(f / 2.3) + 0.03 * (hash(f, 5) - 0.5);
    const flare = f % 12 === 7 ? 1.1 : f % 12 === 8 ? 0.95 : 0.8;
    for (let i = 0, y = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const v = Math.min(1, Math.max(near[i] * 1.35 * beat, base[i], forge[i] * flare) + Math.min(near[i], base[i]) * 0.4);
      let l = Math.floor(v * (LEVELS - 1) + 0.5 + BAYER[(y & 3) * 4 + (x & 3)]);
      if (shade[i]) l -= 2;
      out[i] = l < 0 ? darker(LUT[0][px[i]]) : LUT[l > LEVELS - 1 ? LEVELS - 1 : l][px[i]];
    }
    return this.rgba;
  }
}
const darker = (c: number): number => ((255 << 24) | (((c >> 16 & 255) * 0.62) << 16) | (((c >> 8 & 255) * 0.58) << 8) | ((c & 255) * 0.58)) >>> 0;
