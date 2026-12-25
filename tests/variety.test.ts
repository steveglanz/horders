import { describe, expect, it } from 'vitest';
import { World, VARIETY, LAYOUT, LAYOUTS, KILN_DRAW, KILN_TURN, KILN_VARIANTS, KM_ARENA, type KilnVariant, ECHO, MAELRA_VARIANTS, MAELRA_ECHO, MAELRA_ECHOES, SLUICETIDE, MAELRA_SEAL, LENS_VARIANTS, GLINTFALL, NHEVRA_VARIANTS, NHEVRA_ECHO, NHEVRA_RIME_ECHOES, EMBERDRIFT, CREEPING_RIME, HESSA_VARIANTS, HESSA_ECHO, OUTSURGE, WHIRL, ONDREL_VARIANTS, GROUP_ECHO, FORK_FURY, IRONLOAD, HOMEWARD, YSMERET_VARIANTS, WANDER, ROLLING, YSMERET, SLAG_VARIANTS, SLAG_ECHO, RAID_ECHO, BRIM, OVERFLOW, SLAG, ARENA_EVENTS, ARENA_EVENT_POOLS, STAGE1_VERSIONS, ARENA, FOUNDRY, COLD } from '../sim/world';
import { applySnapshot, snapshot } from '../sim/netsync';
import { botChoose, botInput } from '../sim/bot';
import { DUNGEONS, ENCOUNTERS, rollRoute, bossVersion, versionTitle } from '../sim/content/dungeon';
import { FIRST_DELVE } from '../sim/content/firstdelve';
import { ENEMIES, EnemyKind, LIKE, like } from '../sim/content/enemies';
import { HEAT_IDS, HEAT_POOLS, HEAT_TUNING, heatFits, heatFor, heatForRun } from '../sim/content/heat';
import { applyRun, newHero } from '../sim/hero';
import { plantOff } from './plantoff';

// Seeded fights from before strict PLANT (14 Dec 2026); tests/plant.test.ts and the fight-budget gate cover PLANT.
plantOff();

type Inner = {
  spawn(kind: string, x: number, y: number): number;
  runAbilities(i: number, dt: number): void;
  finishCast(i: number): void;
  runStationary(i: number, dt: number): void;
};

/** A Kiln fight with every foe cleared, so a test can place its own. */
function kiln(): { w: World; inner: Inner } {
  const w = new World({ seed: 3, dungeon: 'kiln', tier: 1, omens: [], cls: 'emberwright' });
  const inner = w as unknown as Inner;
  for (const e of w.enemies) e.alive = false;
  w.player.x = 0; w.player.y = 0;
  return { w, inner };
}

const step = (w: World, n: number) => { for (let k = 0; k < n; k++) w.step({ mx: 0, my: 0 } as never); };

describe('V1 variety: the Kiln\'s new foes', () => {
  it('the Kiln draws from 5 openers and 4 named fights, and the first delve keeps its fixed route', () => {
    const d = DUNGEONS.kiln;
    expect(d.openers).toHaveLength(5);
    expect(d.named).toHaveLength(4);
    for (const id of [...d.openers, ...d.named]) expect(ENCOUNTERS[id]).toBeDefined();
    const seen = new Set<string>();
    for (let s = 0; s < 40; s++) { let n = s; seen.add(rollRoute((k) => (n = (n * 7 + 3) % 97) % k, 'kiln').join(',')); }
    expect(seen.size).toBeGreaterThan(20);
    // 1.0 CP3 (docs/design/kiln-foes.md): the Kiln's trash packs are its own, and each mixes two foes.
    for (const id of d.openers) {
      expect(new Set(ENCOUNTERS[id].spawns.map((s) => s.kind)).size, id).toBe(2);
      for (const o of Object.values(DUNGEONS)) if (o.id !== 'kiln') expect(o.openers, `${o.id} ${id}`).not.toContain(id);
    }
    expect(FIRST_DELVE.route).toEqual(['pack', 'wardens', 'brute', 'kilnMother']);
  });

  it('an Ember Spitter backs off when you close in, and lobs a fire circle where you stand', () => {
    const { w, inner } = kiln();
    const i = inner.spawn('emberSpitter', 100, 0);
    const e = w.enemies[i];
    e.abilityT = 99;
    step(w, 10);
    expect(Math.hypot(e.x, e.y)).toBeGreaterThan(100); // moved away from the hero
    e.abilityT = 0;
    w.player.x = e.x - 200; w.player.y = e.y;
    inner.runAbilities(i, 0.01);
    expect(e.castId).toBe('emberLob');
    const t = w.telegraphs.find((q) => q.alive && q.owner === i)!;
    expect(t.shape).toBe('circle');
    expect(t.r).toBe(VARIETY.lobRadius);
    expect(t.x).toBeCloseTo(w.player.x, 5);
    expect(w.events.some((ev) => ev.type === 'spitLob')).toBe(true);
  });

  it('an Ashbuck shows its lane, then charges straight down it', () => {
    const { w, inner } = kiln();
    const i = inner.spawn('ashbuck', 250, 0);
    const e = w.enemies[i];
    e.abilityT = 0;
    inner.runAbilities(i, 0.01);
    expect(e.castId).toBe('charge');
    const t = w.telegraphs.find((q) => q.alive && q.owner === i)!;
    expect(t.shape).toBe('cone');
    expect(t.angle).toBeCloseTo(Math.PI, 3); // toward the hero at the origin
    inner.finishCast(i);
    expect(w.events.some((ev) => ev.type === 'charge')).toBe(true);
    const x0 = e.x;
    w.player.x = 0; w.player.y = 300; // the hero steps aside: the charge doesn't steer
    step(w, 6);
    expect(x0 - e.x).toBeGreaterThan(100);
    expect(Math.abs(e.y)).toBeLessThan(40);
  });

  it('a Hollow Rift in a dungeon fight keeps at most riftCap Ashlings out', () => {
    const { w, inner } = kiln();
    const r = inner.spawn('rift', 200, 0);
    for (let k = 0; k < 10; k++) { w.enemies[r].abilityT = 0; inner.runStationary(r, 0.01); }
    expect(w.enemies.filter((e) => e.alive && e.kind === 'ashling').length).toBe(VARIETY.riftCap);
  });
});

describe('V2 variety: arena layouts', () => {
  type L = { rollLayout(id: string): void; layoutClock(dt: number): void; clampArena(o: { x: number; y: number }, r: number): void; encounter: number };

  it('Kiln fights roll layouts from the seed alone; the Kiln Mother\'s room follows her version; the first delve stays open', () => {
    const seen = new Set<string>(), bossRooms = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const w = new World({ seed, dungeon: 'kiln', tier: 1, omens: [], cls: 'emberwright' });
      const q = w as unknown as L;
      q.encounter = 1;
      q.rollLayout('pack');
      seen.add(w.layout);
      const again = new World({ seed, dungeon: 'kiln', tier: 1, omens: [], cls: 'emberwright' });
      (again as unknown as L).encounter = 1;
      (again as unknown as L).rollLayout('pack');
      expect(again.layout).toBe(w.layout);
      q.rollLayout('kilnMother');
      expect(w.layout).toBe(KM_ARENA[(w as unknown as { rollKilnVariant(): KilnVariant }).rollKilnVariant()]);
      bossRooms.add(w.layout);
    }
    expect([...seen].sort()).toEqual([...new Set(LAYOUTS.kiln)].sort());
    // V3 (12 Dec): all three of her rooms show up in 30 seeds.
    expect([...bossRooms].sort()).toEqual(['open', 'pillars', 'vents']);
    const firstBoss = new World({ seed: 4, dungeon: 'kiln', tier: 1, omens: [], cls: 'emberwright', firstDelve: true });
    (firstBoss as unknown as L).rollLayout('kilnMother');
    expect(firstBoss.layout).toBe('open');
    const first = new World({ seed: 4, dungeon: 'kiln', tier: 1, omens: [], cls: 'emberwright', firstDelve: true });
    (first as unknown as L).rollLayout('pack');
    expect(first.layout).toBe('open');
    const wrack = new World({ seed: 4, dungeon: 'wrackline', tier: 13, omens: [], cls: 'emberwright' });
    (wrack as unknown as L).rollLayout('lurkers');
    expect(wrack.layout).toBe('open');
  });

  it('stones block, lava burns only inside its width, and vents flare one at a time', () => {
    const w = new World({ seed: 2, dungeon: 'kiln', tier: 1, omens: [], cls: 'emberwright' });
    const q = w as unknown as L;
    w.stones = [{ x: 100, y: 0, r: LAYOUT.stoneRadius }];
    const o = { x: 100, y: 5 };
    q.clampArena(o, 10);
    expect(Math.hypot(o.x - 100, o.y)).toBeGreaterThanOrEqual(LAYOUT.stoneRadius + 10 - 1e-6);
    w.layout = 'channel';
    w.lava = [{ x1: -500, y1: 0, x2: 500, y2: 0, w: LAYOUT.lavaWidth }];
    w.player.x = 0; w.player.y = 10;
    const hp = w.player.hp;
    q.layoutClock(1);
    expect(w.player.hp).toBeLessThan(hp);
    w.player.hp = w.player.maxHp; w.player.y = LAYOUT.lavaWidth;
    q.layoutClock(1);
    expect(w.player.hp).toBe(w.player.maxHp);
    w.lava = [];
    w.layout = 'vents';
    w.flareVents = [{ x: 200, y: 0 }, { x: -200, y: 0 }];
    (w as unknown as { flareT: number }).flareT = 0;
    q.layoutClock(0.01);
    expect(w.telegraphs.filter((t) => t.alive)).toHaveLength(1);
    expect(w.events).toContainEqual({ type: 'ventFlare', x: 200, y: 0 });
  });

  it('a bot pressed against the lava by a Brute crosses it, and otherwise keeps off it', () => {
    const w = new World({ seed: 2, dungeon: 'kiln', tier: 1, omens: [], cls: 'emberwright' });
    while (!(w.phase === 'fight' && w.enemies.some((e) => e.alive))) w.step(botInput(w));
    for (const e of w.enemies) e.alive = false;
    const q = w as unknown as { spawn(kind: string, x: number, y: number): number };
    w.lava = [{ x1: 0, y1: -500, x2: 0, y2: 500, w: LAYOUT.lavaWidth }];
    w.player.x = -(LAYOUT.lavaWidth / 2 + 20); w.player.y = 0;
    const calm = botInput(w);
    expect(calm.x).toBeLessThan(0);
    const b = q.spawn('cinderBrute', -150, 0);
    w.enemies[b].castId = '';
    const pressed = botInput(w);
    expect(pressed.x).toBeGreaterThan(0);
  });

  it('online co-op: a guest sees the same layout', () => {
    const w = new World({ seed: 2, dungeon: 'kiln', tier: 1, omens: [], cls: 'emberwright' });
    w.layout = 'pillars';
    w.stones = [{ x: 1, y: 2, r: 3 }];
    w.lava = [{ x1: 0, y1: 0, x2: 1, y2: 1, w: 70 }];
    w.flareVents = [{ x: 5, y: 6 }];
    const g = new World({ seed: 2, dungeon: 'kiln', tier: 1, omens: [], cls: 'emberwright' });
    applySnapshot(g, JSON.parse(JSON.stringify(snapshot(w))), 1);
    expect(g.layout).toBe('pillars');
    expect(g.stones).toEqual(w.stones);
    expect(g.lava).toEqual(w.lava);
    expect(g.flareVents).toEqual(w.flareVents);
  });
});

describe('V3 variety: the Kiln Mother\'s Kiln Draw', () => {
  type B = Inner & { bossIndex: number; bossSpawned: boolean; bossPhase: number; rollKilnVariant(): string; runBoss(i: number, dt: number): void };

  /** A Kiln fight with only the Kiln Mother up, in phase 2, Cataclysm due now. */
  function mother(variant: 'cataclysm' | 'draw' | 'turning'): { w: World; q: B; b: number } {
    const { w, inner } = kiln();
    const q = inner as B;
    const b = q.spawn('kilnMother', 0, 0);
    q.bossIndex = b; q.bossSpawned = true;
    w.bossVariant = variant;
    const e = w.enemies[b];
    e.hp = e.maxHp * 0.5;
    q.bossPhase = 2;
    e.aux = 0;
    w.player.x = 200; w.player.y = 0;
    return { w, q, b };
  }

  it('rolls from the seed alone, both versions show up, and the first delve keeps Molten Cataclysm', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const a = new World({ seed, dungeon: 'kiln', tier: 1, omens: [], cls: 'emberwright' }) as unknown as B;
      const b = new World({ seed, dungeon: 'kiln', tier: 1, omens: [], cls: 'emberwright' }) as unknown as B;
      expect(a.rollKilnVariant()).toBe(b.rollKilnVariant());
      seen.add(a.rollKilnVariant());
    }
    expect([...seen].sort()).toEqual([...KILN_VARIANTS].sort());
    for (let seed = 1; seed <= 10; seed++) {
      const f = new World({ seed, dungeon: 'kiln', tier: 1, omens: [], cls: 'emberwright', firstDelve: true }) as unknown as B;
      expect(f.rollKilnVariant()).toBe('cataclysm');
    }
  });

  it('phase 1 is the same in both: Molten Cataclysm', () => {
    const { w, q, b } = mother('draw');
    q.bossPhase = 1;
    w.enemies[b].hp = w.enemies[b].maxHp;
    q.runBoss(b, 0.01);
    expect(w.enemies[b].castId).toBe('cataclysm');
  });

  it('from phase 2 the draw version breathes in: not interruptible, a fire circle on her, and it pulls you in', () => {
    const { w, q, b } = mother('draw');
    q.runBoss(b, 0.01);
    const e = w.enemies[b];
    expect(e.castId).toBe('kilnDraw');
    expect(e.interruptible).toBe(false);
    const t = w.telegraphs.find((x) => x.alive && x.owner === b)!;
    expect(t.r).toBe(KILN_DRAW.radius);
    expect(t.x).toBe(e.x);
    q.runAbilities(b, 1);
    expect(w.player.x).toBeCloseTo(200 - KILN_DRAW.pull, 5);
    // It never drags you into her body.
    w.player.x = e.def.radius + 13;
    q.runAbilities(b, 1);
    expect(w.player.x).toBeGreaterThanOrEqual(e.def.radius + 12 - 1e-9);
  });

  it('standing still in reach gets you burned; walking out against the pull escapes it', () => {
    for (const walk of [false, true]) {
      const { w, q, b } = mother('draw');
      w.player.x = 120;
      q.runBoss(b, 0.01);
      const hp = w.player.hp;
      for (let k = 0; k < 30 * (KILN_DRAW.cast + 0.2); k++) w.step({ x: walk ? 1 : 0, y: 0 } as never);
      if (walk) expect(w.player.hp).toBe(hp);
      else expect(w.player.hp).toBeLessThan(hp);
    }
  });

  it('the cataclysm version keeps Molten Cataclysm in phase 2', () => {
    const { w, q, b } = mother('cataclysm');
    q.runBoss(b, 0.01);
    expect(w.enemies[b].castId).toBe('cataclysm');
  });

  it('Y3: Turning Fire pours four cones that turn from the hero, flipping way each pour, and holds her other abilities', () => {
    const { w, q, b } = mother('turning');
    q.runBoss(b, 0.01);
    expect(w.enemies[b].castId).toBe('turningFire');
    const cones = w.telegraphs.filter((t) => t.alive && t.shape === 'cone' && t.r === KILN_TURN.reach);
    expect(cones.length).toBe(KILN_TURN.cones);
    const dir = w.turnDir;
    cones.forEach((t, k) => {
      // The first cone points at the hero (at +x), each next one turned by one arc.
      const want = dir * k * KILN_TURN.arc;
      expect(Math.abs(Math.atan2(Math.sin(t.angle - want), Math.cos(t.angle - want)))).toBeLessThan(1e-6);
      expect(t.dur).toBeCloseTo(KILN_TURN.first + k * KILN_TURN.step, 6);
    });
    const pour = KILN_TURN.first + (KILN_TURN.cones - 1) * KILN_TURN.step;
    expect(w.enemies[b].abilityT).toBeGreaterThanOrEqual(pour);
    for (const t of cones) t.alive = false;
    w.enemies[b].castId = ''; w.enemies[b].aux = 0;
    q.runBoss(b, 0.01);
    expect(w.turnDir).toBe(-dir);
  });

  it('online co-op: a guest sees the same version', () => {
    const w = new World({ seed: 2, dungeon: 'kiln', tier: 1, omens: [], cls: 'emberwright' });
    w.bossVariant = 'draw';
    const g = new World({ seed: 2, dungeon: 'kiln', tier: 1, omens: [], cls: 'emberwright' });
    applySnapshot(g, JSON.parse(JSON.stringify(snapshot(w))), 1);
    expect(g.bossVariant).toBe('draw');
  });
});

