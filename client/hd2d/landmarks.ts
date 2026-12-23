/**
 * Batch 6 fix step 7a (15 Dec 2026): one landmark on the floor in the middle of every map room of the later places, so a
 * single picture of a trash room names the place (the AI panel mixed the Ashvents, the Crucible and the Smeltery: their
 * rooms were the same brick with one prop at the back wall, playtesters/reports/2026-12-15-places/SUMMARY.md).
 *
 * Each landmark is a flat pixel-art piece laid on the floor under the fight (it hides nothing and the sim stays flat),
 * drawn on the sprite grid in the place's own ramps, lit from the top left like the rest of the kit:
 * - the Ashvents: two open fire grates in grey-green vent ash ringed with sulphur crystals, flame jets and yellow fume over them (fix 7g);
 * - the Crucible: a spill of black slag under Grandmother Slag's pot, which stands on it (SOLID, fix 7j);
 * - the Smeltery: the sand mould the Colossus's cast-iron foot stands in (SOLID, fix 7i), molten iron in the runner;
 * - the Flue: a round firebrick flue mouth, soot heaped in it, a dim smoke column rising into the stack (fix 7f, 7p);
 * - the Strongroom: an open coffer spilling gold between two heaps of banked coal;
 * - the Hammerdeep: a great anvil on an iron-banded stump, a hammer by it, a chain coiled round.
 * One instanced mesh for the whole map: one draw, whatever the room count.
 */
import * as THREE from 'three';
import { seeThrough } from './seethrough';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLOW, PLACE_RAMP, Placed, Shaft, WORLD_RAMP, kilnDressing, nearestTex } from './kilnroom';

const R = PLACE_RAMP, W = WORLD_RAMP;
const rng = (seed: number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

/** A material: its ramp, the step it sits on, how much the top-left light and the noise move it, and an optional glow. */
type Mat = { ramp: string[]; base: number; k?: number; nz?: number; glow?: string };

/** A square pixel field: material, height (for the light) and a free value per texel, painted in layers. */
class Field {
  m: Int16Array; h: Float32Array; g: Uint8Array;
  constructor(public n: number, public mats: Mat[]) { this.m = new Int16Array(n * n).fill(-1); this.h = new Float32Array(n * n); this.g = new Uint8Array(n * n); }
  /** Paints `mat` where `f` gives a height (null: leave the texel). */
  paint(mat: number, f: (x: number, y: number) => number | null, glow = false): void {
    for (let y = 0; y < this.n; y++) for (let x = 0; x < this.n; x++) {
      const v = f(x + 0.5, y + 0.5); if (v === null) continue;
      const i = y * this.n + x; this.m[i] = mat; this.h[i] = v; this.g[i] = glow ? 1 : 0;
    }
  }
  /** The colour texture and the glow texture (black where nothing glows). */
  draw(noiseSeed: number): { map: HTMLCanvasElement; glow: HTMLCanvasElement | null } {
    const n = this.n, r = rng(noiseSeed), nz = Array.from({ length: n * n }, () => r() - 0.5);
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
    const map = mk(), glow = mk(), mi = new ImageData(n, n), gi = new ImageData(n, n);
    const H = (x: number, y: number) => this.h[Math.min(n - 1, Math.max(0, y)) * n + Math.min(n - 1, Math.max(0, x))];
    let anyGlow = false;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, id = this.m[i]; if (id < 0) continue;
      const mt = this.mats[id], light = (H(x - 1, y - 1) - H(x + 1, y + 1)) * (mt.k ?? 4);
      const s = mt.base + light + nz[i] * (mt.nz ?? 0.8) + BAYER[(y & 3) * 4 + (x & 3)] - 0.5;
      const c = new THREE.Color(mt.ramp[Math.max(0, Math.min(mt.ramp.length - 1, Math.round(s)))]);
      mi.data.set([c.r * 255, c.g * 255, c.b * 255, 255], i * 4);
      if (this.g[i] && mt.glow) { const q = new THREE.Color(mt.glow); gi.data.set([q.r * 255, q.g * 255, q.b * 255, 255], i * 4); anyGlow = true; }
      else gi.data.set([0, 0, 0, 255], i * 4);
    }
    map.getContext('2d')!.putImageData(mi, 0, 0); glow.getContext('2d')!.putImageData(gi, 0, 0);
    return { map, glow: anyGlow ? glow : null };
  }
}

/** A wobbly outline: radius at angle a, from a few seeded sines. */
const wobble = (seed: number, amp: number) => { const r = rng(seed), p = [r(), r(), r()].map((v) => v * 6.28); return (a: number) => 1 + amp * (0.5 * Math.sin(3 * a + p[0]) + 0.3 * Math.sin(5 * a + p[1]) + 0.2 * Math.sin(8 * a + p[2])); };
/** Distance from (x, y) to the segment a-b. */
const seg = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
};
/** A rounded box's signed distance (negative inside), centred on (cx, cy). */
const rbox = (x: number, y: number, cx: number, cy: number, hw: number, hh: number, rr: number) => { const qx = Math.max(Math.abs(x - cx) - hw + rr, 0), qy = Math.max(Math.abs(y - cy) - hh + rr, 0); return Math.hypot(qx, qy) - rr; };

/**
 * The Ashvents (batch 6 fix 7g): two open fire grates in a crust of sulphur ash, fire glowing between iron bars, soot
 * scorched round each and yellow sulphur crystals crowding their rims (the old clay vent mounds read as Kiln pots).
 * The flame jets and yellow fume over the grates are drawn by the map (halls3d.ts), at `vents`.
 */
function ashvents(): { map: HTMLCanvasElement; glow: HTMLCanvasElement | null; vents: [number, number][] } {
  const N = 224, c = N / 2, FIRE = '#ffb040', F = new Field(N, [
    { ramp: R.vent, base: 1.6, nz: 0.6 },                    // 0 the crust's darker edge (fix 7l: vent ash, not gold)
    { ramp: R.vent, base: 3.0, nz: 0.8, k: 3 },              // 1 vent ash crust
    { ramp: W.ink, base: 1.0, nz: 0.6 },                     // 2 soot scorch round a grate
    { ramp: R.sulphur, base: 4.6, k: 10, nz: 0.5 },          // 3 sulphur crystals
    { ramp: R.iron, base: 2.4, k: 8, nz: 0.4 },              // 4 the grate's iron frame and bars
    { ramp: R.amber, base: 4.4, nz: 1.0, glow: FIRE },       // 5 fire between the bars
    { ramp: R.rust, base: 3.2, nz: 0.8, glow: '#c04010' },   // 6 embers, dimmer
  ]);
  const ro = wobble(7, 0.14), R0 = 106, R1 = 98;
  F.paint(0, (x, y) => { const d = Math.hypot(x - c, y - c), a = Math.atan2(y - c, x - c); return d < R0 * ro(a) ? 0.4 : null; });
  F.paint(1, (x, y) => { const d = Math.hypot(x - c, y - c), a = Math.atan2(y - c, x - c); return d < R1 * ro(a + 0.3) ? 1 - (d / R1) * 0.5 : null; });
  const grates: [number, number, number, number][] = [[c - 34, c - 22, 30, 20], [c + 36, c + 30, 26, 18]];
  const r = rng(41), speck = Array.from({ length: N * N }, () => r());
  for (const [gx, gy, hw, hh] of grates) {
    // Scorch, then crystals crowding the scorch's edge, then the grate: a raised iron frame, five bars, fire between.
    F.paint(2, (x, y) => { const d = rbox(x, y, gx, gy, hw + 12, hh + 12, 16); return d < 0 && speck[(y | 0) * N + (x | 0)] > (d + 12) / 12 * 0.6 ? -0.2 : null; });
    F.paint(3, (x, y) => { const d = rbox(x, y, gx, gy, hw + 12, hh + 12, 16); return d > -4 && d < 3 && speck[(y | 0) * N + (x | 0)] < 0.55 ? 1 : null; });
    F.paint(5, (x, y) => (rbox(x, y, gx, gy, hw, hh, 5) < 0 ? 0 : null), true);
    F.paint(6, (x, y) => (rbox(x, y, gx, gy, hw, hh, 5) < 0 && speck[(y | 0) * N + (x | 0)] < 0.3 ? 0 : null), true);
    F.paint(4, (x, y) => {
      const d = rbox(x, y, gx, gy, hw, hh, 5);
      if (d >= 0 && d < 6) return 1 - d * 0.12;                                        // the frame
      if (d < 0) { const u = ((x - gx + hw) % 12); return u < 4 ? 0.6 + Math.sin((u / 4) * Math.PI) * 0.6 : null; } // the bars
      return null;
    });
  }
  const { map, glow } = F.draw(3);
  return { map, glow, vents: ASH_STACKS.at.map(([u, v]) => [u, v]) };
}

/**
 * The Crucible (batch 6 fix 7g, redrawn for 7j): the floor piece under Grandmother Slag's pot (SOLID.crucible stands on
 * it). A spill of cooled black slag round the pot's feet, a molten pool where the spout runs over (front right), and
 * spatter. `pool` false (the boss room, batch 17 step 11k: its pot stands at the wall): no molten pool, which alone on the
 * floor of a fight would read as a danger. No swirl: from the top camera a swirling disc read as a vent or Kiln heat.
 */
