/**
 * Batch 13 step 6b: the 3D look's own floor pictures. Until now the 3D floor showed eight of the 2D look's pictures
 * (client/textures.ts lavaTile, pillar, coalLight, driftEmber, drain, raft, raftRim, burn), canvas gradients carried up
 * by the floor bridge. These are the same things redrawn as pixel art in the "fired clay, one hand" rules
 * (client/propart.ts: glaze ramps, light from the upper left, 1 px ink outline, dithered glow and light), the way step
 * 6a redrew the vents (client/ventart.ts). GameScene uses them only while the floor bridge runs (the 3D look); the 2D
 * look keeps its textures.ts pictures, unchanged, until Steve answers the sprite card (docs/design/sprites-2d.md).
 *
 * One art pixel is one bridge pixel (PROP_PX world units) at the size each thing is drawn in play, so the floor's
 * pixels stay one grid. Lights (coal light, burn, the raft's warning rim) are a few flat bands of alpha with an ordered
 * dither between them, not smooth gradients.
 */
import Phaser from 'phaser';
import { INK, PROP_PX, Pix, R, add, type Ramp } from './propart';

/** A small seeded hash, the same every load. */
function hash(x: number, y: number, s = 0): number { const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); }
/** 4x4 ordered dither threshold, 0..1. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function bayer(x: number, y: number): number { return (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16; }
/** `k` (0..1) cut into `n` flat bands, dithered at each band's edge: the pixel-art way to draw a soft falloff. */
function band(k: number, n: number, x: number, y: number): number {
  const v = Math.max(0, Math.min(1, k)) * n, lo = Math.floor(v);
  return Math.min(n, lo + (v - lo > bayer(x, y) ? 1 : 0)) / n;
}
/** A round light `n` px across: colour by band from `ramp` (hot middle), alpha from `alphaAt(d)` (d 0 middle .. 1 edge), banded. */
function light(n: number, ramp: Ramp, alphaAt: (d: number) => number, bands: number): { p: Pix; a: (x: number, y: number) => number } {
  const p = new Pix(n, n), al = new Float32Array(n * n), c = n / 2;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.hypot(x + 0.5 - c, y + 0.5 - c) / c;
    if (d >= 1) continue;
    const a = band(alphaAt(d), bands, x, y);
    if (a <= 0) continue;
    al[y * n + x] = a;
    p.set(x, y, ramp.length < 2 ? ramp[0] : ramp[Math.min(ramp.length - 1, Math.floor(band(1 - d, ramp.length - 1, x, y) * (ramp.length - 1)))]);
  }
  return { p, a: (x, y) => al[y * n + x] };
}

/** The Kiln's lava channel: a seamless tile of molten rock with dark crust plates and bright veins (scrolled along). */
const LAVA = 24;
function lavaTile(): Pix {
  const p = new Pix(LAVA, LAVA);
  const flow = [R.ember[1], R.ember[2], R.ember[2], R.ember[3]];
  for (let y = 0; y < LAVA; y++) for (let x = 0; x < LAVA; x++) {
    const k = 0.5 + 0.25 * Math.sin(((x + 2 * Math.sin((y / LAVA) * Math.PI * 2)) / LAVA) * Math.PI * 4) + (hash(x, y, 2) - 0.5) * 0.5;
    p.set(x, y, flow[Math.max(0, Math.min(3, Math.floor(k * 4)))]);
  }
  // Crust plates, wrapped at the edges so the tile repeats: dark clay shaded from the upper left.
  const plates: [number, number, number, number][] = [[4, 4, 3.2, 2.2], [15, 7, 3.8, 2.4], [8, 15, 2.8, 2], [19, 18, 3.4, 2.4], [1, 20, 2.2, 1.6]];
  for (const [cx, cy, rx, ry] of plates) for (const ox of [-LAVA, 0, LAVA]) for (const oy of [-LAVA, 0, LAVA]) {
    for (let y = Math.floor(cy + oy - ry); y <= Math.ceil(cy + oy + ry); y++) for (let x = Math.floor(cx + ox - rx); x <= Math.ceil(cx + ox + rx); x++) {
      if (x < 0 || y < 0 || x >= LAVA || y >= LAVA) continue;
      const u = (x + 0.5 - cx - ox) / rx, v = (y + 0.5 - cy - oy) / ry, d = u * u + v * v;
      if (d > 1) continue;
      p.set(x, y, d > 0.7 ? R.ink[1] : u + v < -0.5 ? R.clay[2] : u + v < 0.4 ? R.clay[1] : R.clay[0]);
    }
  }
  // Bright veins: wavy one-pixel lines that wrap across the tile.
  for (const [y0, ph] of [[2, 0], [11, 1.7], [21, 3.1]] as const) {
    for (let x = 0; x < LAVA; x++) {
      const y = (Math.round(y0 + Math.sin((x / LAVA) * Math.PI * 2 + ph) * 1.6) + LAVA) % LAVA;
      if (p.get(x, y) === R.clay[0] || p.get(x, y) === R.clay[1] || p.get(x, y) === R.clay[2] || p.get(x, y) === R.ink[1]) continue;
      p.set(x, y, x % 5 === 2 ? '#fff0b8' : R.ember[4]);
    }
  }
  return p;
}

