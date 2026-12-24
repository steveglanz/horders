/**
 * Smears: what a blow leaves in the air. Every melee blow sweeps a blade of light through the arc it hits, at waist
 * height; the cannon and the Emberwright's tongs blow a short cone of fire. (30 Nov, Steve's playtest: "not a lot of
 * swinging/attacking going on".) One instanced mesh for all of them: one draw, and only while one shows.
 *
 * Batch 18 row 11 (24 Dec 2026): it was one smooth pale crescent for everyone, added onto the floor's own light, so it
 * read as a paper cut-out bigger than the hero. Now each is drawn in whole pixels from a ramp of its own: a white-hot
 * front, colour behind it, and a tail that breaks into streaks. Each class has its own shape:
 * the Bulwark one broad sweep throwing sparks off its rim, the Cutwick two thin cuts (a pair of shears), a foe one solid
 * red one that still fills the reach it hit (red = bad).
 */
import * as THREE from 'three';

export type SmearKind = 'bulwark' | 'duskblade' | 'foe' | 'slagbinder' | 'emberwright';

/** The most smears on screen at once; past it the oldest goes. */
const CAP = 24;
/** The size of one smear pixel (3D units): about a sprite's pixel on a phone. */
const PX = 0.036;
/** How much of the sweep the tail trails behind the front, and so how long past the sweep's end it still shows. */
const TAIL = 0.72;
/** How much nearer the camera a smear counts than it is (3D units), so a blow shows over the foe it lands on. */
const LIFT = 0.9;
/** How far out the drawn pixels may fly, in radii (the Bulwark's sparks). */
const PAD = 1.22;

/**
 * Front to tail: the hot front (over 1, so it blooms), body, body's shade, tail. `reach`: the share of the blow's reach the
 * smear is drawn at; heroes' are smaller than what they hit, a foe's is true to it. `inner`: how deep the blade cuts in.
 */
export const SMEARS: Record<SmearKind, { ramp: [string, string, string, string]; hot: number; reach: number; inner: number; dur: number }> = {
  bulwark: { ramp: ['#fff4d2', '#ffd073', '#b98a45', '#5d5a66'], hot: 1.5, reach: 0.95, inner: 0.6, dur: 0.22 },
  duskblade: { ramp: ['#fff0fa', '#ff86c6', '#b8439c', '#4f2a78'], hot: 1.5, reach: 0.95, inner: 0.5, dur: 0.18 },
  foe: { ramp: ['#ff9a78', '#f0341f', '#b01414', '#5e0a12'], hot: 1.35, reach: 1, inner: 0.5, dur: 0.14 },
  slagbinder: { ramp: ['#fff1c0', '#ffb03c', '#e0601a', '#6a3a30'], hot: 1.8, reach: 1, inner: 0, dur: 0.12 },
  emberwright: { ramp: ['#fff0b8', '#ff9a2e', '#e04a14', '#6a2418'], hot: 1.8, reach: 1, inner: 0, dur: 0.12 },
};
const KINDS = Object.keys(SMEARS) as SmearKind[];

export interface Smears {
  /** A sweep round (x, z) facing `a`, `half` radians each side, for a blow that reaches `r` (all 3D units); `dir` (1 or -1) flips which side it starts from. `big`: a boss's or elite's, slower and heavier. */
  sweep(kind: SmearKind, x: number, z: number, a: number, half: number, r: number, dir: number, big?: boolean): void;
  /** A cone of fire out of a muzzle at (x, z). */
  burst(kind: SmearKind, x: number, z: number, a: number): void;
  /** Draws what is alive at `now` (the sim's clock); returns how many. */
  draw(now: number): number;
}

type Smear = { kind: number; x: number; y: number; z: number; a: number; half: number; r: number; inner: number; at: number; dur: number; burst: boolean; seed: number };

