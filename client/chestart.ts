/**
 * The reward screen's painted parts (batch 18 step 8): the vault the chest stands in, the four chests, the light that
 * comes out of them, and the ground under the figures on the win and loss screens.
 *
 * Painted the way the town is (client/townscene.ts): a base colour for every pixel, then light in steps, warm by the
 * flames and cold away from them. Everything still is painted once per look and kept; a frame only puts pictures down.
 * Nothing here is random at run time.
 */
export type ChestLook = 'wooden' | 'iron' | 'gilded' | 'hoard';
type RGB = [number, number, number];

const rgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ramp = (s: string): RGB[] => s.split(' ').map((h) => rgb(`#${h}`));
/** Dark to light, seven steps each. */
const R = {
  wood: ramp('23130f 3b2016 5a3120 7c4629 9c5f35 bd7f49 dca468'),
  lacquer: ramp('1f0c12 3a121a 591a22 7c2529 a03a2d c45a38 e58a54'),
  iron: ramp('15161c 24262e 383b45 525662 737885 9ea3ad d0d4d6'),
  gold: ramp('38200f 5f3a16 8e5f20 bb8a30 ddb255 f3d67c fff3c0'),
  bone: ramp('2a2220 51463f 7d6f62 a89a86 cfc2aa ebe2cc fffaf0'),
  gem: ramp('0f2a26 1c4a40 2f6f5c 4a9a7c 7cc7a0 b4e8c4 f0fff0'),
  ember: ramp('3a0d0a 7a1c10 b83a1c e0602a ff9440 ffd870 fff6c8'),
  stone: ramp('17131a 28212a 3d343d 574b50 72645f 8f7f72 b3a18c'),
  clay: ramp('2a1210 4a2016 6e3320 94492a b8653a d68a56 eeb380'),
};
const INK: RGB = [20, 15, 18];

/** The same number for the same place, always. */
const hash = (x: number, y: number): number => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
/** An ordered 4 x 4 pattern, 0 to 1: where one step of light gives way to the next. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dither = (x: number, y: number): number => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));

/** A picture being painted: colours by pixel, clear until set. */
class Sheet {
  readonly d: Uint8ClampedArray;
  constructor(readonly w: number, readonly h: number) { this.d = new Uint8ClampedArray(w * h * 4); }
  set(x: number, y: number, c: RGB, a = 255): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = a;
  }
  has(x: number, y: number): boolean { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[(y * this.w + x) * 4 + 3] > 0; }
  /** A step of a ramp; `t` past its ends stays on them. */
  tone(x: number, y: number, r: RGB[], t: number): void { this.set(x, y, r[Math.round(clamp(t, 0, 6))]); }
  rows(x: number, y: number, rows: readonly string[], key: Record<string, RGB>): void {
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (key[r[i]]) this.set(x + i, y + j, key[r[i]]); });
  }
  /** Ink round everything painted so far. */
  outline(): void {
    const at: [number, number][] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!this.has(x, y) && (this.has(x - 1, y) || this.has(x + 1, y) || this.has(x, y - 1) || this.has(x, y + 1))) at.push([x, y]);
    for (const [x, y] of at) this.set(x, y, INK);
  }
  canvas(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.w; c.height = this.h;
    const g = c.getContext('2d')!, img = g.createImageData(this.w, this.h);
    img.data.set(this.d);
    g.putImageData(img, 0, 0);
    return c;
  }
}

// ---------------------------------------------------------------- the chests

/** A chest's picture: its width, its height shut, and the row its lid meets the box on. */
export const CHEST_W = 64;
export const CHEST_H = 50;
export const SEAM = 24;

interface Make { field: RGB[]; metal: RGB[]; lock: RGB[] }
const MAKE: Record<ChestLook, Make> = {
  wooden: { field: R.wood, metal: R.iron, lock: R.iron },
  iron: { field: R.iron, metal: R.iron, lock: R.gold },
  gilded: { field: R.lacquer, metal: R.gold, lock: R.gem },
  hoard: { field: R.gold, metal: R.bone, lock: R.ember },
};
const X0 = 5, X1 = 58, FOOT = 46;
/** How far the lid's side is drawn in at each row from its top: the arch. */
const ARCH = [8, 5, 3, 2, 1, 1];
const LID_TOP = 5;

