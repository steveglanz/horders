// Steve, 23 Dec 2026: "Some things need to remain a mystery. Don't give instructions for things after 'tutorial mode' is
// done." The two rules are in docs/design/mystery.md.
import { describe, expect, it } from 'vitest';
import { onWhom, phaseName, WARNED } from '../client/fightcalls';
import { downstrokeLine } from '../client/downline';
import { newcomer, PAST_RUNS, teaching } from '../client/mystery';
import { DUNGEONS, ENCOUNTERS, type DungeonId } from '../sim/content/dungeon';
import { World } from '../sim/world';

/** Words that tell the player what to do. */
const ORDER = /\b(step|stand|run|roll|dodge|hide|get|stay|spread|stack|quench it|save|kill|break|swap|move|keep|heal|behind|away)\b/i;

describe('a fight names a move, never its answer', () => {
  it('no warning is an order', () => {
    for (const t of Object.values(WARNED)) expect(t).not.toMatch(ORDER);
  });
  it('no boss stage is an order, at any place', () => {
    for (const id of Object.keys(DUNGEONS) as DungeonId[]) for (const phase of [2, 3]) {
      const w = new World({ seed: 5, dungeon: id, tier: 15, cls: 'emberwright' });
      for (const staged of [0, 1]) expect(phaseName(Object.assign(Object.create(w), { osStage: staged, ysStage: staged, ondrelStage: staged, kmStage: staged }), phase), id).not.toMatch(ORDER);
    }
  });
  it('a blow on one hero says on whom, and nothing when you are alone', () => {
    const alone = new World({ seed: 5, dungeon: 'hammerdeep', tier: 6, cls: 'bulwark' });
    expect(onWhom(alone, 0)).toBe('');
    const w = new World({ seed: 5, dungeon: 'hammerdeep', tier: 6, cls: 'bulwark', party: [{ cls: 'lumen', name: 'Lumen (bot)' }] });
    expect([onWhom(w, 0), onWhom(w, 1)]).toEqual(['On you', 'On Lumen']);
    expect([downstrokeLine(w, 0), downstrokeLine(w, 1)]).toEqual(['Downstroke: your turn', "Downstroke: Lumen's turn"]);
  });
  it('only the opening teaches', () => {
    expect(teaching(new World({ seed: 3, dungeon: 'kiln', tier: 1, cls: 'emberwright', halls: true, firstDelve: true }))).toBe(true);
    expect(teaching(new World({ seed: 3, dungeon: 'kiln', tier: 1, cls: 'emberwright', halls: true }))).toBe(false);
    expect(teaching(undefined)).toBe(false);
  });
});

describe('a place keeps what is in it to itself', () => {
  it('no blurb names its boss or speaks to the player', () => {
    for (const d of Object.values(DUNGEONS)) {
      expect(d.blurb, d.id).not.toMatch(/\byou\b|\byour\b/i);
      expect(d.blurb.length, d.id).toBeLessThanOrEqual(80);
      const boss = ENCOUNTERS[d.boss].name.split(',')[0].replace(/^(The|Uncle|Aunt|Cousin|Grandmother|Dowager) /, '');
      expect(d.blurb, d.id).not.toContain(boss);
    }
  });
});

it('explainers are for a hero\'s first few delves', () => {
  expect([0, 1, PAST_RUNS - 1].map(newcomer)).toEqual([true, true, true]);
  expect([PAST_RUNS, 60].map(newcomer)).toEqual([false, false]);
});
