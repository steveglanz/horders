import { describe, expect, it } from 'vitest';
import { furyPlan } from '../client/furybar';
import { World, BOSS_FURY, YSMERETV2 } from '../sim/world';

// Panel 12 Dec follow-up 1b: the boss frame's Fury notches and the next step's name.
const boss = (kind: string) => ({ kind, def: { rank: 'boss' } }) as never;
const world = (o: Partial<Record<'furyStep' | 'kmOpen' | 'kmStage' | 'ysStage', number>> & { stress?: boolean }) =>
  ({ furyStep: 0, kmOpen: 0, kmStage: 0, ysStage: 0, stress: false, ...o }) as unknown as World;

describe('furyPlan', () => {
  it('lists every launch Fury boss with four notches and a name for each step', () => {
    for (const k of ['maelra', 'lensmother', 'nhevra', 'hessa', 'ondrel', 'oskel', 'ysmeret']) {
      const plan = furyPlan(world({}), boss(k))!;
      expect(plan.notches).toEqual(BOSS_FURY.at);
      for (let s = 0; s < 4; s++) expect(furyPlan(world({ furyStep: s }), boss(k))!.next!.name).toMatch(/\w/);
      expect(furyPlan(world({ furyStep: 4 }), boss(k))!.next).toBeUndefined();
    }
  });
  it('names the Kiln Mother steps her table calls plain Fury', () => {
    expect(furyPlan(world({ kmStage: 1, furyStep: 1 }), boss('kilnMother'))!.next).toEqual({ name: 'Into the kiln', at: 0.6 });
    expect(furyPlan(world({ kmOpen: 1 }), boss('kilnMother'))!.next!.name).toBe('Hounds');
    expect(furyPlan(world({}), boss('kilnMother'))).toBeNull(); // the old fight has no steps
  });
  it('rescales Cousin Fork in stage 2 to her shared pool, and skips stress runs and non-Fury foes', () => {
    expect(furyPlan(world({ ysStage: 2, furyStep: 2 }), boss('ysmeret'))!.notches).toEqual([0.4 / YSMERETV2.split, 0.2 / YSMERETV2.split]);
    expect(furyPlan(world({ stress: true }), boss('maelra'))).toBeNull();
    expect(furyPlan(world({}), boss('glut'))).toBeNull();
  });
});
