/**
 * The kit for scenery built as solids (landmarks.ts, standing.ts): low-poly parts, each face a step of a place's ramp,
 * merged into one geometry. Moved out of landmarks.ts in batch 18 step 2 (23 Dec 2026), which added `grain`: a pixel
 * surface on the sprites' grid, so a solid's faces are not flat colour. A part without `grain` looks as it always did.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TEXEL } from './kilnroom';

export const rng = (seed: number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };

/** `grain`: 1 cast iron, clay or stone (pits and flecks), 2 oak (streaks along the length), 3 heaped coins, 4 slag crust (clinker cobbles with dark gaps), 5 riveted iron plate. `glow`: its colour added as emission. */
export type SolidPart = { g: THREE.BufferGeometry; ramp: string[]; base: number; jit?: number; glow?: number; grain?: 1 | 2 | 3 | 4 | 5 };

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
      else if (vGrain > 4.5) { // plate: wide iron sheets, a seam and a lit edge between them, a row of rivets, rust run down (small ones read as the Kiln's brick)
        vec2 pl = floor(px / vec2(26.0, 17.0)); float y = mod(px.y, 17.0), x = mod(px.x, 26.0), rust = gHash(vec2(px.x, pl.y) + 130.0);
        k = y < 1.0 || x < 1.0 ? 0.45 : y > 15.5 ? 1.36 : 0.88 + 0.2 * gHash(pl + 60.0);
        if (y > 12.5 && y < 14.5 && mod(x, 6.0) > 3.5) k = y > 13.5 ? 1.6 : 0.6;
        else if (y > 1.0 && y < 13.0 && rust < 0.2 && y > 65.0 * rust) k *= 0.76;
        if (h < 0.1) k *= 0.8; else if (h > 0.95) k *= 1.2;
      }
      else if (vGrain > 3.5) { // slag: knobbly cells, a dark gap between them, each lit at its top left
        vec2 g0 = floor(px / 7.0), best = vec2(0.0); float d1 = 99.0, d2 = 99.0, id = 0.0;
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
          vec2 g = g0 + vec2(float(i), float(j)), c = (g + 0.2 + 0.6 * vec2(gHash(g + 310.0), gHash(g + 530.0))) * 7.0;
          float d = length(px - c);
          if (d < d1) { d2 = d1; d1 = d; best = px - c; id = gHash(g + 770.0); } else if (d < d2) d2 = d;
        }
        k = d2 - d1 < 1.1 ? 0.5 : best.x + best.y < -2.5 ? 1.22 : best.x + best.y > 3.0 ? 0.76 : 0.84 + 0.26 * id;
        if (h < 0.06) k *= 0.75;
      }
      else { // coins: overlapping rows, each lit at its top left and dark at its lower edge
        vec2 q = px + vec2(mod(floor(px.y / 4.0), 2.0) * 3.0, 0.0), c = mod(q, vec2(6.0, 4.0)) - vec2(2.5, 1.5);
        float id = gHash(floor(q / vec2(6.0, 4.0)) + 50.0);
        k = length(c / vec2(2.9, 1.9)) > 0.95 ? 0.42 : c.x + c.y < -1.5 ? 1.2 + 0.4 * id : 0.8 + 0.3 * id;
      }
      diffuseColor.rgb *= k;
    }`);
}

/**
 * Gives every part that has no `grain` yet the cast iron, clay and stone one, or the one `by` names for its ramp
 * (batch 18 step 3). What glows stays clean. The noise per triangle (`jit`) comes down with it: on a wide part
 * it drew the triangles themselves, which is the look this replaces.
 */
export const surfaced = (parts: SolidPart[], by: readonly [string[], 4 | 5][] = []): SolidPart[] =>
  parts.map((p) => (p.glow || p.grain ? p : { ...p, grain: by.find(([r]) => r === p.ramp)?.[1] ?? 1, jit: Math.min(p.jit ?? 0.8, 0.3) }));

/**
 * Batch 18 step 3: a pixel surface for the rooms' props (hallsthemes.ts themeProp), whose plain parts were flat colour.
 * Reads the geometry's `stone` attribute: parts at 1 or 2 wear a texture already (kilnroom.ts stoneMasked) and are left
 * alone where the material has one; 0 gets flecks and worn patches; -1 is pumice, full of small holes lit on their
 * lower edge. Laid in the prop's own space, so it moves with a prop that sways. Call it after stoneMasked.
 */
export function pixelSkin(mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey(), textured = !!mat.map;
  mat.onBeforeCompile = (s, r) => {
    base.call(mat, s, r);
    const attr = s.vertexShader.includes('attribute float stone') ? '' : 'attribute float stone;';
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${attr} varying float vSkin; varying vec3 vCell; varying vec3 vFace;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = stone; vFace = normal; vCell = position * length(instanceMatrix[0].xyz);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vSkin; varying vec3 vCell; varying vec3 vFace;
      float sHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
      float pit(vec2 c) { return step(sHash(c + 70.0), 0.12); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (vSkin < 0.5${textured ? '' : ' || vSkin > 0.5'}) {
        vec3 fa = abs(vFace);
        vec2 px = floor((fa.y >= max(fa.x, fa.z) ? vCell.xz * vec2(1.0, -1.0) : fa.x > fa.z ? vCell.zy : vCell.xy) / ${TEXEL.toFixed(4)} + 0.01) + 400.0;
        float h = sHash(px), k = h < 0.1 ? 0.8 : h > 0.93 ? 1.16 : sHash(floor(px / 3.0) + 90.0) < 0.3 ? 0.9 : 1.0;
        if (vSkin < -0.5) {
          vec2 up = px + vec2(0.0, 1.0);
          k = pit(floor(px / 2.0)) > 0.5 ? 0.62 : pit(floor(up / 2.0)) > 0.5 ? 1.14 : k;
        }
        diffuseColor.rgb *= k;
      }`);
  };
  mat.customProgramCacheKey = () => key + 'skin' + (textured ? 't' : 'p');
  mat.needsUpdate = true;
  return mat;
}