/** How far a channel's banks reach past its middle line's own box, world units: the stones and the scorched floor. */
const BANK_PAD = 40;
/** How far past its line's ends the flowing tile runs, as a share of the channel's width; the banks' art closes the round tips. */
export const LAVA_REACH = 0.3;

/**
 * Batch 16 step 5zzzzzd (veteran, 5zzzzy panel: the lava strips look "pasted on"): a channel's banks, drawn for its own
 * slope on the floor's upright pixel grid. Frame 0 is stone: broken slabs along the edge and round the tips (what burns is
 * a line's round-ended band, World.inLava), and scorched floor past them. Frame 1 is its heat, shown as hot as it is:
 * the bright rim against the stones and their glow on the floor. `dx`, `dy`: its line; `w`: its width; world units.
 */
export function lavaBanks(scene: Phaser.Scene, dx: number, dy: number, w: number): string {
  const key = `fpBank:${Math.round(dx)}:${Math.round(dy)}:${Math.round(w)}`;
  if (scene.textures.exists(key)) return key;
  const W = Math.ceil((Math.abs(dx) + w + 2 * BANK_PAD) / PROP_PX), H = Math.ceil((Math.abs(dy) + w + 2 * BANK_PAD) / PROP_PX);
  const len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, hw = w / 2;
  /** Along the line from its middle, and how far past the edge of what burns (inside: below 0). */
  const where = (x: number, y: number): { a: number; d: number } => {
    const wx = (x + 0.5 - W / 2) * PROP_PX, wy = (y + 0.5 - H / 2) * PROP_PX, a = wx * ux + wy * uy, past = Math.max(0, Math.abs(a) - len / 2);
    return { a, d: Math.hypot(past, wy * ux - wx * uy) - hw };
  };
  // The slabs: one a cell of a jittered grid, each its own height and colour.
  const CELL = 6;
  const slab = (x: number, y: number): { k: number; edge: number; u: number; v: number } => {
    let k = 0, a = 1e9, b = 1e9, u = 0, v = 0;
    const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
      const px = (i + 0.15 + 0.7 * hash(i, j, 5)) * CELL, py = (j + 0.15 + 0.7 * hash(i, j, 6)) * CELL, q = Math.hypot(x + 0.5 - px, y + 0.5 - py);
      if (q < a) { b = a; a = q; k = hash(i, j, 7); u = x + 0.5 - px; v = y + 0.5 - py; } else if (q < b) b = q;
    }
    return { k, edge: b - a, u, v };
  };
  const stone = new Pix(W, H), hot = new Pix(W, H), stoneA = new Float32Array(W * H), hotA = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const { a, d } = where(x, y), i = y * W + x;
    if (d > BANK_PAD) continue;
    const s = slab(x, y);
    // Each slab reaches its own way in (never past 5 units) and out (always over the flowing tile's square corners).
    const inner = -1 - 4 * s.k, outer = 9 + 9 * hash(Math.floor(s.k * 997), 3, 8);
    if (d >= inner && d <= outer) {
      const lit = -s.u - s.v;
      stone.set(x, y, s.edge < 0.9 ? R.ink[0] : lit > 2.2 ? R.clay[3] : lit > -1.5 ? R.clay[s.k > 0.5 ? 2 : 1] : R.clay[0]);
      stoneA[i] = 1;
    } else if (d > outer) { // scorched floor, dithered out
      const dark = band(0.6 * (1 - (d - 9) / (BANK_PAD - 9)), 3, x, y);
      if (dark > 0) { stone.set(x, y, R.ink[0]); stoneA[i] = dark; }
    } else if (Math.abs(a) > len / 2 + w * (LAVA_REACH - 0.04)) { // the tip past the flowing tile: crusted over
      stone.set(x, y, s.k > 0.55 ? R.clay[1] : R.ink[1]);
      stoneA[i] = 1;
      if (s.edge < 1.1) { hot.set(x, y, R.ember[3]); hotA[i] = 0.95; } // glowing seams, once it heats
    }
    if (d < inner && d >= inner - PROP_PX * 1.4) { hot.set(x, y, hash(x, y, 9) > 0.7 ? '#fff0b8' : R.ember[4]); hotA[i] = 0.9; }
    else if (d >= inner) {
      const g = band(0.55 * (1 - d / BANK_PAD), 4, x, y);
      if (g > 0) { hot.set(x, y, R.ember[2]); hotA[i] = g; }
    }
  }
  add(scene, key, W, H, [stone, hot], (x, y, f) => (f ? hotA : stoneA)[y * W + x]);
  return key;
}
/** Drops the last delve's banks (each room's channel has its own). Call before a scene draws its first. */
export function dropBanks(scene: Phaser.Scene): void {
  for (const k of scene.textures.getTextureKeys()) if (k.startsWith('fpBank:')) scene.textures.remove(k);
}