describe('V4 variety: the Day\'s Heat', () => {
  type H = { rollLayout(id: string): void; encounter: number; gainXp(v: number): void };
  const opts = { seed: 5, dungeon: 'kiln' as const, tier: 1, omens: [], cls: 'emberwright' as const };

  it('is the same all day for everyone, uses every Heat, and a solo dungeon keeps it at any tier', () => {
    expect(heatFor(20414)).toBe(heatFor(20414));
    const seen = new Set<string>();
    for (let d = 20000; d < 20060; d++) seen.add(heatFor(d));
    expect([...seen].sort()).toEqual([...HEAT_POOLS.kiln!].sort());
    expect(new World({ ...opts, heat: 'quickStudy' }).heat).toBe('quickStudy');
    expect(new World({ ...opts, tier: 2, heat: 'quickStudy' }).heat).toBe('quickStudy');
    // Phase 14 X1: every solo dungeon, every tier; never a group dungeon or a raid.
    expect(new World({ ...opts, tier: 3, heat: 'quickStudy' }).heat).toBe('quickStudy');
    expect(new World({ ...opts, dungeon: 'foundry', tier: 4, heat: 'quickStudy' }).heat).toBe('quickStudy');
    expect(new World({ ...opts, dungeon: 'hammerdeep', tier: 4, heat: 'quickStudy' }).heat).toBe('');
    expect(new World({ ...opts, dungeon: 'crucible', tier: 8, heat: 'richHaul' }).heat).toBe('');
    expect(new World({ ...opts, heat: 'quickStudy', firstDelve: true }).heat).toBe('');
    expect(new World({ ...opts, heat: 'quickStudy', bounty: 20414 }).heat).toBe('');
    expect(new World({ ...opts }).heat).toBe('');
  });

  it('Phase 14 X1: each solo dungeon picks from its own pool, and a floor it has no layout for never comes', () => {
    for (const dg of Object.keys(HEAT_POOLS) as (keyof typeof HEAT_POOLS)[]) {
      const pool = HEAT_POOLS[dg]!;
      const seen = new Set<string>();
      for (let d = 20000; d < 20120; d++) seen.add(heatFor(d, dg));
      expect([...seen].sort(), dg).toEqual([...pool].sort());
      const floors = LAYOUTS[dg] ?? [];
      if (pool.includes('stoneFloor')) expect(floors, dg).toContain('pillars');
      else expect(floors, dg).not.toContain('pillars');
      if (pool.includes('ventFloor')) expect(floors, dg).toContain('vents');
      else expect(floors, dg).not.toContain('vents');
      for (const h of HEAT_IDS) expect(heatFits(dg, h), `${dg} ${h}`).toBe(pool.includes(h));
    }
    // The Kiln's Heat on any day is the V4 pick.
    for (let d = 20000; d < 20060; d++) expect(heatFor(d, 'kiln')).toBe(heatFor(d));
    // Stone Floor can't come to the Glarewell, so the sim drops it; Vent Floor stays.
    expect(new World({ ...opts, dungeon: 'glarewell', tier: 7, heat: 'stoneFloor' }).heat).toBe('');
    expect(new World({ ...opts, dungeon: 'glarewell', tier: 7, heat: 'ventFloor' }).heat).toBe('ventFloor');
    expect(new World({ ...opts, dungeon: 'wrackline', tier: 13, heat: 'ventFloor' }).heat).toBe('');
    // Each dungeon's own Heat comes only there.
    expect(new World({ ...opts, dungeon: 'kiln', tier: 1, heat: 'thickSteam' }).heat).toBe('');
    expect(new World({ ...opts, dungeon: 'foundry', tier: 4, heat: 'thickSteam' }).heat).toBe('thickSteam');
  });

  it('Phase 14 X1: the dungeons\' own Heats change their signature mechanic', () => {
    const base = { seed: 3, omens: [], cls: 'emberwright' as const };
    const sun = new World({ ...base, dungeon: 'glarewell', tier: 7, heat: 'highSun' });
    expect(sun.shadowLen).toBeCloseTo(new World({ ...base, dungeon: 'glarewell', tier: 7 }).shadowLen * HEAT_TUNING.sunShadow, 9);
    const coal = new World({ ...base, dungeon: 'coldmarrow', tier: 10, heat: 'brightCoal' });
    expect(coal.coalMaxR).toBeCloseTo(new World({ ...base, dungeon: 'coldmarrow', tier: 10 }).coalMaxR * HEAT_TUNING.coalRadius, 9);
    const steam = new World({ ...base, dungeon: 'foundry', tier: 4, heat: 'thickSteam' });
    expect(steam.temperEvery).toBeCloseTo(new World({ ...base, dungeon: 'foundry', tier: 4 }).temperEvery * HEAT_TUNING.steamTemper, 9);
    // The getters fall back to the plain tuning on a day without them.
    expect(new World({ ...base, dungeon: 'foundry', tier: 4, heat: 'quickStudy' }).temperEvery).toBe(new World({ ...base, dungeon: 'foundry', tier: 4 }).temperEvery);
  });

  it('a floor Heat fixes every non-boss layout; the Kiln Mother\'s room follows her version (V3, 12 Dec)', () => {
    for (const [heat, layout] of [['stoneFloor', 'pillars'], ['ventFloor', 'vents']] as const) {
      for (let seed = 1; seed <= 6; seed++) {
        const w = new World({ ...opts, seed, heat });
        const q = w as unknown as H;
        q.encounter = 1;
        q.rollLayout('pack');
        expect(w.layout).toBe(layout);
        q.rollLayout('kilnMother');
        expect(w.layout).toBe(KM_ARENA[(w as unknown as { rollKilnVariant(): KilnVariant }).rollKilnVariant()]);
      }
    }
  });

  it('Rich Haul raises loot luck', () => {
    expect(new World({ ...opts, heat: 'richHaul' }).luck).toBeCloseTo(new World({ ...opts }).luck * HEAT_TUNING.richHaulLuck, 9);
  });

  it('Quick Study gives your hero more experience', () => {
    const w = new World({ ...opts, heat: 'quickStudy' });
    expect(w.summary().heat).toBe('quickStudy');
    expect(new World({ ...opts, heat: 'richHaul' }).summary().heat).toBeUndefined();
    const run = { ...w.summary(), victory: true, time: 200, kills: 40 };
    const plain = applyRun(newHero(), 5, { ...run, heat: undefined }, false), quick = applyRun(newHero(), 5, run, false);
    expect(quick.heroXp).toBeCloseTo(plain.heroXp * HEAT_TUNING.quickStudyXp, -1);
    expect(quick.heroXp).toBeGreaterThan(plain.heroXp);
  });


  it('online co-op: a guest sees the same Heat', () => {
    const w = new World({ ...opts, heat: 'ventFloor' });
    const g = new World({ ...opts });
    applySnapshot(g, JSON.parse(JSON.stringify(snapshot(w))), 1);
    expect(g.heat).toBe('ventFloor');
  });
});

describe('V8 variety: the Drowned Foundry', () => {
  type L = { rollLayout(id: string): void; encounter: number };
  it('draws from 5 openers and 3 named fights, all defined', () => {
    const d = DUNGEONS.foundry;
    expect(d.openers).toHaveLength(5);
    expect(d.named).toHaveLength(3);
    for (const id of [...d.openers, ...d.named, ...d.hard]) expect(ENCOUNTERS[id]).toBeDefined();
  });

  it('CP5 (docs/design/foundry-foes.md): its packs are its own foes, two jobs each, and no other place opens with them', () => {
    const d = DUNGEONS.foundry;
    const own = new Set(['ashbuck', 'ashwall', 'glassWarden', 'sluiceCrawler', 'ballast', 'emberTwin']);
    for (const id of [...d.openers, ...d.named, ...d.hard]) for (const s of ENCOUNTERS[id].spawns) expect(own.has(s.kind), `${id} ${s.kind}`).toBe(true);
    for (const id of d.openers) {
      expect(new Set(ENCOUNTERS[id].spawns.map((s) => s.kind)).size, id).toBe(2);
      for (const o of Object.values(DUNGEONS)) if (o.id !== 'foundry') expect(o.openers, `${o.id} ${id}`).not.toContain(id);
    }
  });

  it('CP5 (docs/design/glarewell-foes.md): the Glarewell\'s packs are its own foes, two jobs each, and no other place opens with them', () => {
    const d = DUNGEONS.glarewell;
    const own = new Set(['shade', 'lensbearer', 'brandkeeper', 'lampeye', 'twinLamp']);
    for (const id of [...d.openers, ...d.named, ...d.hard]) for (const s of ENCOUNTERS[id].spawns) expect(own.has(s.kind), `${id} ${s.kind}`).toBe(true);
    expect(d.openers).toHaveLength(5);
    for (const id of d.openers) {
      expect(new Set(ENCOUNTERS[id].spawns.map((s) => s.kind)).size, id).toBe(2);
      for (const o of Object.values(DUNGEONS)) if (o.id !== 'glarewell') expect(o.openers, `${o.id} ${id}`).not.toContain(id);
    }
  });

  it('rolls stones or steam vents but never lava, and Maelra\'s fight stays open', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const w = new World({ seed, dungeon: 'foundry', tier: 4, omens: [], cls: 'emberwright' });
      const q = w as unknown as L;
      q.encounter = 1;
      q.rollLayout('twins');
      seen.add(w.layout);
      q.rollLayout('maelra');
      expect(w.layout).toBe('open');
    }
    expect([...seen].sort()).toEqual(['open', 'pillars', 'vents']);
  });
});

describe('V8 variety: Maelra\'s Sluicetide', () => {
  type M = { spawn(kind: string, x: number, y: number): number; runMaelra(i: number, dt: number): void; startMaelra(): void;
    rollMaelraVariant(): string; bossIndex: number; bossSpawned: boolean; bossPhase: number; temper: number };
  function maelra(variant: 'water' | 'tide' | 'seal'): { w: World; q: M; b: number } {
    const w = new World({ seed: 9, dungeon: 'foundry', tier: 4, omens: [], cls: 'emberwright' });
    const q = w as unknown as M;
    for (const e of w.enemies) e.alive = false;
    const b = q.spawn('maelra', 300, 300);
    q.bossIndex = b; q.bossSpawned = true;
    q.startMaelra();
    w.bossVariant = variant;
    w.enemies[b].hp = w.enemies[b].maxHp * 0.5; // phase 2
    w.enemies[b].abilityT = 99;
    w.player.x = 0; w.player.y = 0;
    return { w, q, b };
  }

  it('rolls from the seed alone, and both versions show up', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const a = new World({ seed, dungeon: 'foundry', tier: 4, omens: [], cls: 'emberwright' }) as unknown as M;
      const b = new World({ seed, dungeon: 'foundry', tier: 4, omens: [], cls: 'emberwright' }) as unknown as M;
      expect(a.rollMaelraVariant()).toBe(b.rollMaelraVariant());
      seen.add(a.rollMaelraVariant());
    }
    expect([...seen].sort()).toEqual([...MAELRA_VARIANTS].sort());
  });

  it('Rising Water shrinks the arena; the Sluicetide keeps it and pushes you one way, then turns', () => {
    const water = maelra('water');
    const full = water.w.arenaR;
    water.q.runMaelra(water.b, 5);
    expect(water.w.arenaR).toBeLessThan(full);
    const { w, q, b } = maelra('tide');
    const r0 = w.arenaR;
    q.runMaelra(b, 0.01);
    expect(w.events.filter((e) => e.type === 'tideTurn')).toHaveLength(1);
    const a0 = w.tideAngle;
    w.player.x = 0; w.player.y = 0;
    q.runMaelra(b, 1);
    expect(w.player.x).toBeCloseTo(Math.cos(a0) * SLUICETIDE.drift, 5);
    expect(w.player.y).toBeCloseTo(Math.sin(a0) * SLUICETIDE.drift, 5);
    expect(w.arenaR).toBe(r0);
    q.runMaelra(b, SLUICETIDE.turnEvery);
    expect(w.events.filter((e) => e.type === 'tideTurn')).toHaveLength(2);
    expect(Math.abs(Math.cos(w.tideAngle - a0) + 1)).toBeGreaterThan(0.01); // never straight back
  });

  it('Y3 Sealed Vents: one vent open, a warning, then the steam moves; only the open vent boils her Temper', () => {
    const { w, q, b } = maelra('seal');
    expect(w.vents.length).toBeGreaterThan(1);
    q.runMaelra(b, 0.01);
    const first = w.openVent;
    expect(first).toBeGreaterThanOrEqual(0);
    expect(w.events.filter((e) => e.type === 'ventShift' && e.stage === 'open')).toHaveLength(1);
    q.runMaelra(b, MAELRA_SEAL.every - MAELRA_SEAL.warn);
    expect(w.nextVent).toBeGreaterThanOrEqual(0);
    expect(w.nextVent).not.toBe(first);
    const next = w.nextVent;
    expect(w.events.some((e) => e.type === 'ventShift' && e.stage === 'warn' && e.vent === next)).toBe(true);
    q.runMaelra(b, MAELRA_SEAL.warn);
    expect(w.openVent).toBe(next);
    expect(w.nextVent).toBe(-1);
    // A sealed vent keeps her Temper; the open one boils it off.
    const e = w.enemies[b];
    const shut = w.vents.findIndex((_, k) => k !== w.openVent);
    q.temper = 3;
    e.x = w.vents[shut].x; e.y = w.vents[shut].y;
    q.runMaelra(b, 0.01);
    expect(q.temper).toBe(3);
    e.x = w.vents[w.openVent].x; e.y = w.vents[w.openVent].y;
    q.runMaelra(b, 0.01);
    expect(q.temper).toBe(0);
  });

  it('Rising Water and the Sluicetide leave every vent open', () => {
    for (const v of ['water', 'tide'] as const) {
      const { w, q, b } = maelra(v);
      q.runMaelra(b, 1);
      expect(w.openVent).toBe(-1);
    }
  });

  it('batch 3 step 4: phase 1 already has a gentler tide', () => {
    const { w, q, b } = maelra('tide');
    w.enemies[b].hp = w.enemies[b].maxHp;
    q.runMaelra(b, 0.01);
    expect(w.events.filter((e) => e.type === 'tideTurn')).toHaveLength(1);
    const a0 = w.tideAngle;
    w.player.x = 0; w.player.y = 0;
    q.runMaelra(b, 1);
    expect(q.bossPhase).toBe(1);
    expect(w.player.x).toBeCloseTo(Math.cos(a0) * SLUICETIDE.drift * STAGE1_VERSIONS.tideDrift, 5);
    expect(w.player.y).toBeCloseTo(Math.sin(a0) * SLUICETIDE.drift * STAGE1_VERSIONS.tideDrift, 5);
  });

  it('batch 3 step 4: phase 1 of a Rising run creeps part way in and stops; a Sealed run has one open vent', () => {
    const water = maelra('water');
    water.w.enemies[water.b].hp = water.w.enemies[water.b].maxHp;
    water.q.runMaelra(water.b, 60);
    const part = ARENA - (ARENA - FOUNDRY.waterMin) * STAGE1_VERSIONS.waterShare;
    expect(water.w.arenaR).toBeCloseTo(part, 5);
    water.q.runMaelra(water.b, 10);
    expect(water.w.arenaR).toBeCloseTo(part, 5);
    // Phase 2 goes on from there to the full rise.
    water.w.enemies[water.b].hp = water.w.enemies[water.b].maxHp * 0.5;
    water.q.runMaelra(water.b, FOUNDRY.waterTime);
    expect(water.w.arenaR).toBeCloseTo(FOUNDRY.waterMin, 5);
    const seal = maelra('seal');
    seal.w.enemies[seal.b].hp = seal.w.enemies[seal.b].maxHp;
    seal.q.runMaelra(seal.b, 0.01);
    expect(seal.w.openVent).toBeGreaterThanOrEqual(0);
    expect(seal.w.arenaR).toBe(ARENA);
    // Off (stress runs, or measuring): phase 1 as before.
    STAGE1_VERSIONS.off = true;
    try {
      const t = maelra('tide');
      t.w.enemies[t.b].hp = t.w.enemies[t.b].maxHp;
      t.q.runMaelra(t.b, 1);
      expect(t.w.events.some((e) => e.type === 'tideTurn')).toBe(false);
      expect(t.w.player.x).toBe(0);
    } finally { STAGE1_VERSIONS.off = false; }
  });

  it('online co-op: a guest sees the same version and current', () => {
    const { w } = maelra('tide');
    w.tideAngle = 1.25;
    const g = new World({ seed: 9, dungeon: 'foundry', tier: 4, omens: [], cls: 'emberwright' });
    applySnapshot(g, JSON.parse(JSON.stringify(snapshot(w))), 1);
    expect(g.bossVariant).toBe('tide');
    expect(g.tideAngle).toBe(1.25);
  });
});

