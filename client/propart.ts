/**
 * Art for the 11 Dec 2026 features that went in on grey boxes: the Carry-the-ember brazier and its embers (top ten step 4),
 * the Sealed Jar (step 5), the Glass Heir's Mirror Shards and the Banked Queen's coals, Cold Floor frost and gold ring of
 * light (epic bosses step 4). Hand-drawn pixel art in the "fired clay, one hand" rules (docs/art/direction, the art
 * direction doc of 11 Dec): the glaze ramps of tools/kit/glaze.py (copied below), light from the upper left, a 1 px ink
 * outline round every standing thing, dithered contact shadows, fire only where there is fire.
 *
 * Every piece is drawn on the floor layer, so the floor bridge carries it into the 3D look with no extra draw call
 * (renderer.ts is untouched). The 3D camera looks down at the floor, which squashes anything drawn on it to
 * sin(pitch) of its height, so standing pieces are drawn taller by 1/sin(pitch) there (upright()) and read as standing.
 * One art pixel is one bridge pixel (2.5 world units over a 512 px bridge), so the pixels stay square and crisp.
 */
import Phaser from 'phaser';
import { HURT_CB } from './settings';
import { CARRY, carryFrames } from './carryart';

/** tools/kit/glaze.py RAMPS, darkest first. */
export const R = {
  ink: ['#140f12', '#241b1f'],
  ash: ['#2c2427', '#4a4044', '#6f6467', '#9b8f8c', '#c9bcb2', '#efe5d6'],
  clay: ['#2e1611', '#4f2417', '#7c3b22', '#a95a36', '#cf8253', '#ebb283'],
  ember: ['#5c1010', '#a3221b', '#e0502a', '#ff9440', '#ffd870'],
  gold: ['#3d2a10', '#6e4c1a', '#a8792c', '#ddb255', '#f6e19a'],
  lens: ['#1a1430', '#2e2558', '#4c3f98', '#8c7bff', '#b9aeff', '#e2dcff'],
  frost: ['#1c2830', '#33495a', '#577587', '#7f9fb2', '#a9c8d8', '#dcebf2'],
  slate: ['#121c21', '#1d2f37', '#2f4a55', '#46697a', '#6a8f9f', '#9dbcc8'],
  iron: ['#1a1c20', '#2e3238', '#464c55', '#646c76', '#8a929c', '#bcc2c8'],
} as const;
export type Ramp = readonly string[];
export const INK = R.ink[0];

/** World units per art pixel: one bridge pixel at today's bridge (2 * (560 + 80) / 512). */
export const PROP_PX = 2.5;

/** A small pixel canvas: set pixels, then an ink outline round the filled ones. */
export class Pix {
  readonly c: (string | null)[];
  constructor(readonly w: number, readonly h: number) { this.c = new Array(w * h).fill(null); }
  set(x: number, y: number, col: string | null): void {
    x = Math.round(x); y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.c[y * this.w + x] = col;
  }
  get(x: number, y: number): string | null { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.c[y * this.w + x] : null; }
  /** An ellipse shaded down `ramp` by light from the upper left (lo..hi: the ramp steps it may use). */
  ball(cx: number, cy: number, rx: number, ry: number, ramp: Ramp, lo = 0, hi = ramp.length - 1, keep?: (x: number, y: number) => boolean): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry, d = u * u + v * v;
        if (d > 1 || (keep && !keep(x, y))) continue;
        const z = Math.sqrt(Math.max(0, 1 - d));
        const lit = Math.max(0, -0.55 * u - 0.6 * v + 0.58 * z);
        this.set(x, y, ramp[Math.min(hi, lo + Math.floor(lit * (hi - lo + 0.999)))]);
      }
    }
  }
  /** 1 px ink round every filled pixel (the art direction's rule 4). */
  outline(col: string = INK): void {
    const add: number[] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.get(x, y)) continue;
      if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) add.push(y * this.w + x);
    }
    for (const i of add) this.c[i] = col;
  }
  /** A dithered contact shadow: every other pixel of an ellipse under what is already drawn. */
  shadow(cx: number, cy: number, rx: number, ry: number): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry;
      if (u * u + v * v <= 1 && (x + y) % 2 === 0 && !this.get(x, y)) this.set(x, y, R.ink[1]);
    }
  }
  paint(ctx: CanvasRenderingContext2D, ox = 0, alpha?: (x: number, y: number) => number): void {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const col = this.c[y * this.w + x];
      if (!col) continue;
      ctx.globalAlpha = alpha ? alpha(x, y) : 1;
      ctx.fillStyle = col;
      ctx.fillRect(ox + x, y, 1, 1);
    }
    ctx.globalAlpha = 1;
  }
}

/** Registers `frames` pixel frames side by side under `key` (frames '0'..), drawn with nearest filtering. */
export function add(scene: Phaser.Scene, key: string, w: number, h: number, frames: Pix[], alpha?: (x: number, y: number, f: number) => number): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w * frames.length, h);
  if (!tex) return;
  const ctx = tex.getContext();
  frames.forEach((p, f) => p.paint(ctx, f * w, alpha ? (x, y) => alpha(x, y, f) : undefined));
  frames.forEach((_, f) => tex.add(String(f), 0, f * w, 0, w, h));
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

