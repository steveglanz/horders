/**
 * Batch 6 fix step 7a (15 Dec 2026): one landmark on the floor in the middle of every map room of the later places, so a
 * single picture of a trash room names the place (the AI panel mixed the Ashvents, the Crucible and the Smeltery: their
 * rooms were the same brick with one prop at the back wall, playtesters/reports/2026-12-15-places/SUMMARY.md).
 *
 * Each landmark is a flat pixel-art piece laid on the floor under the fight (it hides nothing and the sim stays flat),
 * drawn on the sprite grid in the place's own ramps, lit from the top left like the rest of the kit:
 * - the Ashvents: a pale ash crust round two smoking vent mouths with sulphur crystal lips (no glow: the room's red vents are the danger);
 * - the Crucible: Grandmother Slag's pour basin, copper-rimmed, with four slag trenches and dim molten seams;
 * - the Smeltery: a sand casting mould with a giant cast-iron hand in it (where the Colossus was fired).
 * One instanced mesh for the whole map: one draw, whatever the room count.
 */
import * as THREE from 'three';
import { PLACE_RAMP, WORLD_RAMP, nearestTex } from './kilnroom';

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
/** Random-walk cracks out of (x, y): returns the set of texels they cross. */
function cracks(n: number, seed: number, from: [number, number][], len: number, inside: (x: number, y: number) => boolean): Set<number> {
  const out = new Set<number>(), r = rng(seed);
  for (const [sx, sy] of from) for (let b = 0; b < 3; b++) {
    let x = sx, y = sy, a = r() * 6.28;
    for (let s = 0; s < len; s++) {
      if (!inside(x, y)) break;
      out.add((y | 0) * n + (x | 0)); a += (r() - 0.5) * 0.9; x += Math.cos(a); y += Math.sin(a);
      if (r() < 0.03) { a += 1.2; }
    }
  }
  return out;
}

/** The Ashvents: a pale ash crust, cracked and dusted with sulphur, round two vent mouths with sulphur crystal lips. */
function ashvents(): { map: HTMLCanvasElement; glow: HTMLCanvasElement | null; vents: [number, number][] } {
  const N = 224, c = N / 2, F = new Field(N, [
    { ramp: W.sand, base: 2.2, nz: 0.5 },                    // 0 a darker sand rim, so the crust's edge reads
    { ramp: W.ash, base: 4.3, nz: 0.7, k: 3 },               // 1 pale ash crust
    { ramp: W.ash, base: 2.2, nz: 0.4 },                     // 2 cracks
    { ramp: R.amber, base: 4.3, k: 10, nz: 0.6 },            // 3 sulphur crystal lip
    { ramp: W.ink, base: 0.4, nz: 0.4 },                     // 4 the pit
    { ramp: W.ash, base: 1.2, nz: 0.5, k: 6 },               // 5 pit wall
  ]);
  const ro = wobble(7, 0.14), ri = wobble(11, 0.18);
  const R0 = 104, R1 = 96;
  F.paint(0, (x, y) => { const d = Math.hypot(x - c, y - c), a = Math.atan2(y - c, x - c); return d < R0 * ro(a) ? 0.6 - (d / R0) * 0.6 : null; });
  F.paint(1, (x, y) => { const d = Math.hypot(x - c, y - c), a = Math.atan2(y - c, x - c); return d < R1 * ri(a) ? 1 - d / R1 * 0.5 : null; });
  const vents: [number, number, number][] = [[c - 30, c - 16, 24], [c + 32, c + 26, 18]];
  const inCrust = (x: number, y: number) => Math.hypot(x - c, y - c) < R1 * ri(Math.atan2(y - c, x - c)) - 2;
  const cr = cracks(N, 5, vents.map(([x, y, r]) => [x + r, y] as [number, number]), 60, inCrust);
  F.paint(2, (x, y) => (cr.has((y | 0) * N + (x | 0)) ? 0.4 : null));
  // Sulphur flecks dusted over the crust, thicker toward the vents.
  const fl = rng(41);
  F.paint(3, (x, y) => (inCrust(x, y) && fl() < 0.05 + 0.5 * Math.max(0, ...vents.map(([vx, vy, vr]) => 1 - Math.hypot(x - vx, y - vy) / (vr * 2.4))) ? 0.3 : null));
  for (const [vx, vy, vr] of vents) {
    // A raised lip of sulphur crystals (a dome, lit top left), then the dark pit falling away inside it.
    F.paint(3, (x, y) => { const d = Math.hypot(x - vx, y - vy); return d < vr + 7 && d >= vr - 2 ? 1.4 * Math.sqrt(Math.max(0, 1 - ((d - vr - 2.5) / 9) ** 2)) : null; });
    F.paint(5, (x, y) => { const d = Math.hypot(x - vx, y - vy); return d < vr - 2 && d >= vr - 6 ? -(vr - d) * 0.2 : null; });
    F.paint(4, (x, y) => (Math.hypot(x - vx, y - vy) < vr - 6 ? -2 : null));
  }
  const { map, glow } = F.draw(3);
  return { map, glow, vents: vents.map(([x, y]) => [x / N - 0.5, y / N - 0.5]) };
}