/** The Glarewell's pillar seen from above: a fluted pale stone drum, a gold inlay ring and a sun-eye; frame 1 broken. */
const PIL = 28, PC = 14;
function pillar(broken: boolean): Pix {
  const p = new Pix(PIL, PIL);
  const stone: Ramp = broken ? R.ash.slice(0, 5) : [R.ash[2], R.ash[3], R.ash[4], R.ash[5], '#fbf6ea'];
  const RO = 10.5; // the drum's radius, GLARE.pillarRadius (26) over PROP_PX
  for (let y = 0; y < PIL; y++) for (let x = 0; x < PIL; x++) {
    const dx = x + 0.5 - PC, dy = y + 0.5 - PC, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    let r = RO - (Math.floor(((a + Math.PI) / (Math.PI * 2)) * 32) % 2 ? 0 : 0.9);
    if (broken && a > 0.4 && a < 1.3) r -= 3 * Math.sin(((a - 0.4) / 0.9) * Math.PI);
    if (d > r) continue;
    const u = dx / RO, v = dy / RO, lit = Math.max(0, Math.min(1, 0.55 - 0.45 * u - 0.5 * v));
    // The drum's outer band, then the capital (lighter, flat), then the inlay ring.
    const cap = d < RO * 0.66;
    const tone = Math.floor(lit * 2.999) + (cap ? 2 : 0);
    p.set(x, y, stone[Math.min(stone.length - 1, tone)]);
    if (Math.abs(d - RO * 0.5) < 0.5) p.set(x, y, broken ? R.ash[1] : R.gold[3]);
    // Flute grooves: a darker pixel every other flute on the outer band.
    if (!cap && d > RO - 2.2 && Math.floor(((a + Math.PI) / (Math.PI * 2)) * 32) % 2 === 0) p.set(x, y, stone[Math.max(0, tone - 1)]);
  }
  if (!broken) {
    // The sun-eye: a gold dot with four short rays.
    for (const [x, y] of [[PC - 1, PC - 1], [PC, PC - 1], [PC - 1, PC], [PC, PC]]) p.set(x, y, R.gold[2]);
    for (const [x, y] of [[PC - 1, PC - 3], [PC - 1, PC + 2], [PC - 3, PC - 1], [PC + 2, PC - 1]]) p.set(x, y, R.gold[3]);
    // Two hairline cracks in gold.
    for (const [x, y] of [[PC - 6, PC - 3], [PC - 5, PC - 2], [PC - 4, PC - 2], [PC + 3, PC + 6], [PC + 4, PC + 5]]) p.set(x, y, R.gold[2]);
  } else {
    const crack = (pts: [number, number][]) => {
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
        for (let k = 0; k <= n; k++) { const x = Math.round(x0 + ((x1 - x0) * k) / n), y = Math.round(y0 + ((y1 - y0) * k) / n); if (p.get(x, y)) p.set(x, y, INK); }
      }
    };
    crack([[PC - 7, PC - 4], [PC - 2, PC], [PC + 1, PC - 6]]);
    crack([[PC + 2, PC + 7], [PC + 6, PC + 1], [PC + 9, PC + 3]]);
    crack([[PC - 6, PC + 8], [PC, PC + 2], [PC + 7, PC + 4]]);
    // Rubble spilled from the chipped side.
    for (const [x, y, r] of [[PC + 11, PC + 10, 1.3], [PC + 13, PC + 7, 1], [PC + 8, PC + 12, 1]] as const) p.ball(x, y, r, r * 0.8, R.ash, 1, 3);
  }
  p.outline();
  // A dithered contact shadow down and to the right (light from the upper left).
  p.shadow(PC + 1.5, PC + 2, RO + 1.5, RO + 1.5);
  return p;
}