/** The field between the straps: boards, riveted plate, lacquer with gold in it, or beaten gold. `lid` 0 to 1 down it. */
function field(look: ChestLook, x: number, y: number, light: number): [RGB[], number] {
  const f = MAKE[look].field;
  if (look === 'wooden') {
    // Boards along the chest, each its own tone, with a dark join, a lit top edge, grain in long strokes and two knots.
    const b = Math.floor(y / 6), r = y % 6;
    if (r === 5) return [f, light - 2.6];
    const grain = hash((x + b * 17) >> 3, y * 3 + b) > 0.68 ? -1 : 0;
    const knot = [[21, 33], [40, 14]].some(([a, k]) => Math.abs(x - a) + Math.abs(y - k) * 1.6 < 2.3);
    const split = b === 6 && x > 38 && x < 48 && r === 2;
    return [f, light + (hash(b, 7) - 0.5) * 1.3 + (r === 0 ? 1 : 0) + grain - (knot ? 1.8 : 0) - (split ? 2.4 : 0)];
  }
  if (look === 'iron') {
    // Two rows of plate, hammered, rust under the joins.
    const seam = (x - X0) % 13 === 0, rivet = (x - X0) % 13 === 3 && y % 11 === 4;
    if (rivet) return [f, light + 2];
    const rust = (hash((x + 2) >> 2, y >> 3) > 0.9 && hash(x, y) > 0.35) || (seam && hash(x, y >> 1) > 0.6);
    return rust ? [R.clay, light - 0.8] : [f, light - 0.5 - (seam ? 1.6 : 0) + (hash(x >> 2, y >> 1) > 0.72 ? 0.8 : 0)];
  }
  if (look === 'gilded') {
    // Polished lacquer: one long shine, and a small gold lozenge set in it every eight pixels.
    const u = (x + 3) % 10, v = (y + (Math.floor((x + 3) / 10) % 2) * 5) % 10, d = Math.abs(u - 5) + Math.abs(v - 5);
    if (d < 2) return [R.gold, light + (d ? 0 : 1)];
    return [f, light + (d === 3 ? -0.7 : 0) + ((x + y) % 31 < 3 ? 1 : 0)];
  }
  // Beaten gold in overlapping scales.
  const row = Math.floor(y / 4), u = (x + (row % 2) * 3) % 6, v = y % 4;
  const edge = v === 3 ? u > 0 && u < 5 : v === 2 ? u === 0 || u === 5 : false;
  return [f, light + (edge ? -1.9 : v === 0 && u > 1 && u < 4 ? 1.1 : 0)];
}

/** Light on the lid's curve and the box's flat front, falling off to the right. */
const lit = (x: number, y: number, seam: number): number => {
  const side = 0.5 - ((x - X0) / (X1 - X0)) * 1.5;
  if (y < seam) { const u = (y - LID_TOP) / (seam - LID_TOP); return 4.9 - u * 2.1 + (u > 0.12 && u < 0.3 ? 0.7 : 0) + side; }
  const u = (y - seam) / (FOOT - seam);
  return (u < 0.16 ? 1.9 : 3.5 - u * 0.9) + side;
};

const STRAPS = [12, 45];

function metalwork(s: Sheet, look: ChestLook, part: 'lid' | 'box'): void {
  const m = MAKE[look].metal, y0 = part === 'lid' ? LID_TOP : SEAM + 1, y1 = part === 'lid' ? SEAM - 1 : FOOT - 1;
  const put = (x: number, y: number, t: number): void => { if (s.has(x, y)) s.tone(x, y, m, t); };
  // Two straps, over the lid and down the front: lit on one edge, dark on the other, with a shadow on the field.
  for (const x of STRAPS) for (let y = y0; y <= y1; y++) {
    const l = lit(x, y, SEAM) + (look === 'iron' ? 0.9 : 0.1);
    for (let i = 0; i < 6; i++) put(x + i, y, l + (i === 0 ? 1.3 : i === 5 ? -2 : i === 1 ? 0.5 : 0) + (hash(x + i, y) > 0.88 ? -0.8 : 0));
    if (s.has(x + 6, y)) s.set(x + 6, y, MAKE[look].field[1]);
  }
  // A band along the lid's lip and round the box's mouth and foot.
  const bands: [number, number][] = part === 'lid' ? [[SEAM - 4, 4]] : [[SEAM + 1, 3], [FOOT - 4, 4]];
  for (const [y, h] of bands) for (let x = X0; x <= X1; x++) for (let j = 0; j < h; j++) put(x, y + j, lit(x, 17, SEAM) + (j === 0 ? 1.4 : j === h - 1 ? -1.7 : 0) + (hash(x >> 1, y + j) > 0.86 ? -0.7 : 0));
  // Corners: a step of metal, cut like a leaf.
  if (part === 'box') for (let j = 0; j < 9; j++) for (let i = 0; i < 9 - j; i++) for (const x of [X0 + i, X1 - i]) put(x, FOOT - 5 - j, 3.4 - (x > 30 ? 1.3 : 0) + (i === 8 - j ? 1.3 : 0));
  // Rivets, each with its own shine and shadow.
  for (const x of STRAPS) for (const y of part === 'lid' ? [LID_TOP + 3, LID_TOP + 9] : [SEAM + 7, SEAM + 13]) { put(x + 2, y, 6); put(x + 3, y, 5); put(x + 2, y + 1, 3); put(x + 3, y + 1, 0); }
  for (let x = X0 + 2; x < X1; x += 6) { const y = part === 'lid' ? SEAM - 3 : FOOT - 3; put(x, y, 6); put(x + 1, y + 1, 0); }
}

