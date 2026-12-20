import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../sim/content/enemies';
import { RELICS } from '../sim/content/relics';
import { OMENS } from '../sim/content/omens';
import { JOB_LINE, jobLine } from '../sim/content/help';
import { felledBy, mastery, MasteryInput } from '../sim/mastery';
import { newBlueprintHead } from '../sim/hero';
import { gritShort } from '../client/endbrief';

// Batch 15 step 13e (panel 19 Dec, W2): words the six testers met with no explanation.
describe('batch 15 step 13e: words with a plain line', () => {
  it('every foe job word on a frame becomes what it does and the answer', () => {
    const jobs = new Set(Object.values(ENEMIES).map((d) => d.title).filter((t): t is string => !!t));
    for (const job of ['Charger', 'Caster', 'Brute', 'Swarm', 'Spitter', 'Mender', 'Bomber', 'Shielder']) {
      expect(jobs.has(job), job).toBe(true);
      expect(jobLine(job)).toBe(JOB_LINE[job]);
      expect(jobLine(job)).not.toBe(job);
    }
    // Titles that already say what to do stay as they are.
    expect(jobLine('Break it first')).toBe('Break it first');
    expect(jobLine(undefined)).toBeUndefined();
  });

  it('a loss names what kind of foe or Omen felled you, within one short line', () => {
    expect(felledBy('Spout')).toBe('Felled by Spout, a ranged foe');
    expect(felledBy('Kindled Dead')).toBe('Felled by Kindled Dead (an Omen)');
    expect(felledBy('Smolderhusk, the Kiln Mother')).toBe('Felled by Smolderhusk');
    for (const d of Object.values(ENEMIES)) expect(felledBy(d.name).length, d.name).toBeLessThanOrEqual(Math.max(34, `Felled by ${d.name}`.length));
  });

  it("an Omen's blow teaches the Omen's rule and answer", () => {
    const base: MasteryInput = { victory: false, player: {}, kick: true, fName: 'Quench', soaks: 0, soaksMade: 0, time: 30, place: 'Ashvents', tier: 9, timed: false } as MasteryInput;
    const m = mastery({ ...base, player: { lastHurtBy: 'Kindled Dead', hurtBy: { 'Kindled Dead': 40 } } });
    expect(m.lesson).toBe(`Kindled Dead: ${OMENS.kindledDead.text} ${OMENS.kindledDead.tip}`);
  });

  it('a new Relic says where it comes from, and every one fits the short screen', () => {
    for (const r of Object.values(RELICS)) expect(newBlueprintHead(r.name, true).length, r.name).toBeLessThanOrEqual(34);
    expect(newBlueprintHead('Kiln Wash', true)).toBe('New door guard Relic: Kiln Wash');
  });

  it('Grit says what it adds', () => {
    expect(gritShort(1)).toBe('Grit: next try here, 5% stronger');
  });
});
