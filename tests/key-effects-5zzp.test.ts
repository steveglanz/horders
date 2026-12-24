// Batch 16 step 5zzp (docs/design/loot-chase.md section 29): won Keys past the caps add or raise a ring's named
// effect on a worn piece. Step 5zzzzl (section 39): each offers two, the player picks, 5 wins a rank; it stays with the slot, doesn't stack with the ring's, and changes no other roll.
import { afterEach, describe, expect, it } from 'vitest';
import { KEYS } from '../sim/content/keys';
import { RING_FX, RING_FX_IDS, SLOTS, keyFxLine, keyFxValue, type Item, type Rarity, type RingFxId, type Slot } from '../sim/content/items';
import { applyRun, equip, equipPreview, equippedItems, itemScore, loadoutFrom, makeItem, newHero, type HeroProfile } from '../sim/hero';
import { KEY_FX_SLOTS, fxHeld, homeFx, keyFxOdds, keyFxOpen, offerKeyFx, steerKeyFx, steered, type FxId, type KeyFxCard, type KeyFxSteer } from '../sim/keyfx';
import { PROGRESS_LINE_MAX, keyFxFindLine, keyFxSheetLine, steerLine } from '../sim/progressline';
import { FUSIONS } from '../sim/content/emberwright';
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
  // Both skill tricks learned (skill-tricks-5zzzzx.test.ts has them open), so a win works on effects alone.
  h.tricks = { known: [...FUSIONS.emberwright], on: 'pokerStep' };
  return h;
}
const wornIn = (h: HeroProfile, s: Slot) => equippedItems(h).find((i) => i.slot === s)!;
const wins = KEYS.fxWins;
afterEach(() => { KEYS.fxWins = wins; });

describe('effects from won Keys', () => {
  it('every own-Key win offers two; a loss, a plain run or one below the caps never does', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const st = offerKeyFx(capped(), seed, keyWin(), 43)!;
      expect(new Set(st.cards.map((c) => c.id)).size).toBe(2);
    }
    expect(offerKeyFx(capped(), 1, keyWin({ victory: false }), 43)).toBeUndefined();
    expect(offerKeyFx(capped(), 1, keyWin({ keyLevel: undefined }), 43)).toBeUndefined();
    expect(offerKeyFx(newHero(), 1, keyWin(), 43)).toBeUndefined();
  });

  it('a lower picked Key offers less often', () => {
    const h = capped();
    expect(keyFxOdds(h, 'kiln', 43)).toBe(100);
    let n = 0;
    for (let seed = 1; seed <= 2000; seed++) if (offerKeyFx(capped(), seed, keyWin({ keyLevel: 20 }), 43)) n++;
    expect(Math.abs(n / 20 - keyFxOdds(h, 'kiln', 20))).toBeLessThan(3);
  });

  it('five wins on one add it, and leaving without a tap keeps to the one nearest its rank', () => {
    const h = capped();
    let first: FxId | undefined;
    for (let n = 0, seed = 1; n < 5; seed++) {
      const st = offerKeyFx(structuredClone(h), seed, keyWin(), 43)!;
      first ??= st.cards[0].id;
      if (!st.cards.some((c) => c.id === first)) continue;
      const real = offerKeyFx(h, seed, keyWin(), 43)!;
      steerKeyFx(h, real, first!);
      expect(real.picked).toBe(first);
      n++;
      expect(fxHeld(h).length).toBe(n === 5 ? 1 : 0);
      if (n < 5) expect(h.fxWork).toEqual({ [first!]: n });
    }
    expect(fxHeld(h)).toMatchObject([{ id: first, rank: 1 }]);
    expect(h.fxWork).toBeUndefined();
    h.fxWork = { hotRim: 1, thickGlaze: 3 };
    for (let seed = 1; seed <= 60; seed++) {
      const st = offerKeyFx(structuredClone(h), seed, keyWin(), 43)!;
      expect(steered(st).had).toBe(Math.max(...st.cards.map((c) => c.had)));
    }
  });

  it('moving the win back and forth leaves no trace, also over a finished rank', () => {
    for (const work of [undefined, { firstScore: 4, hotRim: 4, thickGlaze: 4, secondFiring: 4 }]) for (let seed = 1; seed <= 30; seed++) {
      const h = capped();
      h.fxWork = work && { ...work };
      wornIn(h, 'head').keyFx = { id: 'firstScore', rank: 1 };
      const st = offerKeyFx(h, seed, keyWin(), 43)!;
      const a = st.picked, b = st.cards.find((c) => c.id !== a)!.id, was = JSON.stringify([fxHeld(h), Object.entries(h.fxWork ?? {}).sort()]);
      expect(steerKeyFx(h, st, a)).toBe(false);
      expect(steerKeyFx(h, st, b)).toBe(true);
      expect(JSON.stringify([fxHeld(h), Object.entries(h.fxWork ?? {}).sort()])).not.toBe(was);
      expect(fxHeld(h).filter((f) => f.id === a && f.rank === (st.cards.find((c) => c.id === a) as KeyFxCard).rank)).toEqual([]);
      steerKeyFx(h, st, a);
      expect(JSON.stringify([fxHeld(h), Object.entries(h.fxWork ?? {}).sort()])).toBe(was);
    }
  });

  it('collects every effect to rank 3 in 5 wins a rank, each once, one a piece, never on the ring, then stops', () => {
    const h = capped();
    let n = 0;
    for (let seed = 1; seed <= 100; seed++) if (offerKeyFx(h, seed, keyWin(), 43)) n++;
    expect(n).toBe(RING_FX_IDS.length * 3 * 5);
    expect(fxHeld(h).map((f) => f.id).sort()).toEqual([...RING_FX_IDS].sort());
    expect(fxHeld(h).every((f) => f.rank === 3 && f.slot !== 'ring')).toBe(true);
    expect(new Set(fxHeld(h).map((f) => f.slot)).size).toBe(RING_FX_IDS.length);
    expect(keyFxOdds(h, 'kiln', 43)).toBe(0);
    expect(keyFxSheetLine(h, 'kiln', 43)).toMatch(/^Yours: /);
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
      const strip = (h: HeroProfile, r: object) => JSON.stringify([h, r], (k, v) => (k === 'keyFx' || k === 'fxWork' || k === 'keySteer' ? undefined : v));
      const base = capped();
      const a = structuredClone(base), b = structuredClone(base);
      KEYS.fxWins = 1;
      const ra = applyRun(a, seed, keyWin(), false);
      expect(ra.keySteer).toBeTruthy();
      KEYS.fxWins = 0;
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
    KEYS.fxWins = 1;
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
    for (const id of RING_FX_IDS) for (const had of [0, 4]) for (const rank of [1, 3]) {
      const st: KeyFxSteer = { picked: id, cards: [{ id, rank, slot: 'trinket', had, was: rank - 1, now: 0 }] };
      expect(steerLine(st).length, steerLine(st)).toBeLessThanOrEqual(PROGRESS_LINE_MAX);
    }
    const h = capped();
    expect(keyFxSheetLine(h, 'kiln', 43)).toBe('Every win: pick an effect to work on. 5 wins add it or raise it.');
    wornIn(h, 'head').keyFx = { id: 'firstScore', rank: 1 };
    h.fxWork = { hotRim: 2 };
    expect(keyFxSheetLine(h, 'kiln', 43)).toBe('Every win: pick an effect to work on. 5 wins add it or raise it. Yours: First Score 1/3, Hot Rim 0/3 (2 of 5 wins).');
    expect(keyFxSheetLine(newHero(), 'kiln', 1)).toBe('');
  });
});