describe('V8 variety: the Glarewell', () => {
  type L = { rollLayout(id: string): void; encounter: number };
  it('draws from 5 openers and 3 named fights, and rolls only vents (it has its own pillars); the Lensmother stays open', () => {
    const d = DUNGEONS.glarewell;
    expect(d.openers).toHaveLength(5);
    expect(d.named).toHaveLength(3);
    for (const id of [...d.openers, ...d.named, ...d.hard]) expect(ENCOUNTERS[id]).toBeDefined();
    const seen = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const w = new World({ seed, dungeon: 'glarewell', tier: 7, omens: [], cls: 'emberwright' });
      const q = w as unknown as L;
      q.encounter = 1;
      q.rollLayout('shades');
      seen.add(w.layout);
      q.rollLayout('lensmother');
      expect(w.layout).toBe('open');
    }
    expect([...seen].sort()).toEqual(['open', 'vents']);
  });
});

describe('V8 variety: the Lensmother\'s Glintfall', () => {
  type G = { spawn(kind: string, x: number, y: number): number; runLensmother(i: number, dt: number): void; rollLensVariant(): string;
    bossIndex: number; bossSpawned: boolean; bossPhase: number; bossBrandT: number; glareT: number; markT: number };
  function lens(variant: 'brand' | 'glint' | 'walk'): { w: World; q: G; b: number } {
    const w = new World({ seed: 6, dungeon: 'glarewell', tier: 7, omens: [], cls: 'emberwright' });
    const q = w as unknown as G;
    for (const e of w.enemies) e.alive = false;
    const b = q.spawn('lensmother', 0, 0);
    q.bossIndex = b; q.bossSpawned = true;
    w.bossVariant = variant;
    q.bossPhase = 2; q.markT = 0; q.bossBrandT = 0; q.glareT = 99;
    w.enemies[b].abilityT = 99;
    return { w, q, b };
  }

  it('rolls from the seed alone, and both versions show up', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const a = new World({ seed, dungeon: 'glarewell', tier: 7, omens: [], cls: 'emberwright' }) as unknown as G;
      const c = new World({ seed, dungeon: 'glarewell', tier: 7, omens: [], cls: 'emberwright' }) as unknown as G;
      expect(a.rollLensVariant()).toBe(c.rollLensVariant());
      seen.add(a.rollLensVariant());
    }
    expect([...seen].sort()).toEqual([...LENS_VARIANTS].sort());
  });

  it('the brand version still casts Twin Brand; the glint version drops light on every standing pillar', () => {
    const brand = lens('brand');
    brand.q.runLensmother(brand.b, 0.01);
    expect(brand.w.enemies[brand.b].castId).toBe('twinBrand');
    const { w, q, b } = lens('glint');
    w.pillars = [0, 1, 2, 3].map((k) => ({ x: 200 * Math.cos(k), y: 200 * Math.sin(k), r: 26, cracked: k === 0 }));
    q.runLensmother(b, 0.01);
    expect(w.enemies[b].castId).toBe('glintfall');
    const ts = w.telegraphs.filter((t) => t.alive && t.owner === b);
    expect(ts).toHaveLength(3);
    for (const t of ts) {
      expect(t.r).toBe(GLINTFALL.radius);
      expect(w.pillars.some((p) => p.x === t.x && p.y === t.y && !p.cracked)).toBe(true);
    }
  });

  it('Y3 Carried Light: from phase 2 each Glare moves the light to her, the shadows point away from her, and no Twin Brand', () => {
    const { w, q, b } = lens('walk');
    w.pillars = [{ x: 200, y: 0, r: 26, cracked: false }];
    // At the centre, the shade is past the pillar on the far side from the centre.
    expect(w.shadowed(260, 0)).toBe(true);
    expect(w.shadowed(140, 0)).toBe(false);
    q.runLensmother(b, 0.01);
    expect(w.enemies[b].castId).not.toBe('twinBrand');
    // Her next Glare starts with her at (400, 0): the light moves there, and the shade flips side.
    w.enemies[b].castId = '';
    w.enemies[b].x = 400; w.enemies[b].y = 0;
    q.glareT = 0;
    q.runLensmother(b, 0.01);
    expect(w.enemies[b].castId).toBe('glare');
    expect(w.lightX).toBe(400);
    expect(w.events.some((e) => e.type === 'lightMove')).toBe(true);
    expect(w.shadowed(140, 0)).toBe(true);
    expect(w.shadowed(260, 0)).toBe(false);
    // Batch 3 step 4: phase 1 carries the light too (the Carrying version shows from the start).
    const one = lens('walk');
    one.q.bossPhase = 1; one.q.glareT = 0;
    one.w.enemies[one.b].x = 400;
    one.q.runLensmother(one.b, 0.01);
    expect(one.w.lightX).toBe(400);
  });

  it('batch 3 step 4: in phase 1 Branding casts one Brand and Glinting drops its light', () => {
    const brand = lens('brand');
    brand.q.bossPhase = 1;
    brand.q.runLensmother(brand.b, 0.01);
    expect(brand.w.enemies[brand.b].castId).toBe('brand');
    const glint = lens('glint');
    glint.q.bossPhase = 1;
    glint.w.pillars = [{ x: 200, y: 0, r: 26, cracked: false }];
    glint.q.runLensmother(glint.b, 0.01);
    expect(glint.w.enemies[glint.b].castId).toBe('glintfall');
  });

  it('batch 3 step 4: each version of the first three bosses has a name and a line for her frame', () => {
    for (const v of LENS_VARIANTS) expect(bossVersion('lensmother', v, 0)?.name).toBeTruthy();
    for (const v of MAELRA_VARIANTS) expect(bossVersion('maelra', v, 0)?.name).toBeTruthy();
    expect(bossVersion('kilnMother', 'draw', 0)).toBeUndefined();
    expect(bossVersion('kilnMother', 'draw', 1)?.name).toBe('Breathing');
  });

  it('online co-op: a guest sees the same version', () => {
    const { w } = lens('glint');
    const g = new World({ seed: 6, dungeon: 'glarewell', tier: 7, omens: [], cls: 'emberwright' });
    applySnapshot(g, JSON.parse(JSON.stringify(snapshot(w))), 1);
    expect(g.bossVariant).toBe('glint');
  });
});

describe('V8 variety: the Coldmarrow', () => {
  type L = { rollLayout(id: string): void; encounter: number };
  it('draws from 5 openers and 3 named fights, and rolls only pillars; Nhevra stays open', () => {
    const d = DUNGEONS.coldmarrow;
    expect(d.openers).toHaveLength(5);
    expect(d.named).toHaveLength(3);
    for (const id of [...d.openers, ...d.named, ...d.hard]) expect(ENCOUNTERS[id]).toBeDefined();
    const seen = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const w = new World({ seed, dungeon: 'coldmarrow', tier: 10, omens: [], cls: 'emberwright' });
      const q = w as unknown as L;
      q.encounter = 1;
      q.rollLayout('rimepack');
      seen.add(w.layout);
      q.rollLayout('nhevra');
      expect(w.layout).toBe('open');
    }
    expect([...seen].sort()).toEqual(['open', 'pillars']);
  });
});

describe('CP5 (docs/design/coldmarrow-foes.md): the Coldmarrow\'s own foes', () => {
  it('every Coldmarrow pack is its own foes, every opener two jobs, and no other place opens with them or uses its foes', () => {
    const d = DUNGEONS.coldmarrow;
    const own = new Set(['rimehound', 'snuffer', 'frostWarden', 'hoarfrostWeaver', 'dimhorn']);
    for (const id of [...d.openers, ...d.named, ...d.hard]) for (const s of ENCOUNTERS[id].spawns) expect(own.has(s.kind), `${id} ${s.kind}`).toBe(true);
    for (const id of d.openers) expect(new Set(ENCOUNTERS[id].spawns.map((s) => s.kind)).size, id).toBe(2);
    for (const o of Object.values(DUNGEONS)) {
      if (o.id === 'coldmarrow') continue;
      for (const id of [...o.openers, ...o.named, ...o.hard]) for (const s of ENCOUNTERS[id].spawns) expect(own.has(s.kind), `${o.id} ${id}`).toBe(false);
    }
  });
});

describe('CP5 (docs/design/wrackline-foes.md): the Wrackline\'s own foes', () => {
  it('every Wrackline pack is its own foes, every opener two jobs, and no other place opens with them or uses its foes', () => {
    const d = DUNGEONS.wrackline;
    const own = new Set(['shoalLurker', 'bargeHauler', 'bilgePot', 'bollard', 'conchblower']);
    for (const id of [...d.openers, ...d.named, ...d.hard]) for (const s of ENCOUNTERS[id].spawns) expect(own.has(s.kind), `${id} ${s.kind}`).toBe(true);
    for (const id of d.openers) expect(new Set(ENCOUNTERS[id].spawns.map((s) => s.kind)).size, id).toBe(2);
    for (const o of Object.values(DUNGEONS)) {
      if (o.id === 'wrackline') continue;
      for (const id of [...o.openers, ...o.named, ...o.hard]) for (const s of ENCOUNTERS[id].spawns) expect(own.has(s.kind), `${o.id} ${id}`).toBe(false);
    }
  });
});

describe('CP5 (docs/design/hammerdeep-foes.md): the Hammerdeep\'s own foes', () => {
  const own = new Set(['andiron', 'anvilGuard', 'solderPot', 'bandedJar', 'scrapBin', 'filings']);
  it('every Hammerdeep pack is its own foes, every opener two jobs, and no other place uses its foes', () => {
    const d = DUNGEONS.hammerdeep;
    for (const id of [...d.openers, ...d.named, ...d.hard]) for (const s of ENCOUNTERS[id].spawns) expect(own.has(s.kind), `${id} ${s.kind}`).toBe(true);
    for (const id of d.openers) expect(new Set(ENCOUNTERS[id].spawns.map((s) => s.kind)).size, id).toBe(2);
    for (const o of Object.values(DUNGEONS)) {
      if (o.id === 'hammerdeep') continue;
      for (const id of [...o.openers, ...o.named, ...o.hard]) for (const s of ENCOUNTERS[id].spawns) expect(own.has(s.kind), `${o.id} ${id}`).toBe(false);
    }
  });
  it('each one has the stats of the foe it fights as, and its own name', () => {
    for (const k of own) {
      const base = ENEMIES[LIKE[k as EnemyKind]!];
      const e = ENEMIES[k as EnemyKind];
      expect([e.hp, e.speed, e.damage, e.radius, e.xp, e.rank, !!e.stationary], k).toEqual([base.hp, base.speed, base.damage, base.radius, base.xp, base.rank, !!base.stationary]);
      expect(e.name).not.toBe(base.name);
    }
  });
  it('a Scrap Bin spills Filings, never Sherds', () => {
    const w = new World({ seed: 3, dungeon: 'hammerdeep', tier: 4, omens: [], cls: 'bulwark', party: [{ cls: 'lumen' }] });
    const inner = w as unknown as Inner;
    const bin = inner.spawn('scrapBin', w.player.x + 200, w.player.y);
    inner.runStationary(bin, 3.1);
    const kinds = w.enemies.filter((e) => e.alive).map((e) => e.kind);
    expect(kinds).toContain('filings');
    expect(kinds).not.toContain('ashling');
  });
});