/** The Crucible: a copper-rimmed pour basin of cooled slag, four slag trenches out of it, dim molten seams. */
function crucible(): { map: HTMLCanvasElement; glow: HTMLCanvasElement | null; vents: [number, number][] } {
  const N = 224, c = N / 2, MOLTEN = '#ff7a24', F = new Field(N, [
    { ramp: W.clay, base: 2.7, nz: 0.6, k: 3 },              // 0 rose stone apron
    { ramp: W.ash, base: 3.0, k: 8, nz: 0.6 },               // 1 trench lips
    { ramp: W.ink, base: 1, nz: 1.2 },                       // 2 cooled slag
    { ramp: W.clay, base: 1.6, nz: 1.4 },                    // 3 slag crust
    { ramp: R.rust, base: 3.6, k: 9, nz: 0.5 },              // 4 copper rim
    { ramp: R.amber, base: 4.2, nz: 0.6, glow: MOLTEN },     // 5 molten seam
  ]);
  const ra = wobble(19, 0.08), arms = [0, 1, 2, 3].map((k) => (k * Math.PI) / 2 + 0.25);
  const B = 40, L = 104, TW = 9;
  const armD = (x: number, y: number) => Math.min(...arms.map((a) => seg(x, y, c, c, c + Math.cos(a) * L, c + Math.sin(a) * L)));
  // The apron: a ring of rose stone round the basin and along the trenches, so the shape reads against the floor.
  F.paint(0, (x, y) => { const d = Math.hypot(x - c, y - c); return d < (B + 20) * ra(Math.atan2(y - c, x - c)) || armD(x, y) < TW + 9 ? 0 : null; });
  F.paint(1, (x, y) => (armD(x, y) < TW + 4 ? 0.5 : null));
  const r = rng(23);
  const crust = Array.from({ length: N * N }, () => r());
  F.paint(2, (x, y) => (armD(x, y) < TW || Math.hypot(x - c, y - c) < B ? -0.6 : null));
  F.paint(3, (x, y) => ((armD(x, y) < TW || Math.hypot(x - c, y - c) < B - 6) && crust[(y | 0) * N + (x | 0)] < 0.22 ? -0.6 : null));
  // The copper rim round the basin, a raised band.
  F.paint(4, (x, y) => { const d = Math.hypot(x - c, y - c); return d >= B - 1 && d < B + 7 ? Math.sqrt(Math.max(0, 1 - ((d - B - 3) / 5) ** 2)) * 1.2 : null; });
  // Molten seams: a broken thread down each trench and cracks across the basin.
  // (Jagged cracks, not a dashed thread: a dashed line down a dark trench read as a road.)
  const seeds: [number, number][] = [[c, c]];
  for (const a of arms) for (const t of [B + 18, B + 44]) seeds.push([c + Math.cos(a) * t, c + Math.sin(a) * t]);
  const cr = cracks(N, 29, seeds, 30, (x, y) => armD(x, y) < TW - 3 || Math.hypot(x - c, y - c) < B - 6);
  F.paint(5, (x, y) => (cr.has((y | 0) * N + (x | 0)) ? -0.6 : null), true);
  const { map, glow } = F.draw(9);
  return { map, glow, vents: [] };
}

