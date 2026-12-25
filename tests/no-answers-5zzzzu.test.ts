// Batch 16 step 5zzzzu (Steve, 23 Dec 2026: "Don't give instructions for things after 'tutorial mode' is done"): a hero past
// their first few delves gets no line that says how to answer a blow. The screens' own explainers (Bags, the Forge, a
// Spark stop, the end screen) are checked in the browser by tools/noanswers5zzzzu.cjs. Rules: docs/design/mystery.md.
import { describe, expect, it } from 'vitest';
import { newSkillLine } from '../client/endbrief';
import { CHIP_TIPS } from '../sim/content/chiptips';
import { AFFIX_TIP } from '../sim/content/named';
import { mastery, TANK_HITS, type MasteryInput } from '../sim/mastery';
import { ARENA_EVENT_INFO, WAVE_SHAPE_INFO } from '../sim/world';

const base: MasteryInput = {
  victory: false, player: {}, kick: true, fName: 'Quench', guard: 'Anvil Skin', healer: true,
  soaks: 0, soaksMade: 0, time: 400, place: 'Kiln Depths', tier: 9, timed: true,
};
/** Every way the card used to teach: each hazard, an Omen, a big blow, a swing, gold, red, blue, and what hurt most. */
const RUNS: Partial<MasteryInput>[] = [
  ...['Kiln Heat', 'its Mirror Ward', 'Kindled Dead', 'Ashbuck'].map((c) => ({ player: { lastHurtBy: c, lastSwing: c === 'Ashbuck', hurtBy: { [c]: 40 } } })),
  ...TANK_HITS.map((b) => ({ player: { lastHurtBy: 'Cousin Fork', lastBlow: b, lastTankHit: true, hurtBy: { 'Cousin Fork': 90 }, hurtMoves: { 'Cousin Fork': { [b]: 80 } } } })),
  { soaks: 3, soaksMade: 1 },
  { player: { tells: 10, dodges: 2 } },
  { player: { castsMissed: 7, interrupts: 2 } },
  { player: { hurtBy: { Ashbuck: 30 } } },
  {},
];

describe('no answers after the first few delves', () => {
  it('the end card says what happened and never what to do, won or lost', () => {
    for (const run of RUNS) for (const victory of [false, true]) for (const more of [{}, { key: 19 }, { tier: 15 }]) {
      const m = mastery({ ...base, ...run, ...more, victory, past: true });
      expect(m.lesson, JSON.stringify(run)).toMatch(victory ? /^(In the last fight, hurt (most|only) by [^.]*\.)?$/ : /^$/);
      expect(mastery({ ...base, ...run, ...more, victory }).lesson).not.toBe(''); // a newcomer still has one
    }
  });
  it('what happened stays: the tiles, the blow and a clean win', () => {
    const m = mastery({ ...base, past: true, player: { castsMissed: 5, interrupts: 2, lastHurtBy: 'Ashbuck', hurtBy: { Ashbuck: 9 } } });
    expect(m.tiles).toEqual([{ label: 'Blue casts stopped', value: '2 of 7', clean: false }]);
    expect(m.blow).toMatch(/^Felled by Ashbuck/);
    expect(mastery({ ...base, past: true, victory: true, player: { tells: 9, dodges: 4, hurtBy: { Ashbuck: 80, Crock: 20 } } }).lesson).toBe('In the last fight, hurt most by Ashbuck (80%) and Crock (20%).');
    expect(mastery({ ...base, past: true, victory: true, player: { tells: 4, dodges: 4 } }).lesson).toBe('Clean run.');
  });
  it('a new skill is named, not explained', () => {
    expect(newSkillLine('Blink', '')).toBe('New skill on your bar: Blink.');
  });
  it('a tap on a chip or a trait says what it is, not how to beat it', () => {
    const says = [CHIP_TIPS.soak, ...Object.values(AFFIX_TIP), ...Object.values(ARENA_EVENT_INFO).map((e) => e.tip), ...Object.values(WAVE_SHAPE_INFO).map((e) => e.tip)];
    for (const s of says) expect(s).not.toMatch(/\b(step|stand(ing)?|run (from|to)|get (off|on|out)|keep|pick|cut|feed|break)\b/i);
  });
});
