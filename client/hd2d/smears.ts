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
 *
 * Batch 16 step 5zzzzz: the skill tricks' own looks (TRICK_LOOKS) are drawn here too, so they cost no draw of their own.
 */
import * as THREE from 'three';
import type { ChestTrickKind } from '../../sim/content/chesttricks';

export type TrickKind = 'brushFire' | 'pokerStep' | 'redSpill' | 'shearSpin' | 'rimRush' | 'spikeBloom' | 'noonFlash' | 'lampWalk' | 'crackLine' | 'hotCoat' | ChestTrickKind;
export type SmearKind = 'bulwark' | 'duskblade' | 'foe' | 'slagbinder' | 'emberwright' | TrickKind;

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
  // The skill tricks (their shapes and times are in TRICK_LOOKS). None is a foe's red.
  brushFire: { ramp: ['#fff2b0', '#ffb62e', '#f27a1c', '#8a3a1c'], hot: 1.35, reach: 1, inner: 0, dur: 0.5 },
  pokerStep: { ramp: ['#fff6d8', '#ffc04a', '#f0762a', '#6e2f22'], hot: 1.9, reach: 1, inner: 0, dur: 0.6 },
  redSpill: { ramp: ['#ffd6ea', '#f25aa6', '#b42a78', '#561846'], hot: 1.3, reach: 1, inner: 0, dur: 0.5 },
  shearSpin: { ramp: ['#ffffff', '#ffb4e2', '#d960c4', '#6a3a9a'], hot: 1.5, reach: 1.1, inner: 0.5, dur: 0.26 },
  rimRush: { ramp: ['#fffbe6', '#ffe08a', '#c9ced8', '#6a7080'], hot: 1.5, reach: 1, inner: 0, dur: 0.36 },
  spikeBloom: { ramp: ['#fff4d2', '#e8e2d8', '#9a9aa6', '#4a4a58'], hot: 1.3, reach: 1, inner: 0, dur: 0.5 },
  noonFlash: { ramp: ['#fffff4', '#fff2a8', '#ffcf4a', '#d98a2a'], hot: 1.6, reach: 1, inner: 0, dur: 0.4 },
  lampWalk: { ramp: ['#fffbe0', '#ffe9a8', '#ffc861', '#b8843a'], hot: 1.4, reach: 1, inner: 0, dur: 0.5 },
  crackLine: { ramp: ['#fff4e4', '#e8d8c4', '#b89a80', '#2a1c18'], hot: 1.1, reach: 1, inner: 0, dur: 0.6 },
  hotCoat: { ramp: ['#fff3c8', '#ffb440', '#e4681e', '#6e3a2c'], hot: 1.8, reach: 1, inner: 0, dur: 0.36 },
  // Batch 20 step 2: a chest's tricks, in the ground's own colours: air, wet clay, coals, candle light.
  indraught: { ramp: ['#c2e2ec', '#8fb8ca', '#66899c', '#3f5a70'], hot: 0.8, reach: 1, inner: 0, dur: 0.45 },
  kilnThump: { ramp: ['#fff0dc', '#e8c49a', '#a87f5c', '#574234'], hot: 1.2, reach: 1, inner: 0, dur: 0.36 },
  spiltCoals: { ramp: ['#ffe9a0', '#ffa336', '#d9691c', '#5a3020'], hot: 1.5, reach: 1, inner: 0, dur: 0.6 },
  slipCoat: { ramp: ['#f3e6d2', '#dcc9ae', '#b39c82', '#7a6a5c'], hot: 0.9, reach: 1, inner: 0, dur: 0.45 },
  wetClay: { ramp: ['#f0e2d0', '#c4a488', '#8e735e', '#46382f'], hot: 1, reach: 1, inner: 0, dur: 0.55 },
  lentHeat: { ramp: ['#fffbe0', '#ffe07a', '#f0a83a', '#8a5a24'], hot: 1.5, reach: 1, inner: 0, dur: 0.5 },
  quickDraught: { ramp: ['#f2fff8', '#aee6cc', '#62a88e', '#2f5a50'], hot: 1.3, reach: 1, inner: 0, dur: 0.36 },
  fastBellows: { ramp: ['#ffffff', '#ffe6b8', '#f2b45c', '#8a6038'], hot: 1.5, reach: 1, inner: 0, dur: 0.32 },
  liveWick: { ramp: ['#ffffe8', '#fff08a', '#e8c040', '#7a6428'], hot: 1.7, reach: 1, inner: 0, dur: 0.4 },
  spareTaper: { ramp: ['#ffffff', '#dcd2ff', '#a08ce0', '#4c4280'], hot: 1.5, reach: 1, inner: 0, dur: 0.45 },
};
const KINDS = Object.keys(SMEARS) as SmearKind[];

