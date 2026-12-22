// Batch 16 step 5zzp (docs/design/loot-chase.md section 27): 1 won Key in 5 past the caps adds or raises a ring's named
// effect on a worn piece; it stays with the slot, doesn't stack with the ring's, and changes no other roll.
import { afterEach, describe, expect, it } from 'vitest';
import { KEYS } from '../sim/content/keys';
import { RING_FX, RING_FX_IDS, SLOTS, keyFxLine, keyFxValue, type Item, type Rarity, type RingFxId, type Slot } from '../sim/content/items';
import { applyRun, equip, equipPreview, equippedItems, itemScore, loadoutFrom, makeItem, newHero, type HeroProfile } from '../sim/hero';
import { KEY_FX_SLOTS, applyKeyFx, fxHeld, homeFx, keyFxOdds, keyFxOpen } from '../sim/keyfx';
import { PROGRESS_LINE_MAX, keyFxFindLine, keyFxSheetLine } from '../sim/progressline';
import { Rng } from '../sim/rng';
import { World, type RunSummary } from '../sim/world';

const keyWin = (more: Partial<RunSummary> = {}): RunSummary =>
  ({ victory: true, tier: 15, time: 200, kills: 200, level: 15, damageDealt: 50000, talents: {}, fightsCleared: 3, dungeon: 'kiln', keyLevel: 43, ...more });

let nextId = 9000;
function give(h: HeroProfile, slot: Slot, rarity: Rarity, ilvl: number, wear = true): Item {
  const it = makeItem(new Rng(nextId), `i${nextId++}`, slot, rarity, ilvl, h.cls);
  h.inventory.push(it);
  if (wear) h.equipped[slot] = it.id;
  return it;
}
function capped(ringFx?: RingFxId): HeroProfile {
  const h = newHero();
  h.level = 20;
  h.maxTier = 16;
  h.keys = { kiln: 43 };
  for (const sl of SLOTS) { const it = give(h, sl, 'mythic', 77); delete it.ringFx; if (sl === 'ring' && ringFx) it.ringFx = ringFx; }
  h.nextItemId = nextId;
  return h;
}
const wornIn = (h: HeroProfile, s: Slot) => equippedItems(h).find((i) => i.slot === s)!;
const share = KEYS.fxShare;
afterEach(() => { KEYS.fxShare = share; });

describe('effects from won Keys', () => {
  it('about 1 own-Key win in 5 brings one, a loss or a run below the caps never does', () => {
    let n = 0;
    for (let seed = 1; seed <= 2000; seed++) if (applyKeyFx(capped(), seed, keyWin(), 43)) n++;
    expect(n / 2000).toBeGreaterThan(0.17);
    expect(n / 2000).toBeLessThan(0.23);
    KEYS.fxShare = 1;
    expect(applyKeyFx(capped(), 1, keyWin({ victory: false }), 43)).toBeUndefined();
    expect(applyKeyFx(capped(), 1, keyWin({ keyLevel: undefined }), 43)).toBeUndefined();
    expect(applyKeyFx(newHero(), 1, keyWin(), 43)).toBeUndefined();
  });

  it('a lower picked Key brings one less often', () => {
    const h = capped();
    expect(keyFxOdds(h, 'kiln', 43)).toBe(20);
    expect(keyFxOdds(h, 'kiln', 20)).toBeLessThan(12);
    let n = 0;
    for (let seed = 1; seed <= 2000; seed++) if (applyKeyFx(capped(), seed, keyWin({ keyLevel: 20 }), 43)) n++;
    expect(Math.abs(n / 20 - keyFxOdds(h, 'kiln', 20))).toBeLessThan(3);
  });

  it('collects every effect to rank 3, each once, one a piece, never on the ring, then stops', () => {
    KEYS.fxShare = 1;
    const h = capped();
    let finds = 0;
    for (let seed = 1; seed <= 60; seed++) if (applyKeyFx(h, seed, keyWin(), 43)) finds++;
    expect(finds).toBe(RING_FX_IDS.length * 3);
    expect(fxHeld(h).map((f) => f.id).sort()).toEqual([...RING_FX_IDS].sort());
    expect(fxHeld(h).every((f) => f.rank === 3 && f.slot !== 'ring')).toBe(true);
    expect(new Set(fxHeld(h).map((f) => f.slot)).size).toBe(RING_FX_IDS.length);
    expect(keyFxOdds(h, 'kiln', 43)).toBe(0);
    expect(keyFxSheetLine(h, 'kiln', 43)).toMatch(/^You have: /);
  });

  it('never finds one the ring already gives in full, and starts above what a weaker ring gives', () => {
    expect(keyFxOpen(capped('hotRim')).map((f) => f.id)).not.toContain('hotRim');
    const h = capped('hotRim');
    wornIn(h, 'ring').rarity = 'epic';
    expect(keyFxOpen(h).find((f) => f.id === 'hotRim')!.rank).toBe(2);
  });

  it('counts the best of the ring and the piece, not both', () => {
    const h = capped('firstScore');
    const helm = wornIn(h, 'head');
    helm.keyFx = { id: 'firstScore', rank: 1 };
    expect(loadoutFrom({}, equippedItems(h)).ringFx).toEqual({ firstScore: RING_FX.firstScore.by[2] });
    helm.keyFx = { id: 'thickGlaze', rank: 2 };
    expect(loadoutFrom({}, equippedItems(h)).ringFx).toEqual({ firstScore: RING_FX.firstScore.by[2], thickGlaze: RING_FX.thickGlaze.by[1] });
  });

  it('changes nothing else a run gives', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const strip = (h: HeroProfile, r: object) => JSON.stringify([h, r], (k, v) => (k === 'keyFx' ? undefined : v));
      const base = capped();
      const a = structuredClone(base), b = structuredClone(base);
      KEYS.fxShare = 1;
      const ra = applyRun(a, seed, keyWin(), false);
      expect(ra.keyFx).toBeTruthy();
      KEYS.fxShare = 0;
      const rb = applyRun(b, seed, keyWin(), false);
      expect(strip(a, ra)).toBe(strip(b, rb));
    }
  });
});

