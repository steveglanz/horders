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
  return { map, glow, vents: grates.map(([x, y]) => [x / N - 0.5, y / N - 0.5]) };
}

/**
 * The Crucible (batch 6 fix 7g, redrawn for 7j): the floor piece under Grandmother Slag's pot (SOLID.crucible stands on
 * it). A spill of cooled black slag round the pot's feet, a molten pool where the spout runs over (front right), and
 * spatter. No swirl: from the top camera a swirling disc read as a vent or Kiln heat.
 */
function crucible(): { map: HTMLCanvasElement; glow: HTMLCanvasElement | null; vents: [number, number][] } {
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
  F.paint(2, (x, y) => (Math.hypot(x - px, y - py) < 15 * (1 + 0.2 * Math.sin(Math.atan2(y - py, x - px) * 4)) ? 0 : null), true);
  F.paint(3, (x, y) => (Math.hypot(x - px, y - py) < 14 && r() < 0.18 ? 0.4 : null));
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
  const RIV: [number, number][] = [[c, -4], [c, c + 26], [c + 30, c + 62], [c + 70, c + 74], [N + 4, c + 70]];
  const rd = (x: number, y: number) => { let d = 1e9; for (let k = 0; k + 1 < RIV.length; k++) d = Math.min(d, seg(x, y, RIV[k][0], RIV[k][1], RIV[k + 1][0], RIV[k + 1][1])); return d; };
  const rw = wobble(29, 0.25);
  F.paint(2, (x, y) => (rd(x, y) < 17 * rw(y * 0.05) ? -0.3 : null));
  F.paint(3, (x, y) => { const d = rd(x, y), w = 11 * rw(y * 0.05 + 1); return d < w ? (1 - d / w) * 0.6 : null; }, true);
  // A spur off the river feeding the moulds along the lower left.
  const SP: [number, number, number, number] = [c - 4, c + 30, 22, c + 52];
  F.paint(2, (x, y) => (seg(x, y, ...SP) < 6.5 ? -0.3 : null));
  F.paint(3, (x, y) => (seg(x, y, ...SP) < 3.2 ? 0 : null), true);
  // Four ingot moulds under the spur: iron frames, two full of glowing iron, two cooled dark.
  for (let k = 0; k < 4; k++) {
    const mx = 30 + k * 24, my = c + 62 + k * 5;
    F.paint(5, (x, y) => (rbox(x, y, mx, my, 10, 7, 2) < 0 ? 0.6 + (rbox(x, y, mx, my, 10, 7, 2) > -2.5 ? 0.6 : 0) : null));
    F.paint(k < 2 ? 3 : 6, (x, y) => (rbox(x, y, mx, my, 7, 4, 1.5) < 0 ? 0.1 : null), k < 2);
  }
  // Sprues: short rusted bars broken off the casting, lying about.
  for (const [ax, ay, bx, by] of [[150, 56, 172, 70], [44, 70, 60, 88], [168, 150, 176, 170]]) F.paint(4, (x, y) => (seg(x, y, ax, ay, bx, by) < 4 ? 1 - seg(x, y, ax, ay, bx, by) * 0.15 : null));
  const { map, glow } = F.draw(17);
  return { map, glow, vents: [] };
}

/**
 * The Flue (batch 6 fix 7f): the foot of the great chimney. A wide round flue mouth of sooted firebrick bound in iron,
 * soot heaped inside it. Soot-black: the floor round it is soot too (fix 7d). Fix 7p (16 Dec 2026): no pool of daylight
 * on the heap any more (white light is the Glarewell's cue); its top is only a dull ash grey, and landmarkDressing stands
 * a dim smoke column rising off it into the round brick stack overhead.
 */
