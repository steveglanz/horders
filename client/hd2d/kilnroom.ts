/**
 * The Kiln room, round 4 (01 Dec 2026, Steve on the round 4 mockup: "Better!"; a WoW and Octopath mix built on round 2).
 * The Kiln Depths as a working pottery, in pixel art on the heroes' texel (TEXEL), lit warm and bright:
 * - pixel flagstone floors and pixel brick walls, sampled in world space so every instanced box keeps one texel size;
 * - drying racks of pots, clay bins, kiln wood, iron wall sconces with flickering flames and dim light pools, and one
 *   firing mouth per room with live fire and smoke curling out (all on the back ledge or against the walls);
 * - two glowing cracks in each room's floor, a breathing shaft of light with dust from a high vent, slow smoke shadows
 *   drifting over the floor;
 * - chunky WoW-style timber posts with iron bands, and thick stone wall caps (built in halls3d.ts);
 * - cover as squat 3D beehive kilns built from the wall bricks (renderer.ts): world pieces are real geometry, only
 *   characters, foes and things you can use are flat sprites (round 3's flat kilns read as "interactive", Steve 01:58Z).
 *
 * Draw budget (96 at 320x568, 4 heroes): every piece here is batched for the whole map, not per room, so the whole set
 * costs a fixed handful of draws however many rooms are on screen (the mockup drew them per room: 111 in portrait).
 * Mockups and research: /mnt/project-files/horders/visuals/octopath-compare/README.md (rounds 2 and 4).
 */
import * as THREE from 'three';

/** World units per texel: the heroes' 48 px grid. */
export const TEXEL = 0.024;
const mk = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rng = (seed: number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };
const hex = (c: THREE.Color) => '#' + c.getHexString();
const tone = (base: string, k: number) => hex(new THREE.Color(base).multiplyScalar(k));