function lid(look: ChestLook): Sheet {
  const s = new Sheet(CHEST_W, CHEST_H);
  for (let y = LID_TOP; y < SEAM; y++) {
    const inset = ARCH[y - LID_TOP] ?? 0;
    for (let x = X0 + inset; x <= X1 - inset; x++) { const [r, t] = field(look, x, y, lit(x, y, SEAM)); s.tone(x, y, r, t); }
  }
  metalwork(s, look, 'lid');
  if (look === 'gilded') {
    // A crest on the lid.
    s.rows(26, LID_TOP - 4, ['....a.a.a....', '...abbabba...', '.a.bccbccb.a.', 'abbcccgcccbba', '.bcccgggcccb.'], { a: R.gold[6], b: R.gold[5], c: R.gold[3], g: R.gem[4] });
  }
  if (look === 'hoard') {
    // Horns at the corners: the lid was something's skull.
    for (const flip of [false, true]) {
      const horn = ['a.....', 'ab....', '.ab...', '.abb..', '.abbc.', '..bbcc', '..bccc', '...ccc'];
      s.rows(flip ? X1 - 6 : X0 + 1, LID_TOP - 4, flip ? horn.map((r) => [...r].reverse().join('')) : horn, { a: R.bone[6], b: R.bone[4], c: R.bone[2] });
    }
  }
  s.outline();
  if (look === 'hoard') {
    // Its teeth, over the box's mouth.
    for (let x = X0 + 2; x < X1 - 2; x += 5) if (Math.abs(x + 1 - 31) > 7) s.rows(x, SEAM - 1, x % 2 ? ['kabck', '.kak.', '..k..'] : ['kabck', 'kabck', '.kak.', '..k..'], { a: R.bone[6], b: R.bone[4], c: R.bone[2], k: INK });
  }
  return s;
}

function box(look: ChestLook): Sheet {
  const s = new Sheet(CHEST_W, CHEST_H);
  for (let y = SEAM + 1; y < FOOT; y++) for (let x = X0; x <= X1; x++) { const [r, t] = field(look, x, y, lit(x, y, SEAM)); s.tone(x, y, r, t); }
  metalwork(s, look, 'box');
  const m = MAKE[look].metal;
  // Feet, and a ring or a rope at each end.
  for (const x of [X0 + 1, X1 - 7]) for (let j = 0; j < 3; j++) for (let i = 0; i < 7 - (j === 2 ? 2 : 0); i++) s.tone(x + i + (j === 2 ? 1 : 0), FOOT + j, m, 3.6 - j - i * 0.3);
  for (const [x, d] of [[X0 - 1, -1], [X1 + 1, 1]] as const) for (let j = 0; j < 9; j++) {
    const out = [0, 1, 2, 2, 2, 2, 2, 1, 0][j];
    s.tone(x + d * out, SEAM + 6 + j, look === 'wooden' ? R.clay : m, 4.6 - j * 0.4 - (d > 0 ? 1 : 0));
    if (out === 1) s.tone(x, SEAM + 6 + j, look === 'wooden' ? R.clay : m, 2);
  }
  s.outline();
  return s;
}