/** The Coldmarrow's Hearthcoal light: warm at the coal, a long banded falloff, still faintly lit at its edge. */
const COAL = 128;
function coalLight() {
  return light(COAL, ['#ff6e2d', '#ff8a40', '#ffaa5a', '#ffd696'], (d) => (d < 0.18 ? 0.62 : d < 0.6 ? 0.42 - (d - 0.18) * 0.43 : 0.24 - (d - 0.6) * 0.3), 6);
}

/** V8 Emberdrift: a live coal fallen on Nhevra's ice, a lumpy coal split by bright seams in a dithered orange glow. */
const DRIFT = 22, DC = 11;
function driftEmber(): Pix {
  const p = new Pix(DRIFT, DRIFT);
  for (let y = 0; y < DRIFT; y++) for (let x = 0; x < DRIFT; x++) {
    const a = Math.atan2(y + 0.5 - DC, x + 0.5 - DC), d = Math.hypot(x + 0.5 - DC, (y + 0.5 - DC) / 0.85);
    const r = 6.2 + (Math.round(((a + Math.PI) / (Math.PI * 2)) * 9) % 3 === 0 ? 1 : 0);
    if (d <= r) {
      const lit = Math.max(0, Math.min(1, 0.5 - 0.08 * (x - DC) - 0.09 * (y - DC)));
      p.set(x, y, [R.ink[1], '#2a120c', R.clay[0], R.clay[1]][Math.floor(lit * 3.999)]);
    }
  }
  // Bright seams across the coal.
  for (const [x, y, c] of [[8, 9, 3], [9, 10, 4], [10, 10, 4], [11, 11, 3], [12, 11, 4], [13, 12, 3], [11, 8, 3], [11, 9, 4], [10, 13, 3], [9, 14, 4]] as const) p.set(x, y, R.ember[c]);
  p.set(10, 10, '#fff0b8');
  p.outline();
  // A dithered glow round it, so it reads as a pickup and not a danger circle.
  for (let y = 0; y < DRIFT; y++) for (let x = 0; x < DRIFT; x++) {
    const d = Math.hypot(x + 0.5 - DC, y + 0.5 - DC);
    if (!p.get(x, y) && d < 10.5 && (x + y) % 2 === 0) p.set(x, y, d < 9 ? R.ember[2] : R.ember[1]);
  }
  return p;
}