function flue(): { map: HTMLCanvasElement; glow: HTMLCanvasElement | null; vents: [number, number][] } {
  const N = 224, c = N / 2, F = new Field(N, [
    { ramp: R.soot, base: 2.4, nz: 0.8, k: 5 },              // 0 soot heap
    { ramp: W.ash, base: 1.4, k: 6, nz: 0.25 },              // 1 sooted firebrick (fix 7o: grey, the clay ring read as a fire pit)
    { ramp: W.ink, base: 0.4, nz: 0.4 },                     // 2 mortar, soot cake
    { ramp: R.iron, base: 2.2, k: 8, nz: 0.4 },              // 3 the iron band and rivets
    { ramp: W.ash, base: 2.2, k: 4, nz: 0.6 },               // 4 the heap's dull ash top (fix 7p: was daylight, 4.5)
    { ramp: W.ash, base: 2.8, nz: 0.4 },                     // 5 a few grey flakes (fix 7p: was 5.3, bright)
  ]);
  const RO = 106, RB = 98, RI = 70, r = rng(37), speck = Array.from({ length: N * N }, () => r());
  // The iron band round the outside, rivets on it.
  F.paint(3, (x, y) => { const d = Math.hypot(x - c, y - c); return d < RO && d >= RB ? 0.8 + Math.sin(((d - RB) / (RO - RB)) * Math.PI) * 0.6 : null; });
  F.paint(3, (x, y) => { const a = Math.atan2(y - c, x - c), k = Math.round(a / (Math.PI / 16)) * (Math.PI / 16); return Math.hypot(x - c - Math.cos(k) * (RB + 4), y - c - Math.sin(k) * (RB + 4)) < 2.2 ? 2 : null; });
  // Firebrick: two courses of radial bricks, sloping in toward the mouth, mortar between, soot caked on in patches.
  F.paint(1, (x, y) => { const d = Math.hypot(x - c, y - c); return d < RB && d >= RI ? 0.6 + (d - RI) / (RB - RI) * 1.4 : null; });
  F.paint(2, (x, y) => {
    const d = Math.hypot(x - c, y - c); if (d >= RB || d < RI) return null;
    const a = Math.atan2(y - c, x - c) + Math.PI, outer = d > (RI + RB) / 2, n = outer ? 40 : 30, off = outer ? 0.5 : 0;
    const u = ((a / (Math.PI * 2)) * n + off) % 1;
    if (u < 0.07 || Math.abs(d - (RI + RB) / 2) < 1.2) return 0.5 + (d - RI) / (RB - RI);
    return null;
  });
  // Soot caked on the bricks in a few big patches (specks read as gravel).
  const sootP = wobble(53, 0.6);
  F.paint(2, (x, y) => { const d = Math.hypot(x - c, y - c); return d < RB - 2 && d >= RI && sootP(Math.atan2(y - c, x - c) * 1.5) > 1.25 ? 0.8 : null; });
  // Inside: a heap of soot, highest in the middle, its top dull ash grey under the smoke, a few flakes on it.
  const heap = (x: number, y: number) => { const d = Math.hypot(x - c, y - c) / RI; return d < 1 ? (1 - d * d) * 1.8 : null; };
  F.paint(0, heap);
  F.paint(2, (x, y) => { const h = heap(x, y); return h !== null && h < 0.25 ? h - 0.6 : null; });
  const inPool = (x: number, y: number) => Math.hypot(x - c - 4, y - c - 2) < 44 * (1 + 0.05 * Math.sin(Math.atan2(y - c, x - c) * 6));
  F.paint(4, (x, y) => { const h = heap(x, y); return h !== null && inPool(x, y) && speck[(y | 0) * N + (x | 0)] > 0.1 ? h : null; });
  F.paint(5, (x, y) => (inPool(x, y) && speck[(y | 0) * N + (x | 0)] < 0.03 ? 0 : null));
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
  ...LANDMARK, pressworks: { draw: pressworks, share: 0.5 },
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
 * `stackY` lifts the Flue's stack (the boss room's sits higher, clear of the boss). Null where the place has neither.
 */
