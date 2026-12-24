/**
 * Batch 18 step 2 (23 Dec 2026): the props that were painted flat on the floor, in the middle of the fight, built as
 * solids that stand at the wall. Drawn by landmarks.ts solidMesh (one instanced draw), placed by landmarkplace.ts in the
 * map rooms and STAND_BOSS in the boss rooms. Units: 1 = the floor piece's side; they face +z (the camera), foot at y 0.
 */
import * as THREE from 'three';
import { PLACE_RAMP as R, WORLD_RAMP as W } from './kilnroom';
import { SolidPart, lathe, rng, solidGeo } from './solidgeo';

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
/** A round bar from a to b. */
function bar(a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 6): THREE.BufferGeometry {
  const d = b.clone().sub(a), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  return new THREE.CylinderGeometry(r, r, d.length(), seg).applyQuaternion(q).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

/** Where the boss rooms stand theirs (3D units from the middle; `turn` toward it): off the fight, between the back wall's own pieces. */
export const STAND_BOSS: Record<string, { x: number; z: number; size: number; turn: number }[]> = {
  hoard: [{ x: -2.9, z: -7.6, size: 3.2, turn: 0.3 }, { x: 2.9, z: -7.6, size: 3.2, turn: -0.3 }],
  hammerdeep: [{ x: -2.9, z: -7.7, size: 3.0, turn: 0.3 }, { x: 2.9, z: -7.7, size: 3.0, turn: -0.3 }],
  pressworks: [{ x: -2.9, z: -7.6, size: 2.8, turn: 0.3 }, { x: 2.9, z: -7.6, size: 2.8, turn: -0.3 }],
  // The vent stacks stood part-way in (4.1 from the middle) and hid the floor behind them, the boss's marks with it.
  ashvents: [{ x: -3.3, z: -7.5, size: 3.0, turn: 0 }, { x: 3.3, z: -7.5, size: 3.0, turn: 0 }, { x: -8.0, z: -1.6, size: 3.0, turn: 0 }, { x: 8.0, z: -1.6, size: 3.0, turn: 0 }],
};

/** The Strongroom: a great coffer of fired clay bound in brass, lid thrown back, heaped with gold that spills out over its front, a heap of banked coal either side. */
export function chestSolid(): THREE.BufferGeometry {
  const C = W.clay, G = R.gold, K = W.ash, P: SolidPart[] = [], r = rng(53);
  const w = 0.5, h = 0.19, d = 0.27, t = 0.03, z0 = -0.12;
  // The box: four walls round a dark inside, a plinth under it.
  P.push({ g: box(w + 0.04, 0.03, d + 0.04).translate(0, 0.015, z0), ramp: C, base: 1.2, jit: 0.5, grain: 1 });
  for (const s of [-1, 1]) {
    P.push({ g: box(w, h, t).translate(0, h / 2 + 0.03, z0 + s * (d / 2 - t / 2)), ramp: C, base: 2.4, jit: 0.4, grain: 1 });
    P.push({ g: box(t, h, d - t * 2).translate(s * (w / 2 - t / 2), h / 2 + 0.03, z0), ramp: C, base: 2.0, jit: 0.4, grain: 1 });
  }
  P.push({ g: box(w - 0.04, 0.02, d - 0.04).translate(0, 0.1, z0), ramp: W.ink, base: 0.2, jit: 0.2 });
  // Brass: a rim round the top, two straps down the front, corners, the lock plate.
  const top = h + 0.03, front = z0 + d / 2;
  for (const s of [-1, 1]) {
    P.push({ g: box(w + 0.02, 0.022, 0.034).translate(0, top, z0 + s * (d / 2 - t / 2)), ramp: G, base: 0.9, jit: 0.4, grain: 1 });
    P.push({ g: box(0.034, 0.022, d + 0.01).translate(s * (w / 2 - t / 2), top, z0), ramp: G, base: 0.9, jit: 0.4, grain: 1 });
    P.push({ g: box(0.045, h, 0.014).translate(s * 0.14, h / 2 + 0.03, front + 0.004), ramp: G, base: 0.9, jit: 0.4, grain: 1 });
    P.push({ g: box(0.03, h, 0.03).translate(s * (w / 2 - 0.01), h / 2 + 0.03, front - 0.01), ramp: G, base: 1.3, jit: 0.4, grain: 1 });
  }
  P.push({ g: box(0.075, 0.085, 0.02).translate(0, 0.155, front + 0.006), ramp: G, base: 1.6, jit: 0.3, grain: 1 });
  P.push({ g: box(0.018, 0.034, 0.006).translate(0, 0.15, front + 0.018), ramp: W.ink, base: 0, jit: 0 });
  // The lid: a barrel top standing open on its hinge, its hollow facing out.
  const lid: SolidPart[] = [], R0 = 0.145;
  lid.push({ g: new THREE.CylinderGeometry(R0, R0, w, 10, 1, false, Math.PI, Math.PI).rotateZ(Math.PI / 2).scale(1, 1, 0.75), ramp: C, base: 2.2, jit: 0.4, grain: 1 });
  const back = new THREE.Matrix4().makeTranslation(0, top + R0 * 0.94, z0 - d / 2 - 0.02).multiply(new THREE.Matrix4().makeRotationX(-0.3));
  lid.push({ g: box(w - 0.05, R0 * 2 - 0.05, 0.012).translate(0, 0, 0.002), ramp: W.ink, base: 0.6, jit: 0.3 });
  for (const s of [-1, 1]) {
    lid.push({ g: box(w + 0.01, 0.028, 0.03).translate(0, s * (R0 - 0.012), 0.008), ramp: G, base: 1.2, jit: 0.4, grain: 1 });
    lid.push({ g: box(0.028, R0 * 2, 0.03).translate(s * (w / 2 - 0.012), 0, 0.008), ramp: C, base: 2.8, jit: 0.4, grain: 1 });
    lid.push({ g: box(0.045, R0 * 2 - 0.04, 0.016).translate(s * 0.14, 0, 0.006), ramp: G, base: 1.0, jit: 0.4, grain: 1 });
  }
  for (const q of lid) { q.g.applyMatrix4(back); P.push(q); }
  // The gold: heaped over the rim, slid down the front, a drift on the floor, loose coins round it.
  const heap = (x: number, y: number, z: number, a: number, b: number, c: number) => P.push({ g: new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(a, b, c).translate(x, y, z), ramp: G, base: 1.3, jit: 0.7, grain: 3 });
  heap(0, 0.15, z0, 0.225, 0.14, 0.11); heap(-0.1, 0.17, z0 + 0.02, 0.11, 0.12, 0.09); heap(0.11, 0.17, z0, 0.1, 0.09, 0.09);
  heap(-0.06, 0, front + 0.05, 0.13, 0.14, 0.09); heap(0.05, 0, front + 0.13, 0.17, 0.075, 0.11); heap(-0.16, 0, front + 0.12, 0.11, 0.05, 0.08);
  for (let k = 0; k < 34; k++) {
    const a = r() * Math.PI, q = 0.14 + r() * 0.17;
    P.push({ g: new THREE.CylinderGeometry(0.013, 0.013, 0.007, 7).rotateX((r() - 0.5) * 0.5).translate(Math.cos(a) * q * 1.1, 0.005, front + 0.05 + Math.sin(a) * q * 0.85), ramp: G, base: 1.6, jit: 0.8 });
  }
  // The coal: lumps heaped either side, higher in the middle.
  for (const [cx, cz, cr] of [[-0.38, -0.08, 0.13], [0.38, -0.05, 0.12]]) {
    for (let k = 0; k < 26; k++) {
      const a = r() * 6.28, q = Math.sqrt(k / 26), s = 0.03 + r() * 0.022;
      P.push({ g: new THREE.DodecahedronGeometry(s, 0).rotateY(r() * 6).translate(cx + Math.cos(a) * q * cr, (1 - q * q) * 0.12 + s * 0.6, cz + Math.sin(a) * q * cr), ramp: K, base: 0.0, jit: 0.8, grain: 1 });
    }
  }
  return solidGeo(P, 59);
}

/** The Hammerdeep: a great anvil on an oak block bound in rusted iron, a sledge leaning on it, a heavy chain lying round its foot. */
export function anvilSolid(): THREE.BufferGeometry {
  const O = W.sand, U = R.rust, I = R.iron, P: SolidPart[] = [], z0 = -0.06, H = 0.18;
  // The block: a stump, its cut top paler with two growth rings, two bands.
  P.push({ g: new THREE.CylinderGeometry(0.2, 0.22, H, 14).translate(0, H / 2, z0), ramp: O, base: 1.4, jit: 0.4, grain: 2 });
  P.push({ g: new THREE.CylinderGeometry(0.19, 0.19, 0.006, 14).translate(0, H + 0.002, z0), ramp: O, base: 2.0, jit: 0.2, grain: 1 });
  for (const q of [0.17, 0.125]) P.push({ g: new THREE.RingGeometry(q - 0.008, q, 14).rotateX(-Math.PI / 2).translate(0, H + 0.007, z0), ramp: O, base: 0.8, jit: 0.2 });
  for (const [y, q] of [[0.045, 0.221], [0.14, 0.21]]) P.push({ g: new THREE.CylinderGeometry(q, q + 0.003, 0.03, 14, 1, true).translate(0, y, z0), ramp: U, base: 1.8, jit: 0.4, grain: 1 });
  // The anvil, side on: foot, waist, body, a bright worn face, the horn to the left (flat on top), the heel to the right.
  const an = (g: THREE.BufferGeometry, x: number, y: number, base: number, jit = 0.4) => P.push({ g: g.translate(x, H + y, z0), ramp: I, base, jit, grain: 1 });
  an(box(0.24, 0.035, 0.16), 0.02, 0.018, 1.8); an(box(0.17, 0.03, 0.12), 0.02, 0.05, 1.6); an(box(0.11, 0.06, 0.09), 0.02, 0.09, 1.2);
  an(box(0.2, 0.03, 0.11), 0.03, 0.13, 1.6); an(box(0.28, 0.065, 0.14), 0.05, 0.175, 2.0); an(box(0.07, 0.04, 0.12), 0.22, 0.187, 2.2);
  an(box(0.3, 0.012, 0.125), 0.065, 0.213, 2.8, 0.2);
  P.push({ g: new THREE.ConeGeometry(0.065, 0.2, 8).rotateZ(Math.PI / 2).scale(1, 0.62, 1).translate(-0.19, H + 0.178, z0), ramp: I, base: 2.4, jit: 0.4, grain: 1 });
  P.push({ g: box(0.018, 0.004, 0.018).translate(0.17, H + 0.221, z0), ramp: W.ink, base: 0, jit: 0 });
  // The sledge: head on the floor, haft leaning back on the block.
  const foot = new THREE.Vector3(0.2, 0.035, z0 + 0.29), up = new THREE.Vector3(0.13, 0.3, z0 + 0.17);
  P.push({ g: bar(foot, up, 0.013), ramp: O, base: 2.6, jit: 0.4, grain: 2 });
  P.push({ g: box(0.15, 0.07, 0.07).rotateY(0.3).translate(foot.x, foot.y, foot.z), ramp: I, base: 2.2, jit: 0.4, grain: 1 });
  for (const s of [-1, 1]) P.push({ g: box(0.018, 0.078, 0.078).rotateY(0.3).translate(foot.x + s * 0.062, foot.y, foot.z - s * 0.019), ramp: I, base: 3.0, jit: 0.3, grain: 1 });
  // The chain: links by turns flat and on edge, lying round the front of the block and trailing off to the left.
  const path = (u: number) => { const a = 0.35 + u * 2.7; return new THREE.Vector3(Math.cos(a) * (0.3 + u * 0.12), 0, z0 + Math.sin(a) * (0.29 + 0.03 * Math.sin(u * 9))); };
  const n = 24;
  for (let k = 0; k < n; k++) {
    const p = path(k / n), q = path((k + 1) / n), yaw = -Math.atan2(q.z - p.z, q.x - p.x);
    const g = new THREE.TorusGeometry(0.022, 0.0075, 4, 8).scale(1.45, 1, 1); if (k % 2 === 0) g.rotateX(Math.PI / 2);
    P.push({ g: g.rotateY(yaw).translate(p.x, k % 2 ? 0.018 : 0.009, p.z), ramp: I, base: 2.8, jit: 0.6 });
  }
  return solidGeo(P, 67);
}

/** The Pressworks' boss room: a press bed on four feet, a slotted iron plate with bolts, the rusted die on it, and a pale clay blank stamped with the Court's seal. */
export function pressSolid(): THREE.BufferGeometry {
  const I = R.iron, U = R.rust, C = W.clay, P: SolidPart[] = [], H = 0.2;
  for (const x of [-0.27, 0.27]) for (const z of [-0.18, 0.18]) P.push({ g: box(0.1, 0.12, 0.1).translate(x, 0.06, z), ramp: I, base: 1.0, jit: 0.4, grain: 1 });
  P.push({ g: box(0.72, 0.09, 0.52).translate(0, H - 0.045, 0), ramp: I, base: 1.6, jit: 0.3, grain: 1 });
  P.push({ g: box(0.74, 0.02, 0.54).translate(0, H - 0.075, 0), ramp: U, base: 1.6, jit: 0.3, grain: 1 });
  for (const s of [-1, 1]) {
    P.push({ g: box(0.03, 0.004, 0.48).translate(s * 0.28, H + 0.001, 0), ramp: W.ink, base: 0.2, jit: 0.1 });
    for (const z of [-0.2, -0.06, 0.08, 0.2]) P.push({ g: new THREE.CylinderGeometry(0.018, 0.02, 0.018, 6).translate(s * 0.33, H + 0.009, z), ramp: I, base: 3.0, jit: 0.4 });
  }
  P.push({ g: lathe([[0.2, 0], [0.2, 0.05], [0.185, 0.06], [0.155, 0.06], [0.15, 0.03]], 16).translate(0, H, 0), ramp: U, base: 2.0, jit: 0.4, grain: 1 });
  // The blank: a domed clay cake in the die, the seal standing up off it (a ring, a bar, three points: a crown).
  P.push({ g: new THREE.SphereGeometry(0.15, 14, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.3, 1).translate(0, H + 0.04, 0), ramp: C, base: 3.2, jit: 0.4, grain: 1 });
  P.push({ g: new THREE.TorusGeometry(0.092, 0.011, 4, 16).rotateX(Math.PI / 2).translate(0, H + 0.076, 0), ramp: C, base: 1.2, jit: 0.3 });
  P.push({ g: box(0.09, 0.02, 0.018).translate(0, H + 0.085, 0.03), ramp: C, base: 1.2, jit: 0.3 });
  for (const x of [-0.035, 0, 0.035]) P.push({ g: new THREE.ConeGeometry(0.014, 0.05, 4).rotateX(-Math.PI / 2).translate(x, H + 0.088, 0), ramp: C, base: 1.2, jit: 0.3 });
  return solidGeo(P, 83);
}
