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
import { PUFF_PX, puffFade, puffSize, puffTex } from './puffs';
import { BOSS_FLOOR_PX, paintBossFloor, type BossFloor, type BossFloorRamps } from './bossfloors';
import { FLOOR_PX, paintPattern, type FloorPattern } from './floors';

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

/** The glaze palette's world ramps (tools/kit/glaze.py RAMPS, 11 Dec art direction): stone in sand and ash, brick in clay. */
export const WORLD_RAMP: Record<'ink' | 'ash' | 'sand' | 'clay', string[]> = {
  ink: ['#140f12', '#241b1f'],
  ash: ['#2c2427', '#4a4044', '#6f6467', '#9b8f8c', '#c9bcb2', '#efe5d6'],
  sand: ['#2f2522', '#4d3d35', '#74604f', '#9c826a', '#c6a98a', '#e9d2b0'],
  clay: ['#2e1611', '#4f2417', '#7c3b22', '#a95a36', '#cf8253', '#ebb283'],
};
/** 4x4 ordered dither: a smooth value becomes a clean pixel pattern between two ramp steps. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
/** Tileable value noise on a `cell`-texel lattice over a `size`-texel square (size a multiple of cell), -0.5..0.5. */
function noise(size: number, cell: number, seed: number): (x: number, y: number) => number {
  const n = size / cell, r = rng(seed), g = Array.from({ length: n * n }, () => r() - 0.5);
  // Batch 13 fix 1a: wraps only off the grid (the go tap paints the floors; same values as the old double modulo).
  const at = (i: number, j: number) => g[(j >= 0 && j < n ? j : ((j % n) + n) % n) * n + (i >= 0 && i < n ? i : ((i % n) + n) % n)];
  // ...and each whole texel's cell, the next cell (both wrapped) and its smoothstep are worked out once (painters ask
  // texels up to two tiles out; columns and rows share them, the lattice is square), by the same sums, so the same values.
  const cap = size * 2, lo = new Int32Array(cap), hi = new Int32Array(cap), ease = new Float64Array(cap);
  for (let v = 0; v < cap; v++) { const f = v / cell, i = Math.floor(f), u = f - i; lo[v] = i % n; hi[v] = (i + 1) % n; ease[v] = u * u * (3 - 2 * u); }
  return (x, y) => {
    if (Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < cap && y < cap) {
      const i = lo[x], i1 = hi[x], su = ease[x], j = lo[y] * n, j1 = hi[y] * n, sv = ease[y];
      return (g[j + i] * (1 - su) + g[j + i1] * su) * (1 - sv) + (g[j1 + i] * (1 - su) + g[j1 + i1] * su) * sv;
    }
    const fx = x / cell, fy = y / cell, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
    const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
    return (at(i, j) * (1 - su) + at(i + 1, j) * su) * (1 - sv) + (at(i, j + 1) * (1 - su) + at(i + 1, j + 1) * su) * sv;
  };
}
/** The world ramp (ash, sand or clay) whose steps sit nearest a colour. */
function nearestRamp(color: string, ramps: string[][] = [WORLD_RAMP.ash, WORLD_RAMP.sand, WORLD_RAMP.clay]): string[] {
  const c = new THREE.Color(color); let best = ramps[0], bd = 1e9;
  for (const k of ramps) for (const s of k) {
    const q = new THREE.Color(s), d = (c.r - q.r) ** 2 + (c.g - q.g) ** 2 + (c.b - q.b) ** 2;
    if (d < bd) { bd = d; best = k; }
  }
  return best;
}
/** Index of the ramp step nearest a colour's brightness. */
function stepOf(ramp: string[], color: string): number {
  const L = (h: string) => { const c = new THREE.Color(h); return 0.3 * c.r + 0.59 * c.g + 0.11 * c.b; };
  const l = L(color); let bi = 0;
  ramp.forEach((s, i) => { if (Math.abs(L(s) - l) < Math.abs(L(ramp[bi]) - l)) bi = i; });
  return bi;
}
/** A pixel buffer that only ever holds ramp colours. */
function rampPainter(w: number, h: number, ramp: string[]) {
  const c = mk(w, h), k = c.getContext('2d')!, img = k.createImageData(w, h);
  // Each ramp colour as one little-endian RGBA word, so a texel is one write.
  const words = Uint32Array.from(ramp, (s) => { const v = parseInt(s.slice(1), 16); return (0xff000000 | ((v & 255) << 16) | (v & 0xff00) | (v >> 16)) >>> 0; });
  const step = new Int8Array(w * h);
  // Wraps only what lies off the canvas (most texels don't: two double modulos a texel were a third of a floor's paint).
  const at = (x: number, y: number) => (y >= 0 && y < h ? y : ((y % h) + h) % h) * w + (x >= 0 && x < w ? x : ((x % w) + w) % w);
  const top = ramp.length - 1;
  const set = (x: number, y: number, s: number) => { step[x >= 0 && y >= 0 && x < w && y < h ? y * w + x : at(x, y)] = s < 0 ? 0 : s > top ? top : s; };
  const get = (x: number, y: number) => step[at(x, y)];
  const done = () => { const d = new Uint32Array(img.data.buffer); for (let i = 0; i < d.length; i++) d[i] = words[step[i]]; k.putImageData(img, 0, 0); return c; };
  return { set, get, done };
}
/** Smooth value -> ramp step through the ordered dither. */
const dith = (v: number, x: number, y: number) => Math.floor(v + BAYER[(y & 3) * 4 + (x & 3)]);
/** A 1 px crack that wanders from (x, y) for `len` texels, with a lit lip on its lower side (it reads as cut, not drawn). */
function crackWalk(P: ReturnType<typeof rampPainter>, x: number, y: number, len: number, dark: number, r: () => number, horiz: boolean) {
  for (let s = 0; s < len; s++) {
    P.set(x, y, dark);
    if (r() < 0.6) P.set(horiz ? x : x + 1, horiz ? y + 1 : y, P.get(horiz ? x : x + 1, horiz ? y + 1 : y) + 1);
    if (horiz) { x += 1; y += r() < 0.3 ? -1 : r() < 0.45 ? 1 : 0; } else { y += 1; x += r() < 0.3 ? -1 : r() < 0.45 ? 1 : 0; }
    if (r() < 0.06) crackWalk(P, x, y, (len - s) >> 2, dark, r, !horiz); // a short branch
  }
}

