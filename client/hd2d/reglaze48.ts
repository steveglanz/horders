// Batch 5 step 1 (client/reglaze.ts): the Ashvents' and the Pressworks' foes in 3D wear the pixel set of the foe they
// fight as, re-glazed frame by frame. Frames stay lazy (kit.ts): one is only re-glazed when something first reads it.
import { REGLAZE, glazeCanvas } from '../reglaze';
import { KIT_NO_RIM, lazy } from './kit';

type Frame = { m: HTMLCanvasElement; e: HTMLCanvasElement; w: number; h: number; ox: number; oy: number; s: number };

/** The sets for every REGLAZE key whose source (its own clay shape `g.pix`, shown unglazed, else `g.from`, re-glazed) has a pixel set in `pix`. */
export function reglazeSets(pix: Record<string, Record<string, Frame>>): Record<string, Record<string, Frame>> {
  const out: Record<string, Record<string, Frame>> = {};
  for (const [key, g] of Object.entries(REGLAZE)) {
    const from = g.pix ?? g.from, src = pix[from];
    if (!src) continue;
    // Batch 5 panel fix 8a (15 Dec 2026): a foe with its own clay shape (`pix`) shows it as drawn, unglazed, as the
    // Pressworks' hand-drawn set does. Glazed, the Ashvents' six all came out one olive-yellow, low on the brown floor
    // and close to the gold stand-here ring (playtesters/reports/2026-12-15-batch5/look-ashvents-3d.png).
    if (g.pix) { out[key] = src; if (KIT_NO_RIM.has(from)) KIT_NO_RIM.add(key); continue; }
    const set: Record<string, Frame> = {};
    for (const n of Object.keys(src)) {
      const f = src[n];
      set[n] = g.mix === 0 ? f : lazy(() => ({ m: glazeCanvas(f.m, g.glaze, g.mix), e: f.e, w: f.w, h: f.h, ox: f.ox, oy: f.oy, s: f.s }));
    }
    out[key] = set;
    if (KIT_NO_RIM.has(from)) KIT_NO_RIM.add(key);
  }
  return out;
}
