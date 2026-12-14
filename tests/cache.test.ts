import { describe, expect, it } from 'vitest';
import { applyRun, applySeason, cacheChoices, newHero, nextBlueprint, pickCache, type HeroProfile } from '../sim/hero';
import { CACHE, CACHE_FIRST_LINE, cacheEmbers, cacheLine, cacheOpened, cachePlace, cacheState } from '../sim/content/cache';
import { RARITIES } from '../sim/content/items';
import { SEASON, seasonOf } from '../sim/content/season';
import type { RunSummary } from '../sim/world';

const W = 3000;
const run = (victory: boolean, over: Partial<RunSummary> = {}): RunSummary => ({
  victory, tier: 1, time: 200, kills: 50, level: 5, damageDealt: 5000, talents: {}, dungeon: 'kiln', fightsCleared: victory ? 5 : 2, week: W, day: W * 7 + 1, ...over,
});
/** A hero past the Notice Board (3 finished delves). */
function lit(): HeroProfile {
  const h = newHero();
  h.runs = CACHE.boardRuns;
  return h;
}

describe('the Weekly Cache (CP6, weekly-cache.md)', () => {
  it('opens a pick at the 1st, 3rd and 6th win of a week, and nothing after', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(cacheOpened)).toEqual([0, 1, 1, 2, 2, 2, 3, 3]);
    const h = lit();
    const opened = Array.from({ length: 8 }, (_, k) => applyRun(h, k + 1, run(true), false).cacheOpened ?? 0);
    expect(opened).toEqual([1, 0, 1, 0, 0, 1, 0, 0]);
    expect(h.cache).toMatchObject({ week: W, wins: 6, pending: 3, taken: 0 });
  });

  it('counts wins only: a loss moves nothing', () => {
    const h = lit();
    const r = applyRun(h, 1, run(false), false);
    expect(r.cacheOpened).toBeUndefined();
    expect(h.cache).toBeUndefined();
  });

  it('stays dark until the Notice Board lights (3 finished delves before the win)', () => {
    const h = newHero();
    for (let k = 0; k < CACHE.boardRuns; k++) applyRun(h, k + 1, run(true), false);
    expect(h.cache).toBeUndefined();
    expect(applyRun(h, 9, run(true), false).cacheOpened).toBe(1);
  });

  it('a turned week starts at 0 wins and keeps the waiting picks', () => {
    const h = lit();
    applyRun(h, 1, run(true), false);
    applyRun(h, 2, run(true, { week: W + 1, day: (W + 1) * 7 }), false);
    expect(h.cache).toMatchObject({ week: W + 1, wins: 1, pending: 2 });
    expect(cacheState(h.cache, W + 2)).toMatchObject({ wins: 0, pending: 2 });
  });

  it('never piles up more than maxPending picks', () => {
    const h = lit();
    for (let wk = 0; wk < 3; wk++) for (let k = 0; k < 6; k++) applyRun(h, wk * 10 + k + 1, run(true, { week: W + wk, day: (W + wk) * 7 }), false);
    expect(h.cache?.pending).toBe(CACHE.maxPending);
  });

  it('a pick offers embers, the next Blueprint and a Rare-or-better item, and shows the same item until taken', () => {
    const h = lit();
    applyRun(h, 1, run(true), false);
    const a = cacheChoices(h);
    expect(a.map((c) => c.kind)).toEqual(['embers', 'blueprint', 'item']);
    expect(a[0]).toEqual({ kind: 'embers', embers: cacheEmbers(h.maxTier) });
    expect(a[1]).toEqual({ kind: 'blueprint', id: nextBlueprint(h) });
    const it = a[2].kind === 'item' ? a[2].item : undefined;
    expect(RARITIES.indexOf(it!.rarity)).toBeGreaterThanOrEqual(RARITIES.indexOf('rare'));
    expect(cacheChoices(h)).toEqual(a);
  });

  it('taking a reward pays it once and spends the pick', () => {
    const h = lit();
    applyRun(h, 1, run(true), false);
    applyRun(h, 2, run(true), false);
    applyRun(h, 3, run(true), false);
    expect(h.cache?.pending).toBe(2);
    const embers = h.embers;
    const e = pickCache(h, 'embers');
    expect(e?.kind).toBe('embers');
    expect(h.embers).toBe(embers + cacheEmbers(h.maxTier));
    const bp = nextBlueprint(h)!;
    expect(pickCache(h, 'blueprint')).toEqual({ kind: 'blueprint', id: bp });
    expect(h.blueprints).toContain(bp);
    expect(h.cache).toMatchObject({ pending: 0, taken: 2 });
    expect(pickCache(h, 'embers')).toBeUndefined();
  });

  it('an item goes to the bags with a fresh id', () => {
    const h = lit();
    applyRun(h, 1, run(true), false);
    const next = h.nextItemId;
    const got = pickCache(h, 'item');
    expect(got?.kind).toBe('item');
    if (got?.kind !== 'item') return;
    expect(got.item.id).toBe(`i${next}`);
    expect(h.nextItemId).toBe(next + 1);
    expect(h.inventory.some((i) => i.id === got.item.id)).toBe(true);
  });

  it('an item that is a Treasure you hold ranks it up, and the pick says so (playtest fix, 29 Nov panel)', () => {
    const h = lit();
    h.maxTier = 12;
    applyRun(h, 1, run(true), false);
    h.cache = { ...h.cache!, taken: 1 };
    const offer = cacheChoices(h).find((c) => c.kind === 'item');
    if (offer?.kind !== 'item') throw new Error('no item offered');
    expect(offer.item.treasure).toBeTruthy();
    h.inventory.push({ ...offer.item, id: 'held', rank: 1 });
    const got = pickCache(h, 'item');
    expect(got?.kind === 'item' && got.treasure).toEqual({ treasure: offer.item.treasure, rank: 2 });
    expect(h.inventory.find((i) => i.id === 'held')?.rank).toBe(2);
    // A first copy carries no note.
    const h2 = lit();
    h2.maxTier = 12;
    applyRun(h2, 1, run(true), false);
    h2.cache = { ...h2.cache!, taken: 1 };
    const first = pickCache(h2, 'item');
    expect(first?.kind === 'item' && first.treasure).toBeUndefined();
  });

  it('leaves out the Blueprint once none is left', () => {
    const h = lit();
    applyRun(h, 1, run(true), false);
    while (nextBlueprint(h)) h.blueprints = [...(h.blueprints ?? []), nextBlueprint(h)!];
    expect(cacheChoices(h).map((c) => c.kind)).toEqual(['embers', 'item']);
  });

  it('season marks (Season 1, off at launch) count each pick a win opens', () => {
    const h = lit();
    h.season = { id: seasonOf(W), marks: 0, firstWinDay: W * 7 + 1 };
    const r = applyRun(h, 1, run(true), false);
    expect(r.cacheOpened).toBe(1);
    expect(r.seasonMarks).toBeUndefined();
    h.season = { id: seasonOf(W), marks: 0, firstWinDay: W * 7 + 1 };
    expect(applySeason(h, run(true), r.cacheOpened ?? 0).seasonMarks).toBe(SEASON.win + SEASON.weekly);
  });

  it('items come from the deepest solo place open; words stay short', () => {
    expect(cachePlace(1)).toBe('kiln');
    expect(cachePlace(2)).toBe('foundry');
    expect(cachePlace(3)).toBe('glarewell');
    expect(cachePlace(4)).toBe('coldmarrow');
    expect(cachePlace(5)).toBe('wrackline');
    expect(CACHE_FIRST_LINE.split(' ').length).toBeLessThanOrEqual(15);
    expect(cacheLine(1)).toContain('Next at 3 wins');
    expect(cacheLine(6)).not.toContain('Next');
  });
});