export function landmarkDressing(place: string, at: LandmarkAt[], smoke: THREE.Vector3[], saver: boolean, floorY: number, stackY = 0): { group: THREE.Group; tick: (t: number) => void } | null {
  if (place === 'flue') return flueStack(at, saver, stackY);
  const glow: Placed[] = [], shafts: Shaft[] = [];
  if (place === 'ashvents') {
    const per = Math.max(1, smoke.length / at.length);
    smoke.forEach((v, k) => { const sz = at[Math.floor(k / per)].size; for (const [dx, f] of [[0, 1], [-0.06, 0.7], [0.06, 0.75]] as const) glow.push({ pos: v.clone().add(new THREE.Vector3(dx * sz, 0.02, 0.02)), q: new THREE.Quaternion(), kind: GLOW.flame, w: 0.2 * sz * f, h: 0.42 * sz * f, ph: k * 2.1 + dx * 9, sp: 11 + k % 3, gain: 1.5 }); });
  }
  if (!glow.length && !shafts.length) return null;
  return kilnDressing({ lit: [], glow, puffs: [], shafts, saver, noShadow: true, bounds: { w: 1, d: 1, cx: 0, cz: 0, y: floorY } });
}

/**
 * Batch 6 fix 7p (16 Dec 2026): the Flue goes up in smoke. Fix 7o's white daylight shaft read as the Glarewell's glare
 * (playtesters/reports/2026-12-16-places-rerun4: 3 of 6 swapped the two places), so the Flue has no bright light at all.
 * Over each flue mouth: a dim grey-brown smoke column rising off the soot heap (soft puffs, normal blending, so it
 * darkens what is behind it, never lights it), drawn up into the stack: a tall round shaft of sooted firebrick hanging
 * above the mouth, leaning back from the camera so it shows at the top of the room, its open foot black inside.
 * FLUE_STACK holds the numbers. Two draws for all the mouths (smoke, stack), as the shaft and its dust were.
 */