function crucible(pool = true): { map: HTMLCanvasElement; glow: HTMLCanvasElement | null; vents: [number, number][] } {
  const N = 224, c = N / 2, MOLTEN = '#d86008', F = new Field(N, [
    { ramp: R.slag, base: 1.4, nz: 0.6, k: 3 },              // 0 spatter, the spill's thin edge
    { ramp: R.slag, base: 3.0, nz: 1.2, k: 7 },              // 1 cooled slag crust, ropy
    { ramp: R.amber, base: 2.0, nz: 0.9, glow: MOLTEN },     // 2 molten iron
    { ramp: R.slag, base: 4.4, nz: 0.6, k: 6 },              // 3 crust skin on the pool, catching the glow
  ]);
  const r = rng(23), ro = wobble(19, 0.22);
  // The spout runs over at the front right (the solid's spout faces (0.76, 0.64)).
  const ux = 0.76, uy = 0.64, px = c + ux * 92, py = c + uy * 92;
  F.paint(0, (x, y) => { const d = Math.hypot(x - c, y - c) / (100 * ro(Math.atan2(y - c, x - c))); return d < 1.08 && r() < 0.45 + (1.08 - d) * 3 ? 0 : null; });
  F.paint(1, (x, y) => { const d = Math.hypot(x - c, y - c) / (92 * ro(Math.atan2(y - c, x - c))); return d < 1 ? (1 - d) * 1.2 + Math.sin(x * 0.4 + y * 0.25) * 0.25 : null; });
  // The pool under the spout and its trickle on toward the edge.
  if (pool) F.paint(2, (x, y) => (Math.hypot(x - px, y - py) < 15 * (1 + 0.2 * Math.sin(Math.atan2(y - py, x - px) * 4)) ? 0 : null), true);
  if (pool) F.paint(3, (x, y) => (Math.hypot(x - px, y - py) < 14 && r() < 0.18 ? 0.4 : null));
  const { map, glow } = F.draw(9);
  return { map, glow, vents: [[0, 0]] };
}

/**
 * The Smeltery (batch 6 fix 7e, redrawn for 7i, and for batch 9 step 1): the sand floor the Colossus's legs stand in
 * (SOLID.smeltery), and a river of molten iron tapped from the furnace running between his feet. Packed moulding sand,
 * the river in a black-crusted bed coming in from the back, out between the boots and bending away to the right, a spur
 * off it feeding a row of cast-iron ingot moulds (two full and glowing, two cooled dark). Iron, not clay: the town-made
 * metal rule. (The old single boot on a round mould read as "a big dark furnace" and the Kiln: rerun5.)
 */
function smeltery(): { map: HTMLCanvasElement; glow: HTMLCanvasElement | null; vents: [number, number][] } {
  const N = 224, c = N / 2, MOLTEN = '#d86008', F = new Field(N, [
    { ramp: W.sand, base: 1.6, nz: 0.6, k: 4 },              // 0 the sand floor's sunk edge (shadowed)
    { ramp: W.sand, base: 3.0, k: 5, nz: 0.7 },              // 1 packed moulding sand
    { ramp: W.ink, base: 0.8, nz: 0.8 },                     // 2 scorch, the river's crusted bed
    { ramp: R.amber, base: 2.4, nz: 0.5, k: 2, glow: MOLTEN }, // 3 molten iron (low steps: brighter ones wash to salmon pink under the lamps)
    { ramp: R.rust, base: 2.4, k: 8, nz: 0.5 },              // 4 cast-off sprues
    { ramp: R.iron, base: 2.4, k: 8, nz: 0.4 },              // 5 the moulds' cast-iron frames
    { ramp: R.castiron, base: 2.6, k: 6, nz: 0.6 },          // 6 cooled iron in a mould
  ]);
  const ro = wobble(13, 0.08), r = rng(61);
  F.paint(0, (x, y) => { const d = Math.hypot(x - c, y - c) / (110 * ro(Math.atan2(y - c, x - c))); return d < 1 ? 0.2 : null; });
  F.paint(1, (x, y) => { const d = Math.hypot(x - c, y - c) / (104 * ro(Math.atan2(y - c, x - c))); return d < 1 ? (d > 0.92 ? -0.4 : 0) : null; });
  // Scorch round the boots (the middle), ragged.
  F.paint(2, (x, y) => { const d = Math.hypot(x - c, (y - c - 10) * 0.8); return d < 50 && r() < 1.1 - d / 50 ? 0 : null; });
  // The river: in from the back edge, between the boots, out to the right. Bed (crust) first, then the iron.
  // Fix 1b: then it splits and crosses the whole front of the piece, left to right, the first thing the camera sees.
  const RIVS: [number, number][][] = [[[c, -4], [c, c + 30], [c + 36, c + 54], [c + 76, c + 58], [N + 4, c + 60]], [[c, c + 30], [c - 36, c + 56], [c - 76, c + 60], [-4, c + 63]]];
  const rd = (x: number, y: number) => { let d = 1e9; for (const RIV of RIVS) for (let k = 0; k + 1 < RIV.length; k++) d = Math.min(d, seg(x, y, RIV[k][0], RIV[k][1], RIV[k + 1][0], RIV[k + 1][1])); return d; };
  const rw = wobble(29, 0.25);
  F.paint(2, (x, y) => (rd(x, y) < 17 * rw(y * 0.05) ? -0.3 : null));
  F.paint(3, (x, y) => { const d = rd(x, y), w = 11 * rw(y * 0.05 + 1); return d < w ? (1 - d / w) * 0.6 : null; }, true);
  // A spur off the river feeding the moulds along the back left.
  const SP: [number, number, number, number] = [c - 2, c - 50, 30, c - 70];
  F.paint(2, (x, y) => (seg(x, y, ...SP) < 6.5 ? -0.3 : null));
  F.paint(3, (x, y) => (seg(x, y, ...SP) < 3.2 ? 0 : null), true);
  // Four ingot moulds under the spur: iron frames, two full of glowing iron, two cooled dark.
  for (let k = 0; k < 4; k++) {
    const mx = 22 + k * 22, my = c - 84 + k * 4;
    F.paint(5, (x, y) => (rbox(x, y, mx, my, 10, 7, 2) < 0 ? 0.6 + (rbox(x, y, mx, my, 10, 7, 2) > -2.5 ? 0.6 : 0) : null));
    F.paint(k < 2 ? 3 : 6, (x, y) => (rbox(x, y, mx, my, 7, 4, 1.5) < 0 ? 0.1 : null), k < 2);
  }
  // Sprues: short rusted bars broken off the casting, lying about.
  for (const [ax, ay, bx, by] of [[150, 56, 172, 70], [44, 70, 60, 88], [168, 150, 176, 170]]) F.paint(4, (x, y) => (seg(x, y, ax, ay, bx, by) < 4 ? 1 - seg(x, y, ax, ay, bx, by) * 0.15 : null));
  const { map, glow } = F.draw(17);
  return { map, glow, vents: [] };
}

/**
 * The Flue (batch 6 fix 7f; batch 9 fix 1d, 17 Dec 2026): the foot of the great chimney. The round flue mouth in the
 * floor read as a pit, a vent or a steaming basin (rerun7: Flue 6 of 12 twice, wrong answers the Foundry and the
 * Ashvents), so the chimney itself is the subject now: SOLID.flue stands its square firebrick foot at the back of the
 * room and flueStack runs the stack up out of the picture. This floor piece is only the soot that falls out of it: a
 * black fan of soot spilled forward from the clean-out, a few fallen sooted bricks, flakes. No ring, no pit.
 */
function flue(): { map: HTMLCanvasElement; glow: HTMLCanvasElement | null; vents: [number, number][] } {
  const N = 224, c = N / 2, F = new Field(N, [
    { ramp: R.soot, base: 1.2, nz: 0.6, k: 4 },              // 0 soot, the fan's thin edge
    { ramp: R.soot, base: 2.6, nz: 0.9, k: 6 },              // 1 soot heaped
    { ramp: W.ash, base: 1.6, k: 8, nz: 0.5 },               // 2 fallen firebrick, sooted
    { ramp: W.ash, base: 3.0, nz: 0.4 },                     // 3 grey flakes
  ]);
  const r = rng(37), speck = Array.from({ length: N * N }, () => r()), fan = wobble(53, 0.18);
  // The fan: from under the chimney's clean-out (middle front, y ~ c + 40) spreading toward the camera and sideways.
  const ox = c, oy = c + 36; // the clean-out: the foot's front face (0.31 - FLUE_STACK.back of the side ahead of the middle)
  const fd = (x: number, y: number) => { const dx = x - ox, dy = (y - oy) * 1.25; return Math.hypot(dx, Math.max(dy, -10) * (dy < 0 ? 3 : 1)) / (70 * fan(Math.atan2(dy, dx))); };
  F.paint(0, (x, y) => { const d = fd(x, y); return d < 1 && speck[(y | 0) * N + (x | 0)] > d * d * 0.9 ? 0 : null; });
  F.paint(1, (x, y) => { const d = fd(x, y); return d < 0.62 ? (1 - d / 0.62) * 1.6 : null; });
  // Fallen bricks, sooted, lying about the fan.
  for (const [bx, by, an] of [[c - 50, c + 62, 0.4], [c + 44, c + 70, -0.3], [c + 10, c + 92, 1.2], [c - 22, c + 84, -0.9], [c + 62, c + 40, 0.2]]) {
    const ca = Math.cos(an), sa = Math.sin(an);
    F.paint(2, (x, y) => { const u = (x - bx) * ca + (y - by) * sa, v = -(x - bx) * sa + (y - by) * ca; return Math.abs(u) < 8 && Math.abs(v) < 4 ? 1 - Math.abs(v) * 0.15 : null; });
  }
  F.paint(3, (x, y) => (fd(x, y) < 0.9 && speck[(y | 0) * N + (x | 0)] < 0.025 ? 0 : null));
  const { map, glow } = F.draw(43);
  return { map, glow, vents: [] };
}