/** `sweepY`, `burstY`: the heights they are drawn at; `clock`: the sim's time. */
export function makeSmears(scene: THREE.Scene, sweepY: number, burstY: number, clock: () => number): Smears {
  const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4), aC = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
  aP.setUsage(THREE.DynamicDrawUsage); aC.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aP', aP); geo.setAttribute('aC', aC);
  const ramp = KINDS.flatMap((k) => SMEARS[k].ramp.map((c, i) => { const q = new THREE.Color(c); if (!i) q.multiplyScalar(SMEARS[k].hot); return new THREE.Vector3(q.r, q.g, q.b); }));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { ramp: { value: ramp } },
    // aP: progress, half arc (its sign is the way it turns), inner radius, radius. aC: facing, kind, seed, burst.
    vertexShader: `
      attribute vec4 aP; attribute vec4 aC; varying vec2 vAt; varying vec4 vP; varying vec4 vC;
      void main() {
        vAt = position.xz * ${PAD.toFixed(2)} * aP.w; vP = aP; vC = aC;
        vec4 at = modelViewMatrix * instanceMatrix * vec4(vAt.x, 0.0, vAt.y, 1.0);
        gl_Position = projectionMatrix * at;
        // Drawn over whoever it cuts through: at its own place, but as near the camera as the front of their sprite.
        vec4 near = projectionMatrix * vec4(at.xy, at.z + ${LIFT.toFixed(1)}, 1.0);
        gl_Position.z = near.z / near.w * gl_Position.w;
      }`,
    fragmentShader: `
      uniform vec3 ramp[${KINDS.length * 4}];
      varying vec2 vAt; varying vec4 vP; varying vec4 vC;
      float hash(vec2 p) { p = fract((p + vC.z) * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
      void main() {
        // Everything below reads the pixel's middle, so every edge is a whole pixel.
        vec2 px = floor(vAt / ${PX.toFixed(3)}), at = (px + 0.5) * ${PX.toFixed(3)};
        float h = vP.x, d = length(at) / vP.w, n = hash(px + 300.0), step4;
        float turn = atan(at.y, at.x) - vC.x; turn -= 6.28318 * floor(turn / 6.28318 + 0.5);
        if (vC.w > 0.5) {
          // The muzzle's fire: a cone that leaves the muzzle, ragged at its sides, burning out from the muzzle on.
          float side = abs(turn) / vP.y, far = 0.35 + 0.65 * min(1.0, h * 2.5);
          if (d > far * (1.0 - 0.45 * side * side) - 0.2 * n || side > 1.0 - 0.3 * n || d < (h - 0.35) * 1.3 || n < h * 0.55) discard;
          step4 = floor(clamp(d * 1.6 + side * 1.4 + h * 1.6 + (n - 0.5) * 0.7, 0.0, 3.0));
        } else {
          float u = turn / (2.0 * vP.y) + 0.5, t = (h - u) / ${TAIL.toFixed(2)};      // t: 0 at the front, 1 at the tail's end
          if (u < 0.0 || u > 1.0 || t < 0.0 || t > 1.0) discard;
          // Streaks run along the sweep: a noise long round the arc and one pixel across it.
          float lane = floor(d * vP.w / ${PX.toFixed(3)}), streak = hash(vec2(lane, floor(u * 9.0)) + 70.0);
          float thick = (1.0 - vP.z) * (0.35 + 0.65 * smoothstep(0.0, 0.14, t)) * (1.0 - 0.75 * t);
          bool on; float edge;
          if (vC.y > 0.5 && vC.y < 1.5) {
            // The Cutwick's shears: two thin cuts, the inner one a beat behind and shorter.
            float t2 = t - 0.14, w1 = thick * 0.42, w2 = thick * 0.3, in2 = vP.z + 0.1;
            bool a1 = d < 1.0 && d > 1.0 - w1, a2 = t2 > 0.0 && t2 < 0.6 && abs(d - in2) < w2 * 0.5;
            on = a1 || a2; edge = a1 ? (1.0 - d) / w1 : 0.6; if (a2) t = t2 + 0.1;
          } else {
            on = d < 1.0 && d > 1.0 - thick; edge = (1.0 - d) / thick;
            // The Bulwark's sparks, thrown off the rim behind the front.
            if (vC.y < 0.5 && d >= 1.0 && d < 1.0 + 0.2 * smoothstep(0.0, 0.4, t) && t < 0.6 && hash(floor(px / 2.0) + 11.0) < 0.09) { on = true; edge = 0.2; t *= 0.4; }
          }
          // The tail breaks: whole streaks drop out, then single pixels.
          if (!on || streak < (t - 0.3) * 1.25 || n < (t - 0.55) * 0.9) discard;
          step4 = t < 0.1 ? 0.0 : floor(clamp(0.75 + t * 2.7 + edge * 0.8 + (streak - 0.5) * 0.7, 0.0, 3.0));
        }
        gl_FragColor = vec4(ramp[int(vC.y + 0.5) * 4 + int(step4)], 1.0);
      }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, CAP);
  mesh.count = 0; mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.visible = false; scene.add(mesh);
  const live: Smear[] = [], m = new THREE.Matrix4();
  let made = 0;
  const add = (s: Omit<Smear, 'at' | 'seed'>) => {
    if (live.length >= CAP) live.shift();
    live.push({ ...s, at: clock(), seed: (made = (made + 1) % 64) * 7 });
  };
  return {
    sweep(kind, x, z, a, half, r, dir, big = false) {
      const K = SMEARS[kind];
      add({ kind: KINDS.indexOf(kind), x, y: sweepY, z, a, half: half * dir, r: r * K.reach, inner: big ? K.inner - 0.05 : K.inner, dur: big ? K.dur * 1.4 : K.dur, burst: false });
    },
    burst(kind, x, z, a) {
      const K = SMEARS[kind];
      add({ kind: KINDS.indexOf(kind), x, y: burstY, z, a, half: 0.42, r: 0.75, inner: 0, dur: K.dur, burst: true });
    },
    draw(now) {
      let n = 0;
      for (let k = live.length - 1; k >= 0; k--) {
        const h = (now - live[k].at) / live[k].dur;
        if (h < 0 || h > (live[k].burst ? 1 : 1 + TAIL)) live.splice(k, 1);
      }
      for (const s of live) {
        mesh.setMatrixAt(n, m.makeTranslation(s.x, s.y, s.z));
        aP.setXYZW(n, (now - s.at) / s.dur, s.half, s.inner, s.r);
        aC.setXYZW(n, s.a, s.kind, s.seed, s.burst ? 1 : 0);
        n++;
      }
      mesh.count = n; mesh.visible = n > 0;
      if (n) { mesh.instanceMatrix.needsUpdate = true; aP.needsUpdate = true; aC.needsUpdate = true; }
      return n;
    },
  };
}