export const FLUE_STACK = {
  lean: 0.55,        // the stack's lean back from the camera (rad), as the old shaft's
  foot: 4.2,         // how far up the stack's foot hangs above the mouth (along the lean, 3D units)
  len: 8,            // the stack's length, up out of the picture (longer reached into the camera of the room north of it)
  r: 0.3,            // its radius, as a share of the landmark's side (the mouth's soot heap is ~0.31)
  puffs: 56,         // smoke puffs per column (overlapping, so it reads as one column, not dots)
  rise: 0.07,        // how fast a puff climbs (column lengths a second)
  size: 2.4,         // a puff's size (3D units)
  col: '#6e6258',    // the smoke: grey-brown soot (dark on the soot heap, so a shade above it)
  alpha: 0.4,        // a puff's peak opacity
};
function stackCanvas(): HTMLCanvasElement {
  // Sooted firebrick round the stack: W.ash bricks in courses (half-brick offset), ink mortar, soot streaks running down.
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const k = c.getContext('2d')!, r = rng(71);
  k.fillStyle = W.ink[0]; k.fillRect(0, 0, 64, 128);
  for (let row = 0; row < 16; row++) for (let col = 0; col < 4; col++) {
    const x = col * 16 + (row % 2 ? 8 : 0), y = row * 8;
    k.fillStyle = W.ash[r() < 0.25 ? 0 : r() < 0.7 ? 1 : 2];
    k.fillRect(x + 1, y + 1, 14, 6); if (x + 16 > 64) k.fillRect(x - 64 + 1, y + 1, 14, 6);
  }
  // Soot running down from the top and caked round the foot, where the smoke goes in.
  for (let i = 0; i < 14; i++) { const x = r() * 64, w = 2 + r() * 5; const g = k.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(8,6,6,0.75)'); g.addColorStop(1, 'rgba(8,6,6,0)'); k.fillStyle = g; k.fillRect(x, 0, w, 60 + r() * 60); }
  const f = k.createLinearGradient(0, 128, 0, 96); f.addColorStop(0, 'rgba(8,6,6,0.85)'); f.addColorStop(1, 'rgba(8,6,6,0)'); k.fillStyle = f; k.fillRect(0, 96, 64, 32);
  return c;
}
function flueStack(at: LandmarkAt[], saver: boolean, stackY: number): { group: THREE.Group; tick: (t: number) => void } {
  const S = FLUE_STACK, group = new THREE.Group();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-S.lean, 0, 0, 'YXZ'));
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q); // up the stack: up and back from the camera
  // The stacks: open round shafts, one merged mesh. BackSide too, so the inside shows black through the open foot.
  const geos = at.map((p) => {
    const r = p.size * S.r, foot = new THREE.Vector3(p.x, p.y + stackY, p.z).addScaledVector(up, S.foot);
    return new THREE.CylinderGeometry(r, r * 1.06, S.len, 20, 1, true).translate(0, S.len / 2, 0).applyQuaternion(q).translate(foot.x, foot.y, foot.z);
  });
  const tex = nearestTex(stackCanvas()); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 6);
  const stack = new THREE.Mesh(mergeGeometries(geos)!, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0, side: THREE.DoubleSide }));
  for (const g of geos) g.dispose();
  stack.castShadow = false; stack.receiveShadow = !saver; stack.frustumCulled = false; group.add(stack);
  // The smoke: puffs rising from the heap up the stack's line into its foot, swelling and drifting, fading in and out.
  const per = S.puffs, N = Math.max(1, at.length * per), pos = new Float32Array(N * 3), r = rng(29), ph = Float32Array.from({ length: N }, (_, i) => (i % per) / per + r() * 0.03), sw = Float32Array.from({ length: N }, () => r() * 6.28);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const alpha = new Float32Array(N); geo.setAttribute('aA', new THREE.BufferAttribute(alpha, 1));
  const c = document.createElement('canvas'); c.width = c.height = 32; const k = c.getContext('2d')!, g = k.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.6, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = g; k.fillRect(0, 0, 32, 32);
  const mat = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), color: S.col, size: S.size, transparent: true, depthWrite: false, opacity: S.alpha, fog: false });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aA; varying float vA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA = aA;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA;').replace('#include <opaque_fragment>', 'diffuseColor.a *= vA;\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'flueSmoke';
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = -0.5; group.add(pts);
  const span = S.foot + 1.2, v = new THREE.Vector3();
  const tick = (t: number) => {
    at.forEach((p, j) => {
      const base = new THREE.Vector3(p.x, p.y + 0.15, p.z), wid = p.size * 0.14;
      for (let i = 0; i < per; i++) {
        const n = j * per + i, f = (t * S.rise + ph[n]) % 1;
        // Rise along the stack's line, the column widening as it goes, a slow sway; fade in off the heap, out in the stack.
        v.copy(base).addScaledVector(up, f * (span + stackY));
        v.x += Math.sin(sw[n] + t * 0.5) * wid * (0.5 + f); v.z += Math.cos(sw[n] * 1.7 + t * 0.4) * wid * 0.5 * (0.5 + f);
        pos.set([v.x, v.y, v.z], n * 3);
        alpha[n] = Math.min(1, f * 5) * Math.min(1, (1 - f) * 2.5);
      }
    });
    geo.attributes.position.needsUpdate = true; (geo.attributes.aA as THREE.BufferAttribute).needsUpdate = true;
  };
  tick(0);
  return { group, tick };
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
 * The Smeltery's Colossus (batch 9 step 1, 16 Dec 2026; was one boot, fix 7i). Where the Colossus was fired and still
 * stands: his two cast-iron legs and the armoured girdle of his lower body, broken off at the waist like a fallen
 * statue's, standing astride the molten iron river (the floor piece). Boots toe-forward to the camera, riveted rust bands
 * at ankle and knee, greaves down the shins, knee cops, thighs splayed a little, the girdle's plates on top. Two legs
 * with a gap and knees between read as legs; one boot alone read as a furnace (rerun5: "big dark furnace thing").
 * Built facing +z (the camera). `boss` adds the river back to the furnace in the boss room's back wall and away east.
 */
