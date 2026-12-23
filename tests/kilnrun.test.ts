import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { HALLS_GEN, TWO_FIGHTS, KILN_ESCORT, KILN_PACK_SIZE, KILN_RUN, KILNTRASH_ONE, doorRoom, genHalls, genFaults, genRoll, kilnPackSize, mainRooms, roomAt } from '../sim/halls';
import { ENCOUNTERS, VISITORS } from '../sim/content/dungeon';
import { DUNGEONS } from '../sim/content/dungeon';
import { RELICS, RELIC, RELIC_IDS } from '../sim/content/relics';
import { applyRun, heroXpToNext, newHero } from '../sim/hero';

const kiln = (seed = 2, more: Partial<ConstructorParameters<typeof World>[0]> = {}) => new World({ seed, tier: 2, halls: true, ...more });
const pack = (w: World, role: string) => w.halls!.packs.find((p) => p.role === role)!;
const put = (w: World, x: number, y: number) => { w.player.x = w.player.px = x; w.player.y = w.player.py = y; };
const run = (w: World, done: () => boolean, max: number) => {
  const end = w.time + max;
  while (w.state !== 'ended' && w.time < end && !done()) {
    if (w.state === 'draft') w.choose(botChoose(w));
    else w.step(botInput(w));
  }
};

