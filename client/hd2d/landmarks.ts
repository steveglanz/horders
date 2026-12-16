/**
 * Batch 6 fix step 7a (15 Dec 2026): one landmark on the floor in the middle of every map room of the later places, so a
 * single picture of a trash room names the place (the AI panel mixed the Ashvents, the Crucible and the Smeltery: their
 * rooms were the same brick with one prop at the back wall, playtesters/reports/2026-12-15-places/SUMMARY.md).
 *
 * Each landmark is a flat pixel-art piece laid on the floor under the fight (it hides nothing and the sim stays flat),
 * drawn on the sprite grid in the place's own ramps, lit from the top left like the rest of the kit:
 * - the Ashvents: two open fire grates in grey-green vent ash ringed with sulphur crystals, flame jets and yellow fume over them (fix 7g);
 * - the Crucible: one giant iron cauldron of molten fire (fix 7g);
 * - the Smeltery: a giant cast-iron leg and foot in a sand mould, molten iron in the runner (fix 7e; where the Colossus was fired);
 * - the Flue: a round firebrick flue mouth, soot heaped in it under a shaft of daylight from the stack (fix 7f);
 * - the Strongroom: an open coffer spilling gold between two heaps of banked coal;
 * - the Hammerdeep: a great anvil on an iron-banded stump, a hammer by it, a chain coiled round.
 * One instanced mesh for the whole map: one draw, whatever the room count.
 */
import * as THREE from 'three';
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
 * The Crucible (batch 6 fix 7g): one giant iron cauldron of molten fire in the middle of the room (the cross of slag
 * trenches read as the Ashvents' twin vents). A thick riveted iron rim, two lugs and a pour lip, and inside a bright
 * molten surface with dark crust rafts drifting on it.
 */
function crucible(): { map: HTMLCanvasElement; glow: HTMLCanvasElement | null; vents: [number, number][] } {
  const N = 224, c = N / 2, MOLTEN = '#d86008', F = new Field(N, [
    { ramp: R.slag, base: 1.6, nz: 0.6, k: 3 },              // 0 slag spatter round the pot
    { ramp: R.iron, base: 2.0, k: 10, nz: 0.5 },             // 1 the iron rim
    { ramp: R.iron, base: 3.6, k: 8, nz: 0.3 },              // 2 rivets
    { ramp: R.amber, base: 2.0, nz: 0.9, glow: MOLTEN },     // 3 molten fire (amber's middle steps: orange, not the lamp's white)
    { ramp: R.slag, base: 2.6, nz: 1.0, k: 6 },              // 4 crust rafts
    { ramp: R.amber, base: 3.4, nz: 0.4, glow: '#f0a020' },  // 5 the hot heart
  ]);
  const RIN = 74, ROUT = 92, r = rng(23);
  // Spatter: a ragged ring of cooled slag drops round the pot, thicker by the pour lip (bottom).
  F.paint(0, (x, y) => { const d = Math.hypot(x - c, y - c); return d < ROUT + 14 + (y > c ? (y - c) * 0.1 : 0) && r() < 0.5 + (ROUT + 14 - d) * 0.05 ? 0 : null; });
  // Lugs left and right, then the pour lip at the bottom, then the rim (a rounded band, lit top left).
  F.paint(1, (x, y) => (rbox(x, y, c - ROUT - 4, c, 12, 16, 5) < 0 || rbox(x, y, c + ROUT + 4, c, 12, 16, 5) < 0 ? 1.2 : null));
  F.paint(1, (x, y) => (seg(x, y, c - 16, c + ROUT - 4, c, c + ROUT + 14) < 7 || seg(x, y, c + 16, c + ROUT - 4, c, c + ROUT + 14) < 7 ? 1 : null));
  F.paint(1, (x, y) => { const d = Math.hypot(x - c, y - c); return d >= RIN && d < ROUT ? Math.sqrt(Math.max(0, 1 - ((d - (RIN + ROUT) / 2) / ((ROUT - RIN) / 2)) ** 2)) * 1.6 : null; });
  F.paint(2, (x, y) => { const a = Math.atan2(y - c, x - c), d = Math.hypot(x - c, y - c), k = Math.round(a / (Math.PI / 12)) * (Math.PI / 12); return Math.hypot(x - c - Math.cos(k) * (ROUT - 5), y - c - Math.sin(k) * (ROUT - 5)) < 3 && d < ROUT ? 2 : null; });
  // The molten surface, swirling: crust rafts where a slow swirl noise runs low, a white-hot heart.
  const sw = (x: number, y: number) => { const dx = x - c, dy = y - c, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx) + d * 0.035; return Math.sin(a * 3) * 0.5 + Math.sin(d * 0.12 + a * 2) * 0.5; };
  F.paint(3, (x, y) => (Math.hypot(x - c, y - c) < RIN ? 0 : null), true);
  F.paint(4, (x, y) => { const d = Math.hypot(x - c, y - c); return d < RIN - 2 && d > 22 && sw(x, y) > 0.55 ? 0.6 + (sw(x, y) - 0.55) * 2 : null; });
  F.paint(5, (x, y) => (Math.hypot(x - c + 6, y - c + 4) < 18 * (1 + 0.2 * Math.sin(Math.atan2(y - c, x - c) * 5)) ? 0 : null), true);
  const { map, glow } = F.draw(9);
  return { map, glow, vents: [[0, 0]] };
}