/** The Smeltery: a sunk sand casting mould and, lying in it, a giant cast-iron hand with its pour runner. */
function smeltery(): { map: HTMLCanvasElement; glow: HTMLCanvasElement | null; vents: [number, number][] } {
  const N = 224, c = N / 2, F = new Field(N, [
    { ramp: R.steel, base: 2.2, k: 6, nz: 0.6 },             // 0 the mould's iron flask
    { ramp: W.sand, base: 3.0, k: 5, nz: 0.6 },              // 1 packed moulding sand
    { ramp: R.iron, base: 2.6, k: 7, nz: 0.7 },              // 2 cast iron
    { ramp: R.steel, base: 3.2, k: 8, nz: 0.4 },             // 3 blued knuckle plates
    { ramp: W.ink, base: 1, nz: 0.4 },                       // 4 runner / joint seams
  ]);
  // The flask: a rounded box; the sand sinks a little inside it (lower height, so its top-left edge reads in shadow).
  const box = (x: number, y: number, hw: number, hh: number, rr: number) => { const qx = Math.max(Math.abs(x - c) - hw + rr, 0), qy = Math.max(Math.abs(y - c) - hh + rr, 0); return Math.hypot(qx, qy) - rr; };
  F.paint(0, (x, y) => (box(x, y, 106, 82, 14) < 0 ? 0.8 : null));
  F.paint(1, (x, y) => (box(x, y, 96, 72, 10) < 0 ? 0 : null));
  // The hand, palm right, fingers reaching left, thumb down: capsules lit as rounded bars.
  const palm: [number, number, number, number, number] = [c + 34, c - 2, c + 64, c + 6, 30];
  const fingers: [number, number, number, number, number][] = [
    [c + 12, c - 30, c - 52, c - 44, 11], [c + 8, c - 10, c - 66, c - 14, 12], [c + 8, c + 10, c - 62, c + 14, 12], [c + 12, c + 28, c - 44, c + 38, 10],
    [c + 30, c + 30, c + 4, c + 62, 12],
  ];
  const caps = [palm, ...fingers];
  const capH = (x: number, y: number) => { let best = -1; for (const [ax, ay, bx, by, r] of caps) { const d = seg(x, y, ax, ay, bx, by); if (d < r) best = Math.max(best, Math.sqrt(1 - (d / r) ** 2) * r * 0.09); } return best; };
  // The pour runner from the wrist to the flask's edge.
  F.paint(4, (x, y) => (seg(x, y, c + 70, c + 4, c + 104, c + 4) < 5 ? -0.3 : null));
  F.paint(2, (x, y) => { const h = capH(x, y); return h >= 0 ? 0.3 + h : null; });
  // Knuckle plates: a band across each finger near its root, and the seams between the plates.
  F.paint(3, (x, y) => { for (const [ax, ay, bx, by, r] of fingers.slice(0, 4)) { const t = (x - ax) * (bx - ax) + (y - ay) * (by - ay), L2 = (bx - ax) ** 2 + (by - ay) ** 2, u = t / L2; if (u > 0.3 && u < 0.42 && seg(x, y, ax, ay, bx, by) < r - 1) return capH(x, y) + 0.2; } return null; });
  F.paint(4, (x, y) => { for (const [ax, ay, bx, by, r] of fingers) { const u = ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2); if ((Math.abs(u - 0.62) < 0.012 || Math.abs(u - 0.3) < 0.012) && seg(x, y, ax, ay, bx, by) < r - 2) return capH(x, y) - 0.1; } return null; });
  const { map, glow } = F.draw(17);
  return { map, glow, vents: [] };
}

/** Each landmark: its painter, and its size as a share of its room's radius (diameter = 2 x share x radius). */
export const LANDMARK: Partial<Record<string, { draw: () => { map: HTMLCanvasElement; glow: HTMLCanvasElement | null; vents: [number, number][] }; share: number }>> = {
  ashvents: { draw: ashvents, share: 0.5 },
  crucible: { draw: crucible, share: 0.52 },
  smeltery: { draw: smeltery, share: 0.5 },
};

/** One placed landmark: middle (3D units), floor height, turn about y, and its side in 3D units. */
export type LandmarkAt = { x: number; z: number; y: number; yaw: number; size: number };

/**
 * The map's landmarks as one instanced mesh (one draw), flat on the floor, lit (so the room lights fall on it), with the
 * glow pixels in the emissive map. `smoke` returns each vent's floor point, for the steam batch the map already draws.
 */
export function landmarkMesh(place: string, at: LandmarkAt[]): { mesh: THREE.InstancedMesh; smoke: THREE.Vector3[] } | null {
  const lm = LANDMARK[place]; if (!lm || !at.length) return null;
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