describe('an effect stays with the slot', () => {
  it('moves to the piece you put on, and the preview says so without touching the bags', () => {
    const h = capped();
    const old = wornIn(h, 'chest');
    old.keyFx = { id: 'secondFiring', rank: 2 };
    const next = give(h, 'chest', 'mythic', 78, false);
    const p = equipPreview(h, next);
    expect(p.item.keyFx).toEqual({ id: 'secondFiring', rank: 2 });
    expect(next.keyFx).toBeUndefined();
    expect(old.keyFx).toBeTruthy();
    equip(h, next.id);
    expect(next.keyFx).toEqual({ id: 'secondFiring', rank: 2 });
    expect(old.keyFx).toBeUndefined();
    // An effect is worth nothing to the item score: it moves with the slot, so it must not hold a better piece back.
    expect(itemScore(next)).toBe(itemScore({ ...next, keyFx: undefined }));
  });

  it('survives many Key wins with run drops worn, copies ranked up and pieces swapped', () => {
    KEYS.fxShare = 1;
    for (let k = 0; k < 6; k++) {
      const h = capped();
      const best = new Map<string, number>();
      for (let n = 1; n <= 25; n++) {
        const drop = makeItem(new Rng(n + k * 100), `i${h.nextItemId}`, SLOTS[n % SLOTS.length], 'mythic', 90, h.cls, undefined);
        applyRun(h, n + k * 1000, keyWin(), false, [drop], [drop.id]);
        for (const i of h.inventory) if (n % 3 === 0 && i.slot === SLOTS[n % 5]) equip(h, i.id);
        const held = fxHeld(h);
        for (const [id, rank] of best) expect(held.find((f) => f.id === id)?.rank ?? 0).toBeGreaterThanOrEqual(rank);
        for (const f of held) {
          best.set(f.id, f.rank);
          expect(wornIn(h, f.slot).keyFx?.id).toBe(f.id);
        }
        expect(new Set(held.map((f) => f.id)).size).toBe(held.length);
      }
      expect(best.size).toBeGreaterThanOrEqual(3);
    }
  });

  it('comes back when the worn copy that held it is gone', () => {
    const h = capped();
    wornIn(h, 'hands').keyFx = { id: 'hotRim', rank: 3 };
    const before = fxHeld(h);
    h.inventory = h.inventory.filter((i) => i.slot !== 'hands');
    delete h.equipped.hands;
    homeFx(h, before);
    expect(fxHeld(h)).toMatchObject([{ id: 'hotRim', rank: 3 }]);
  });

  it('stays on in the run when a drop is worn on the spot, and the drop comes home plain', () => {
    const h = capped();
    const helm = wornIn(h, 'head');
    helm.keyFx = { id: 'firstScore', rank: 3 };
    const w = new World({ seed: 7, gear: equippedItems(h) });
    const drop = makeItem(new Rng(5), 'i99999', 'head', 'mythic', 120, h.cls);
    (w as unknown as { pickUp(i: Item): void }).pickUp(drop);
    expect(w.gear.find((g) => g.slot === 'head')!.id).toBe('i99999');
    expect(w.loadout.ringFx?.firstScore).toBe(RING_FX.firstScore.by[2]);
    expect(drop.keyFx).toBeUndefined();
  });
});

describe('its words', () => {
  it('the end line fits, and the card says the rank and what it does', () => {
    for (const id of RING_FX_IDS) for (const slot of KEY_FX_SLOTS) for (const rank of [1, 2, 3]) {
      expect(keyFxFindLine({ id, rank, slot }).length, keyFxFindLine({ id, rank, slot })).toBeLessThanOrEqual(PROGRESS_LINE_MAX);
      expect(keyFxLine({ id, rank })).toContain(`rank ${rank} of 3: ${RING_FX[id].text(keyFxValue({ id, rank }))}`);
    }
    const h = capped();
    expect(keyFxSheetLine(h, 'kiln', 43)).toBe('1 win in 5 also adds an effect to a worn piece.');
    wornIn(h, 'head').keyFx = { id: 'firstScore', rank: 1 };
    expect(keyFxSheetLine(h, 'kiln', 43)).toBe('1 win in 5 also adds an effect to a worn piece, or raises one. You have: First Score 1/3.');
    expect(keyFxSheetLine(newHero(), 'kiln', 1)).toBe('');
  });
});
