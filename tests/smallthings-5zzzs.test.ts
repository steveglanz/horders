import { describe, expect, it } from 'vitest';
import { castLine } from '../client/abnote';
import { equip, gearDelta, gearScore, equipPreview, higherButWeaker, newHero } from '../sim/hero';
import { FIRST_SIGHT } from '../sim/content/help';
import { OPENING_LINES } from '../sim/content/firstdelve';
import type { Item } from '../sim/content/items';
import type { World } from '../sim/world';

const world = (cd: number, heat: number, cost = 0) => ({
  abilities: [{}, {}, {}, { name: 'Shield Toss' }], player: { cds: [0, 0, 0, cd], heat }, abilityCost: () => cost, classDef: { resource: 'Resolve' },
}) as unknown as World;
const item = (id: string, ilvl: number, power: number): Item => ({ id, slot: 'weapon', rarity: 'rare', ilvl, name: id, stats: [{ stat: 'power', value: power }] });

describe('batch 16 step 5zzzs: small things', () => {
  it('the cast bar asks for the button only when it would fire', () => {
    expect(castLine(world(0, 50), 'Ground Pound', true)).toBe('Ground Pound · tap Shield Toss!');
    expect(castLine(world(0, 50), 'Ground Pound', false)).toBe('Ground Pound · press F to Shield Toss!');
    expect(castLine(world(9.4, 50), 'Ground Pound', true)).toBe('Ground Pound · Shield Toss in 10 s');
    expect(castLine(world(0, 5, 20), 'Ground Pound', true)).toBe('Ground Pound · Shield Toss needs 20 Resolve');
    expect(castLine(world(0.2, 50), 'Ground Pound', true)).toMatch(/tap/); // the queue holds a press that long
  });

  it('a higher item level with weaker stats says so, and only then', () => {
    const h = newHero();
    h.inventory.push(item('worn', 17, 60), item('weak', 19, 20), item('strong', 19, 90), item('low', 12, 10));
    equip(h, 'worn');
    const by = (id: string) => h.inventory.find((i) => i.id === id)!;
    expect(gearDelta(gearScore(h), gearScore(equipPreview(h, by('weak')).hero))).toMatch(/^\+/);
    expect(higherButWeaker(h, by('weak'))).toBe('Higher iLvl, weaker stats');
    expect(higherButWeaker(h, by('strong'))).toBeUndefined();
    expect(higherButWeaker(h, by('low'))).toBeUndefined();
    expect(higherButWeaker(h, by('worn'))).toBeUndefined();
  });

  it('first lines fit what they stand by', () => {
    expect(FIRST_SIGHT.forgeAmulet).not.toMatch(/Temper/);
    expect(OPENING_LINES.draftTwo).toMatch(/Pick two\.$/);
  });
});
