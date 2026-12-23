// Batch 16 step 5zzzo (docs/design/loot-chase.md section 32): a "better roll" is better for the hero who holds it, and
// its line names what rose and what fell.
import { describe, expect, it } from 'vitest';
import { addMoves, betterRoll, critRoom, makeItem, newHero, rankUpTreasures, rollWords, treasureLine, type HeroProfile, type RunRewards, type TreasureNote } from '../sim/hero';
import { chestPick } from '../client/winflow';
import { World } from '../sim/world';
import { Rng } from '../sim/rng';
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
    // Attack speed up as well: a roll must raise more stats than it lowers (step 5zzzzr).
    const copy = tongs('i9', 55, more(20, 120).map((s) => (s.stat === 'haste' ? { ...s, value: 25 } : s)));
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
    expect(rollWords(n, true)).toBe('+12.5% move speed, +1.0% damage, -6.3% attack speed, -13 health, -48.9% pickup range');
    // Short: every fall, and one more rise than falls.
    const up = [{ stat: 'swiftness' as const, by: 12.5 }, { stat: 'vitality' as const, by: 45 }, { stat: 'power' as const, by: 7.8 }];
    expect(rollWords({ moves: [...up, { stat: 'haste', by: -6.3 }] }, true)).toBe('+12.5% move speed, +45 health, -6.3% attack speed');
    expect(rollWords({ moves: up }, true)).toBe('+12.5% move speed');
    expect(addMoves(n.moves, [{ stat: 'haste', by: 6.3 }, { stat: 'vitality', by: 20 }]).map((m) => `${m.stat} ${m.by}`)).toEqual(['swiftness 12.5', 'vitality 7', 'power 1', 'reach -48.9']);
  });

  // Batch 16 step 5zzzzr: three panels' veterans read "better roll" on this weapon as a downgrade. The rolls they got:
  it('never takes a roll that lowers as many stats as it raises, or more', () => {
    const tongs54 = () => tongs('i1', 54, [{ stat: 'power', value: 56.6 }, { stat: 'vitality', value: 136.8 }, { stat: 'crit', value: 13 }, { stat: 'reach', value: 48.9 }, { stat: 'haste', value: 24.3 }]);
    const copyOf = (vit: number, crit: number, haste: number, swift: number, ilvl = 54): Item =>
      tongs('i9', ilvl, [{ stat: 'power', value: ilvl === 54 ? 56.6 : 57.6 }, { stat: 'vitality', value: vit }, { stat: 'crit', value: crit }, { stat: 'haste', value: haste }, { stat: 'swiftness', value: swift }]);
    // 5zzzzm: "+12.4% move speed, -9.0% attack speed, -13 health, -48.9% pickup range"; 5zzzzb: "+11.0% move speed, +1 health,
    // -6.1% attack speed, -48.9% pickup range".
    for (const copy of [copyOf(123.8, 19.2, 15.3, 12.4), copyOf(138, 21, 18.2, 11)]) {
      const held = tongs54();
      const h = hero(115, held);
      const had = structuredClone(held.stats);
      h.inventory.push(copy);
      const [note] = rankUpTreasures(h, [copy]);
      expect(note.roll).toBeUndefined();
      expect(held.stats).toEqual(had);
    }
    // A higher copy brings its level, but not such a roll: the held one is raised, and nothing falls.
    const held = tongs54();
    const h = hero(115, held);
    const higher = copyOf(125, 19.2, 15.3, 14, 55);
    h.inventory.push(higher);
    const [note] = rankUpTreasures(h, [higher]);
    expect(note.ilvl).toEqual([54, 55]);
    expect(held.stats.find((s) => s.stat === 'reach')!.value).toBeGreaterThanOrEqual(48.9);
    expect(note.moves!.every((m) => m.by > 0)).toBe(true);
    // Every roll that is taken, over many copies, raises more stats than it lowers.
    let taken = 0;
    for (let s = 1; s <= 400; s++) {
      const r = betterRoll(makeItem(new Rng(s * 7919), 'i9', 'weapon', 'mythic', 54, 'emberwright', 'kiln', TREASURES.stokersLastTongs), tongs54(), hero(115, tongs54()));
      if (!r) continue;
      taken++;
      const words = rollWords(r, true).split(', ');
      expect(words.filter((x) => x[0] === '+').length).toBeGreaterThan(words.filter((x) => x[0] === '-').length);
    }
    expect(taken).toBeGreaterThan(0);
  });

  // Batch 16 step 5zzzze (5zzzzb veteran): the chest said "+11.0% move speed, -6.1% attack speed" and left -48.9% pickup
  // range to "More about this delve".
  it('the chest names every stat a roll lowers, whichever line tells it', () => {
    const held = tongs('i1', 54, [{ stat: 'power', value: 56.6 }, { stat: 'vitality', value: 137 }, { stat: 'crit', value: 13 }, { stat: 'reach', value: 48.9 }, { stat: 'haste', value: 24.3 }]);
    const h = hero(115, held);
    const copy = tongs('i9', 54, [{ stat: 'power', value: 56.6 }, { stat: 'vitality', value: 182 }, { stat: 'crit', value: 21 }, { stat: 'haste', value: 24.3 }, { stat: 'swiftness', value: 11 }]);
    h.inventory.push(copy);
    const [note] = rankUpTreasures(h, [copy]);
    const run = (treasures: TreasureNote[]) => chestPick({ items: [], treasures, embersGained: 0, heroXp: 0, levelsGained: 0 } as unknown as RunRewards, h);
    const lead = run([note]);
    expect(lead.up).toBe('Better roll: +11.0% move speed, +45 health, -48.9% pickup range');
    // Under a worn piece whose item level rose.
    const amulet: Item = { id: 'i3', slot: 'trinket', rarity: 'epic', ilvl: 54, name: "The Heir's Prism", stats: [{ stat: 'power', value: 55 }], treasure: 'heirsPrism', ...TREASURES.heirsPrism.rule, rank: 3 };
    h.inventory.push(amulet);
    h.equipped.trinket = 'i3';
    const both = run([note, { treasure: 'heirsPrism', rank: 3, ilvl: [53, 54] }]);
    expect(both.up).toBe('Your amulet goes up: iLvl 53 to 54');
    expect(both.also).toBe('Also up: your weapon, better roll (+11.0% move speed, +45 health, -48.9% pickup range)');
  });

  // Batch 16 step 5zzzzj (veteran: "took a better copy: iLvl 53 to 54" while crit fell from 127.9% to 111.0%).
  it('a higher copy that brings its own roll names what fell, and only then', () => {
    const held = tongs('i1', 54, [{ stat: 'power', value: 56.6 }, { stat: 'vitality', value: 40 }, { stat: 'haste', value: 10 }]);
    const h = hero(20, held);
    const copy = tongs('i9', 55, [{ stat: 'power', value: 57.6 }, { stat: 'vitality', value: 40 }, { stat: 'swiftness', value: 20 }]);
    h.inventory.push(copy);
    const [note] = rankUpTreasures(h, [copy]);
    expect(note.moves).toEqual([{ stat: 'swiftness', by: 20 }, { stat: 'power', by: 1 }, { stat: 'haste', by: -10 }]);
    expect(treasureLine(note, h)).toMatch(/^Your Stoker's Last Tongs took a better copy: iLvl 54 to 55 \(\+20\.0% move speed, \+1\.0% damage, -10\.0% attack speed\), \+\d+ embers\.$/);
    const p = chestPick({ items: [], treasures: [note], embersGained: 0, heroXp: 0, levelsGained: 0 } as unknown as RunRewards, h);
    expect(p.up).toBe('Your weapon goes up: iLvl 54 to 55 (+20.0% move speed, +1.0% damage, -10.0% attack speed)');
    expect(p.longRoll).toBe(true);
    // The held roll kept and raised: nothing fell, so the item level says it all.
    const same = tongs('i10', 56, [{ stat: 'power', value: 58.6 }]);
    h.inventory.push(same);
    const [n2] = rankUpTreasures(h, [same]);
    expect(treasureLine(n2, h)).toMatch(/iLvl 55 to 56, \+\d+ embers\.$/);
  });

  // Batch 16 step 5zzzzj (small phone: "Bed Warmer ▲ +5" while max health went 259 to 238).
  it('a piece the run puts on carries the max health it cost', () => {
    const coat = (id: string, stats: Item['stats']): Item => ({ id, slot: 'chest', rarity: 'rare', ilvl: 10, name: id, stats });
    const w = new World({ seed: 1, dungeon: 'kiln', tier: 2, cls: 'emberwright', gear: [coat('old', [{ stat: 'vitality', value: 21 }])] });
    const wear = (it: Item) => { const n = w.events.length; (w as unknown as { pickUp(i: Item): void }).pickUp(it); return w.events[n] as { equipped: boolean; hpLoss?: number }; };
    const hp = w.player.maxHp;
    expect(wear(coat('new', [{ stat: 'power', value: 60 }]))).toMatchObject({ equipped: true, hpLoss: 21 });
    expect(w.player.maxHp).toBe(hp - 21);
    expect(wear(coat('newer', [{ stat: 'power', value: 60 }, { stat: 'vitality', value: 30 }])).hpLoss).toBeUndefined();
  });

  it('the chest names the piece before the health it cost', () => {
    const h = hero(20, tongs('i1', 54, was()));
    const on = (id: string, slot: Item['slot'], rarity: Item['rarity']): Item => ({ id, slot, rarity, ilvl: 20, name: id, stats: [] });
    const items = [on('Bed Warmer', 'chest', 'rare'), on('Hood', 'head', 'epic'), on('Ring', 'ring', 'legendary')];
    h.inventory.push(...items);
    for (const it of items) h.equipped[it.slot] = it.id;
    const p = chestPick({ items, embersGained: 0, heroXp: 0, levelsGained: 0, wornHp: { from: 60, to: 41, by: 'Bed Warmer' } } as unknown as RunRewards, h);
    expect(p.name).toBe('Ring');
    expect(p.hp).toMatch(/^Bed Warmer, put on mid-run: max health \d+ to \d+$/);
  });
});
