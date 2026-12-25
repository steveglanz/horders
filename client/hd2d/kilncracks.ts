/**
 * Batch 6 fix step 7c (15 Dec 2026): the Kiln's own floor mark, ember light through cracks in the flagstones.
 * The AI place panel (playtesters/reports/2026-12-15-places/SUMMARY.md) mixed the Kiln up with the Crucible, the Ashvents,
 * the Flue and the Smeltery: all "brown brick with orange glow". The world bible gives the Kiln one line, "orange through
 * cracks", and its floor had only two small glow sprites per room, too small to see in a fight.
 *
 * Here the floor itself carries the cracks, so it costs no draw call: one tiling crack texture (CRACK_TEXELS texels on the
 * sprite grid, a period that doesn't line up with the flagstones' FLOOR_REPEAT so the pattern doesn't read as tiles) is
 * sampled in world space by the floor material, and
 * - darkens a lip of stone round each crack (the cut reads as a split in the stone, not a line painted on it);
 * - adds unlit ember light inside it: a hot amber core and a deeper orange edge, with a faint dithered halo.
 * Colours stay amber/orange (hue 28-42 degrees), never the danger red, and the cracks are thin lines, not pools, so they
 * don't read as the rolled lava that hurts. Static: the room's one quiet motion stays the light shaft.
 */
import * as THREE from 'three';
import { TEXEL } from './kilnroom';

/** The look, in one place to tune: colours, strengths and how much crack there is. */
export const EMBER_CRACKS = {
  /** Side of the tiling crack texture in texels (TEXEL each): 560 = 13.4 units, not a multiple of the floor's 208. */
  texels: 560,
  /** Crack trunks per texture, and their length range in texels. */
  trunks: 4, len: [130, 220] as [number, number],
  /** Ember colours: hot core and outer edge (linear light is added on top of the lit stone). */
  core: '#ffc860', edge: '#ff8a2c',
  /** Emissive strength of the core, the edge and the dithered halo. */
  coreI: 1.25, edgeI: 0.75, haloI: 0.18,
  /** How dark the stone lip beside a crack goes (0 none, 1 black). */
  lip: 0.6,
};

const rng = (seed: number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };

/**
 * The crack data, tiling: R = core (255) or edge (150) glow, G = stone lip darkness, B = halo. Data, not colour: the
 * shader colours it, so it is uploaded without colour-space conversion.
 */
export function emberCrackCanvas(seed = 7): HTMLCanvasElement {
  const N = EMBER_CRACKS.texels, r = rng(seed);
  const core = new Uint8Array(N * N), edge = new Uint8Array(N * N), cores: number[] = [], edges: number[] = [];
  const mark = (to: Uint8Array, list: number[], i: number) => { if (!to[i]) { to[i] = 1; list.push(i); } };
  const at = (x: number, y: number) => ((((y | 0) % N) + N) % N) * N + ((((x | 0) % N) + N) % N);
  /** One crack: a wandering walk that keeps its heading, thins as it goes, and now and then forks. */
  const walk = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
    const a0 = a;
    for (let s = 0; s < len; s++) {
      const t = s / len, wide = w * (1 - t * 0.5);
      // The core is 1-2 texels across (wide trunks near their start), with an edge texel on each side.
      const nx = -Math.sin(a), ny = Math.cos(a);
      if (wide > 1.4) mark(core, cores, at(x + nx * 0.5, y + ny * 0.5));
      mark(core, cores, at(x, y));
      for (const k of wide > 1.4 ? [-1.5, 1.5] : [-1, 1]) mark(edge, edges, at(x + nx * k, y + ny * k));
      // Stone splits in near-straight runs with sharp jags; a pull back to its first heading stops it curling (the
      // first try wandered freely and read as lightning or a squiggle).
      a += (r() - 0.5) * 0.3 + (a0 - a) * 0.06; if (r() < 0.05) a += (r() < 0.5 ? -1 : 1) * 0.55; // a jag
      x += Math.cos(a); y += Math.sin(a);
      if (depth < 2 && r() < 0.006 * (depth ? 0.5 : 1)) walk(x, y, a + (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.6), len * (0.25 + r() * 0.25), Math.max(1, wide * 0.7), depth + 1);
    }
  };
  for (let i = 0; i < EMBER_CRACKS.trunks; i++) {
    // Spread the trunks over the tile on a jittered grid, so no corner of the floor is bare and none is crowded.
    const gx = (i * 0.618034) % 1, gy = (i + 0.5) / EMBER_CRACKS.trunks;
    const [lo, hi] = EMBER_CRACKS.len;
    walk((gx + (r() - 0.5) * 0.2) * N, (gy + (r() - 0.5) * 0.1) * N, r() * Math.PI * 2, lo + r() * (hi - lo), 2, 0);
  }
  const c = document.createElement('canvas'); c.width = c.height = N;
  const k = c.getContext('2d')!, img = k.createImageData(N, N), data = img.data;
  // Cold start (batch 13 fix 1a, batch 19 step 1a): only the cracks and the texels beside them are painted, from lists; the
  // other nine tenths of the tile are filled black at once. Same pixels as a look round every texel.
  const px = new Uint32Array(data.buffer), free = (i: number) => !core[i] && !edge[i];
  px.fill(0xff000000);
  // Halo: texels two out from a crack, every other one (a 2x2 checker), so the light seems to spill onto the stone.
  for (const i of cores) {
    const x = i % N, y = (i - x) / N;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const X = (x + dx + N) % N, Y = (y + dy + N) % N, j = Y * N + X;
      if (((X + Y) & 1) === 0 && free(j)) data[j * 4 + 2] = 255;
    }
  }
  // The stone lip: the texels right beside an edge.
  for (const i of edges) {
    const x = i % N, y = (i - x) / N;
    for (const j of [y * N + ((x + 1) % N), y * N + ((x - 1 + N) % N), ((y + 1) % N) * N + x, ((y - 1 + N) % N) * N + x]) if (free(j)) data[j * 4 + 1] = 110;
  }
  for (const i of edges) if (!core[i]) { data[i * 4] = 150; data[i * 4 + 1] = 255; }
  for (const i of cores) data[i * 4] = data[i * 4 + 1] = 255;
  k.putImageData(img, 0, 0);
  return c;
}