describe('Batch 5 step 1 (ashvents-foes.md, pressworks-foes.md): the Ashvents\' and the Pressworks\' own foes', () => {
  const OWN: Record<'ashvents' | 'pressworks', Set<string>> = {
    ashvents: new Set(['clinker', 'chimneyPot', 'fireScreen', 'firebox', 'smoker', 'splitPot']),
    pressworks: new Set(['mallet', 'handPress', 'greasePot', 'pressWeight', 'mould', 'blank']),
  };
  for (const place of ['ashvents', 'pressworks'] as const) {
    it(`every ${place} pack is its own foes, every opener two jobs, and no other place uses its foes`, () => {
      const own = OWN[place], d = DUNGEONS[place];
      for (const id of [...d.openers, ...d.named, ...d.hard]) for (const s of ENCOUNTERS[id].spawns) expect(own.has(s.kind), `${id} ${s.kind}`).toBe(true);
      for (const id of d.openers) expect(new Set(ENCOUNTERS[id].spawns.map((s) => s.kind)).size, id).toBe(2);
      for (const o of Object.values(DUNGEONS)) {
        if (o.id === place) continue;
        for (const id of [...o.openers, ...o.named, ...o.hard]) for (const s of ENCOUNTERS[id].spawns) expect(own.has(s.kind), `${o.id} ${id}`).toBe(false);
      }
    });
  }
  it('each one has the stats of the foe it fights as, and its own name', () => {
    for (const k of [...OWN.ashvents, ...OWN.pressworks]) {
      const base = ENEMIES[LIKE[k as EnemyKind]!];
      const e = ENEMIES[k as EnemyKind];
      expect([e.hp, e.speed, e.damage, e.radius, e.xp, e.rank, !!e.stationary], k).toEqual([base.hp, base.speed, base.damage, base.radius, base.xp, base.rank, !!base.stationary]);
      expect(e.name).not.toBe(base.name);
    }
  });
  it('no two of the 8 places from the Kiln to the Pressworks share an opener, named or hard pack, or a foe', () => {
    const places = ['kiln', 'foundry', 'glarewell', 'coldmarrow', 'wrackline', 'hammerdeep', 'ashvents', 'pressworks'] as const;
    const packOwner = new Map<string, string>(), foeOwner = new Map<string, string>();
    for (const pl of places) {
      const d = DUNGEONS[pl];
      for (const id of new Set([...d.openers, ...d.named, ...d.hard])) {
        expect(packOwner.get(id) ?? pl, `${id} in ${pl} and ${packOwner.get(id)}`).toBe(pl);
        packOwner.set(id, pl);
      }
    }
    for (const pl of ['hammerdeep', 'ashvents', 'pressworks'] as const) {
      const d = DUNGEONS[pl];
      for (const id of [...d.openers, ...d.named, ...d.hard]) for (const s of ENCOUNTERS[id].spawns) {
        expect(foeOwner.get(s.kind) ?? pl, `${s.kind} in ${pl} and ${foeOwner.get(s.kind)}`).toBe(pl);
        foeOwner.set(s.kind, pl);
      }
    }
  });
  it('a Mould spills Blanks, never Sherds', () => {
    const w = new World({ seed: 3, dungeon: 'pressworks', tier: 10, omens: [], cls: 'bulwark', party: [{ cls: 'lumen' }] });
    const inner = w as unknown as Inner;
    for (const e of w.enemies) e.alive = false;
    const m = inner.spawn('mould', w.player.x + 200, w.player.y);
    inner.runStationary(m, 3.1);
    const kinds = w.enemies.filter((e) => e.alive).map((e) => e.kind);
    expect(kinds).toContain('blank');
    expect(kinds).not.toContain('ashling');
  });
  it('a fallen Split Pot is Rekindled as a Split Pot, and a Fire Screen casts Mirror Ward', () => {
    const w = new World({ seed: 3, dungeon: 'ashvents', tier: 7, omens: [], cls: 'bulwark', party: [{ cls: 'lumen' }] });
    const inner = w as unknown as Inner & { twinFell(maxHp: number, kind: string): void };
    for (const e of w.enemies) e.alive = false;
    const a = inner.spawn('splitPot', w.player.x + 300, w.player.y);
    inner.twinFell(620, 'splitPot');
    expect(w.enemies[a].castId).toBe('rekindle');
    inner.finishCast(a);
    expect(w.enemies.filter((e) => e.alive && e.kind === 'emberTwin')).toHaveLength(0);
    expect(w.enemies.filter((e) => e.alive && e.kind === 'splitPot').length).toBe(2);
    const s = inner.spawn('fireScreen', w.player.x + 150, w.player.y);
    let mirrored = false;
    for (let k = 0; k < 40 && !mirrored; k++) { w.enemies[s].abilityT = 0; w.enemies[s].castId = ''; inner.runAbilities(s, 0.1); mirrored = w.enemies[s].castId === 'mirror'; }
    expect(mirrored).toBe(true);
  });
});

describe('Batch 5 step 2 (raid-foes.md): the four raids\' own foes', () => {
  const OWN: Record<'crucible' | 'hoard' | 'smeltery' | 'flue', Set<string>> = {
    crucible: new Set(['dross', 'skimPot', 'stirrer', 'spillPan', 'drip']),
    hoard: new Set(['coalScuttle', 'tallyJar', 'strongJar', 'tithePot']),
    smeltery: new Set(['billet', 'tapPot', 'platehand', 'flywheel', 'swarf']),
    flue: new Set(['sootBrush', 'crier', 'beadle', 'damper']),
  };
  for (const place of ['crucible', 'hoard', 'smeltery', 'flue'] as const) {
    it(`every ${place} pack is its own foes (three jobs and a twist), every opener two jobs, and its door fight has a caster`, () => {
      const own = OWN[place], d = DUNGEONS[place];
      const used = new Set<string>();
      for (const id of [...d.openers, ...d.named, ...d.hard]) for (const s of ENCOUNTERS[id].spawns) { expect(own.has(s.kind), `${id} ${s.kind}`).toBe(true); used.add(s.kind); }
      // Three jobs and a twist: four kinds of its own (a spawner's swarm comes with it, not from a pack).
      expect(used.size, place).toBe(4);
      for (const id of d.openers) expect(new Set(ENCOUNTERS[id].spawns.map((s) => s.kind)).size, id).toBe(2);
      // The named fight guards the raid's door and pays the elite chest the party needs for the boss (H5).
      for (const id of d.named) expect(ENCOUNTERS[id].spawns.some((s) => like(s.kind as EnemyKind) === 'cinderBrute'), id).toBe(true);
      expect(d.openers.length, place).toBeGreaterThanOrEqual(2);
      expect(d.named.length, place).toBeGreaterThanOrEqual(2);
    });
  }
  it('each one has the stats of the foe it fights as, and its own name', () => {
    for (const k of Object.values(OWN).flatMap((o) => [...o])) {
      const base = ENEMIES[LIKE[k as EnemyKind]!];
      const e = ENEMIES[k as EnemyKind];
      expect([e.hp, e.speed, e.damage, e.radius, e.xp, e.rank, !!e.stationary], k).toEqual([base.hp, base.speed, base.damage, base.radius, base.xp, base.rank, !!base.stationary]);
      expect(e.name).not.toBe(base.name);
    }
  });
  it('no two of the 12 places share a trash list: no opener, named or hard pack, and no foe, in two places', () => {
    expect(Object.keys(DUNGEONS)).toHaveLength(12);
    const packOwner = new Map<string, string>(), foeOwner = new Map<string, string>();
    for (const d of Object.values(DUNGEONS)) {
      for (const id of new Set([...d.openers, ...d.named, ...d.hard])) {
        expect(packOwner.get(id) ?? d.id, `${id} in ${d.id} and ${packOwner.get(id)}`).toBe(d.id);
        packOwner.set(id, d.id);
        for (const s of ENCOUNTERS[id].spawns) {
          expect(foeOwner.get(s.kind) ?? d.id, `${s.kind} in ${d.id} and ${foeOwner.get(s.kind)}`).toBe(d.id);
          foeOwner.set(s.kind, d.id);
        }
      }
    }
  });
  it('a raid run meets only its own foes on the way to the boss', () => {
    for (const place of ['crucible', 'hoard', 'smeltery', 'flue'] as const) {
      for (const seed of [1, 2, 3]) {
        const route = rollRoute((n) => (seed * 7 + n) % n, place);
        for (const id of route.slice(0, -1)) for (const s of ENCOUNTERS[id].spawns) expect(OWN[place].has(s.kind), `${place} ${id}`).toBe(true);
      }
    }
  });
  it('a Spill Pan spills Drips and a Flywheel spills Swarf, never Sherds', () => {
    for (const [place, kind, swarm] of [['crucible', 'spillPan', 'drip'], ['smeltery', 'flywheel', 'swarf']] as const) {
      const w = new World({ seed: 3, dungeon: place, tier: 12, omens: [], cls: 'bulwark', party: [{ cls: 'lumen' }, { cls: 'duskblade' }, { cls: 'emberwright' }] });
      const inner = w as unknown as Inner;
      for (const e of w.enemies) e.alive = false;
      const m = inner.spawn(kind, w.player.x + 200, w.player.y);
      inner.runStationary(m, 3.1);
      const kinds = w.enemies.filter((e) => e.alive).map((e) => e.kind);
      expect(kinds, place).toContain(swarm);
      expect(kinds, place).not.toContain('ashling');
    }
  });
  it('a fallen Tithe Pot or Damper is Rekindled as itself, and a Crier casts Mirror Ward', () => {
    for (const [place, kind] of [['hoard', 'tithePot'], ['flue', 'damper']] as const) {
      const w = new World({ seed: 3, dungeon: place, tier: 12, omens: [], cls: 'bulwark', party: [{ cls: 'lumen' }, { cls: 'duskblade' }, { cls: 'emberwright' }] });
      const inner = w as unknown as Inner & { twinFell(maxHp: number, kind: string): void };
      for (const e of w.enemies) e.alive = false;
      const a = inner.spawn(kind, w.player.x + 300, w.player.y);
      inner.twinFell(620, kind);
      expect(w.enemies[a].castId).toBe('rekindle');
      inner.finishCast(a);
      expect(w.enemies.filter((e) => e.alive && e.kind === 'emberTwin')).toHaveLength(0);
      expect(w.enemies.filter((e) => e.alive && e.kind === kind).length).toBe(2);
    }
    const w = new World({ seed: 3, dungeon: 'flue', tier: 12, omens: [], cls: 'bulwark', party: [{ cls: 'lumen' }, { cls: 'duskblade' }, { cls: 'emberwright' }] });
    const inner = w as unknown as Inner;
    for (const e of w.enemies) e.alive = false;
    const s = inner.spawn('crier', w.player.x + 150, w.player.y);
    let mirrored = false;
    for (let k = 0; k < 40 && !mirrored; k++) { w.enemies[s].abilityT = 0; w.enemies[s].castId = ''; inner.runAbilities(s, 0.1); mirrored = w.enemies[s].castId === 'mirror'; }
    expect(mirrored).toBe(true);
  });
});

describe('V8 variety: Nhevra\'s Emberdrift', () => {
  type N = { spawn(kind: string, x: number, y: number): number; coldClock(dt: number): void; rollNhevraVariant(): string;
    bossIndex: number; bossSpawned: boolean; coldPhase: number; driftT: number; iceT: number; snuffT: number; tideT: number; nightT: number };
  function nhevra(variant: 'ice' | 'drift' | 'rime'): { w: World; q: N; b: number } {
    const w = new World({ seed: 8, dungeon: 'coldmarrow', tier: 10, omens: [], cls: 'emberwright' });
    const q = w as unknown as N;
    for (const e of w.enemies) e.alive = false;
    const b = q.spawn('nhevra', 0, 0);
    q.bossIndex = b; q.bossSpawned = true;
    w.bossVariant = variant;
    w.enemies[b].hp = w.enemies[b].maxHp * 0.4;
    q.coldPhase = 2; q.driftT = 0; q.iceT = 0; q.snuffT = 99; q.tideT = 99; q.nightT = 99;
    w.player.x = 500; w.player.y = 500; w.player.coal = 0.5;
    return { w, q, b };
  }

  it('rolls from the seed alone, and both versions show up', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const a = new World({ seed, dungeon: 'coldmarrow', tier: 10, omens: [], cls: 'emberwright' }) as unknown as N;
      const c = new World({ seed, dungeon: 'coldmarrow', tier: 10, omens: [], cls: 'emberwright' }) as unknown as N;
      expect(a.rollNhevraVariant()).toBe(c.rollNhevraVariant());
      seen.add(a.rollNhevraVariant());
    }
    expect([...seen].sort()).toEqual([...NHEVRA_VARIANTS].sort());
  });

  it('the ice version cracks the river; the drift version drops embers instead, drains coal faster, and an ember refills it', () => {
    const ice = nhevra('ice');
    ice.q.coldClock(0.01);
    expect(ice.w.cracks.some((c) => c.alive)).toBe(true);
    expect(ice.w.driftEmbers).toHaveLength(0);
    const { w, q } = nhevra('drift');
    q.coldClock(0.01);
    expect(w.cracks.some((c) => c.alive)).toBe(false);
    expect(w.driftEmbers).toHaveLength(EMBERDRIFT.n);
    expect(w.events.some((e) => e.type === 'emberDrift')).toBe(true);
    const before = w.player.coal!;
    q.coldClock(1);
    expect(before - w.player.coal!).toBeCloseTo(0.01 * EMBERDRIFT.drainMult, 5);
    const m = w.driftEmbers[0];
    w.player.x = m.x; w.player.y = m.y;
    const c0 = w.player.coal!;
    q.coldClock(0.01);
    expect(w.player.coal!).toBeGreaterThan(c0 + EMBERDRIFT.refill - 0.01);
    expect(w.driftEmbers).toHaveLength(EMBERDRIFT.n - 1);
    expect(w.events.some((e) => e.type === 'emberPick')).toBe(true);
  });

  it('Y3 Creeping Rime: rises under her in phase 2, creeps after the hero, and smothers a coal inside it; no Thin Ice', () => {
    const { w, q } = nhevra('rime');
    q.coldClock(0.01);
    expect(w.rimeOn).toBe(true);
    expect(w.events.some((e) => e.type === 'rimeRise')).toBe(true);
    expect(w.cracks.some((c) => c.alive)).toBe(false);
    const d0 = Math.hypot(w.player.x - w.rimeX, w.player.y - w.rimeY);
    q.coldClock(1);
    expect(d0 - Math.hypot(w.player.x - w.rimeX, w.player.y - w.rimeY)).toBeCloseTo(CREEPING_RIME.speed, 3);
    // Outside it the coal drains as usual; inside it, much faster, and Chill builds.
    w.player.coal = 0.5; w.player.chill = 0;
    w.player.x = w.rimeX; w.player.y = w.rimeY;
    q.coldClock(1);
    expect(0.5 - w.player.coal!).toBeCloseTo(0.01 + CREEPING_RIME.drain, 3);
    expect(w.player.chill!).toBeGreaterThan(0);
    // Batch 4 step 3: phase 1 has it too, creeping slower; off (stress runs, measuring) it has none.
    const one = nhevra('rime');
    one.q.coldPhase = 1; one.w.enemies[one.b].hp = one.w.enemies[one.b].maxHp;
    one.q.coldClock(0.01);
    expect(one.w.rimeOn).toBe(true);
    const e0 = Math.hypot(one.w.player.x - one.w.rimeX, one.w.player.y - one.w.rimeY);
    one.q.coldClock(1);
    expect(e0 - Math.hypot(one.w.player.x - one.w.rimeX, one.w.player.y - one.w.rimeY)).toBeCloseTo(CREEPING_RIME.speed * STAGE1_VERSIONS.rimeSpeed, 3);
    STAGE1_VERSIONS.off = true;
    try {
      const off = nhevra('rime');
      off.q.coldPhase = 1; off.w.enemies[off.b].hp = off.w.enemies[off.b].maxHp;
      off.q.coldClock(0.5);
      expect(off.w.rimeOn).toBe(false);
    } finally { STAGE1_VERSIONS.off = false; }
  });

  it('batch 4 step 3: in phase 1 a Cracking run opens one strip of water that hurts, and a Drifting run drops embers with a gentler drain', () => {
    const ice = nhevra('ice');
    ice.q.coldPhase = 1; ice.w.enemies[ice.b].hp = ice.w.enemies[ice.b].maxHp;
    ice.q.coldClock(0.01);
    expect(ice.w.cracks.filter((c) => c.alive)).toHaveLength(STAGE1_VERSIONS.crackLanes);
    const c = ice.w.cracks.find((k) => k.alive)!;
    ice.w.player.x = c.x; ice.w.player.y = c.y;
    ice.q.coldClock(COLD.crackWarn);
    const hp = ice.w.player.hp;
    ice.q.coldClock(0.5);
    expect(ice.w.player.hp).toBeLessThan(hp);
    const drift = nhevra('drift');
    drift.q.coldPhase = 1; drift.w.enemies[drift.b].hp = drift.w.enemies[drift.b].maxHp;
    drift.q.coldClock(1);
    expect(drift.w.events.some((e) => e.type === 'emberDrift')).toBe(true);
    expect(0.5 - drift.w.player.coal!).toBeCloseTo(COLD.drain * STAGE1_VERSIONS.driftDrain, 5);
  });

  it('Y3 Creeping Rime: her body holds it off, so a hero at her side makes it creep round her, never onto her', () => {
    const { w, q, b } = nhevra('rime');
    const e = w.enemies[b];
    w.player.x = e.x + e.def.radius + 20; w.player.y = e.y;
    for (let k = 0; k < 90; k++) {
      q.coldClock(1 / 30);
      expect(Math.hypot(w.rimeX - e.x, w.rimeY - e.y)).toBeGreaterThanOrEqual(e.def.radius + CREEPING_RIME.hold - 1e-6);
    }
    // Step round to her far side: the rime follows round, still held off her.
    w.player.x = e.x - e.def.radius - 20;
    for (let k = 0; k < 150; k++) q.coldClock(1 / 30);
    expect(w.rimeX).toBeLessThan(e.x + e.def.radius);
    expect(Math.hypot(w.rimeX - e.x, w.rimeY - e.y)).toBeGreaterThanOrEqual(e.def.radius + CREEPING_RIME.hold - 1e-6);
  });

  it('Y3 Creeping Rime: if she walks into it, it is pushed out along its own angle, with no jump round her (QA on #550)', () => {
    const { w, q, b } = nhevra('rime');
    const e = w.enemies[b];
    w.player.x = e.x + 300; w.player.y = e.y;
    q.coldClock(1 / 30); // risen, on the hero's side (+x)
    const min = e.def.radius + CREEPING_RIME.hold;
    // She steps toward it, and the hero is now a quarter turn round her.
    e.x += 50;
    w.player.x = e.x; w.player.y = e.y + 300;
    const a0 = Math.atan2(w.rimeY - e.y, w.rimeX - e.x);
    q.coldClock(1 / 30);
    const a1 = Math.atan2(w.rimeY - e.y, w.rimeX - e.x);
    expect(Math.abs(a1 - a0)).toBeLessThanOrEqual((CREEPING_RIME.speed * CREEPING_RIME.orbit) / 30 / min + 1e-9);
    expect(Math.hypot(w.rimeX - e.x, w.rimeY - e.y)).toBeCloseTo(min, 5);
  });

  it('online co-op: a guest sees the same version and embers', () => {
    const { w, q } = nhevra('drift');
    q.coldClock(0.01);
    const g = new World({ seed: 8, dungeon: 'coldmarrow', tier: 10, omens: [], cls: 'emberwright' });
    applySnapshot(g, JSON.parse(JSON.stringify(snapshot(w))), 1);
    expect(g.bossVariant).toBe('drift');
    expect(g.driftEmbers).toEqual(w.driftEmbers);
  });
});

