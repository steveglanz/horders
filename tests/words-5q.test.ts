import { describe, expect, it } from 'vitest';
import { jobLine, quenchTag } from '../sim/content/help';
import { BOSS_VERSION, bossTrickTitle } from '../sim/content/dungeon';
import { OPENING_LINES } from '../sim/content/firstdelve';
import { goalTip } from '../sim/content/chiptips';

// Batch 16 step 5q (5o panel, 20 Dec): the last unread words. Words open to Steve's veto (docs/design/first-sight.md).
describe('batch 16 step 5q words', () => {
  it('one verb for stopping a cast: every F button wears "Quench" (the Emberwright\'s is named it, so says what it does)', () => {
    expect(quenchTag('Quench')).toBe('Stops cast');
    for (const n of ['Kick', 'Shield Toss', 'Hush', 'Clinker']) expect(quenchTag(n)).toBe('Quench');
  });
  it('the caster frame line names the verb, not a bar that may not be up', () => {
    expect(jobLine('Caster')).toBe('Casts: Quench it mid-cast');
  });
  it('a version boss\'s short title reads like "Foe trick: Warded", and fits beside its tip', () => {
    expect(bossTrickTitle(BOSS_VERSION.nhevra.v.ice)).toBe('Trick: Cracking');
    for (const b of Object.values(BOSS_VERSION)) for (const v of Object.values(b.v)) expect(bossTrickTitle(v).length).toBeLessThanOrEqual(`${v.name} version`.length);
  });
  it('Heat is named as fuel in the opening, and the goal line counts rooms to the boss with a tip', () => {
    expect(OPENING_LINES.cast('Heat')).toMatch(/fuel/);
    expect(goalTip('4 rooms to the boss')).toMatch(/door guard/);
    expect(goalTip('1 room to the boss')).toMatch(/door guard/);
    expect(goalTip('Boss after this room')).toMatch(/door guard/);
  });
});
