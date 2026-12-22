/**
 * Batch 13 step 6a: the 3D look's own vents. Until now the 3D floor showed the 2D look's vent pictures (client/textures.ts
 * kilnVent, steamVent, lensVent, forgeVent, pressVent, fumaroleVent, slagVent, emberVent, tuyereVent, ashVent and the
 * Foundry's `vent` sheet), canvas gradients carried up by the floor bridge. These are the same vents redrawn as pixel art
 * in the "fired clay, one hand" rules (client/propart.ts: glaze ramps, light from the upper left, 1 px ink outline,
 * dithered glow), one function per place below. GameScene uses them only while the floor bridge runs (the 3D look); the
 * 2D look keeps its textures.ts pictures, unchanged, until Steve answers the sprite card (docs/design/sprites-2d.md).
 *
 * The flare vents are 26 art pixels across, one art pixel per bridge pixel (PROP_PX), the size the 2D picture had at
 * half scale (128 px at 0.5 = 64 world units). Each rests dim; GameScene brightens and swells it while its flare is up.
 */
import Phaser from 'phaser';
import { INK, Pix, R, add, type Ramp } from './propart';

const N = 26, C = 13, RIM = 10.5, POOL = 7.5;
/** The Foundry's dark teal water (the 2D steamVent's gradient as a ramp), darkest first. */
const TEAL: Ramp = ['#0a2a2e', '#124448', '#1f6e6a', '#2fa596', '#7fe0cc', '#bff6ea'];

type Px = (x: number, y: number) => void;
/** Polar coordinates of an art pixel's centre: d from the middle, a the angle, u/v the unit direction. */
function polar(x: number, y: number): { d: number; a: number; u: number; v: number } {
  const dx = x + 0.5 - C, dy = y + 0.5 - C, d = Math.hypot(dx, dy);
  return { d, a: Math.atan2(dy, dx), u: d ? dx / d : 0, v: d ? dy / d : 0 };
}
/** Light from the upper left on a ring: 0 (shadowed lower right) .. 1 (lit upper left). */
function lit(u: number, v: number): number { return Math.max(0, Math.min(1, 0.5 - 0.42 * u - 0.48 * v)); }
/** A small seeded hash, the same every load. */
function hash(x: number, y: number, s = 0): number { const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); }

/** The ring between POOL and RIM: `n` blocks (bricks, steel plates) with ink joints, or a plain band when n = 0. */
function ring(p: Pix, ramp: Ramp, lo: number, hi: number, n = 0, jag = 0): void {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const { d, a, u, v } = polar(x, y);
    const outer = RIM + (jag ? (hash(Math.round(a * 6), 3) - 0.5) * jag : 0);
    if (d <= POOL || d > outer) continue;
    const t = ((a / (Math.PI * 2)) * n + n) % 1;
    if (n && t > 0.84) { p.set(x, y, R.ink[1]); continue; }
    const blk = n ? Math.floor(((a / (Math.PI * 2)) * n + n) % n) : 0;
    const tone = lo + Math.floor(lit(u, v) * (hi - lo + 0.999)) - (n && blk % 2 ? 1 : 0);
    p.set(x, y, ramp[Math.max(0, Math.min(ramp.length - 1, tone))]);
  }
}
/** `n` rivets or studs round the middle of the ring. */
function studs(p: Pix, n: number, col: string, off = 0): void {
  for (let i = 0; i < n; i++) {
    const a = ((i + off) / n) * Math.PI * 2, r = (RIM + POOL) / 2;
    p.set(C - 0.5 + Math.cos(a) * r, C - 0.5 + Math.sin(a) * r, col);
  }
}
/** The pool inside the ring: `ramp` hottest at the middle (hi) down to lo at the edge, with a little grain. */
function pool(p: Pix, ramp: Ramp, lo: number, hi: number, grain = 0.6, cx = C, cy = C): void {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const { d } = polar(x, y);
    if (d > POOL) continue;
    const dd = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / POOL;
    const k = Math.max(0, 1 - dd) + (hash(x, y, 1) - 0.5) * grain * 0.5;
    p.set(x, y, ramp[Math.max(lo, Math.min(hi, lo + Math.floor(k * (hi - lo + 1))))]);
  }
}
/** Grate bars across the pool: 'v' upright every 3 px with one crossbar, '#' crossed every 4, '/' diagonal. */
function bars(p: Pix, kind: 'v' | '#' | '/', col: string): void {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (polar(x, y).d > POOL) continue;
    const on = kind === 'v' ? x % 3 === 1 || y === C : kind === '#' ? (x - 1) % 4 === 0 || (y - 1) % 4 === 0 : (x + y) % 4 === 0;
    if (on) p.set(x, y, col);
  }
}
/** Ink round the pool's edge and round the whole vent (rule 4). */
function inks(p: Pix, pooled = true): void {
  if (pooled) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const { d } = polar(x, y);
    if (d > POOL - 0.7 && d <= POOL) p.set(x, y, INK);
  }
  p.outline();
}
/** A dithered glow round the rim in the vent's own light (the 2D picture's softGlow, as pixels). */
function glow(p: Pix, col: string): void {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const { d } = polar(x, y);
    if (d > RIM + 1 && d <= RIM + 2.6 && (x + y) % 2 === 0 && !p.get(x, y)) p.set(x, y, col);
  }
}
/** Lumps (coal, crust plates) at the given art-pixel spots: a small shaded blob each. */
function lumps(p: Pix, spots: [number, number, number][], ramp: Ramp): void {
  for (const [cx, cy, r] of spots) p.ball(cx, cy, r, r * 0.8, ramp, 0, 2);
}
/** A short line of pixels (cracks, glints). */
function line(set: Px, x0: number, y0: number, x1: number, y1: number): void {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) set(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n));
}