/** The lock, over the seam: a hasp, a brass padlock, a gem in a gold sun, or an eye. */
const LOCKS: Record<ChestLook, readonly string[]> = {
  wooden: ['kkkkkkkkkk', 'kfeeeeddck', 'kedddddcbk', 'kfeeeeddck', 'kedkkkkdbk', 'kedkkkkdbk', 'keddkkddbk', 'keddkkdcbk', 'kddddddcbk', '.kccccbbk.', '..kkkkkk..'],
  iron: ['..kkkkkk..', '.kijjjihk.', '.kikkkkhk.', '.kik..khk.', 'kkkkkkkkkk', 'kfgfeeeddk', 'kfeekkeddk', 'keeekkddck', 'keeddkdcck', 'kddddkcbbk', 'kddccccbbk', '.kkkkkkkk.'],
  gilded: ['.....kk.....', '..k.kggk.k..', '.kgkkffkkfk.', '.kfekkkkefk.', '..kkKMLKkk..', 'kkfkMNMLkekk', 'kgfkMMLKkedk', 'kkekLLKHkdkk', '..kkKKHHkk..', '.kfekkkkdek.', '.kekkddkkdk.', '..k.kcck.k..', '.....kk.....'],
  hoard: ['...kkkkkkkk...', '..kvvutttssk..', '.kvkkkkkkkksk.', 'kvkPQRRRRQPksk', 'kukQRSkkSRQkrk', 'kukRSTkkTSRkrk', 'kukQRSkkSRQkrk', 'ktkPQRkkRQPkrk', '.ktkkkkkkkkrk.', '..kttssssrrk..', '...kkkkkkkk...'],
};
const LOCK_KEY: Record<string, RGB> = (() => {
  const key: Record<string, RGB> = { k: INK };
  [...'abcdefg'].forEach((c, i) => { key[c] = R.gold[i]; });
  [...'ghij'].forEach((c, i) => { if (c !== 'g') key[c] = R.iron[i + 2]; });
  [...'HIJKLMN'].forEach((c, i) => { key[c] = R.gem[i]; });
  [...'OPQRSTU'].forEach((c, i) => { key[c] = R.ember[i]; });
  [...'pqrstuv'].forEach((c, i) => { key[c] = R.bone[i]; });
  return key;
})();
const IRON_KEY: Record<string, RGB> = { k: INK, b: R.iron[1], c: R.iron[2], d: R.iron[3], e: R.iron[4], f: R.iron[6] };

function lock(s: Sheet, look: ChestLook, open: boolean): void {
  const rows = LOCKS[look], x = 32 - (rows[0].length >> 1);
  // Open, the hasp has gone with the lid: what is left sits on the box.
  s.rows(x, open ? SEAM + 5 : look === 'iron' ? SEAM - 3 : SEAM - 4, look === 'iron' && open ? rows.slice(4) : rows, look === 'wooden' ? IRON_KEY : LOCK_KEY);
}

/** What is heaped in the open box: coins and embers, with a few things standing out of the better ones. */
function heap(s: Sheet, look: ChestLook): void {
  // The box's far wall, lit from below, over its mouth.
  const f = MAKE[look].field;
  for (let y = SEAM - 6; y <= SEAM + 1; y++) for (let x = X0 + 2; x <= X1 - 2; x++) s.tone(x, y, f, 1 + (y - SEAM + 6) * 0.45 - Math.abs(x - 32) / 26);
  const key: Record<string, RGB> = { k: INK };
  [...'abcdefg'].forEach((c, i) => { key[c] = R.gold[i]; key[c.toUpperCase()] = R.iron[i]; });
  key.r = R.lacquer[4]; key.q = R.lacquer[6]; key.m = R.gem[3]; key.n = R.gem[5];
  if (look !== 'wooden') s.rows(43, SEAM - 13, ['..kkk....', '.kgfdk...', '..kek....', '.kGEk....', 'kkGEkk...', 'kfeddck..', '.kGEk....', '.kGEk....', '.kGEk....'], key); // a sword's hilt
  if (look === 'gilded' || look === 'hoard') s.rows(12, SEAM - 11, ['kkkkkkkkk', 'kgfeeddck', 'kfeqreddk', '.kfeddck.', '..keddk..', '...kdk...', '...kdk...', '..kfdck..'], key); // a cup
  if (look === 'hoard') s.rows(26, SEAM - 14, ['..k...k...k..', '.kgk.kgk.kfk.', 'kfgkkfgkkfekk', 'kffnfffrfeenk', 'kfeeeddddddck', '.kkkkkkkkkkk.'], key); // a crown
  // The heap's top line, then coins: each a lit cap over a dark edge.
  const tall = { wooden: 3, iron: 4, gilded: 6, hoard: 7 }[look];
  for (let x = X0 + 2; x <= X1 - 2; x++) {
    const u = (x - 32) / 27, top = Math.round(SEAM - tall * (1 - u * u) - (hash(x >> 2, 3) > 0.55 ? 1 : 0));
    for (let y = top; y <= SEAM + 1; y++) {
      const a = (x + (y >> 1) * 2 + Math.floor(hash(y >> 1, 5) * 4)) % 5, cap = y % 2 === 0;
      s.tone(x, y, R.gold, y === top ? 6 : a === 4 ? 2 : cap ? (a === 0 ? 6 : 5) : 3.4 - (a > 2 ? 1 : 0));
    }
  }
  for (const [x, y] of [[20, 0], [27, -2], [38, -2], [48, 0]]) if (look !== 'wooden') s.rows(x, SEAM + y - 1, ['.n.', 'nmm', '.m.'], x % 2 ? key : { n: R.lacquer[6], m: R.lacquer[4] });
}

