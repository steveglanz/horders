/**
 * The kit for scenery built as solids (landmarks.ts, standing.ts): low-poly parts, each face a step of a place's ramp,
 * merged into one geometry. Moved out of landmarks.ts in batch 18 step 2 (23 Dec 2026), which added `grain`: a pixel
 * surface on the sprites' grid, so a solid's faces are not flat colour. A part without `grain` looks as it always did.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TEXEL } from './kilnroom';

export const rng = (seed: number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };

/** `grain`: 1 cast iron, clay or stone (pits and flecks), 2 oak (streaks along the length), 3 heaped coins. `glow`: its colour added as emission. */
export type SolidPart = { g: THREE.BufferGeometry; ramp: string[]; base: number; jit?: number; glow?: number; grain?: 1 | 2 | 3 };

export function solidGeo(parts: SolidPart[], seed: number): THREE.BufferGeometry {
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
    g.setAttribute('grain', new THREE.BufferAttribute(new Float32Array(cnt).fill(p.grain ?? 0), 1));
    out.push(g);
  }
  return mergeGeometries(out, false)!;
}
export const lathe = (pts: [number, number][], seg: number) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

/** Draws the parts' `grain` in an instanced solid's shader: whole texels of TEXEL units, laid on each face's own plane. */
export function withGrain(sh: { vertexShader: string; fragmentShader: string }): void {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float grain;\nvarying float vGrain; varying vec3 vCell; varying vec3 vFace;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrain = grain; vFace = normal; vCell = position * length(instanceMatrix[0].xyz);');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
    varying float vGrain; varying vec3 vCell; varying vec3 vFace;
    float gHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
    if (vGrain > 0.5) {
      vec3 fa = abs(vFace); bool flatTop = fa.y >= max(fa.x, fa.z);
      vec2 px = floor((flatTop ? vCell.xz : fa.x > fa.z ? vCell.zy : vCell.xy) / ${TEXEL.toFixed(4)} + 0.01);
      float h = gHash(px + 400.0), k = 1.0;
      if (vGrain < 1.5) k = h < 0.13 ? 0.72 : h > 0.92 ? 1.28 : gHash(floor(px / 3.0) + 90.0) < 0.3 ? 0.88 : 1.0;
      else if (vGrain < 2.5) { float s = flatTop ? gHash(floor(px / vec2(7.0, 1.0)) + 200.0) : gHash(floor(px / vec2(1.0, 7.0)) + 200.0); k = s < 0.22 ? 0.66 : s > 0.8 ? 1.22 : 1.0; }
      else { // coins: overlapping rows, each lit at its top left and dark at its lower edge
        vec2 q = px + vec2(mod(floor(px.y / 4.0), 2.0) * 3.0, 0.0), c = mod(q, vec2(6.0, 4.0)) - vec2(2.5, 1.5);
        float id = gHash(floor(q / vec2(6.0, 4.0)) + 50.0);
        k = length(c / vec2(2.9, 1.9)) > 0.95 ? 0.42 : c.x + c.y < -1.5 ? 1.2 + 0.4 * id : 0.8 + 0.3 * id;
      }
      diffuseColor.rgb *= k;
    }`);
}