/** Floor uv scale: one repeat of the flagstone canvas is 208 texels (8 rows of about 26). */
export const FLOOR_REPEAT = 8 * 0.62;

/**
 * Kiln flagstones on the heroes' texel (PR4 of the 11 Dec art direction): worn, irregular dressed stone in the glaze
 * palette's world ramp nearest `color` (ash, sand or clay), every pixel a ramp colour. Rows of different heights, stones
 * of different widths, 1 px dark mortar, a lit top-left bevel and a shadowed bottom-right edge, ordered-dither wear,
 * chipped corners, pits, hairline cracks and soot. `cracked` adds long cracks across stones (the Slag channel, the
 * Cooling yard). Tiles seamlessly (208 px, one FLOOR_REPEAT). `ramps` (the other places, PLACE_LOOK) replaces the Kiln's
 * ash, sand and clay with the place's own; `shift` moves the stones' middle step (darker below 0).
 * `pattern` (batch 18 step 4) lays the floor the place's own way (floors.ts) instead of in flagstones.
 */
export function pixelFloorCanvas(color: string, cracked = false, ramps?: string[][], shift = 0, pattern?: FloorPattern): HTMLCanvasElement {
  // Cold start fix 3b: the same floor paints the same pixels (a fixed seed), and the 3D warm-up behind the wake screen
  // has already painted the run's floors once: keep each painted floor and hand out a copy (callers draw on theirs:
  // Heat marks, theme cracks). ~190 ms of the go tap's 1.6 s at 4x CPU. A handful of 208 px canvases, one per floor look.
  const key = `${color}|${cracked ? 1 : 0}|${shift}|${pattern ?? ''}|${ramps ? ramps.map((r) => r.join()).join('/') : ''}`;
  let src = FLOOR_PAINTED.get(key);
  if (!src) FLOOR_PAINTED.set(key, (src = paintFloor(color, cracked, ramps, shift, pattern)));
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  c.getContext('2d')!.drawImage(src, 0, 0);
  c.dataset.cracked = src.dataset.cracked;
  return c;
}
const FLOOR_PAINTED = new Map<string, HTMLCanvasElement>();

/**
 * Batch 15 step 10 (cold start): every floor look paints its stones from the same seeds, so its three noise terms at a
 * texel (wear, grit, soot, already scaled) are the same in every floor. The go tap paints five floor looks for the
 * Kiln run (~60-130 ms each at 4x CPU, most of it this noise); work each texel's terms out once, by the same sums, and
 * read them back (same values, so the same pixels). Stones start up to one tile out, so x runs to 2S; y stays in S.
 */
const FLOOR_S = FLOOR_PX, FLOOR_TERMS = new Float64Array(FLOOR_S * 2 * FLOOR_S * 3).fill(NaN);
let floorNoise: [(x: number, y: number) => number, (x: number, y: number) => number, (x: number, y: number) => number] | undefined;
/** The texel's offset in FLOOR_TERMS (wear x 1.1, grit x 0.5, soot's dark part x 2.2), worked out on first ask. */
function floorTerms(): (x: number, y: number) => number {
  const [wear, grit, soot] = floorNoise ??= [noise(FLOOR_S, 26, 3), noise(FLOOR_S, 8, 5), noise(FLOOR_S, 52, 7)];
  return (x, y) => {
    const o = (y * FLOOR_S * 2 + x) * 3;
    if (Number.isNaN(FLOOR_TERMS[o])) { FLOOR_TERMS[o] = wear(x, y) * 1.1; FLOOR_TERMS[o + 1] = grit(x, y) * 0.5; FLOOR_TERMS[o + 2] = Math.min(0, soot(x, y) + 0.12) * 2.2; }
    return o;
  };
}

