/**
 * Batch 18 step 3 (24 Dec 2026): smoke and light with a hand behind them. Smoke was a soft radial gradient (a blurred
 * dot) and the boss rooms' light shafts were brightest at the floor, where the cone is cut off, so each ended in a
 * rounded edge like a glass tube.
 */
import * as THREE from 'three';

/** The fight camera's field of view, degrees tall. */
export const CAM_FOV = 30;

/** The lobes of a puff, on a 36 px square: x, y, radius. */
const LOBES = [[18, 21, 11], [9, 23, 6.5], [27, 22, 7], [13, 13, 7.5], [23, 12, 6.5]] as const;

/**
 * How a puff is shaded at a pixel: 0 = empty, 1 = shaded underside, 2 = body, 3 = lit top left. The rim is broken up
 * pixel by pixel, so a puff thins out without a soft gradient.
 */
export function puffTone(x: number, y: number, n = 36): 0 | 1 | 2 | 3 {
  const u = ((x + 0.5) * 36) / n, v = ((y + 0.5) * 36) / n;
  let deep = 0, lit = 0;
  for (const [cx, cy, r] of LOBES) {
    const dx = (u - cx) / r, dy = (v - cy) / r, d = Math.hypot(dx, dy);
    if ((1 - d) * r > deep) { deep = (1 - d) * r; lit = -dx * 0.6 - dy * 0.8; }
  }
  if (deep <= 0 || ((deep * n) / 36 < 1 && (x + y) % 2)) return 0;
  return lit > 0.32 ? 3 : lit < -0.34 ? 1 : 2;
}

/** A puff of smoke in three flat tones ([shade, body, lit], each a CSS colour with its alpha), nearest filtered. */
export function puffTex(tones: readonly [string, string, string], n = 36): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = n;
  const k = c.getContext('2d')!;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const t = puffTone(x, y, n); if (!t) continue;
    k.fillStyle = tones[t - 1]; k.fillRect(x, y, 1, 1);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
}

/** A `Points` puff: its pixels across, and the material size that puts one on each world texel (three sizes points as if the view were 90 degrees tall). */
export const PUFF_PX = 16;
export const puffSize = (texel: number): number => (PUFF_PX * texel) / Math.tan((CAM_FOV * Math.PI) / 360);

/** A puff's opacity over its life `u` (0..1): it comes up fast and thins away in steps, so none pops in or out. */
export const puffFade = (u: number): number => Math.ceil(Math.min(1, u * 8, (1 - u) * 2) * 5) / 5;

/**
 * The low mist over a boss room's floor: a long bank in four flat strengths, dithered into each other on the sprites'
 * pixels (it was a blurred white dot stretched wide). `w` x `h` pixels.
 */
export function mistTex(w: number, h: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  // Straight into the pixels (batch 19 step 1a, cold start: a fillRect a texel was ~70 ms of the go tap).
  const k = c.getContext('2d')!, img = k.createImageData(w, h), px = img.data, B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const banks = [[0.5, 0.52, 0.46, 0.4], [0.27, 0.44, 0.25, 0.28], [0.74, 0.6, 0.24, 0.26], [0.6, 0.3, 0.22, 0.24]];
  // Each bank's squared distance across and up, once a column and once a row.
  const sq = (n: number, at: number, r: number) => Float64Array.from({ length: n }, (_, i) => ((i / n - at) / r) ** 2);
  const dx = banks.map(([cx, , rx]) => sq(w, cx, rx)), dy = banks.map(([, cy, , ry]) => sq(h, cy, ry));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let q = 1;
    for (let b = 0; b < banks.length; b++) q = Math.min(q, dx[b][x] + dy[b][y]);
    const d = 1 - Math.sqrt(q);
    const lv = Math.min(4, Math.floor(d * 5 + B[(y & 3) * 4 + (x & 3)] / 16));
    if (lv) { const o = (y * w + x) * 4; px[o] = px[o + 1] = px[o + 2] = 255; px[o + 3] = Math.round(lv * 0.08 * 255); }
  }
  k.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
}

/** A light shaft's strength from its top (0) to the floor (1): nothing at the top, nothing from a tenth above the floor. */
export const SHAFT_STOPS: readonly [number, number][] = [[0, 0], [0.45, 0.45], [0.66, 0.6], [0.8, 0.32], [0.9, 0], [1, 0]];

/** Thins a shaft's cone toward its own outline, so its sides fade too (a plain cone is as bright at the edge as in the middle). */
export function softSides(mat: THREE.MeshBasicMaterial): THREE.MeshBasicMaterial {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSide;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSide = normalize((modelViewMatrix * instanceMatrix * vec4(normal, 0.0)).xyz).x;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSide;')
      .replace('#include <opaque_fragment>', 'float sideK = 1.0 - vSide * vSide; outgoingLight *= sideK * sideK;\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'shaftSides';
  return mat;
}