/** The same for frames already drawn on canvases of their own (client/carryart.ts, shared with the 3D view). */
function addCanvases(scene: Phaser.Scene, key: string, w: number, h: number, frames: HTMLCanvasElement[]): void {
  const tex = scene.textures.createCanvas(key, w * frames.length, h);
  if (!tex) return;
  frames.forEach((c, f) => { tex.getContext().drawImage(c, f * w, 0); tex.add(String(f), 0, f * w, 0, w, h); });
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

/** A seeded pixel scatter, the same every load. */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/** The Sealed Jar: a fat glazed clay jar, a stamped clay band, a cord and a wax seal. Frame 0 sealed; 1 the broken base. */
function sealedJar(): Pix[] {
  const W = 26, H = 30;
  const jar = new Pix(W, H);
  // Body, shoulder and neck in the clay ramp, lit upper left.
  jar.ball(13, 18, 10.6, 10, R.clay, 1, 5);
  jar.ball(13, 8.5, 5.6, 3.2, R.clay, 1, 5);
  for (let y = 6; y <= 10; y++) for (let x = 9; x <= 16; x++) if (!jar.get(x, y)) jar.set(x, y, R.clay[x < 11 ? 4 : x < 14 ? 3 : 2]);
  // A rolled lip under the seal.
  for (let x = 8; x <= 17; x++) jar.set(x, 6, R.clay[x < 11 ? 5 : x < 15 ? 4 : 3]);
  // A darker glazed band round the belly with a row of stamped gold dots (the Court's mark).
  for (let x = 2; x <= 24; x++) {
    if (!jar.get(x, 19) || !jar.get(x, 21)) continue;
    jar.set(x, 19, R.clay[1]);
    jar.set(x, 20, x % 3 === 1 ? R.gold[3] : R.clay[2]);
    jar.set(x, 21, R.clay[1]);
  }
  // Glaze sheen on the lit shoulder, and a hot hairline crack (something in it glows).
  for (const [x, y] of [[7, 12], [6, 13], [8, 11], [5, 15], [9, 11]]) jar.set(x, y, R.clay[5]);
  for (const [x, y, c] of [[18, 13, 3], [19, 14, 2], [19, 15, 3], [20, 16, 2]]) jar.set(x, y, R.ember[c]);
  // The seal: red wax over the mouth, a drip down the neck, a brass stamp in it.
  jar.ball(13, 4, 5, 3, R.ember, 0, 2);
  jar.set(10, 3, R.ember[3]); jar.set(11, 2, R.ember[3]); jar.set(12, 2, R.ember[3]);
  jar.set(13, 4, R.gold[4]); jar.set(14, 4, R.gold[3]); jar.set(13, 3, R.gold[3]);
  jar.set(17, 6, R.ember[1]); jar.set(17, 7, R.ember[1]); jar.set(17, 8, R.ember[0]);
  // Cord round the neck with a tag.
  for (let x = 8; x <= 17; x++) jar.set(x, 10, x % 2 ? R.gold[2] : R.gold[3]);
  jar.set(18, 11, R.gold[2]); jar.set(19, 12, R.gold[3]); jar.set(19, 13, R.gold[2]); jar.set(20, 13, R.gold[1]);
  jar.outline();
  jar.shadow(13, 28.6, 11, 1.6);

  const broken = new Pix(W, H);
  // The base still stands, its top jagged; sherds lie round it.
  const top = (x: number) => 21 + ((x * 7) % 4);
  broken.ball(13, 22.5, 10, 6, R.clay, 1, 4, (x, y) => y >= top(x));
  for (let x = 3; x <= 23; x++) if (broken.get(x, top(x)) && broken.get(x, top(x) + 1)) broken.set(x, top(x), R.clay[0]);
  for (let x = 3; x <= 23; x++) if (broken.get(x, 25)) broken.set(x, 25, x % 3 === 1 ? R.gold[3] : R.clay[1]);
  const sherd = (x: number, y: number, a: string, b: string) => { broken.set(x, y, a); broken.set(x + 1, y, a); broken.set(x + 2, y, b); broken.set(x, y + 1, b); broken.set(x + 1, y + 1, b); };
  sherd(0, 26, R.clay[4], R.clay[2]); sherd(21, 27, R.clay[4], R.clay[2]); sherd(22, 18, R.clay[3], R.clay[1]);
  sherd(2, 17, R.ember[2], R.ember[1]); sherd(15, 15, R.clay[5], R.clay[3]); sherd(6, 14, R.clay[3], R.clay[2]);
  broken.outline();
  broken.shadow(13, 28.6, 11, 1.6);
  return [jar, broken];
}

/**
 * Variety V6 part 2: the Kiln run's side-room chest. A fired-clay coffer (the kiln's own ware, glazed on top), two iron
 * bands with rivets, a gold hasp. Frame 0 shut, frame 1 open: the lid tipped back, gold glinting inside.
 */
function kilnChest(): Pix[] {
  const W = 30, H = 28;
  const body = (p: Pix, top: number) => {
    // The box: lit from the upper left, so the left face is the light clay and the right the dark.
    for (let y = top; y <= 23; y++) for (let x = 3; x <= 26; x++) p.set(x, y, R.clay[x < 9 ? 4 : x < 21 ? 3 : 2]);
    for (let x = 3; x <= 26; x++) { p.set(x, top, R.clay[5]); p.set(x, 23, R.clay[1]); }
    // Kiln-fired speckle on the face.
    const r = rng(77);
    for (let k = 0; k < 14; k++) { const x = 4 + Math.floor(r() * 22), y = top + 2 + Math.floor(r() * (21 - top)); p.set(x, y, R.clay[r() < 0.5 ? 2 : 5]); }
    // Two iron bands down the front, riveted.
    for (const bx of [8, 21]) for (let y = top; y <= 23; y++) { p.set(bx, y, R.iron[3]); p.set(bx + 1, y, R.iron[2]); if ((y - top) % 4 === 2) p.set(bx, y, R.iron[5]); }
  };
  const shut = new Pix(W, H);
  body(shut, 13);
  // The lid: a glazed clay hump, lit on its upper left.
  shut.ball(14.5, 12, 12, 6, R.clay, 2, 5, (x, y) => y <= 13 && x >= 3 && x <= 26);
  for (const bx of [8, 21]) for (let y = 6; y <= 13; y++) if (shut.get(bx, y)) { shut.set(bx, y, R.iron[4]); shut.set(bx + 1, y, R.iron[2]); }
  for (let x = 3; x <= 26; x++) shut.set(x, 14, R.clay[1]);
  // The gold hasp.
  for (const [x, y, c] of [[14, 13, 4], [15, 13, 3], [14, 14, 3], [15, 14, 2], [14, 15, 3], [15, 15, 2], [14, 16, 2], [15, 16, 1]] as [number, number, number][]) shut.set(x, y, R.gold[c]);
  shut.outline();
  shut.shadow(14.5, 25.2, 13, 1.6);

  const open = new Pix(W, H);
  // The lid tipped back: a thin dark slab behind the box.
  for (let y = 2; y <= 9; y++) for (let x = 4; x <= 25; x++) open.set(x, y, R.clay[y < 4 ? 3 : 2]);
  for (const bx of [8, 21]) for (let y = 2; y <= 9; y++) open.set(bx, y, R.iron[2]);
  // Inside: dark, heaped with gold catching the light.
  for (let y = 10; y <= 13; y++) for (let x = 4; x <= 25; x++) open.set(x, y, R.ink[1]);
  open.ball(12, 12, 6, 2.6, R.gold, 1, 4);
  open.ball(18.5, 12.4, 5, 2.2, R.gold, 1, 4);
  open.set(11, 10, R.gold[4]); open.set(18, 11, R.gold[4]); open.set(15, 10, R.ember[4]);
  body(open, 14);
  open.outline();
  open.shadow(14.5, 25.2, 13, 1.6);
  return [shut, open];
}

/** The ember room's brazier: an iron bowl on three legs, ash in it. */
function brazier(): Pix {
  const W = 28, H = 24;
  const p = new Pix(W, H);
  // Legs first (behind the bowl), splayed.
  const leg = (x0: number, x1: number, y0: number, y1: number, col: string) => {
    for (let y = y0; y <= y1; y++) { const x = x0 + ((x1 - x0) * (y - y0)) / (y1 - y0); p.set(x, y, col); p.set(x + 1, y, R.iron[1]); }
  };
  leg(6, 3, 11, 21, R.iron[3]); leg(20, 23, 11, 21, R.iron[2]); leg(13, 13, 13, 22, R.iron[3]);
  p.set(2, 22, R.iron[2]); p.set(3, 22, R.iron[2]); p.set(23, 22, R.iron[1]); p.set(24, 22, R.iron[1]); p.set(12, 23, R.iron[2]); p.set(14, 23, R.iron[2]);
  // The bowl: the lower half of an iron ball, its open mouth an ellipse of ash.
  p.ball(14, 8, 12, 7, R.iron, 1, 5, (_x, y) => y >= 8);
  p.ball(14, 8, 11.5, 3, R.iron, 2, 5);
  p.ball(14, 8, 9.5, 2, R.ash, 0, 2);
  // A riveted brass band.
  for (let x = 3; x <= 25; x++) if (p.get(x, 11)) p.set(x, 11, x % 4 === 1 ? R.gold[4] : R.gold[2]);
  p.outline();
  p.shadow(14, 22.4, 13, 1.8);
  return p;
}

/** Fire in the brazier's bowl, three flicker frames (drawn with no outline: it is light). */
function flame(): Pix[] {
  const W = 16, H = 16;
  return [0, 1, 2].map((f) => {
    const p = new Pix(W, H);
    const r = rng(11 + f * 7);
    for (let y = 0; y < H; y++) {
      const t = y / (H - 1);
      const half = (1.5 + 6 * Math.pow(t, 0.8)) * (0.9 + 0.2 * r());
      const sway = Math.sin(t * 5 + f * 2.1) * (1 - t) * 1.6;
      for (let x = 0; x < W; x++) {
        const d = Math.abs(x + 0.5 - (8 + sway)) / half;
        if (d > 1) continue;
        const heat = (1 - d) * 0.6 + t * 0.6;
        p.set(x, y, R.ember[Math.min(4, Math.floor(heat * 4.2))]);
      }
    }
    return p;
  });
}

/** A loose ember (a coal you carry): a glowing lump with a dark crust, two frames (dim, bright). */
function ember(): Pix[] {
  return [0, 1].map((f) => {
    const p = new Pix(12, 10);
    p.ball(6, 5, 4.6, 3.6, R.ember, f, 4);
    p.set(3, 6, R.clay[1]); p.set(4, 7, R.clay[1]); p.set(8, 7, R.clay[0]); p.set(9, 5, R.clay[1]);
    p.outline(R.ink[1]);
    return p;
  });
}

/** The Banked Queen's banked coal, landed and about to hatch: dark crust, cracks that heat up (frames 0..2). */
function bankedCoal(): Pix[] {
  return [0, 1, 2].map((f) => {
    const p = new Pix(16, 12);
    p.ball(8, 6.5, 6.4, 4.4, R.ash, 0, 3);
    // Cracks of fire across the crust, more of them and hotter frame by frame.
    const cracks: [number, number][][] = [
      [[4, 5], [5, 6], [6, 6], [7, 7]],
      [[9, 4], [10, 5], [11, 5], [11, 6]],
      [[6, 8], [7, 8], [8, 9], [9, 8], [10, 8]],
    ];
    cracks.slice(0, f + 1).forEach((c) => c.forEach(([x, y]) => p.set(x, y, R.ember[Math.min(4, 2 + f)])));
    if (f === 2) { p.set(7, 6, R.ember[4]); p.set(8, 7, R.ember[3]); }
    // Frost on her coals' tops: they are the Queen's, banked cold.
    p.set(5, 3, R.frost[5]); p.set(6, 3, R.frost[4]); p.set(10, 3, R.frost[4]);
    p.outline();
    p.shadow(8, 10.6, 7, 1.2);
    return p;
  });
}

/** One Mirror Shard: a cluster of lens-violet glass spikes in a brass-rimmed stone foot, and a glint frame. */
function mirrorShard(): Pix[] {
  return [0, 1].map((f) => {
    const W = 18, H = 28;
    const p = new Pix(W, H);
    const spike = (bx: number, by: number, tx: number, ty: number, wid: number) => {
      for (let y = ty; y <= by; y++) {
        const t = (y - ty) / Math.max(1, by - ty);
        const cx = tx + (bx - tx) * t, hw = 0.5 + wid * t;
        for (let x = Math.floor(cx - hw); x <= Math.ceil(cx + hw); x++) {
          const u = (x + 0.5 - cx) / hw;
          if (Math.abs(u) > 1) continue;
          // A lit left face and a dark right face, a bright edge where they meet.
          p.set(x, y, R.lens[u < -0.2 ? 4 : u < 0.25 ? 5 : u < 0.6 ? 3 : 2]);
        }
      }
    };
    spike(9, 22, 8, 2, 3.4);
    spike(5, 23, 2, 9, 2.2);
    spike(13, 23, 16, 11, 2);
    // Stone foot with a brass rim.
    p.ball(9, 23.5, 7.5, 2.6, R.ash, 1, 3);
    for (let x = 2; x <= 16; x++) if (p.get(x, 22)) p.set(x, 22, x % 3 ? R.gold[3] : R.gold[2]);
    if (f === 1) { p.set(7, 6, '#ffffff'); p.set(7, 5, R.lens[5]); p.set(6, 6, R.lens[5]); p.set(8, 6, R.lens[5]); p.set(7, 7, R.lens[5]); p.set(3, 13, '#ffffff'); }
    p.outline();
    p.shadow(9, 26.2, 8, 1.4);
    return p;
  });
}

/** Cold Floor: a round patch of rime with frost ferns, `R` art pixels across its radius (flat, no outline). */
function frostPatch(rad: number): Pix {
  const N = rad * 2;
  const p = new Pix(N, N);
  const r = rng(77);
  // Rime: a ragged disc, densest in the middle, dithered toward the edge.
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + 0.5 - rad) / rad, v = (y + 0.5 - rad) / rad, d = Math.hypot(u, v);
    const edge = 0.86 + 0.12 * Math.sin(Math.atan2(v, u) * 7) * Math.cos(Math.atan2(v, u) * 3);
    if (d > edge) continue;
    const solid = d < edge * 0.7 || ((x + y) % 2 === 0 && d < edge * 0.9) || (x % 2 === 0 && y % 2 === 0);
    if (!solid) continue;
    p.set(x, y, R.frost[d < 0.35 ? 5 : d < 0.65 ? 4 : 3]);
  }
  // Frost ferns: six crystal spokes with side twigs, bright.
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 + 0.25;
    for (let s = 2; s < rad * 0.82; s++) {
      const x = rad + Math.cos(a) * s, y = rad + Math.sin(a) * s;
      p.set(x, y, '#ffffff');
      if (s % 4 === 0 && s < rad * 0.7) for (let t = 1; t <= 3; t++) {
        p.set(x + Math.cos(a + 0.9) * t, y + Math.sin(a + 0.9) * t, '#ffffff');
        p.set(x + Math.cos(a - 0.9) * t, y + Math.sin(a - 0.9) * t, R.frost[5]);
      }
    }
  }
  // Glints on the rime.
  for (let k = 0; k < rad * 2; k++) { const x = Math.floor(r() * N), y = Math.floor(r() * N); if (p.get(x, y)) p.set(x, y, '#ffffff'); }
  // A darker frost rim so the patch holds its edge on pale floors.
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (p.get(x, y) && (!p.get(x - 1, y) || !p.get(x + 1, y) || !p.get(x, y - 1) || !p.get(x, y + 1)) && Math.hypot(x - rad, y - rad) > rad * 0.6) p.set(x, y, R.frost[2]);
  return p;
}