/** A crisp pixel texture: nearest filtering, no mipmaps, repeating. */
export function nearestTex(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Floor uv scale: one repeat of the flagstone canvas is 8 tiles of 26 texels (0.62 units each). */
export const FLOOR_REPEAT = 8 * 0.62;

/** Pixel flagstones: 8x8 tiles of 26 px (0.62 units), rows offset half a tile, 3 tones, 1 px mortar, chips and cracks. */
export function pixelFloorCanvas(color: string): HTMLCanvasElement {
  const T = 26, N = 8, c = mk(T * N, T * N), k = c.getContext('2d')!, r = rng(11);
  k.fillStyle = tone(color, 0.32); k.fillRect(0, 0, c.width, c.height);
  for (let row = 0; row < N; row++) for (let i = -1; i < N + 1; i++) {
    const x = i * T + (row % 2) * (T / 2), y = row * T, l = 0.78 + r() * 0.3;
    const mid = tone(color, l), hi = tone(color, l * 1.18), lo = tone(color, l * 0.72);
    k.fillStyle = mid; k.fillRect(x + 1, y + 1, T - 2, T - 2);
    k.fillStyle = hi; k.fillRect(x + 1, y + 1, T - 2, 1); k.fillRect(x + 1, y + 1, 1, T - 2);
    k.fillStyle = lo; k.fillRect(x + 1, y + T - 2, T - 2, 1); k.fillRect(x + T - 2, y + 1, 1, T - 2);
    // Worn patches: a few lighter and darker 2x1 clusters, and single darker specks.
    for (let j = 0; j < 5; j++) { k.fillStyle = r() < 0.5 ? lo : hi; k.fillRect(x + 3 + ((r() * (T - 8)) | 0), y + 3 + ((r() * (T - 8)) | 0), 2, r() < 0.5 ? 1 : 2); }
    for (let j = 0; j < 7; j++) { k.fillStyle = tone(color, l * 0.86); k.fillRect(x + 2 + ((r() * (T - 4)) | 0), y + 2 + ((r() * (T - 4)) | 0), 1, 1); }
    if (r() < 0.3) { // a crack: a 1 px pixel walk
      let cx = x + 4 + ((r() * (T - 8)) | 0), cy = y + 3; k.fillStyle = tone(color, 0.38);
      for (let s = 0; s < 14; s++) { k.fillRect(cx, cy, 1, 1); cy += 1; cx += r() < 0.33 ? -1 : r() < 0.5 ? 1 : 0; if (cy > y + T - 3) break; }
    }
    if (r() < 0.18) { k.fillStyle = 'rgba(40,30,28,0.55)'; for (let s = 0; s < 9; s++) k.fillRect(x + 6 + ((r() * 12) | 0), y + 6 + ((r() * 12) | 0), 2, 1); } // soot
  }
  return c;
}

/** Brick uv scale: one repeat of the brick canvas is 64 texels. */
export const BRICK_REPEAT = 64 * TEXEL;

/** Pixel bricks for walls, caps and the beehive kilns: 64 px (1.54 units) square, bricks 12x6 px, 1 px mortar. */
export function pixelBrickCanvas(color = '#b05a3c'): HTMLCanvasElement {
  const c = mk(64, 64), k = c.getContext('2d')!, r = rng(5);
  k.fillStyle = tone(color, 0.3); k.fillRect(0, 0, 64, 64);
  for (let row = 0; row < 9; row++) for (let i = -1; i < 7; i++) {
    const x = i * 12 + (row % 2) * 6, y = row * 7, l = 0.75 + r() * 0.35;
    k.fillStyle = tone(color, l); k.fillRect(x + 1, y + 1, 11, 6);
    k.fillStyle = tone(color, l * 1.2); k.fillRect(x + 1, y + 1, 11, 1);
    k.fillStyle = tone(color, l * 0.7); k.fillRect(x + 1, y + 6, 11, 1);
    if (r() < 0.4) { k.fillStyle = tone(color, l * 0.8); k.fillRect(x + 2 + ((r() * 8) | 0), y + 2 + ((r() * 3) | 0), 2, 1); }
  }
  return c;
}

/** Pixel timber for the chunky posts: planks with grain and knots. */
export function pixelWoodCanvas(): HTMLCanvasElement {
  const c = mk(32, 64), k = c.getContext('2d')!, r = rng(13);
  k.fillStyle = '#3a2214'; k.fillRect(0, 0, 32, 64);
  for (let x = 0; x < 32; x += 8) {
    const l = 0.85 + r() * 0.3; k.fillStyle = tone('#7a4c2c', l); k.fillRect(x + 1, 0, 7, 64); k.fillStyle = tone('#7a4c2c', l * 1.25); k.fillRect(x + 1, 0, 1, 64);
    for (let y = 0; y < 64; y += 3) if (r() < 0.5) { k.fillStyle = tone('#7a4c2c', l * 0.8); k.fillRect(x + 2 + ((r() * 5) | 0), y, 1, 2 + ((r() * 3) | 0)); }
    if (r() < 0.5) { k.fillStyle = '#2a160c'; k.fillRect(x + 3, (r() * 60) | 0, 2, 2); }
  }
  return c;
}

/**
 * Samples `map` in world space (box-projected by the surface normal), so instanced, scaled boxes keep one texel size.
 * With `vertexColors` on, a geometry's colour attribute tints it (the beehive's darker footing).
 */
export function worldMapped(mat: THREE.MeshStandardMaterial, tex: THREE.Texture, unitsPerRepeat: number): THREE.MeshStandardMaterial {
  mat.map = tex;
  mat.onBeforeCompile = (s) => {
    s.uniforms.wScale = { value: 1 / unitsPerRepeat };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        { vec4 wp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            wp = instanceMatrix * wp;
          #endif
          wp = modelMatrix * wp; vWP = wp.xyz;
          mat3 nm = mat3(modelMatrix);
          #ifdef USE_INSTANCING
            nm = nm * mat3(instanceMatrix);
          #endif
          vWN = normalize(nm * objectNormal); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform float wScale;')
      .replace('#include <map_fragment>', `
        vec3 an = abs(vWN); vec2 wuv = an.y > max(an.x, an.z) ? vWP.xz : an.x > an.z ? vec2(vWP.z, -vWP.y) : vec2(vWP.x, -vWP.y);
        vec4 sampledDiffuseColor = texture2D(map, wuv * wScale);
        diffuseColor *= sampledDiffuseColor;`);
  };
  mat.customProgramCacheKey = () => 'worldMapped' + unitsPerRepeat;
  mat.needsUpdate = true;
  return mat;
}

/* ---------- pixel sprites for the dressing ---------- */
type Px = { w: number; h: number; d: (Uint8ClampedArray | null)[]; set: (x: number, y: number, c: string) => void };
function pix(w: number, h: number): Px {
  const d: (Uint8ClampedArray | null)[] = new Array(w * h).fill(null);
  const set = (x: number, y: number, c: string) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= w || y >= h) return; const col = new THREE.Color(c); d[y * w + x] = new Uint8ClampedArray([col.r * 255, col.g * 255, col.b * 255, 255]); };
  return { w, h, d, set };
}
/** A shaded ellipse lit from the top left: 3 tones by the normal's dot with the light. */
function ball(P: Px, cx: number, cy: number, rx: number, ry: number, t: [string, string, string]) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, d = nx * nx + ny * ny; if (d > 1) continue;
    const l = -nx * 0.6 - ny * 0.6 + Math.sqrt(Math.max(0, 1 - d)) * 0.5;
    P.set(x, y, l > 0.55 ? t[2] : l > 0.05 ? t[1] : t[0]);
  }
}
function rect(P: Px, x: number, y: number, w: number, h: number, c: string) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P.set(x + i, y + j, c); }
/** 1 px dark outline round every filled pixel, as the heroes have. */
function inked(P: Px, ink: string): HTMLCanvasElement {
  const c = mk(P.w, P.h), k = c.getContext('2d')!, img = k.createImageData(P.w, P.h), o = new THREE.Color(ink);
  for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) {
    const v = P.d[y * P.w + x], i = (y * P.w + x) * 4;
    if (v) { img.data.set(v, i); continue; }
    const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < P.w && Y < P.h && P.d[Y * P.w + X]; });
    if (n) img.data.set([o.r * 255, o.g * 255, o.b * 255, 255], i);
  }
  k.putImageData(img, 0, 0); return c;
}
const CLAY: [string, string, string] = ['#6e3220', '#a8552f', '#d98552'];
const WOOD: [string, string, string] = ['#3e2414', '#6a4228', '#94643c'];
const IRON: [string, string, string] = ['#24242a', '#45454e', '#72727e'];
const GREEN: [string, string, string] = ['#6e665c', '#9c948a', '#c4bcb0']; // unfired greenware
const INK = '#160c08';