function colossusLegs(boss: boolean): THREE.BufferGeometry {
  const I = R.castiron, U = R.rust, A = R.amber, P: SolidPart[] = [];
  for (const sx of [-1, 1]) {
    const x0 = sx * 0.165;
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
    // The knee cop, then the thigh (splayed out a touch) up to the girdle.
    P.push({ g: new THREE.SphereGeometry(0.075, 8, 5).scale(1, 0.9, 0.8).translate(x0, 0.41, 0.02), ramp: I, base: 4.8, jit: 0.6 });
    P.push({ g: new THREE.CylinderGeometry(0.1, 0.08, 0.22, 9).rotateZ(-sx * 0.12).translate(x0 + sx * 0.012, 0.52, -0.02), ramp: I, base: 3.9, jit: 0.8 });
  }
  // The girdle: a wide plated skirt over the hips, a rust belt, rivets, broken off ragged at the waist (darker).
  P.push({ g: new THREE.BoxGeometry(0.52, 0.12, 0.22, 3, 1, 1).translate(0, 0.66, -0.02), ramp: I, base: 4.2, jit: 0.9 });
  for (const fx of [-0.17, 0, 0.17]) P.push({ g: new THREE.BoxGeometry(0.16, 0.09, 0.03).rotateX(-0.2).translate(fx, 0.6, 0.1), ramp: I, base: 5.0, jit: 0.5 });
  P.push({ g: new THREE.BoxGeometry(0.54, 0.035, 0.24).translate(0, 0.72, -0.02), ramp: U, base: 3.4, jit: 0.4 });
  for (const fx of [-0.21, -0.07, 0.07, 0.21]) P.push({ g: new THREE.SphereGeometry(0.014, 5, 3).translate(fx, 0.72, 0.1), ramp: U, base: 4.5, jit: 0.3 });
  const rr = rng(47);
  for (let k = 0; k < 6; k++) P.push({ g: new THREE.BoxGeometry(0.06 + rr() * 0.05, 0.03 + rr() * 0.05, 0.16 + rr() * 0.05).rotateZ((rr() - 0.5) * 0.6).translate(-0.22 + k * 0.088, 0.75, -0.02), ramp: I, base: 2.2, jit: 1.4 });
  if (boss) {
    // The river beyond the floor piece: back to the tapped furnace in the boss room's back wall, and away to the east.
    const run = (pts: [number, number][], w: number) => {
      for (let k = 0; k + 1 < pts.length; k++) {
        const [ax, az] = pts[k], [bx, bz] = pts[k + 1], len = Math.hypot(bx - ax, bz - az), an = Math.atan2(bz - az, bx - ax);
        P.push({ g: new THREE.BoxGeometry(len + 0.03, 0.003, w + 0.04).rotateY(-an).translate((ax + bx) / 2, 0.002, (az + bz) / 2), ramp: W.ink, base: 0.8, jit: 0.5 });
        P.push({ g: new THREE.BoxGeometry(len + 0.02, 0.005, w).rotateY(-an).translate((ax + bx) / 2, 0.005, (az + bz) / 2), ramp: A, base: 2.4, jit: 0.4, glow: 0.3 });
      }
    };
    run([[0, -0.8], [0.02, -0.65], [0, -0.48]], 0.09);
    run([[0.48, 0.31], [0.7, 0.3], [0.9, 0.22], [1.1, 0.1]], 0.08);
  }
  return solidGeo(P, 37);
}

/** The landmarks that stand up off their floor piece (fixes 7i/7j), and where their fume rises (share of the side). */
export const SOLID: Partial<Record<string, { geo: () => THREE.BufferGeometry; ventH: number }>> = {
  // Batch 9 step 1: the map rooms' pot is the boss room's brimming one too (the 7j crusted pot's cracks read as spoons
  // in a Kiln cooking pot, rerun5 trash 4 of 6), its channel short so it stays in the room.
  crucible: { geo: () => crucibleBossSolid(false), ventH: 0.46 },
  crucibleBoss: { geo: crucibleBossSolid, ventH: 0.46 },
  smeltery: { geo: () => colossusLegs(false), ventH: 0.75 },
  smelteryBoss: { geo: () => colossusLegs(true), ventH: 0.75 },
};

/** The standing landmarks as one instanced mesh (one draw, plus its shadow pass when `shadow`). */
export function solidMesh(place: string, at: LandmarkAt[], shadow: boolean): THREE.InstancedMesh | null {
  const sd = SOLID[place]; if (!sd || !at.length) return null;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.15, flatShading: true });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow;\nvarying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow * 2.0;');
  };
  const mesh = new THREE.InstancedMesh(sd.geo(), mat, at.length);
  at.forEach((p, i) => mesh.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.yaw, 0)), new THREE.Vector3(p.size, p.size, p.size))));
  mesh.instanceMatrix.needsUpdate = true; mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}
