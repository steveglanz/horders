import { describe, expect, it } from 'vitest';
import { FIRST_DELVE } from '../sim/content/firstdelve';
import { World, HARDER, TICK } from '../sim/world';
import type { ClassId } from '../sim/content/emberwright';

type Inner = { spawn(kind: string, x: number, y: number): number; hurtPlayer(a: number, src?: number, unblockable?: boolean): void };

/** A hero in the first fight of a run, with nothing else alive. */
function inFight(opts: ConstructorParameters<typeof World>[0]): { w: World; inner: Inner } {
  const w = new World({ omens: [], ...opts });
  for (let n = 0; n < 60 / TICK && w.phase !== 'fight'; n++) {
    if (w.state === 'draft') { w.choose(0); continue; }
    w.step({ x: 0, y: 0 });
  }
  for (const e of w.enemies) e.alive = false;
  w.player.shieldT = 0;
  return { w, inner: w as unknown as Inner };
}

/** Health a hero loses to one blockable hit of 10 from a foe beside it, and to one unblockable tick of 10. */
function loss(opts: ConstructorParameters<typeof World>[0]): { hit: number; tick: number; w: World } {
  const { w, inner } = inFight(opts);
  const src = inner.spawn('husk', w.player.x + 60, w.player.y);
  w.player.hp = w.player.maxHp = 10000;
  inner.hurtPlayer(10, src);
  const hit = 10000 - w.player.hp;
  inner.hurtPlayer(10, src, true);
  return { hit, tick: 10000 - hit - w.player.hp, w };
}

