// No hero's hit frame is a plain pale cut-out (25 Dec 2026: the Emberwright's second one was, and under the 3D bloom every hit
// turned your hero into a white blot; all six picture testers saw it). Another pack, or a rebuilt kit, must not bring one back.
import { describe, expect, it } from 'vitest';
import { KIT_CH, type KitSet } from '../client/hd2d/kit';
import { BW_KIT, DB_KIT, EW_KIT, LU_KIT, SB_KIT } from '../client/hd2d/kitkiln';

/** Share of the frame's pixels, ink outline and all, that are its one commonest colour. */
function flat(s: KitSet, key: string): number {
  const px = s.frames[key], n: Record<string, number> = {}; let all = 0;
  for (let j = 0; j < px.length;) {
    if (px[j] === '~') { j += 3; continue; }
    const c = s.pal[KIT_CH.indexOf(px[j]) * KIT_CH.length + KIT_CH.indexOf(px[j + 1])]; n[c] = (n[c] ?? 0) + 1; all++; j += 2;
  }
  return Math.max(...Object.values(n)) / all;
}

describe('hero hit frames', () => {
  it.each([['Bulwark', BW_KIT], ['Cutwick', DB_KIT], ['Emberwright', EW_KIT], ['Lumen', LU_KIT], ['Slagbinder', SB_KIT]] as const)('%s: every one shows the hero, not a cut-out', (_n, kit) => {
    const hits = Object.keys(kit.frames).filter((k) => /^hit\d/.test(k));
    expect(hits.length).toBeGreaterThan(0);
    hits.forEach((_, i) => expect(kit.frames[`hit${i}`], `hit${i}`).toBeTruthy()); // (numbered without a gap: the renderer counts them)
    for (const k of hits) expect(flat(kit, k), k).toBeLessThan(0.5);
  });
});
