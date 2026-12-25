/**
 * Batch 18 step 1 (Steve, 23 Dec 2026: "Weird awkward environment details"): the boss door and the iron gates of the map
 * rooms. The door was an untextured box frame, a black panel and a flat red oval, the same in every place; the gates
 * were solid red bars.
 *
 * - The door: a stone arch in the place's own wall and coping textures (stepped top, wedge-cut arch stones, plinths, a
 *   fired urn on each pier), and two leaves in the place's own timber or plate with iron straps.
 * - The seal: a fired clay disc across both leaves, stamped with the place's mark. The mark glows red while the door is
 *   shut; when the door opens the disc breaks along a jagged line and each half swings away with its leaf.
 * - The gate: dark iron bars with spear points between rails, and a small seal with the same mark as its lock. Red is
 *   kept to the lock, the points and a line along the foot, so "shut" still reads at a glance.
 *
 * Everything is painted on the heroes' texel (TEXEL) and merged, so the door costs 7 draws (it was 10) and every gate
 * on the map one.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BRICK_REPEAT, PLACE_RAMP, TEXEL, WORLD_RAMP, nearestTex, worldMapped } from './kilnroom';

/**
 * Each place's mark, 15 px square: the left half with its middle column, mirrored. Shapes only, no letters. One picture
 * of what the place is: bottle kiln, bell, lens, frost star, anchor, sledge, vent plumes, screw press, pot, crown,
 * stacked ingots, chimney.
 */
const MARKS: Record<string, string> = {
  kiln: '.......# ......## ......## .....### .....### ....#### ....#### ...##### ..###### ..###### ..####.. ..###... ..###... ..###... ########',
  foundry: '.......# ......## .....### ....#### ....#### ....#### ....#### ...##### ...##### ..###### .####### ######## ........ ......## .......#',
  glarewell: '.......# .......# ..#..... ...#.### ...##### ..###... .##...## ##...### .##...## ..###... ...##### ...#.### ..#..... .......# .......#',
  coldmarrow: '.......# .....#.# ..#...## ..##...# .####..# ....##.# .#...### ######## .#...### ....##.# .####..# ..##...# ..#...## .....#.# .......#',
  wrackline: '......## .....##. .....##. ......## .......# ...##### ...##### .......# .......# #......# ##.....# ###....# .##....# ..###### ....####',
  hammerdeep: '..###### .####### .####### .####### .####### ..###### .......# ......## ......## ......## ......## ......## ......## .....### .....###',
  ashvents: '.......# .#....## ##.....# .##....# ..##..## .##..##. ##...##. .##...## ..##...# .##...## ........ ######## #......# ######## ........',
  pressworks: '.####### .####### ......## .......# ......## .......# ......## ..###### ..###### ........ ...##### ........ .####### .####### .##.....',
  crucible: '##...... .##..... .####### ..###### ..###### ..###### ..###### ...##### ...##### ....#### ........ .......# ......## ......## .......#',
  hoard: '.......# ......## #.....## ##...### ###..### ###.#### ######## ######## ######## ######## ........ ######## ##.##.## ######## ........',
  smeltery: '........ ....#### ....#### ...##### ...##### ........ ........ .###.### .###.### ####.### ####.### ........ ######## ######## ........',
  flue: '....#### ....#### .....#.. .....### .....#.. .....### ....##.. ....#### ....#... ....#### ....#... ...##### ...#.... ..###### ########',
};
const MARK = 15;
/** Whether mark pixel (x, y) is cut in, 0..14 from the top left. */
export function markAt(place: string, x: number, y: number): boolean {
  const rows = (MARKS[place] ?? MARKS.kiln).split(' ');
  return x >= 0 && y >= 0 && x < MARK && y < MARK && rows[y][x < 8 ? x : 14 - x] === '#';
}