describe('1.0 CP2: the Kiln run with one fork (fewer, bigger fights since 21 Dec 2026: two rooms before the boss)', () => {
  it('every seed rolls a map that passes the checker: R0, the fork (hard C, easy F), the door guard E, the door', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const g = genHalls(seed, 'kiln');
      expect(g.tries, `seed ${seed}`).toBeGreaterThanOrEqual(0);
      expect(genFaults(g), `seed ${seed}`).toEqual([]);
      // V6 part 2: the chest room R2 comes after the door alcove when it fits (every seed so far).
      expect(g.rooms.map((r) => r.id)).toEqual(['R0', 'R6', 'R4', 'R5', 'door', ...(g.chest ? ['R2'] : [])]);
      expect(g.spots.map((s) => s.role)).toEqual(['C', 'F', 'E']);
      expect(g.spots.filter((s) => s.fork).map((s) => s.fork)).toEqual(['hard', 'easy']);
    }
    // Most first rolls pass too (the generator rerolls the rest from the seed).
    let ok = 0;
    for (let seed = 1; seed <= 100; seed++) if (!genFaults(genRoll(seed, 0, 'kiln')).length) ok++;
    expect(ok).toBeGreaterThan(10);
  });

  it('two fights before the boss: the walk to the boss door is shorter than any other solo map\'s (HALLS_GEN.runWalk)', () => {
    for (let seed = 1; seed <= 20; seed++) {
      // Batch F: every solo and group place joins TWO_FIGHTS one by one, so the full map is the Pressworks' with the list emptied.
      const k = genHalls(seed, 'kiln');
      const saved = TWO_FIGHTS.splice(0);
      const f = genHalls(seed, 'pressworks');
      TWO_FIGHTS.push(...saved);
      const main = (g: typeof k) => g.rooms.filter((r) => r.main).length;
      expect(main(k)).toBeLessThan(main(f));
    }
    expect(HALLS_GEN.runWalk[1]).toBeLessThanOrEqual(HALLS_GEN.walk[0] + 200);
  });

  it('variety: the entrance and R5 stay Round (two doorways in one curved wall), each fork room rolls Round/Hall/Twin', () => {
    const maps = new Set<string>(), seen = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      const g = genHalls(seed, 'kiln');
      expect(g.tries, `seed ${seed}`).toBeGreaterThanOrEqual(0);
      expect(g.rooms[0].shape ?? 'round', 'R0 stays round').toBe('round');
      expect(g.rooms[3].shape ?? 'round', 'R5 stays round').toBe('round');
      maps.add(g.rooms.map((r) => r.shape ?? 'round').join(','));
      seen.add(`fork:${g.rooms[1].shape}`); seen.add(`fork:${g.rooms[2].shape}`);
      // A fork Twin's pack stands in the half on the path, and its second half points away from the other fork room.
      for (const [i, role] of [[1, 'C'], [2, 'F']] as [number, string][]) {
        const rm = g.rooms[i];
        if (rm.shape !== 'twin') continue;
        const sp = g.spots.find((s) => s.role === role)!;
        const other = g.rooms[i === 1 ? 2 : 1];
        expect(roomAt(g, sp.x, sp.y, 30)).toBe(i);
        expect(Math.sign(rm.x - sp.x)).toBe(Math.sign(sp.x - other.x));
      }
    }
    for (const k of ['fork:round', 'fork:hall', 'fork:twin']) expect(seen, k).toContain(k);
    expect(maps.size).toBeGreaterThanOrEqual(6);
  });

  it('bigger fights: F rolls any KILN_PACK_SIZE size, the door guard brings route[1]\'s trash as an escort (KILN_ESCORT); the special foe stays one', () => {
    for (let seed = 1; seed <= 30; seed++) {
      expect(KILN_PACK_SIZE.sizes).toContain(kilnPackSize(seed, 'F'));
      const w = kiln(seed);
      const E = pack(w, 'E');
      const esc = E.foes.filter((f) => f.trash).length - (E.visit ? VISITORS[E.visit].n : 0);
      const want = ENCOUNTERS[w.route[KILN_ESCORT.of.E!]].spawns.reduce((n, sp) => n + (KILNTRASH_ONE.includes(sp.kind) ? sp.n : Math.round(sp.n * KILN_ESCORT.size)), 0);
      expect(esc, `seed ${seed}`).toBe(want);
      expect(E.foes.length).toBe(ENCOUNTERS[E.enc].spawns.reduce((n, sp) => n + sp.n, 0) + esc + (E.visit ? VISITORS[E.visit].n : 0));
    }
    // The escort's foes are at trash health.
    const w = kiln(3);
    const E = pack(w, 'E');
    (w as unknown as { hallsWake(k: number): void }).hallsWake(w.halls!.packs.indexOf(E));
    const k = w.halls!.packs.indexOf(E);
    const woke = w.enemies.filter((e) => e.alive && e.pack === k);
    expect(woke.length).toBe(E.foes.length);
    // The ease-in (2nd and 3rd delve) keeps its own small packs.
    const e = kiln(5, { tier: 1, runsDone: 1 });
    expect(e.easeIn).toBeGreaterThan(0);
    for (const p of e.halls!.packs.filter((q) => q.trash)) expect(p.foes.length).toBeLessThanOrEqual(ENCOUNTERS[p.enc].spawns.reduce((n, sp) => n + sp.n, 0));
  });

  it('two Sparks at the entrance (KILN_RUN.startSparks, and the door guard\'s: batch 16 step 5zzzr): not on the opening', () => {
    const w = kiln(4);
    expect(w.player.level).toBe(2 + KILN_RUN.startSparks);
    expect(w.player.pendingLevels).toBe(1 + KILN_RUN.startSparks);
    const first = new World({ seed: 4, tier: 1, halls: true, firstDelve: true });
    expect(first.player.level).toBe(1);
  });

  it('the packs: C the named foe, F a trash opener not on the route, E the door guard; no side rooms', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const w = kiln(seed);
      expect(w.halls!.packs.map((p) => p.role)).toEqual(['C', 'F', 'E']);
      expect(pack(w, 'C').enc).toBe(w.route[2]);
      expect(pack(w, 'E').enc).toBe(w.route[3]);
      expect(pack(w, 'E').guard).toBe(true);
      expect(DUNGEONS.kiln.openers).toContain(pack(w, 'F').enc);
      expect(w.route).not.toContain(pack(w, 'F').enc);
      expect(pack(w, 'F').trash).toBe(true);
      expect(pack(w, 'C').trash).toBeFalsy();
      expect(w.halls!.packs.every((p) => p.main && p.roomWake)).toBe(true);
    }
  });

  it('a pack wakes as soon as a hero steps into its room, so no pull can be walked round', () => {
    const w = kiln(3);
    const m = w.halls!;
    const a = pack(w, 'E');
    const rm = m.rooms[a.room];
    // Just inside the room, well outside the old 200 reach.
    put(w, rm.x, rm.y + rm.r - 30);
    expect(roomAt(m, w.player.x, w.player.y)).toBe(a.room);
    w.step({ x: 0, y: 0 });
    expect(a.state).toBe('awake');
  });

  it('taking one door of the fork sends the other pack away; the hard door pays a rare roll, the easy door an extra Spark', () => {
    const picks: Record<string, number> = {};
    for (const fork of ['hard', 'easy'] as const) {
      const w = kiln(4, { invulnerable: true });
      const m = w.halls!;
      const mine = m.packs.find((p) => p.fork === fork)!;
      const other = m.packs.find((p) => p.fork && p.fork !== fork)!;
      const rm = m.rooms[mine.room];
      const p0 = w.player.pendingLevels;
      put(w, rm.x, rm.y);
      w.step({ x: 0, y: 0 });
      expect(mine.state).toBe('awake');
      expect(other.state).toBe('cleared');
      expect(other.skipped).toBe(true);
      expect(mainRooms(m)).toContain(mine.room);
      let drops = 0, chests = 0;
      let pending = -1;
      const levelBefore = w.player.level;
      // Clear it at once: every foe of the pack falls.
      for (const e of w.enemies) if (e.alive && e.pack === m.packs.indexOf(mine)) e.hp = 1;
      for (let n = 0; n < 1200 && mine.state !== 'cleared'; n++) {
        for (const e of w.enemies) if (e.alive) e.hp = Math.min(e.hp, 1);
        // The easy door is "Carry the ember" (top ten step 4): it clears once its embers are set, not on kills alone.
        if (w.emberJob) for (const e of w.emberJob.embers) e.set = true;
        w.step({ x: 0, y: 0 });
        drops += w.events.filter((e) => e.type === 'drop' || e.type === 'loot').length;
        chests += w.events.filter((e) => e.type === 'chest').length;
        pending = w.player.pendingLevels;
      }
      expect(mine.state).toBe('cleared');
      // 1.0 CP4 (blueprints.md step 3): only a cleared hard door marks the run for its better Blueprint chance.
      expect(w.summary().forkHard).toBe(fork === 'hard' ? true : undefined);
      expect(w.player.level).toBeGreaterThan(levelBefore);
      // (A Cinder Brute's elite chest is a free pick of its own.)
      picks[fork] = pending - p0 - (w.player.level - levelBefore) - chests;
      picks[fork + 'Drops'] = drops;
    }
    // Each level is a pick; the easy door adds one more.
    expect(picks.hard).toBe(0);
    expect(picks.easy).toBe(1);
    // The hard door's foes are a named pack (a bag, plus the rare roll); the easy door's are trash (no bag).
    expect(picks.hardDrops).toBeGreaterThanOrEqual(2);
    expect(picks.easyDrops).toBe(0);
  });

  it('bots walk it to the boss down either door, and pick a Relic after the door guard', () => {
    for (const seed of [1, 2]) {
      const w = kiln(seed, { invulnerable: true, cls: 'duskblade' });
      run(w, () => w.bossSpawned, 400);
      expect(w.bossSpawned, `seed ${seed}`).toBe(true);
      expect(w.halls!.seen[doorRoom(w.halls!)]).toBe(true);
      // Odd seeds take the hard door, even ones the easy door.
      const taken = w.halls!.packs.find((p) => p.fork && !p.skipped)!;
      expect(taken.fork).toBe(seed & 1 ? 'hard' : 'easy');
      expect(w.player.relic && RELIC_IDS.includes(w.player.relic)).toBe(true);
    }
  });
});