/** A potter's drying rack: three plank tiers with rows of pots, fired and unfired. */
function rack(seed: number): HTMLCanvasElement {
  const P = pix(46, 40), r = rng(seed);
  rect(P, 1, 2, 2, 38, WOOD[0]); rect(P, 43, 2, 2, 38, WOOD[0]);
  for (const y of [13, 25, 37]) { rect(P, 1, y, 44, 2, WOOD[1]); rect(P, 1, y, 44, 1, WOOD[2]); }
  for (const y of [13, 25, 37]) {
    let x = 4;
    while (x < 40) {
      const w = 3 + ((r() * 3) | 0), h = 4 + ((r() * 5) | 0), t = r() < 0.55 ? GREEN : CLAY;
      if (r() < 0.12) { x += 4; continue; }
      ball(P, x + w, y - h / 2 - 0.5, w, h / 2 + 0.5, t); rect(P, x + w - 1, y - h - 1, 2, 1, t[1]); x += w * 2 + 1;
    }
  }
  return inked(P, INK);
}
/** A clay bin of grey wedged clay lumps. */
function clayBin(): HTMLCanvasElement {
  const P = pix(26, 18); rect(P, 1, 7, 24, 10, WOOD[1]); rect(P, 1, 7, 24, 1, WOOD[2]); rect(P, 1, 12, 24, 1, WOOD[0]);
  for (const [x, y, rx] of [[6, 6, 4], [12, 5, 5], [19, 6, 4], [9, 3, 3], [16, 3, 3]]) ball(P, x, y, rx, 3, GREEN);
  return inked(P, INK);
}
/** Stacked kiln wood. */
function woodStack(): HTMLCanvasElement {
  const P = pix(24, 16);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) { const x = 3 + i * 6 + row * 3, y = 13 - row * 5; ball(P, x, y, 3, 2.6, WOOD); P.set(x, y, '#c89a62'); }
  return inked(P, INK);
}
/** An iron wall sconce (the flame is a separate glow sprite). */
function sconce(): HTMLCanvasElement { const P = pix(12, 18); rect(P, 5, 8, 2, 9, IRON[1]); rect(P, 2, 6, 8, 3, IRON[1]); rect(P, 2, 6, 8, 1, IRON[2]); rect(P, 3, 9, 6, 1, IRON[0]); rect(P, 4, 16, 4, 2, IRON[0]); return inked(P, INK); }
/** A firing mouth set into the wall: pale stone arch round a grate (the fire behind is a glow sprite). */
function mouth(): HTMLCanvasElement {
  const P = pix(36, 34);
  for (let y = 0; y < 34; y++) for (let x = 0; x < 36; x++) {
    const dx = (x - 17.5) / 17.5, dy = (y - 17) / 17, d = dx * dx + Math.min(0, dy) ** 2;
    if (d < 1 && (y > 17 || dx * dx + dy * dy < 1)) P.set(x, y, ((x + (y >> 2) * 3) % 7 === 0 || y % 4 === 0) ? '#6a4636' : '#a07a62');
  }
  for (let y = 9; y < 34; y++) for (let x = 0; x < 36; x++) { const dx = (x - 17.5) / 11, dy = (y - 20) / 11; if (dx * dx + Math.min(0, dy) ** 2 < 1 && y > 9) P.d[y * 36 + x] = null; }
  for (let x = 8; x < 28; x += 4) rect(P, x, 12, 1, 22, IRON[0]); rect(P, 6, 24, 24, 1, IRON[0]);
  return inked(P, INK);
}