const R = PLACE_RAMP, W = WORLD_RAMP;
/** Dark oak, and the same oak silvered by salt or frost. */
const OAK = ['#1c100a', '#2f1b10', '#472a18', '#623d24', '#7d5333', '#9a6c46'];
const GREY_OAK = ['#1a1716', '#2c2725', '#443d39', '#5e554e', '#7b7067', '#9c9085'];
/** What each place's leaves are made of: planks or riveted plates, and their ramp. */
const LEAF: Record<string, { ramp: string[]; plate?: boolean }> = {
  kiln: { ramp: OAK }, foundry: { ramp: [0, 0, 1, 1, 2, 4].map((i) => R.verdigris[i]), plate: true }, glarewell: { ramp: OAK }, coldmarrow: { ramp: GREY_OAK },
  wrackline: { ramp: GREY_OAK }, hammerdeep: { ramp: R.steel, plate: true }, ashvents: { ramp: GREY_OAK }, pressworks: { ramp: R.rust, plate: true },
  crucible: { ramp: R.slag, plate: true }, hoard: { ramp: R.gold.slice(0, 1).concat(R.rust.slice(1)), plate: true }, smeltery: { ramp: R.castiron, plate: true }, flue: { ramp: OAK },
};

const rng = (seed: number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
/** A colour ('#rrggbb') as one ImageData word (little-endian RGBA), kept once read. */
const WORDS = new Map<string, number>();
const word = (col: string): number => {
  let w = WORDS.get(col);
  if (w === undefined) { const v = parseInt(col.slice(1), 16); WORDS.set(col, (w = rgba(v >> 16, (v >> 8) & 255, v & 255, 255))); }
  return w;
};
const rgba = (r: number, g: number, b: number, a: number): number => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
/**
 * Two pictures painted together: the colour, and what glows (white on black). Each texel goes straight into a pixel
 * buffer, and `colour` and `light` make the canvases (batch 19 step 1a, cold start: a fillRect a texel cost ~80 ms of the go tap).
 */
function painter(w: number, h: number) {
  const col = new Uint32Array(w * h), lit = new Uint32Array(w * h).fill(rgba(0, 0, 0, 255));
  const fill = (to: Uint32Array, x: number, y: number, rw: number, rh: number, v: number) => {
    const x0 = Math.max(0, x), x1 = Math.min(w, x + rw);
    for (let j = Math.max(0, y); j < Math.min(h, y + rh); j++) for (let i = x0; i < x1; i++) to[j * w + i] = v;
  };
  const rect = (x: number, y: number, rw: number, rh: number, c: string) => fill(col, x, y, rw, rh, word(c));
  /** One texel at value `v` of a ramp, dithered between its two nearest steps. */
  const step = (x: number, y: number, ramp: string[], v: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    col[y * w + x] = word(ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v + BAYER[(y & 3) * 4 + (x & 3)])))]);
  };
  const glow = (x: number, y: number, rw: number, rh: number, a = 1) => { const v = Math.round(a * 255); fill(lit, x, y, rw, rh, rgba(v, v, v, 255)); };
  /** One texel in a colour that may be see-through (each part 0..255). */
  const dot = (x: number, y: number, r: number, g: number, b: number, a: number) => { col[y * w + x] = rgba(r, g, b, a); };
  const canvas = (px: Uint32Array) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(px.buffer as ArrayBuffer), w, h), 0, 0);
    return c;
  };
  return { rect, step, glow, dot, colour: () => canvas(col), light: () => canvas(lit) };
}
type Paint = ReturnType<typeof painter>;

/** A fired clay disc `d` texels wide at (x0, y0): a rolled rim, a pressed-in face lit from the top left, and the mark cut into it, glowing. */
function paintSeal(P: Paint, x0: number, y0: number, d: number, place: string) {
  const c = (d - 1) / 2, clay = W.clay, r = rng(d * 7 + 1), m0 = Math.round((d - MARK) / 2);
  P.rect(x0, y0, d, d, clay[1]); // the corners colour the disc's edge: dark, or a lamp close by burns it white
  for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) {
    const dx = x - c, dy = y - c, q = Math.hypot(dx, dy), lit = q ? -(dx * 0.6 + dy * 0.8) / q : 0;
    if (q > c + 0.6) continue;
    const rim = q > c - Math.max(2, d * 0.09);
    const lip = !rim && q > c - Math.max(3, d * 0.09 + 1);
    P.step(x0 + x, y0 + y, clay, (rim ? 3.3 + lit * 1.3 : lip ? 2.1 - lit * 1.2 : 2.7 + lit * (q / c) * 0.4) + (r() - 0.5) * 0.6);
  }
  for (let y = 0; y < MARK; y++) for (let x = 0; x < MARK; x++) {
    const X = x0 + m0 + x, Y = y0 + m0 + y;
    if (markAt(place, x, y)) { P.rect(X, Y, 1, 1, clay[0]); P.glow(X, Y, 1, 1); }
    // The cut's lower edge catches the light.
    else if (markAt(place, x, y - 1) || markAt(place, x - 1, y)) P.rect(X, Y, 1, 1, clay[4]);
  }
}

