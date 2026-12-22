// Batch L step L2 (docs/design/loot-chase.md 2b and 2d, roadmap batch L): the chest's first piece is aimed at a slot
// where its rarity beats what you wear, and a new piece takes over the Forge levels of the one it replaces.
import { describe, expect, it } from 'vitest';
import { CHEST } from '../sim/content/chests';
import { RARITIES, SLOTS, type Item, type Rarity, type Slot } from '../sim/content/items';
import { equip, gearUpgrades, itemScore, lootUpgrades, makeItem, newHero, rollLoot, type HeroProfile } from '../sim/hero';
import { asWorn, forgeCarry, maxForgeLevel, upgradeItem } from '../sim/forge';
import { gearIfEquipped } from '../sim/progressline';
import { Rng } from '../sim/rng';
import type { RunSummary } from '../sim/world';

const win = (tier: number, more: Partial<RunSummary> = {}): RunSummary =>
  ({ victory: true, tier, time: 300, kills: 200, level: 10, damageDealt: 50000, talents: {}, fightsCleared: 5, dungeon: 'kiln', ...more });

let nextId = 9000;
function give(h: HeroProfile, slot: Slot, rarity: Rarity, ilvl: number, wear = true): Item {
  const it = makeItem(new Rng(nextId), `i${nextId++}`, slot, rarity, ilvl, h.cls);
  h.inventory.push(it);
  if (wear) h.equipped[slot] = it.id;
  return it;
}

describe('the first chest piece is aimed (loot-chase.md 2b)', () => {
  it('lands where its rarity beats what you wear about CHEST.aim of the time, more than an unaimed roll would', () => {
    // Worn: Mythic in every slot but head and chest (Uncommon), so an unaimed first piece beats the worn one 2 in 6.
    const h = newHero();
    h.level = 12;
    h.maxTier = 10;
    for (const sl of SLOTS) give(h, sl, sl === 'head' || sl === 'chest' ? 'uncommon' : 'mythic', 20);
    let beat = 0, n = 0;
    for (let seed = 1; seed <= 2000; seed++) {
      // Tier 10 outside a Treasure place, so the slot rolled is the slot it lands in.
      const { items } = rollLoot(seed, win(10, { dungeon: undefined }), h, true);
      const first = items[0];
      const worn = h.inventory.find((i) => i.id === h.equipped[first.slot])!;
      n++;
      if (RARITIES.indexOf(first.rarity) > RARITIES.indexOf(worn.rarity)) beat++;
    }
    // Only a Rare or better can beat Uncommon (about 2 in 3 first pieces at tier 10). Of those, aimed: 0.6 + 0.4 x 2/6
    // = 0.73, so about 0.49 in all; unaimed it would be 2/6 of 2/3 = 0.22.
    expect(beat / n).toBeGreaterThan(0.42);
    expect(beat / n).toBeLessThan(0.56);
    expect(CHEST.aim).toBe(0.6);
  });

  it('aims a Treasure by the slot it ends in, in a place with Treasures', () => {
    const h = newHero();
    h.level = 12;
    h.maxTier = 16;
    for (const sl of SLOTS) give(h, sl, sl === 'hands' ? 'rare' : 'mythic', 30);
    let epicFirst = 0, inChest = 0;
    for (let seed = 1; seed <= 4000; seed++) {
      const { items } = rollLoot(seed, win(15, { forkHard: true, jar: 'cracked' }), h, true);
      const first = items[0];
      if (RARITIES.indexOf(first.rarity) < RARITIES.indexOf('epic') || RARITIES.indexOf(first.rarity) >= RARITIES.indexOf('mythic')) continue;
      epicFirst++;
      if (first.slot === 'hands') inChest++;
    }
    expect(epicFirst).toBeGreaterThan(200);
    // Only hands is beaten by an Epic or Legendary. A Kiln Treasure for this class is a ring, hands or weapon, picked
    // from the rolled slot and the id; aimed, it is sent to a rolled slot that ends in hands (unaimed about 1 in 3).
    expect(inChest / epicFirst).toBeGreaterThan(0.6);
  });

  it('stays the same for the same seed and hero', () => {
    const h = newHero();
    give(h, 'weapon', 'rare', 5);
    expect(rollLoot(11, win(8), h, true)).toEqual(rollLoot(11, win(8), h, true));
  });
});