/** Snuffed Out's gold ring: a pool of warm light with rays, flat; alpha falls off in dithered steps. */
function lightPool(rad: number): { p: Pix; alpha: (x: number, y: number) => number } {
  const N = rad * 2;
  const p = new Pix(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + 0.5 - rad) / rad, v = (y + 0.5 - rad) / rad, d = Math.hypot(u, v);
    if (d > 0.95) continue;
    const ang = Math.atan2(v, u), ray = Math.abs(Math.sin(ang * 6)) > 0.86 && d > 0.25;
    // Bands: bright core, then rings that thin out by dithering.
    if (d > 0.7 && (x + y) % 2) continue;
    if (d > 0.85 && (x % 2 || y % 2)) continue;
    p.set(x, y, ray ? R.gold[4] : R.gold[d < 0.3 ? 4 : d < 0.6 ? 3 : 2]);
  }
  return { p, alpha: (x, y) => { const d = Math.hypot((x + 0.5 - rad) / rad, (y + 0.5 - rad) / rad); return d < 0.3 ? 0.75 : d < 0.6 ? 0.55 : 0.42; } };
}

/**
 * Break the seals (top ten step 11 part 2): the Court Ward's circle on the floor round a seal, flat. A ring of the
 * Court's brass-dot stamps and twelve cold runes (crown and bar marks) in frost; the GameScene draws it brighter and
 * bigger as the seal's cast runs, so the floor shows how close its Ward is.
 */
