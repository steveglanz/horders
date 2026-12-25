// Free pixel-art sprites for heroes and the Kiln, Foundry, Glarewell, Coldmarrow, Wrackline and Hammerdeep foes (credits: docs/art/credits.md). Data in kitsprites.ts, made by
// tools/kit/kitsprites.py. A set's frames replace a drawn set's frames by key; keys the kit lacks keep its first frame.
/** `up`: the frames are stored at the pack's own pixel size and drawn `up` times bigger (nearest), on the shared texel. */
export type KitSet = { w: number; h: number; pal: string[]; frames: Record<string, string>; up?: number };
export const KIT_CH = '0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_abcdefghijklmnopqrstuvwxyz';

type Frame = { m: HTMLCanvasElement; e: HTMLCanvasElement; w: number; h: number; ox: number; oy: number; s: number };
/**
 * A frame drawn only when something first reads it (12 Dec, load time). Most drawn sets in art.ts and the *48.ts files
 * are swapped for free sprites by kitAll(), which keeps only their frame names, so drawing them all when the 3D view
 * mounted was thrown away work: ~380 finalize() passes, ~1.7 s of main thread on a desktop and a frozen WebView on the
 * Android emulator. The same pixels once read; a frame nothing reads is never drawn.
 */
export function lazy(build: () => Frame): Frame {
  let f: Frame | null = null;
  const get = () => f || (f = build());
  return {
    get m() { return get().m; }, get e() { return get().e; }, get w() { return get().w; }, get h() { return get().h; },
    get ox() { return get().ox; }, get oy() { return get().oy; }, get s() { return get().s; },
  };
}

const mkc = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/**
 * KIT_CH's index of each char code (-1 none). Batch 13 fix 1a (cold start when tapping at once): the decode looked each
 * char up with KIT_CH.indexOf, twice a pixel, the go tap's top JS cost (~0.26 s at 4x CPU); same pixels.
 */
const KIT_AT = (() => { const t = new Int16Array(128).fill(-1); for (let i = 0; i < KIT_CH.length; i++) t[KIT_CH.charCodeAt(i)] = i; return t; })();

/** A kit's palette as numbers, dimmed by k0: read once, not once a frame (cold start). */
const PALETTES = new WeakMap<string[], Map<number, number[][]>>();
function paletteOf(s: KitSet, k0: number): number[][] {
  let by = PALETTES.get(s.pal); if (!by) PALETTES.set(s.pal, (by = new Map()));
  let rgb = by.get(k0);
  if (!rgb) by.set(k0, (rgb = s.pal.map((c) => [parseInt(c.slice(1, 3), 16) * k0, parseInt(c.slice(3, 5), 16) * k0, parseInt(c.slice(5, 7), 16) * k0])));
  return rgb;
}

/**
 * One frame as the renderer's sprite record: colour canvas `m`, black glow mask `e` (kit art doesn't self-glow).
 * `m` is a CPU canvas (willReadFrequently), like art.ts's Pix: framefill.ts reads a set's standing frame back the first
 * time a foe is hit, and a read from a GPU canvas mid-run froze CI's never-lose steady window for 2 s (18 Dec, #1394).
 */
function frameOf(s: KitSet, px: string, k0: number) {
  const m = mkc(s.w, s.h), e = mkc(s.w, s.h), k = m.getContext('2d', { willReadFrequently: true })!, d = k.createImageData(s.w, s.h), n = KIT_CH.length;
  const rgb = paletteOf(s, k0);
  const at = (j: number) => KIT_AT[px.charCodeAt(j)];
  const data = d.data;
  let i = 0;
  for (let j = 0; j < px.length; j += 2) {
    if (px.charCodeAt(j) === 126 /* ~ */) { i += at(j + 1) * n + at(j + 2); j++; continue; }
    const c = rgb[at(j) * n + at(j + 1)], o = i * 4;
    data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255; i++;
  }
  k.putImageData(d, 0, 0);
  const u = s.up || 1;
  if (u === 1) {
    const ke = e.getContext('2d')!; ke.fillStyle = '#000'; ke.fillRect(0, 0, s.w, s.h);
    return { m, e, w: s.w, h: s.h, ox: 0, oy: 0, s: 1 };
  }
  const W = s.w * u, H = s.h * u, m2 = mkc(W, H), e2 = mkc(W, H), k2 = m2.getContext('2d', { willReadFrequently: true })!;
  k2.imageSmoothingEnabled = false; k2.drawImage(m, 0, 0, W, H);
  const ke = e2.getContext('2d')!; ke.fillStyle = '#000'; ke.fillRect(0, 0, W, H);
  return { m: m2, e: e2, w: W, h: H, ox: 0, oy: 0, s: 1 };
}

/** Swaps every frame of `set` for the kit's frame of the same key (k0 dims the art for the lit scene). */
export function kitAll<T extends Record<string, unknown>>(set: T, s: KitSet, k0 = 1): T {
  const out = set as Record<string, unknown>;
  // Each frame is decoded the first time it is read (12 Dec, load time: every foe's kit used to decode when 3D mounted).
  const first = lazy(() => frameOf(s, Object.values(s.frames)[0], k0));
  for (const k of Object.keys(out)) out[k] = s.frames[k] ? lazy(() => frameOf(s, s.frames[k], k0)) : first;
  for (const k of Object.keys(s.frames)) if (!(k in out)) out[k] = lazy(() => frameOf(s, s.frames[k], k0));
  return set;
}

/** Adds a kit's frames to `set` (over any of the same key) and leaves the rest alone: the heroes' own moves (heromoves.ts). */
export function kitAdd<T extends Record<string, unknown>>(set: T, s: KitSet, k0 = 1): T {
  const out = set as Record<string, unknown>;
  for (const k of Object.keys(s.frames)) out[k] = lazy(() => frameOf(s, s.frames[k], k0));
  return set;
}

/** Hero art is lit by the hero lamp and rim, so it is dimmed more than foe art (tuned in the 01 Dec mockup). */
export const KIT_HERO_K = 0.6;
export const KIT_FOE_K = 0.85;

/**
 * Sprites drawn without the glow outline (Steve 01 Dec 06:07Z approved the motion mockup, which had none; a glow edge
 * makes this art read as stickers). Green/red stays on the feet ring. 'hero' = every hero; the rest are foe keys.
 */
export const KIT_NO_RIM = new Set(['hero', 'cinderhound', 'husk', 'cinderBrute', 'emberSpitter', 'acolyte', 'ashling',
  'ashbuck', 'ballast', 'ashwall', 'glassWarden', 'sluiceCrawler', 'emberTwin', 'emberTwinB', 'shade', 'lensbearer', 'brandkeeper',
  'rimehound', 'snuffer', 'frostWarden', 'hoarfrostWeaver', 'dimhorn', 'shoalLurker', 'bargeHauler', 'bilgePot', 'bollard', 'conchblower',
  'andiron', 'anvilGuard', 'solderPot', 'bandedJar', 'filings', 'clinkerClay', 'smokerClay',
  'chimneyClay', 'screenClay', 'fireboxClay', 'splitClay', 'splitClayB',
  'drossClay', 'dripClay', 'scuttleClay', 'titheClay', 'titheClayB']);
