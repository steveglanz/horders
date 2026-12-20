import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { CLASS_IDS, ALT_OPTIONS } from '../sim/content/classes';
import { AMULET, AmuletBuff, RARITIES, amuletBuff, amuletFrom, amuletLine } from '../sim/content/items';
import { itemScore, loadoutFrom, makeItem, newHero } from '../sim/hero';
import { canTemper, temperAmulet, temperItem, temperTarget } from '../sim/forge';
import { Rng } from '../sim/rng';

// Batch L step L4 (docs/design/loot-chase.md 2f and section 11): every Rare+ amulet buffs one skill slot.

function worldWith(cls: (typeof CLASS_IDS)[number], buff?: AmuletBuff, alts?: string[]): World {
  const w = new World({ seed: 3, cls, tier: 4, omens: [], ...(alts ? { alts } : {}) } as ConstructorParameters<typeof World>[0]);
  if (buff) w.loadout.amulet = buff;
  return w;
}

describe('amulets (batch L step L4)', () => {
  it('only Rare-or-better amulets carry a buff, inside their rarity band, from the id alone', () => {
    const rng = new Rng(2);
    for (const r of RARITIES) {
      const it = makeItem(rng, 'i123', 'trinket', r, 30);
      const b = amuletBuff(it);
      if (!AMULET.pct[r]) { expect(b).toBeUndefined(); continue; }
      const [lo, hi] = AMULET.pct[r]!;
      expect(b!.pct).toBeGreaterThanOrEqual(lo);
      expect(b!.pct).toBeLessThanOrEqual(hi);
      expect(amuletBuff({ ...it })).toEqual(amuletFrom(123, r));
    }
    expect(amuletBuff(makeItem(new Rng(2), 'i5', 'head', 'mythic', 30))).toBeUndefined();
  });

  it('ids spread over every buff and every percent of a band', () => {
    const seen = new Set<string>();
    const pcts = new Set<number>();
    for (let n = 0; n < 600; n++) {
      const b = amuletFrom(n, 'mythic')!;
      seen.add(`${b.slot}${b.kind}`);
      pcts.add(b.pct);
    }
    expect(seen.size).toBe(AMULET.buffs.length);
    expect(pcts.size).toBe(AMULET.pct.mythic![1] - AMULET.pct.mythic![0] + 1);
  });

  it('a buff never names a slot that costs nothing (E and F) as a cost buff', () => {
    for (const cls of CLASS_IDS) {
      const w = worldWith(cls);
      for (const b of AMULET.buffs) if (b.kind === 'cost') expect(w.abilityCost(b.slot)).toBeGreaterThan(0);
    }
  });

  // Each buff against its ability, every class and every option that can sit in the slot.
  for (const cls of CLASS_IDS) {
    it(`${cls}: each buff shortens that slot's cooldown or cost, and no other slot's`, () => {
      const altSets: (string[] | undefined)[] = [undefined, ALT_OPTIONS[cls].map((a) => a.id)];
      for (const alts of altSets) {
        const base = worldWith(cls, undefined, alts);
        for (const b of AMULET.buffs) {
          const buff = { ...b, pct: 12 };
          const w = worldWith(cls, buff, alts);
          for (let s = 0; s < 4; s++) {
            const cd0 = base.abilityCooldown(s);
            const cost0 = base.abilityCost(s);
            if (s === b.slot && b.kind === 'cd') expect(w.abilityCooldown(s)).toBeCloseTo(cd0 * 0.88, 6);
            else expect(w.abilityCooldown(s)).toBeCloseTo(cd0, 6);
            if (s === b.slot && b.kind === 'cost') {
              expect(w.abilityCost(s)).toBe(Math.round(cost0 * 0.88));
              expect(w.abilityCost(s)).toBeLessThan(cost0);
            } else expect(w.abilityCost(s)).toBe(cost0);
          }
        }
      }
    });
  }

  it('a cast pays the shorter cooldown and the lower cost', () => {
    for (const cls of CLASS_IDS) {
      for (const kind of ['cd', 'cost'] as const) {
        const w = worldWith(cls, { slot: 0, kind, pct: 15 });
        const ref = worldWith(cls);
        for (const x of [w, ref]) { x.player.heat = 100; x.player.gcd = 0; x.step({ x: 0, y: 0, cast: 0 }); }
        if (kind === 'cd') expect(w.player.cds[0]).toBeLessThan(ref.player.cds[0]);
        else expect(w.player.heat).toBeGreaterThan(ref.player.heat);
      }
    }
  });

  it('the worn amulet reaches the loadout; other slots do not', () => {
    const am = makeItem(new Rng(1), 'i77', 'trinket', 'epic', 30);
    const hat = makeItem(new Rng(1), 'i78', 'head', 'epic', 30);
    expect(loadoutFrom({}, [am, hat]).amulet).toEqual(amuletBuff(am));
    expect(loadoutFrom({}, [hat]).amulet).toBeUndefined();
  });

  it('a better buff scores higher', () => {
    const am = makeItem(new Rng(1), 'i77', 'trinket', 'legendary', 30);
    const lo = itemScore({ ...am, amulet: { slot: 0, kind: 'cd', pct: 10 } });
    const hi = itemScore({ ...am, amulet: { slot: 0, kind: 'cd', pct: 12 } });
    expect(hi - lo).toBeCloseTo(2 * AMULET.scorePerPct, 6);
  });

  it('Temper on an amulet rerolls the buff (seeded, in band, costs embers) and leaves the stats', () => {
    const h = newHero();
    h.embers = 100000;
    const am = makeItem(new Rng(1), 'i90', 'trinket', 'rare', 30);
    h.inventory.push(am);
    const stats = JSON.stringify(am.stats);
    expect(temperTarget(am)).toBeUndefined();
    expect(canTemper(h, am).ok).toBe(true);
    expect(temperItem(h, am.id)).toBeNull();
    const kinds = new Set<string>();
    for (let k = 0; k < 40; k++) {
      const e0 = h.embers;
      const r = temperAmulet(h, am.id)!;
      expect(r.to).toEqual(am.amulet);
      expect(am.amulet!.pct).toBeGreaterThanOrEqual(AMULET.pct.rare![0]);
      expect(am.amulet!.pct).toBeLessThanOrEqual(AMULET.pct.rare![1]);
      expect(h.embers).toBeLessThan(e0);
      kinds.add(`${am.amulet!.slot}${am.amulet!.kind}`);
    }
    expect(kinds.size).toBeGreaterThan(3);
    expect(JSON.stringify(am.stats)).toBe(stats);
    // Same hero state, same reroll (a server can check it).
    const h2 = newHero();
    h2.embers = 100000;
    const am2 = makeItem(new Rng(1), 'i90', 'trinket', 'rare', 30);
    h2.inventory.push(am2);
    const a = temperAmulet(h2, am2.id)!.to;
    const h3 = newHero();
    h3.embers = 100000;
    const am3 = makeItem(new Rng(1), 'i90', 'trinket', 'rare', 30);
    h3.inventory.push(am3);
    expect(temperAmulet(h3, am3.id)!.to).toEqual(a);
  });

  it('an amulet found before L4 has no buff (old saves fight as before) until a Temper rolls one', () => {
    const h = newHero();
    h.embers = 100000;
    const am = makeItem(new Rng(1), 'i91', 'trinket', 'epic', 30);
    delete am.amulet;
    h.inventory.push(am);
    expect(amuletBuff(am)).toBeUndefined();
    expect(loadoutFrom({}, [am]).amulet).toBeUndefined();
    const r = temperAmulet(h, am.id)!;
    expect(r.from).toBeUndefined();
    expect(amuletBuff(am)).toEqual(r.to);
    expect(r.to.pct).toBeGreaterThanOrEqual(AMULET.pct.epic![0]);
  });

  it('a Treasure amulet carries a buff too', () => {
    let n = 0;
    for (let k = 0; k < 400 && !n; k++) {
      const it = makeItem(new Rng(k), `i${k}`, 'trinket', 'legendary', 30, 'emberwright', 'foundry');
      if (it.treasure && it.slot === 'trinket') { expect(amuletBuff(it)).toBeDefined(); n++; }
    }
    expect(n).toBe(1);
  });

  it('the line names the skill when known', () => {
    expect(amuletLine({ slot: 0, kind: 'cd', pct: 8 }, 'Rim Smash')).toBe('Rim Smash (Q) is ready 8% sooner.');
    expect(amuletLine({ slot: 2, kind: 'cost', pct: 12 })).toBe('Your R skill costs 12% less.');
  });
});