function wardRune(rad: number): Pix {
  const N = rad * 2;
  const p = new Pix(N, N);
  const C = rad - 0.5;
  // Two thin rings, the outer one dotted like the Court's stamp ring.
  for (let k = 0; k < 160; k++) {
    const a = (k / 160) * Math.PI * 2;
    p.set(C + Math.cos(a) * (rad - 1.5), C + Math.sin(a) * (rad - 1.5), k % 8 < 5 ? R.frost[4] : null);
    p.set(C + Math.cos(a) * (rad - 7), C + Math.sin(a) * (rad - 7), R.frost[3]);
  }
  for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; p.set(C + Math.cos(a) * (rad - 4), C + Math.sin(a) * (rad - 4), k % 2 ? R.gold[3] : R.frost[5]); }
  // Twelve runes between the rings' inner edge and the middle: little crowns and bars, turned to face out.
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2, r0 = rad - 12, ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux;
    const at = (s: number, t: number, col: string) => p.set(C + ux * (r0 - s) + vx * t, C + uy * (r0 - s) + vy * t, col);
    if (k % 2) { for (let t = -2; t <= 2; t++) at(0, t, R.frost[4]); at(1, -2, R.frost[4]); at(1, 0, R.frost[5]); at(1, 2, R.frost[4]); at(2, 0, R.frost[5]); }
    else { for (let s2 = 0; s2 <= 3; s2++) at(s2, 0, R.frost[4]); at(1, -1, R.frost[3]); at(1, 1, R.frost[3]); }
  }
  return p;
}