/** What a shape number draws in the shader below. */
const SHAPE = { sweep: 0, burst: 1, flames: 2, jets: 3, spikes: 4, line: 5, rims: 6, ring: 7 };
/** The kinds of line (the shader's vP.z for SHAPE.line). */
const LINE = { poker: 0, beam: 1, crack: 2, motes: 3 };

interface TrickShape {
  shape: number;
  /** Half its arc, radians; for a line, half its width (3D units). */
  half: number;
  inner?: number;
  /** Its size as a share of the event's r; `size` (3D units) sets it outright. */
  r?: number; size?: number;
  /** Drawn at the far end of the way it travelled. */
  end?: boolean;
  dur?: number;
}
/** Each skill trick's look on its skill's own beat, and `echo` on its other one. (Shear Spin's is a whole-circle sweep.) */
export const TRICK_LOOKS: Record<TrickKind, { on: TrickShape[]; echo?: TrickShape[] }> = {
  brushFire: { on: [{ shape: SHAPE.flames, half: (110 * Math.PI) / 360 }], echo: [{ shape: SHAPE.flames, half: Math.PI, dur: 0.4 }] },
  // Batch 16 step 5zzzzzp ("maybe" from all six picture testers, not told from a plain Blink in play): the shaft is a hand
  // wide and red-hot, and it bursts out ahead of where you land, clear of your own sprite.
  pokerStep: { on: [{ shape: SHAPE.line, half: 0.5, inner: LINE.poker }, { shape: SHAPE.burst, half: 0.7, size: 2.2, end: true, dur: 0.5 }] },
  redSpill: { on: [{ shape: SHAPE.jets, half: Math.PI }] },
  shearSpin: { on: [{ shape: SHAPE.sweep, half: Math.PI, inner: 0.45 }] },
  rimRush: { on: [{ shape: SHAPE.rims, half: (100 * Math.PI) / 360 }], echo: [{ shape: SHAPE.ring, half: Math.PI }] },
  spikeBloom: { on: [{ shape: SHAPE.spikes, half: Math.PI }] },
  noonFlash: { on: [{ shape: SHAPE.line, half: 0.3, inner: LINE.beam }] },
  lampWalk: { on: [{ shape: SHAPE.line, half: 0.3, inner: LINE.motes }, { shape: SHAPE.ring, half: Math.PI, size: 1.5, end: true }] },
  crackLine: { on: [{ shape: SHAPE.line, half: 0.26, inner: LINE.crack }] },
  hotCoat: { on: [{ shape: SHAPE.burst, half: 0.6, size: 1.7 }, { shape: SHAPE.line, half: 0.24, inner: LINE.beam }, { shape: SHAPE.flames, half: Math.PI, size: 0.9 }] },
  indraught: { on: [{ shape: SHAPE.ring, half: Math.PI, r: 0.8 }] },
  kilnThump: { on: [{ shape: SHAPE.rims, half: Math.PI }] },
  spiltCoals: { on: [{ shape: SHAPE.jets, half: Math.PI, r: 1.35 }, { shape: SHAPE.flames, half: Math.PI, r: 1.2 }] },
  slipCoat: { on: [{ shape: SHAPE.ring, half: Math.PI, size: 1.5 }] },
  wetClay: { on: [{ shape: SHAPE.jets, half: Math.PI }] },
  lentHeat: { on: [{ shape: SHAPE.flames, half: Math.PI, size: 1.1 }] },
  quickDraught: { on: [{ shape: SHAPE.rims, half: Math.PI, size: 1.4 }] },
  fastBellows: { on: [{ shape: SHAPE.burst, half: 0.9, size: 1.5 }] },
  liveWick: { on: [{ shape: SHAPE.spikes, half: Math.PI, size: 1.1 }] },
  spareTaper: { on: [{ shape: SHAPE.ring, half: Math.PI, size: 1.1 }] },
};

export interface Smears {
  /** A sweep round (x, z) facing `a`, `half` radians each side, for a blow that reaches `r` (all 3D units); `dir` (1 or -1) flips which side it starts from. `big`: a boss's or elite's, slower and heavier. */
  sweep(kind: SmearKind, x: number, z: number, a: number, half: number, r: number, dir: number, big?: boolean): void;
  /** A cone of fire out of a muzzle at (x, z). */
  burst(kind: SmearKind, x: number, z: number, a: number): void;
  /** A skill trick's look: round (x, z) out to `r`, or from there along `a` for `r` (3D units). */
  trick(kind: TrickKind, x: number, z: number, a: number, r: number, echo?: boolean): void;
  /** Draws what is alive at `now` (the sim's clock); returns how many. */
  draw(now: number): number;
}