export interface ChestArt { shut: HTMLCanvasElement; open: HTMLCanvasElement; lid: HTMLCanvasElement; under: HTMLCanvasElement }
const made = new Map<ChestLook, ChestArt>();
const over = (a: Sheet, b: Sheet): Sheet => {
  for (let i = 0; i < a.d.length; i += 4) if (b.d[i + 3]) { a.d[i] = b.d[i]; a.d[i + 1] = b.d[i + 1]; a.d[i + 2] = b.d[i + 2]; a.d[i + 3] = b.d[i + 3]; }
  return a;
};
/** A chest shut, open (its lid gone, what it holds in sight) and the lid by itself, from outside and from under. */
export function chestArt(look: ChestLook): ChestArt {
  let a = made.get(look);
  if (a) return a;
  const l = lid(look), b = box(look);
  const shut = over(over(new Sheet(CHEST_W, CHEST_H), b), l);
  lock(shut, look, false);
  const inside = new Sheet(CHEST_W, CHEST_H);
  heap(inside, look);
  inside.outline();
  const open = over(inside, b);
  lock(open, look, true);
  // From under: the arch's hollow, upside down.
  const under = new Sheet(CHEST_W, SEAM + 4);
  for (let y = 0; y < under.h; y++) for (let x = 0; x < CHEST_W; x++) {
    if (!l.has(x, SEAM + 3 - y)) continue;
    const rim = !l.has(x - 3, SEAM + 3 - y) || !l.has(x + 3, SEAM + 3 - y) || y < 8;
    under.tone(x, y, rim ? MAKE[look].metal : MAKE[look].field, rim ? 3 : 0.6 + (y % 6 === 0 ? 0 : 0.7));
  }
  under.outline();
  const face = new Sheet(CHEST_W, SEAM + 4);
  face.d.set(l.d.subarray(0, face.d.length));
  a = { shut: shut.canvas(), open: open.canvas(), lid: face.canvas(), under: under.canvas() };
  made.set(look, a);
  return a;
}

// ---------------------------------------------------------------- the vault

/** The row the chest's feet are on, on the reward screen's drawing grid. */
export const VAULT_FLOOR = 114;
const WALL_FOOT = 98;
/** The candles' flames: where the vault's own light comes from. */
const FLAMES = [{ x: 14, y: 84 }, { x: 20, y: 90 }, { x: 112, y: 80 }] as const;