/** The Wrackline's drain: a dark whirlpool with foam arms spiralling in (GameScene turns it). */
const DRAIN = 84, DRC = 42;
function drain() {
  const p = new Pix(DRAIN, DRAIN), al = new Float32Array(DRAIN * DRAIN);
  const water: Ramp = ['#01060a', '#04141c', '#0a2630', '#0e3440', '#16505e'];
  for (let y = 0; y < DRAIN; y++) for (let x = 0; x < DRAIN; x++) {
    const d = Math.hypot(x + 0.5 - DRC, y + 0.5 - DRC) / DRC;
    if (d >= 1) continue;
    p.set(x, y, water[Math.min(4, Math.floor(band(d, 4, x, y) * 4))]);
    al[y * DRAIN + x] = d < 0.35 ? 1 : band(1 - (d - 0.35) / 0.65, 4, x, y) * 0.95;
  }
  // Four foam arms: a pale core line and a wider dim one, spiralling in.
  for (let arm = 0; arm < 4; arm++) for (let t = 0; t <= 1; t += 0.004) {
    const rr = DRC * (0.95 - 0.8 * t), a = arm * (Math.PI / 2) + t * 4.2;
    const x = Math.floor(DRC + Math.cos(a) * rr), y = Math.floor(DRC + Math.sin(a) * rr);
    for (const [ox, oy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (p.get(x + ox, y + oy) && p.get(x + ox, y + oy) !== '#bfe9ff') { p.set(x + ox, y + oy, '#3f8a9c'); al[(y + oy) * DRAIN + x + ox] = Math.max(al[(y + oy) * DRAIN + x + ox], 0.7); }
    p.set(x, y, t < 0.85 ? '#bfe9ff' : '#7fd0e0');
    al[y * DRAIN + x] = 0.9;
  }
  return { p, a: (x: number, y: number) => al[y * DRAIN + x] };
}

/** The Wrackline's raft: a round deck of driftwood boards with gaps, nails and a knot each, a wet edge, a rope lashed round. */
const RAFT = 66, RC = 33, DECK = 31;
const WOOD: Ramp = ['#2a1e14', '#5a4028', '#7c5a3a', '#9a7450', '#b99366', '#d2ae80'];
function raft(): Pix {
  const p = new Pix(RAFT, RAFT);
  const boards = 7, bw = (DECK * 2) / boards;
  for (let y = 0; y < RAFT; y++) for (let x = 0; x < RAFT; x++) {
    const d = Math.hypot(x + 0.5 - RC, y + 0.5 - RC);
    if (d > DECK) continue;
    const by = y + 0.5 - (RC - DECK), k = Math.floor(by / bw), inB = by - k * bw;
    if (inB < 1 || k < 0 || k >= boards) { p.set(x, y, WOOD[0]); continue; }
    const tone = [0, 1, -1, 1, 0, 1, -1][k];
    // Each board lit on its top edge, darker toward its bottom; grain flecks; wet where the water laps it.
    let t = inB < 2 ? 4 : inB > bw - 2 ? 2 : 3;
    t += tone;
    if (hash(x, k, 3) < 0.12 || (x + k * 7) % 11 === 0) t -= 1;
    if (d > DECK - 4) t -= (d > DECK - 2 ? 2 : 1);
    p.set(x, y, WOOD[Math.max(1, Math.min(5, t))]);
  }
  // A knot per board and nails where the cross-beams run under.
  for (let k = 0; k < boards; k++) {
    const cy = Math.round(RC - DECK + (k + 0.5) * bw);
    const kx = 12 + ((k * 23) % 42);
    if (Math.hypot(kx - RC, cy - RC) < DECK - 4) { p.set(kx, cy, WOOD[1]); p.set(kx + 1, cy, WOOD[1]); }
    for (const nx of [RC - Math.round(DECK * 0.55), RC + Math.round(DECK * 0.55)]) if (Math.hypot(nx - RC, cy - RC) < DECK - 2) p.set(nx, cy, R.iron[1]);
  }
  // The rope round the rim: a dark core with twisted light strands every other pixel.
  for (let y = 0; y < RAFT; y++) for (let x = 0; x < RAFT; x++) {
    const dx = x + 0.5 - RC, dy = y + 0.5 - RC, d = Math.hypot(dx, dy);
    if (d <= DECK - 1.5 || d > DECK + 1.5) continue;
    const a = Math.atan2(dy, dx), strand = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 72) % 3 === 0;
    const lit = -dx - dy > 0;
    p.set(x, y, strand ? (lit ? '#e0c890' : '#c8aa74') : lit ? '#6a5434' : '#4a3a24');
  }
  p.outline();
  return p;
}
/**
 * Batch 18 step 12 (2 of 3 testers: "identical round wooden discs", "barrel lids or cookies rather than boats"): the other two
 * of the three rafts, each its own make. Both fill the same circle, because standing inside it is what keeps you safe.
 * This one: whole logs of uneven length, two ropes lashed across them.
 */
const BARK: Ramp = ['#1e1a18', '#41372f', '#5f5144', '#7d6d5b', '#9c8b74', '#bfae93'];
function logRaft(): Pix {
  const p = new Pix(RAFT, RAFT);
  const logs = 9, lw = (DECK * 2) / logs;
  for (let k = 0; k < logs; k++) {
    const x0 = RC - DECK + k * lw, mid = x0 + lw / 2 - RC;
    const half = Math.sqrt(Math.max(0, DECK * DECK - mid * mid)), top = RC - half + [2, -1, 1, 0, -1, 1, 0, 1, -1][k], end = RC + half + [-1, 1, 0, 1, -1, 0, 1, -1, 1][k];
    for (let x = Math.round(x0); x < Math.round(x0 + lw); x++) for (let y = Math.round(top); y < end; y++) {
      const u = (x + 0.5 - x0) / lw;
      let t = u < 0.16 ? 2 : u < 0.5 ? 4 : u < 0.74 ? 3 : u < 0.88 ? 2 : 0;
      if (t > 1 && hash(x, y >> 2, k) < 0.16) t -= 1;
      if (t > 0 && k % 3 === 1) t -= 1;
      p.set(x, y, BARK[t]);
    }
    // The sawn end nearest you: a pale face with a ring in it.
    const ex = Math.round(x0 + lw / 2) - 1, ey = Math.round(end) - 2;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 1; j++) if (Math.abs(i) + Math.abs(j) < 4) p.set(ex + i, ey + j, i === 0 && j === 0 ? BARK[2] : BARK[5]);
  }
  for (const y of [RC - 14, RC + 11]) for (let x = 0; x < RAFT; x++) for (let j = 0; j < 4; j++) if (p.get(x, y + j)) p.set(x, y + j, j === 3 ? BARK[0] : (x + j) % 4 < 2 ? '#e0c890' : '#a88a56');
  p.outline();
  return p;
}
/** The third: a ship's hatch cover, eight-sided, a heavy frame with iron at its corners, a lifting ring and a nailed patch. */
const HATCH: Ramp = ['#24120e', '#4d2a1e', '#6d3d2a', '#8c5338', '#a86a48', '#c78a60'];
function hatchRaft(): Pix {
  const p = new Pix(RAFT, RAFT), A = 29.5;
  for (let y = 0; y < RAFT; y++) for (let x = 0; x < RAFT; x++) {
    const dx = x + 0.5 - RC, dy = y + 0.5 - RC, ax = Math.abs(dx), ay = Math.abs(dy), d = Math.max(ax, ay, (ax + ay) * Math.SQRT1_2);
    if (d > A) continue;
    if (d > A - 6) {
      // The frame, lit on its upper left; iron where two sides meet.
      const sides = [ax, ay, (ax + ay) * Math.SQRT1_2].sort((a, b) => b - a), corner = sides[0] - sides[1] < 2.6, lit = dx + dy < 0;
      p.set(x, y, d > A - 1 || d < A - 5 ? HATCH[0] : corner ? R.iron[lit ? 4 : 2] : HATCH[lit ? 5 : 3]);
      continue;
    }
    const bw = 6, b = Math.floor((x + 1) / bw), inB = (x + 1) % bw;
    let t = inB === 0 ? 0 : inB === 1 ? 3 : 2;
    if (t && hash(b, y >> 1, 9) < 0.14) t -= 1;
    if (t && b % 2) t += 1;
    p.set(x, y, HATCH[t]);
  }
  // A fresh board nailed across a hole, and the iron ring it was lifted by.
  for (let i = 0; i < 24; i++) for (let j = 0; j < 7; j++) p.set(RC - 20 + i, RC + 6 + j + (i >> 3), j === 6 ? HATCH[0] : j === 0 ? WOOD[5] : WOOD[4]);
  for (const [x, y] of [[-18, 8], [-18, 11], [1, 10], [1, 13]]) p.set(RC + x, RC + y, R.iron[1]);
  for (let a = 0; a < 40; a++) { const u = Math.cos(a * 0.157), v = Math.sin(a * 0.157); p.set(RC + 8 + u * 5, RC - 9 + v * 5, u + v < 0 ? R.iron[5] : R.iron[3]); p.set(RC + 8 + u * 4, RC - 9 + v * 4, R.iron[0]); }
  p.outline();
  return p;
}