/** The Strongroom: an open coffer of brass-banded clay spilling the hoard's gold, between two heaps of banked coal. */
function hoard(): { map: HTMLCanvasElement; glow: HTMLCanvasElement | null; vents: [number, number][] } {
  const N = 224, c = N / 2, F = new Field(N, [
    { ramp: W.ash, base: 0.9, nz: 0.8, k: 8 },               // 0 coal lumps
    { ramp: W.ash, base: 2.4, k: 7, nz: 0.6 },               // 1 coal faces catching the light
    { ramp: W.clay, base: 2.6, k: 6, nz: 0.5 },              // 2 the coffer's fired clay
    { ramp: R.gold, base: 2.3, k: 8, nz: 0.4 },              // 3 brass bands and studs
    { ramp: R.gold, base: 2.9, k: 9, nz: 0.9 },              // 4 coins
    { ramp: W.ink, base: 0.4, nz: 0.3 },                     // 5 the coffer's dark inside
  ]);
  const r = rng(53);
  // Coal heaps as piles of round lumps (each lump a little dome), two of them either side.
  const lumps: [number, number, number][] = [];
  for (const [px, py, pr] of [[c - 62, c - 40, 40], [c + 60, c + 44, 36]] as [number, number, number][]) {
    for (let k = 0; k < 90; k++) { const a = r() * 6.28, d = Math.pow(r(), 0.75) * pr * 0.85; lumps.push([px + Math.cos(a) * d, py + Math.sin(a) * d, 5 + r() * 5 + (1 - d / pr) * 3]); }
  }
  const lumpH = (x: number, y: number) => { let best: number | null = null; for (const [lx, ly, lr] of lumps) { const d = Math.hypot(x - lx, y - ly); if (d < lr) { const h = Math.sqrt(1 - (d / lr) ** 2) * lr * 0.12 + (lr - 5) * 0.08; if (best === null || h > best) best = h; } } return best; };
  F.paint(0, lumpH);
  F.paint(1, (x, y) => { const h = lumpH(x, y); return h !== null && r() < 0.3 ? h : null; });
  // Coins spilled in a fan from the coffer's open mouth across the floor (each coin a small disc), under the coffer.
  const coins: [number, number, number][] = [];
  for (let k = 0; k < 150; k++) { const a = -0.5 + (r() - 0.5) * 1.6, d = 20 + Math.pow(r(), 0.7) * 70; coins.push([c + Math.cos(a + Math.PI / 2) * d * 0.9 - 4, c + Math.sin(a + Math.PI / 2) * d * 0.7 + 10, 3.5 + r() * 2]); }
  F.paint(4, (x, y) => { for (const [cx, cy, cr] of coins) { const d = Math.hypot(x - cx, y - cy); if (d < cr) return 0.4 + (d < cr - 1.5 ? 0.25 : 0); } return null; });
  // The coffer: a rounded box seen from above, lid thrown back (top), dark inside heaped with gold.
  const box = (x: number, y: number, cx: number, cy: number, hw: number, hh: number, rr: number) => { const qx = Math.max(Math.abs(x - cx) - hw + rr, 0), qy = Math.max(Math.abs(y - cy) - hh + rr, 0); return Math.hypot(qx, qy) - rr; };
  const bx = c - 4, by = c - 6;
  F.paint(2, (x, y) => (box(x, y, bx, by - 34, 40, 10, 4) < 0 ? 0.6 : null));                 // the lid, thrown back
  F.paint(3, (x, y) => (box(x, y, bx, by - 34, 40, 10, 4) < 0 && (Math.abs(x - bx - 22) < 4 || Math.abs(x - bx + 22) < 4) ? 1 : null));
  F.paint(2, (x, y) => { const d = box(x, y, bx, by, 44, 26, 6); return d < 0 ? 1.2 - Math.max(0, d + 6) * 0.08 : null; });
  F.paint(5, (x, y) => (box(x, y, bx, by, 36, 18, 4) < 0 ? -1 : null));
  F.paint(4, (x, y) => (box(x, y, bx, by + 3, 34, 15, 4) < 0 && r() < 0.75 ? -0.2 + r() * 0.5 : null));  // gold heaped inside
  F.paint(3, (x, y) => { const d = box(x, y, bx, by, 44, 26, 6); return d < 0 && d >= -8 && (Math.abs(x - bx - 22) < 4 || Math.abs(x - bx + 22) < 4) ? 1.4 : null; });
  F.paint(3, (x, y) => (Math.hypot(x - bx, y - by - 24) < 5 ? 1.6 : null));                    // the lock plate
  const { map, glow } = F.draw(59);
  return { map, glow, vents: [] };
}

/** The Hammerdeep: a great anvil on its iron-banded block, with a hammer laid by and a heavy chain coiled round. */
function hammerdeep(): { map: HTMLCanvasElement; glow: HTMLCanvasElement | null; vents: [number, number][] } {
  const N = 224, c = N / 2, F = new Field(N, [
    { ramp: W.sand, base: 2.4, k: 5, nz: 0.7 },              // 0 the oak block
    { ramp: R.rust, base: 2.6, k: 6, nz: 0.5 },              // 1 its rusted iron bands
    { ramp: R.iron, base: 2.6, k: 9, nz: 0.4 },              // 2 the anvil
    { ramp: R.iron, base: 4.3, k: 6, nz: 0.4 },              // 3 the anvil's worn bright face
    { ramp: R.steel, base: 2.4, k: 10, nz: 0.3 },            // 4 chain links
    { ramp: W.sand, base: 3.1, k: 6, nz: 0.5 },              // 5 hammer haft
  ]);
  // The chain: oval links along a wide loop round everything (painted first, so the block lies over it).
  const links = 30, LR = 96;
  F.paint(4, (x, y) => {
    for (let k = 0; k < links; k++) {
      const a = (k / links) * 6.28, lx = c + Math.cos(a) * LR, ly = c + Math.sin(a) * LR * 0.86;
      const t = a + Math.PI / 2, ux = Math.cos(t), uy = Math.sin(t), dx = x - lx, dy = y - ly;
      // Every other link stands on edge (a bar), the rest lie flat (an oval ring).
      const along = dx * ux + dy * uy, across = -dx * uy + dy * ux;
      if (k % 2) { if (Math.abs(along) < 7 && Math.abs(across) < 2.2) return 0.8; }
      else { const e = Math.hypot(along / 9, across / 6); if (e < 1 && e > 0.5) return 0.4 + Math.sin(((e - 0.5) / 0.5) * Math.PI) * 0.6; }
    }
    return null;
  });
  // The block: a round oak stump with two iron bands.
  F.paint(0, (x, y) => { const d = Math.hypot(x - c, y - c); return d < 62 ? 0.8 + Math.sqrt(1 - (d / 62) ** 2) * 0.4 : null; });
  F.paint(1, (x, y) => { const d = Math.hypot(x - c, y - c); return (d >= 55 && d < 62) || (d >= 40 && d < 44) ? 1.1 : null; });
  // Growth rings on the stump's top.
  F.paint(0, (x, y) => { const d = Math.hypot(x - c, y - c); return d < 38 && Math.abs((d % 9) - 4.5) < 0.6 ? 0.5 : null; });
  // The anvil from above: a waisted body, a long tapering horn to the left, a square heel to the right.
  const ax = c + 6, ay = c;
  const anvil = (x: number, y: number) => {
    const dx = x - ax, dy = y - ay;
    if (dx >= -30 && dx <= 46 && Math.abs(dy) < 20 - (dx > -6 && dx < 22 ? 4 * Math.sin(((dx + 6) / 28) * Math.PI) : 0)) return true;   // the face, waisted
    if (dx < -30 && dx > -82) { const w = 18 * ((dx + 82) / 52) ** 0.8; return Math.abs(dy) < w; }                                   // the horn
    return false;
  };
  // Its shadow on the block first (down-right), then the body, then the face.
  F.paint(1, (x, y) => (anvil(x - 5, y - 5) && Math.hypot(x - c, y - c) < 62 ? -0.6 : null));
  F.paint(2, (x, y) => (anvil(x, y) ? 1.6 : null));
  F.paint(3, (x, y) => { const dx = x - ax, dy = y - ay; return anvil(x, y) && dx > -26 && dx < 42 && Math.abs(dy) < 13 ? 1.9 : null; });
  F.paint(2, (x, y) => { const dx = x - ax - 34, dy = y - ay; return (Math.abs(dx) < 3.5 && Math.abs(dy) < 3.5) || Math.hypot(dx - 7, dy) < 2.5 ? 1.2 : null; });  // hardy + pritchel holes
  // The hammer laid across the block's lower right: haft, then the iron head.
  F.paint(5, (x, y) => (seg(x, y, c + 20, c + 34, c + 84, c + 70) < 4.5 ? 1.2 : null));
  F.paint(2, (x, y) => (seg(x, y, c + 8, c + 46, c + 30, c + 22) < 9 ? 1.6 + (1 - seg(x, y, c + 8, c + 46, c + 30, c + 22) / 9) * 0.6 : null));
  const { map, glow } = F.draw(67);
  return { map, glow, vents: [] };
}

/** The Pressworks (boss rooms only, batch 6 fix 7b): a press bed from above, a bolted iron bolster with T-slots, a rusted die
 * sunk in it, and a pale clay blank in the die stamped with the Court's seal. */