describe('Phase 12 W1: Hessa\'s Outsurge', () => {
  type H = { spawn(kind: string, x: number, y: number): number; wrackClock(dt: number): void; rollHessaVariant(): string;
    bossIndex: number; bossSpawned: boolean; wrackPhase: number; ebbT: number; rafts: unknown[] };
  function hessa(variant: 'riptide' | 'outsurge' | 'whirl', phase = 2): { w: World; q: H } {
    const w = new World({ seed: 5, dungeon: 'wrackline', tier: 10, omens: [], cls: 'emberwright' });
    const q = w as unknown as H;
    for (const e of w.enemies) e.alive = false;
    const b = q.spawn('hessa', 0, 0);
    q.bossIndex = b; q.bossSpawned = true; q.wrackPhase = phase;
    w.bossVariant = variant;
    w.enemies[b].abilityT = 99;
    q.rafts = [];
    q.ebbT = 1;
    w.player.x = 300; w.player.y = 0;
    return { w, q };
  }

  it('rolls from the seed alone, and both versions show up', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const a = new World({ seed, dungeon: 'wrackline', tier: 10, omens: [], cls: 'emberwright' }) as unknown as H;
      const b = new World({ seed, dungeon: 'wrackline', tier: 10, omens: [], cls: 'emberwright' }) as unknown as H;
      expect(a.rollHessaVariant()).toBe(b.rollHessaVariant());
      seen.add(a.rollHessaVariant());
    }
    expect([...seen].sort()).toEqual([...HESSA_VARIANTS].sort());
  });

  it('in phase 2 the Outsurge pushes out to the rim and burns there; Riptide still pulls in', () => {
    const rip = hessa('riptide');
    rip.q.wrackClock(0.5);
    expect(rip.w.player.x).toBeLessThan(300);
    const out = hessa('outsurge');
    expect(out.w.outsurge).toBe(true);
    out.q.wrackClock(0.5);
    expect(out.w.player.x).toBeGreaterThan(300);
    const rim = hessa('outsurge');
    rim.w.player.x = rim.w.arenaR - 30;
    const hp = rim.w.player.hp;
    rim.q.wrackClock(0.5);
    expect(rim.w.player.x).toBeLessThanOrEqual(rim.w.arenaR);
    // tideBurn plus the rim's burn, against tideBurn alone in open water away from the rim
    const lost = hp - rim.w.player.hp;
    const mid = hessa('outsurge');
    const hp2 = mid.w.player.hp;
    mid.q.wrackClock(0.5);
    expect(lost).toBeGreaterThan((hp2 - mid.w.player.hp) * 1.5);
    expect(OUTSURGE.rimBurn).toBeGreaterThan(0);
  });

  it('Y3 the Whirl: in phase 2 the Ebb carries a hero round the drain, drawing in more gently, and turns the other way each Ebb', () => {
    const { w, q } = hessa('whirl');
    expect(w.whirl).toBe(true);
    const dir = w.whirlDir;
    q.wrackClock(0.5);
    // Carried round: the hero (at +x) moves along y in the whirl's direction, and in less than Riptide would pull.
    expect(Math.sign(w.player.y)).toBe(dir);
    const rip = hessa('riptide');
    rip.q.wrackClock(0.5);
    expect(300 - Math.hypot(w.player.x, w.player.y)).toBeLessThan(300 - Math.hypot(rip.w.player.x, rip.w.player.y));
    // The next Ebb turns the other way.
    const n = hessa('whirl');
    const q2 = n.q as unknown as { ebbT: number; ebbWarnT: number; tideClockT: number };
    q2.ebbT = 0; q2.ebbWarnT = 0; q2.tideClockT = 0;
    n.q.wrackClock(0.01);
    expect(n.w.whirlDir).toBe(-dir);
    expect(n.w.events.some((e) => e.type === 'castStart' && e.name === 'The Whirl')).toBe(true);
    expect(WHIRL.spin).toBeGreaterThan(0);
  });

  it('batch 4 step 3: phase 1 already runs her version, gentler; off, phase 1 pulls in for every version', () => {
    const { w, q } = hessa('outsurge', 1);
    expect(w.outsurge).toBe(true);
    q.wrackClock(0.5);
    expect(w.player.x).toBeGreaterThan(300);
    // Whirling: carried round at a share of the phase-2 spin.
    const one = hessa('whirl', 1), two = hessa('whirl', 2);
    expect(one.w.whirl).toBe(true);
    one.q.wrackClock(0.5); two.q.wrackClock(0.5);
    expect(Math.abs(one.w.player.y)).toBeCloseTo(Math.abs(two.w.player.y) * STAGE1_VERSIONS.hessaShare, 0);
    // Racing: pulled harder than plain phase 1 would, less than phase 2.
    const race = hessa('riptide', 1), full = hessa('riptide', 2);
    race.q.wrackClock(0.5); full.q.wrackClock(0.5);
    STAGE1_VERSIONS.off = true;
    try {
      const plain = hessa('riptide', 1);
      plain.q.wrackClock(0.5);
      expect(race.w.player.x).toBeLessThan(plain.w.player.x);
      expect(race.w.player.x).toBeGreaterThan(full.w.player.x);
      const out = hessa('outsurge', 1);
      expect(out.w.outsurge).toBe(false);
      out.q.wrackClock(0.5);
      expect(out.w.player.x).toBeLessThan(300);
    } finally { STAGE1_VERSIONS.off = false; }
  });

  it('batch 4 step 3: the last three places\' bosses name every version, and the banner says "version"', () => {
    for (const v of NHEVRA_VARIANTS) expect(bossVersion('nhevra', v, 0)?.name).toBeTruthy();
    for (const v of HESSA_VARIANTS) expect(bossVersion('hessa', v, 0)?.name).toBeTruthy();
    for (const v of ONDREL_VARIANTS) expect(bossVersion('ondrel', v, 0)?.name).toBeTruthy();
    expect(versionTitle('Aunt Ebb', bossVersion('hessa', 'outsurge', 0)!)).toBe('Aunt Ebb · Surging version');
  });
});

describe('Phase 12 W2: the Hammerdeep and Ondrel\'s Ironload', () => {
  type O = { rollOndrelVariant(): string; ondrelClock(dt: number): void; finishCast(i: number): void; spawn(kind: string, x: number, y: number): number;
    bossIndex: number; bossSpawned: boolean; choirT: number; anvilT: number };
  const party = [{ cls: 'bulwark' as const, name: 'a' }, { cls: 'lumen' as const, name: 'b' }, { cls: 'duskblade' as const, name: 'c' }, { cls: 'emberwright' as const, name: 'd' }];
  function ondrel(): { w: World; q: O; b: number } {
    const w = new World({ seed: 3, dungeon: 'hammerdeep', tier: 6, omens: [], cls: 'bulwark', party });
    const q = w as unknown as O;
    for (const e of w.enemies) e.alive = false;
    const b = q.spawn('ondrel', 0, -200);
    q.bossIndex = b; q.bossSpawned = true;
    w.bossVariant = 'load';
    q.anvilT = 99;
    return { w, q, b };
  }

  it('draws from 6 openers and 3 named fights, and rolls stones or vents but never lava', () => {
    const d = DUNGEONS.hammerdeep;
    expect(d.openers).toHaveLength(6);
    expect(d.named).toHaveLength(3);
    for (const id of [...d.openers, ...d.named, ...d.hard]) expect(ENCOUNTERS[id]).toBeDefined();
    expect(LAYOUTS.hammerdeep).not.toContain('channel');
  });

  it('rolls from the seed alone, and both versions show up', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const a = new World({ seed, dungeon: 'hammerdeep', tier: 6, omens: [], cls: 'bulwark' }) as unknown as O;
      const b = new World({ seed, dungeon: 'hammerdeep', tier: 6, omens: [], cls: 'bulwark' }) as unknown as O;
      expect(a.rollOndrelVariant()).toBe(b.rollOndrelVariant());
      seen.add(a.rollOndrelVariant());
    }
    expect([...seen].sort()).toEqual([...ONDREL_VARIANTS].sort());
  });

  it('Ironload marks a hero and lands split among everyone standing with them', () => {
    const { w, q, b } = ondrel();
    const e = w.enemies[b];
    e.castId = 'ironload';
    q.finishCast(b);
    expect(w.loadHero).toBeGreaterThanOrEqual(0);
    expect(w.loadT).toBe(IRONLOAD.time);
    const m = w.loadHero;
    // Two heroes with the mark, two far away.
    const others = [0, 1, 2, 3].filter((k) => k !== m);
    w.heroData(m).player.x = 300; w.heroData(m).player.y = 300;
    w.heroData(others[0]).player.x = 320; w.heroData(others[0]).player.y = 300;
    w.heroData(others[1]).player.x = -400; w.heroData(others[1]).player.y = 0;
    w.heroData(others[2]).player.x = -400; w.heroData(others[2]).player.y = 100;
    const hp = [0, 1, 2, 3].map((k) => w.heroData(k).player.hp);
    q.choirT = 99;
    q.ondrelClock(IRONLOAD.time + 0.01);
    expect(w.loadHero).toBe(-1);
    const lost = [0, 1, 2, 3].map((k) => hp[k] - w.heroData(k).player.hp);
    expect(lost[m]).toBeGreaterThan(0);
    expect(lost[others[0]]).toBeGreaterThan(0);
    expect(lost[others[1]]).toBe(0);
    expect(lost[others[2]]).toBe(0);
  });

  it('Y3 the Homeward Hammer: thrown at the farthest hero, it lands there, then flies back on a line to his hand; no Sweep while it is out', () => {
    const { w, q, b } = ondrel();
    w.bossVariant = 'home';
    const e = w.enemies[b];
    // Hero 0 is nearest (so holds him with no threat yet), 1 and 2 are mid-way, 3 is farthest.
    for (let k = 0; k < 4; k++) { const p = w.heroData(k).player; p.x = 0; p.y = k === 0 ? -170 : 0; }
    w.heroData(3).player.x = 300; w.heroData(3).player.y = 100;
    e.castId = 'homeward';
    q.finishCast(b);
    const h = w as unknown as { homeStage: number; homeX: number; homeY: number; homeT: number };
    expect(h.homeStage).toBe(1);
    expect([h.homeX, h.homeY]).toEqual([300, 100]);
    const circle = w.telegraphs.find((t) => t.alive && t.shape === 'circle' && t.x === 300 && t.y === 100);
    expect(circle?.r).toBe(HOMEWARD.radius);
    // While it is out, Ondrel makes no Hammer Sweep.
    e.abilityT = 0;
    (w as unknown as { runOndrel(i: number): void }).runOndrel(b);
    expect(e.castId).not.toBe('hammerSweep');
    q.choirT = 99;
    q.ondrelClock(HOMEWARD.fall + 0.01);
    expect(h.homeStage).toBe(2);
    const line = w.telegraphs.find((t) => t.alive && t.shape === 'cone' && t.x === 300 && t.y === 100);
    expect(line).toBeDefined();
    expect(line!.angle).toBeCloseTo(Math.atan2(e.y - 100, e.x - 300));
    expect(w.events.some((ev) => ev.type === 'homeward' && ev.stage === 'back')).toBe(true);
    q.ondrelClock(HOMEWARD.back + 0.01);
    expect(h.homeStage).toBe(0);
  });
});

