import { describe, expect, it } from 'vitest';
import { World, RunSummary } from '../sim/world';
import { EFFECT_SCORE, itemScore, loadoutFrom, makeItem, newHero, betterRoll, noBigRing, ringTreasuresDone, rollDrop, rollLoot } from '../sim/hero';
import { Rng } from '../sim/rng';
import { CHESTS } from '../sim/content/chests';
import { TREASURES, RING, RING_FX, RING_FX_IDS, RingFxId, STATS, SLOT_MAIN, ringFxLine, ringFxValue } from '../sim/content/items';
import { raisedStats, temperItem } from '../sim/forge';

// Batch L step L3 (docs/design/loot-chase.md 2e and section 9): rings are very rare and very strong.

type Inner = { spawn(kind: string, x: number, y: number): number; damageEnemy(i: number, a: number, canCrit: boolean, silent?: boolean, forceCrit?: boolean): void; hurtPlayer(a: number, src?: number): void };

function world(fx?: Partial<Record<RingFxId, number>>): { w: World; inner: Inner } {
  const w = new World({ seed: 5, cls: 'emberwright', tier: 4, omens: [] });
  for (const e of w.enemies) e.alive = false;
  if (fx) w.loadout.ringFx = fx;
  return { w, inner: w as unknown as Inner };
}

function win(tier: number, extra: Partial<RunSummary> = {}): RunSummary {
  return { victory: true, time: 400, kills: 100, level: 10, tier, dungeon: 'kiln', fightsCleared: 5, ...extra } as RunSummary;
}