/**
 * The flooded part of a quay room's planks, which the rafts drift on (batch 18 step 12). On the map their rafts slid over a
 * dry wooden floor, wood on wood, and read as lids lying on it. The boss room's harbour water, thin enough to show the
 * boards, with a ragged edge, a wet line round it and a few ripples.
 */
const POOL = 248;
function pool(): { p: Pix; a: (x: number, y: number) => number } {
  const p = new Pix(POOL, POOL), al = new Float32Array(POOL * POOL), c = POOL / 2;
  for (let y = 0; y < POOL; y++) for (let x = 0; x < POOL; x++) {
    const dx = x + 0.5 - c, dy = y + 0.5 - c, d = Math.hypot(dx, dy), th = Math.atan2(dy, dx);
    const edge = c - 8 + 2.6 * Math.sin(th * 5 + 1) + 1.8 * Math.sin(th * 11) + 1.2 * Math.sin(th * 23 + 2);
    if (d > edge + 4) continue;
    const i = y * POOL + x;
    if (d > edge) { p.set(x, y, '#16100c'); al[i] = 0.42; continue; }
    const foam = d > edge - 2 && hash(Math.floor(th * 26), 1, 5) < 0.62;
    const deep = band(1 - d / edge, 3, x, y);
    p.set(x, y, foam ? '#a9dccf' : d > edge - 4 ? '#4f9c8c' : deep > 0.6 ? '#2c665f' : deep > 0.3 ? '#33756b' : '#3b8478');
    al[i] = foam ? 0.75 : d > edge - 4 ? 0.7 : 0.8 + 0.08 * deep;
  }
  // Ripples: short pale strokes, a dark one under each.
  for (let k = 0; k < 70; k++) {
    const a = hash(k, 3) * Math.PI * 2, r = Math.sqrt(hash(k, 7)) * (c - 22), x = Math.round(c + Math.cos(a) * r), y = Math.round(c + Math.sin(a) * r), n = 4 + Math.floor(hash(k, 11) * 6);
    for (let i = 0; i < n; i++) { const bend = i === 0 || i === n - 1 ? 1 : 0; p.set(x + i, y + bend, '#5fae9f'); p.set(x + i, y + bend + 1, '#285d57'); }
  }
  return { p, a: (x, y) => al[y * POOL + x] };
}