/* Glow sprites (additive): flame, kiln fire, floor crack, light pool, light shaft. */
function glowFlame(): HTMLCanvasElement {
  const c = mk(16, 20), k = c.getContext('2d')!;
  ['#ff5a10', '#ff9a30', '#ffd870', '#fff4c8'].forEach((col, i) => {
    k.fillStyle = col; const w = 12 - i * 3, h = 18 - i * 4;
    for (let y = 0; y < h; y++) { const ww = Math.round(w * Math.sin((y / h) * Math.PI * 0.9 + 0.2)); k.fillRect(8 - (ww >> 1), 19 - y, ww, 1); }
  });
  return c;
}
function glowFire(): HTMLCanvasElement {
  const c = mk(36, 34), k = c.getContext('2d')!, r = rng(4);
  for (let y = 0; y < 34; y++) for (let x = 0; x < 36; x++) {
    const dx = (x - 17.5) / 11, dy = (y - 20) / 11;
    if (dx * dx + Math.min(0, dy) ** 2 < 1 && y > 9) { const h = (33 - y) / 24 + r() * 0.2; k.fillStyle = h > 0.85 ? '#ff4a10' : h > 0.5 ? '#ff8a20' : h > 0.25 ? '#ffc040' : '#fff0a0'; k.fillRect(x, y, 1, 1); }
  }
  return c;
}
function glowCrack(): HTMLCanvasElement {
  const c = mk(40, 40), k = c.getContext('2d')!, r = rng(21);
  for (let b = 0; b < 3; b++) {
    let x = 20, y = 20; const a = r() * Math.PI * 2;
    for (let s = 0; s < 16; s++) {
      k.fillStyle = s < 6 ? '#ffd060' : '#ff7020'; k.fillRect(x | 0, y | 0, 1, 1); if (s < 4) k.fillRect((x | 0) + 1, y | 0, 1, 1);
      x += Math.cos(a + (r() - 0.5) * 1.2) * 1.2; y += Math.sin(a + (r() - 0.5) * 1.2) * 1.2;
    }
  }
  return c;
}
function glowPool(): HTMLCanvasElement {
  const c = mk(64, 64), k = c.getContext('2d')!, g = k.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,150,60,0.9)'); g.addColorStop(0.45, 'rgba(255,110,40,0.35)'); g.addColorStop(1, 'rgba(255,90,30,0)');
  k.fillStyle = g; k.fillRect(0, 0, 64, 64); return c;
}
function glowShaft(): HTMLCanvasElement {
  const c = mk(32, 128), k = c.getContext('2d')!, gr = k.createLinearGradient(0, 128, 0, 0);
  // Bright near the vent (the top of the quad), fading to nothing on the floor.
  gr.addColorStop(0, 'rgba(255,200,140,0.0)'); gr.addColorStop(0.15, 'rgba(255,190,130,0.55)'); gr.addColorStop(1, 'rgba(255,170,110,0.0)');
  k.fillStyle = gr; k.fillRect(0, 0, 32, 128);
  const side = k.createLinearGradient(0, 0, 32, 0);
  side.addColorStop(0, 'rgba(0,0,0,1)'); side.addColorStop(0.3, 'rgba(0,0,0,0)'); side.addColorStop(0.7, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,1)');
  k.globalCompositeOperation = 'destination-out'; k.fillStyle = side; k.fillRect(0, 0, 32, 128);
  return c;
}

