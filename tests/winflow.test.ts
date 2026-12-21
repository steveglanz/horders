import { describe, expect, it } from 'vitest';
import { chestPick, moreLine, rampOf, shade, CHEST_WORD, ICONS, LETTERS, wordWidth, ART_W, SLOT_WORD } from '../client/winflow';
import { equip, newHero, type RunRewards } from '../sim/hero';
import { SLOTS, type Item } from '../sim/content/items';

const item = (id: string, slot: Item['slot'], rarity: Item['rarity'], ilvl: number, extra: Partial<Item> = {}): Item =>
  ({ id, slot, rarity, ilvl, name: `Piece ${id}`, stats: [{ stat: 'power', value: ilvl }], ...extra });
const rewards = (items: Item[], more: Partial<RunRewards> = {}): RunRewards => ({ heroXp: 10, items, levelsGained: 0, embersGained: 30, ...more });

describe('win screen chest (hand-crafted UI step 1)', () => {
  it('shows the piece that improves what you wear before a rarer one that does not', () => {
    const hero = newHero();
    const worn = item('w1', 'ring', 'epic', 20);
    hero.inventory.push(worn);
    equip(hero, 'w1');
    const better = item('n1', 'hands', 'common', 25);
    const rarer = item('n2', 'ring', 'rare', 5);
    hero.inventory.push(better, rarer);
    const p = chestPick(rewards([rarer, better]), hero);
    expect(p.name).toBe('Piece n1');
    expect(p.kind).toBe('Common gloves');
    expect(p.up).toBe('Fills your empty gloves slot: iLvl 25');
    expect(p.wear).toBe(1);
    expect(p.more).toBe(1);
  });

  it('says when the worn piece is better, and offers no Wear button', () => {
    const hero = newHero();
    hero.inventory.push(item('w1', 'ring', 'epic', 20));
    equip(hero, 'w1');
    const drop = item('n1', 'ring', 'uncommon', 4);
    hero.inventory.push(drop);
    const p = chestPick(rewards([drop]), hero);
    expect(p.heading).toBe('UNCOMMON');
    expect(p.up).toBe('The ring you wear is better');
    expect(p.wear).toBeUndefined();
  });

  it('puts a Treasure first and calls it one', () => {
    const hero = newHero();
    const plain = item('n1', 'head', 'epic', 9);
    const t = item('n2', 'ring', 'rare', 4, { treasure: 'tastersRing' as Item['treasure'] });
    hero.inventory.push(plain, t);
    const p = chestPick(rewards([plain, t]), hero);
    expect(p.heading).toBe('TREASURE');
    expect(p.kind).toBe('Treasure ring');
  });

  it('a Treasure copy that raised yours says how far', () => {
    const p = chestPick(rewards([], { treasures: [{ treasure: 'tastersRing' as never, rank: 1, ilvl: [4, 5] }] }), newHero());
    expect(p.heading).toBe('TREASURE');
    expect(p.up).toBe('Your ring goes up: iLvl 4 to 5');
  });

  it('an empty chest holds the embers', () => {
    const p = chestPick(rewards([]), newHero());
    expect(p.heading).toBe('EMBERS');
    expect(p.name).toBe('30 embers');
    expect(p.icon).toBe('flame');
  });

  it('every heading it can show is hand-lettered and fits the art', () => {
    for (const w of ['VICTORY', 'TREASURE', 'EMBERS', 'COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY', 'MYTHIC']) {
      for (const ch of w) expect(LETTERS[ch], `${w}: ${ch}`).toBeDefined();
      expect(wordWidth(w) + 4).toBeLessThanOrEqual(ART_W);
    }
  });

  it('every slot has a word and a rising icon, each icon one width per row', () => {
    for (const s of SLOTS) {
      expect(SLOT_WORD[s]).toBeTruthy();
      expect(ICONS[s], s).toBeDefined();
    }
    for (const [n, rows] of Object.entries(ICONS)) expect(new Set(rows.map((r) => r.length)).size, n).toBe(1);
  });

  it('shows a piece from the chest, not one a foe dropped, and counts the foes\' pieces apart', () => {
    const hero = newHero();
    const fromFoe = item('f1', 'hands', 'rare', 30);
    const inChest = item('c1', 'ring', 'uncommon', 4);
    const inChest2 = item('c2', 'head', 'common', 3);
    hero.inventory.push(fromFoe, inChest, inChest2);
    const p = chestPick(rewards([fromFoe, inChest, inChest2], { chest: { kind: 'wooden', items: [inChest, inChest2] } }), hero);
    expect(p.name).toBe('Piece c1');
    expect(p.more).toBe(2);
    expect(p.foes).toBe(1);
    expect(moreLine(p)).toBe('Also in your Bags: 1 more from the chest, 1 found on foes');
  });

  it('the more line says nothing when the chest held one piece and foes none', () => {
    const p = chestPick(rewards([item('c1', 'ring', 'rare', 4)]), newHero());
    expect(moreLine(p)).toBe('');
  });

  it('every closed chest word is hand-lettered and fits the art', () => {
    for (const w of Object.values(CHEST_WORD)) {
      for (const ch of w.replace(/ /g, '')) expect(LETTERS[ch], `${w}: ${ch}`).toBeDefined();
      expect(wordWidth(w) + 4).toBeLessThanOrEqual(ART_W);
    }
  });

  it('a rarity ramp runs light to dark', () => {
    expect(shade('#808080', 1)).toBe('#ffffff');
    expect(shade('#808080', -1)).toBe('#000000');
    const r = rampOf('#c77dff');
    expect(r).toHaveLength(9);
    expect(r[3]).toBe('#c77dff');
  });
});