// ------------------------------------------------------------------ the epic bosses' Fury moves and Crack (11 Dec)

/** A floor crack that splits out from under a Cracked boss: ink fissures with hot seams, sherds kicked up. Frames 0..2 grow. */
function crackDecal(): Pix[] {
  const N = 72, C = N / 2;
  const r = rng(4242);
  // Seven jagged branches, each a random walk out from the middle, with a fork part way.
  const walks: { pts: [number, number][]; w: number }[] = [];
  for (let k = 0; k < 7; k++) {
    let a = (k / 7) * Math.PI * 2 + r() * 0.5, x = C, y = C;
    const pts: [number, number][] = [];
    const len = 22 + r() * 12;
    for (let s = 0; s < len; s++) {
      a += (r() - 0.5) * 0.7;
      x += Math.cos(a); y += Math.sin(a);
      pts.push([x, y]);
      if (s === Math.floor(len * 0.45)) {
        let b = a + (r() < 0.5 ? 0.8 : -0.8), fx = x, fy = y;
        const fork: [number, number][] = [];
        for (let q = 0; q < len * 0.4; q++) { b += (r() - 0.5) * 0.6; fx += Math.cos(b); fy += Math.sin(b); fork.push([fx, fy]); }
        walks.push({ pts: fork, w: 0 });
      }
    }
    walks.push({ pts, w: 1 });
  }
  const sherds: [number, number, number][] = [];
  for (let k = 0; k < 12; k++) { const a = r() * Math.PI * 2, d = 8 + r() * 24; sherds.push([C + Math.cos(a) * d, C + Math.sin(a) * d, Math.floor(r() * 3)]); }
  return [0.45, 0.75, 1].map((grow, f) => {
    const p = new Pix(N, N);
    // A shallow crater where she stands: dithered dark clay.
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const d = Math.hypot(x + 0.5 - C, y + 0.5 - C);
      if (d < 7 * grow + 3 && (x + y) % 2 === 0) p.set(x, y, R.clay[1]);
    }
    for (const wk of walks) {
      const n = Math.floor(wk.pts.length * grow);
      wk.pts.slice(0, n).forEach(([x, y], s) => {
        const near = s < n * 0.6;
        // Ink lips round a seam that glows hot near the middle (2 px wide so it holds at phone size).
        for (const [ox, oy] of [[1, 0], [0, 1], [1, 1], [-1, 0], [0, -1]]) if (wk.w || ox >= 0 && oy >= 0) p.set(x + ox, y + oy, p.get(x + ox, y + oy) ?? (oy > 0 ? R.ink[1] : INK));
        p.set(x, y, near && wk.w ? R.ember[Math.min(4, 2 + f - (s > n * 0.3 ? 1 : 0))] : INK);
        if (wk.w && s < n * 0.3) p.set(x - 1, y, R.ember[1]);
      });
    }
    // Sherds of the floor's clay thrown up round the crack (more as it grows).
    sherds.slice(0, 4 + f * 4).forEach(([x, y, c]) => {
      p.set(x, y, R.clay[5 - c]); p.set(x + 1, y, R.clay[4 - c]); p.set(x, y + 1, R.clay[2]); p.set(x + 1, y + 1, INK);
    });
    return p;
  });
}