/** The Kiln: a brick ring round an iron grate over coals. */
function kiln(): Pix {
  const p = new Pix(N, N);
  ring(p, R.clay, 0, 3, 12);
  pool(p, R.ember, 0, 4);
  bars(p, 'v', R.ink[1]);
  inks(p); glow(p, R.ember[1]);
  return p;
}
/** The Drowned Foundry: a riveted brass ring round an iron grate over dark teal water. */
function foundry(): Pix {
  const p = new Pix(N, N);
  ring(p, R.gold, 1, 4, 12);
  studs(p, 6, R.gold[4], 0.04);
  pool(p, TEAL, 0, 5);
  bars(p, 'v', '#141a1c');
  inks(p); glow(p, TEAL[2]);
  return p;
}
/** The Glarewell: a skylight lens in a dark stone ring with brass studs, cracked from a strike point, a glint upper left. */
function glarewell(): Pix {
  const p = new Pix(N, N);
  ring(p, R.ash, 0, 2);
  studs(p, 8, R.gold[3]);
  pool(p, R.frost, 2, 5, 0.3, C - 2.5, C - 2.5);
  const crack: Px = (x, y) => { if (polar(x, y).d < POOL - 0.6) p.set(x, y, R.slate[2]); };
  for (const [dx, dy] of [[-7, -4], [-2, -7], [5, -4], [5, 5], [-4, 6]]) line(crack, 15, 14, 15 + dx, 14 + dy);
  for (const [x, y] of [[8, 11], [8, 10], [9, 9], [10, 8], [11, 8]]) p.set(x, y, '#ffffff');
  inks(p); glow(p, R.gold[4]);
  return p;
}
/** The Hammerdeep: a forge hearth, riveted steel plates round a crossed grate over white-hot coals. */
function hammerdeep(): Pix {
  const p = new Pix(N, N);
  ring(p, R.iron, 1, 4, 10);
  studs(p, 10, R.iron[5], 0.45);
  pool(p, [R.ember[0], R.ember[1], R.ember[2], R.ember[3], R.gold[4], '#fffbe8'], 0, 5);
  bars(p, '#', '#16161c');
  inks(p); glow(p, R.gold[3]);
  return p;
}
/** The Pressworks: a press exhaust, a brass ring round a slotted steel plate glowing from below. */
function pressworks(): Pix {
  const p = new Pix(N, N);
  ring(p, R.gold, 1, 4);
  studs(p, 8, R.gold[4], 0.03);
  pool(p, R.iron, 0, 1, 0.2);
  for (const sx of [7, 11, 14, 18]) for (let y = 0; y < N; y++) {
    const { d } = polar(sx, y);
    if (d > POOL - 1.6) continue;
    const mid = Math.abs(y + 0.5 - C) < 3;
    p.set(sx, y, mid ? R.gold[4] : R.ember[3]);
  }
  inks(p); glow(p, R.gold[3]);
  return p;
}
/** The Ashvents: a little fumarole, a jagged cone of ash-grey rock round a dark throat with a red ember glow, ash flecks. */
function ashvents(): Pix {
  const p = new Pix(N, N);
  ring(p, R.ash, 1, 4, 0, 1.6);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const { d, a } = polar(x, y);
    if (d > POOL && d < RIM - 0.6 && Math.abs(((a * 9) / (Math.PI * 2) + 9.3) % 1 - 0.5) < 0.06) p.set(x, y, R.ash[0]);
  }
  pool(p, [R.ink[0], '#3a1410', R.ember[0], R.ember[1], R.ember[2], R.ember[3]], 0, 5, 0.3);
  for (const [x, y] of [[4, 8], [19, 5], [21, 17], [7, 20], [3, 14]]) p.set(x, y, R.ash[5]);
  inks(p); glow(p, R.ember[1]);
  return p;
}
/** The Crucible: a crust ring round a molten pool with floating crust plates. */
function crucible(): Pix {
  const p = new Pix(N, N);
  ring(p, R.clay, 0, 1, 0, 1.2);
  pool(p, [R.ember[1], R.ember[2], R.ember[3], R.gold[4], '#ffe8a0'], 0, 4);
  lumps(p, [[9.5, 10.5, 2.4], [16, 14, 2.6], [12, 17.5, 1.8], [17, 8.5, 1.5]], R.ash);
  inks(p); glow(p, R.ember[2]);
  return p;
}
/** The Strongroom (the Hoard): a ring of charred coal chunks round a bed of embers. */
function hoard(): Pix {
  const p = new Pix(N, N);
  pool(p, [R.ember[0], R.ember[1], R.ember[2], R.ember[3], R.gold[4]], 0, 4);
  const spots: [number, number, number][] = [];
  for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; spots.push([C + Math.cos(a) * 9, C + Math.sin(a) * 9, 1.8 + hash(i, 2) * 0.8]); }
  lumps(p, spots, R.ash);
  lumps(p, [[10.5, 11.5, 1.2], [15, 15, 1.2], [14, 8.5, 1]], R.ink);
  inks(p, false); glow(p, R.ember[1]);
  return p;
}
/** The Smeltery: a tuyere, a riveted iron ring round a diagonal grate over the white-hot blast. */
function smeltery(): Pix {
  const p = new Pix(N, N);
  ring(p, R.iron, 1, 3);
  studs(p, 12, R.gold[3]);
  pool(p, [R.ember[0], R.ember[2], R.ember[3], R.gold[4], '#fff4d0'], 0, 4);
  bars(p, '/', '#1a1616');
  inks(p); glow(p, R.gold[3]);
  return p;
}
/** The Flue: a dark brick ring round a bed of grey ash with embers glowing through. */
function flue(): Pix {
  const p = new Pix(N, N);
  ring(p, ['#2a0f0c', '#40180f', '#58261e', '#6a2e24', '#8a4434'], 1, 4, 12);
  pool(p, R.ash, 1, 3, 0.5);
  for (const [x, y, r] of [[10, 11, 2], [15.5, 14.5, 1.6], [12, 17, 1.2], [16, 9, 1]] as const) p.ball(x, y, r, r, R.ember, 2, 4);
  inks(p); glow(p, R.ember[1]);
  return p;
}

