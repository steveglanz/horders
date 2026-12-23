// Batch 16 step 5zzzo (docs/design/loot-chase.md section 32): a "better roll" is better for the hero who holds it, and
// its line names what rose and what fell.
import { describe, expect, it } from 'vitest';
import { addMoves, betterRoll, critRoom, newHero, rankUpTreasures, rollWords, treasureLine, type HeroProfile, type RunRewards, type TreasureNote } from '../sim/hero';
import { chestPick } from '../client/winflow';
import { TREASURES, type Item } from '../sim/content/items';

const tongs = (id: string, ilvl: number, stats: Item['stats']): Item =>
  ({ id, slot: 'weapon', rarity: 'mythic', ilvl, name: "The Stoker's Last Tongs", stats, treasure: 'stokersLastTongs', ...TREASURES.stokersLastTongs.rule, rank: 3 });
/** The 5zzzm veteran's weapon at iLvl 55, and gloves that give `crit`. */
const hero = (crit: number, held: Item): HeroProfile => {
  const h = newHero();
  h.inventory.push(held, { id: 'i2', slot: 'hands', rarity: 'epic', ilvl: 50, name: 'Gloves', stats: [{ stat: 'crit', value: crit }] });
  h.equipped = { weapon: held.id, hands: 'i2' };
  h.nextItemId = 10;
  return h;
};
const was = (): Item['stats'] => [{ stat: 'power', value: 57.6 }, { stat: 'vitality', value: 139 }, { stat: 'crit', value: 5 }, { stat: 'haste', value: 24.7 }];
const more = (crit: number, vit: number): Item['stats'] => [{ stat: 'power', value: 57.6 }, { stat: 'vitality', value: vit }, { stat: 'crit', value: crit }, { stat: 'haste', value: 24.7 }];

describe('5zzzo a better roll is better for its hero', () => {
  it('counts crit only up to 100%', () => {
    const held = tongs('i1', 55, was());
    const copy = tongs('i9', 55, more(20, 120));
    // Crit still counts for a hero at 25%...
    expect(betterRoll(copy, held, hero(20, held))).toBeDefined();
    // ...and for one who always crits the same copy only costs health.
    expect(critRoom(hero(95, held), held)).toBe(0);
    expect(betterRoll(copy, held, hero(95, held))).toBeUndefined();
    // With 10 points of room, 10 of its 20 count.
    const part = betterRoll(tongs('i9', 55, more(20, 139)), held, hero(85, held));
    expect(part?.moves).toEqual([{ stat: 'crit', by: 5 }]);
  });

  it('takes a roll that only gives up crit that did nothing, and does not call that a fall', () => {
    const held = tongs('i1', 55, more(20, 139));
    const r = betterRoll(tongs('i9', 55, more(5, 160)), held, hero(95, held));
    expect(r?.moves).toEqual([{ stat: 'vitality', by: 21 }]);
  });

  it('a higher copy never swaps in a roll that is only better by crit past 100%', () => {
    const held = tongs('i1', 54, was());
    const h = hero(95, held);
    const copy = tongs('i9', 55, more(30, 100));
    h.inventory.push(copy);
    rankUpTreasures(h, [copy]);
    expect(held.ilvl).toBe(55);
    expect(held.stats.find((s) => s.stat === 'vitality')!.value).toBeGreaterThan(139);
  });

  it('says what rose and what fell', () => {
    const n = { treasure: 'stokersLastTongs' as const, rank: 3, roll: 11, moves: [{ stat: 'swiftness' as const, by: 12.5 }, { stat: 'power' as const, by: 1 }, { stat: 'haste' as const, by: -6.3 }, { stat: 'vitality' as const, by: -13 }, { stat: 'reach' as const, by: -48.9 }] };
    expect(treasureLine(n)).toBe("Your Stoker's Last Tongs took a better roll: +12.5% move speed, +1.0% damage, -6.3% attack speed, -13 health, -48.9% pickup range.");
    expect(rollWords(n, true)).toBe('+12.5% move speed, -6.3% attack speed, -13 health, -48.9% pickup range');
    expect(addMoves(n.moves, [{ stat: 'haste', by: 6.3 }, { stat: 'vitality', by: 20 }]).map((m) => `${m.stat} ${m.by}`)).toEqual(['swiftness 12.5', 'vitality 7', 'power 1', 'reach -48.9']);
  });

  // Batch 16 step 5zzzze (5zzzzb veteran): the chest said "+11.0% move speed, -6.1% attack speed" and left -48.9% pickup
  // range to "More about this delve".
  it('the chest names every stat a roll lowers, whichever line tells it', () => {
    const held = tongs('i1', 54, [{ stat: 'power', value: 56.6 }, { stat: 'vitality', value: 137 }, { stat: 'crit', value: 13 }, { stat: 'reach', value: 48.9 }, { stat: 'haste', value: 24.3 }]);
    const h = hero(115, held);
    const copy = tongs('i9', 54, [{ stat: 'power', value: 56.6 }, { stat: 'vitality', value: 138 }, { stat: 'crit', value: 21 }, { stat: 'haste', value: 18.2 }, { stat: 'swiftness', value: 11 }]);
    h.inventory.push(copy);
    const [note] = rankUpTreasures(h, [copy]);
    const run = (treasures: TreasureNote[]) => chestPick({ items: [], treasures, embersGained: 0, heroXp: 0, levelsGained: 0 } as unknown as RunRewards, h);
    const lead = run([note]);
    expect(lead.up).toBe('Better roll: +11.0% move speed, -6.1% attack speed, -48.9% pickup range');
    expect(lead.longRoll).toBe(true);
    // Under a worn piece whose item level rose.
    const amulet: Item = { id: 'i3', slot: 'trinket', rarity: 'epic', ilvl: 54, name: "The Heir's Prism", stats: [{ stat: 'power', value: 55 }], treasure: 'heirsPrism', ...TREASURES.heirsPrism.rule, rank: 3 };
    h.inventory.push(amulet);
    h.equipped.trinket = 'i3';
    const both = run([note, { treasure: 'heirsPrism', rank: 3, ilvl: [53, 54] }]);
    expect(both.up).toBe('Your amulet goes up: iLvl 53 to 54');
    expect(both.also).toBe('Also up: your weapon, better roll (+11.0% move speed, -6.1% attack speed, -48.9% pickup range)');
  });
});
