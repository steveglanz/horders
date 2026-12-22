/**
 * Batch 14 fix step 6c (18 Dec 2026): every foe set has a hit frame (polish bar P4).
 *
 * 59 of the 74 pixel sets carry drawn hit frames (hit0..), which the renderer plays for FOE_HIT s after a blow lands,
 * under the 70-80 ms white flash. Fifteen did not, so those foes only blinked white while their neighbours flinched.
 * The design call (polish.md P4): a set without drawn hit frames gets a recoil made from its own standing frame, the
 * way the heroes' `hitOf` (art.ts) makes theirs: the body leans back from its feet, a whole texel per row step, so
 * the pixels stay the set's own (one hand, no new art style) and the size in the world does not change. hit0 is the
 * full lean, hit1 half of it, so the flinch eases back. A set with drawn hit frames is never touched.
 *
 * Idle: a set with no idle frames that stands on the floor gets a four-beat breath: its upper body settles one texel and comes back. Bosses without idle
 * frames used to walk on the spot while standing; now they breathe. Hovering sets (the Twin Lamp) keep hovering.
 *
 * Death stays the clay shatter (client/feel.ts) for every foe: the Court's creatures are fired clay, so they break.
 */
import { lazy } from './kit';

type Frame = { m: HTMLCanvasElement; e: HTMLCanvasElement; w: number; h: number; ox: number; oy: number; s: number };
type FrameSet = Record<string, Frame>;

const mk = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** How far a hit leans the body back: texels per texel of height above the feet (the heroes' hitOf turns 0.14 rad). */
export const RECOIL = { lean: 0.14, min: 4, back: 2, half: 0.5, jolt: 2 };
/** Sets of foes that never move: they shudder on a hit instead of leaning (sim/content/enemies.ts `stationary`). */
export const JOLTS = new Set(['rift', 'courtSeal', 'scrapBin', 'craw']);
/** Sets that float rather than stand: their walk frames already bob, so they get no breath. */
export const HOVERS = new Set(['twinLamp', 'craw']);

/** The opaque rows of a frame: per row the leftmost opaque x (or -1), and the lowest opaque row (the feet). */
function shape(c: HTMLCanvasElement) {
  const { width: w, height: h } = c, d = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data;
  const left = new Array<number>(h).fill(-1);
  let feet = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 110) { left[y] = x; feet = y; break; }
  return { left, feet };
}

/**
 * Each row y moved left by a whole number of texels: `shift(y)`. Pixel-exact (rows are copied, never resampled), and
 * the glow mask moves with the colours so lit eyes and fire stay on the body. Many sets fill their frame to the left
 * edge, so the frame grows by `pad` texels on both sides: the body stays centred where it stood and keeps its texel
 * size (the renderer sizes each frame from its own canvas), so only the lean shows.
 */
function rows(f: Frame, shift: (y: number) => number, pad: number): Frame {
  const W = f.w + 2 * pad, out = { ...f, w: W, m: mk(W, f.h), e: mk(W, f.h) };
  for (const [src, dst] of [[f.m, out.m], [f.e, out.e]] as const) {
    const k = dst.getContext('2d')!; k.imageSmoothingEnabled = false;
    for (let y = 0; y < f.h; y++) k.drawImage(src, 0, y, f.w, 1, pad - shift(y), y, f.w, 1);
  }
  return out;
}

/**
 * The recoil: the body leans back from its feet by `amt` (1 = full). The top moves at least RECOIL.min texels, so a
 * small foe (Sherds, Slaglings) flinches as visibly as a big one. A foe that never moves (a wall, a seal, a bin) has
 * no feet to lean on: it jolts back whole instead, and hit1 knocks it a texel the other way, a shudder.
 */
export function recoilOf(f: Frame, amt = 1, jolt = false): Frame {
  const { left, feet } = shape(f.m);
  const top = left.findIndex(x => x >= 0);
  if (feet < 0 || top < 0) return f;
  if (jolt) {
    const d = amt >= 1 ? RECOIL.jolt : -1;
    return rows(f, y => y > feet ? 0 : d, RECOIL.jolt);
  }
  const tall = Math.max(1, feet - top);
  const lean = Math.max(RECOIL.lean, RECOIL.min / tall) * amt, back = Math.round(RECOIL.back * amt);
  const shift = (y: number) => y > feet ? 0 : Math.round(back * Math.min(1, (feet - y) / 4) + lean * (feet - y));
  return rows(f, shift, Math.ceil(back + lean * tall));
}

/** A breath: everything above the waist (the upper 55% of the body) one texel down, the waist row covered. */
export function breathOf(f: Frame): Frame {
  const { left, feet } = shape(f.m);
  const top = left.findIndex(x => x >= 0);
  if (feet < 0 || top < 0) return f;
  const waist = Math.round(top + (feet - top) * 0.55);
  const out = { ...f, m: mk(f.w, f.h), e: mk(f.w, f.h) };
  for (const [src, dst] of [[f.m, out.m], [f.e, out.e]] as const) {
    const k = dst.getContext('2d')!; k.imageSmoothingEnabled = false;
    k.drawImage(src, 0, waist, f.w, f.h - waist, 0, waist, f.w, f.h - waist);
    k.drawImage(src, 0, 0, f.w, waist, 0, 1, f.w, waist);
  }
  return out;
}

/**
 * Fill the missing frames of every set in `sets` (in place) and return the keys filled, as { key: ['hit', 'idle'] }.
 * A stationary foe's set may get idle frames too; the renderer never shows idle for a stationary foe (it cycles its
 * frames as a breath), so they cost nothing.
 */
export function fillFrames(sets: Record<string, FrameSet> = {}): Record<string, string[]> {
  const done: Record<string, string[]> = {};
  for (const [key, s] of Object.entries(sets)) {
    if (!s || !s[0]) continue;
    const base = () => s.idle0 ?? s[0];
    const added: string[] = [];
    if (!s.hit0) {
      const jolt = JOLTS.has(key);
      s.hit0 = lazy(() => recoilOf(base(), 1, jolt));
      s.hit1 = lazy(() => recoilOf(base(), RECOIL.half, jolt));
      added.push('hit');
    }
    if (!s.idle0 && !HOVERS.has(key)) {
      const b = lazy(() => breathOf(s[0]));
      s.idle0 = s[0]; s.idle1 = b; s.idle2 = b; s.idle3 = s[0];
      added.push('idle');
    }
    if (added.length) done[key] = added;
  }
  return done;
}