describe('1.0 CP2: Relics replace potions and in-run quests', () => {
  it('there are 12 (4 at CP2, 8 more at CP4), each with one line', () => {
    expect(RELIC_IDS).toHaveLength(12);
    for (const id of RELIC_IDS) expect(RELICS[id].text.length).toBeGreaterThan(20);
  });

  it('the door guard\'s clear offers 2 of them, alone; never on the first delve', () => {
    const w = kiln(5, { invulnerable: true });
    run(w, () => w.state === 'draft' && !!w.choices[0]?.relic, 400);
    expect(w.choices).toHaveLength(2);
    expect(pack(w, 'E').state).toBe('cleared');
    expect(w.player.pendingLevels).toBe(0);
    expect(new Set(w.choices.map((c) => c.relic)).size).toBe(2);
    const first = new World({ seed: 5, tier: 1, halls: true, firstDelve: true, invulnerable: true });
    let offered = false;
    const end = first.time + 400;
    while (first.state !== 'ended' && first.time < end && !first.bossSpawned) {
      if (first.state === 'draft') { offered ||= !!first.choices[0]?.relic; first.choose(0); } else first.step(botInput(first));
    }
    expect(first.bossSpawned).toBe(true);
    expect(offered).toBe(false);
    expect(first.player.relic).toBeUndefined();
  });

  it('Spare Wick: lower health, and the first fatal blow leaves a quarter', () => {
    const w = kiln(6);
    const inner = w as unknown as { takePick(o: unknown): void; hurtPlayer(a: number, s?: number, u?: boolean): void };
    const max = w.player.maxHp;
    inner.takePick({ id: 'relic', nextRank: 1, relic: 'spareWick' });
    expect(w.player.maxHp).toBeCloseTo(max * RELIC.wickMaxHp, 6);
    inner.hurtPlayer(w.player.maxHp * 5, -1, true);
    expect(w.player.hp).toBeCloseTo(w.player.maxHp * RELIC.wickHp, 6);
    w.player.shieldT = 0;
    inner.hurtPlayer(w.player.maxHp * 5, -1, true);
    expect(w.player.hp).toBeLessThanOrEqual(0);
  });

  it('Loose Lid: the boss boils over 30 s sooner', () => {
    const w = kiln(6);
    const before = w.boilAfter('kilnMother')!;
    (w as unknown as { takePick(o: unknown): void }).takePick({ id: 'relic', nextRank: 1, relic: 'looseLid' });
    expect(w.boilAfter('kilnMother')).toBe(before - RELIC.lidSooner);
  });

  it('Fire Brick: less from a hit standing still, more on the move', () => {
    // One hit on a fresh hero each time, against the same hit without it.
    const hit = (moving: boolean, brick: boolean) => {
      const w = kiln(6);
      const inner = w as unknown as { takePick(o: unknown): void; hurtPlayer(a: number, s?: number, u?: boolean): void };
      if (brick) inner.takePick({ id: 'relic', nextRank: 1, relic: 'fireBrick' });
      w.player.moving = moving;
      const hp = w.player.hp;
      inner.hurtPlayer(50, -1, true);
      return hp - w.player.hp;
    };
    expect(hit(false, true)).toBeCloseTo(hit(false, false) * RELIC.brickStill, 4);
    expect(hit(true, true)).toBeCloseTo(hit(true, false) * RELIC.brickMoving, 4);
  });

  it('no potion or quest is left in a run', () => {
    const w = kiln(2) as unknown as Record<string, unknown>;
    expect(w.potion).toBeUndefined();
    expect(w.quests).toBeUndefined();
  });
});