function paintFloor(color: string, cracked: boolean, ramps: string[][] | undefined, shift: number, pattern?: FloorPattern): HTMLCanvasElement {
  const S = 208, ramp = nearestRamp(color, ramps), base = Math.max(shift < 0 ? 1 : 2, Math.min(4, stepOf(ramp, color) + shift)), r = rng(11);
  const P = rampPainter(S, S, ramp), terms = floorTerms();
  const rows = [24, 30, 22, 28, 26, 32, 20, 26];
  let y0 = 0;
  if (pattern) paintPattern(pattern, base, { set: P.set, dith, wear: (x, y) => { const t = terms(x, y); return FLOOR_TERMS[t] + FLOOR_TERMS[t + 1] + FLOOR_TERMS[t + 2]; }, broad: (x, y) => FLOOR_TERMS[terms(x, y)] });
  else for (const rh of rows) {
    const off = (r() * S) | 0; let x0 = 0;
    while (x0 < S) {
      let sw = 18 + ((r() * 28) | 0); if (S - x0 - sw < 16) sw = S - x0;
      const lv = base + (r() - 0.5) * 0.9, chip = [r() < 0.35, r() < 0.35, r() < 0.35, r() < 0.35];
      for (let ly = 0; ly < rh; ly++) for (let lx = 0; lx < sw; lx++) {
        const x = x0 + lx + off, y = y0 + ly;
        if (lx === 0 || ly === 0) { P.set(x, y, Math.max(0, base - 3)); continue; } // mortar
        const L = lx === 1 || ly === 1, R = lx === sw - 1 || ly === rh - 1;
        const cx = lx <= 2 ? 0 : lx >= sw - 2 ? 1 : -1, cy = ly <= 2 ? 0 : ly >= rh - 2 ? 1 : -1;
        if (cx >= 0 && cy >= 0 && chip[cy * 2 + cx] && (lx === 1 || lx === sw - 1 || ly === 1 || ly === rh - 1)) { P.set(x, y, Math.max(0, base - 3)); continue; }
        const t = terms(x, y);
        let v = lv + 0.25 + FLOOR_TERMS[t] + FLOOR_TERMS[t + 1] + FLOOR_TERMS[t + 2];
        if (L) v += 0.9; if (R) v -= 1.1;
        P.set(x, y, dith(v, x, y));
      }
      // Pits: a dark texel with a lit one below-right.
      for (let j = 0; j < 3; j++) { const px = x0 + off + 3 + ((r() * (sw - 6)) | 0), py = y0 + 3 + ((r() * (rh - 6)) | 0); P.set(px, py, base - 2); P.set(px + 1, py + 1, base + 1); }
      if (r() < 0.28) crackWalk(P, x0 + off + 3 + ((r() * (sw - 6)) | 0), y0 + 2, rh - 4, base - 2, r, false);
      x0 += sw;
    }
    y0 += rh;
  }
  if (cracked) for (let i = 0; i < 6; i++) crackWalk(P, (r() * S) | 0, (r() * S) | 0, 40 + ((r() * 50) | 0), Math.max(0, base - 3), r, r() < 0.5);
  const c = P.done(); c.dataset.cracked = cracked ? '1' : ''; return c;
}

/** Brick uv scale: one repeat of the brick canvas is 64 texels. */
export const BRICK_REPEAT = 64 * TEXEL;

/** Fired brick: 8 courses of 15x7 px bricks in running bond (64 px square, tiles), shaded through `steps` (6, dark to light). */
function brickPattern(steps: string[], seed: number): HTMLCanvasElement {
  const S = 64, P = rampPainter(S, S, steps), r = rng(seed), wear = noise(S, 8, seed + 1);
  for (let row = 0; row < 8; row++) for (let i = 0; i < 4; i++) {
    const x0 = i * 16 + (row % 2) * 8, y0 = row * 8, burnt = r() < 0.14, lv = burnt ? 1.4 + r() * 0.5 : 2.4 + r() * 1.4;
    const chip = r() < 0.3 ? ((r() * 4) | 0) : -1;
    for (let ly = 0; ly < 8; ly++) for (let lx = 0; lx < 16; lx++) {
      const x = x0 + lx, y = y0 + ly;
      if (ly === 7 || lx === 15) { P.set(x, y, ly === 7 && lx > 0 && lx < 15 ? 0 : 1); continue; } // mortar, darkest under the brick's shadow
      const corner = (lx === 0 ? 0 : lx === 14 ? 1 : -1) + (ly === 0 ? 0 : ly === 6 ? 2 : -9);
      if (corner === chip) { P.set(x, y, 1); continue; }
      let v = lv + wear(x, y) * 1.2;
      if (ly === 0) v += 0.9; else if (ly === 6) v -= 0.9; if (lx === 0) v += 0.4; else if (lx === 14) v -= 0.5;
      P.set(x, y, dith(v, x, y));
    }
    if (!burnt && r() < 0.35) P.set(x0 + 2 + ((r() * 10) | 0), y0, 5); // a glaze glint on the top edge
    if (r() < 0.3) { const px = x0 + 3 + ((r() * 9) | 0), py = y0 + 2 + ((r() * 3) | 0); P.set(px, py, Math.max(1, P.get(px, py) - 2)); P.set(px + 1, py + 1, P.get(px + 1, py + 1) + 1); }
  }
  return P.done();
}

