import { describe, expect, it } from 'vitest';
import { chestPick, moreLine, rampOf, shade, CHEST_WORD, ICONS, LETTERS, wordWidth, ART_W, SLOT_WORD } from '../client/winflow';
import { applyRun, equip, newHero, type RunRewards } from '../sim/hero';
import { heroSheet } from '../sim/statsheet';
import type { RunSummary } from '../sim/world';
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

  // Batch 16 step 5zzn (5zzl panel): the best find leads when the chest holds nothing you'd wear, and is named otherwise.
  const geared = () => {
    const hero = newHero();
    hero.inventory = SLOTS.map((s) => item(`w-${s}`, s, 'epic', 40));
    hero.equipped = {};
    for (const s of SLOTS) equip(hero, `w-${s}`);
    return hero;
  };

  // Batch 16 step 5zzzl: the chest's own piece is named, not only counted.
  it('a better piece found on a foe leads over a chest piece you would not wear, and says where it came from', () => {
    const hero = geared();
    const hood = item('f1', 'head', 'epic', 45, { name: "Cousin Fork's Hood" });
    const coat = item('c1', 'chest', 'rare', 30);
    hero.inventory.push(hood, coat);
    const p = chestPick(rewards([hood, coat], { chest: { kind: 'wooden', items: [coat] } }), hero);
    expect(p.name).toBe("Cousin Fork's Hood");
    expect(p.kind).toBe('Epic helm, found on a foe');
    expect(p.up).toBe('Better than your worn helm: iLvl 40 to 45');
    expect(p.wear).toBe(1);
    expect(p.wearSlot).toBeUndefined();
    expect(moreLine(p)).toBe('From the chest: Piece c1 (Rare chest piece)');
  });

  it('a find the run put on leads too, with what it replaced, and is never "in your Bags"', () => {
    const hero = geared();
    const ring = item('f1', 'ring', 'epic', 45);
    const cap = item('c1', 'head', 'rare', 30);
    hero.inventory.push(ring, cap);
    equip(hero, 'f1');
    const chest = { kind: 'wooden' as const, items: [cap] };
    const p = chestPick(rewards([ring, cap], { chest, wornInRun: [{ id: 'f1', from: 40 }] }), hero);
    expect(p.name).toBe('Piece f1');
    expect(p.up).toBe('You are wearing it: iLvl 40 to 45');
    expect(p.wear).toBeUndefined();
    expect(moreLine(p)).toBe('From the chest: Piece c1 (Rare helm)');
    const up = (from: number) => chestPick(rewards([ring, cap], { chest, wornInRun: [{ id: 'f1', from }] }), hero).up;
    expect(up(47)).toBe('You are wearing it: stronger stats, iLvl 47 to 45');
    expect(up(45)).toBe('You are wearing it: stronger stats, same iLvl 45');
  });

  it("the chest's own upgrade still leads, with the find on you named under it", () => {
    const hero = geared();
    const ring = item('f1', 'ring', 'epic', 45, { name: "The Sweep's Ring" });
    const cap = item('c1', 'head', 'rare', 50);
    hero.inventory.push(ring, cap);
    equip(hero, 'f1');
    const p = chestPick(rewards([ring, cap], { chest: { kind: 'wooden', items: [cap] } }), hero);
    expect(p.name).toBe('Piece c1');
    expect(p.kind).toBe('Rare helm');
    expect(p.also).toBe("Also on you: The Sweep's Ring (Epic ring)");
    expect(moreLine(p)).toBe('');
    // The health that ring cost is said with it, not on a second line.
    const q = chestPick(rewards([ring, cap], { chest: { kind: 'wooden', items: [cap] }, wornHp: { from: 465, to: 327, by: 'f1' } }), hero);
    expect(q.also).toMatch(/^Also on you: The Sweep's Ring \(Epic ring, max health \d+ to \d+\)$/);
    expect(q.hp).toBeUndefined();
  });

  it('a Treasure from the chest you would not wear still leads, and the Wear button names the better find', () => {
    const hero = geared();
    const t = item('c1', 'ring', 'rare', 4, { treasure: 'tastersRing' as Item['treasure'] });
    const hood = item('f1', 'head', 'epic', 45);
    hero.inventory.push(hood, t);
    const p = chestPick(rewards([hood, t], { chest: { kind: 'wooden', items: [t] } }), hero);
    expect(p.heading).toBe('TREASURE');
    expect(p.also).toBe('Better than yours: Piece f1 (Epic helm)');
    expect([p.wear, p.wearSlot]).toEqual([1, 'head']);
  });

  it('a run that put on a piece with less health says so, with the numbers the Hero tab shows', () => {
    const hero = geared();
    hero.inventory.find((i) => i.id === 'w-ring')!.stats = [{ stat: 'vitality', value: 150 }];
    const health = () => heroSheet(hero).find((r) => r.id === 'health')!.value;
    const from = health();
    const ring = item('i900', 'ring', 'epic', 45);
    const s = { victory: false, time: 60, level: 1, kills: 0, fightsCleared: 1, dungeon: 'kiln', tier: 1 } as unknown as RunSummary;
    const r = applyRun(hero, 1, s, false, [ring], ['i900']);
    const to = health();
    expect(from - to).toBe(150);
    expect(r.wornInRun).toEqual([{ id: 'i900', from: 40 }]);
    expect(chestPick(r, hero).hp).toBe(`Max health ${from} to ${to}`);
    // No drop in health, no line.
    const again = geared();
    const r2 = applyRun(again, 1, s, false, [item('i900', 'ring', 'epic', 45)], ['i900']);
    expect(r2.wornHp).toBeUndefined();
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