let crackTex: THREE.Texture | null = null;
/** The shared crack texture (nearest, repeating, data). */
export function emberCrackTex(): THREE.Texture {
  if (crackTex) return crackTex;
  const t = new THREE.CanvasTexture(emberCrackCanvas());
  t.colorSpace = THREE.NoColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (crackTex = t);
}

/**
 * Adds the ember cracks to a floor material (keeps whatever onBeforeCompile it already has, e.g. worldMapped). The crack
 * texture is sampled by world x/z, so every floor piece, room, corridor or the boss room's disc, shares one pattern on the
 * one texel grid. Only faces that look up get cracks (walls sharing a material stay clean).
 */
export function withEmberCracks<M extends THREE.MeshStandardMaterial>(mat: M): M {
  const prev = mat.onBeforeCompile.bind(mat), prevKey = mat.customProgramCacheKey.bind(mat);
  const E = EMBER_CRACKS, core = new THREE.Color(E.core), edge = new THREE.Color(E.edge);
  mat.onBeforeCompile = (s, r) => {
    prev(s, r);
    s.uniforms.ckMap = { value: emberCrackTex() };
    s.uniforms.ckScale = { value: 1 / (E.texels * TEXEL) };
    s.uniforms.ckCore = { value: core.clone().multiplyScalar(E.coreI) };
    s.uniforms.ckEdge = { value: edge.clone().multiplyScalar(E.edgeI) };
    s.uniforms.ckHalo = { value: edge.clone().multiplyScalar(E.haloI) };
    s.uniforms.ckLip = { value: E.lip };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCkW; varying float vCkUp;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        { vec4 cw = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            cw = instanceMatrix * cw;
          #endif
          cw = modelMatrix * cw; vCkW = cw.xyz;
          mat3 cn = mat3(modelMatrix);
          #ifdef USE_INSTANCING
            cn = cn * mat3(instanceMatrix);
          #endif
          vCkUp = normalize(cn * objectNormal).y; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vCkW; varying float vCkUp; uniform sampler2D ckMap; uniform float ckScale; uniform vec3 ckCore; uniform vec3 ckEdge; uniform vec3 ckHalo; uniform float ckLip;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vCkUp > 0.7) {
          vec3 ck = texture2D(ckMap, vCkW.xz * ckScale).rgb;
          diffuseColor.rgb *= 1.0 - ckLip * ck.g;
          totalEmissiveRadiance += ck.r > 0.8 ? ckCore : ck.r > 0.4 ? ckEdge : ckHalo * ck.b;
        }`);
  };
  mat.customProgramCacheKey = () => prevKey() + '|emberCracks';
  mat.needsUpdate = true;
  return mat;
}
