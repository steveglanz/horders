import { describe, expect, it } from 'vitest';
import { signLift } from '../client/besidehero';
import { heatFloorCanvas } from '../client/heatlook';
import { pieceKey, WEAPON_PIX } from '../client/weaponpix';
import { ICONS, IPAL } from '../client/winflow';
import { PLACE_ITEMS, TREASURES, WEAPON_NAMES } from '../sim/content/items';

// Batch 16 step 5zzzzzd (5zzzzy panel, 24 Dec 2026); the screens are in tools/smallthings5zzzzzd.cjs.
describe('a weapon wears the picture its name says', () => {
  it('has one for every weapon in the game', () => {
    const names = [
      ...Object.values(WEAPON_NAMES).flat(),
      ...Object.values(PLACE_ITEMS).flatMap((p) => [...Object.values(p!.weapon).flat(), ...Object.values(p!.courtWeapon ?? {})]),
      ...Object.values(TREASURES).filter((t) => t.slot === 'weapon').map((t) => t.name),
    ];
    expect(names.length).toBeGreaterThan(200);
    expect(names.filter((n) => pieceKey('weapon', n) === 'weapon')).toEqual([]);
  });
  it('by its last word', () => {
    expect(pieceKey('weapon', 'Grate Shield')).toBe('shield');
    expect(pieceKey('weapon', 'Cinderbaked Mace')).toBe('hammer');
    expect(pieceKey('weapon', 'Anvil-Bore Cannon')).toBe('gun');
    expect(pieceKey('weapon', 'Flywheel Gun')).toBe('gun');
    expect(pieceKey('ring', 'Grate Ring')).toBe('ring');
    expect(pieceKey('weapon')).toBe('weapon');
  });
  it('drawn on whole rows, in colours the palette has', () => {
    for (const [k, g] of Object.entries(WEAPON_PIX)) {
      expect(ICONS[k], k).toBe(g);
      expect(new Set(g.map((r) => r.length)), k).toEqual(new Set([16]));
      expect([...new Set(g.join(''))].filter((c) => c !== '.' && !IPAL[c]), k).toEqual([]);
    }
  });
});

describe("the jar's sign", () => {
  const sign = { l: 60, r: 300, t: 255, b: 310 };
  it('steps off your hero when nothing else is near', () => {
    const hero = { l: 150, r: 190, t: 235, b: 300 }, d = signLift(sign, [], hero, 100, 568, 0)!;
    expect(sign.b + d <= hero.t || sign.t + d >= hero.b).toBe(true);
  });
  it('stays put beside them', () => expect(signLift(sign, [], { l: 10, r: 50, t: 235, b: 300 }, 100, 568, 0)).toBe(0));
});

it("Quick Study's chalk has no upright strokes, so nothing on its floor reads as a letter", () => {
  const W = 208, on = new Set<string>();
  let a = 1;
  const ctx = { fillStyle: '', set globalAlpha(v: number) { a = v; }, fillRect(x: number, y: number, w: number, h: number) { if (a > 0.4) for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) on.add(`${x + i},${y + j}`); } };
  heatFloorCanvas({ width: W, height: W, getContext: () => ctx } as unknown as HTMLCanvasElement, 'quickStudy');
  expect(on.size).toBeGreaterThan(0);
  // (The tallies were 12 to 15 texels tall.)
  let tall = 0;
  for (const p of on) { const [x, y] = p.split(',').map(Number); let n = 1; while (on.has(`${x},${y + n}`)) n++; tall = Math.max(tall, n); }
  expect(tall).toBeLessThan(9);
});