type Kit = { tex: THREE.CanvasTexture; uv: THREE.Vector4[]; size: THREE.Vector2[] };
/** Packs sprites into one row of an atlas, each sized at TEXEL a pixel. */
function pack(cs: HTMLCanvasElement[]): Kit {
  const H = Math.max(...cs.map((c) => c.height)), W = cs.reduce((a, c) => a + c.width + 2, 0), c = mk(W, H), k = c.getContext('2d')!;
  const uv: THREE.Vector4[] = [], size: THREE.Vector2[] = []; let x = 0;
  for (const p of cs) { k.drawImage(p, x, H - p.height); uv.push(new THREE.Vector4(x / W, 0, p.width / W, p.height / H)); size.push(new THREE.Vector2(p.width * TEXEL, p.height * TEXEL)); x += p.width + 2; }
  const tex = nearestTex(c); tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return { tex, uv, size };
}
export const DRESS = { rack0: 0, rack1: 1, rack2: 2, bin: 3, wood: 4, sconce: 5, mouth: 6 };
export const GLOW = { flame: 0, fire: 1, crack: 2, pool: 3, shaft: 4 };
let dressKit: Kit | null = null, glowKit: Kit | null = null;
const kits = () => {
  dressKit ??= pack([rack(1), rack(2), rack(3), clayBin(), woodStack(), sconce(), mouth()]);
  glowKit ??= pack([glowFlame(), glowFire(), glowCrack(), glowPool(), glowShaft()]);
  return { dressKit, glowKit };
};

/**
 * One placed sprite: a quad standing on `pos` (its bottom middle), turned by `q`. `k` scales it (size from the atlas),
 * or `w`/`h` set its size outright. A glow flickers by its phase `ph` and speed `sp`, at strength `gain`.
 */
export type Placed = { pos: THREE.Vector3; q: THREE.Quaternion; kind: number; flip?: boolean; k?: number; w?: number; h?: number; ph?: number; sp?: number; gain?: number };

/**
 * Instanced quads from a kit, one draw for the lot. `glow`: additive, unlit, flickering per instance (aFx: phase, speed,
 * strength); otherwise lit and alpha-tested, with a shadow that keeps the sprite's shape.
 */
