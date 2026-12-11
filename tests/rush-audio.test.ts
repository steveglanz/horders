import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { RUSH_RUN, rushOptions, rushPlaces } from '../sim/content/bossrush';
import { cueFor, type CueContext } from '../client/audio/cues';
import { rushCues } from '../client/audio/rewards';

/** Boss Rush's silent moments (sound brief, 11 Dec): the draft at each boss door, and its end screen's embers and best. */
describe('Boss Rush sound', () => {
  const ctx = { acting: 0 } as unknown as CueContext;

  it('each leg opens its door picks with the level-up sting, as every other draft does', () => {
    const places = rushPlaces(13);
    for (const leg of [0, 1]) {
      const w = new World(rushOptions({ seed: 7, cls: 'lumen' }, places, leg, leg ? { talents: {}, hp: 0.5, level: 4, time: 60 } : undefined));
      w.step({ x: 0, y: 0 });
      const ev = w.events.find((e) => e.type === 'rushLeg');
      expect(ev).toEqual({ type: 'rushLeg', leg, of: places.length, picks: leg ? RUSH_RUN.legLevels : RUSH_RUN.doorLevels });
      // The picks come with no levelUp event, so this is the draft's only sting (the door plays doorSeal beside it).
      expect(w.events.some((e) => e.type === 'levelUp')).toBe(false);
      expect(w.events.some((e) => e.type === 'hallsDoor')).toBe(true);
      expect(cueFor(ev!, ctx)?.id).toBe('levelUp');
    }
  });

  it('an ordinary delve never sends rushLeg', () => {
    const w = new World({ seed: 7, cls: 'lumen', dungeon: 'kiln', tier: 3, halls: true });
    for (let i = 0; i < 120; i++) {
      w.step({ x: 0, y: 0 });
      expect(w.events.some((e) => e.type === 'rushLeg')).toBe(false);
    }
  });

  it('the end screen: embers drop into the purse, then a new best rings, after the last sting', () => {
    expect(rushCues({ embers: 0, newBest: false })).toEqual([]);
    expect(rushCues({ embers: 4, newBest: false }).map((c) => c.id)).toEqual(['bountyPaid']);
    const both = rushCues({ embers: 12, newBest: true, best: 300 });
    expect(both.map((c) => c.id)).toEqual(['bountyPaid', 'keyFast']);
    // The victory and defeat stings are about 1.73 s: nothing starts under them.
    expect(both[0].at).toBeGreaterThanOrEqual(1.75);
    expect(both[1].at).toBeGreaterThan(both[0].at);
    // The end screen plays them (ui.ts showRushEnd); main.ts doesn't call audio.rewards for a Rush.
    const ui = readFileSync(new URL('../client/ui.ts', import.meta.url), 'utf8');
    const body = ui.slice(ui.indexOf('showRushEnd('), ui.indexOf('showDeeperEnd('));
    expect(body).toContain('audio.rushRewards(res)');
  });
});