/** The vault's colours before any light: a coursed wall, a flagged floor, and what stands against the wall. */
function vaultBase(w: number, h: number): Sheet {
  const s = new Sheet(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (y < WALL_FOOT) {
      // Blocks of uneven length, nine rows a course, some worn at a corner.
      const c = Math.floor((y + 1) / 9), v = (y + 1) % 9, sh = Math.floor(hash(c, 11) * 17);
      const k = Math.floor((x + sh) / 17), long = hash(k, c) > 0.55, u = (x + sh) % 17, half = !long && u >= 8, uu = long ? u : u % 8;
      const id = hash(k * 2 + (half ? 1 : 0), c + 40);
      if (v === 0 || uu === 0) { s.tone(x, y, R.stone, 1); continue; }
      const t = 3.2 + (id - 0.5) * 1.5 + (v === 1 ? 1 : v === 8 ? -1 : 0) + (uu === 1 ? 0.5 : 0) + (hash(x >> 1, y) > 0.86 ? -0.9 : hash(x, y >> 1) > 0.93 ? 0.8 : 0);
      s.tone(x, y, R.stone, t);
    } else {
      // Flags in rows that grow towards you, their joins running to a point behind the chest.
      const q = y - WALL_FOOT, row = q < 4 ? 0 : q < 10 ? 1 : q < 18 ? 2 : 3, top = [0, 4, 10, 18][row], deep = 1 + q * 0.035;
      const X = (x - w / 2) / deep + 400 + row * 9, u = X % 19, id = hash(Math.floor(X / 19), row + 3);
      if (q === top || u < 1 / deep) { s.tone(x, y, R.stone, 1); continue; }
      const crack = id > 0.8 && Math.abs(u - 6 - (q - top) * 0.8 - (hash(q, 2) > 0.5 ? 1 : 0)) < 0.6;
      s.tone(x, y, R.stone, 4 + (id - 0.5) * 1.4 + (q === top + 1 ? 1 : 0) - (crack ? 2.4 : 0) - (hash(x >> 1, y) > 0.87 ? 0.9 : 0));
    }
  }
  // The wall's own shadow on the floor, and a skirting stone.
  for (let x = 0; x < w; x++) { s.tone(x, WALL_FOOT - 1, R.stone, 0); s.tone(x, WALL_FOOT, R.stone, 0); s.tone(x, WALL_FOOT - 2, R.stone, 2); s.tone(x, WALL_FOOT - 3, R.stone, 5); }
  return s;
}

/** The pots, candles and a sack along the wall, on their own layer so they keep an ink edge. */
function vaultThings(w: number, h: number): Sheet {
  const s = new Sheet(w, h);
  const pot = (cx: number, foot: number, tall: number, wide: number, r: RGB[], band: boolean): void => {
    for (let j = 0; j < tall; j++) {
      const u = j / (tall - 1), neck = u < 0.12 ? 0.62 : u < 0.22 ? 0.46 : 0.46 + 0.54 * Math.sin(Math.min(1, (u - 0.2) / 0.8) * Math.PI * 0.78) ** 0.8;
      const half = Math.max(2, Math.round((wide / 2) * neck));
      for (let i = -half; i <= half; i++) s.tone(cx + i, foot - tall + 1 + j, band && Math.abs(u - 0.5) < 0.09 ? R.bone : r, 3.6 - (i / half) * 1.6 - u * 0.8 + (i === -half + 2 ? 1.4 : 0) + (j === 0 ? 1 : 0) - (hash(cx + i, j) > 0.9 ? 0.8 : 0));
    }
  };
  pot(104, 104, 20, 14, R.clay, true);
  pot(118, 108, 13, 13, R.gem, false);
  // A stool with candles on it, and one on the floor.
  for (let i = 0; i < 20; i++) for (let j = 0; j < 3; j++) s.tone(6 + i, 98 + j, R.wood, 5 - j * 1.4 - i * 0.06);
  for (const x of [8, 21]) for (let j = 0; j < 7; j++) for (let i = 0; i < 3; i++) s.tone(x + i, 101 + j, R.wood, 3.4 - i);
  const candle = (x: number, y0: number, y1: number): void => {
    for (let y = y0; y <= y1; y++) for (let i = -2; i <= 1; i++) if (y > y0 || i > -2) s.tone(x + i, y, R.bone, 5.6 - (i + 2) * 0.9 - (y - y0) * 0.08);
    s.tone(x - 3, y1 - 1, R.bone, 4); s.tone(x + 2, y1, R.bone, 3); s.tone(x + 1, y0 + 2, R.bone, 5); s.tone(x + 2, y0 + 3, R.bone, 4);
  };
  candle(14, 87, 97); candle(20, 93, 97);
  // The one on the right has a niche of its own: a stone bracket on the wall.
  for (let j = 0; j < 5; j++) for (let i = j; i < 13 - j; i++) s.tone(106 + i, 90 - 5 + j - 1, R.stone, 5 - j * 0.9 - i * 0.1);
  s.outline();
  s.tone(112, 83, R.bone, 5);
  return s;
}