/** Deck pixels across (the rope's middle), so GameScene scales the deck to WRACK.raftR. */
export const RAFT3D_DECK = DECK * 2;

/** The raft's warning rim: a white band with dithered edges (tinted and pulsed by GameScene while the Ebb comes). */
function raftRim() {
  return light(RAFT, ['#ffffff'], (d) => Math.max(0, 1 - Math.abs(d - 0.9) / 0.1) * 0.95, 3);
}

/** A burning patch on the floor (raid zones): a hot white core, ember bands, dithered out to nothing. */
const BURN = 32;
function burn() {
  return light(BURN, [R.ember[1], R.ember[2], R.ember[3], R.ember[4], '#ffffff'], (d) => (d < 0.15 ? 0.95 : d < 0.55 ? 0.55 : 0.35 * (1 - (d - 0.55) / 0.45)), 4);
}

/** Every 3D floor picture this file draws: key -> art pixels across and how to draw it. */
const ART: Record<string, { n: number; frames: () => { p: Pix[]; a?: (x: number, y: number, f: number) => number } }> = {
  fpLava: { n: LAVA, frames: () => ({ p: [lavaTile()] }) },
  fpPillar: { n: PIL, frames: () => ({ p: [pillar(false), pillar(true)] }) },
  fpCoalLight: { n: COAL, frames: () => { const l = coalLight(); return { p: [l.p], a: l.a }; } },
  fpDriftEmber: { n: DRIFT, frames: () => ({ p: [driftEmber()] }) },
  fpDrain: { n: DRAIN, frames: () => { const l = drain(); return { p: [l.p], a: l.a }; } },
  fpRaft: { n: RAFT, frames: () => ({ p: [raft(), logRaft(), hatchRaft()] }) },
  fpPool: { n: POOL, frames: () => { const l = pool(); return { p: [l.p], a: l.a }; } },
  fpRaftRim: { n: RAFT, frames: () => { const l = raftRim(); return { p: [l.p], a: l.a }; } },
  fpBurn: { n: BURN, frames: () => { const l = burn(); return { p: [l.p], a: l.a }; } },
};
export type FloorArt = 'fpLava' | 'fpPillar' | 'fpCoalLight' | 'fpDriftEmber' | 'fpDrain' | 'fpRaft' | 'fpPool' | 'fpRaftRim' | 'fpBurn';

/** The 3D look's floor picture `key`, drawn on first ask; returns the key. */
export function floorTex3d(scene: Phaser.Scene, key: FloorArt): string {
  if (!scene.textures.exists(key)) {
    const a = ART[key], f = a.frames();
    add(scene, key, a.n, a.n, f.p, f.a);
  }
  return key;
}
/** Art pixels across a floor picture (scale = world size / this, or PROP_PX for one art pixel per bridge pixel). */
export function floorPx(key: FloorArt): number { return ART[key].n; }