/** Remaps a geometry's uvs: `at` gives the texel (from the canvas's top left) of a vertex by its position and normal. */
function texels(g: THREE.BufferGeometry, w: number, h: number, at: (p: THREE.Vector3, n: THREE.Vector3) => [number, number]): THREE.BufferGeometry {
  const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, n = q.attributes.normal, uv = new Float32Array(p.count * 2);
  const vp = new THREE.Vector3(), vn = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const [x, y] = at(vp.fromBufferAttribute(p, i), vn.fromBufferAttribute(n, i)); uv[i * 2] = x / w; uv[i * 2 + 1] = 1 - y / h; }
  q.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return q;
}
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/* ---------- the door ---------- */
const LEAF_H = 3.12, SPRING = 2.45, RISE = 0.65, DEPTH = 0.5;
const SEAL_D = 38, SEAL_Y = 1.62, LEAF_T = 0.12, LEAF_Z = -0.08;
/** How far the leaves swing in (radians). */
const SWING = 1.35;

/** One leaf's canvas (the left one; the right is its mirror) with the seal beside it. */
function leafCanvas(place: string, lw: number, lh: number) {
  const P = painter(lw + 2 + SEAL_D, lh), r = rng(place.length * 131 + place.charCodeAt(0)), { ramp, plate } = LEAF[place] ?? LEAF.kiln, iron = R.iron;
  if (plate) {
    // Riveted plates, two across, half-lapped.
    const pw = Math.ceil(lw / 2), ph = 32;
    for (let j = 0; j * ph < lh; j++) for (let i = 0; i < 2; i++) {
      const lv = 2.4 + r() * 1.1;
      for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
        const X = i * pw + x, Y = j * ph + y; if (X >= lw || Y >= lh) continue;
        P.step(X, Y, ramp, x === pw - 1 || y === ph - 1 ? 0 : lv + (x === 0 || y === 0 ? 1 : 0) - (x === pw - 2 || y === ph - 2 ? 0.8 : 0) + (r() - 0.5) * 0.7);
      }
      for (const x of [3, pw - 5]) for (const y of [4, ph - 6]) if (j * ph + y + 1 < lh) { P.rect(i * pw + x, j * ph + y, 1, 1, ramp[ramp.length - 1]); P.rect(i * pw + x, j * ph + y + 1, 1, 1, ramp[0]); }
    }
  } else {
    // Planks of uneven width, with grain, knots and split feet.
    for (let x0 = 0; x0 < lw;) {
      const w = Math.min(lw - x0, 9 + ((r() * 5) | 0)), lv = 2 + r() * 1.1, grain = Array.from({ length: w }, () => (r() - 0.5) * 1.1);
      for (let y = 0; y < lh; y++) for (let x = 0; x < w; x++) P.step(x0 + x, y, ramp, x === w - 1 ? 0 : lv + grain[x] + (x === 0 ? 0.8 : 0) + (r() - 0.5) * 0.35 - (y > lh - 14 ? (y - lh + 14) * 0.08 : 0));
      if (r() < 0.6) { const kx = x0 + 3 + ((r() * (w - 6)) | 0), ky = (r() * lh) | 0; P.rect(kx, ky, 2, 3, ramp[0]); P.rect(kx, ky + 3, 2, 1, ramp[4]); }
      x0 += w;
    }
  }
  // Iron: a strap at the top, the middle and the foot, tapering to a forked end near the meeting edge, and an edge band.
  const line = (x: number, y: number, w: number, h: number) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P.step(x + i, y + j, iron, j === 0 ? 4 : j === h - 1 ? 0.6 : 2.2 + (r() - 0.5) * 0.9);
    P.rect(x, y + h, w, 1, ramp[0]); // its shadow on the boards
  };
  const rivet = (x: number, y: number) => { P.rect(x, y, 2, 2, iron[1]); P.rect(x, y, 1, 1, iron[5]); };
  for (const y of [Math.round(lh * 0.26), Math.round(lh * 0.5) - 4, Math.round(lh * 0.8)]) {
    line(0, y, lw - 16, 8);
    line(lw - 16, y - 2, 4, 5); line(lw - 16, y + 5, 4, 5); line(lw - 12, y - 4, 3, 4); line(lw - 12, y + 8, 3, 4);
    for (let x = 4; x < lw - 18; x += 11) rivet(x, y + 3);
  }
  for (let y = 0; y < lh; y++) for (let x = lw - 5; x < lw; x++) P.step(x, y, iron, x === lw - 5 ? 3.8 : x === lw - 1 ? 0 : 2 + (r() - 0.5) * 0.8);
  for (let y = 5; y < lh; y += 12) rivet(lw - 4, y);
  paintSeal(P, lw + 2, 0, SEAL_D, place);
  return P;
}

