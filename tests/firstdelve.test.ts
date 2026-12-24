import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { FIRST_DELVE, OPENING_LINES, coachLine } from '../sim/content/firstdelve';
import { genTutorial, hallsCheck, mainRooms, doorRoom } from '../sim/halls';
import { botChoose, botInput } from '../sim/bot';
import { BOSS_FURY, KILN_BOSS_HP, SOLO_TIER_SHARE, TIER_BOSS } from '../sim/world';
import { harderOff } from './harderoff';

harderOff();

const inner = (w: World) => w as unknown as { keyHp: number; keyDmg: number };

describe('L1: the first delve', () => {
  it('fixes the teaching route and softens foes in the Kiln at tier 1, solo', () => {
    const w = new World({ seed: 3, dungeon: 'kiln', tier: 1, omens: [], cls: 'duskblade', firstDelve: true });
    expect(w.firstDelve).toBe(true);
    expect(w.route).toEqual(FIRST_DELVE.route);
    expect(inner(w).keyHp).toBeCloseTo(FIRST_DELVE.hp);
    expect(inner(w).keyDmg).toBeCloseTo(FIRST_DELVE.dmg);
  });

  it('offers no forks, so a named gate never replaces a lesson', () => {
    const w = new World({ seed: 3, dungeon: 'kiln', tier: 1, omens: [], cls: 'emberwright', firstDelve: true });
    const x = w as unknown as { encounter: number; openFork(): void };
    for (let k = 1; k <= 3; k++) {
      x.encounter = k;
      x.openFork();
      expect(w.phase).toBe('intro');
    }
    expect(w.route).toEqual(FIRST_DELVE.route);
  });

  it('does nothing anywhere else: another tier, dungeon, a bounty or a party', () => {
    const cases = [
      { tier: 2 },
      { dungeon: 'foundry' as const, tier: 1 },
      { tier: 1, bounty: 20000 },
      { tier: 1, party: [{ cls: 'lumen' as const }] },
    ];
    for (const c of cases) {
      const w = new World({ seed: 3, dungeon: 'kiln', omens: [], cls: 'emberwright', firstDelve: true, ...c });
      expect(w.firstDelve).toBe(false);
      expect(inner(w).keyDmg).toBe(1);
    }
  });

  it('a plain first-tier run is unchanged by the option being off', () => {
    const a = new World({ seed: 9, dungeon: 'kiln', tier: 1, omens: [], cls: 'emberwright' });
    const b = new World({ seed: 9, dungeon: 'kiln', tier: 1, omens: [], cls: 'emberwright', firstDelve: false });
    expect(a.route).toEqual(b.route);
  });

  it('coaches every fight on the route, naming the hero\'s interrupt where it matters', () => {
    // The opening (opening.md): R1 names the first button; R3's red and R5's blue lines come at the moment (client/coach.ts),
    // so those rooms open on an empty line; without F the caster's room says to step out instead.
    for (const id of FIRST_DELVE.route) expect(coachLine(id, 'Quench'), id).toBeDefined();
    expect(coachLine('pack', 'Quench', 'Flame Wave')).toBe('Your attack fires on its own. Hounds bite up close: Roll away.');
    expect(coachLine('wardens', 'Quench')).toBe('');
    expect(coachLine('brute', 'Quench')).toBe('');
    expect(coachLine('brute')).toContain('step out');
    expect(coachLine('kilnMother', 'Quench')).toBe('Roll out of the red. Quench her blue cast.');
    expect(OPENING_LINES.quench('Quench')).toBe('A blue bar is a cast. Tap Quench, the blue button, to splash water and stop it.');
    expect(OPENING_LINES.quench('Hush')).toBe('A blue bar is a cast. Tap Hush, the blue button, to stop it.');
  });

  it('explains Spark, Heat and Quench in plain lines a kid can read (batch 4 step 4, voice guide: tips 20 words or fewer)', () => {
    const lines = [OPENING_LINES.roll, OPENING_LINES.rollKeys, OPENING_LINES.rollFlick, OPENING_LINES.quench('Quench'), OPENING_LINES.quenchKeys('Quench', 'F'),
      OPENING_LINES.draft, OPENING_LINES.draftHold, OPENING_LINES.draftHover, OPENING_LINES.cast('Heat'), OPENING_LINES.castKeys('Heat', 'Q')];
    for (const l of lines) expect(l.split(/\s+/).length, l).toBeLessThanOrEqual(20);
    expect(OPENING_LINES.draft).toMatch(/^Sparks are /);
    expect(OPENING_LINES.cast('Heat')).toMatch(/^Heat is your skill fuel/);
    expect(OPENING_LINES.roll).toMatch(/flick the stick/);
    expect(coachLine('maelra', 'Kick')).toBeUndefined();
  });

  it('is room to room on its own small map: four round rooms in a line, one fight each, and the door guard last', () => {
    const w = new World({ seed: 3, dungeon: 'kiln', tier: 1, omens: [], cls: 'lumen', firstDelve: true, halls: true });
    const m = w.halls!;
    expect(m).not.toBeNull();
    expect(m.rooms.map((r) => r.id)).toEqual(['R0', 'R1', 'R3', 'R5', 'door']);
    expect(m.rooms.every((r) => r.shape === 'round')).toBe(true);
    expect(m.packs.map((p) => `${p.role}:${p.enc}`)).toEqual(['A:pack', 'B:wardens', 'C:brute']);
    // Three hounds, one slammer, one caster, and none of them trash.
    expect(m.packs.map((p) => p.foes.map((f) => f.kind).join(','))).toEqual(['cinderhound,cinderhound,cinderhound', 'husk', 'cinderBrute']);
    expect(m.packs.some((p) => p.trash)).toBe(false);
    expect(m.packs.find((p) => p.guard)?.role).toBe('C');
    expect(m.layoutRooms).toEqual([]);
    expect(mainRooms(m)).toEqual([0, 1, 2, 3, 4]);
    expect(doorRoom(m)).toBe(4);
    // The same for every seed, and it passes design's map checker.
    expect(new World({ seed: 99, dungeon: 'kiln', tier: 1, omens: [], cls: 'bulwark', firstDelve: true, halls: true }).halls!.rooms.map((r) => [r.x, r.y, r.r])).toEqual(m.rooms.map((r) => [r.x, r.y, r.r]));
    const g = genTutorial();
    expect(hallsCheck({ rooms: g.rooms, corridors: g.corridors, door: g.door, packs: g.spots, layoutRooms: g.layoutRooms })).toEqual([]);
  });

  it('a bot clears it and beats the shortened Kiln Mother in a rematch, with Combustion', () => {
    // Epic bosses step 2: a lost fight 1 leads to the rematch (with the Forge's Combustion from the start), which the bot wins.
    const w = new World({ seed: 5, dungeon: 'kiln', tier: 1, omens: [], cls: 'emberwright', firstDelve: true, halls: true, unlockLevel: 1, rematch: 1, bonusSlots: [2] });
    while (w.state !== 'ended' && w.time < 400) {
      if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
      w.step(botInput(w));
    }
    expect(w.summary().victory).toBe(true);
    expect(w.halls!.done).toBe(true);
  });

  it('the Kiln Mother\'s health: the remade fight\'s share by tier (KILN_BOSS_HP), the first delve\'s own', () => {
    const boss = (opts: Partial<ConstructorParameters<typeof World>[0]>) => {
      const w = new World({ seed: 3, dungeon: 'kiln', omens: [], cls: 'emberwright', ...opts });
      const x = w as unknown as { spawn(k: string, x: number, y: number): number; enemies: { maxHp: number }[] };
      return x.enemies[x.spawn('kilnMother', 0, 0)].maxHp;
    };
    const t1 = boss({ tier: 1 }), t2 = boss({ tier: 2 });
    expect(t1).toBeCloseTo(3800 * KILN_BOSS_HP[1] * BOSS_FURY.hp.kiln);
    // Batch 16 step 3: and the solo class's tier 2 share (SOLO_TIER_SHARE), where it has one.
    expect(t2).toBeCloseTo(3800 * 1.22 * KILN_BOSS_HP[2] * BOSS_FURY.hp.kiln * (SOLO_TIER_SHARE.kiln?.emberwright?.[2] ?? 1));
    // Kiln: full growth to tier 3 (the first rule tier), halved above (tiergrowth.ts).
    // Batch 13 step 2: from tier 4 her TIER_BOSS curve and the solo class's share on top.
    expect(boss({ tier: 4 })).toBeCloseTo(3800 * 1.22 ** 2 * 1.11 * BOSS_FURY.hp.kiln * TIER_BOSS.kiln!.hp[4] * TIER_BOSS.kiln!.cls!.emberwright! * (SOLO_TIER_SHARE.kiln?.emberwright?.[4] ?? 1));
    const open = 3800 * FIRST_DELVE.hp * FIRST_DELVE.bossHp * BOSS_FURY.hp.kilnOpen;
    expect(boss({ tier: 1, firstDelve: true })).toBeCloseTo(open * FIRST_DELVE.lose.hp);
    // Rematches: her rematch share, less FIRST_DELVE.rematch.retry for each one after the first, never under minHp.
    const R = FIRST_DELVE.rematch;
    expect(boss({ tier: 1, firstDelve: true, rematch: 1 })).toBeCloseTo(open * R.hp);
    expect(boss({ tier: 1, firstDelve: true, rematch: 3 })).toBeCloseTo(open * R.hp * (1 - 2 * R.retry));
    expect(boss({ tier: 1, firstDelve: true, rematch: 40 })).toBeCloseTo(open * R.hp * R.minHp);
  });
});
