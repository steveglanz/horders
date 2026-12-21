import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { TWO_FIGHTS } from '../sim/halls';
import { PLACE_VISITORS, VISITORS, visitorBanner, visitorLine, type DungeonId, type VisitorId } from '../sim/content/dungeon';
import { ENEMIES } from '../sim/content/enemies';

// Variety V5 (docs/design/variety.md): a pair of foes from a neighbouring place joins one trash room each delve.
const run = (seed: number, dungeon: DungeonId, extra: Record<string, unknown> = {}) =>
  new World({ seed, dungeon, tier: dungeon === 'kiln' ? 2 : 13, cls: 'emberwright', halls: true, ...extra });

describe('V5 variety: visitors', () => {
  it('every solo place sees each of its visitors within 40 seeds, in an A or B trash room (the Kiln run: the door guard\'s escort)', () => {
    for (const [place, list] of Object.entries(PLACE_VISITORS) as [DungeonId, VisitorId[]][]) {
      const seen = new Set<VisitorId>();
      for (let s = 1; s <= 40; s++) {
        const packs = run(s, place).halls!.packs.filter((p) => p.visit);
        expect(packs.length).toBe(1);
        const p = packs[0];
        // Fewer, bigger fights (batch F): a TWO_FIGHTS place's visitors join B's trash room or the door guard's escort.
        if (place === 'kiln') expect(p.role === 'E' && p.foes.some((f) => f.trash)).toBe(true);
        else if (TWO_FIGHTS.includes(place)) expect((p.role === 'B' && p.trash) || (p.role === 'E' && p.foes.some((f) => f.trash))).toBe(true);
        else expect(p.trash && p.main && (p.role === 'A' || p.role === 'B')).toBe(true);
        const v = VISITORS[p.visit!];
        expect(p.foes.filter((f) => f.kind === v.kind).length).toBeGreaterThanOrEqual(v.n);
        seen.add(p.visit!);
      }
      expect([...seen].sort()).toEqual([...list].sort());
    }
  });

  it('takes nothing from the run rng: the route and every other pack are as without visitors', () => {
    const keep = PLACE_VISITORS.kiln;
    const a = run(7, 'kiln');
    PLACE_VISITORS.kiln = [];
    const b = run(7, 'kiln');
    PLACE_VISITORS.kiln = keep;
    expect(a.route).toEqual(b.route);
    const v = VISITORS[a.halls!.packs.find((p) => p.visit)!.visit!];
    a.halls!.packs.forEach((p, k) => expect(p.foes.length).toBe(b.halls!.packs[k].foes.length + (p.visit ? v.n : 0)));
  });

  it('no visitors in the opening, the ease-in or Quick Delve', () => {
    expect(new World({ seed: 3, dungeon: 'kiln', tier: 1, cls: 'emberwright', halls: true, firstDelve: true }).halls!.packs.some((p) => p.visit)).toBe(false);
    expect(run(3, 'kiln', { runsDone: 1, tier: 1 }).halls!.packs.some((p) => p.visit)).toBe(false);
    expect(run(3, 'kiln', { bounty: 0 }).halls!.packs.some((p) => p.visit)).toBe(false);
  });

  it('the banner line names the place and the foes', () => {
    expect(visitorLine('kettles')).toBe('Visitors from the Drowned Foundry: 2 Kettles.');
    for (const v of Object.values(VISITORS)) expect(ENEMIES[v.kind]).toBeTruthy();
  });

  it('visitors get a short banner of their own, and skip a tip the fight already gave', () => {
    // Andirons lunge like hounds: in a hound fight their tip would repeat the fight's.
    expect(visitorBanner('andirons', 'houndSpout', true)).toEqual({ title: 'Visitors', sub: '2 Andirons from the Hammerdeep.', short: '2 Andirons from the Hammerdeep.', tipShown: false });
    const fresh = visitorBanner('andirons', 'wardens', true);
    expect(fresh.tipShown).toBe(true);
    expect(fresh.sub).toBe(`2 Andirons from the Hammerdeep. ${VISITORS.andirons.tip}`);
    // A short phone's one-line banner keeps the tip in a few words.
    expect(fresh.short).toBe('2 Andirons: step aside on a red line.');
    expect(visitorBanner('kettles', 'wardens', false).sub).toBe('2 Kettles from the Drowned Foundry.');
    for (const v of Object.values(VISITORS)) for (const k of v.knows) expect(ENEMIES[k]).toBeTruthy();
  });

  it('the waking pack says who visits', () => {
    const w = run(5, 'kiln');
    const k = w.halls!.packs.findIndex((p) => p.visit);
    const evs: unknown[] = [];
    (w as unknown as { hallsWake(k: number): void }).hallsWake(k);
    evs.push(...w.events);
    expect(evs.some((e) => (e as { type: string; visit?: string }).type === 'encounterStart' && (e as { visit?: string }).visit === w.halls!.packs[k].visit)).toBe(true);
  });
});