describe('Forge levels move to the new piece (loot-chase.md 2d)', () => {
  const forgedHero = () => {
    const h = newHero();
    h.level = 10;
    h.maxTier = 7;
    h.embers = 1e6;
    const old = give(h, 'hands', 'rare', 14);
    for (let k = 0; k < 3; k++) expect(upgradeItem(h, old.id)).toBe(true);
    return { h, old };
  };

  it('Upgrade counts its levels on the piece', () => {
    const { old } = forgedHero();
    expect(old.forged).toBe(3);
    expect(old.ilvl).toBe(17);
  });

  it('a new piece put on takes the old one\'s Forge levels, stats raised as an Upgrade would', () => {
    const { h, old } = forgedHero();
    const neu = give(h, 'hands', 'epic', 13, false);
    const twin = makeItem(new Rng(1), 'x', 'hands', 'epic', 13);
    twin.stats = neu.stats.map((s) => ({ ...s }));
    for (let k = 0; k < 3; k++) expect(upgradeItem({ ...h, inventory: [twin], embers: 1e6 }, 'x')).toBe(true);
    expect(forgeCarry(h, neu)).toBe(3);
    const preview = asWorn(h, neu);
    expect(preview.ilvl).toBe(16);
    expect(neu.ilvl).toBe(13);
    equip(h, neu.id);
    expect(h.equipped.hands).toBe(neu.id);
    expect(neu.ilvl).toBe(16);
    expect(neu.forged).toBe(3);
    expect(neu.stats).toEqual(twin.stats);
    // The old piece keeps its own levels; wearing it again carries nothing (3 is not more than 3).
    expect(old.ilvl).toBe(17);
    expect(forgeCarry(h, old)).toBe(0);
  });

  it('keeps the higher of the two: a piece forged more carries nothing in', () => {
    const { h } = forgedHero();
    const neu = give(h, 'hands', 'rare', 12, false);
    neu.forged = 5;
    expect(forgeCarry(h, neu)).toBe(0);
  });

  it('never lifts a piece past the old piece, its own level or the Forge cap', () => {
    const { h, old } = forgedHero();
    const neu = give(h, 'hands', 'rare', 16, false);
    // Old is 17 with 3 levels; the cap is level 10 + tier 6 + 1 = 17. Top = max(16, 17, 17) = 17, so only 1 level.
    expect(maxForgeLevel(h)).toBe(17);
    expect(old.ilvl).toBe(17);
    expect(forgeCarry(h, neu)).toBe(1);
    equip(h, neu.id);
    expect(neu.ilvl).toBe(17);
  });

  it('a piece in an empty slot or already worn carries nothing', () => {
    const { h, old } = forgedHero();
    expect(forgeCarry(h, old)).toBe(0);
    const ring = give(h, 'ring', 'rare', 10, false);
    expect(forgeCarry(h, ring)).toBe(0);
  });

  it('upgrades are scored as worn: a drop just under a Forged piece is an upgrade once it carries the levels', () => {
    const { h, old } = forgedHero();
    // An Epic three levels under the Forged Rare: carried, it wears at 17 like the old one, with an extra bonus stat.
    const neu = give(h, 'hands', 'epic', 14, false);
    expect(asWorn(h, neu).ilvl).toBe(17);
    const ups = lootUpgrades(h, [neu]);
    expect(ups.map((u) => u.item.id)).toEqual([neu.id]);
    expect(ups[0].gain).toBeCloseTo(itemScore(asWorn(h, neu)) - itemScore(old), 6);
    // The end screen's gear line counts the carried item level too (17 -> 17 in hands, as the cap stops it at 17).
    const g = gearUpgrades(h, [neu]);
    expect(g.length).toBeLessThanOrEqual(1);
    expect(gearIfEquipped(h, [neu])).toBeGreaterThanOrEqual(17);
  });
});
