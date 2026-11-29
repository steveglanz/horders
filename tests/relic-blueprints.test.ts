import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { BLUEPRINTS } from '../sim/content/emberwright';
import { RELIC_BLUEPRINTS, RELIC_IDS, STARTER_RELICS, relicPool } from '../sim/content/relics';
import type { BlueprintId, RelicId } from '../sim/content/relics';
import { HeroProfile, applyRun, blueprintMark, newHero, relicBook, rollBlueprint } from '../sim/hero';
import type { RunSummary } from '../sim/world';

// CP4 Blueprints step 4 (docs/design/blueprints.md): four starting Relics; the other eight come only from Blueprints.
const offered = (blueprints?: BlueprintId[], party?: { cls: 'lumen'; blueprints?: BlueprintId[] }[]) => {
  const seen = new Set<RelicId>();
  for (let seed = 1; seed <= 60; seed++) {
    const w = new World({ seed, cls: 'bulwark', tier: 2, omens: [], halls: true, blueprints, party });
    for (const c of w.relicCards()) seen.add(c.relic!);
  }
  return seen;
};

describe('CP4 step 4: Relic Blueprints', () => {
  it('the four starters plus eight Blueprints are all twelve Relics, each once', () => {
    expect([...STARTER_RELICS, ...RELIC_BLUEPRINTS].sort()).toEqual([...RELIC_IDS].sort());
    expect(relicPool()).toEqual(STARTER_RELICS);
    expect(relicPool(['kilnWash', 'riposte'])).toEqual([...STARTER_RELICS, 'kilnWash']);
  });

  it('a fresh hero is offered only the starting four; a held Relic Blueprint joins the offer', () => {
    expect([...offered()].sort()).toEqual([...STARTER_RELICS].sort());
    const held = offered(['kilnWash', 'crackleJar']);
    expect(held.has('kilnWash') && held.has('crackleJar')).toBe(true);
    for (const id of RELIC_BLUEPRINTS.slice(2)) expect(held.has(id)).toBe(false);
  });

  it('every class keeps Relic Blueprints, party heroes keep their own', () => {
    const w = new World({ seed: 2, cls: 'emberwright', tier: 4, omens: [], blueprints: ['wetRag', 'riposte'], party: [{ cls: 'duskblade', blueprints: ['riposte', 'thinWall'] }] });
    expect(w.player.relicBps).toEqual(['wetRag']);
    expect(w.heroes[1].player.relicBps).toEqual(['thinWall']);
    expect(w.heroes[1].player.blueprints).toEqual(['riposte']);
  });

  it('Sparks and Relics take turns, a Spark first; a class with all its Sparks gets Relics', () => {
    const order: BlueprintId[] = [];
    const h: Pick<HeroProfile, 'cls' | 'blueprints' | 'bpBosses'> = { cls: 'lumen', blueprints: [], bpBosses: [] };
    for (let k = 0; k < 15; k++) {
      const bp = rollBlueprint(k, { victory: true, dungeon: `d${k}` as RunSummary['dungeon'] }, h, false);
      if (!bp) break;
      order.push(bp.id);
      h.blueprints = [...h.blueprints!, bp.id];
      h.bpBosses = [...h.bpBosses!, `d${k}`];
    }
    const sp = BLUEPRINTS.lumen.map((b) => b.id);
    const rl = RELIC_BLUEPRINTS;
    expect(order).toEqual([sp[0], rl[0], sp[1], rl[1], sp[2], rl[2], sp[3], rl[3], sp[4], rl[4], sp[5], rl[5], rl[6], rl[7]]);
    // Another class starts on its own Sparks; the Relics it already shares count toward the turns.
    const other = rollBlueprint(1, { victory: true, dungeon: 'kiln' }, { cls: 'bulwark', blueprints: h.blueprints, bpBosses: [] }, false);
    expect(other?.id).toBe(BLUEPRINTS.bulwark[0].id);
  });

  it('the Forge lists the Relic row, and a found Relic is marked until picked once', () => {
    const hero = newHero();
    hero.blueprints = ['cinderTide', 'kilnWash'];
    expect(relicBook(hero).filter((r) => r.held).map((r) => r.id)).toEqual(['kilnWash']);
    expect(blueprintMark(hero, 'kilnWash')).toBe('Blueprint');
    const w = new World({ seed: 3, cls: 'emberwright', tier: 1, omens: [] });
    applyRun(hero, 5, { ...w.summary(), victory: false, dungeon: 'kiln', tier: 1, fightsCleared: 2, time: 200, relic: 'kilnWash' }, false);
    expect(hero.bpPicked).toContain('kilnWash');
    expect(blueprintMark(hero, 'kilnWash')).toBe('');
  });
});