function pressworks(): { map: HTMLCanvasElement; glow: HTMLCanvasElement | null; vents: [number, number][] } {
  const N = 224, c = N / 2, F = new Field(N, [
    { ramp: R.iron, base: 1.6, k: 6, nz: 0.5 },              // 0 the bolster plate
    { ramp: R.iron, base: 0.4, k: 4, nz: 0.3 },              // 1 T-slots and the die's gap
    { ramp: R.iron, base: 3.4, k: 8, nz: 0.3 },              // 2 bolt heads
    { ramp: R.rust, base: 2.6, k: 6, nz: 0.6 },              // 3 the die
    { ramp: W.clay, base: 3.6, k: 5, nz: 0.5 },              // 4 the clay blank
    { ramp: R.rust, base: 1.4, k: 7, nz: 0.3 },              // 5 the seal stamped into it
  ]);
  const H = 92;
  // The bolster: a square plate with chamfered corners.
  F.paint(0, (x, y) => { const dx = Math.abs(x - c), dy = Math.abs(y - c); return dx < H && dy < H && dx + dy < H * 1.75 ? 1 - Math.max(dx, dy) / H * 0.3 : null; });
  // Two T-slots across it, left and right of the die.
  F.paint(1, (x, y) => { const dx = Math.abs(x - c), dy = Math.abs(y - c); return dy < H - 8 && Math.abs(dx - 70) < 4 ? 0.2 : null; });
  // Bolt heads: four corners and along the slots.
  const bolts: [number, number][] = [[-78, -78], [78, -78], [-78, 78], [78, 78], [-70, -40], [70, -40], [-70, 40], [70, 40]];
  F.paint(2, (x, y) => { for (const [bx, by] of bolts) { const d = Math.hypot(x - c - bx, y - c - by); if (d < 6) return 1 + Math.sqrt(1 - (d / 6) ** 2) * 0.8; } return null; });
  // The die: a round rusted iron block sunk in the plate, with a dark gap round it.
  F.paint(1, (x, y) => (Math.hypot(x - c, y - c) < 54 ? 0.1 : null));
  F.paint(3, (x, y) => { const d = Math.hypot(x - c, y - c); return d < 50 ? 0.9 + (d > 42 ? 0.4 : 0) : null; });
  // The blank: a pale clay disc, domed, and the seal pressed into it (a ring with a crowned bar).
  F.paint(4, (x, y) => { const d = Math.hypot(x - c, y - c); return d < 36 ? 0.8 + Math.sqrt(1 - (d / 36) ** 2) * 0.5 : null; });
  F.paint(5, (x, y) => {
    const dx = x - c, dy = y - c, d = Math.hypot(dx, dy);
    if (d > 20 && d < 25) return 0.2;
    if (Math.abs(dy - 4) < 3 && Math.abs(dx) < 13) return 0.2;
    if (dy < 2 && dy > -14 && Math.abs(dx) < 13 && Math.abs(Math.abs(dx) - (dy + 14) * 0.5 - 2) < 2.5) return 0.2;
    return null;
  });
  const { map, glow } = F.draw(83);
  return { map, glow, vents: [] };
}

/** Each landmark: its painter, and its size as a share of its room's radius (diameter = 2 x share x radius). */
export const LANDMARK: Partial<Record<string, { draw: () => { map: HTMLCanvasElement; glow: HTMLCanvasElement | null; vents: [number, number][] }; share: number }>> = {
  ashvents: { draw: ashvents, share: 0.5 },
  crucible: { draw: crucible, share: 0.55 },
  smeltery: { draw: smeltery, share: 0.55 },
  flue: { draw: flue, share: 0.62 },
  hoard: { draw: hoard, share: 0.5 },
  hammerdeep: { draw: hammerdeep, share: 0.5 },
};
/** Landmarks drawn only in the boss room (batch 6 fix 7b): the Pressworks' map rooms already read (the press frames). */
export const BOSS_LANDMARK: Partial<Record<string, { draw: () => { map: HTMLCanvasElement; glow: HTMLCanvasElement | null; vents: [number, number][] }; share: number }>> = {
  ...LANDMARK, pressworks: { draw: pressworks, share: 0.5 }, crucible: { draw: () => crucible(false), share: 0.55 },
};

/** One placed landmark: middle (3D units), floor height, turn about y, and its side in 3D units. */
export type LandmarkAt = { x: number; z: number; y: number; yaw: number; size: number };

/**
 * The map's landmarks as one instanced mesh (one draw), flat on the floor, lit (so the room lights fall on it), with the
 * glow pixels in the emissive map. `smoke` returns each vent's floor point, for the steam batch the map already draws.
 */
export function landmarkMesh(place: string, at: LandmarkAt[]): { mesh: THREE.InstancedMesh; smoke: THREE.Vector3[] } | null {
  const lm = BOSS_LANDMARK[place]; if (!lm || !at.length) return null;
  const art = lm.draw();
  const map = nearestTex(art.map);
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.9, metalness: 0.02, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  if (art.glow) { mat.emissive.set('#ffffff'); mat.emissiveMap = nearestTex(art.glow); mat.emissiveIntensity = 0.9; }
  // Transparent texels outside the shape: the canvas is clear there, so alphaTest cuts them.
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat, at.length);
  const smoke: THREE.Vector3[] = [];
  at.forEach((p, i) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.yaw, 0));
    mesh.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(p.size, 1, p.size)));
    for (const [u, v] of art.vents) smoke.push(new THREE.Vector3(u * p.size, 0, v * p.size).applyQuaternion(q).add(new THREE.Vector3(p.x, p.y, p.z)));
  });
  mesh.instanceMatrix.needsUpdate = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.renderOrder = 0;
  return { mesh, smoke };
}


/**
 * Batch 6 fixes 7f/7g, shared with the boss rooms by 7k/7l (16 Dec 2026): the Ashvents' grates throw flame jets (glow
 * sprites standing on each grate). Glow is one draw for all the landmarks (kilnDressing without the Kiln's smoke
 * shadow). `smoke` is landmarkMesh's vent points, in order. The Flue has its own dressing (fix 7p, flueStack below).
 * `standing` says which pieces have their SOLID up (the boss room's near piece stays flat). Null where the place has neither.
 */
export function landmarkDressing(place: string, at: LandmarkAt[], smoke: THREE.Vector3[], saver: boolean, floorY: number, standing: (piece: number) => boolean = () => true, lean?: number): { group: THREE.Group; tick: (t: number, hx?: number, hz?: number, near?: readonly { x: number; z: number }[]) => void } | null {
  if (place === 'flue') return flueStack(at.filter((_, k) => standing(k)), saver, lean);
  const glow: Placed[] = [], shafts: Shaft[] = [];
  if (place === 'ashvents') {
    // Fix 1c: on a piece with its vent stacks standing, the jets leap from their mouths (the second stack is 0.9 as tall).
    const per = Math.max(1, smoke.length / at.length);
    smoke.forEach((v, k) => {
      const pc = Math.floor(k / per), sz = at[pc].size, up = standing(pc) ? ASH_STACKS.h * (k % per ? 0.9 : 1) * sz : 0, f0 = up ? 0.7 : 1;
      for (const [dx, f] of [[0, 1], [-0.04, 0.7], [0.04, 0.75]] as const) glow.push({ pos: v.clone().add(new THREE.Vector3(dx * sz, 0.02 + up, 0.02)), q: new THREE.Quaternion(), kind: GLOW.flame, w: 0.2 * sz * f * f0, h: 0.42 * sz * f * f0, ph: k * 2.1 + dx * 9, sp: 11 + k % 3, gain: 1.5 });
    });
  }
  if (!glow.length && !shafts.length) return null;
  const d = kilnDressing({ lit: [], glow, puffs: [], shafts, saver, noShadow: true, bounds: { w: 1, d: 1, cx: 0, cz: 0, y: floorY } });
  const last: number[] = at.map(() => 1), n = glow.length / at.length;
  return {
    group: d.group,
    tick: (t, hx, hz, near) => {
      d.tick(t);
      if (hx === undefined || hz === undefined) return;
      at.forEach((p, j) => {
        // Step 5zzzzk: they die down beside a boss too (`near`): the light washed Cousin Fork out.
        const k = Math.min(ventFade(p, hx, hz), ...(near ?? []).map((q) => ventFade(p, q.x, q.z)));
        if (Math.abs(k - last[j]) < 0.01) return;
        last[j] = k;
        for (let i = j * n; i < (j + 1) * n; i++) d.setGain(i, k);
      });
    },
  };
}

/**
 * Batch 16 step 5zzk (hero-visibility check, 22 Dec 2026): the Ashvents' party starts beside the entrance vents, and the
 * jets' and fume's light washed all four heroes out in 3D. The fire and fume die down to `low` while your hero is within
 * `near` sides of the pair and come back by `far`; the stacks themselves stay, shaded
 * to `stack`, so the place still reads (0.3 until batch 16 step 5zzzzs: "black blobs", impatient casual).
 */
export const VENT_FADE = { near: 0.9, far: 1.5, low: 0.12, stack: 0.55 };
export function ventFade(p: { x: number; z: number; size: number }, hx: number, hz: number, low = VENT_FADE.low): number {
  const u = Math.min(1, Math.max(0, (Math.hypot(hx - p.x, hz - p.z) / p.size - VENT_FADE.near) / (VENT_FADE.far - VENT_FADE.near)));
  return low + (1 - low) * u * u * (3 - 2 * u);
}

/**
 * Batch 6 fix 7p (16 Dec 2026), stood on the floor by batch 9 fix 1d (17 Dec 2026). The Flue has no bright light at all
 * (7o's white shaft read as the Glarewell). Its chimney: SOLID.flue's square firebrick foot stands at the back of the
 * room, and on it the stack, a tall round shaft of sooted firebrick leaning back from the camera so it runs up out of the
 * top of the picture. Soot falls: dark flakes drifting down in front of the stack onto the soot fan below (no smoke
 * column: rising grey puffs read as the Foundry's steam, rerun7). FLUE_STACK holds the numbers. Two draws for all the
 * chimneys (stack, soot).
 */