/**
 * The Smeltery (batch 6 fix 7e): where the Colossus was fired. A giant cast-iron leg and foot lying in a sunk sand
 * mould, riveted bands on thigh and shin, its broken-off top hollow, and molten iron still in the pour runner to the
 * heel. (The old hand in a square flask read as the Pressworks' stamp, all 8 answers.)
 */
function smeltery(): { map: HTMLCanvasElement; glow: HTMLCanvasElement | null; vents: [number, number][] } {
  const N = 224, c = N / 2, MOLTEN = '#d86008', F = new Field(N, [
    { ramp: W.sand, base: 1.6, nz: 0.6, k: 4 },              // 0 the mould's sunk edge (shadowed)
    { ramp: W.sand, base: 3.0, k: 5, nz: 0.7 },              // 1 packed moulding sand
    { ramp: R.iron, base: 3.0, k: 9, nz: 0.6 },              // 2 cast iron
    { ramp: R.iron, base: 4.0, k: 8, nz: 0.4 },              // 3 riveted bands, toe plates
    { ramp: W.ink, base: 0.6, nz: 0.4 },                     // 4 the hollow top, seams
    { ramp: R.amber, base: 2.0, nz: 0.6, glow: MOLTEN },     // 5 molten iron in the runner
  ]);
  const ro = wobble(13, 0.12);
  F.paint(0, (x, y) => { const d = Math.hypot(x - c, y - c) / (106 * ro(Math.atan2(y - c, x - c))); return d < 1 ? 0.2 : null; });
  F.paint(1, (x, y) => { const d = Math.hypot(x - c, y - c) / (98 * ro(Math.atan2(y - c, x - c))); return d < 1 ? (d > 0.9 ? -0.4 : 0) : null; });
  // The leg: thigh (top left) to knee to shin to the ankle, then the foot turned across, three blunt toes.
  const thigh: [number, number, number, number, number] = [44, 50, 96, 96, 27], shin: [number, number, number, number, number] = [96, 96, 146, 142, 21];
  const foot: [number, number, number, number, number] = [146, 146, 182, 112, 19];
  const toes: [number, number, number, number, number][] = [[176, 104, 194, 84, 8], [184, 114, 204, 100, 8], [188, 126, 206, 120, 7]];
  const caps = [thigh, shin, foot, ...toes];
  const capH = (x: number, y: number) => { let best = -1; for (const [ax, ay, bx, by, rr] of caps) { const d = seg(x, y, ax, ay, bx, by); if (d < rr) best = Math.max(best, Math.sqrt(1 - (d / rr) ** 2) * rr * 0.08); } const k = Math.hypot(x - 96, y - 96); if (k < 25) best = Math.max(best, Math.sqrt(1 - (k / 25) ** 2) * 2.2); const h = Math.hypot(x - 140, y - 156); if (h < 16) best = Math.max(best, Math.sqrt(1 - (h / 16) ** 2) * 1.3); return best; };
  // The pour runner: a cup in the sand (bottom left) and a channel to the heel, still molten.
  F.paint(4, (x, y) => (Math.hypot(x - 52, y - 172) < 13 || seg(x, y, 52, 172, 132, 164) < 6 ? -0.4 : null));
  F.paint(5, (x, y) => (Math.hypot(x - 52, y - 172) < 9 || seg(x, y, 52, 172, 130, 164) < 3.2 ? 0 : null), true);
  F.paint(2, (x, y) => { const h = capH(x, y); return h >= 0 ? 0.3 + h : null; });
  // Riveted bands across thigh and shin, the knee plate, toe caps.
  const band = (cap: [number, number, number, number, number], u0: number) => (x: number, y: number) => { const [ax, ay, bx, by, rr] = cap, u = ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2); return Math.abs(u - u0) < 0.06 && seg(x, y, ax, ay, bx, by) < rr - 1; };
  const bands = [band(thigh, 0.35), band(thigh, 0.72), band(shin, 0.4), band(shin, 0.8)];
  F.paint(3, (x, y) => (bands.some((f) => f(x, y)) ? capH(x, y) + 0.3 : null));
  F.paint(3, (x, y) => (Math.hypot(x - 96, y - 96) < 14 ? capH(x, y) + 0.2 : null));
  F.paint(3, (x, y) => { for (const [, , bx, by] of toes) if (Math.hypot(x - bx, y - by) < 6) return capH(x, y) + 0.4; return null; });
  // The broken top of the thigh: a hollow with a jagged rim.
  const jag = wobble(29, 0.25);
  F.paint(4, (x, y) => (Math.hypot(x - 40, y - 46) < 17 * jag(Math.atan2(y - 46, x - 40)) ? -0.6 : null));
  const { map, glow } = F.draw(17);
  return { map, glow, vents: [] };
}

