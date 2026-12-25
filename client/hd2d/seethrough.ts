/**
 * Batch 16 step 5zzm (22 Dec 2026, 5zzl panel: a Flue chimney hid a tester's hero for 3.6 s): scenery that stands between
 * the camera and your hero opens a round window over it. A material that goes through seeThrough() drops its pixels inside
 * an ellipse round your hero, but only those nearer the camera than your hero is drawn, so a pot behind you stays whole.
 * The window's rim is dithered (whole pixels, no fade: the material stays opaque and costs no extra draw).
 * Batch 17 step 11k: a second window opens the same way over the boss (the Crucible's pot over Grandmother Slag's head
 * when she stands at the wall).
 * Batch 16 step 5zzzzk: and a third over Cousin Fork's other flame, or in a room over the foe the target frame shows (the
 * Ashvents' vent stacks stood before both).
 * Batch 18 row 10: and one over each of the friends nearest your hero (SEE_FRIENDS).
 */
import * as THREE from 'three';
import { HERO_SPACE } from '../herospace';

export const SEE = {
  /** The window's half width and half height, in heights of your hero's figure. */
  w: 0.62, h: 0.78,
  /** The share of the way out where the dither starts. */
  soft: 0.72,
};

/** How many friends get a window of their own, the nearest first. */
export const SEE_FRIENDS = 3;
/** A friend's window ends just over their head: a taller one opened the vent cone behind their back too. */
export const SEE_FRIEND_TALL = 0.74;
/** A friend's window only cuts what is this much nearer the camera (3D units). */
export const SEE_FRIEND_LIFT = 0.3;
const WINDOWS = 3 + SEE_FRIENDS;

/** Shared by every material, your hero's window, the boss's, the third's, then the friends': the figure's middle on screen (x, y in -1..1), its half sizes there, and the depth it is drawn at (0: no window). */
const at = { value: Array.from({ length: WINDOWS }, () => new THREE.Vector4(0, 0, 1, 1)) }, depth = { value: new Array<number>(WINDOWS).fill(0) };

const foot = new THREE.Vector3(), top = new THREE.Vector3(), fwd = new THREE.Vector3();
/**
 * Puts the window over the figure from `feet` to `head` (3D units), drawn `lift` nearer the camera than it stands. Call
 * once a frame for each window (0 your hero, 1 the boss, 2 the boss's other half or the foe in the frame, 3 on the friends) with the camera in place; without a figure (your hero is down or
 * swallowed, no boss) there is no window. `tall` shrinks its height.
 */
export function seeAt(i: number, camera: THREE.PerspectiveCamera, feet?: THREE.Vector3, head?: THREE.Vector3, lift = 0, tall = 1): void {
  if (!feet || !head) { depth.value[i] = 0; return; }
  camera.updateMatrixWorld();
  depth.value[i] = Math.max(0, top.addVectors(feet, head).multiplyScalar(0.5).sub(camera.position).dot(camera.getWorldDirection(fwd)) - lift);
  foot.copy(feet).project(camera); top.copy(head).project(camera);
  const h = Math.abs(top.y - foot.y);
  at.value[i].set((foot.x + top.x) / 2, (foot.y + top.y) / 2, (h * SEE.w) / camera.aspect, h * SEE.h * tall);
}

/** Gives `mat` the window (after any onBeforeCompile of its own). */
export function seeThrough<M extends THREE.Material>(mat: M): M {
  // The key is read now: the default one is onBeforeCompile's source, which is this wrapper's for every material from here on.
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (s, r) => {
    base.call(mat, s, r);
    s.uniforms.seeAt = at; s.uniforms.seeDepth = depth;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vSee;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvSee = gl_Position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vSee; uniform vec4 seeAt[${WINDOWS}]; uniform float seeDepth[${WINDOWS}];`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        for (int i = 0; i < ${WINDOWS}; i++) if (vSee.w < seeDepth[i]) {
          float sd = length((vSee.xy / vSee.w - seeAt[i].xy) / seeAt[i].zw);
          // A 2 x 2 step pattern, two device pixels to a step.
          vec2 sq = mod(floor(gl_FragCoord.xy / 2.0), 2.0);
          float st = (sq.x + 2.0 * abs(sq.x - sq.y) + 0.5) / 4.0;
          if (sd < mix(${SEE.soft.toFixed(2)}, 1.0, st)) discard;
        }`);
  };
  mat.customProgramCacheKey = () => key + '|see' + WINDOWS;
  return mat;
}

/**
 * Batch 16 step 5zzzzzr (herospace.ts): a foe's body and edge right behind your hero lose most of their light, so the figure
 * parts from them. The same window as above (your hero's), soft at its rim. `backOff.value` (0..1) is how strongly: the view
 * sets it from the bodies that crowd you, so a foe you merely walk past stays as it is.
 */
export const backOff = { value: 0 };
/** For a shader of our own: uniforms, and the share of its light (or line) a pixel keeps, from its clip position. */
export const backUniforms = { seeAt: at, backOff };
export const BACK_PARS = `uniform vec4 seeAt[${WINDOWS}]; uniform float backOff;
  float keepK(vec4 c) { return mix(1.0, ${HERO_SPACE.dim.toFixed(2)}, backOff * (1.0 - smoothstep(0.6, 1.05, length((c.xy / c.w - seeAt[0].xy) / seeAt[0].zw)))); }`;

/** Gives a foe's sprite material the rule (after any onBeforeCompile of its own). */
export function stepsBack<M extends THREE.Material>(mat: M): M {
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (s, r) => {
    base.call(mat, s, r);
    Object.assign(s.uniforms, backUniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vBack;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvBack = gl_Position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vBack; ${BACK_PARS}`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb *= keepK(vBack);');
  };
  mat.customProgramCacheKey = () => key + '|back';
  return mat;
}