describe('HARDER (Steve\'s playtest, 12 Dec 2026)', () => {
  it('foe hits on a solo hero past the ease-in are bigger by class; floor ticks are not', () => {
    for (const cls of ['emberwright', 'duskblade', 'bulwark', 'lumen', 'slagbinder'] as ClassId[]) {
      const r = loss({ seed: 3, dungeon: 'kiln', tier: 1, cls, runsDone: 5, unlockLevel: 9 });
      const base = loss({ seed: 3, dungeon: 'kiln', tier: 1, cls, runsDone: 5, unlockLevel: 9, firstDelve: true });
      // The Cutwick has its own share at Kiln tier 1 (HARDER.early, 25 Dec 2026).
      const want = HARDER.hit[cls] * (HARDER.early.kiln![1].cls?.[cls] ?? 1);
      expect(r.w.harderHit).toBe(want);
      expect(r.tick).toBeCloseTo(base.tick);
      expect(r.hit / base.hit).toBeCloseTo(want / base.w.harderHit, 1);
    }
  });

  it('the opening takes its own room share (13a1), the ease-in takes part of HARDER, the Wrackline half', () => {
    // Batch 15 step 13a1: the opening's rooms hit FIRST_DELVE.room.hit x (they can't be lost); her fight keeps 1.
    expect(inFight({ seed: 1, dungeon: 'kiln', tier: 1, cls: 'duskblade', firstDelve: true }).w.harderHit).toBe(FIRST_DELVE.room.hit);
    const ease = inFight({ seed: 1, dungeon: 'kiln', tier: 1, cls: 'duskblade', runsDone: 1 }).w;
    expect(ease.easeIn).toBeGreaterThan(0);
    expect(ease.harderHit).toBeCloseTo(1 + (HARDER.hit.duskblade - 1) * HARDER.easeIn);
    const wrack = inFight({ seed: 1, dungeon: 'wrackline', tier: 10, cls: 'duskblade' }).w; // tier 10: no HARDER.early row
    expect(wrack.harderHit).toBeCloseTo(1 + (HARDER.hit.duskblade - 1) * (HARDER.place.wrackline ?? 1));
  });

  it('byClass: one class in one place takes its own share on top (Emberwright lighter at Coldmarrow, Slagbinder heavier at the Wrackline)', () => {
    const w = (dungeon: 'coldmarrow' | 'wrackline' | 'foundry', cls: ClassId, tier: number) => inFight({ seed: 1, dungeon, tier, cls }).w;
    expect(w('coldmarrow', 'emberwright', 8).harderHit).toBeCloseTo(HARDER.hit.emberwright * (HARDER.byClass.coldmarrow?.emberwright ?? 1));
    expect(HARDER.byClass.coldmarrow?.emberwright).toBeLessThan(1);
    const slag = w('wrackline', 'slagbinder', 10);
    expect(slag.harderHit).toBeCloseTo((1 + (HARDER.hit.slagbinder - 1) * (HARDER.place.wrackline ?? 1)) * (HARDER.byClass.wrackline?.slagbinder ?? 1));
    expect(w('foundry', 'emberwright', 6).harderHit).toBe(HARDER.hit.emberwright);
  });

  it('batch 17 step 12b: Wrackline tiers 11-14 hit every class but the Emberwright softer; tiers 10 and 15 do not', () => {
    const hit = (cls: ClassId, tier: number) => inFight({ seed: 1, dungeon: 'wrackline', tier, cls }).w.harderHit;
    for (const cls of ['duskblade', 'bulwark', 'lumen', 'slagbinder'] as ClassId[]) for (const t of [11, 12, 13, 14]) {
      expect(HARDER.early.wrackline![t].cls![cls]).toBeLessThan(1);
      expect(hit(cls, t)).toBeCloseTo(hit(cls, 10) * HARDER.early.wrackline![t].cls![cls]!);
    }
    expect(hit('emberwright', 13)).toBeCloseTo(hit('emberwright', 10));
    expect(hit('lumen', 15)).toBeCloseTo(hit('lumen', 10));
  });

  it('batch 17 step 12d: the Kiln, Glarewell and Coldmarrow ease tiers 11-14 the same way, not 10 or 15', () => {
    const hit = (dungeon: 'kiln' | 'glarewell' | 'coldmarrow', cls: ClassId, tier: number) => inFight({ seed: 1, dungeon, tier, cls }).w.harderHit;
    for (const d of ['kiln', 'glarewell', 'coldmarrow'] as const) for (const cls of ['emberwright', 'duskblade', 'bulwark', 'lumen', 'slagbinder'] as ClassId[]) {
      const base = hit(d, cls, 10);
      expect(hit(d, cls, 15)).toBeCloseTo(base);
      for (const t of [11, 14]) expect(hit(d, cls, t)).toBeCloseTo(base * (HARDER.early[d]![t].cls![cls] ?? 1));
    }
    expect(hit('kiln', 'emberwright', 13)).toBeLessThan(hit('kiln', 'emberwright', 10));
  });

  it('Kiln foes have more health past the opening, not in it', () => {
    const hp = (firstDelve: boolean) => {
      const { w, inner } = inFight({ seed: 2, dungeon: 'kiln', tier: 1, cls: 'emberwright', runsDone: firstDelve ? 0 : 5, firstDelve });
      return w.enemies[inner.spawn('husk', w.player.x + 300, w.player.y)].maxHp;
    };
    const kiln = HARDER.hp.kiln!;
    const on = [hp(false), hp(true)];
    delete HARDER.hp.kiln;
    const off = [hp(false), hp(true)];
    HARDER.hp.kiln = kiln;
    expect(on[0] / off[0]).toBeCloseTo(kiln.foes);
    expect(on[1]).toBe(off[1]);
  });

  it('group places: every hero in the party takes HARDER.group outside the boss fight, nothing extra in it', () => {
    for (const d of ['hammerdeep', 'ashvents', 'pressworks'] as const) {
      const w = inFight({ seed: 1, dungeon: d, tier: 4, cls: 'duskblade', party: [{ cls: 'lumen', name: 'b' }] }).w;
      expect(HARDER.group[d]).toBeGreaterThan(1);
      expect(w.harderHit).toBeCloseTo(HARDER.group[d]!);
      w.use(1);
      expect(w.harderHit).toBeCloseTo(HARDER.group[d]!);
      w.use(0);
      const q = w as unknown as { encounter: number; route: string[] };
      q.encounter = q.route.indexOf(w.dungeonDef.boss);
      expect(q.encounter).toBeGreaterThan(0);
      expect(w.harderHit).toBe(1);
    }
    // Raids keep RAID_BOSS only.
    expect(inFight({ seed: 1, dungeon: 'crucible', tier: 8, cls: 'duskblade', party: [{ cls: 'lumen', name: 'b' }, { cls: 'bulwark', name: 'c' }, { cls: 'emberwright', name: 'd' }] }).w.harderHit).toBe(1);
  });
  it('places past the Kiln: HARDER.early adds trash health and hits on the tiers it lists only, not on the boss', () => {
    const hp = (dungeon: 'foundry' | 'coldmarrow', tier: number) => {
      const { w, inner } = inFight({ seed: 2, dungeon, tier, cls: 'bulwark', runsDone: 5 });
      return { w, foe: w.enemies[inner.spawn('husk', w.player.x + 300, w.player.y)].maxHp };
    };
    const table = HARDER.early.foundry!;
    const e = table[2];
    const on = hp('foundry', 2);
    expect(on.w.harderHit).toBeCloseTo(HARDER.hit.bulwark * e.hit * (e.cls?.bulwark ?? 1));
    // Batch 17 step 1: a class with its own share takes it on top of `hit`, one without takes `hit` alone.
    expect(e.cls?.bulwark).toBeLessThan(1);
    expect(e.cls?.lumen).toBeUndefined();
    expect(inFight({ seed: 2, dungeon: 'foundry', tier: 2, cls: 'lumen', runsDone: 5 }).w.harderHit).toBeCloseTo(HARDER.hit.lumen * e.hit);
    delete HARDER.early.foundry;
    const off = hp('foundry', 2);
    expect(off.w.harderHit).toBe(HARDER.hit.bulwark);
    HARDER.early.foundry = table;
    expect(on.foe / off.foe).toBeCloseTo(e.foes);
    // A tier not in the table, the ease-in and a party take none of it.
    expect(table[10]).toBeUndefined();
    expect(hp('foundry', 10).w.harderHit).toBe(HARDER.hit.bulwark);
    expect(inFight({ seed: 1, dungeon: 'coldmarrow', tier: 4, cls: 'bulwark', party: [{ cls: 'lumen', name: 'b' }] }).w.harderEarly).toBeUndefined();
  });
  it('the Cutwick takes a softer share of the hits at Kiln 4-9 and Foundry 5-9, and no other class does (25 Dec 2026)', () => {
    const hit = (dungeon: 'kiln' | 'foundry', tier: number, cls: 'duskblade' | 'bulwark') => inFight({ seed: 1, dungeon, tier, cls, runsDone: 5 }).w.harderHit;
    for (const [d, from] of [['kiln', 4], ['foundry', 5]] as const) for (let t = from; t <= 9; t++) {
      expect(hit(d, t, 'duskblade')).toBeCloseTo(HARDER.hit.duskblade * 0.6);
      expect(hit(d, t, 'bulwark')).toBe(HARDER.hit.bulwark);
    }
    expect(hit('kiln', 10, 'duskblade')).toBe(HARDER.hit.duskblade);
  });
  it('a casual who stays at the Kiln: softer hits at tiers 1-3 past the ease-in for the three classes that fell there (25 Dec 2026)', () => {
    const hit = (tier: number, cls: 'duskblade' | 'bulwark' | 'slagbinder' | 'lumen' | 'emberwright', runsDone = 5) => inFight({ seed: 1, dungeon: 'kiln', tier, cls, runsDone }).w.harderHit;
    for (const t of [1, 2, 3]) {
      expect(hit(t, 'duskblade')).toBeCloseTo(HARDER.hit.duskblade * 0.6);
      expect(hit(t, 'emberwright')).toBe(HARDER.hit.emberwright);
      expect(hit(t, 'lumen')).toBe(HARDER.hit.lumen);
    }
    expect(hit(1, 'bulwark')).toBe(HARDER.hit.bulwark);
    for (const t of [2, 3]) for (const c of ['bulwark', 'slagbinder'] as const) expect(hit(t, c)).toBeLessThan(HARDER.hit[c]);
    // The ease-in keeps its own share.
    expect(hit(1, 'duskblade', 1)).toBeCloseTo(1 + (HARDER.hit.duskblade - 1) * HARDER.easeIn);
  });
});