type Smear = { kind: number; x: number; y: number; z: number; a: number; half: number; r: number; inner: number; at: number; dur: number; shape: number; seed: number };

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
    // aP: progress, half arc (its sign is the way it turns), inner radius, radius. aC: facing, kind, seed, shape (SHAPE).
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
        if (vC.w > 6.5) {
          // A ring that closes in on its middle, with sparks left where it was.
          float at0 = 1.0 - 0.6 * min(1.0, h * 1.6), w = 0.1 * (1.0 - 0.6 * h);
          bool ring = abs(d - at0) < w, spark = d > at0 && d < 1.0 && hash(floor(px / 2.0)) < 0.07 * (1.0 - h);
          if (!(ring || spark) || n < (h - 0.6) * 2.2) discard;
          step4 = ring ? floor(clamp(abs(d - at0) / w * 1.4 + h * 1.4, 0.0, 2.0)) : 1.0;
        } else if (vC.w > 5.5) {
          // Two rims of the shield, one behind the other, ringing out through the cone.
          float side = abs(turn) / vP.y, f1 = 0.3 + 0.7 * min(1.0, h * 2.4), f2 = f1 - 0.3, w = 0.075 * (1.0 - 0.45 * side);
          bool a1 = abs(d - f1 + w) < w, a2 = abs(d - f2 + w) < w;
          bool spark = d > f1 && d < f1 + 0.16 && hash(floor(px / 2.0)) < 0.1;
          if (side > 1.0 || !(a1 || a2 || (spark && side < 0.9)) || n < (h - 0.55) * 2.2) discard;
          float e = a1 ? (f1 - d) / w * 0.5 : (f2 - d) / w * 0.5;
          step4 = spark ? 1.0 : floor(clamp(e * 2.6 + h * 1.2, 0.0, 3.0));
        } else if (vC.w > 4.5) {
          // A line: u runs along it (0 to 1), v across it (3D units).
          vec2 dir = vec2(cos(vC.x), sin(vC.x));
          float u = dot(at, dir) / vP.w * 0.5 + 0.5, v = dot(at, vec2(-dir.y, dir.x)), L = vP.w * 2.0;
          if (u < 0.0 || u > 1.0) discard;
          if (vP.z < 0.5) {
            // The poker: an iron shaft thrust down the path behind a white-hot head, red-hot itself.
            float tip = min(1.0, 0.25 + h * 3.5), back = (tip - u) * L, tail = clamp((h - 0.45) * 1.9, 0.0, 1.0);
            float w = back < 0.6 ? vP.y * back / 0.6 : vP.y * 0.5 * (1.0 - 0.5 * h);
            if (back < 0.0 || u < tail || abs(v) > w) discard;
            // Hot all along at first; it cools from the back to the head.
            float cool = h * 1.6 + back / L * 0.9 + (n - 0.5) * 0.5, side = abs(v) / max(w, 0.001);
            step4 = back < 0.6 ? (side < 0.55 ? 0.0 : 1.0) : floor(clamp(cool + side * 1.2, 0.0, 3.0));
          } else if (vP.z < 1.5) {
            // The sunbeam: a broad shaft that thins to its core, its edges in streaks.
            float w = vP.y * (1.0 - h * h), lane = hash(vec2(floor(v / ${PX.toFixed(3)}), floor(u * 7.0)) + 40.0);
            float e = abs(v) / max(w, 0.001);
            if (e > 1.0 || lane < (e - 0.45) * 1.1 + (h - 0.6)) discard;
            step4 = floor(clamp(e * 3.2 + h * 0.6, 0.0, 3.0));
          } else if (vP.z < 2.5) {
            // The crack: a jagged split running out along the shot, dark inside a pale broken edge.
            float s = u * L / 0.3, k = floor(s), f = fract(s);
            float mid = mix(hash(vec2(k, 5.0)), hash(vec2(k + 1.0, 5.0)), f) * 0.36 - 0.18;
            float fork = mid + (hash(vec2(k, 9.0)) < 0.5 ? 1.0 : -1.0) * f * 0.24;
            bool on2 = hash(vec2(k, 13.0)) < 0.55;
            float q = min(abs(v - mid), on2 ? abs(v - fork) + 0.02 : 9.0), w = 0.13 * (1.0 - 0.5 * h);
            if (u > min(1.0, h * 5.0) || q > w || n < (h - 0.65) * 2.4) discard;
            step4 = q < w * 0.45 ? 3.0 : (n > 0.5 ? 0.0 : 1.0);
          } else {
            // Motes of light carried along the way, thick at their front.
            float front = min(1.0, h * 2.4), back = front - u, w = vP.y * (1.0 - back);
            if (back < 0.0 || abs(v) > w || hash(floor(px / 2.0)) > 0.75 - back * 0.5 - h * 0.55) discard;
            step4 = floor(clamp(back * 4.0, 0.0, 2.0));
          }
        } else if (vC.w > 2.5) {
          // Jets (a spill thrown out in drops) and spikes (iron points, one side lit).
          bool spikes = vC.w > 3.5;
          float N = spikes ? 14.0 : 11.0, s = (turn / 6.28318 + 0.5) * N, k = floor(s), f = fract(s) - 0.5, side = f * 6.28318 / N * d * vP.w;
          if (spikes) {
            float len = min(1.0, 0.35 + h * 4.0) * (mod(k, 2.0) < 0.5 ? 1.0 : 0.74), from = max(0.3, (h - 0.55) * 2.0), w = 0.1 * vP.w * (len - d) / (len - 0.3);
            if (d < from || d > len || abs(side) > w) discard;
            step4 = len - d < 0.1 ? 0.0 : abs(side) > w - 0.05 ? 3.0 : side < 0.0 ? 1.0 : 2.0;
          } else {
            float len = (0.55 + 0.45 * hash(vec2(k, 3.0))) * min(1.0, 0.2 + h * 3.0), w = 0.075 * vP.w * (1.0 - 0.75 * d / len);
            float drop = length(vec2(side, (d - len) * vP.w));
            bool on = (d < len && d > (h - 0.3) * 1.3 && abs(side) < w), end = drop < 0.055 * vP.w * (1.0 - 0.6 * h);
            if (!(on || end) || n < (h - 0.7) * 2.5) discard;
            step4 = end ? 1.0 : floor(clamp(0.3 + abs(side) / w * 1.6 + d * 0.9 + h, 0.0, 3.0));
          }
        } else if (vC.w > 1.5) {
          // Flames running out over the ground: a front of tongues, and patches that burn on behind it.
          n = hash(floor(px / 2.0) + 300.0);
          float side = abs(turn) / vP.y, lane = hash(vec2(floor(turn * 9.0), 3.0)), front = 0.2 + 0.8 * min(1.0, h * 2.2);
          float top = front * (0.8 + 0.2 * lane), tongue = 0.24 + 0.26 * lane, back = (top - d) / tongue;
          bool lick = back > 0.0 && back < 1.0 && n > back * 0.75;
          bool patch2 = d < top && d > 0.16 && hash(floor(px / 4.0) + 21.0) < 0.42 * (1.0 - h) && n > 0.2;
          if (side > 1.0 - 0.08 * n || !(lick || patch2) || n < (h - 0.6) * 2.0) discard;
          step4 = floor(clamp((lick ? 0.55 + back * 2.0 : 1.2 + hash(floor(px / 2.0)) * 1.2) + h * 1.1, 0.0, 3.0));
        } else if (vC.w > 0.5) {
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
      add({ kind: KINDS.indexOf(kind), x, y: sweepY, z, a, half: half * dir, r: r * K.reach, inner: big ? K.inner - 0.05 : K.inner, dur: big ? K.dur * 1.4 : K.dur, shape: SHAPE.sweep });
    },
    burst(kind, x, z, a) {
      const K = SMEARS[kind];
      add({ kind: KINDS.indexOf(kind), x, y: burstY, z, a, half: 0.42, r: 0.75, inner: 0, dur: K.dur, shape: SHAPE.burst });
    },
    trick(kind, x, z, a, r, echo = false) {
      const K = SMEARS[kind], look = TRICK_LOOKS[kind];
      for (const t of (echo && look.echo) || look.on) {
        const line = t.shape === SHAPE.line, size = (t.size ?? r * (t.r ?? 1)) * K.reach;
        // A line is centred on its own middle, so its square covers no more floor than it needs.
        const far = line ? r / 2 : t.end ? r : 0;
        add({ kind: KINDS.indexOf(kind), x: x + Math.cos(a) * far, y: sweepY, z: z + Math.sin(a) * far, a, half: t.half, r: line ? r / 2 : size, inner: t.inner ?? K.inner, dur: t.dur ?? K.dur, shape: t.shape });
      }
    },
    draw(now) {
      let n = 0;
      for (let k = live.length - 1; k >= 0; k--) {
        const h = (now - live[k].at) / live[k].dur;
        if (h < 0 || h > (live[k].shape === SHAPE.sweep ? 1 + TAIL : 1)) live.splice(k, 1);
      }
      for (const s of live) {
        mesh.setMatrixAt(n, m.makeTranslation(s.x, s.y, s.z));
        aP.setXYZW(n, (now - s.at) / s.dur, s.half, s.inner, s.r);
        aC.setXYZW(n, s.a, s.kind, s.seed, s.shape);
        n++;
      }
      mesh.count = n; mesh.visible = n > 0;
      if (n) { mesh.instanceMatrix.needsUpdate = true; aP.needsUpdate = true; aC.needsUpdate = true; }
      return n;
    },
  };
}