/** The Kiln Mother's Last Firing: a fired clay pot she lobs, its mouth still burning. */
function lobPot(): Pix {
  const p = new Pix(16, 18);
  p.ball(8, 10.5, 6.6, 6.2, R.clay, 1, 5);
  p.ball(8, 4.5, 3.6, 1.8, R.clay, 2, 5);
  p.ball(8, 3.6, 2.6, 1, R.ember, 2, 4);
  for (let x = 2; x <= 14; x++) if (p.get(x, 11)) p.set(x, 11, x % 3 ? R.clay[2] : R.gold[3]);
  p.set(9, 2, R.ember[4]); p.set(7, 1, R.ember[3]); p.set(8, 0, R.ember[2]);
  p.outline();
  return p;
}

/** A falling thing's shadow on the floor: a dithered ink ellipse. */
function dropShadow(): Pix {
  const p = new Pix(32, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) {
    const u = (x + 0.5 - 16) / 16, v = (y + 0.5 - 8) / 8, d = u * u + v * v;
    if (d > 1) continue;
    if (d < 0.45 || (x + y) % 2 === 0) p.set(x, y, d < 0.45 ? R.ink[1] : INK);
  }
  return p;
}

/** The Iron Uncle's anvil (Second Fall, Forge Fury): black iron, a horn, the face lit, the waist glowing from the forge. */
function anvil(): Pix {
  const W = 30, H = 20;
  const p = new Pix(W, H);
  // Face and horn.
  for (let x = 6; x <= 25; x++) for (let y = 2; y <= 6; y++) p.set(x, y, R.iron[y === 2 ? 5 : y < 5 ? 4 : 2]);
  for (let x = 0; x <= 6; x++) { const h = Math.round(1 + (x / 6) * 2.5); for (let y = 4 - Math.floor(h / 2); y <= 4 + Math.ceil(h / 2) - 1; y++) p.set(x, y, R.iron[y <= 3 ? 4 : 2]); }
  // Waist, glowing at the seam, and a wide foot.
  for (let y = 7; y <= 12; y++) { const hw = 5 - Math.min(2, y - 7) + Math.max(0, y - 10); for (let x = 16 - hw; x <= 16 + hw; x++) p.set(x, y, x < 15 ? R.iron[3] : R.iron[1]); }
  for (let x = 13; x <= 19; x++) p.set(x, 8, R.ember[x % 2 ? 2 : 3]);
  for (let y = 13; y <= 16; y++) for (let x = 8; x <= 24; x++) p.set(x, y, R.iron[y === 13 ? 3 : x < 12 ? 2 : 1]);
  p.set(10, 3, R.iron[5]); p.set(20, 3, '#ffffff');
  p.outline();
  p.shadow(16, 18.3, 12, 1.5);
  return p;
}

/** Cousin Stamp's die: a square iron punch block, brass rivets, its face hot from the press. */
function stampDie(): Pix {
  const W = 22, H = 22;
  const p = new Pix(W, H);
  for (let y = 1; y <= 15; y++) for (let x = 2; x <= 19; x++) p.set(x, y, R.iron[x < 5 ? 4 : x > 16 ? 1 : y < 4 ? 4 : 3]);
  for (let x = 2; x <= 19; x++) p.set(x, 1, R.iron[5]);
  for (const [x, y] of [[4, 4], [17, 4], [4, 12], [17, 12]]) { p.set(x, y, R.gold[4]); p.set(x + 1, y + 1, R.gold[2]); }
  // The struck face at the bottom, red hot.
  for (let y = 16; y <= 18; y++) for (let x = 3; x <= 18; x++) p.set(x, y, R.ember[y === 16 ? 3 : y === 17 ? 2 : 1]);
  p.outline();
  p.shadow(11, 20.5, 9, 1.2);
  return p;
}

/** A wind streak for the Dowager Bellows' Gust and Inhale: a curl at the head, a dithered tail (flat, faces right). */
function gustStreak(): Pix[] {
  return [0, 1, 2].map((f) => {
    const p = new Pix(30, 11);
    for (let x = 0; x < 23; x++) {
      const y = 4 + Math.round(Math.sin(x * 0.35 + f * 1.4) * 1.2);
      if (x < 9 && (x + f) % 2) continue;
      // Two pixels thick with an ink shadow under it, so it reads over a red mark too.
      p.set(x, y, R.ash[x < 9 ? 4 : 5]); p.set(x, y + 1, R.ash[x < 9 ? 3 : 4]);
      if (x >= 6) p.set(x, y + 2, R.ink[1]);
    }
    // The curl.
    for (const [x, y] of [[23, 4], [24, 3], [25, 2], [26, 2], [27, 3], [27, 4], [26, 5], [25, 5]]) { p.set(x, y, '#ffffff'); p.set(x, y + 1, p.get(x, y + 1) ?? R.ink[1]); }
    return p;
  });
}

/** Vents Flare: a clay vent ring in the floor round an iron grate, the fire under it heating frame by frame (flat). */
function ventGrate(): Pix[] {
  return [0, 1, 2].map((f) => {
    const N = 30, C = 15;
    const p = new Pix(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = (x + 0.5 - C) / 14, v = (y + 0.5 - C) / 10, d = Math.hypot(u, v);
      if (d > 1) continue;
      if (d > 0.72) p.set(x, y, R.clay[d > 0.9 ? 1 : v < 0 ? 4 : 2]);
      else {
        const bar = x % 4 === 0;
        const heat = f === 0 ? 0 : f === 1 ? 2 : d < 0.35 ? 4 : 3;
        p.set(x, y, bar ? R.iron[f === 2 ? 3 : 2] : R.ember[Math.max(0, heat - (d > 0.5 ? 1 : 0))]);
      }
    }
    return p;
  });
}