describe('Phase 12 W2: the Ashvents and Ysmeret\'s Wandering Vents', () => {
  type Y = { rollYsmeretVariant(): string; ysmeretClock(dt: number): void; spawn(kind: string, x: number, y: number): number;
    bossIndex: number; bossSpawned: boolean; twinVentT: number; scatterT: number; bellowT: number };
  function ysmeret(variant: string): { w: World; q: Y; b: number } {
    const w = new World({ seed: 3, dungeon: 'ashvents', tier: 6, omens: [], cls: 'bulwark' });
    const q = w as unknown as Y;
    for (const e of w.enemies) e.alive = false;
    const b = q.spawn('ysmeret', 0, 0);
    q.bossIndex = b; q.bossSpawned = true;
    w.bossVariant = variant as never;
    q.twinVentT = 0; q.scatterT = 99; q.bellowT = 99;
    return { w, q, b };
  }
  const vents = (w: World) => w.telegraphs.filter((t) => t.alive && t.kind === 'soak' && t.owner === -2).map((t) => ({ x: t.x, y: t.y }));

  it('draws from 6 openers and 3 named fights (its layouts came later, in Phase 13 E2)', () => {
    const d = DUNGEONS.ashvents;
    expect(d.openers).toHaveLength(6);
    expect(d.named).toHaveLength(3);
    for (const id of [...d.openers, ...d.named, ...d.hard]) expect(ENCOUNTERS[id]).toBeDefined();
    expect(LAYOUTS.ashvents).toEqual(['open', 'open', 'pillars', 'vents']);
  });

  it('rolls from the seed alone, and both versions show up', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const a = new World({ seed, dungeon: 'ashvents', tier: 6, omens: [], cls: 'bulwark' }) as unknown as Y;
      const b = new World({ seed, dungeon: 'ashvents', tier: 6, omens: [], cls: 'bulwark' }) as unknown as Y;
      expect(a.rollYsmeretVariant()).toBe(b.rollYsmeretVariant());
      seen.add(a.rollYsmeretVariant());
    }
    expect([...seen].sort()).toEqual([...YSMERET_VARIANTS].sort());
  });

  it('Y3 Rolling Vents: one vent at a time, three in a row, each a third of the way further round her; the way round flips each cast', () => {
    const { w, q, b } = ysmeret('roll');
    const e = w.enemies[b];
    q.ysmeretClock(1 / 30);
    expect(vents(w)).toHaveLength(1);
    const named = w.events.find((ev) => ev.type === 'castStart' && ev.id === 'twinVents') as { name: string } | undefined;
    expect(named?.name).toBe('Rolling Vents');
    const angs = [Math.atan2(vents(w)[0].y - e.y, vents(w)[0].x - e.x)];
    const dir = w.rollDir;
    for (let n = 1; n < ROLLING.count; n++) {
      for (const t of w.telegraphs) if (t.alive && t.owner === -2) t.alive = false; // soaked
      q.ysmeretClock(1 / 30);
      const v = w.telegraphs.filter((t) => t.alive && t.kind === 'soak' && t.owner === -2);
      expect(v).toHaveLength(1);
      expect(v[0].dur).toBe(ROLLING.fuse);
      angs.push(Math.atan2(v[0].y - e.y, v[0].x - e.x));
      let d = angs[n] - angs[n - 1];
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      expect(d).toBeCloseTo((dir * ROLLING.step * Math.PI) / 180, 5);
    }
    expect(w.rollLeft).toBe(0);
    expect(w.events.filter((ev) => ev.type === 'ventRoll')).toHaveLength(ROLLING.count - 1);
    // After the last one closes, no more until the vent timer comes round again; then it rolls the other way.
    for (const t of w.telegraphs) if (t.alive && t.owner === -2) t.alive = false;
    q.ysmeretClock(1 / 30);
    expect(vents(w)).toHaveLength(0);
    q.twinVentT = 0;
    for (let t = 0; t < FORK_FURY.breath + 0.1 && !vents(w).length; t += 1 / 30) q.ysmeretClock(1 / 30); // a breath between her moves
    expect(vents(w)).toHaveLength(1);
    expect(w.rollDir).toBe(-dir);
  });

  it('Y3 Rolling Vents: Scatter Embers waits for the vents, as in her other versions (one thing at a time, step 5zzzq)', () => {
    for (const v of ['roll', 'still'] as const) {
      const { w, q, b } = ysmeret(v);
      q.ysmeretClock(1 / 30);
      expect(vents(w).length).toBeGreaterThan(0);
      q.scatterT = 0;
      q.ysmeretClock(1 / 30);
      expect(w.enemies[b].castId, v).not.toBe('scatter');
    }
  });

  it('still vents stay put; wandering vents circle her at the set speed', () => {
    for (const v of ['still', 'wander']) {
      const { w, q, b } = ysmeret(v);
      q.ysmeretClock(1 / 30);
      const start = vents(w);
      expect(start).toHaveLength(2);
      const named = w.events.find((ev) => ev.type === 'castStart' && ev.id === 'twinVents') as { name: string } | undefined;
      expect(named?.name).toBe(v === 'wander' ? 'Wandering Vents' : 'Twin Vents');
      for (let k = 0; k < 30; k++) q.ysmeretClock(1 / 30);
      const now = vents(w);
      const e = w.enemies[b];
      for (let k = 0; k < 2; k++) {
        const moved = Math.hypot(now[k].x - start[k].x, now[k].y - start[k].y);
        if (v === 'still') expect(moved).toBe(0);
        else {
          expect(moved).toBeGreaterThan(WANDER.speed * 0.8);
          expect(moved).toBeLessThan(WANDER.speed * 1.05);
          // Still ventDist from her.
          expect(Math.hypot(now[k].x - e.x, now[k].y - e.y)).toBeCloseTo(YSMERET.ventDist, 3);
        }
      }
    }
  });

  it('a wandering vent pulled in at the rim swings back out to its distance', () => {
    const { w, q, b } = ysmeret('wander');
    const e = w.enemies[b];
    q.ysmeretClock(1 / 30);
    const t = w.telegraphs.find((x) => x.alive && x.kind === 'soak' && x.owner === -2)!;
    // As if the rim had pulled it in close to her.
    t.x = e.x + 40; t.y = e.y;
    q.ysmeretClock(1 / 30);
    expect(Math.hypot(t.x - e.x, t.y - e.y)).toBeCloseTo(YSMERET.ventDist, 3);
  });
});

describe('Phase 12 W3: Grandmother Slag\'s Brimming', () => {
  type G = { rollSlagVariant(): string; slagClock(dt: number): void; spawn(kind: string, x: number, y: number): number;
    bossIndex: number; bossSpawned: boolean; heatT: number; pourT: number; ladleT: number; use(k: number): void };
  const party = [{ cls: 'lumen' as const, name: 'b' }, { cls: 'duskblade' as const, name: 'c' }, { cls: 'emberwright' as const, name: 'd' }];
  function slag(variant: string): { w: World; q: G; b: number } {
    const w = new World({ seed: 3, dungeon: 'crucible', tier: 8, omens: [], cls: 'bulwark', party });
    const q = w as unknown as G;
    for (const e of w.enemies) e.alive = false;
    const b = q.spawn('grandmotherSlag', 0, 0);
    q.bossIndex = b; q.bossSpawned = true;
    w.bossVariant = variant as never;
    w.enemies[b].hp = w.enemies[b].maxHp * 0.5;
    q.ladleT = 99;
    return { w, q, b };
  }

  it('rolls from the seed alone, and both versions show up', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const a = new World({ seed, dungeon: 'crucible', tier: 8, omens: [], cls: 'bulwark' }) as unknown as G;
      const b = new World({ seed, dungeon: 'crucible', tier: 8, omens: [], cls: 'bulwark' }) as unknown as G;
      expect(a.rollSlagVariant()).toBe(b.rollSlagVariant());
      seen.add(a.rollSlagVariant());
    }
    expect([...seen].sort()).toEqual([...SLAG_VARIANTS].sort());
  });

  it('the Pour version raises no islands; the Brimming raises them, and casts no lanes', () => {
    const pour = slag('pour');
    pour.q.slagClock(1 / 30);
    expect(pour.w.islands).toHaveLength(0);
    const { w, q } = slag('brim');
    q.slagClock(1 / 30);
    expect(w.islands).toHaveLength(BRIM.count);
    expect(w.events.some((ev) => ev.type === 'castStart' && ev.id === 'brimming')).toBe(true);
    q.pourT = 0;
    for (let k = 0; k < 10; k++) q.slagClock(1 / 30);
    expect(w.telegraphs.filter((t) => t.alive && t.shape === 'cone')).toHaveLength(0);
    // On the Pour's timer she Churns instead: a cast with no lanes (the tank's breather, as in the Pour).
    expect(w.enemies[w.bossIndex].castId).toBe('churn');
  });

  it('islands sink in turn and new ones rise elsewhere', () => {
    const { w, q } = slag('brim');
    q.slagClock(1 / 30);
    const first = w.islands.map((s) => ({ x: s.x, y: s.y }));
    for (let k = 0; k < 30 * (BRIM.life / BRIM.count + 0.5); k++) q.slagClock(1 / 30);
    expect(w.islands).toHaveLength(BRIM.count);
    const moved = w.islands.filter((s, k) => s.x !== first[k].x || s.y !== first[k].y);
    expect(moved).toHaveLength(1);
  });

  it('the rising slag burns a hero off an island harder, and one on an island not at all', () => {
    const { w, q } = slag('brim');
    q.slagClock(1 / 30);
    const isl = w.islands[w.islands.length - 1];
    w.heroData(0).player.x = isl.x; w.heroData(0).player.y = isl.y;
    w.heroData(1).player.x = -500; w.heroData(1).player.y = 500;
    w.heroData(1).player.y = w.islands.some((s) => Math.hypot(s.x + 500, s.y - 500) < BRIM.radius + 20) ? -500 : 500;
    const hp0 = w.heroData(0).player.hp, hp1 = w.heroData(1).player.hp;
    q.heatT = 0;
    q.slagClock(1 / 30);
    expect(w.heroData(0).player.hp).toBe(hp0);
    expect(hp1 - w.heroData(1).player.hp).toBeGreaterThan(w.heroData(1).player.maxHp * SLAG.heat);
  });

  it('Cinder Marks keep their own 10% self-burn, apart from Ysmeret\'s Scatter Embers', () => {
    const { w, q, b } = slag('pour');
    const f = q as unknown as { finishCast(i: number): void };
    const spots = [[-400, -400], [400, -400], [-400, 400], [400, 400]];
    spots.forEach(([x, y], k) => { w.heroData(k).player.x = x; w.heroData(k).player.y = y; });
    const hp = [0, 1, 2, 3].map((k) => w.heroData(k).player.hp);
    w.enemies[b].castId = 'scatter';
    f.finishCast(b);
    const lost = hp[2] - w.heroData(2).player.hp;
    expect(lost).toBeGreaterThan(0);
    expect(lost / w.heroData(2).player.maxHp).toBeLessThan(YSMERET.scatterSelf);
    expect(SLAG.marksSelf).toBe(0.1);
  });
  it('Y3 the Overflow: in phase 2 it warns, rises from the rim and burns only heroes far from her, then ebbs; no lanes, no islands', () => {
    const { w, q, b } = slag('flow');
    const e = w.enemies[b];
    q.slagClock(1 / 30);
    expect(w.flowStage).toBe(0);
    expect(w.islands).toHaveLength(0);
    q.heatT = 99; q.pourT = 99;
    // Hero 0 (Bulwark) close to her, hero 1 far out.
    const near = w.heroData(0).player, far = w.heroData(1).player;
    near.x = e.x + 60; near.y = e.y; far.x = e.x + OVERFLOW.safeR + 100; far.y = e.y;
    q.slagClock(OVERFLOW.first + 0.01);
    expect(w.flowStage).toBe(1);
    expect(w.events.some((ev) => ev.type === 'overflow' && ev.stage === 'warn')).toBe(true);
    const hp0 = near.hp, hp1 = far.hp;
    q.slagClock(OVERFLOW.warn + 0.01);
    expect(w.flowStage).toBe(2);
    for (let k = 0; k < 4; k++) { q.heatT = 99; q.pourT = 99; q.slagClock(OVERFLOW.tick); }
    expect(near.hp).toBe(hp0);
    expect(far.hp).toBeLessThan(hp1);
    q.slagClock(OVERFLOW.last);
    expect(w.flowStage).toBe(0);
    expect(w.telegraphs.some((t) => t.alive && t.shape === 'cone')).toBe(false);
  });
});

describe('Phase 12 W3 follow-up: wider raid fight pools', () => {
  const raids = (Object.keys(DUNGEONS) as (keyof typeof DUNGEONS)[]).filter((id) => DUNGEONS[id].raid);
  it('every raid has at least 24 routes, and every fight in it is a real encounter', () => {
    expect(raids.sort()).toEqual(['crucible', 'flue', 'hoard', 'smeltery']);
    for (const id of raids) {
      const d = DUNGEONS[id];
      expect(d.openers.length * (d.openers.length - 1) * d.named.length).toBeGreaterThanOrEqual(24);
      for (const f of [...d.openers, ...d.named]) expect(ENCOUNTERS[f]).toBeDefined();
    }
  });

  it('a raid route is two different openers, a named fight and the boss', () => {
    for (const id of raids) {
      let s = 7;
      const pick = (m: number): number => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return (s >>> 8) % m; };
      const many = new Set<string>();
      for (let k = 0; k < 2000; k++) {
        const r = rollRoute(pick, id);
        expect(r[0]).not.toBe(r[1]);
        expect(r[3]).toBe(DUNGEONS[id].boss);
        many.add(r.join(','));
      }
      const d = DUNGEONS[id];
      expect(many.size).toBe(d.openers.length * (d.openers.length - 1) * d.named.length);
    }
  });
});

describe('Phase 13 E1 and E2: raid and Ashvents trash layouts', () => {
  it('every raid (and the Ashvents) rolls stones or vents for its trash, never lava, and never for the boss fight', () => {
    for (const id of ['crucible', 'hoard', 'smeltery', 'flue', 'ashvents'] as const) {
      expect(LAYOUTS[id]).toBeDefined();
      expect(LAYOUTS[id]).not.toContain('channel');
      const seen = new Set<string>();
      for (let seed = 1; seed <= 60; seed++) {
        const w = new World({ seed, dungeon: id, omens: [], cls: 'bulwark' });
        w.route.forEach((f, k) => {
          const l = w.layoutAt(k, f);
          if (f === DUNGEONS[id].boss) expect(l).toBe('open');
          else seen.add(l);
        });
      }
      expect([...seen].sort()).toEqual(['open', 'pillars', 'vents']);
    }
  });
});

describe('Phase 14 X3: arena events', () => {
  type Q = { rollLayout(id: string): void; rollArenaEvent(id: string): void; arenaEventClock(dt: number): void; encounter: number; tideClockT: number; ebbT: number; ebbWarnT: number };
  const make = (dungeon: 'kiln' | 'foundry' | 'glarewell' | 'coldmarrow' | 'wrackline' | 'hammerdeep' | 'ashvents' | 'pressworks' | 'crucible', seed = 1) =>
    new World({ seed, dungeon, tier: { kiln: 2, foundry: 4, glarewell: 7, coldmarrow: 10, wrackline: 13, hammerdeep: 4, ashvents: 7, pressworks: 10, crucible: 8 }[dungeon], omens: [], cls: 'emberwright' });

  it('about 40% of trash fights get one from the dungeon\'s own pool, never the boss', () => {
    for (const dg of Object.keys(ARENA_EVENT_POOLS) as (keyof typeof ARENA_EVENT_POOLS)[]) {
      let hits = 0, n = 0;
      const seen = new Set<string>();
      for (let seed = 1; seed <= 200; seed++) {
        const w = make(dg as 'kiln', seed);
        for (let k = 0; k < w.route.length; k++) {
          const ev = w.arenaEventAt(k, w.route[k]);
          if (w.route[k] === w.dungeonDef.boss) { expect(ev).toBe(''); continue; }
          n++;
          if (ev) { hits++; seen.add(ev); expect(ARENA_EVENT_POOLS[dg]).toContain(ev); }
          expect(w.arenaEventAt(k, w.route[k])).toBe(ev);
        }
      }
      expect(hits / n, dg).toBeGreaterThan(ARENA_EVENTS.chance - 0.08);
      expect(hits / n, dg).toBeLessThan(ARENA_EVENTS.chance + 0.08);
      expect([...seen].sort(), dg).toEqual([...ARENA_EVENT_POOLS[dg]!].sort());
    }
    // X3 part 2: the group dungeons have them too, and (Phase 15 Y2) the raids' trash, never a raid boss.
    expect(ARENA_EVENT_POOLS.hammerdeep).toBeDefined();
    expect(ARENA_EVENT_POOLS.crucible).toBeDefined();
    const g = make('crucible');
    expect(g.arenaEventAt(g.route.length - 1, g.route[g.route.length - 1])).toBe('');
    expect(new World({ seed: 1, omens: [], firstDelve: true }).arenaEventAt(0, 'pack')).toBe('');
  });

  it('a Cave-in warns over its spots, then leaves stones there', () => {
    const w = make('kiln');
    const q = w as unknown as Q;
    ARENA_EVENTS.force = 'caveIn';
    try { q.encounter = 1; q.rollLayout('pack'); q.rollArenaEvent('pack'); } finally { ARENA_EVENTS.force = ''; }
    expect(w.arenaEvent).toBe('caveIn');
    const stones = w.stones.length;
    w.events.length = 0;
    q.arenaEventClock(w.arenaEventT + 0.01);
    expect(w.events).toContainEqual({ type: 'arenaEvent', id: 'caveIn', stage: 'warn' });
    const spots = w.caveInSpots();
    for (const c of spots) expect(w.telegraphs.some((t) => t.alive && t.x === c.x && t.y === c.y)).toBe(true);
    q.arenaEventClock(ARENA_EVENTS.caveWarn + 0.01);
    expect(w.events).toContainEqual({ type: 'arenaEvent', id: 'caveIn', stage: 'land' });
    expect(w.stones.length).toBe(stones + ARENA_EVENTS.caveCount);
    q.arenaEventClock(100);
    expect(w.stones.length).toBe(stones + ARENA_EVENTS.caveCount);
  });

  it('a Vent Surge erupts every vent at once; a Cold Snap dims the coal; High Water brings the Ebb now', () => {
    const k = make('kiln');
    const qk = k as unknown as Q;
    ARENA_EVENTS.force = 'ventSurge';
    try { qk.encounter = 1; qk.rollLayout('pack'); qk.rollArenaEvent('pack'); } finally { ARENA_EVENTS.force = ''; }
    const before = k.telegraphs.filter((t) => t.alive).length;
    qk.arenaEventClock(k.arenaEventT + 0.01);
    expect(k.telegraphs.filter((t) => t.alive).length).toBe(before + k.surgeSpots().length);

    const c = make('coldmarrow');
    const qc = c as unknown as Q;
    ARENA_EVENTS.force = 'coldSnap';
    try { qc.encounter = 1; qc.rollLayout('rimepack'); qc.rollArenaEvent('rimepack'); } finally { ARENA_EVENTS.force = ''; }
    c.player.coal = 0.8;
    qc.arenaEventClock(c.arenaEventT + 0.01);
    qc.arenaEventClock(ARENA_EVENTS.snapWarn + 0.01);
    expect(c.player.coal).toBeCloseTo(0.8 - ARENA_EVENTS.snapCut, 9);

    const r = make('wrackline');
    const qr = r as unknown as Q;
    ARENA_EVENTS.force = 'highWater';
    try { qr.encounter = 1; qr.rollLayout('lurkers'); qr.rollArenaEvent('lurkers'); } finally { ARENA_EVENTS.force = ''; }
    qr.ebbT = 0; qr.ebbWarnT = 0; qr.tideClockT = 10;
    qr.arenaEventClock(r.arenaEventT + 0.01);
    expect(qr.tideClockT).toBe(0);
  });

  it('a forced event that the dungeon has no use for never comes', () => {
    ARENA_EVENTS.force = 'coldSnap';
    try { expect(make('kiln').arenaEventAt(1, 'pack')).toBe(''); } finally { ARENA_EVENTS.force = ''; }
  });
});

