import { describe, expect, it } from 'vitest';
import { ARENA_EVENT_ORDER, World, KILN_VARIANTS, MAELRA_VARIANTS, LENS_VARIANTS, NHEVRA_VARIANTS, HESSA_VARIANTS, ONDREL_VARIANTS, YSMERET_VARIANTS, OSKEL_VARIANTS, SLAG_VARIANTS, VORHULM_VARIANTS, COLOSSUS_VARIANTS, REGENT_VARIANTS } from '../sim/world';
import { AFFIX_SHORT, BOSS_VERSION_NAME, runShape } from '../sim/runshape';
import { HEATS } from '../sim/content/heat';
import { applySnapshot, snapshot } from '../sim/netsync';
import { AFFIXES, AFFIX_TIP } from '../sim/content/named';
import { ENCOUNTERS } from '../sim/content/dungeon';

const kiln = (seed: number) => new World({ seed, dungeon: 'kiln', tier: 3, omens: [], cls: 'emberwright' });

describe('Phase 14 X4: this run\'s shape', () => {
  it('lists the route, and the floors the run met (World.floorsMet), without touching the run', () => {
    const w = kiln(1);
    const before = w.hash();
    const fights = w.route.filter((id) => id !== 'worldShadow');
    expect(runShape(w)[0]).toMatchObject({ kind: 'route', label: `Rooms: ${fights.length}` });
    // Batch 17 step 11d: a rolled floor is not named until a fight has had it.
    expect(runShape(w).find((c) => c.kind === 'floor')).toBeUndefined();
    w.floorsMet = 1 | (1 << 4) | (3 << 6); // stones at 0 and 2, vents at 3
    const floor = runShape(w).find((c) => c.kind === 'floor')!;
    expect(floor.label).toBe('Floors: 2 stone, 1 vent');
    expect(floor.tip).toContain(ENCOUNTERS[w.route[3]].name.split(',')[0]);
    expect(w.hash()).toBe(before);
  });

  it('names the boss version only once the boss has rolled one, and every version has a name', () => {
    const w = kiln(7);
    expect(runShape(w).some((c) => c.kind === 'boss')).toBe(false);
    w.bossVariant = 'draw';
    expect(runShape(w).find((c) => c.kind === 'boss')?.label).toBe('Boss move: Kiln Draw');
    const all = [KILN_VARIANTS, MAELRA_VARIANTS, LENS_VARIANTS, NHEVRA_VARIANTS, HESSA_VARIANTS, ONDREL_VARIANTS, YSMERET_VARIANTS, OSKEL_VARIANTS, SLAG_VARIANTS, VORHULM_VARIANTS, COLOSSUS_VARIANTS, REGENT_VARIANTS].flat();
    for (const v of all) expect(BOSS_VERSION_NAME[v], v).toBeTruthy();
  });

  it('shows Today\'s Heat by name with its text as the tip', () => {
    const w = kiln(9);
    w.heat = 'richHaul';
    expect(runShape(w).find((c) => c.kind === 'heat')).toEqual({ kind: 'heat', label: `This delve: ${HEATS.richHaul.name}`, tip: HEATS.richHaul.text });
  });

  it('leaves out the world boss shadow, a bonus fight, from the route', () => {
    const w = kiln(11);
    const n = w.route.filter((id) => id !== 'worldShadow').length;
    w.route = [...w.route, 'worldShadow'];
    expect(runShape(w)[0].label).toBe(`Rooms: ${n}`);
  });

  it('a co-op guest\'s end screen shows the host\'s shape', () => {
    const w = new World({ seed: 21, dungeon: 'kiln', tier: 3, omens: [], cls: 'emberwright', party: [{ cls: 'lumen', name: 'Lumen' }] });
    w.bossVariant = 'cataclysm';
    w.heat = 'quickStudy';
    w.floorsMet = 2;
    w.namedMet = 1;
    const g = new World({ seed: 99, dungeon: 'kiln', tier: 3, omens: [], cls: 'lumen', party: [{ cls: 'emberwright', name: 'Emberwright' }] });
    applySnapshot(g, JSON.parse(JSON.stringify(snapshot(w))), 1);
    expect(runShape(g)).toEqual(runShape(w));
    expect(runShape(g).map((c) => c.kind)).toEqual(expect.arrayContaining(['boss', 'floor', 'mark']));
  });

  it('names the marked foe with its tip once it has spawned, and only the hazards that came', () => {
    let marked = 0;
    for (let seed = 1; seed <= 80; seed++) {
      const w = kiln(seed);
      const plan = w.namedPlan();
      const kinds = () => runShape(w).map((c) => c.kind);
      expect(kinds()).not.toContain('mark');
      expect(kinds()).not.toContain('event');
      if (!plan) continue;
      marked++;
      w.namedMet = AFFIXES.indexOf(plan.affix);
      const mark = runShape(w).find((c) => c.kind === 'mark');
      expect(mark?.label).toBe(`Tough foe: ${plan.affix}, ${AFFIX_SHORT[plan.affix]}`);
      expect(mark?.tip).toContain(AFFIX_TIP[plan.affix]);
      expect(mark?.tip).toContain(ENCOUNTERS[w.route[plan.at]].name.split(',')[0]);
    }
    expect(marked).toBeGreaterThan(10);
    const w = kiln(3);
    w.arenaEventsMet = 1 << ARENA_EVENT_ORDER.indexOf('ventSurge');
    expect(runShape(w).find((c) => c.kind === 'event')?.label).toBe('Hazards: Vent surge');
  });
});