let stage: { base: Sheet; things: Sheet } | null = null;
/** The vault lit: by its candles (`beat` 0 to 2, the flames' three sizes), and by the open chest in the piece's colour. */
function lightVault(w: number, h: number, beat: number, glow?: RGB): HTMLCanvasElement {
  if (stage?.base.w !== w || stage.base.h !== h) stage = { base: vaultBase(w, h), things: vaultThings(w, h) };
  const { base, things } = stage, out = new Sheet(w, h);
  const f = 1 + (beat - 1) * 0.07;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, front = things.has(x, y), src = front ? things.d : base.d;
    let warm = 0;
    for (const p of FLAMES) warm += Math.max(0, 1 - Math.hypot(x - p.x, (y - p.y) * 1.05) / ((p.y === 90 ? 34 : 60) * f)) ** 1.5 * (p.y === 90 ? 0.35 : 0.95);
    let shine = 0;
    if (glow) shine = Math.max(0, 1 - Math.hypot((x - w / 2) * 0.85, y - 84) / 66) ** 1.25 * 1.15;
    else warm += Math.max(0, 1 - Math.hypot((x - w / 2) * 0.8, y - 104) / 48) * 0.42;
    // Under the chest and just behind it, no light falls.
    const ex = (x - w / 2) / 34, ey = (y - VAULT_FLOOR - 1) / 5, under = ex * ex + ey * ey;
    const dark = y > WALL_FOOT && under < 1.25 ? clamp(under - 0.25, 0.12, 1) : 1;
    // Nothing reaches the picture's edge: the light gives out in a loose, stepped line before it.
    const edge = clamp(Math.min(x + 1, w - x) / 11) * clamp((y - 8) / 26) * clamp((h - y) / 9);
    const d = dither(x, y), total = (warm + shine) * dark * edge;
    const step = Math.floor(total * 9 + d) / 9;
    if (step <= 0.05 && !(dark < 1 && edge > 0.9)) continue;
    const cool: RGB = [0.24, 0.24, 0.36], g = glow ?? [255, 200, 120], share = shine / (warm + shine + 0.001);
    const v = clamp(step, 0, 1.25);
    const c = [0, 1, 2].map((k) => {
      const hot = [1.12, 0.86, 0.6][k] * (1 - share) + (0.45 + (0.95 * g[k]) / 255) * share;
      return src[i + k] * (cool[k] * (1 - clamp(v)) + hot * v);
    }) as RGB;
    out.set(x, y, c);
  }
  return out.canvas();
}

const vaults = new Map<string, HTMLCanvasElement>();
/** The vault at one beat of its candles; `glow` the piece's colour once the chest is open. */
export function vault(w: number, h: number, beat: number, glow?: string): HTMLCanvasElement {
  // The colours come and go with the pieces: keep the shut vault, and only the last open one.
  const key = `${w}x${h}:${beat}:${glow ?? ''}`;
  let c = vaults.get(key);
  if (!c) {
    if (glow) for (const k of vaults.keys()) if (!k.endsWith(':') && !k.endsWith(glow)) vaults.delete(k);
    vaults.set(key, c = lightVault(w, h, beat, glow ? rgb(glow) : undefined));
  }
  return c;
}

const FLAME = [['..a..', '..b..', '.abb.', '.bcb.', 'abcb.', '.bdb.', '..e..'], ['...a.', '..ab.', '..bb.', '.bcba', '.bccb', '.bdb.', '..e..'], ['.....', '..a..', '..b..', '.bcb.', '.bcb.', '.bdb.', '..e..']];
const FLAME_KEY: Record<string, string> = { a: '#e0502a', b: '#ff9440', c: '#ffd870', d: '#fff6c8', e: '#4a74c0' };
/** The three candle flames; `t` in ms (0 for a still picture). */
export function candleFlames(c: CanvasRenderingContext2D, t: number): void {
  FLAMES.forEach((p, k) => {
    const rows = FLAME[[0, 1, 0, 2][(Math.floor(t / 130) + k * 3 + Math.floor(t / 900)) % 4]];
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (FLAME_KEY[ch]) { c.fillStyle = FLAME_KEY[ch]; c.fillRect(p.x - 3 + i, p.y - 4 + j, 1, 1); } }));
  });
}

// ---------------------------------------------------------------- the light

/**
 * Light standing up out of (`cx`, `foot`): bright in the middle, giving out to the sides and the top in small steps, with
 * rays turning in it when `fan` is over 0. Drawn into its own picture a dozen times a second.
 */
