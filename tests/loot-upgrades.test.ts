import { describe, expect, it } from 'vitest';
import { betterGear, equip, equipBest, gearScore, gearUpgrades, itemScore, lootUpgrades, makeItem, newHero } from '../sim/hero';
import { gearIfEquipped } from '../sim/progressline';
import { Rng } from '../sim/rng';

/** A hero wearing a mid ring and head piece; the run's loot is pushed to the bag as applyRun does. */
function setup() {
  const h = newHero();
  const rng = new Rng(7);
  h.inventory = [];
  h.equipped = {};
  const ring = makeItem(rng, 'ring', 'ring', 'rare', 20);
  const head = makeItem(rng, 'head', 'head', 'rare', 20);
  h.inventory.push(ring, head);
  h.equipped.ring = ring.id;
  h.equipped.head = head.id;
  return { h, rng };
}

describe("the end screen's Equip upgrade", () => {
  it('offers nothing when no new piece beats what you wear', () => {
    const { h, rng } = setup();
    const weak = makeItem(rng, 'weak', 'ring', 'common', 1);
    h.inventory.push(weak);
    expect(lootUpgrades(h, [weak])).toEqual([]);
  });

  it('offers a better piece with its gear score gain, and an item for an empty slot', () => {
    const { h, rng } = setup();
    const better = makeItem(rng, 'better', 'ring', 'epic', 60);
    const chest = makeItem(rng, 'chest', 'chest', 'common', 1);
    h.inventory.push(better, chest);
    const ups = lootUpgrades(h, [better, chest]);
    expect(ups.map((u) => u.item.id).sort()).toEqual(['better', 'chest']);
    const ring = h.inventory.find((i) => i.id === 'ring')!;
    expect(ups.find((u) => u.item.id === 'better')!.gain).toBeCloseTo(itemScore(better) - itemScore(ring));
  });

  it('picks the best of two new pieces for one slot, and skips one already worn', () => {
    const { h, rng } = setup();
    const a = makeItem(rng, 'a', 'ring', 'rare', 40);
    const b = makeItem(rng, 'b', 'ring', 'epic', 60);
    h.inventory.push(a, b);
    const ups = lootUpgrades(h, [a, b]);
    expect(ups).toHaveLength(1);
    expect(ups[0].item.id).toBe(itemScore(a) > itemScore(b) ? 'a' : 'b');
    equip(h, ups[0].item.id);
    expect(lootUpgrades(h, [a, b])).toEqual([]);
  });

  it('ignores loot no longer in the bag (salvaged before the tap)', () => {
    const { h, rng } = setup();
    const gone = makeItem(rng, 'gone', 'ring', 'epic', 60);
    expect(lootUpgrades(h, [gone])).toEqual([]);
  });
});

describe("Bags' Equip best", () => {
  it('wears the highest gear-score piece in every slot that beats what is worn, and fills empty slots', () => {
    const { h, rng } = setup();
    const a = makeItem(rng, 'a', 'ring', 'rare', 40);
    const b = makeItem(rng, 'b', 'ring', 'epic', 60);
    const weak = makeItem(rng, 'weak', 'head', 'common', 1);
    const chest = makeItem(rng, 'chest', 'chest', 'common', 1);
    h.inventory.push(a, b, weak, chest);
    const head = h.equipped.head;
    const ringBest = itemScore(a) > itemScore(b) ? 'a' : 'b';
    const before = h.inventory.filter((i) => Object.values(h.equipped).includes(i.id)).reduce((s, i) => s + itemScore(i), 0);
    const r = equipBest(h);
    expect(h.equipped.ring).toBe(ringBest);
    expect(h.equipped.chest).toBe('chest');
    expect(h.equipped.head).toBe(head);
    const after = h.inventory.filter((i) => Object.values(h.equipped).includes(i.id)).reduce((s, i) => s + itemScore(i), 0);
    expect(r.gain).toBeCloseTo(after - before);
    expect(r.items.map((i) => i.id).sort()).toEqual([ringBest, 'chest'].sort());
    // A second tap has nothing left to do.
    expect(equipBest(h).items).toEqual([]);
  });
});

describe("the end screen's Equip upgrade never lowers gear score (batch 14 fix 7a)", () => {
  /** A hero wearing a full set at item level 30, so gear score is 30.0 until something changes. */
  function full() {
    const h = newHero();
    const rng = new Rng(11);
    h.inventory = [];
    h.equipped = {};
    for (const s of ['weapon', 'head', 'chest', 'hands', 'ring', 'trinket'] as const) {
      const it = makeItem(rng, `w-${s}`, s, 'common', 30);
      h.inventory.push(it);
      h.equipped[s] = it.id;
    }
    return { h, rng };
  }

  it('drops a piece that scores higher but sits at a lower item level (the panel\'s "gear -0.3")', () => {
    const { h, rng } = full();
    const low = makeItem(rng, 'low', 'ring', 'legendary', 28);
    h.inventory.push(low);
    expect(itemScore(low)).toBeGreaterThan(itemScore(h.inventory.find((i) => i.id === 'w-ring')!));
    expect(lootUpgrades(h, [low]).map((u) => u.item.id)).toEqual(['low']);
    expect(gearUpgrades(h, [low])).toEqual([]);
    expect(gearIfEquipped(h, [low])).toBe(gearScore(h));
  });

  it('keeps a piece that raises both, and the gear it would give is higher', () => {
    const { h, rng } = full();
    const up = makeItem(rng, 'up', 'ring', 'legendary', 40);
    const low = makeItem(rng, 'low', 'head', 'legendary', 28);
    h.inventory.push(up, low);
    expect(gearUpgrades(h, [up, low]).map((u) => u.item.id)).toEqual(['up']);
    expect(gearIfEquipped(h, [up, low])).toBeGreaterThan(gearScore(h));
  });

  it('fills an empty slot only when the piece is above the average it joins', () => {
    const { h, rng } = full();
    delete h.equipped.trinket;
    const under = makeItem(rng, 'under', 'trinket', 'rare', 20);
    const over = makeItem(rng, 'over', 'trinket', 'rare', 35);
    h.inventory.push(under);
    expect(gearUpgrades(h, [under])).toEqual([]);
    h.inventory.push(over);
    expect(gearUpgrades(h, [under, over]).map((u) => u.item.id)).toEqual(['over']);
  });

  it('never offers a set whose gear score is not higher, over many random runs', () => {
    const rng = new Rng(3);
    const rar = ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const;
    const slots = ['weapon', 'head', 'chest', 'hands', 'ring', 'trinket'] as const;
    for (let n = 0; n < 300; n++) {
      const h = newHero();
      h.inventory = [];
      h.equipped = {};
      for (const s of slots) {
        if (rng.next() < 0.2) continue;
        const it = makeItem(rng, `w${n}-${s}`, s, rar[Math.floor(rng.next() * 5)], 20 + Math.floor(rng.next() * 20));
        h.inventory.push(it);
        h.equipped[s] = it.id;
      }
      const loot = [0, 1, 2].map((k) => makeItem(rng, `l${n}-${k}`, slots[Math.floor(rng.next() * 6)], rar[Math.floor(rng.next() * 5)], 18 + Math.floor(rng.next() * 24)));
      h.inventory.push(...loot);
      const ups = betterGear(h, loot);
      if (ups.length) expect(gearIfEquipped(h, loot)).toBeGreaterThan(gearScore(h));
      else expect(gearIfEquipped(h, loot)).toBe(gearScore(h));
    }
  });
});