/** Pixel bricks for the beehive kilns (tones of `color`), same bond as the Kiln walls. */
export function pixelBrickCanvas(color = '#b05a3c'): HTMLCanvasElement {
  return brickPattern([0.3, 0.5, 0.72, 0.92, 1.12, 1.3].map((k) => tone(color, k)), 5);
}

/** The Kiln's walls (PR4): fired brick in the clay ramp, every pixel a glaze-palette colour. One canvas, painted once: don't draw on it. */
export function kilnBrickCanvas(): HTMLCanvasElement { return (kilnBrick ??= brickPattern(WORLD_RAMP.clay, 5)); }
let kilnBrick: HTMLCanvasElement | undefined;

/**
 * Dressed stone blocks (`bw` x `bh` px, half-offset rows) in `steps` (dark to light), 64 px square, tiles: 1 px dark
 * mortar, lit top-left, shadowed bottom-right, dithered wear, a hairline crack in about half the blocks.
 */
function blockPattern(steps: string[], bw: number, bh: number, seed: number): HTMLCanvasElement {
  const S = 64, P = rampPainter(S, S, steps), r = rng(seed), wear = noise(S, 8, seed + 2);
  for (let row = 0; row < S / bh; row++) for (let i = 0; i < S / bw; i++) {
    const x0 = i * bw + (row % 2) * (bw / 2), y0 = row * bh, lv = 2.6 + r() * 1.1;
    for (let ly = 0; ly < bh; ly++) for (let lx = 0; lx < bw; lx++) {
      const x = x0 + lx, y = y0 + ly;
      if (ly === bh - 1 || lx === bw - 1) { P.set(x, y, 1); continue; }
      let v = lv + wear(x, y) * 1.1;
      if (ly === 0 || lx === 0) v += 0.9; else if (ly === bh - 2 || lx === bw - 2) v -= 1;
      P.set(x, y, dith(v, x, y));
    }
    if (r() < 0.5) crackWalk(P, x0 + 4 + ((r() * (bw - 10)) | 0), y0 + 1, bh - 4, 1, r, false);
  }
  return P.done();
}

/** The walls' thick caps: dressed sand-stone coping blocks (31x15 px, half-offset rows), 64 px square, tiles. */
export function kilnCopingCanvas(): HTMLCanvasElement { return blockPattern(WORLD_RAMP.sand, 32, 16, 17); }

/** Paints texel (x, y) of a canvas, wrapping, in one exact colour (stains and drips drawn over a ramp pattern). */
function dot(k: CanvasRenderingContext2D, S: number, x: number, y: number, c: string) { k.fillStyle = c; k.fillRect(((x % S) + S) % S, ((y % S) + S) % S, 1, 1); }

/** Drips running down from a row of seams or rivets: 1 px streaks in `stain`'s darker-middle steps, dithered at the tail. */
function drips(c: HTMLCanvasElement, stain: string[], starts: [number, number][], r: () => number) {
  const k = c.getContext('2d')!, S = c.width;
  for (const [x, y] of starts) {
    if (r() < 0.45) continue;
    const len = 4 + ((r() * 12) | 0), s = 2 + ((r() * 2) | 0);
    for (let d = 0; d < len; d++) if (d < len * 0.6 || (d + x) % 2 === 0) dot(k, S, x, y + d, stain[Math.min(stain.length - 1, s + (d === 0 ? 1 : 0))]);
  }
}

/**
 * Riveted metal plates (32x32 px, half-offset rows), 64 px square, tiles: dark seams, lit top-left edges, rivets
 * (a lit texel over a dark one) along each plate's top and bottom, patchy wear, and `stain` drips from the rivets.
 */
function platePattern(steps: string[], stain: string[] | null, seed: number): HTMLCanvasElement {
  const S = 64, P = rampPainter(S, S, steps), r = rng(seed), wear = noise(S, 8, seed + 1), big = noise(S, 32, seed + 2);
  const rivets: [number, number][] = [];
  for (let row = 0; row < 2; row++) for (let i = 0; i < 2; i++) {
    const x0 = i * 32 + (row % 2) * 16, y0 = row * 32, lv = 2.2 + r() * 1.2;
    for (let ly = 0; ly < 32; ly++) for (let lx = 0; lx < 32; lx++) {
      const x = x0 + lx, y = y0 + ly;
      if (ly === 31 || lx === 31) { P.set(x, y, 0); continue; }
      let v = lv + wear(x, y) * 0.7 + big(x, y) * 1.2;
      if (ly === 0 || lx === 0) v += 1; else if (ly === 30 || lx === 30) v -= 1;
      P.set(x, y, dith(v, x, y));
    }
    for (const ry of [3, 27]) for (let rx = 4; rx < 30; rx += 8) { P.set(x0 + rx, y0 + ry, steps.length - 1); P.set(x0 + rx, y0 + ry + 1, 0); rivets.push([x0 + rx, y0 + ry + 2]); }
  }
  const c = P.done();
  if (stain) drips(c, stain, rivets, r);
  return c;
}

/** Ashlar walls: 31x15 px dressed blocks in `steps`, with optional `stain` drips weeping from the bed joints. */
function ashlarPattern(steps: string[], stain: string[] | null, seed: number): HTMLCanvasElement {
  const c = blockPattern(steps, 32, 16, seed);
  if (stain) { const r = rng(seed + 5), j: [number, number][] = []; for (let y = 15; y < 64; y += 16) for (let x = 0; x < 64; x += 8) j.push([x + 3, y + 1]); drips(c, stain, j, r); }
  return c;
}