/** The disc's break: a jagged line from its top to its foot, x by y (units from its middle). The two halves share it. */
const BREAK = [[0.05, 1], [-0.07, 0.62], [0.06, 0.35], [-0.03, 0.1], [0.08, -0.18], [-0.06, -0.5], [0.03, -0.74], [-0.02, -1]];

function leafGeometry(side: -1 | 1, dw: number, lw: number, lh: number): THREE.BufferGeometry {
  // The leaf's origin is its hinge: it runs from x 0 to its meeting edge at -side * dw.
  const cw = lw + 2 + SEAL_D, clayAt: [number, number] = [lw + 2.5, 0.5];
  const board = texels(box(dw, LEAF_H, LEAF_T, (-side * dw) / 2, LEAF_H / 2, 0), cw, lh, (p, n) => {
    const x = Math.min(lw - 0.01, (Math.abs(p.x) / dw) * lw), y = (1 - p.y / LEAF_H) * lh;
    return Math.abs(n.z) > 0.5 ? [x, y] : [lw - 2, Math.abs(n.y) > 0.5 ? 4 : y];
  });
  const rad = (SEAL_D / 2) * TEXEL, half = new THREE.Shape();
  const brk = BREAK.map(([x, y]) => new THREE.Vector2(x * rad, y * rad * 0.999));
  const arc = Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI; return new THREE.Vector2(side * Math.sin(a) * rad, -Math.cos(a) * rad); });
  half.setFromPoints([...brk, ...arc]);
  const disc = texels(new THREE.ExtrudeGeometry(half, { depth: 0.09, bevelEnabled: false, curveSegments: 1 }), cw, lh, (p, n) => (n.z > 0.5 ? [lw + 2 + (p.x / rad + 1) * (SEAL_D / 2), (1 - p.y / rad) * (SEAL_D / 2)] : clayAt));
  disc.translate(-side * dw, SEAL_Y, LEAF_T / 2);
  return mergeGeometries([board, disc])!;
}

