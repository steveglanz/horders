import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { BLUEPRINTS, SPARKS, TALENTS, isChangeSpark, sparkPool } from '../sim/content/emberwright';
import type { ClassId, TalentId } from '../sim/content/emberwright';
import { BLUEPRINT_DROP, HeroProfile, applyRun, blueprintLine, blueprintShort, newHero, rollBlueprint } from '../sim/hero';
import type { RunSummary } from '../sim/world';
import { RELIC_BLUEPRINTS } from '../sim/content/relics';

const CLASSES: ClassId[] = ['emberwright', 'duskblade', 'bulwark', 'lumen', 'slagbinder'];

function win(dungeon: RunSummary['dungeon'] = 'kiln'): RunSummary {
  const w = new World({ seed: 3, cls: 'emberwright', tier: 1, omens: [] });
  return { ...w.summary(), victory: true, dungeon, tier: 1, fightsCleared: 5, time: 300 };
}

describe('1.0 CP4 Blueprints (docs/design/blueprints.md)', () => {
  it('each Blueprint is a real card of its class, kept out of the 8 Sparks, not a site card, listed once', () => {
    for (const cls of CLASSES) {
      const ids = BLUEPRINTS[cls].map((b) => b.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.length).toBe(6);
      for (const b of BLUEPRINTS[cls]) {
        const d = TALENTS[b.id];
        expect(d?.cls).toBe(cls);
        expect(d.where).toBeUndefined();
        expect([...SPARKS[cls].plain, ...SPARKS[cls].change]).not.toContain(b.id);
        // A play-changing Blueprint is a capstone, so bots treat it like the three play-changing Sparks.
        expect(!!d.capstone).toBe(!!b.change);
        expect(isChangeSpark(b.id)).toBe(!!b.change);
      }
      // The first one changes how you play, so the first Blueprint is a big moment.
      expect(BLUEPRINTS[cls][0].change).toBe(true);
    }
  });

  it('sparkPool adds only this class\'s Blueprints, plain ones to plain and play-changers to the changers', () => {
    const p = sparkPool('emberwright', ['cinderTide', 'emberRain', 'riposte', 'nonsense']);
    expect(p.plain).toEqual([...SPARKS.emberwright.plain, 'emberRain']);
    expect(p.change).toEqual([...SPARKS.emberwright.change, 'cinderTide']);
    expect(sparkPool('lumen')).toEqual(SPARKS.lumen);
  });

  it('a held Blueprint shows up in the draft; without it, never', () => {
    for (const cls of CLASSES) {
      const all = BLUEPRINTS[cls].map((b) => b.id);
      const withBp = new Set<string>();
      const without = new Set<string>();
      for (let seed = 1; seed <= 40; seed++) {
        const a = new World({ seed, cls, tier: 4, omens: [], blueprints: all });
        for (const o of a.rollDraft()) withBp.add(o.id);
        const b = new World({ seed, cls, tier: 4, omens: [] });
        for (const o of b.rollDraft()) without.add(o.id);
      }
      expect(all.filter((id) => without.has(id))).toEqual([]);
      // Every play-changer comes up on the wheel; plain ones are random, but 40 drafts show most of them.
      for (const b of BLUEPRINTS[cls]) if (b.change) expect(withBp.has(b.id)).toBe(true);
      expect(all.filter((id) => withBp.has(id)).length).toBeGreaterThanOrEqual(4);
    }
  });

  it('another class\'s Blueprints never reach a hero (party heroes keep their own)', () => {
    const w = new World({ seed: 2, cls: 'emberwright', tier: 4, omens: [], blueprints: ['riposte', 'grudge'], party: [{ cls: 'duskblade', blueprints: ['riposte', 'cinderTide'] }] });
    expect(w.player.blueprints).toBeUndefined();
    expect(w.heroes[1].player.blueprints).toEqual(['riposte']);
  });

  it('the first kill of each boss always pays one, in order; later kills only sometimes; the bounty never', () => {
    const h: Pick<HeroProfile, 'cls' | 'blueprints' | 'bpBosses'> = { cls: 'bulwark' };
    expect(rollBlueprint(1, { victory: true, dungeon: 'kiln' }, h, false)).toEqual({ id: 'grudge', first: true });
    expect(rollBlueprint(1, { victory: false, dungeon: 'kiln' }, h, false)).toBeUndefined();
    expect(rollBlueprint(1, { victory: true, dungeon: 'kiln', bounty: 9 }, h, false)).toBeUndefined();
    const after = { cls: 'bulwark' as const, blueprints: ['grudge' as TalentId], bpBosses: ['kiln'] };
    // Step 4: Sparks and Relics take turns, so the second is the first Relic Blueprint.
    expect(rollBlueprint(1, { victory: true, dungeon: 'foundry' }, after, false)).toEqual({ id: RELIC_BLUEPRINTS[0], first: true });
    let wins = 0;
    let elites = 0;
    for (let seed = 0; seed < 2000; seed++) {
      if (rollBlueprint(seed, { victory: true, dungeon: 'kiln' }, after, false)) wins++;
      if (rollBlueprint(seed, { victory: false, dungeon: 'kiln' }, after, true)) elites++;
    }
    expect(wins / 2000).toBeCloseTo(BLUEPRINT_DROP.boss, 1);
    expect(elites / 2000).toBeCloseTo(BLUEPRINT_DROP.elite, 1);
    // Step 3: a cleared hard fork door pays at `hardDoor`, on a win or a loss; the first kill still comes first.
    let hardWins = 0;
    let hardLosses = 0;
    for (let seed = 0; seed < 2000; seed++) {
      if (rollBlueprint(seed, { victory: true, dungeon: 'kiln', forkHard: true }, after, true)) hardWins++;
      if (rollBlueprint(seed, { victory: false, dungeon: 'kiln', forkHard: true }, after, true)) hardLosses++;
    }
    expect(BLUEPRINT_DROP.hardDoor).toBe(0.5);
    expect(hardWins / 2000).toBeCloseTo(BLUEPRINT_DROP.hardDoor, 1);
    expect(hardLosses / 2000).toBeCloseTo(BLUEPRINT_DROP.hardDoor, 1);
    expect(rollBlueprint(1, { victory: true, dungeon: 'kiln', forkHard: true }, h, true)).toEqual({ id: 'grudge', first: true });
    expect(rollBlueprint(1, { victory: true, dungeon: 'kiln', forkHard: true, bounty: 9 }, after, true)).toBeUndefined();
    const full = { cls: 'bulwark' as const, blueprints: [...BLUEPRINTS.bulwark.map((b) => b.id), ...RELIC_BLUEPRINTS], bpBosses: [] };
    expect(rollBlueprint(1, { victory: true, dungeon: 'glarewell' }, full, true)).toBeUndefined();
  });

  it('applyRun keeps it for every class and names it on the end screen', () => {
    const hero = newHero();
    const r1 = applyRun(hero, 7, win('kiln'), false);
    expect(r1.blueprint).toBe('cinderTide');
    expect(r1.blueprintFirst).toBe(true);
    expect(hero.blueprints).toEqual(['cinderTide']);
    expect(hero.bpBosses).toEqual(['kiln']);
    expect(blueprintLine(r1, hero)).toBe('New Spark unlocked: Cinder Tide. Flame Wave bursts out all around you and leaves you standing in fire. It can now show up when you level up.');
    const r2 = applyRun(hero, 8, win('foundry'), false);
    expect(r2.blueprint).toBe('kilnWash');
    expect(blueprintLine(r2, hero)).toBe('Blueprint found: Kiln Wash, a new Relic. Every 8 s, a coat of wash turns one blow aside. Your health is 20% lower. It can now be offered when a door guard falls.');
    const r3 = applyRun(hero, 9, win('glarewell'), false);
    expect(r3.blueprint).toBe('emberRain');
    expect(blueprintLine(r3, hero)).toBe('Blueprint found: Ember Rain, a new Spark. Every 4s, embers fall on nearby enemies. It can now show up when you level up.');
    expect(blueprintLine({}, hero)).toBe('');
  });

  it("the first win's Home card says it in one line, the rest behind More (batch 8 step 5)", () => {
    expect(blueprintShort({ blueprint: 'cinderTide' })).toEqual({ head: 'New Spark: Cinder Tide', more: 'Flame Wave bursts out all around you and leaves you standing in fire. It can now show up when you level up.' });
    expect(blueprintShort({ blueprint: 'kilnWash' })?.head).toBe('New door guard Relic: Kiln Wash');
    expect(blueprintShort({})).toBeNull();
  });
});