/** A boss room's floor as one whole canvas (bossfloors.ts), kept once painted: a rematch takes the same one. */
export function bossFloorCanvas(name: BossFloor, ramps: BossFloorRamps): HTMLCanvasElement {
  let c = BOSS_PAINTED.get(name);
  if (!c) {
    BOSS_PAINTED.set(name, (c = mk(BOSS_FLOOR_PX, BOSS_FLOOR_PX)));
    c.getContext('2d')!.putImageData(new ImageData(paintBossFloor(name, ramps, dith), BOSS_FLOOR_PX, BOSS_FLOOR_PX), 0, 0);
  }
  return c;
}
const BOSS_PAINTED = new Map<BossFloor, HTMLCanvasElement>();

/** The other places' glaze ramps (tools/kit/glaze.py RAMPS: each place's two style.ts ACCENTS as ramps). */
export const PLACE_RAMP: Record<'verdigris' | 'rust' | 'lens' | 'gold' | 'frost' | 'slate' | 'amber' | 'steel' | 'iron' | 'sulphur' | 'vent' | 'slag' | 'soot' | 'castiron', string[]> = {
  verdigris: ['#142420', '#1f3d35', '#2e5e51', '#3f8f7a', '#72b8a2', '#b4e0cf'],
  rust: ['#2a120a', '#4a2112', '#6e3620', '#8a4a2a', '#b06e45', '#d29a6e'],
  lens: ['#1a1430', '#2e2558', '#4c3f98', '#8c7bff', '#b9aeff', '#e2dcff'],
  gold: ['#3d2a10', '#6e4c1a', '#a8792c', '#ddb255', '#f6e19a'],
  frost: ['#1c2830', '#33495a', '#577587', '#7f9fb2', '#a9c8d8', '#dcebf2'],
  slate: ['#121c21', '#1d2f37', '#2f4a55', '#46697a', '#6a8f9f', '#9dbcc8'],
  amber: ['#3a220c', '#6a3f16', '#a86a24', '#d99a3e', '#efc27a', '#fbe6b4'],
  steel: ['#14181f', '#232c3a', '#3e5168', '#5a7090', '#8398b4', '#b8c6d8'],
  iron: ['#1a1c20', '#2e3238', '#464c55', '#646c76', '#8a929c', '#bcc2c8'],
  // Batch 6 fix step 7d (15 Dec 2026): the warm places' own floors, so no two of them share the brown brick floor.
  // Sulphur ash (the Ashvents): pale yellow-green ash, paler and greener than the Stand-here gold.
  sulphur: ['#2a2614', '#48421f', '#6e672c', '#9a9140', '#c4bb62', '#e6e09a'],
  // Batch 6 fix 7l (16 Dec 2026): vent ash (the Ashvents' floor): grey-green volcanic ash. The sulphur floor read as the
  // Strongroom's gold; sulphur stays for the crystals round the grates.
  vent: ['#1d221b', '#323b2e', '#4a5644', '#66745c', '#87967b', '#afbca2'],
  // Black-red slag (the Crucible): cooled slag, near black with a red heart.
  slag: ['#0c0909', '#161010', '#211414', '#2e1a17', '#3e201a', '#5a2a1e'],
  // Soot (the Flue): near-black with a warm grey top.
  soot: ['#0c0b0b', '#171515', '#221f1e', '#2f2b29', '#3f3a37', '#555049'],
  // Batch 6 fix 7i (16 Dec 2026): warm dark cast iron (the Smeltery), brown-black with a rust bloom, lit by molten iron;
  // the blued steel floor read as the Hammerdeep's cold iron (6 of 8 answers).
  castiron: ['#110c0a', '#1d1511', '#2b1f18', '#3b2a1f', '#523727', '#6e4a32'],
};

/** Batch 6 fix step 7d: the Kiln's floors stay clay orange (the ash ramp made its rooms read grey, like any warm place). */
export const KILN_FLOOR = [WORLD_RAMP.clay];