describe('rings (batch L step L3)', () => {
  it('no foe or boss drop is a strong or effect ring; Common to Rare rings and ring Treasures still drop as before', () => {
    const rng = new Rng(4);
    let small = 0;
    let tre = 0;
    for (let k = 0; k < 3000; k++) {
      const it = rollDrop(rng, `i${k}`, 20, 1, 'common', 'lumen', 10, k % 2 ? 'boss' : 'trash', 'kiln');
      if (it.slot !== 'ring') continue;
      expect(it.strong).toBeUndefined();
      expect(it.ringFx).toBeUndefined();
      if (it.treasure) tre++;
      else { expect(['common', 'uncommon', 'rare']).toContain(it.rarity); small++; }
    }
    expect(small).toBeGreaterThan(100);
    expect(tre).toBeGreaterThan(0);
    // Moving an Epic ring to another slot makes no random call.
    expect(noBigRing('ring', 'epic', 'i7')).not.toBe('ring');
    expect(noBigRing('ring', 'rare', 'i7')).toBe('ring');
    expect(noBigRing('head', 'mythic', 'i7')).toBe('head');
  });

  it('only a Gilded (about 20%) or a Hoard (always) chest holds a ring', () => {
    const h = newHero();
    h.level = 20;
    let gilded = 0;
    let gildedRings = 0;
    for (let seed = 1; seed <= 6000; seed++) {
      const { chest } = rollLoot(seed, win(15), h, true);
      const rings = chest!.items.filter((i) => i.slot === 'ring' && i.strong).length;
      if (chest!.kind === 'hoard') expect(rings).toBe(1);
      else if (chest!.kind === 'gilded') { gilded++; gildedRings += rings; } else expect(rings).toBe(0);
    }
    expect(CHESTS.gilded.ring).toBe(RING.gilded);
    expect(gildedRings / gilded).toBeGreaterThan(0.15);
    expect(gildedRings / gilded).toBeLessThan(0.25);
  });

  it('once every ring Treasure of the place is held at rank 3, a chest ring is always an effect ring', () => {
    const h = newHero();
    h.level = 20;
    h.cls = 'lumen';
    expect(ringTreasuresDone(h, 'kiln', 'lumen')).toBe(false);
    h.inventory.push({ ...makeItem(new Rng(1), 'i900', 'ring', 'epic', 20, 'lumen', 'kiln', TREASURES.tastersRing), rank: 3 });
    expect(ringTreasuresDone(h, 'kiln', 'lumen')).toBe(true);
    let rings = 0;
    for (let seed = 1; seed <= 4000 && rings < 20; seed++) {
      const ring = rollLoot(seed, win(15), h, true).chest!.items.find((i) => i.slot === 'ring' && i.strong);
      if (!ring) continue;
      rings++;
      expect(ring.treasure).toBeUndefined();
      expect(ring.ringFx).toBeDefined();
    }
    expect(rings).toBe(20);
  });

  it('a better roll from a strong ring copy keeps the 1.6 share on the main stat', () => {
    const held = { ...makeItem(new Rng(1), 'i1', 'ring', 'mythic', 40, 'lumen', 'kiln', TREASURES.tastersRing), rank: 3 };
    // The same stats rolled higher, at another item level (step 5zzzzzg: a roll that lowers a stat is never taken).
    const copy = { ...held, id: 'i2', rank: 1, ilvl: 35, stats: held.stats.map((x, k) => ({ ...x, value: Math.round(x.value * (k ? 1.1 : 1) * 10) / 10 })) };
    const r = betterRoll(copy, held, {});
    expect(r).toBeDefined();
    expect(r!.stats[0].value).toBe(held.stats[0].value);
  });

  it('a ring rolls 1.6 times the stats, and the Forge keeps the share', () => {
    const ring = makeItem(new Rng(9), 'i9', 'ring', 'epic', 30, 'bulwark');
    expect(ring.strong).toBe(true);
    expect(ring.stats[0].value).toBeCloseTo(Math.round(STATS[SLOT_MAIN.ring].perLevel * 35 * 1.6 * RING.stats * 10) / 10, 5);
    expect(raisedStats(ring)[0].value).toBeCloseTo(Math.round(STATS[SLOT_MAIN.ring].perLevel * 36 * 1.6 * RING.stats * 10) / 10, 5);
    // Bonus stats roll 0.7-1.2 x perLevel x (ilvl + 5), times RING.stats.
    for (const st of ring.stats.slice(1)) {
      expect(st.value).toBeGreaterThanOrEqual(STATS[st.stat].perLevel * 35 * 0.7 * RING.stats - 0.1);
      expect(st.value).toBeLessThanOrEqual(STATS[st.stat].perLevel * 35 * 1.2 * RING.stats + 0.1);
    }
    // Temper keeps the share on its new stat.
    const h = newHero();
    h.embers = 1e6;
    h.level = 30;
    h.inventory.push(ring);
    const r = temperItem(h, ring.id);
    if (r) {
      const st = ring.stats.find((s) => s.stat === r.to)!;
      expect(st.value).toBeGreaterThanOrEqual(STATS[r.to].perLevel * 35 * 0.85 * RING.stats - 0.1);
    }
  });

  it('every Epic+ ring that is not a Treasure carries a named effect, scored like a Mythic and shown on the card', () => {
    const seen = new Set<string>();
    for (let k = 0; k < 200; k++) {
      const it = makeItem(new Rng(k), `i${k}`, 'ring', (['epic', 'legendary', 'mythic'] as const)[k % 3], 20, 'lumen', 'kiln');
      expect(it.slot).toBe('ring');
      if (it.treasure) { expect(it.ringFx).toBeUndefined(); continue; }
      expect(RING_FX_IDS).toContain(it.ringFx);
      seen.add(it.ringFx!);
      // The Kiln's Epic stand-in ring name is its Treasure's, so an effect ring takes a plain name.
      expect(it.name).not.toBe("The Taster's Ring");
      expect(ringFxLine(it)).toContain(RING_FX[it.ringFx!].name);
      expect(itemScore(it)).toBeGreaterThan(itemScore({ ...it, ringFx: undefined }) + EFFECT_SCORE - 0.01);
      expect(loadoutFrom({}, [it]).ringFx).toEqual({ [it.ringFx!]: ringFxValue(it.ringFx!, it.rarity) });
    }
    expect([...seen].sort()).toEqual([...RING_FX_IDS].sort());
    expect(makeItem(new Rng(1), 'i1', 'ring', 'rare', 20, 'lumen', 'kiln').ringFx).toBeUndefined();
    // Higher rarity rolls the higher end.
    for (const id of RING_FX_IDS) expect(ringFxValue(id, 'mythic')).toBeGreaterThan(ringFxValue(id, 'epic'));
    expect(ringFxLine({ ringFx: 'secondFiring', rarity: 'legendary' })).toBe('Second Firing: Each kill heals you 1.5% of your health.');
  });

  it('Hot Rim: crits hit harder by its number', () => {
    const crit = (fx?: Partial<Record<RingFxId, number>>) => {
      const { w, inner } = world(fx);
      const i = inner.spawn('cinderBrute', w.player.x + 300, w.player.y);
      w.enemies[i].hp = w.enemies[i].maxHp = 1e6;
      inner.damageEnemy(i, 100, true, true, true);
      return 1e6 - w.enemies[i].hp;
    };
    // The crit multiplier (2 with no talents) gains the ring's number: (m + 0.4) / m.
    const m = crit() / 100;
    expect(m).toBeGreaterThan(1.5);
    expect(crit({ hotRim: 0.4 }) / crit()).toBeCloseTo((m + 0.4) / m, 5);
  });

  it('First Score: a foe above 80% health takes more, a hurt one does not', () => {
    const hit = (fresh: boolean, fx?: Partial<Record<RingFxId, number>>) => {
      const { w, inner } = world(fx);
      const i = inner.spawn('cinderBrute', w.player.x + 300, w.player.y);
      w.enemies[i].maxHp = 1e6;
      w.enemies[i].hp = fresh ? 1e6 : 5e5;
      const hp = w.enemies[i].hp;
      inner.damageEnemy(i, 100, false, true);
      return hp - w.enemies[i].hp;
    };
    expect(hit(true, { firstScore: 0.13 }) / hit(true)).toBeCloseTo(1.13, 5);
    expect(hit(false, { firstScore: 0.13 }) / hit(false)).toBeCloseTo(1, 5);
  });

  it('Second Firing: a kill heals the killer by its share of health', () => {
    const kill = (fx?: Partial<Record<RingFxId, number>>) => {
      const { w, inner } = world(fx);
      const i = inner.spawn('cinderBrute', w.player.x + 300, w.player.y);
      w.player.hp = w.player.maxHp / 2;
      w.enemies[i].hp = 1;
      inner.damageEnemy(i, 100, false, true);
      expect(w.enemies[i].alive).toBe(false);
      return w.player.hp - w.player.maxHp / 2;
    };
    const { w } = world();
    expect(kill({ secondFiring: 0.02 }) - kill()).toBeCloseTo(w.player.maxHp * 0.02, 3);
  });

  it('Thick Glaze: below 35% health hits land lighter, above it they do not', () => {
    const hurt = (low: boolean, fx?: Partial<Record<RingFxId, number>>) => {
      const { w, inner } = world(fx);
      w.player.hp = w.player.maxHp * (low ? 0.3 : 0.9);
      const hp = w.player.hp;
      inner.hurtPlayer(10);
      return hp - w.player.hp;
    };
    expect(hurt(true, { thickGlaze: 0.16 }) / hurt(true)).toBeCloseTo(0.84, 5);
    expect(hurt(false, { thickGlaze: 0.16 }) / hurt(false)).toBeCloseTo(1, 5);
  });
});