/** The arch's stonework: `wall` in the place's wall texture, `stone` in its coping. Opening `dw` either side of the middle. */
function archGeometry(dw: number): { wall: THREE.BufferGeometry; stone: THREE.BufferGeometry } {
  const out = dw + 0.5, mid = 1.2, low = 3.3, top = 3.74, rad = (dw * dw + RISE * RISE) / (2 * RISE), cy = SPRING + RISE - rad, half = Math.asin(dw / rad);
  const s = new THREE.Shape();
  s.moveTo(-out, 0); s.lineTo(-dw, 0); s.lineTo(-dw, SPRING);
  for (let i = 1; i <= 16; i++) { const a = -half + (i / 16) * 2 * half; s.lineTo(Math.sin(a) * rad, cy + Math.cos(a) * rad); }
  s.lineTo(dw, 0); s.lineTo(out, 0); s.lineTo(out, low); s.lineTo(mid, low); s.lineTo(mid, top); s.lineTo(-mid, top); s.lineTo(-mid, low); s.lineTo(-out, low); s.closePath();
  const bare = (g: THREE.BufferGeometry, tone: number) => {
    const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv');
    q.setAttribute('color', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 3).fill(tone), 3));
    return q;
  };
  const wall = bare(new THREE.ExtrudeGeometry(s, { depth: DEPTH, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -DEPTH / 2), 1);
  const r = rng(29), parts: THREE.BufferGeometry[] = [];
  const block = (w: number, h: number, d: number, x: number, y: number, z = 0) => parts.push(bare(box(w, h, d, x, y, z), 0.86 + r() * 0.22));
  // Arch stones, each its own wedge a little proud of the wall, the keystone prouder and longer.
  const N = 11;
  for (let i = 0; i < N; i++) {
    const key = i === (N - 1) / 2, a0 = -half + (i / N) * 2 * half , a1 = -half + ((i + 1) / N) * 2 * half, r0 = rad - (key ? 0.1 : 0), r1 = rad + (key ? 0.5 : 0.3 + (i % 2) * 0.05);
    const w = new THREE.Shape([[a0, r0], [a0, r1], [a1, r1], [a1, r0]].map(([a, q]) => new THREE.Vector2(Math.sin(a) * q, cy + Math.cos(a) * q)));
    parts.push(bare(new THREE.ExtrudeGeometry(w, { depth: DEPTH + (key ? 0.26 : 0.11), bevelEnabled: false }).translate(0, 0, -DEPTH / 2), key ? 1.12 : 0.82 + r() * 0.24));
  }
  for (const sx of [-1, 1]) {
    // Corner stones up each side of the opening, long and short by turns; a plinth below, a springing stone above.
    for (let k = 0; k < 6; k++) block(k % 2 ? 0.26 : 0.4, 0.3, DEPTH + 0.08, sx * (dw + (k % 2 ? 0.12 : 0.19)), 0.5 + k * 0.32);
    block(0.66, 0.34, DEPTH + 0.22, sx * (dw + 0.27), 0.17);
    block(0.6, 0.16, DEPTH + 0.18, sx * (dw + 0.25), SPRING - 0.03);
    block(out - mid + 0.12, 0.17, DEPTH + 0.2, sx * ((out + mid) / 2 + 0.05), low + 0.08);
    // A fired urn on each pier.
    const urn = new THREE.LatheGeometry([[0, 0], [0.12, 0], [0.08, 0.07], [0.19, 0.2], [0.21, 0.31], [0.12, 0.42], [0.16, 0.48], [0, 0.48]].map(([x, y]) => new THREE.Vector2(x, y)), 8);
    parts.push(bare(urn.translate(sx * (out - 0.24), low + 0.16, 0), 0.95));
  }
  block(2 * mid + 0.24, 0.2, DEPTH + 0.24, 0, top + 0.09);
  return { wall, stone: mergeGeometries(parts)! };
}

/**
 * The light of the room beyond, in dithered bands: white-gold at the floor to deep orange at the top (the first 80 rows),
 * then what spills over the sill, thinning out toward the heroes. The wall stops short of the arch's top (this
 * camera looks down through it), or its upper corners would show over the shoulders.
 */
const BEYOND = { w: 64, wall: 80, spill: 48, back: 0.7, out: 1.0, h: 2.7 };
function beyondCanvas(): HTMLCanvasElement {
  const { w, wall, spill } = BEYOND, P = painter(w, wall + spill), ramp = ['#a83e0a', '#c8500e', '#e87a24', '#ffb24a', '#ffd584', '#fff2c4'];
  for (let y = 0; y < wall; y++) for (let x = 0; x < w; x++) P.step(x, y, ramp, (y / (wall - 1)) * 5.4 - Math.abs(x - 31.5) * 0.02);
  const part = (v: number) => Math.round(v ** (1 / 2.2) * 255), lit = ramp.map((h) => { const c = new THREE.Color(h); return [part(c.r), part(c.g), part(c.b)] as const; });
  for (let y = 0; y < spill; y++) for (let x = 0; x < w; x++) {
    // Narrows a little and fades in steps.
    const f = y / spill, side = Math.max(0, Math.abs(x - 31.5) / 32 - (0.95 - f * 0.25)) * 5, v = Math.max(0, 1 - f - side) * 0.75;
    const [r, g, b] = lit[Math.max(3, Math.min(5, Math.floor(v * 5 + BAYER[(y & 3) * 4 + (x & 3)])))];
    P.dot(x, wall + y, r, g, b, Math.round((Math.floor(v * 6 + BAYER[(y & 3) * 4 + (x & 3)]) / 6) * 255));
  }
  return P.colour();
}
/** The light's two faces: an upright one `back` behind the arch and one on the floor from there to `out` before it. */
function beyondGeometry(dw: number): THREE.BufferGeometry {
  const { w, wall, spill, back, out, h } = BEYOND, H = wall + spill;
  const up = texels(new THREE.PlaneGeometry(2 * dw, h).translate(0, h / 2, -back), w, H, (p) => [(p.x / (2 * dw) + 0.5) * w, (1 - p.y / h) * wall]);
  const floor = texels(new THREE.PlaneGeometry(2 * dw, back + out).rotateX(-Math.PI / 2).translate(0, 0.012, (out - back) / 2), w, H, (p) => [(p.x / (2 * dw) + 0.5) * w, wall + ((p.z + back) / (back + out)) * spill]);
  return mergeGeometries([up, floor])!;
}

