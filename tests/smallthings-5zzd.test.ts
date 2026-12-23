import { describe, expect, it } from 'vitest';
import { fightWord, keyParLine, newSkillLine } from '../client/endbrief';
import { chestPick, moreLine, SLOT_WORD } from '../client/winflow';
import { KEYS } from '../sim/content/keys';
import { treasurePool } from '../sim/content/items';
import { applyRun, keyLevelOf, makeItem, newHero, treasureLine, type RunRewards } from '../sim/hero';
import { keyLossHeld, keyUpgradePiece } from '../sim/progressline';
import { Rng } from '../sim/rng';
import type { RunSummary } from '../sim/world';

// Batch 16 step 5zzd (5zza panel, 21 Dec 2026): the Key words and the panel's small things.
const run = (over: Partial<RunSummary>): RunSummary => ({
  victory: true, tier: 15, time: 200, kills: 100, level: 15, damageDealt: 10000, talents: {}, fightsCleared: 3, dungeon: 'kiln', ...over,
}) as RunSummary;

describe('Key loss the floor holds', () => {
  const hero = () => {
    const h = newHero();
    h.maxTier = 16; h.level = 20;
    h.keys = { kiln: 65 }; h.keyBest = { foundry: 68, kiln: 64 };
    return h;
  };
  it('the run says the Key it will really be (keyNext) and whose best holds it', () => {
    const h = hero();
    expect(keyLevelOf(h, 'kiln')).toBe(65);
    const r = applyRun(h, 1, run({ keyLevel: 65, victory: false, time: 9 }), false);
    expect(r.keyTo).toBe(64);
    expect(r.keyNext).toBe(65);
    expect(r.keyFloorBest).toBe(68);
    expect(keyLevelOf(h, 'kiln')).toBe(65);
  });
  it('the loss line says it stays, and why', () => {
    const l = keyParLine(9, 65, 65, false, 225, 68);
    expect(l.short).toBe('Fell at 0:09. Key stays +65');
    expect(l.full).toContain(`within ${KEYS.floorGap} of your best, +68`);
    // A loss the floor doesn't hold still reads "Key down 1".
    expect(keyParLine(9, 40, 39, false, 225).short).toBe('Fell at 0:09. Key down 1 to +39');
  });
  it('the Key sheet knows a loss here keeps the Key (keyLossHeld)', () => {
    expect(keyLossHeld(hero(), 'kiln', 65)).toBe(true);
    expect(keyLossHeld(hero(), 'kiln', 66)).toBe(false);
  });
  it('a loss the floor holds plays no down sound', async () => {
    const { rewardCues } = await import('../client/audio/rewards');
    const base = { heroXp: 1, items: [], levelsGained: 0 } as RunRewards;
    expect(rewardCues({ ...base, keyFrom: 65, keyTo: 64, keyNext: 65 }).map((c) => c.id)).toEqual([]);
  });
});

describe('Key loot words', () => {
  it('past the caps the Key sheet names the chest piece over what you wear', () => {
    const h = newHero();
    expect(keyUpgradePiece(h)).toBe(false);
    h.level = 20; h.maxTier = 16;
    expect(keyUpgradePiece(h)).toBe(KEYS.lootOver >= 0);
  });
  it('the chest says amulet, as item cards do', () => {
    expect(SLOT_WORD.trinket).toBe('amulet');
  });
});

describe('Treasure copies', () => {
  const t = treasurePool('kiln', 'emberwright').find((x) => x.slot === 'ring') ?? treasurePool('kiln', 'emberwright')[0];
  const bag = (wear: boolean) => {
    const h = newHero();
    const it = makeItem(new Rng(1), 'i1', t.slot, 'mythic', 44, 'emberwright', 'kiln', t);
    h.inventory.push(it);
    const other = makeItem(new Rng(2), 'i2', t.slot, 'mythic', 99, 'emberwright', 'kiln', undefined, true);
    h.inventory.push(other);
    h.equipped[t.slot] = wear ? 'i1' : 'i2';
    return h;
  };
  it('a copy that raised a spare Treasure says spare', () => {
    const name = t.name.replace(/^The /, '');
    expect(treasureLine({ treasure: t.id, rank: 2, ilvl: [44, 69] }, bag(false))).toBe(`Your spare ${name} took a better copy: iLvl 44 to 69, rank 2.`);
    expect(treasureLine({ treasure: t.id, rank: 2, ilvl: [44, 69] }, bag(true))).toBe(`Your ${name} took a better copy: iLvl 44 to 69, rank 2.`);
  });
  it('the chest counts pieces in the Bags apart from copies (the end screen\'s "2 items")', () => {
    const h = bag(true);
    const a = makeItem(new Rng(3), 'i3', 'head', 'epic', 60, 'emberwright', 'kiln', undefined, true);
    const b = makeItem(new Rng(4), 'i4', 'chest', 'epic', 60, 'emberwright', 'kiln', undefined, true);
    h.inventory.push(a, b);
    const notes = Array.from({ length: 7 }, () => ({ treasure: t.id, rank: 3, embers: 20 }));
    notes[0] = { treasure: t.id, rank: 3, ilvl: [44, 45] } as never;
    const p = chestPick({ heroXp: 1, items: [a, b], levelsGained: 0, treasures: notes, chest: { kind: 'hoard', items: [a, b] } } as unknown as RunRewards, h);
    // Batch 16 step 5zzn: the better of the two is named over this line, so the count leaves it out.
    expect(p.also).toMatch(/^Better than yours: /);
    expect(moreLine(p)).toBe('Also in your Bags: 1 more from the chest. 6 copies of Treasures you already have');
  });
});

describe('fight count and new skill', () => {
  it('the boss is the boss fight, not "Fight 4 of 4"', () => {
    expect(fightWord(4, 4)).toBe('Boss fight');
    expect(fightWord(2, 4)).toBe('Fight 2 of 4');
  });
  it('the draft names a new skill and what it does', () => {
    expect(newSkillLine('Blink', 'Teleport where you are moving, leaving fire behind.')).toBe('New skill on your bar: Blink. Teleport where you are moving, leaving fire behind.');
    expect(newSkillLine('X', 'One thing. Then more.')).toBe('New skill on your bar: X. One thing.');
  });
});