function kitMesh(kit: Kit, items: Placed[], glow: boolean, uT: { value: number }): THREE.InstancedMesh {
  const geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const rectA = new Float32Array(items.length * 4), fx = new Float32Array(items.length * 3);
  const mat: THREE.Material = glow
    ? new THREE.MeshBasicMaterial({ map: kit.tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide, fog: false })
    : new THREE.MeshStandardMaterial({ map: kit.tex, alphaTest: 0.5, roughness: 1, metalness: 0, side: THREE.DoubleSide, emissive: new THREE.Color(1, 1, 1), emissiveMap: kit.tex, emissiveIntensity: 0.1 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = uT;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRect; attribute vec3 aFx; uniform float uT; varying float vFl;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = aRect.xy + uv * aRect.zw;\n#endif\n#ifdef USE_EMISSIVEMAP\nvEmissiveMapUv = aRect.xy + uv * aRect.zw;\n#endif\nvFl = aFx.z * (0.72 + 0.18 * sin(uT * aFx.y + aFx.x) + 0.1 * sin(uT * aFx.y * 2.7 + aFx.x * 3.1));');
    if (glow) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFl;').replace('#include <opaque_fragment>', 'outgoingLight *= vFl;\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'kilnKit' + (glow ? 'g' : 'l');
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length));
  items.forEach((it, i) => {
    const sz = kit.size[it.kind], r = kit.uv[it.kind], k = it.k ?? 1;
    rectA.set([it.flip ? r.x + r.z : r.x, r.y, it.flip ? -r.z : r.z, r.w], i * 4); fx.set([it.ph ?? i * 1.7, it.sp ?? 9, it.gain ?? 1], i * 3);
    const w = it.w ?? sz.x * k, h = it.h ?? sz.y * k;
    // A light pool is placed by its middle (on a wall round its lamp, or flat on the floor).
    const pos = glow && it.kind === GLOW.pool ? it.pos.clone().sub(new THREE.Vector3(0, h / 2, 0).applyQuaternion(it.q)) : it.pos;
    m.setMatrixAt(i, new THREE.Matrix4().compose(pos, it.q, new THREE.Vector3(w, h, 1)));
  });
  m.count = items.length;
  geo.setAttribute('aRect', new THREE.InstancedBufferAttribute(rectA, 4)); geo.setAttribute('aFx', new THREE.InstancedBufferAttribute(fx, 3));
  m.instanceMatrix.needsUpdate = true; m.frustumCulled = false;
  if (!glow) {
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: kit.tex, alphaTest: 0.5 });
    d.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRect;').replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = aRect.xy + uv * aRect.zw;\n#endif'); };
    m.customDepthMaterial = d;
  }
  return m;
}

/** Soft dark smoke puffs rising, swelling and fading over each point (firing mouths). One draw for the map. */
function smokePuffs(at: THREE.Vector3[]): { pts: THREE.Points; tick: (t: number) => void } {
  const per = 7, N = Math.max(1, at.length * per), p = new Float32Array(N * 3), ph = new Float32Array(N);
  const c = mk(32, 32), k = c.getContext('2d')!, g = k.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(60,44,38,0.55)'); g.addColorStop(1, 'rgba(60,44,38,0)'); k.fillStyle = g; k.fillRect(0, 0, 32, 32);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  for (let i = 0; i < N; i++) ph[i] = (i % per) / per;
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 0.9, transparent: true, depthWrite: false, opacity: 0.8 }));
  pts.frustumCulled = false;
  const tick = (t: number) => {
    for (let i = 0; i < at.length * per; i++) { const a = at[(i / per) | 0], f = (t * 0.18 + ph[i]) % 1; p[i * 3] = a.x + Math.sin(f * 5 + i) * 0.25 * f; p[i * 3 + 1] = a.y + f * 2.6; p[i * 3 + 2] = a.z + f * 0.3; }
    geo.attributes.position.needsUpdate = true;
  };
  return { pts, tick };
}

/** Dust drifting in each light shaft (bright specks). One draw for the map. */
function shaftDust(shafts: { top: THREE.Vector3; dir: THREE.Vector3; h: number; w: number }[]): { pts: THREE.Points; tick: (t: number) => void } {
  const per = 40, N = Math.max(1, shafts.length * per), p = new Float32Array(N * 3), base = new Float32Array(N * 3), r = rng(17);
  shafts.forEach((s, j) => { for (let i = 0; i < per; i++) { const v = s.top.clone().addScaledVector(s.dir, r() * s.h * 0.9).add(new THREE.Vector3((r() - 0.5) * s.w * 0.6, 0, (r() - 0.5) * s.w * 0.4)); base.set([v.x, v.y, v.z], (j * per + i) * 3); } });
  p.set(base); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const dc = mk(8, 8), dk = dc.getContext('2d')!; dk.fillStyle = '#fff'; dk.fillRect(3, 3, 2, 2);
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dc), size: 0.07, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(2.2, 1.7, 1.2), toneMapped: false }));
  pts.frustumCulled = false;
  const tick = (t: number) => {
    for (let i = 0; i < shafts.length * per; i++) { p[i * 3] = base[i * 3] + Math.sin(t * 0.4 + i) * 0.12; p[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.25 + i * 1.3) * 0.15; }
    geo.attributes.position.needsUpdate = true;
  };
  return { pts, tick };
}