export interface BossDoor {
  group: THREE.Group;
  /** `open` 0 (shut, sealed) to 1 (leaves back, light through the arch). */
  set(open: number, t: number): void;
}

/** The boss door, its foot at the group's origin, facing +z. `dw`: half the opening. `walls`: the place's wall and coping textures. */
export function buildBossDoor(o: { place: string; dw: number; walls: { wall: THREE.Texture | null; cap: THREE.Texture | null }; bad: THREE.Color; saver: boolean }): BossDoor {
  const group = new THREE.Group(), { dw } = o;
  const arch = archGeometry(dw);
  const masonry = (map: THREE.Texture | null) => {
    const m = new THREE.MeshStandardMaterial({ color: '#dcd6d0', roughness: 0.92, vertexColors: true });
    return map ? worldMapped(m, map, BRICK_REPEAT) : m;
  };
  for (const [g, map] of [[arch.wall, o.walls.wall], [arch.stone, o.walls.cap]] as const) {
    const mesh = new THREE.Mesh(g, masonry(map)); mesh.castShadow = !o.saver; mesh.receiveShadow = true; group.add(mesh);
  }
  const lw = Math.round(dw / TEXEL), lh = Math.round(LEAF_H / TEXEL), P = leafCanvas(o.place, lw, lh);
  const leafMat = new THREE.MeshStandardMaterial({ map: nearestTex(P.colour()), roughness: 0.8, metalness: 0.05, emissive: o.bad, emissiveMap: nearestTex(P.light()) });
  // Swung back, a leaf ends behind the light, where this high camera would see its top over the arch: drawn only to there.
  leafMat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vBack;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBack = (mat3(modelMatrix) * position).z;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBack;').replace('#include <map_fragment>', `if (vBack < ${(LEAF_Z * -1 - BEYOND.back).toFixed(3)}) discard;\n#include <map_fragment>`);
  };
  leafMat.customProgramCacheKey = () => 'bossDoorLeaf';
  const leaves = ([-1, 1] as const).map((side) => {
    const m = new THREE.Mesh(leafGeometry(side, dw, lw, lh), leafMat); m.position.set(side * dw, 0, LEAF_Z); m.receiveShadow = true; group.add(m);
    return { m, side };
  });
  const lightMat = new THREE.MeshBasicMaterial({ map: nearestTex(beyondCanvas()), transparent: true, depthWrite: false, opacity: 0, fog: false });
  const light = new THREE.Mesh(beyondGeometry(dw), lightMat); light.visible = false; group.add(light);
  return {
    group,
    set(open, t) {
      const k = open * open * (3 - 2 * open);
      for (const { m, side } of leaves) m.rotation.y = -side * SWING * k;
      leafMat.emissiveIntensity = (1 - open) * (1.15 + 0.15 * Math.sin(t * 2.2));
      light.visible = open > 0.01; lightMat.opacity = Math.min(1, open * 1.6) * (0.9 + 0.1 * Math.sin(t * 3));
    },
  };
}

/* ---------- the gates ---------- */
/** How tall a gate stands, points and all (units). */
export const GATE_H = 1.4;
const LOCK_D = 25;

