import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { BLUEPRINTS, SPARKS } from '../sim/content/emberwright';
import { BLUEPRINT_VIEW_AT, applyRun, blueprintBook, blueprintMark, newHero } from '../sim/hero';
import type { RunSummary } from '../sim/world';

function run(talents: RunSummary['talents'], victory = false): RunSummary {
  const w = new World({ seed: 3, cls: 'emberwright', tier: 1, omens: [] });
  return { ...w.summary(), victory, dungeon: 'kiln', tier: 1, fightsCleared: 2, time: 120, talents };
}

describe('1.0 CP4 Blueprints step 2: the Forge pool view and the draft mark', () => {
  it('the book lists every class\'s six in order and marks only the held ones', () => {
    const hero = newHero();
    hero.blueprints = ['cinderTide', 'riposte'];
    const book = blueprintBook(hero);
    expect(book.map((c) => c.cls)).toEqual(Object.keys(BLUEPRINTS));
    for (const c of book) expect(c.cards.map((x) => x.id)).toEqual(BLUEPRINTS[c.cls].map((b) => b.id));
    const held = book.flatMap((c) => c.cards.filter((x) => x.held).map((x) => x.id));
    expect(held).toEqual(['cinderTide', 'riposte']);
    expect(book[0].cards[0].change).toBe(true);
    expect(BLUEPRINT_VIEW_AT).toBe(2);
  });

  it('marks a held Blueprint until it is picked once: "New" with one held, "Blueprint" from the second', () => {
    const hero = newHero();
    expect(blueprintMark(hero, 'cinderTide')).toBe('');
    hero.blueprints = ['cinderTide'];
    expect(blueprintMark(hero, 'cinderTide')).toBe('New');
    expect(blueprintMark(hero, 'emberRain')).toBe('');
    hero.blueprints.push('emberRain');
    expect(blueprintMark(hero, 'cinderTide')).toBe('Blueprint');
    // A plain Spark is never marked.
    expect(blueprintMark(hero, SPARKS.emberwright.plain[0])).toBe('');
  });

  it('applyRun records a held Blueprint picked in the run, and the mark goes', () => {
    const hero = newHero();
    hero.blueprints = ['cinderTide', 'emberRain'];
    hero.bpBosses = ['kiln'];
    applyRun(hero, 11, run({ cinderTide: 1 }), false);
    expect(hero.bpPicked).toEqual(['cinderTide']);
    expect(blueprintMark(hero, 'cinderTide')).toBe('');
    expect(blueprintMark(hero, 'emberRain')).toBe('Blueprint');
    applyRun(hero, 12, run({ cinderTide: 1, emberRain: 2 }), false);
    expect(hero.bpPicked).toEqual(['cinderTide', 'emberRain']);
  });

  it('a Blueprint found this run is not counted as picked', () => {
    const hero = newHero();
    const r = applyRun(hero, 7, run({ cinderTide: 1 }, true), false);
    expect(r.blueprint).toBe('cinderTide');
    expect(hero.bpPicked).toBeUndefined();
    expect(blueprintMark(hero, 'cinderTide')).toBe('New');
  });
});