export const FLUE_STACK = {
  lean: 0.55,        // the stack's lean back from the camera (rad)
  baseH: 0.42,       // the firebrick foot's height (share of the landmark's side): the stack starts on top of it
  back: 0.16,        // the foot stands this far back of the piece's middle (share of the side): the soot fan lies in front
  len: 8,            // the stack's length, up out of the picture (longer reached into the camera of the room north of it)
  r: 0.26,           // its radius, as a share of the landmark's side (the foot is 0.62 across)
  flakes: 48,        // soot flakes per chimney
  // Batch 14 step 6 (18 Dec 2026): the stack runs up the picture over everything behind its foot, so a fight there (the
  // raid's named fight guarding the boss door stands behind one) was hidden. The stacks hide while the hero is within
  // `hideX` sides of a foot across and less than `hideZ` sides in front of its middle (its front face) or behind it as far as the stack reaches; the foot stays.
  hideX: 1.4,
  hideZ: 0.3,
  // Batch 16 step 5g (19 Dec panel, co-op duo B3: "a dark slab with white speckles" over the fight; the stack and its
  // soot standing between the camera and the party at a Flue room's start): the camera looks down at `pitch` degrees
  // (renderer.ts CAM_PITCH), so the leaning stack covers the floor behind it as far as its top's sight line meets the
  // floor, not only as far as the stack leans. flueStackHides reaches that far.
  pitch: 55,
  fall: 0.09,        // how fast a flake falls (fall lengths a second)
  size: 0.5,         // a flake's size (3D units)
  col: '#1a1614',    // soot
  alpha: 0.85,       // a flake's peak opacity
};
function stackCanvas(): HTMLCanvasElement {
  // Sooted firebrick round the stack: W.ash bricks in courses (half-brick offset), ink mortar, soot streaks running down.
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const k = c.getContext('2d')!, r = rng(71);
  k.fillStyle = W.ink[0]; k.fillRect(0, 0, 64, 128);
  for (let row = 0; row < 16; row++) for (let col = 0; col < 4; col++) {
    const x = col * 16 + (row % 2 ? 8 : 0), y = row * 8;
    k.fillStyle = W.ash[r() < 0.25 ? 1 : r() < 0.7 ? 2 : 3];
    k.fillRect(x + 1, y + 1, 14, 6); if (x + 16 > 64) k.fillRect(x - 64 + 1, y + 1, 14, 6);
  }
  // Soot running down from the top.
  for (let i = 0; i < 10; i++) { const x = r() * 64, w = 2 + r() * 5; const g = k.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(8,6,6,0.7)'); g.addColorStop(1, 'rgba(8,6,6,0)'); k.fillStyle = g; k.fillRect(x, 0, w, 50 + r() * 50); }
  return c;
}
/** `lean`: 0 in the boss room, whose chimney stands at the back wall (batch 17 step 11q: leaning, it ran through the wall). */
function flueStack(at: LandmarkAt[], saver: boolean, lean: number = FLUE_STACK.lean): { group: THREE.Group; tick: (t: number, hx?: number, hz?: number) => void } {
  const S = FLUE_STACK, group = new THREE.Group();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-lean, 0, 0, 'YXZ'));
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q); // up the stack: up and back from the camera
  // The stacks: round shafts standing on the foot's top, one merged mesh (open at the top, out of the picture).
  const geos = at.map((p) => {
    const r = p.size * S.r, foot = new THREE.Vector3(p.x, p.y + (S.baseH + 0.08) * p.size, p.z - S.back * p.size);
    return new THREE.CylinderGeometry(r, r * 1.08, S.len, 20, 1, true).translate(0, S.len / 2, 0).applyQuaternion(q).translate(foot.x, foot.y, foot.z);
  });
  const tex = nearestTex(stackCanvas()); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 6);
  // Batch 16 step 5g: each chimney's vertex range in the merged mesh, so one stack can fold away (onto its foot) while the
  // others stand; still one draw. Was the whole mesh hidden or shown together.
  const ranges: [number, number][] = [];
  let v0 = 0;
  for (const g of geos) { const n = g.attributes.position.count; ranges.push([v0, n]); v0 += n; }
  const stackGeo = mergeGeometries(geos)!;
  const stackPos = stackGeo.attributes.position as THREE.BufferAttribute, stackHome = Float32Array.from(stackPos.array as Float32Array);
  const down = at.map(() => false);
  const stack = new THREE.Mesh(stackGeo, seeThrough(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0, side: THREE.DoubleSide })));
  for (const g of geos) g.dispose();
  stack.castShadow = false; stack.receiveShadow = !saver; stack.frustumCulled = false; group.add(stack);
  // The soot: flakes falling from high in front of the stack down onto the fan, drifting, fading in and out.
  const per = S.flakes, N = Math.max(1, at.length * per), pos = new Float32Array(N * 3), r = rng(29), ph = Float32Array.from({ length: N }, (_, i) => (i % per) / per + r() * 0.03), sw = Float32Array.from({ length: N }, () => r() * 6.28), ox = Float32Array.from({ length: N }, () => r() - 0.5);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const alpha = new Float32Array(N); geo.setAttribute('aA', new THREE.BufferAttribute(alpha, 1));
  const c = document.createElement('canvas'); c.width = c.height = 16; const k = c.getContext('2d')!;
  k.fillStyle = '#fff'; k.beginPath(); k.moveTo(3, 6); k.lineTo(10, 2); k.lineTo(14, 9); k.lineTo(6, 14); k.closePath(); k.fill();
  const mat = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), color: S.col, size: S.size, transparent: true, depthWrite: false, opacity: S.alpha, fog: false });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aA; varying float vA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA = aA;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA;').replace('#include <opaque_fragment>', 'diffuseColor.a *= vA;\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'flueSoot';
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = -0.5; group.add(pts);
  const v = new THREE.Vector3();
  const tick = (t: number, hx?: number, hz?: number) => {
    if (hx !== undefined && hz !== undefined) {
      let moved = false;
      at.forEach((p, j) => {
        const hide = flueStackHides([p], hx, hz);
        if (hide === down[j]) return;
        down[j] = hide; moved = true;
        const [a, n] = ranges[j], arr = stackPos.array as Float32Array;
        if (!hide) arr.set(stackHome.subarray(a * 3, (a + n) * 3), a * 3);
        else for (let i = a; i < a + n; i++) arr.set([p.x, p.y, p.z - S.back * p.size], i * 3);
      });
      if (moved) stackPos.needsUpdate = true;
      stack.visible = down.some((d) => !d);
    }
    at.forEach((p, j) => {
      // Down from up the stack's front to the fan in front of the foot, swaying as they fall.
      const top = new THREE.Vector3(p.x, p.y + S.baseH * p.size, p.z - S.back * p.size).addScaledVector(up, p.size * 0.9), ground = new THREE.Vector3(p.x, p.y + 0.05, p.z + p.size * 0.3), wid = p.size * 0.4;
      for (let i = 0; i < per; i++) {
        const n = j * per + i, f = (t * S.fall + ph[n]) % 1;
        v.lerpVectors(top, ground, f); v.z += p.size * 0.3 * (1 - f);
        v.x += ox[n] * wid + Math.sin(sw[n] + t * 1.3) * p.size * 0.05;
        pos.set([v.x, v.y, v.z], n * 3);
        alpha[n] = down[j] ? 0 : Math.min(1, f * 6) * Math.min(1, (1 - f) * 6);
      }
    });
    geo.attributes.position.needsUpdate = true; (geo.attributes.aA as THREE.BufferAttribute).needsUpdate = true;
  };
  tick(0);
  return { group, tick };
}

/**
 * Batch 14 step 6: whether the hero at (hx, hz) (3D units) stands where a Flue stack would cover the fight round them.
 * Batch 16 step 5g: also when the chimney is behind the hero (south, toward the camera): its stack then stands between
 * the camera and the floor at the bottom of the picture, a dark slab over the ability buttons (co-op duo, 19 Dec). The
 * stack stands only when its chimney is ahead of the hero, at the back of the picture, where it runs up out of it.
 */
export function flueStackHides(at: { x: number; z: number; size: number }[], hx: number, hz: number): boolean {
  const S = FLUE_STACK;
  // Behind as far as the stack covers the floor from the camera: its lean back (length times the sine of the lean),
  // plus the floor its top hides from a camera looking down at S.pitch (its height over the tangent of the pitch).
  // Batch 16 step 5g: was the lean alone, so a hero just past it, in the room behind, stood under the stack's top.
  const cot = 1 / Math.tan((S.pitch * Math.PI) / 180);
  return at.some((p) => {
    const foot = p.z - S.back * p.size;
    const reach = S.len * Math.sin(S.lean) + (S.baseH * p.size + S.len * Math.cos(S.lean)) * cot;
    if (hz <= foot - reach) return true;
    return Math.abs(hx - p.x) < p.size * S.hideX && hz < foot + p.size * S.hideZ;
  });
}

/**
 * Batch 9 fix 1d (17 Dec 2026): the chimney's foot. A square stump of sooted firebrick in courses (each course a little
 * proud or shy of the last, so the courses read from the top camera), two iron bands, a black clean-out arch at the
 * front with soot spilling out of it. The round stack (flueStack) stands on its top. Units: 1 = the floor piece's side.
 */