/**
 * The Flue (batch 6 fix 7f): the foot of the great chimney. A wide round flue mouth of sooted firebrick bound in iron,
 * soot heaped inside it and a pale pool of daylight falling straight down the stack onto the heap (the map stands a
 * light shaft and falling soot over it, halls3d.ts). Soot-black: the floor round it is soot too (fix 7d).
 */
function flue(): { map: HTMLCanvasElement; glow: HTMLCanvasElement | null; vents: [number, number][] } {
  const N = 224, c = N / 2, F = new Field(N, [
    { ramp: R.soot, base: 2.4, nz: 0.8, k: 5 },              // 0 soot heap
    { ramp: W.clay, base: 1.6, k: 6, nz: 0.25 },             // 1 sooted firebrick
    { ramp: W.ink, base: 0.4, nz: 0.4 },                     // 2 mortar, soot cake
    { ramp: R.iron, base: 2.2, k: 8, nz: 0.4 },              // 3 the iron band and rivets
    { ramp: W.ash, base: 4.5, k: 4, nz: 0.6 },               // 4 daylight on the soot
    { ramp: W.ash, base: 5.3, nz: 0.4 },                     // 5 flakes caught in the light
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
  // Inside: a heap of soot, highest in the middle, its top lit by a pool of daylight from the stack, flakes in it.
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
 * sprites standing on each grate); the Flue's flue mouth has a shaft of daylight down the stack onto it, soot specks
 * drifting in it. Glow, shafts and specks are one draw each for all the landmarks (kilnDressing without the Kiln's smoke
 * shadow). `smoke` is landmarkMesh's vent points, in order. `shaftGain` dims the shaft (the boss room's stands in front
 * of the boss). Null where the place has neither.
 */
export function landmarkDressing(place: string, at: LandmarkAt[], smoke: THREE.Vector3[], saver: boolean, floorY: number, shaftGain = 1.1): { group: THREE.Group; tick: (t: number) => void } | null {
  const glow: Placed[] = [], shafts: Shaft[] = [];
  if (place === 'ashvents') {
    const per = Math.max(1, smoke.length / at.length);
    smoke.forEach((v, k) => { const sz = at[Math.floor(k / per)].size; for (const [dx, f] of [[0, 1], [-0.06, 0.7], [0.06, 0.75]] as const) glow.push({ pos: v.clone().add(new THREE.Vector3(dx * sz, 0.02, 0.02)), q: new THREE.Quaternion(), kind: GLOW.flame, w: 0.2 * sz * f, h: 0.42 * sz * f, ph: k * 2.1 + dx * 9, sp: 11 + k % 3, gain: 1.5 }); });
  }
  if (place === 'flue') {
    for (const p of at) {
      // Turned half round (yaw pi), so the shaft leans back from the camera like the Kiln's and lands on the mouth.
      const h = 6.4, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.55, Math.PI, 0, 'YXZ')), dir = new THREE.Vector3(0, -1, 0).applyQuaternion(q);
      shafts.push({ top: new THREE.Vector3(p.x, p.y, p.z).addScaledVector(dir, -h), yaw: Math.PI, h, w: p.size * 0.42, gain: shaftGain });
    }
  }
  if (!glow.length && !shafts.length) return null;
  return kilnDressing({ lit: [], glow, puffs: [], shafts, saver, noShadow: true, bounds: { w: 1, d: 1, cx: 0, cz: 0, y: floorY } });
}