/** A streak of glare along a Glass Heir beam: a lens-violet diamond with a white core (flat, faces right). */
function glint(): Pix[] {
  return [0, 1].map((f) => {
    const p = new Pix(24, 7);
    for (let x = 0; x < 24; x++) {
      const hw = Math.round(3 * (1 - Math.abs(x - 12) / 12));
      for (let dy = -hw; dy <= hw; dy++) p.set(x, 3 + dy, Math.abs(dy) === hw ? R.lens[3] : Math.abs(dy) === 0 && x > 6 && x < 18 ? '#ffffff' : R.lens[5]);
    }
    if (f) { p.set(12, 0, '#ffffff'); p.set(12, 6, '#ffffff'); p.set(11, 3, R.gold[4]); }
    return p;
  });
}

/** Aunt Ebb's water rising (Tide Lane, Flood): slate-green rings round a swell, a foam crest that climbs frame by frame (flat). */
function swell(): Pix[] {
  return [0, 1, 2].map((f) => {
    const N = 40, C = 20;
    const p = new Pix(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const d = Math.hypot(x + 0.5 - C, (y + 0.5 - C) * 1.05) / C;
      if (d > 0.98) continue;
      const ring = (d * 6 - f * 0.6) % 1;
      if (d > 0.75 && (x + y) % 2) continue;
      p.set(x, y, ring < 0.18 ? R.slate[5] : R.slate[d < 0.4 ? 3 + (f > 1 ? 1 : 0) : d < 0.7 ? 2 : 1]);
    }
    // Foam on the crest: a broken white ring that tightens as the wave comes in.
    const fr = [0.8, 0.6, 0.4][f] * C;
    for (let k = 0; k < 64; k++) {
      if (k % 5 === 4) continue;
      const a = (k / 64) * Math.PI * 2;
      p.set(C + Math.cos(a) * fr, C + Math.sin(a) * fr, k % 3 ? R.ash[5] : '#ffffff');
    }
    return p;
  });
}

/** The Iron Uncle's Hammer Run: two scraped grooves in the floor with sparks (flat, faces right). */
function skid(): Pix {
  const p = new Pix(26, 10);
  for (let x = 0; x < 26; x++) {
    for (const y0 of [2, 7]) { p.set(x, y0, INK); p.set(x, y0 + 1, R.iron[2]); }
    if (x % 6 === 2) p.set(x, 5, R.ember[3]);
    if (x % 6 === 4) p.set(x, 4, R.ember[4]);
  }
  return p;
}

// ------------------------------------------------------------------ together-or-apart moves (TOGETHER, 11 Dec)

/**
 * The stack ring's rim (TOGETHER stack, every boss): a gold band stamped into the floor, ink on both edges, with eight
 * notches where the chevrons come in. Flat; `rad` art px is the ring's radius (34 = 85 world units at PROP_PX).
 */
function stackRim(rad: number): Pix {
  const N = rad * 2 + 2, C = rad + 0.5;
  const p = new Pix(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x + 0.5 - C, v = y + 0.5 - C, d = Math.hypot(u, v);
    if (d > rad || d < rad - 6) continue;
    const a = Math.atan2(v, u), notch = Math.abs(Math.sin(a * 4)) < 0.12;
    if (d > rad - 1 || d < rad - 5) p.set(x, y, INK);
    // Light from the upper left: the band is brighter on that side.
    else p.set(x, y, notch ? R.gold[4] : R.gold[-u - v > 0 ? 3 : 2]);
  }
  return p;
}

/** A gold chevron pointing right (rotated to point into the ring): 0 plain, 1 bright as the ring is about to land. */
function stackChevron(): Pix[] {
  return [0, 1].map((f) => {
    const p = new Pix(12, 13);
    for (let k = 0; k < 6; k++) for (let t = 0; t < 3; t++) {
      const col = f ? (t === 0 ? '#ffffff' : R.gold[4]) : (t === 0 ? R.gold[4] : R.gold[3]);
      p.set(2 + k + t, 1 + k, col);
      p.set(2 + k + t, 11 - k, col);
    }
    p.outline();
    return p;
  });
}

/**
 * One hero's place in the stack ring: 0 an empty clay socket (an ash ring), 1 a gold hero gem (someone stands in it),
 * 2 the gem lit white-gold (enough stand in it: the ring is made). Flat.
 */
function stackPip(): Pix[] {
  return [0, 1, 2].map((f) => {
    const p = new Pix(11, 11);
    if (f === 0) {
      for (let k = 0; k < 40; k++) { const a = (k / 40) * Math.PI * 2; p.set(5 + Math.cos(a) * 3.6, 5 + Math.sin(a) * 3.6, R.ash[3]); }
      p.set(5, 5, R.ash[2]);
    } else {
      // Kept mid-gold (the 3D floor's filtering turns a white gem into a blur); the made gem gets one white glint.
      p.ball(5, 5, 4, 4, f === 2 ? [R.gold[2], R.gold[3], R.gold[4]] : [R.gold[1], R.gold[2], R.gold[3]]);
      if (f === 2) { p.set(3, 3, '#ffffff'); p.set(4, 3, '#ffffff'); }
    }
    p.outline();
    return p;
  });
}

/**
 * The spread mark's rim (TOGETHER spread): an ember band the size of the burst with twelve clock notches, ink on both
 * edges. Flat; `rad` art px is the burst radius (34 = 85 world units). `ramp` is ember, or HURT_CB with Colour-blind on.
 */
