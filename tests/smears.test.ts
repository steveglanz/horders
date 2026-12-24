// Batch 18 row 11 (24 Dec 2026): a blow's light. Each kind keeps its own colours, a foe's is red and as wide as what it
// hit, and no hero's blow frame carries a crescent of its own again (the packs draw one flat pale one, wider than the hero).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { makeSmears, SMEARS } from '../client/hd2d/smears';
import { BW_MOVES, DB_MOVES } from '../client/hd2d/heromoves';
import { KIT_CH, type KitSet } from '../client/hd2d/kit';

/** How many pixels across a frame's art is. */
function across(s: KitSet, key: string): number {
  const px = s.frames[key], n = KIT_CH.length; let i = 0, lo = Infinity, hi = -1;
  for (let j = 0; j < px.length; j += 2) {
    if (px[j] === '~') { i += KIT_CH.indexOf(px[j + 1]) * n + KIT_CH.indexOf(px[j + 2]); j++; continue; }
    lo = Math.min(lo, i % s.w); hi = Math.max(hi, i % s.w); i++;
  }
  return hi - lo + 1;
}

describe('smears', () => {
  it('gives each kind its own colours', () => {
    const ramps = Object.values(SMEARS).map((k) => k.ramp.join());
    expect(new Set(ramps).size).toBe(ramps.length);
  });
  it('keeps red for foes, at the full reach they hit', () => {
    for (const c of SMEARS.foe.ramp) { const q = parseInt(c.slice(1), 16); expect(q >> 16).toBeGreaterThan(1.5 * ((q >> 8) & 255)); }
    expect(SMEARS.foe.reach).toBe(1);
    for (const k of ['bulwark', 'duskblade'] as const) expect(SMEARS[k].reach).toBeLessThan(1);
  });
  it('shows a blow, then lets it go, and never holds more than its cap', () => {
    let now = 5;
    const scene = new THREE.Scene(), s = makeSmears(scene, 0.4, 0.5, () => now), mesh = scene.children[0];
    s.sweep('bulwark', 0, 0, 0, 1.3, 1.3, 1); s.burst('emberwright', 0, 0, 0);
    expect(s.draw(5.05)).toBe(2); expect(mesh.visible).toBe(true);
    now = 7; expect(s.draw(now)).toBe(0); expect(mesh.visible).toBe(false);
    for (let i = 0; i < 60; i++) s.sweep('foe', i, 0, 0, 1, 1, -1);
    expect(s.draw(7.01)).toBe(24);
  });
  it('leaves no crescent in the heroes\' own blow frames', () => {
    // The Cutwick's was 134 px across; his lunge with the blade out is under 80.
    expect(across(DB_MOVES, 'strike0')).toBeLessThan(90);
    expect(across(BW_MOVES, 'strike0')).toBeLessThan(65);
  });
});