describe('Phase 16 U1: the Kiln Mother\'s echo', () => {
  type B = Inner & { bossIndex: number; bossSpawned: boolean; bossPhase: number; rollKilnVariant(): string; rollEcho(all: readonly string[], rolled: string): string; runBoss(i: number, dt: number): void };
  const make = (seed: number, tier: number) =>
    new World({ seed, dungeon: 'kiln', tier, omens: [], cls: 'emberwright' });
  const inner = (w: World) => w as unknown as B;

  it('no echo below tier 8 (the first delve is tier 1); from tier 8 it is seeded and never the rolled version', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      expect(inner(make(seed, ECHO.minTier - 1)).rollEcho(KILN_VARIANTS, 'draw')).toBe('');
      for (const rolled of KILN_VARIANTS) {
        const a = inner(make(seed, ECHO.minTier)).rollEcho(KILN_VARIANTS, rolled);
        expect(a).not.toBe('');
        expect(a).not.toBe(rolled);
        expect(KILN_VARIANTS).toContain(a);
        expect(inner(make(seed, ECHO.minTier)).rollEcho(KILN_VARIANTS, rolled)).toBe(a);
        if (rolled === 'cataclysm') seen.add(a);
      }
    }
    expect([...seen].sort()).toEqual(['draw', 'turning']);
  });

  it('ECHO.off turns it off and ECHO.force picks one (for the tools)', () => {
    try {
      ECHO.off = true;
      expect(inner(make(5, 10)).rollEcho(KILN_VARIANTS, 'draw')).toBe('');
      ECHO.off = false;
      ECHO.force = 'turning';
      expect(inner(make(5, 10)).rollEcho(KILN_VARIANTS, 'draw')).toBe('turning');
      // Forcing the rolled version gives the seeded pick instead.
      expect(inner(make(5, 10)).rollEcho(KILN_VARIANTS, 'turning')).not.toBe('turning');
    } finally { ECHO.off = false; ECHO.force = ''; }
  });

  it('a spawned Kiln Mother at tier 8 gets an echo other than her version', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const w = make(seed, ECHO.minTier);
      w.bossVariant = inner(w).rollKilnVariant() as never;
      const echo = inner(w).rollEcho(KILN_VARIANTS, w.bossVariant);
      expect(echo).not.toBe(w.bossVariant);
    }
  });

  it('in phase 3 her signatures alternate: her own, then the echo with an echo event', () => {
    const w = make(3, ECHO.minTier);
    const q = w as unknown as B;
    for (const e of w.enemies) e.alive = false;
    w.player.x = 200; w.player.y = 0;
    const b = q.spawn('kilnMother', 0, 0);
    q.bossIndex = b; q.bossSpawned = true;
    w.bossVariant = 'draw';
    w.bossEcho = 'turning';
    w.echoNext = false;
    const e = w.enemies[b];
    e.hp = e.maxHp * 0.2;
    q.bossPhase = 3;
    const cast = () => {
      e.castId = ''; e.aux = 0; e.abilityT = 0;
      w.events.length = 0;
      q.runBoss(b, 0.01);
      return { id: e.castId, echo: w.events.some((x) => x.type === 'echo') };
    };
    expect(cast()).toEqual({ id: 'kilnDraw', echo: false });
    expect(cast()).toEqual({ id: 'turningFire', echo: true });
    expect(cast()).toEqual({ id: 'kilnDraw', echo: false });
    // Phase 2 never echoes.
    e.hp = e.maxHp * 0.5; q.bossPhase = 2; w.echoNext = true;
    expect(cast()).toEqual({ id: 'kilnDraw', echo: false });
  });
});

describe('Phase 16 U1: Maelra\'s echo', () => {
  type M = { spawn(kind: string, x: number, y: number): number; runMaelra(i: number, dt: number): void; startMaelra(): void;
    rollEcho(all: readonly string[], rolled: string): string; bossIndex: number; bossSpawned: boolean; bossPhase: number };
  function maelra(variant: 'water' | 'tide' | 'seal', echo: string): { w: World; q: M; b: number } {
    const w = new World({ seed: 9, dungeon: 'foundry', tier: ECHO.minTier, omens: [], cls: 'emberwright' });
    const q = w as unknown as M;
    for (const e of w.enemies) e.alive = false;
    const b = q.spawn('maelra', 300, 300);
    q.bossIndex = b; q.bossSpawned = true;
    q.startMaelra();
    w.bossVariant = variant;
    w.bossEcho = echo;
    w.echoLive = false; w.echoT = MAELRA_ECHO.first;
    w.enemies[b].hp = w.enemies[b].maxHp * 0.2; // phase 3
    q.bossPhase = 3;
    w.enemies[b].abilityT = 99;
    w.player.x = 0; w.player.y = 0;
    return { w, q, b };
  }

  it('only the Sluicetide and Sealed Vents echo, never the rolled version', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const q = new World({ seed, dungeon: 'foundry', tier: ECHO.minTier, omens: [], cls: 'emberwright' }) as unknown as M;
      expect(q.rollEcho(MAELRA_ECHOES, 'water')).not.toBe('water');
      expect(q.rollEcho(MAELRA_ECHOES, 'tide')).toBe('seal');
      expect(q.rollEcho(MAELRA_ECHOES, 'seal')).toBe('tide');
    }
  });

  it('a Sealed Vents echo comes on with an echo event, seals the vents, then lets them all go', () => {
    const { w, q, b } = maelra('water', 'seal');
    q.runMaelra(b, 0.01);
    expect(w.echoLive).toBe(false);
    expect(w.openVent).toBe(-1);
    w.events.length = 0;
    q.runMaelra(b, MAELRA_ECHO.first);
    expect(w.echoLive).toBe(true);
    expect(w.events.filter((x) => x.type === 'echo')).toEqual([{ type: 'echo', id: 'seal' }]);
    expect(w.openVent).toBeGreaterThanOrEqual(0);
    q.runMaelra(b, MAELRA_ECHO.on);
    expect(w.echoLive).toBe(false);
    expect(w.openVent).toBe(-1);
    q.runMaelra(b, MAELRA_ECHO.off);
    expect(w.echoLive).toBe(true);
  });

  it('a Sluicetide echo only pushes you while it is on', () => {
    const { w, q, b } = maelra('seal', 'tide');
    q.runMaelra(b, 1);
    expect(w.player.x).toBe(0);
    expect(w.player.y).toBe(0);
    q.runMaelra(b, MAELRA_ECHO.first);
    q.runMaelra(b, 1);
    expect(Math.hypot(w.player.x, w.player.y)).toBeGreaterThan(0);
    q.runMaelra(b, MAELRA_ECHO.on);
    expect(w.echoLive).toBe(false);
    const x = w.player.x, y = w.player.y;
    q.runMaelra(b, 1);
    expect(w.player.x).toBe(x);
    expect(w.player.y).toBe(y);
  });

  it('no echo in phase 2', () => {
    const { w, q, b } = maelra('water', 'seal');
    w.enemies[b].hp = w.enemies[b].maxHp * 0.5; q.bossPhase = 2;
    q.runMaelra(b, MAELRA_ECHO.first + 1);
    expect(w.echoLive).toBe(false);
  });
});

describe('Phase 16 U1: the Lensmother\'s echo', () => {
  type G = { spawn(kind: string, x: number, y: number): number; runLensmother(i: number, dt: number): void;
    bossIndex: number; bossSpawned: boolean; bossPhase: number; markT: number; bossBrandT: number; glareT: number };
  function lens(variant: 'brand' | 'glint' | 'walk', echo: string): { w: World; q: G; b: number } {
    const w = new World({ seed: 6, dungeon: 'glarewell', tier: ECHO.minTier, omens: [], cls: 'emberwright' });
    const q = w as unknown as G;
    for (const e of w.enemies) e.alive = false;
    const b = q.spawn('lensmother', 0, 0);
    q.bossIndex = b; q.bossSpawned = true;
    w.bossVariant = variant; w.bossEcho = echo; w.echoNext = false;
    q.bossPhase = 3; q.markT = 0; q.bossBrandT = 99; q.glareT = 99;
    w.enemies[b].abilityT = 99;
    return { w, q, b };
  }
  /** Fire her brand timer once and say what she cast. */
  const brand = (w: World, q: G, b: number) => {
    const e = w.enemies[b];
    e.castId = ''; q.bossBrandT = 0; w.events.length = 0;
    q.runLensmother(b, 0.01);
    return { id: e.castId, echo: w.events.some((x) => x.type === 'echo') };
  };
  /** Fire her Glare once and say whether the light was carried. */
  const glare = (w: World, q: G, b: number) => {
    const e = w.enemies[b];
    e.castId = ''; q.glareT = 0; w.events.length = 0;
    e.x = 120; e.y = 40;
    q.runLensmother(b, 0.01);
    return { carried: w.lightX === 120 && w.lightY === 40, echo: w.events.some((x) => x.type === 'echo') };
  };

  it('a Glintfall echo on a Twin Brand run takes every other turn', () => {
    const { w, q, b } = lens('brand', 'glint');
    expect(brand(w, q, b)).toEqual({ id: 'twinBrand', echo: false });
    expect(brand(w, q, b)).toEqual({ id: 'glintfall', echo: true });
    expect(brand(w, q, b)).toEqual({ id: 'twinBrand', echo: false });
  });

  it('a Carried Light run gets its Twin Brand echo every other turn, and nothing on the others', () => {
    const { w, q, b } = lens('walk', 'brand');
    expect(brand(w, q, b).id).not.toBe('twinBrand');
    expect(brand(w, q, b)).toEqual({ id: 'twinBrand', echo: true });
  });

  it('a Carried Light echo carries every other Glare, and the light goes back to the middle between', () => {
    const { w, q, b } = lens('glint', 'walk');
    expect(glare(w, q, b)).toEqual({ carried: false, echo: false });
    expect(glare(w, q, b)).toEqual({ carried: true, echo: true });
    const back = glare(w, q, b);
    expect(back.carried).toBe(false);
    expect([w.lightX, w.lightY]).toEqual([0, 0]);
  });

  it('no echo in phase 2', () => {
    const { w, q, b } = lens('brand', 'glint');
    q.bossPhase = 2;
    expect(brand(w, q, b)).toEqual({ id: 'twinBrand', echo: false });
    expect(brand(w, q, b)).toEqual({ id: 'twinBrand', echo: false });
  });
});

describe('Phase 16 U1: Nhevra\'s echo', () => {
  type N = { spawn(kind: string, x: number, y: number): number; coldClock(dt: number): void;
    bossIndex: number; bossSpawned: boolean; coldPhase: number; driftT: number; iceT: number; snuffT: number; tideT: number; nightT: number };
  function nhevra(variant: 'ice' | 'drift' | 'rime', echo: string, hp: number): { w: World; q: N; b: number } {
    const w = new World({ seed: 8, dungeon: 'coldmarrow', tier: 10, omens: [], cls: 'emberwright' });
    const q = w as unknown as N;
    for (const e of w.enemies) e.alive = false;
    const b = q.spawn('nhevra', 0, 0);
    q.bossIndex = b; q.bossSpawned = true;
    w.bossVariant = variant; w.bossEcho = echo; w.echoLive = false; w.echoT = 0;
    w.enemies[b].hp = w.enemies[b].maxHp * hp;
    q.coldPhase = 2; q.driftT = 99; q.iceT = 99; q.snuffT = 99; q.tideT = 99; q.nightT = 99;
    w.player.x = 500; w.player.y = 500; w.player.coal = 0.5;
    return { w, q, b };
  }

  it('nothing above the echo threshold', () => {
    const { w, q } = nhevra('ice', 'drift', NHEVRA_ECHO.below + 0.05);
    q.coldClock(1);
    expect(w.echoLive).toBe(false);
    expect(w.driftEmbers).toHaveLength(0);
  });

  it('an Emberdrift echo drops embers while on and clears them when it ends', () => {
    const { w, q } = nhevra('ice', 'drift', NHEVRA_ECHO.below - 0.05);
    w.events.length = 0;
    q.coldClock(0.01);
    expect(w.echoLive).toBe(true);
    expect(w.events.some((x) => x.type === 'echo' && x.id === 'drift')).toBe(true);
    q.coldClock(0.01);
    expect(w.driftEmbers.length).toBeGreaterThan(0);
    q.coldClock(NHEVRA_ECHO.on);
    expect(w.echoLive).toBe(false);
    expect(w.driftEmbers).toHaveLength(0);
  });

  it('a Creeping Rime echo rises while on and fades when it ends', () => {
    const { w, q } = nhevra('drift', 'rime', NHEVRA_ECHO.below - 0.05);
    q.coldClock(0.01);
    q.coldClock(0.01);
    expect(w.rimeOn).toBe(true);
    q.coldClock(NHEVRA_ECHO.on);
    expect(w.rimeOn).toBe(false);
  });

  it('a Thin Ice echo cracks the river as it comes on', () => {
    const { w, q } = nhevra('drift', 'ice', NHEVRA_ECHO.below - 0.05);
    q.coldClock(0.01);
    q.coldClock(0.01);
    expect(w.cracks.some((c) => c.alive)).toBe(true);
  });
});