/** Drifting smoke shadows over the whole map: a dark noise layer scrolling slowly across the floor. One draw. */
function smokeShadow(w: number, d: number, cx: number, cz: number, y: number): { mesh: THREE.Mesh; tick: (t: number) => void } {
  const c = mk(128, 128), k = c.getContext('2d')!, r = rng(31);
  for (let i = 0; i < 70; i++) {
    const x = r() * 128, yy = r() * 128, rr = 8 + r() * 22;
    for (const [ox, oy] of [[0, 0], [128, 0], [0, 128], [128, 128], [-128, 0], [0, -128], [-128, -128], [128, -128], [-128, 128]]) {
      const g = k.createRadialGradient(x + ox, yy + oy, 0, x + ox, yy + oy, rr); g.addColorStop(0, 'rgba(0,0,0,0.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      k.fillStyle = g; k.fillRect(x + ox - rr, yy + oy - rr, rr * 2, rr * 2);
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 9, d / 9);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, color: '#1a0c08', opacity: 0.85 }));
  mesh.position.set(cx, y, cz); mesh.renderOrder = 1;
  return { mesh, tick: (tt: number) => { t.offset.set((tt * 0.012) % 1, (tt * 0.007) % 1); } };
}

/** A light shaft from a high vent: its top, its length and width, and its turn about y. */
export type Shaft = { top: THREE.Vector3; yaw: number; h: number; w: number };

/**
 * Everything the Kiln dressing draws, for the whole map: lit sprites (racks, bins, wood, sconces, mouths; one draw and
 * one shadow draw), glow sprites (flames, fire, cracks, light pools and shafts; one draw), smoke from the mouths, dust
 * in the shafts and the drifting smoke shadow (one draw each). `tick(t)` runs the flicker and drift.
 */
export function kilnDressing(o: { lit: Placed[]; glow: Placed[]; puffs: THREE.Vector3[]; shafts: Shaft[]; bounds: { w: number; d: number; cx: number; cz: number; y: number }; saver: boolean }): { group: THREE.Group; tick: (t: number) => void } {
  const { dressKit, glowKit } = kits();
  const group = new THREE.Group();
  const uT = { value: 0 };
  const glow = o.glow.slice();
  const shaftAt: { top: THREE.Vector3; dir: THREE.Vector3; h: number; w: number }[] = [];
  for (const s of o.shafts) {
    // The quad hangs down from the vent, tipped 0.55 rad toward the camera: its bottom middle is the quad's origin.
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.55, s.yaw, 0, 'YXZ'));
    const dir = new THREE.Vector3(0, -1, 0).applyQuaternion(q);
    glow.push({ pos: s.top.clone().addScaledVector(dir, s.h), q, kind: GLOW.shaft, w: s.w, h: s.h, ph: 0, sp: 0.6, gain: 0.5 });
    shaftAt.push({ top: s.top, dir, h: s.h, w: s.w });
  }
  const ticks: ((t: number) => void)[] = [];
  if (o.lit.length) { const lm = kitMesh(dressKit, o.lit, false, uT); lm.castShadow = !o.saver; lm.receiveShadow = true; group.add(lm); }
  if (glow.length) group.add(kitMesh(glowKit, glow, true, uT));
  if (o.puffs.length) { const s = smokePuffs(o.puffs); group.add(s.pts); ticks.push(s.tick); }
  if (shaftAt.length) { const d = shaftDust(shaftAt); group.add(d.pts); ticks.push(d.tick); }
  const sh = smokeShadow(o.bounds.w, o.bounds.d, o.bounds.cx, o.bounds.cz, o.bounds.y); group.add(sh.mesh); ticks.push(sh.tick);
  return { group, tick: (t) => { uT.value = t; for (const f of ticks) f(t); } };
}