/** A place's map rooms on the sprite grid (step 6 of the 11 Dec art direction): floor ramps, wall and cap textures. */
export interface PlaceLook {
  /** The ramps a room's floor colour picks from (pixelFloorCanvas). */
  floor: string[][];
  /** Steps the floor sits darker (negative) or lighter than the room colour's own step. */
  shift?: number;
  /** How the floor is laid (floors.ts); every place but the Kiln has its own. */
  pattern: FloorPattern;
  /** Wall and cap textures (64 px, BRICK_REPEAT), drawn in the place's ramps; room wall colours only tint them. */
  wall: () => HTMLCanvasElement;
  cap: () => HTMLCanvasElement;
  /**
   * Batch 6 fix 7m: the boss room's own floor, where the map rooms' flags would make it one of the warm places' shared
   * brown floors (the Smeltery's cast-iron plates), and its texels per repeat. `whole` (batch 18 row 9): one canvas for
   * the whole room, its middle on the room's middle (bossfloors.ts).
   */
  bossFloor?: { canvas: () => HTMLCanvasElement; texels: number; whole?: boolean };
}
const R = PLACE_RAMP, W = WORLD_RAMP;
/** The gold ramp held to its darker steps (full gold caps shouted over the fight and sat near the Stand-here gold). */
const AGED_BRASS = [R.gold[0], R.gold[1], R.gold[1], R.gold[2], R.gold[2], R.gold[3]];
/** The gold ramp's two dark steps only, for brass and coins lying in the fight (brighter reads as a Stand-here mark). */
const DULL_GOLD = [R.gold[0], R.gold[0], R.gold[1], R.gold[1], R.gold[2]];
/** The rust ramp a step darker: full rust read as the Kiln's clay. */
const DARK_RUST = [R.rust[0], R.rust[0], R.rust[1], R.rust[2], R.rust[3], R.rust[4]];
const whole = (name: BossFloor, ...ramps: [string[], number][]) => ({ canvas: () => bossFloorCanvas(name, ramps.map(([steps, base]) => ({ steps, base }))), texels: BOSS_FLOOR_PX, whole: true });
export const PLACE_LOOK: Partial<Record<string, PlaceLook>> = {
  // The Drowned Foundry: dark wet slate flags, slate block walls weeping verdigris at the joints, rusted iron plate on top.
  foundry: { pattern: 'gutter', floor: [R.slate, R.iron], shift: -1, wall: () => ashlarPattern(R.slate, R.verdigris, 23), cap: () => platePattern(R.rust, null, 29) },
  // The Glarewell, a sunken observatory: grey-violet steel flags, pale dressed stone walls, polished brass coping.
  glarewell: { pattern: 'octagon', floor: [R.steel, W.ash], shift: -1, wall: () => ashlarPattern(W.ash, null, 31), cap: () => blockPattern(AGED_BRASS, 32, 16, 37) },
  // The Coldmarrow: frozen slate flags, rime-pale frost stone walls and caps (no warm colour: the Hearthcoals bring it).
  coldmarrow: { pattern: 'frost', floor: [R.frost, R.steel], shift: -1, wall: () => ashlarPattern(R.frost, null, 41), cap: () => blockPattern(R.frost, 32, 16, 43) },
  // The Wrackline: weathered jetty planks (a step darker than the rafts, which you must find to stand on), sea-slate harbour walls with weed weeping from the joints, sand coping.
  wrackline: { pattern: 'planks', floor: [W.sand, R.slate], shift: -1, wall: () => ashlarPattern(R.slate, R.verdigris, 47), cap: () => blockPattern(W.sand, 32, 16, 53) },
  // The Hammerdeep, a dwarf-scale armoury: iron flags, blued steel plate walls bleeding rust, whetstone coping.
  hammerdeep: { pattern: 'diamond', floor: [R.iron, W.ash], shift: -1, wall: () => platePattern(R.steel, R.rust, 59), cap: () => blockPattern(W.ash, 32, 16, 61), bossFloor: whole('forgebed', [R.iron, 2], [W.ash, 1]) },
  // Batch 5 step 4 (15 Dec 2026): the six later places, all Court-made, so clay, ash and sand first and one accent each.
  // The Ashvents, Cousin Fork's vents: ash flags, ash ashlar with sulphur weeping from the joints, sand coping.
  // Batch 6 fix 7d: sulphur-yellow ash floors (they were the shared brown flags); fix 7l: grey-green vent ash (yellow read gold).
  ashvents: { pattern: 'columns', floor: [R.vent], shift: -1, wall: () => ashlarPattern(W.ash, R.amber, 67), cap: () => blockPattern(W.sand, 32, 16, 71) },
  // The Pressworks, Cousin Stamp's presses: iron flags, sand ashlar with rust weeping from the presses, riveted iron plate.
  pressworks: { pattern: 'stamped', floor: [R.iron, W.ash], shift: -1, wall: () => ashlarPattern(W.sand, R.rust, 73), cap: () => platePattern(R.iron, R.rust, 79), bossFloor: whole('turntable', [R.iron, 2], [W.ash, 2], [R.castiron, 3]) },
  // The Crucible, Grandmother Slag's own pot: clay flags, burnt rust brick, ash coping.
  // Batch 6 fix 7d: black-red slag floors.
  crucible: { pattern: 'herringbone', floor: [R.slag], shift: -2, wall: () => brickPattern(R.rust, 83), cap: () => blockPattern(W.ash, 32, 16, 89), bossFloor: whole('moulds', [DARK_RUST, 3], [R.slag, 2], [W.ash, 2]) },
  // The Strongroom, Uncle Glut's vault: sand flags, fired clay ashlar, aged brass coping (the vault's only gold but the hoard).
  hoard: { pattern: 'vault', floor: [W.sand, W.clay], shift: -1, wall: () => ashlarPattern(W.clay, null, 97), cap: () => blockPattern(AGED_BRASS, 32, 16, 101), bossFloor: whole('vaultdoor', [W.sand, 2], [W.ash, 2], [R.iron, 1], [DULL_GOLD, 2]) },
  // The Smeltery, where the Colossus was fired: cooled iron flags, iron ashlar bleeding rust, blued steel plate.
  // Batch 6 fix 7d: cold blued iron floors (steel first, so they sit apart from the Pressworks' grey iron).
  // Batch 6 fix 7i: warm dark cast iron instead (the blue-grey read as the Hammerdeep).
  // Batch 6 fix 7m: its boss room floor is cast-iron plates, not flags (the flags read as the Crucible's and the Kiln's).
  smeltery: { pattern: 'tread', floor: [R.castiron], shift: -1, wall: () => ashlarPattern(R.iron, R.rust, 107), cap: () => platePattern(R.steel, null, 109), bossFloor: { canvas: () => platePattern(R.castiron, R.rust, 131), texels: 64 } },
  // The Flue, the great chimney: sooted ash flags, ash firebrick, sand coping.
  // Batch 6 fix 7d: soot-black floors and sooted firebrick.
  flue: { pattern: 'setts', floor: [R.soot], shift: 0, wall: () => brickPattern(R.soot, 113), cap: () => blockPattern(W.sand, 32, 16, 127), bossFloor: whole('grate', [R.soot, 3], [W.ash, 2], [R.iron, 2]) },
};