function flueChimney(): THREE.BufferGeometry {
  const B = W.ash, P: SolidPart[] = [], rr = rng(67), H = FLUE_STACK.baseH, D = 0.62, C = 8;
  for (let k = 0; k < C; k++) {
    // A course: four sides of bricks (bricks along x on the front and back, along z on the sides), half-brick offset.
    const y = (k + 0.5) * (H / C), hh = H / C - 0.006, inset = (k % 2 ? 0.006 : 0) + k * 0.004, w = D - inset * 2;
    const nb = 4, bl = w / nb;
    for (let j = 0; j < nb + (k % 2); j++) {
      const off = k % 2 ? -bl / 2 : 0, x0 = Math.max(-w / 2, -w / 2 + off + j * bl), x1 = Math.min(w / 2, -w / 2 + off + (j + 1) * bl), bw = x1 - x0 - 0.008;
      if (bw <= 0.01) continue;
      for (const z of [w / 2 - 0.03, -w / 2 + 0.03]) P.push({ g: new THREE.BoxGeometry(bw, hh, 0.06).translate((x0 + x1) / 2, y, z), ramp: B, base: 0.9 + rr() * 1.2, jit: 0.5 });
      for (const x of [w / 2 - 0.03, -w / 2 + 0.03]) P.push({ g: new THREE.BoxGeometry(0.06, hh, bw).translate(x, y, (x0 + x1) / 2), ramp: B, base: 0.7 + rr() * 1.2, jit: 0.5 });
    }
  }
  // The mortar core (dark, shows in the joints) and the cap the stack sits on.
  P.push({ g: new THREE.BoxGeometry(D - 0.05, H, D - 0.05).translate(0, H / 2, 0), ramp: W.ink, base: 0.4, jit: 0.3 });
  // The cap slopes up to the stack (a flat top caught the room's lamp and shone like a pale plinth).
  P.push({ g: new THREE.CylinderGeometry(FLUE_STACK.r * 1.08, ((D + 0.03) / 2) * Math.SQRT2, 0.09, 4, 1).rotateY(Math.PI / 4).translate(0, H + 0.045, 0), ramp: R.soot, base: 1.5, jit: 0.6 });
  // Two iron bands.
  for (const y of [H * 0.3, H * 0.78]) P.push({ g: new THREE.BoxGeometry(D + 0.02, 0.025, D + 0.02).translate(0, y, 0), ramp: R.iron, base: 2.4, jit: 0.4 });
  // The clean-out: a black arch low in the front face, soot heaped out of it.
  P.push({ g: new THREE.BoxGeometry(0.2, 0.14, 0.04).translate(0, 0.07, D / 2 + 0.001), ramp: W.ink, base: 0, jit: 0 });
  P.push({ g: new THREE.CylinderGeometry(0.1, 0.1, 0.04, 10, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, 0.14, D / 2 + 0.001), ramp: W.ink, base: 0, jit: 0 });
  P.push({ g: new THREE.SphereGeometry(0.16, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.2, 0.35, 0.8).translate(0, 0, D / 2 + 0.06), ramp: R.soot, base: 2.4, jit: 1 });
  return solidGeo(P, 71).translate(0, 0, -FLUE_STACK.back);
}

/**
 * Batch 6 fixes 7i/7j (16 Dec 2026): the landmarks that stand up. From the top camera a flat cauldron read as a floor
 * disc (Kiln heat, a vent) and a flat cast leg as a cannon lying on a mat (the Hammerdeep): playtesters/reports/
 * 2026-12-16-places-rerun2. So the Crucible's pot and the Smeltery's leg are real low-poly solids, faceted in the place
 * ramps (each face picks a ramp step, lit from the top left like the pixel kit), standing on their floor piece.
 * Units: 1 = the floor piece's side. Glowing faces carry `glow` (their colour added as emission). One instanced draw.
 */