/** The Foundry's Maelra vents (her Temper grates, the 2D `vent` sheet): an iron rim round a grate, breathing in 4 frames. */
const MW = 48, MC = 24;
function maelraVent(): Pix[] {
  return [0.5, 0.75, 1, 0.7].map((heat) => {
    const p = new Pix(MW, MW);
    for (let y = 0; y < MW; y++) for (let x = 0; x < MW; x++) {
      const u = (x + 0.5 - MC) / 19.5, v = (y + 0.5 - MC) / 13.5, d = Math.hypot(u, v);
      if (d > 1) continue;
      const iu = (x + 0.5 - MC) / 15, iv = (y + 0.5 - MC) / 9.75, id = Math.hypot(iu, iv);
      if (id > 1) { p.set(x, y, R.iron[Math.max(0, Math.min(4, Math.round(2.2 - 1.6 * v - 0.8 * u)))]); continue; }
      if (x % 3 === 0) { p.set(x, y, R.ink[1]); continue; }
      const k = (1 - id) * (0.4 + 0.6 * heat) + (hash(x, y, 4) - 0.5) * 0.15;
      p.set(x, y, [R.ember[0], R.ember[1], R.ember[2], R.ember[3], R.gold[4], '#f6fbff'][Math.max(0, Math.min(5, Math.floor(k * 6.5)))]);
    }
    for (const [x, y] of [[MC - 17, MC - 3], [MC + 16, MC - 3], [MC - 11, MC + 9], [MC + 10, MC + 9]]) p.set(x, y, R.iron[5]);
    p.outline();
    return p;
  });
}

const PLACE_VENT: Record<string, () => Pix> = { kiln, foundry, glarewell, hammerdeep, pressworks, ashvents, crucible, hoard, smeltery, flue };

/** The 3D look's flare-vent texture for a place (every place without its own vent uses the Kiln's, as in 2D), drawn on first ask. */
export function ventTex3d(scene: Phaser.Scene, dungeonId: string): string {
  const id = PLACE_VENT[dungeonId] ? dungeonId : 'kiln';
  const key = 'pvVent_' + id;
  if (!scene.textures.exists(key)) add(scene, key, N, N, [PLACE_VENT[id]()]);
  return key;
}
/** Art pixels across a flare vent (the image is scaled by PROP_PX to world units). */
export const VENT3D_PX = N;

/** The 3D look's Maelra vent sheet (4 frames, MW art pixels across), drawn on first ask. */
export function maelraVentTex3d(scene: Phaser.Scene): string {
  const key = 'pvMaelraVent';
  if (!scene.textures.exists(key)) add(scene, key, MW, MW, maelraVent());
  return key;
}
export const MAELRA_VENT3D_PX = MW;