/**
 * Batch 14 fix 6b (Coldmarrow, 18 Dec 2026): a worldMapped material whose texture shows only where a geometry's `stone`
 * attribute is 1 (0 = plain vertex colour: snow, ice, charred logs, ash). Lets one prop geometry mix dressed stone with
 * plain parts in one material, so a room's props stay one draw. Every geometry drawn with it needs a `stone` attribute.
 * Batch 14 fix 6b (Hammerdeep): with `wood`, parts marked 2 take that texture instead (world mapped at its own
 * `unitsPerRepeat`), so iron and oak can share the one material too.
 */
export function stoneMasked(mat: THREE.MeshStandardMaterial, wood?: { tex: THREE.Texture; unitsPerRepeat: number }): THREE.MeshStandardMaterial {
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (s, r) => {
    base.call(mat, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float stone; varying float vStone;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStone = stone;');
    if (!wood) {
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vStone;')
        .replace('diffuseColor *= sampledDiffuseColor;', 'diffuseColor *= mix(vec4(1.0), sampledDiffuseColor, vStone);');
      return;
    }
    s.uniforms.woodMap = { value: wood.tex };
    s.uniforms.woodScale = { value: 1 / wood.unitsPerRepeat };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vStone; uniform sampler2D woodMap; uniform float woodScale;')
      .replace('diffuseColor *= sampledDiffuseColor;', `
        vec4 stoneTex = vStone > 1.5 ? texture2D(woodMap, wuv * woodScale) : sampledDiffuseColor;
        diffuseColor *= mix(vec4(1.0), stoneTex, clamp(vStone, 0.0, 1.0));`);
  };
  mat.customProgramCacheKey = () => key + (wood ? 'stoneWood' : 'stone');
  mat.needsUpdate = true;
  return mat;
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
 * `centred` puts the texture's middle, not its corner, on the world's middle.
 */
export function worldMapped(mat: THREE.MeshStandardMaterial, tex: THREE.Texture, unitsPerRepeat: number, centred = false): THREE.MeshStandardMaterial {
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
        vec4 sampledDiffuseColor = texture2D(map, wuv * wScale${centred ? ' + 0.5' : ''});
        diffuseColor *= sampledDiffuseColor;`);
  };
  mat.customProgramCacheKey = () => 'worldMapped' + unitsPerRepeat + (centred ? 'c' : '');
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
function glowShaft(cool = false): HTMLCanvasElement {
  const c = mk(32, 128), k = c.getContext('2d')!, gr = k.createLinearGradient(0, 128, 0, 0);
  // Bright near the vent (the top of the quad), fading to nothing on the floor. `cool` (batch 6 fix 7o): the Flue's cold
  // white daylight down the stack, not the Kiln's warm vent light.
  if (cool) { gr.addColorStop(0, 'rgba(225,232,245,0.0)'); gr.addColorStop(0.15, 'rgba(215,224,240,0.5)'); gr.addColorStop(1, 'rgba(200,212,232,0.0)'); }
  else { gr.addColorStop(0, 'rgba(255,200,140,0.0)'); gr.addColorStop(0.15, 'rgba(255,190,130,0.55)'); gr.addColorStop(1, 'rgba(255,170,110,0.0)'); }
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
export const GLOW = { flame: 0, fire: 1, crack: 2, pool: 3, shaft: 4, dayShaft: 5 };
let dressKit: Kit | null = null, glowKit: Kit | null = null;
const kits = () => {
  dressKit ??= pack([rack(1), rack(2), rack(3), clayBin(), woodStack(), sconce(), mouth()]);
  glowKit ??= pack([glowFlame(), glowFire(), glowCrack(), glowPool(), glowShaft(), glowShaft(true)]);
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

/** Dark pixel smoke puffs (puffs.ts) rising, swelling and fading over each point (firing mouths). One draw for the map. */
function smokePuffs(at: THREE.Vector3[]): { pts: THREE.Points; tick: (t: number) => void } {
  const per = 7, N = Math.max(1, at.length * per), p = new Float32Array(N * 3), ph = new Float32Array(N);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  for (let i = 0; i < N; i++) ph[i] = (i % per) / per;
  const col = new Float32Array(N * 4).fill(1); geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: puffTex(['rgba(34,24,22,0.34)', 'rgba(60,44,38,0.34)', 'rgba(92,72,62,0.36)'], PUFF_PX), vertexColors: true, size: puffSize(TEXEL), transparent: true, depthWrite: false, opacity: 0.8 }));
  pts.frustumCulled = false;
  const tick = (t: number) => {
    for (let i = 0; i < at.length * per; i++) { const a = at[(i / per) | 0], f = (t * 0.18 + ph[i]) % 1; p[i * 3] = a.x + Math.sin(f * 5 + i) * 0.25 * f; p[i * 3 + 1] = a.y + f * 2.6; p[i * 3 + 2] = a.z + f * 0.3; col[i * 4 + 3] = puffFade(f); }
    geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
  };
  return { pts, tick };
}

/** Dust drifting in each light shaft (bright specks). One draw for the map. */
function shaftDust(shafts: { top: THREE.Vector3; dir: THREE.Vector3; h: number; w: number }[], cool = false): { pts: THREE.Points; tick: (t: number) => void } {
  const per = 40, N = Math.max(1, shafts.length * per), p = new Float32Array(N * 3), base = new Float32Array(N * 3), r = rng(17);
  shafts.forEach((s, j) => { for (let i = 0; i < per; i++) { const v = s.top.clone().addScaledVector(s.dir, r() * s.h * 0.9).add(new THREE.Vector3((r() - 0.5) * s.w * 0.6, 0, (r() - 0.5) * s.w * 0.4)); base.set([v.x, v.y, v.z], (j * per + i) * 3); } });
  p.set(base); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const dc = mk(8, 8), dk = dc.getContext('2d')!; dk.fillStyle = '#fff'; dk.fillRect(3, 3, 2, 2);
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dc), size: 0.07, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: cool ? new THREE.Color(1.5, 1.6, 1.8) : new THREE.Color(2.2, 1.7, 1.2), toneMapped: false }));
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
export type Shaft = { top: THREE.Vector3; yaw: number; h: number; w: number; gain?: number; cool?: boolean };

/**
 * Everything the Kiln dressing draws, for the whole map: lit sprites (racks, bins, wood, sconces, mouths; one draw and
 * one shadow draw), glow sprites (flames, fire, cracks, light pools and shafts; one draw), smoke from the mouths, dust
 * in the shafts and the drifting smoke shadow (one draw each). `tick(t)` runs the flicker and drift.
 */
export function kilnDressing(o: { lit: Placed[]; glow: Placed[]; puffs: THREE.Vector3[]; shafts: Shaft[]; bounds: { w: number; d: number; cx: number; cz: number; y: number }; saver: boolean; noShadow?: boolean }): { group: THREE.Group; tick: (t: number) => void; setGain: (i: number, k: number) => void } {
  const { dressKit, glowKit } = kits();
  const group = new THREE.Group();
  const uT = { value: 0 };
  const glow = o.glow.slice();
  const shaftAt: { top: THREE.Vector3; dir: THREE.Vector3; h: number; w: number }[] = [];
  for (const s of o.shafts) {
    // The quad hangs down from the vent, tipped 0.55 rad toward the camera: its bottom middle is the quad's origin.
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.55, s.yaw, 0, 'YXZ'));
    const dir = new THREE.Vector3(0, -1, 0).applyQuaternion(q);
    glow.push({ pos: s.top.clone().addScaledVector(dir, s.h), q, kind: s.cool ? GLOW.dayShaft : GLOW.shaft, w: s.w, h: s.h, ph: 0, sp: 0.6, gain: s.gain ?? 0.5 });
    shaftAt.push({ top: s.top, dir, h: s.h, w: s.w });
  }
  const ticks: ((t: number) => void)[] = [];
  if (o.lit.length) { const lm = kitMesh(dressKit, o.lit, false, uT); lm.castShadow = !o.saver; lm.receiveShadow = true; group.add(lm); }
  const gm = glow.length ? kitMesh(glowKit, glow, true, uT) : null;
  if (gm) group.add(gm);
  if (o.puffs.length) { const s = smokePuffs(o.puffs); group.add(s.pts); ticks.push(s.tick); }
  if (shaftAt.length) { const d = shaftDust(shaftAt, o.shafts.every((x) => x.cool)); group.add(d.pts); ticks.push(d.tick); }
  // Batch 6 fixes 7f/7g reuse the glow sprites and shafts in other places, without the Kiln's drifting smoke shadow.
  if (!o.noShadow) { const sh = smokeShadow(o.bounds.w, o.bounds.d, o.bounds.cx, o.bounds.cz, o.bounds.y); group.add(sh.mesh); ticks.push(sh.tick); }
  // Glow `i` (in the order given) at `k` of its own strength (batch 16 step 5zzk: the Ashvents' jets near the hero).
  const setGain = (i: number, k: number) => {
    const a = gm!.geometry.getAttribute('aFx') as THREE.InstancedBufferAttribute;
    a.setZ(i, (glow[i].gain ?? 1) * k); a.needsUpdate = true;
  };
  return { group, setGain, tick: (t) => { uT.value = t; for (const f of ticks) f(t); } };
}