function spreadRim(rad: number, ramp: Ramp = R.ember): Pix {
  const N = rad * 2 + 2, C = rad + 0.5;
  const p = new Pix(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x + 0.5 - C, v = y + 0.5 - C, d = Math.hypot(u, v);
    if (d > rad || d < rad - 5) continue;
    p.set(x, y, d > rad - 1 || d < rad - 4 ? INK : ramp[-u - v > 0 ? 3 : 2]);
  }
  return p;
}

/** One clock tick on the spread rim (points out, rotated round the rim): 0 burning, 1 white-hot (the last second), 2 spent. */
function spreadTick(ramp: Ramp = R.ember): Pix[] {
  return [0, 1, 2].map((f) => {
    const p = new Pix(9, 6);
    for (let x = 1; x < 8; x++) for (let y = 1; y < 5; y++) {
      const edge = x === 1 || x === 7 || y === 1 || y === 4;
      // Burning ticks stay ember red-orange, never gold (gold is the stand-here colour).
      p.set(x, y, f === 2 ? (edge ? R.ash[1] : R.ash[2]) : f === 1 ? (edge ? ramp[3] : '#ffffff') : (edge ? ramp[1] : ramp[2]));
    }
    p.outline();
    return p;
  });
}

/**
 * Each prop texture's maker (keys start with 'pa'). Batch 13 fix 1a (cold start when tapping at once): each is drawn
 * when first shown (propTex, from GameScene.prop) or one per quiet moment behind the title (makePropArtLater), not all
 * at once: the whole set was one ~0.2 s block at 4x CPU, in the wake screen's taps or the go tap's create.
 */
const PROPS: Record<string, (sc: Phaser.Scene) => void> = {
  paJar: (sc) => add(sc, 'paJar', 26, 30, sealedJar()),
  paChest: (sc) => add(sc, 'paChest', 30, 28, kilnChest()),
  paBrazier: (sc) => add(sc, 'paBrazier', 28, 24, [brazier()]),
  paFlame: (sc) => add(sc, 'paFlame', 16, 16, flame()),
  paEmber: (sc) => add(sc, 'paEmber', 12, 10, ember()),
  paCarry: (sc) => addCanvases(sc, 'paCarry', CARRY.w, CARRY.h, carryFrames()),
  paCoal: (sc) => add(sc, 'paCoal', 16, 12, bankedCoal()),
  paShard: (sc) => add(sc, 'paShard', 18, 28, mirrorShard()),
  paFrost: (sc) => add(sc, 'paFrost', 68, 68, [frostPatch(34)], () => 0.85),
  paWard: (sc) => add(sc, 'paWard', 40, 40, [wardRune(20)]),
  paLight: (sc) => { const lp = lightPool(28); add(sc, 'paLight', 56, 56, [lp.p], (x, y) => lp.alpha(x, y)); },
  paCrack: (sc) => add(sc, 'paCrack', 72, 72, crackDecal()),
  paPot: (sc) => add(sc, 'paPot', 16, 18, [lobPot()]),
  paDrop: (sc) => add(sc, 'paDrop', 32, 16, [dropShadow()], () => 0.55),
  paAnvil: (sc) => add(sc, 'paAnvil', 30, 20, [anvil()]),
  paDie: (sc) => add(sc, 'paDie', 22, 22, [stampDie()]),
  paGust: (sc) => add(sc, 'paGust', 30, 11, gustStreak(), (x) => 0.45 + 0.55 * (x / 30)),
  paVent: (sc) => add(sc, 'paVent', 30, 30, ventGrate()),
  paGlint: (sc) => add(sc, 'paGlint', 24, 7, glint()),
  paSwell: (sc) => add(sc, 'paSwell', 40, 40, swell(), () => 0.8),
  paSkid: (sc) => add(sc, 'paSkid', 26, 10, [skid()]),
  paTgRim: (sc) => add(sc, 'paTgRim', 70, 70, [stackRim(34)]),
  paTgChev: (sc) => add(sc, 'paTgChev', 12, 13, stackChevron()),
  paTgPip: (sc) => add(sc, 'paTgPip', 11, 11, stackPip()),
  paTgClock: (sc) => add(sc, 'paTgClock', 70, 70, [spreadRim(34)]),
  paTgTick: (sc) => add(sc, 'paTgTick', 9, 6, spreadTick()),
  paTgClockCb: (sc) => add(sc, 'paTgClockCb', 70, 70, [spreadRim(34, HURT_CB)]),
  paTgTickCb: (sc) => add(sc, 'paTgTickCb', 9, 6, spreadTick(HURT_CB)),
};

/** Draws prop texture `key` unless it is drawn already. */
export function propTex(scene: Phaser.Scene, key: string): void {
  if (!scene.textures.exists(key)) PROPS[key]?.(scene);
}

/** Makes the textures not drawn yet one at a time, each in a quiet moment `later` gives (main.ts, behind the title). */
export function makePropArtLater(scene: Phaser.Scene, later: (fn: () => void) => void): void {
  const keys = Object.keys(PROPS);
  const step = () => { const k = keys.shift(); if (k === undefined) return; propTex(scene, k); later(step); };
  later(step);
}

/** The 3D camera's pitch for a place (renderer.ts CAM_PITCH 55, KILN_PITCH 40 in the Kiln). */
export function propPitch(dungeonId: string): number {
  return dungeonId === 'kiln' ? 40 : 55;
}

/** How much taller a standing piece is drawn on the floor so it reads as standing: 1/sin(pitch) in 3D, 1 in 2D. */
export function upright(threeD: boolean, dungeonId: string): number {
  return threeD ? 1 / Math.sin((propPitch(dungeonId) * Math.PI) / 180) : 1;
}