type SolidPart = { g: THREE.BufferGeometry; ramp: string[]; base: number; jit?: number; glow?: number };
function solidGeo(parts: SolidPart[], seed: number): THREE.BufferGeometry {
  const r = rng(seed), out: THREE.BufferGeometry[] = [];
  const L = new THREE.Vector3(-0.5, 1, -0.4).normalize(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (const p of parts) {
    const g = (p.g.index ? p.g.toNonIndexed() : p.g.clone());
    g.deleteAttribute('uv'); g.deleteAttribute('normal'); g.computeVertexNormals();
    const pos = g.getAttribute('position'), cnt = pos.count, col = new Float32Array(cnt * 3), glw = new Float32Array(cnt);
    for (let i = 0; i < cnt; i += 3) {
      a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
      n.copy(c).sub(b).cross(a.clone().sub(b)).normalize();
      // Flat faces lit from the top left, a little noise, snapped to a ramp step (the kit's look, not smooth plastic).
      const s = p.base + (p.glow ? 0 : n.dot(L) * 1.2) + (r() - 0.5) * (p.jit ?? 0.8);
      const k = new THREE.Color(p.ramp[Math.max(0, Math.min(p.ramp.length - 1, Math.round(s)))]);
      for (let v = 0; v < 3; v++) { col.set([k.r, k.g, k.b], (i + v) * 3); glw[i + v] = p.glow ?? 0; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('glow', new THREE.BufferAttribute(glw, 1));
    out.push(g);
  }
  return mergeGeometries(out, false)!;
}
const lathe = (pts: [number, number][], seg: number) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

/**
 * Batch 8 fix 1a (16 Dec 2026): Grandmother Slag's great pot for the Crucible boss room, one of it, standing at the back.
 * The 7j pot carried a cooled crust broken by long glowing cracks; three small ones round the ring read as "big cooking
 * pots with spoons" (the cracks were the spoons) and 4 of 6 testers named the Kiln (playtesters/reports/
 * 2026-12-16-places-rerun5). So this pot is brimming: a wider, deeper iron belly full to the lip with bright gold-white
 * molten slag (no crust, no lines on it, only a few dark round clots), spilling over the lip at the front right, down
 * the belly and out across the floor in a channel that bends away east along the back (clear of the fight).
 * Units: 1 = the floor piece's side; the channel reaches past the side (floor piece is the spill).
 */
function crucibleBossSolid(long = true): THREE.BufferGeometry {
  const I = R.iron, S = R.slag, A = R.amber, P: SolidPart[] = [];
  // The map rooms' lights are brighter than the boss room's: there glow 0.45 blew the whole pot out in bloom.
  const gk = long ? 1 : 0.1;
  const H = 0.46, RB = 0.4, RL = 0.34;
  P.push({ g: lathe([[0.18, 0.04], [0.3, 0.08], [0.38, 0.16], [RB, 0.25], [0.39, 0.34], [0.36, 0.41], [RL, H - 0.02]], 18), ramp: I, base: 1.2, jit: 0.9 });
  P.push({ g: new THREE.TorusGeometry(RL + 0.012, 0.04, 5, 18).rotateX(Math.PI / 2).translate(0, H, 0), ramp: I, base: 2.0, jit: 0.6 });
  // Brim-full: the molten top sits just under the lip, the brightest steps of the amber ramp (gold-white), lit itself.
  P.push({ g: new THREE.CircleGeometry(RL - 0.005, 18).rotateX(-Math.PI / 2).translate(0, H - 0.008, 0), ramp: A, base: long ? 3.9 : 2.0, jit: 0.7, glow: 0.45 * gk });
  // A few dark round clots floating on it (round, so nothing reads as a spoon).
  const rr = rng(83);
  for (let k = 0; k < 4; k++) {
    const an = rr() * 6.28, d = 0.08 + rr() * 0.16;
    P.push({ g: new THREE.CircleGeometry(0.02 + rr() * 0.02, 7).rotateX(-Math.PI / 2).translate(Math.cos(an) * d, H - 0.004, Math.sin(an) * d), ramp: S, base: 3, jit: 0.8 });
  }
  for (const sx of [-1, 1]) P.push({ g: new THREE.TorusGeometry(0.085, 0.02, 4, 8).rotateY(Math.PI / 2).translate(sx * 0.435, 0.32, 0), ramp: I, base: 2.2, jit: 0.5 });
  // The spill: over the lip at the front right (toward the camera), a wide molten tongue down the belly to the floor.
  const ry = -0.75;
  // Over the lip and down the belly, hugging its wall (segments along the belly's own profile, just proud of it).
  const prof: [number, number][] = [[RL - 0.04, H + 0.004], [RL + 0.035, H + 0.01], [0.375, 0.41], [0.405, 0.34], [0.415, 0.25], [0.395, 0.16], [0.43, 0.02]];
  for (let k = 0; k + 1 < prof.length; k++) {
    const [r1, y1] = prof[k], [r2, y2] = prof[k + 1], len = Math.hypot(r2 - r1, y2 - y1), tilt = Math.atan2(y2 - y1, r2 - r1);
    const w = 0.07 + k * 0.006;
    P.push({ g: new THREE.BoxGeometry(len + 0.012, 0.022, w).rotateZ(tilt).translate((r1 + r2) / 2 + 0.008, (y1 + y2) / 2, 0).rotateY(ry), ramp: A, base: long ? 4 : 2.6, jit: 0.5, glow: 0.45 * gk });
  }
  // The pool at its foot and the channel: a molten run in a dark crust bed, out to the front right, then east.
  const pts: [number, number][] = [[0.37, 0.34], [0.56, 0.44], [0.78, 0.46], [0.96, 0.4], [1.1, 0.34]].slice(0, long ? 5 : 3) as [number, number][];
  P.push({ g: new THREE.CircleGeometry(0.12, 10).rotateX(-Math.PI / 2).translate(0.35, 0.004, 0.32), ramp: S, base: 2, jit: 0.6 });
  P.push({ g: new THREE.CircleGeometry(0.085, 10).rotateX(-Math.PI / 2).translate(0.36, 0.008, 0.33), ramp: A, base: long ? 4 : 2.6, jit: 0.4, glow: 0.4 * gk });
  for (let k = 0; k + 1 < pts.length; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[k + 1], len = Math.hypot(bx - ax, bz - az), an = Math.atan2(bz - az, bx - ax);
    const w = 0.045 - k * 0.006;
    P.push({ g: new THREE.BoxGeometry(len + 0.04, 0.003, w + 0.05).rotateY(-an).translate((ax + bx) / 2, 0.002, (az + bz) / 2), ramp: S, base: 1.5, jit: 0.5 });
    P.push({ g: new THREE.BoxGeometry(len + 0.02, 0.004, w).rotateY(-an).translate((ax + bx) / 2, 0.005, (az + bz) / 2), ramp: A, base: long ? 3.4 : 2.4, jit: 0.5, glow: 0.35 * gk });
  }
  return solidGeo(P, 43);
}

/**
 * Batch 9 fix 1e (17 Dec 2026): Grandmother Slag's pot in the map rooms. The brimming boss pot stood in the map rooms
 * too (batch 9 step 1), but under the map rooms' warm lamps its glowing top and pale rim lit up as "a giant glowing
 * orange pot on orange brick", and 5 of 6 testers named the Kiln (playtesters/reports/2026-12-17-places-rerun8, Crucible
 * trash 1 of 6). So here the pot is old black iron, its top crusted over with grey slag (clinker lumps, one small molten
 * heart still showing: the oldest fire, banked), and the slag has run over the front lip and out across the floor in a
 * wide grey fan as broad as the Smeltery's river, a thin molten seam down its middle. Grey slag on black iron is the
 * Crucible's own read; nothing warm-clay and no orange belly (the Kiln's pots are orange clay).
 * Units: 1 = the floor piece's side; the fan reaches past it toward the camera (+z) and to both sides.
 */
const SLAG_GREY = ['#141416', '#232326', '#36363a', '#4c4b4f', '#67656a', '#8a878a', '#adaaa8'];
function crucibleMapSolid(): THREE.BufferGeometry {
  const I = R.iron, G = SLAG_GREY, A = R.amber, P: SolidPart[] = [], rr = rng(97);
  const H = 0.42, RB = 0.44, RL = 0.37;
  // Black iron belly, wide and deep, three squat feet, a heavy lip, two lugs.
  P.push({ g: lathe([[0.2, 0.05], [0.33, 0.08], [0.41, 0.15], [RB, 0.23], [0.43, 0.31], [0.4, 0.37], [RL, H - 0.02]], 18), ramp: I, base: 0.5, jit: 0.7 });
  for (let k = 0; k < 3; k++) { const an = 0.5 + k * 2.09; P.push({ g: new THREE.CylinderGeometry(0.05, 0.035, 0.08, 6).translate(Math.cos(an) * 0.26, 0.04, Math.sin(an) * 0.26), ramp: I, base: 0.4, jit: 0.4 }); }
  P.push({ g: new THREE.TorusGeometry(RL + 0.015, 0.045, 5, 18).rotateX(Math.PI / 2).translate(0, H, 0), ramp: I, base: 1.2, jit: 0.6 });
  for (const sx of [-1, 1]) P.push({ g: new THREE.TorusGeometry(0.09, 0.022, 4, 8).rotateY(Math.PI / 2).translate(sx * 0.475, 0.3, 0), ramp: I, base: 1.0, jit: 0.5 });
  // The grey slag crust over the top, humped, with clinker lumps on it.
  P.push({ g: new THREE.SphereGeometry(RL, 14, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.18, 1).translate(0, H - 0.02, 0), ramp: G, base: 1.6, jit: 1.2 });
  for (let k = 0; k < 9; k++) {
    const an = rr() * 6.28, d = 0.1 + rr() * 0.22;
    P.push({ g: new THREE.DodecahedronGeometry(0.035 + rr() * 0.035, 0).scale(1, 0.6, 1).translate(Math.cos(an) * d, H + 0.03, Math.sin(an) * d), ramp: G, base: 2.4, jit: 1.2 });
  }
  // One small molten heart still open in the crust, a little to the back (round, no cracks: lines read as spoons).
  P.push({ g: new THREE.CircleGeometry(0.075, 10).rotateX(-Math.PI / 2).translate(-0.06, H + 0.045, -0.08), ramp: A, base: 2.2, jit: 0.3, glow: 0.05 });
  // The spill: grey slag over the front lip and down the belly to the floor (hugging the belly), a molten seam on it.
  const prof: [number, number][] = [[RL - 0.06, H + 0.03], [RL + 0.04, H + 0.01], [0.42, 0.37], [0.45, 0.31], [0.455, 0.23], [0.44, 0.15], [0.47, 0.02]];
  for (let k = 0; k + 1 < prof.length; k++) {
    const [r1, y1] = prof[k], [r2, y2] = prof[k + 1], len = Math.hypot(r2 - r1, y2 - y1), tilt = Math.atan2(y2 - y1, r2 - r1);
    P.push({ g: new THREE.BoxGeometry(len + 0.014, 0.03, 0.2 + k * 0.025).rotateZ(tilt).translate((r1 + r2) / 2 + 0.01, (y1 + y2) / 2, 0).rotateY(-Math.PI / 2), ramp: G, base: 2.8, jit: 0.9 });
  }
  
  // The fan on the floor: overlapping grey slag lobes spreading toward the camera and to both sides (as wide as the
  // Smeltery's river, about 2.4 of the side across), ropy darker rims, a few clinker lumps, the seam running out.
  const lobes: [number, number, number, number][] = [[0, 0.5, 0.34, 0.22], [-0.35, 0.62, 0.3, 0.2], [0.36, 0.6, 0.32, 0.2], [-0.72, 0.72, 0.3, 0.18], [0.74, 0.7, 0.3, 0.18], [-1.05, 0.8, 0.22, 0.14], [1.08, 0.78, 0.24, 0.14], [0, 0.82, 0.3, 0.2]];
  for (const [x, z, a, b] of lobes) {
    P.push({ g: new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2).scale(a + 0.03, 1, b + 0.03).translate(x, 0.004, z), ramp: G, base: 1.4, jit: 0.6 });
    P.push({ g: new THREE.SphereGeometry(1, 12, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(a, 0.008, b).translate(x, 0.006, z), ramp: G, base: 1.8, jit: 1.0 });
  }
  for (let k = 0; k < 10; k++) {
    const [x, z, a, b] = lobes[k % lobes.length], an = rr() * 6.28;
    P.push({ g: new THREE.DodecahedronGeometry(0.025 + rr() * 0.03, 0).scale(1, 0.5, 1).translate(x + Math.cos(an) * a * 0.6, 0.012, z + Math.sin(an) * b * 0.6), ramp: G, base: 3.0, jit: 1.0 });
  }
  const seam: [number, number][] = [[0.05, 0.42], [0.02, 0.62], [-0.25, 0.74], [-0.6, 0.76]];
  for (let k = 0; k + 1 < seam.length; k++) {
    const [ax, az] = seam[k], [bx, bz] = seam[k + 1], len = Math.hypot(bx - ax, bz - az), an = Math.atan2(bz - az, bx - ax);
    P.push({ g: new THREE.BoxGeometry(len + 0.02, 0.004, 0.014).rotateY(-an).translate((ax + bx) / 2, 0.016, (az + bz) / 2), ramp: A, base: 2.0, jit: 0.3, glow: 0.05 });
  }
  return solidGeo(P, 53);
}

/**
 * Batch 17 step 11k (23 Dec 2026): how far behind their floor piece the Colossus's legs stand in the boss room (share of its
 * side): 4.3 room units, so off the floor. They stood on the piece, in the fight, and hid the boss and the red marks.
 */
const BOSS_LEGS_BACK = 0.77;
/**
 * The Smeltery's Colossus (batch 9 step 1, 16 Dec 2026; was one boot, fix 7i). Where the Colossus was fired and still
 * stands: his two cast-iron legs and the armoured girdle of his lower body, broken off at the waist like a fallen
 * statue's, standing astride the molten iron river (the floor piece). Boots toe-forward to the camera, riveted rust bands
 * at ankle and knee, greaves down the shins, knee cops, thighs splayed a little, the girdle's plates on top. Two legs
 * with a gap and knees between read as legs; one boot alone read as a furnace (rerun5: "big dark furnace thing").
 * Built facing +z (the camera). `boss` adds the river back to the furnace in the boss room's back wall and away east;
 * there the legs stand BOSS_LEGS_BACK behind the floor piece, astride the furnace's mouth.
 */
function colossusLegs(boss: boolean): THREE.BufferGeometry {
  const I = R.castiron, U = R.rust, A = R.amber, P: SolidPart[] = [];
  // Batch 9 fix 1b (17 Dec 2026): from the map camera two straight legs under a flat plated girdle read as a press frame
  // (rerun7 Smeltery trash 6 of 12, Pressworks x3). So the stance is wide and the legs lean in to the hips like a
  // giant's (an A, not two columns), the thighs are longer, and the girdle is a rounded pelvis with the broken stump of
  // the torso on it, no flat plates.
  for (const sx of [-1, 1]) {
    const x0 = sx * 0.2;
    // The boot: long armoured foot, three blunt toe plates, a rounded heel.
    P.push({ g: new THREE.BoxGeometry(0.14, 0.09, 0.24, 1, 1, 2).translate(x0, 0.045, 0.05), ramp: I, base: 4.2, jit: 0.7 });
    P.push({ g: new THREE.BoxGeometry(0.13, 0.06, 0.12).rotateX(0.5).translate(x0, 0.1, 0.1), ramp: I, base: 4.4, jit: 0.6 });
    for (const tx of [-0.042, 0, 0.042]) P.push({ g: new THREE.SphereGeometry(0.03, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.3, 1.5).translate(x0 + tx, 0, 0.17), ramp: U, base: 3.4, jit: 0.5 });
    P.push({ g: new THREE.CylinderGeometry(0.07, 0.07, 0.09, 8, 1, false, Math.PI / 2, Math.PI).translate(x0, 0.045, -0.07), ramp: I, base: 3.8, jit: 0.6 });
    // Ankle band, shin, greave plate down its front, knee band.
    P.push({ g: new THREE.CylinderGeometry(0.078, 0.078, 0.035, 9).translate(x0, 0.115, -0.02), ramp: U, base: 3.5, jit: 0.4 });
    P.push({ g: new THREE.CylinderGeometry(0.072, 0.064, 0.26, 9).translate(x0, 0.25, -0.02), ramp: I, base: 4.0, jit: 0.8 });
    P.push({ g: new THREE.BoxGeometry(0.1, 0.22, 0.03).translate(x0, 0.25, 0.04), ramp: I, base: 4.8, jit: 0.5 });
    P.push({ g: new THREE.CylinderGeometry(0.08, 0.08, 0.03, 9).translate(x0, 0.37, -0.02), ramp: U, base: 3.5, jit: 0.4 });
    // The knee cop, then the long thigh leaning in from the knee to the hip.
    P.push({ g: new THREE.SphereGeometry(0.078, 8, 5).scale(1, 0.9, 0.8).translate(x0, 0.41, 0.02), ramp: I, base: 4.8, jit: 0.6 });
    const kx = sx * 0.19, hx = sx * 0.1, ky = 0.42, hy = 0.66;
    P.push({ g: new THREE.CylinderGeometry(0.1, 0.075, Math.hypot(kx - hx, hy - ky), 9).rotateZ(Math.atan2(kx - hx, hy - ky)).translate((kx + hx) / 2, (ky + hy) / 2, -0.02), ramp: I, base: 3.9, jit: 0.8 });
  }
  // The pelvis: a rounded cast-iron hip, a rust belt round it, rivets; on it the torso's broken stump, ragged and dark.
  P.push({ g: new THREE.SphereGeometry(1, 10, 6).scale(0.22, 0.12, 0.14).translate(0, 0.68, -0.02), ramp: I, base: 4.2, jit: 0.9 });
  P.push({ g: new THREE.TorusGeometry(1, 0.12, 4, 14).rotateX(Math.PI / 2).scale(0.21, 0.2, 0.13).translate(0, 0.74, -0.02), ramp: U, base: 3.4, jit: 0.4 });
  for (const fx of [-0.14, -0.05, 0.05, 0.14]) P.push({ g: new THREE.SphereGeometry(0.013, 5, 3).translate(fx, 0.745, 0.1 - Math.abs(fx) * 0.25), ramp: U, base: 4.5, jit: 0.3 });
  P.push({ g: new THREE.CylinderGeometry(0.13, 0.17, 0.1, 9).translate(0, 0.8, -0.03), ramp: I, base: 3.4, jit: 1.0 });
  const rr = rng(47);
  for (let k = 0; k < 6; k++) { const an = (k / 6) * 6.28 + rr() * 0.5; P.push({ g: new THREE.BoxGeometry(0.05 + rr() * 0.04, 0.03 + rr() * 0.07, 0.05 + rr() * 0.03).rotateZ((rr() - 0.5) * 0.6).translate(Math.cos(an) * 0.1, 0.86, -0.03 + Math.sin(an) * 0.08), ramp: I, base: 2.0, jit: 1.4 }); }
  if (boss) {
    for (const p of P) p.g.translate(0, 0, -BOSS_LEGS_BACK);
    // The river beyond the floor piece: back to the tapped furnace in the boss room's back wall, and away to the east.
    const run = (pts: [number, number][], w: number) => {
      for (let k = 0; k + 1 < pts.length; k++) {
        const [ax, az] = pts[k], [bx, bz] = pts[k + 1], len = Math.hypot(bx - ax, bz - az), an = Math.atan2(bz - az, bx - ax);
        P.push({ g: new THREE.BoxGeometry(len + 0.03, 0.003, w + 0.04).rotateY(-an).translate((ax + bx) / 2, 0.002, (az + bz) / 2), ramp: W.ink, base: 0.8, jit: 0.5 });
        P.push({ g: new THREE.BoxGeometry(len + 0.02, 0.005, w).rotateY(-an).translate((ax + bx) / 2, 0.005, (az + bz) / 2), ramp: A, base: 2.4, jit: 0.4, glow: 0.3 });
      }
    };
    run([[0, -0.8], [0.02, -0.65], [0, -0.48]], 0.09);
    run([[0.5, 0.27], [0.7, 0.26], [0.9, 0.2], [1.1, 0.1]], 0.08);
    run([[-0.5, 0.28], [-0.7, 0.25], [-0.9, 0.18]], 0.07);
  }
  return solidGeo(P, 37);
}

/**
 * Batch 9 fix 1c (17 Dec 2026): the Ashvents' twin vents stand up. Flat fire grates on warm stone read as the Kiln's
 * fire pits (rerun7: Ashvents trash 4 of 12, boss 5 of 12, every wrong answer the Kiln). So over each grate stands a vent
 * stack: a tall cone of dark clinker, its lip crusted bright sulphur yellow, yellow streaks run down its sides, fire in
 * its mouth (the flame jets and the yellow fume rise from the top, landmarkDressing and halls3d's steam). Two of them,
 * side by side, as the place's name says. ASH_STACKS holds where they stand (share of the side, as the grates) and how tall.
 */
export const ASH_STACKS = { at: [[-34 / 224, -22 / 224], [36 / 224, 30 / 224]] as [number, number][], h: 0.62, r: 0.16 };
function ventStacks(): THREE.BufferGeometry {
  const C = R.soot, Y = R.sulphur, A = R.amber, P: SolidPart[] = [], rr = rng(59), { h: H, r: RB } = ASH_STACKS;
  ASH_STACKS.at.forEach(([x, z], k) => {
    const h = H * (k ? 0.9 : 1);
    // The cone: a wide clinker foot humped on the floor, narrowing to a throat, a flared lip.
    P.push({ g: lathe([[RB * 1.25, 0], [RB * 1.1, h * 0.12], [RB * 0.78, h * 0.4], [RB * 0.55, h * 0.75], [RB * 0.46, h * 0.95], [RB * 0.52, h]], 12).translate(x, 0, z), ramp: C, base: 5.4, jit: 1.6 }); // (3.0 until batch 16 step 5zzzzs: black on a phone)
    // Sulphur: a thick yellow crust round the lip, lumps on the shoulders, streaks run down the front.
    P.push({ g: new THREE.TorusGeometry(RB * 0.5, RB * 0.13, 5, 12).rotateX(Math.PI / 2).translate(x, h, z), ramp: Y, base: 4.6, jit: 0.8 });
    for (let j = 0; j < 5; j++) { const a = rr() * 6.28, y = h * (0.55 + rr() * 0.35), rad = RB * (0.85 - (y / h) * 0.4); P.push({ g: new THREE.SphereGeometry(RB * (0.12 + rr() * 0.08), 5, 3).translate(x + Math.cos(a) * rad, y, z + Math.sin(a) * rad), ramp: Y, base: 4.2, jit: 0.8 }); }
    for (const a of [0.9, 1.6, 2.3]) {
      const y0 = h * 0.95, y1 = h * (0.35 + rr() * 0.2), r0 = RB * 0.5, r1 = RB * (1.15 - (y1 / h) * 0.6), len = Math.hypot(r1 - r0, y1 - y0);
      P.push({ g: new THREE.BoxGeometry(RB * 0.14, len, RB * 0.06).translate(0, -len / 2, 0).rotateZ(Math.atan2(r1 - r0, y0 - y1)).translate(r0 + 0.004, y0, 0).rotateY(-a).translate(x, 0, z), ramp: Y, base: 3.8, jit: 0.6 });
    }
    // Fire in the mouth.
    P.push({ g: new THREE.CircleGeometry(RB * 0.42, 10).rotateX(-Math.PI / 2).translate(x, h - 0.01, z), ramp: A, base: 4, jit: 0.4, glow: 0.5 });
  });
  return solidGeo(P, 61);
}

/** The landmarks that stand up off their floor piece (fixes 7i/7j), and where their fume rises (share of the side). */
export const SOLID: Partial<Record<string, { geo: () => THREE.BufferGeometry; ventH: number }>> = {
  // Batch 9 step 1: the map rooms' pot is the boss room's brimming one too (the 7j crusted pot's cracks read as spoons
  // in a Kiln cooking pot, rerun5 trash 4 of 6), its channel short so it stays in the room.
  // Batch 9 fix 1e: the map rooms get their own black iron pot crusted with grey slag (crucibleMapSolid).
  crucible: { geo: crucibleMapSolid, ventH: 0 },
  crucibleBoss: { geo: crucibleBossSolid, ventH: 0.46 },
  smeltery: { geo: () => colossusLegs(false), ventH: 0.75 },
  smelteryBoss: { geo: () => colossusLegs(true), ventH: 0.75 },
  ashvents: { geo: ventStacks, ventH: ASH_STACKS.h },
  flue: { geo: flueChimney, ventH: 0 },
};

/** The standing landmarks as one instanced mesh (one draw, plus its shadow pass when `shadow`). */
export function solidMesh(place: string, at: LandmarkAt[], shadow: boolean): THREE.InstancedMesh | null {
  const sd = SOLID[place]; if (!sd || !at.length) return null;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.15, flatShading: true });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow;\nvarying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow * 2.0;');
  };
  const mesh = new THREE.InstancedMesh(sd.geo(), seeThrough(mat), at.length);
  at.forEach((p, i) => mesh.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.yaw, 0)), new THREE.Vector3(p.size, p.size, p.size))));
  mesh.instanceMatrix.needsUpdate = true; mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}