describe('Phase 16 U1: Nhevra\'s echo by version (skills\' U4 check)', () => {
  it('a Creeping Rime run only echoes the Emberdrift; the other versions echo both of theirs', () => {
    const got: Record<string, Set<string>> = { ice: new Set(), drift: new Set(), rime: new Set() };
    for (let seed = 1; seed <= 60; seed++) {
      const w = new World({ seed, dungeon: 'coldmarrow', tier: 10, omens: [], cls: 'emberwright' });
      for (const v of NHEVRA_VARIANTS) {
        w.bossVariant = v;
        got[v].add((w as unknown as { rollNhevraEcho(): string }).rollNhevraEcho());
      }
    }
    expect([...got.rime]).toEqual(NHEVRA_RIME_ECHOES);
    expect([...got.ice].sort()).toEqual(['drift', 'rime']);
    expect([...got.drift].sort()).toEqual(['ice', 'rime']);
  });
});

describe('Phase 16 U1: Hessa\'s echo', () => {
  type H = { spawn(kind: string, x: number, y: number): number; wrackClock(dt: number): void;
    bossIndex: number; bossSpawned: boolean; wrackPhase: number; ebbT: number; ebbWarnT: number; tideClockT: number; rafts: unknown[] };
  function hessa(variant: 'riptide' | 'outsurge' | 'whirl', echo: string, hp: number): { w: World; q: H; b: number } {
    const w = new World({ seed: 5, dungeon: 'wrackline', tier: 10, omens: [], cls: 'emberwright' });
    const q = w as unknown as H;
    for (const e of w.enemies) e.alive = false;
    const b = q.spawn('hessa', 0, 0);
    q.bossIndex = b; q.bossSpawned = true; q.wrackPhase = 2;
    w.bossVariant = variant; w.bossEcho = echo; w.echoNext = true; w.ebbEcho = false;
    w.enemies[b].hp = w.enemies[b].maxHp * hp;
    w.enemies[b].abilityT = 99;
    q.rafts = [];
    q.ebbT = 0; q.ebbWarnT = 0; q.tideClockT = 0;
    return { w, q, b };
  }
  /** Start the next Ebb's warning and say which way it runs. */
  const ebb = (w: World, q: H) => {
    q.ebbT = 0; q.ebbWarnT = 0; q.tideClockT = 0; w.events.length = 0;
    q.wrackClock(0.01);
    const cast = w.events.find((x) => x.type === 'castStart' && x.id === 'ebb') as { name: string } | undefined;
    return { name: cast?.name, echo: w.events.some((x) => x.type === 'echo') };
  };

  it('from 25% health every other Ebb runs the echo, the first one first', () => {
    const { w, q } = hessa('riptide', 'whirl', HESSA_ECHO.below - 0.05);
    expect(ebb(w, q)).toEqual({ name: 'The Whirl', echo: true });
    expect(w.whirl).toBe(true);
    expect(ebb(w, q)).toEqual({ name: 'The Ebb', echo: false });
    expect(w.whirl).toBe(false);
    expect(ebb(w, q)).toEqual({ name: 'The Whirl', echo: true });
  });

  it('an echoed Ebb on an Outsurge run is her echo, not the Outsurge', () => {
    const { w, q } = hessa('outsurge', 'riptide', HESSA_ECHO.below - 0.05);
    expect(ebb(w, q)).toEqual({ name: 'The Ebb', echo: true });
    expect(w.outsurge).toBe(false);
    expect(ebb(w, q)).toEqual({ name: 'The Outsurge', echo: false });
    expect(w.outsurge).toBe(true);
  });

  it('nothing above 25% health', () => {
    const { w, q } = hessa('riptide', 'outsurge', HESSA_ECHO.below + 0.1);
    expect(ebb(w, q)).toEqual({ name: 'The Ebb', echo: false });
    expect(ebb(w, q)).toEqual({ name: 'The Ebb', echo: false });
  });
});

describe('Phase 16 U1: Ondrel\'s echo', () => {
  type O = { ondrelClock(dt: number): void; spawn(kind: string, x: number, y: number): number;
    bossIndex: number; bossSpawned: boolean; choirT: number; anvilT: number; homeStage: number };
  const party = [{ cls: 'bulwark' as const, name: 'a' }, { cls: 'lumen' as const, name: 'b' }, { cls: 'duskblade' as const, name: 'c' }, { cls: 'emberwright' as const, name: 'd' }];
  function ondrel(variant: string, echo: string, hp: number): { w: World; q: O; b: number } {
    const w = new World({ seed: 3, dungeon: 'hammerdeep', tier: 8, omens: [], cls: 'bulwark', party });
    const q = w as unknown as O;
    for (const e of w.enemies) e.alive = false;
    const b = q.spawn('ondrel', 0, -200);
    q.bossIndex = b; q.bossSpawned = true;
    w.bossVariant = variant as never; w.bossEcho = echo; w.echoNext = true;
    w.enemies[b].hp = w.enemies[b].maxHp * hp;
    q.anvilT = 99;
    return { w, q, b };
  }
  const cast = (w: World, q: O, b: number) => {
    const e = w.enemies[b];
    e.castId = ''; q.choirT = 0; q.homeStage = 0; w.events.length = 0;
    q.ondrelClock(0.01);
    return { id: e.castId, echo: w.events.some((x) => x.type === 'echo') };
  };

  it('from 25% health every other signature is the echo, the first one first', () => {
    const { w, q, b } = ondrel('choir', 'load', GROUP_ECHO.below - 0.05);
    expect(cast(w, q, b)).toEqual({ id: 'ironload', echo: true });
    expect(cast(w, q, b)).toEqual({ id: 'choir', echo: false });
    expect(cast(w, q, b)).toEqual({ id: 'ironload', echo: true });
  });

  it('a Homeward Hammer echo on an Ironload run', () => {
    const { w, q, b } = ondrel('load', 'home', GROUP_ECHO.below - 0.05);
    expect(cast(w, q, b)).toEqual({ id: 'homeward', echo: true });
    expect(cast(w, q, b)).toEqual({ id: 'ironload', echo: false });
  });

  it('nothing above 25% health', () => {
    const { w, q, b } = ondrel('choir', 'load', GROUP_ECHO.below + 0.1);
    expect(cast(w, q, b)).toEqual({ id: 'choir', echo: false });
    expect(cast(w, q, b)).toEqual({ id: 'choir', echo: false });
  });
});

describe('Phase 16 U1: Ysmeret\'s echo', () => {
  type Y = { ysmeretClock(dt: number): void; spawn(kind: string, x: number, y: number): number;
    bossIndex: number; bossSpawned: boolean; twinVentT: number; scatterT: number; bellowT: number; rollLeft: number };
  function ysmeret(variant: string, echo: string, hp: number): { w: World; q: Y } {
    const w = new World({ seed: 3, dungeon: 'ashvents', tier: 8, omens: [], cls: 'bulwark' });
    const q = w as unknown as Y;
    for (const e of w.enemies) e.alive = false;
    const b = q.spawn('ysmeret', 0, 0);
    q.bossIndex = b; q.bossSpawned = true;
    w.bossVariant = variant as never; w.bossEcho = echo; w.echoNext = true;
    w.enemies[b].hp = w.enemies[b].maxHp * hp;
    q.scatterT = 99; q.bellowT = 99;
    return { w, q };
  }
  /** Open the next set of vents and say how they were named. */
  const open = (w: World, q: Y) => {
    for (const t of w.telegraphs) t.alive = false;
    q.twinVentT = 0; q.rollLeft = 0; w.events.length = 0;
    for (let t = 0; t < FORK_FURY.breath + 0.1 && !w.events.some((x) => x.type === 'castStart'); t += 0.05) q.ysmeretClock(0.05); // a breath between her moves
    const c = w.events.find((x) => x.type === 'castStart' && x.id === 'twinVents') as { name: string } | undefined;
    return { name: c?.name, echo: w.events.some((x) => x.type === 'echo'), move: w.ventMove };
  };

  it('from 25% health every other set of vents is the echo, the first one first', () => {
    const { w, q } = ysmeret('still', 'roll', GROUP_ECHO.below - 0.05);
    expect(open(w, q)).toEqual({ name: 'Rolling Vents', echo: true, move: 'roll' });
    expect(open(w, q)).toEqual({ name: 'Twin Vents', echo: false, move: 'still' });
    expect(open(w, q)).toEqual({ name: 'Rolling Vents', echo: true, move: 'roll' });
  });

  it('Wandering Vents as an echo circle her like the version does', () => {
    const { w, q } = ysmeret('roll', 'wander', GROUP_ECHO.below - 0.05);
    expect(open(w, q).name).toBe('Wandering Vents');
    const before = w.telegraphs.filter((t) => t.alive && t.owner === -2).map((t) => t.x);
    q.ysmeretClock(0.5);
    const after = w.telegraphs.filter((t) => t.alive && t.owner === -2).map((t) => t.x);
    expect(after).not.toEqual(before);
  });

  it('nothing above 25% health', () => {
    const { w, q } = ysmeret('still', 'roll', GROUP_ECHO.below + 0.1);
    expect(open(w, q)).toEqual({ name: 'Twin Vents', echo: false, move: 'still' });
    expect(open(w, q)).toEqual({ name: 'Twin Vents', echo: false, move: 'still' });
  });
});

describe('Phase 16 U1: Grandmother Slag\'s echo', () => {
  type G = { slagClock(dt: number): void; spawn(kind: string, x: number, y: number): number;
    bossIndex: number; bossSpawned: boolean; bossPhase: number; heatT: number; pourT: number; ladleT: number };
  const party = [{ cls: 'lumen' as const, name: 'b' }, { cls: 'duskblade' as const, name: 'c' }, { cls: 'emberwright' as const, name: 'd' }];
  function slag(variant: string, echo: string, hp: number): { w: World; q: G; b: number } {
    const w = new World({ seed: 3, dungeon: 'crucible', tier: 8, omens: [], cls: 'bulwark', party });
    const q = w as unknown as G;
    for (const e of w.enemies) e.alive = false;
    const b = q.spawn('grandmotherSlag', 0, 0);
    q.bossIndex = b; q.bossSpawned = true; q.bossPhase = 2;
    w.bossVariant = variant as never; w.bossEcho = echo; w.echoLive = false; w.echoT = 0;
    w.enemies[b].hp = w.enemies[b].maxHp * hp;
    q.ladleT = 99; q.pourT = 99; q.heatT = 99;
    return { w, q, b };
  }
  const pour = (w: World, q: G, b: number) => {
    w.enemies[b].castId = ''; q.pourT = 0; q.ladleT = 99;
    q.slagClock(0.01);
    return w.enemies[b].castId;
  };

  it(`from ${RAID_ECHO.slag * 100}% health a Brimming echo comes for ${SLAG_ECHO.on} s on a Pour run, then goes`, () => {
    const { w, q, b } = slag('pour', 'brim', RAID_ECHO.slag - 0.05);
    w.events.length = 0;
    q.slagClock(0.01);
    expect(w.echoLive).toBe(true);
    expect(w.events.some((x) => x.type === 'echo' && x.id === 'brim')).toBe(true);
    expect(w.islands.length).toBeGreaterThan(0);
    expect(pour(w, q, b)).toBe('churn');
    q.slagClock(SLAG_ECHO.on);
    expect(w.echoLive).toBe(false);
    expect(w.islands).toHaveLength(0);
    expect(pour(w, q, b)).toBe('pour');
  });

  it('a Pour echo on a Brimming run sinks the islands while it is on, and they come back after', () => {
    const { w, q, b } = slag('brim', 'pour', RAID_ECHO.slag - 0.05);
    q.slagClock(0.01);
    expect(w.echoLive).toBe(true);
    expect(w.islands).toHaveLength(0);
    expect(pour(w, q, b)).toBe('pour');
    q.slagClock(SLAG_ECHO.on);
    expect(w.islands.length).toBeGreaterThan(0);
  });

  it('nothing above the threshold', () => {
    const { w, q } = slag('pour', 'flow', RAID_ECHO.slag + 0.1);
    q.slagClock(1);
    expect(w.echoLive).toBe(false);
  });
});

describe('routes never repeat a fight (playtest must-fix, 23 Nov)', () => {
  it('no dungeon rolls the same fight twice in one route, over 3000 rolls each', () => {
    for (const id of Object.keys(DUNGEONS) as (keyof typeof DUNGEONS)[]) {
      let s = 7;
      const pick = (n: number) => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor((s / 2147483648) * n); };
      for (let k = 0; k < 3000; k++) {
        const r = rollRoute(pick, id);
        expect(new Set(r).size, `${id}: ${r.join(', ')}`).toBe(r.length);
        expect(r.every((e) => !!e), `${id}: ${r.join(', ')}`).toBe(true);
      }
    }
  });

  it('the Wrackline seed 11 route the playtest caught no longer has the Warden Shoal twice', () => {
    const w = new World({ seed: 11, dungeon: 'wrackline', tier: 10, omens: [], cls: 'emberwright' });
    expect(new Set(w.route).size).toBe(w.route.length);
  });
});

describe('V3 (12 Dec 2026): the Kiln Mother\'s version shows from stage 1', () => {
  type K = { bossVariant: string; enemies: { castName: string; kind: string; alive: boolean }[]; kmEggs: { alive: boolean }[] };
  /** Plays a Kiln t2 run with the bot until her stage 2 starts; returns the stage 1 casts and whether any egg was laid. */
  const stage1 = (seed: number) => {
    const w = new World({ seed, dungeon: 'kiln', tier: 2, omens: [], cls: 'lumen', halls: true });
    const casts = new Set<string>();
    let eggs = false;
    while (w.state !== 'ended' && w.time < 600 && !(w.kmStage >= 2)) {
      if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
      w.step(botInput(w, 1));
      for (const ev of w.events) if (ev.type === 'castStart' && w.kmStage === 1) casts.add(ev.name);
      if ((w as unknown as K).kmEggs.some((g) => g.alive)) eggs = true;
    }
    return { v: (w as unknown as K).bossVariant, casts, eggs, layout: w.layout };
  };
  it('Brooding lays eggs; Breathing casts a Short Draw among stones; Turning a Half Turn among vents; no eggs in those', () => {
    const seen = new Set<string>();
    for (const seed of [1, 3, 9]) { // seed 2 falls before the boss (no gear)
      const r = stage1(seed);
      seen.add(r.v);
      if (r.v === 'cataclysm') { expect(r.eggs).toBe(true); expect(r.layout).toBe('open'); }
      if (r.v === 'draw') { expect(r.casts.has('Short Draw')).toBe(true); expect(r.eggs).toBe(false); expect(r.layout).toBe('pillars'); }
      if (r.v === 'turning') { expect(r.casts.has('Half Turn')).toBe(true); expect(r.eggs).toBe(false); expect(r.layout).toBe('vents'); }
    }
    expect([...seen].sort()).toEqual(['cataclysm', 'draw', 'turning']);
  }, 60000);
});

describe('Variety V4 (12 Dec): the Heat rolls per delve', () => {
  it('never repeats between two delves in a row in one place, and deals every Heat of the pool each round', () => {
    for (const [dg, pool] of Object.entries(HEAT_POOLS) as [Parameters<typeof heatForRun>[1], string[]][]) {
      for (let r = 0; r < 200; r++) {
        expect(pool).toContain(heatForRun(r, dg));
        if (r > 0) expect(heatForRun(r, dg)).not.toBe(heatForRun(r - 1, dg));
      }
      for (let round = 0; round < 20; round++) {
        const dealt = new Set(pool.map((_, i) => heatForRun(round * pool.length + i, dg)));
        expect(dealt.size).toBe(pool.length);
      }
    }
  });
  it('is fixed by the delve count (the hub shows the same Heat the delve gets)', () => {
    expect(heatForRun(7, 'kiln')).toBe(heatForRun(7, 'kiln'));
  });
});