describe('QA M5: the first win reaches hero level 2', () => {
  it('a short tutorial win that earns under a level still ends at level 2', () => {
    const h = newHero();
    const r = applyRun(h, 1, { victory: true, time: 100, kills: 30, level: 5, tier: 1 } as never, false);
    expect(h.level).toBe(2);
    expect(r.heroXp).toBeGreaterThanOrEqual(heroXpToNext(1));
    // Only the first: a second short win pays what it earns.
    const lvl = h.xp;
    applyRun(h, 2, { victory: true, time: 10, kills: 0, level: 5, tier: 1 } as never, false);
    expect(h.xp - lvl).toBeLessThan(heroXpToNext(2));
  });
});

describe('CP2 Kiln panel (27 Nov): the run leaves a trace of its choices', () => {
  it("the end screen's shape names the fork door taken and the Relic picked", async () => {
    const { runShape } = await import('../sim/runshape');
    const w = kiln(3);
    expect(runShape(w).find((c) => c.kind === 'door')).toBeUndefined();
    pack(w, 'F').state = 'cleared';
    pack(w, 'C').state = 'cleared';
    pack(w, 'C').skipped = true;
    w.player.relic = 'fireBrick';
    const shape = runShape(w);
    expect(shape.find((c) => c.kind === 'door')?.label).toBe('Easy door: +1 card pick');
    expect(shape.find((c) => c.kind === 'relic')?.label).toBe(`Your power: ${RELICS.fireBrick.name}. ${RELICS.fireBrick.text}`);
  });
});