export class Shaft {
  private cv = document.createElement('canvas');
  private key = '';
  /** Each pixel's angle and distance from the foot of the light, worked out once: they only change with its place. */
  private rays: { of: string; a: Float32Array; far: Float32Array } | null = null;
  draw(c: CanvasRenderingContext2D, o: { cx: number; foot: number; top: number; w: number; wide: number; col: string; grow: number; fan: number; t: number }): void {
    const { cx, foot, top, w } = o, h = foot - top, beat = Math.floor(o.t / 80);
    const key = [cx, foot, top, w, o.wide, o.col, Math.round(o.grow * 12), o.fan, beat].join();
    if (key !== this.key) {
      this.key = key;
      const s = new Sheet(w, h), col = rgb(o.col), up = (f: number): RGB => col.map((v) => Math.round(v + (255 - v) * f)) as RGB;
      const steps: [RGB, number][] = [[up(0), 34], [up(0.1), 66], [up(0.3), 104], [up(0.55), 146], [up(0.8), 190]];
      const breath = 1 + 0.05 * Math.sin(beat / 3.2);
      const of = [cx, w, h].join();
      if (o.fan && this.rays?.of !== of) {
        const r = this.rays = { of, a: new Float32Array(w * h), far: new Float32Array(w * h) };
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { r.a[y * w + x] = Math.atan2(h - y + 3, x + 0.5 - cx); r.far[y * w + x] = Math.hypot(x + 0.5 - cx, h - y); }
      }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const rise = (h - y) / h, dx = x + 0.5 - cx, half = o.wide * (0.85 + rise * 0.5) * o.grow * breath;
        const q = Math.abs(dx) / half;
        let v = q < 1 ? (1 - q * q) ** 1.2 * (0.95 - rise * 0.35) : 0;
        // Finer threads of light inside it, drifting.
        v *= 0.84 + 0.16 * Math.sin((dx / half) * 7 + beat / 6);
        if (o.fan && this.rays) {
          const a = this.rays.a[y * w + x], far = this.rays.far[y * w + x];
          v += o.fan * Math.max(0, Math.sin(a * 11 + beat * 0.07) * 0.7 + Math.sin(a * 7 - beat * 0.045) * 0.45 - 0.2) * clamp(1.05 - far / 74) * clamp(far / 14) * o.grow;
        }
        v *= clamp(y / (h * 0.34)) ** 0.8 * clamp(Math.min(x, w - 1 - x) / 8);
        const k = Math.floor(v * 5 + dither(x, y) - 0.35);
        if (k > 0) s.set(x, y, ...steps[Math.min(4, k - 1)]);
      }
      this.cv = s.canvas();
    }
    c.drawImage(this.cv, 0, top);
  }
}

// ---------------------------------------------------------------- the ground under a figure

const grounds = new Map<string, HTMLCanvasElement>();
/** How far the ground reaches over its line, and how tall its picture is. */
const G_OVER = 6;
const G_H = 15;
/** A patch of flagstones for figures to stand on, its near edge ragged; `y` is the line their feet are on. */
export function ground(c: CanvasRenderingContext2D, w: number, y: number, tint: string): void {
  const key = `${w}${tint}`;
  let cv = grounds.get(key);
  if (!cv) {
    const s = new Sheet(w, G_H), g = rgb(tint);
    for (let j = 0; j < G_H; j++) for (let x = 0; x < w; x++) {
      const e = 1 - ((x + 0.5 - w / 2) / (w / 2 - 2)) ** 2 - ((j - 6.5) / 7.6) ** 2 + (hash(x >> 2, j >> 1) - 0.5) * 0.16;
      if (e <= 0) continue;
      const row = j < 3 ? 0 : j < 8 ? 1 : 2, top = [0, 3, 8][row], X = (x - w / 2) / (1 + j * 0.05) + 200 + row * 7, u = X % 16;
      const id = hash(Math.floor(X / 16), row), join = u < 1 || j === top;
      const t = join ? 0.6 : 3 + (id - 0.5) * 1.4 + (j === top + 1 ? 1 : 0) - (hash(x >> 1, j) > 0.88 ? 0.8 : 0);
      const v = Math.floor(clamp(e * 1.9) * 6 + dither(x, j)) / 6;
      if (v <= 0) continue;
      const b = R.stone[Math.round(clamp(t, 0, 6))];
      s.set(x, j, b.map((n, k) => n * (0.25 + 0.75 * v) * (0.4 + (0.9 * g[k]) / 255)) as RGB);
    }
    grounds.set(key, cv = s.canvas());
  }
  c.drawImage(cv, 0, y - G_OVER);
}