/** One gate `w` wide, its foot at y 0, facing z both ways, and its material (`emissiveIntensity` sets how red it burns). */
export function gateParts(place: string, w: number, bad: THREE.Color): { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial } {
  const len = Math.round(w / TEXEL), CW = len + 32, CH = 64, P = painter(CW, CH), iron = R.iron, r = rng(41);
  // Three bars (6 px wide) side by side at x 0, 8, 16; the rails from x 26 (8 px tall); the lock under them.
  for (let b = 0; b < 3; b++) for (let y = 0; y < CH; y++) for (let x = 0; x < 6; x++) P.step(b * 8 + x, y, iron, [3.6, 2.7, 2, 1.6, 1, 0.3][x] + (r() - 0.5) * 0.8);
  for (let k = 0; k < 2; k++) for (let y = 0; y < 8; y++) for (let x = 0; x < len; x++) P.step(26 + x, k * 10 + y, iron, [4, 2.9, 2.3, 2.2, 2, 1.7, 1, 0.2][y] + (r() - 0.5) * 0.7);
  const n = Math.max(4, 2 * Math.round(w / 0.56)), at = (b: number) => ((b + 0.5) / n - 0.5) * (w - 0.06);
  for (let b = 0; b < n; b++) for (let k = 0; k < 2; k++) { const x = 26 + Math.round((at(b) / w + 0.5) * len); P.rect(x - 1, k * 10 + 3, 2, 2, iron[0]); P.rect(x - 1, k * 10 + 2, 2, 1, iron[5]); }
  P.glow(26, 16, len, 2, 0.8); // the second rail is the foot's: its lower edge burns
  paintSeal(P, 26, 22, LOCK_D, place);
  const HOT: [number, number] = [26 + LOCK_D + 6, 26], PLATE: [number, number] = [26 + LOCK_D + 6, 40];
  P.rect(HOT[0] - 3, HOT[1] - 3, 6, 6, iron[1]); P.glow(HOT[0] - 3, HOT[1] - 3, 6, 6, 0.75); P.rect(PLATE[0] - 3, PLATE[1] - 3, 6, 6, iron[2]);
  const parts: THREE.BufferGeometry[] = [];
  const BAR = 0.13, topY = 1.08;
  for (let b = 0; b < n; b++) {
    parts.push(texels(box(BAR, 1.22, BAR, at(b), 0.61, 0), CW, CH, (p, nn) => [(b % 3) * 8 + (Math.abs(nn.x) > 0.5 ? (p.z > 0 ? 6 : 0) : p.x > at(b) ? 6 : 0), 58 - p.y / TEXEL]));
    // A spear point: a four-sided cone, its flats to the front.
    parts.push(texels(new THREE.ConeGeometry(0.12, GATE_H - 1.2, 4).rotateY(Math.PI / 4).translate(at(b), 1.2 + (GATE_H - 1.2) / 2, 0), CW, CH, () => HOT));
  }
  [topY, 0.14].forEach((y, k) => parts.push(texels(box(w, 8 * TEXEL, 0.18, 0, y, 0), CW, CH, (p, nn) => [26 + (p.x / w + 0.5) * len, k * 10 + (Math.abs(nn.y) > 0.5 ? 1 : p.y > y ? 0 : 8)])));
  // The lock: an iron plate across the middle bars and a clay seal on each face.
  const ly = 0.64, ld = LOCK_D * TEXEL;
  parts.push(texels(box(ld + 0.1, ld + 0.1, 0.2, 0, ly, 0), CW, CH, () => PLATE));
  for (const f of [1, -1]) {
    const disc = new THREE.CylinderGeometry(ld / 2, ld / 2, 0.06, 20).rotateX(f * (Math.PI / 2));
    parts.push(texels(disc, CW, CH, (p, nn) => (Math.abs(nn.z) > 0.5 ? [26 + (((f * p.x) / ld) + 0.5) * LOCK_D, 22 + (0.5 - p.y / ld) * LOCK_D] : [26.5, 22.5])).translate(0, ly, f * 0.13));
  }
  const mat = new THREE.MeshStandardMaterial({ map: nearestTex(P.colour()), roughness: 0.6, metalness: 0.15, emissive: bad, emissiveMap: nearestTex(P.light()), emissiveIntensity: 0 });
  return { geo: mergeGeometries(parts)!, mat };
}
