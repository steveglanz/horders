import { describe, expect, it } from 'vitest';
import { World, MAELRA_HITS, FOE_SWING, ONDREL } from '../sim/world';
import { MIN_WARNING_SEC } from '../client/style';
import { ENEMIES } from '../sim/content/enemies';
import { plantOff } from './plantoff';

// Seeded fights from before strict PLANT (14 Dec 2026); tests/plant.test.ts and the fight-budget gate cover PLANT.
plantOff();

const GLASS_HEIR = ENEMIES.lensmother.name;

/**
 * 1.0 CP4 (vision section 6 item 6): every boss attack has a melee answer. docs/design/melee-answers.md lists each
 * launch boss's attacks and the answer; these tests pin the ones a PR changed.
 */
type Q = {
  spawn(kind: string, x: number, y: number): number;
  runAbilities(i: number, dt: number): void;
  bossIndex: number;
  bossSpawned: boolean;
};

/** A Foundry room with only Maelra up, the hero `dx` east of her. */
function maelra(dx: number): { w: World; q: Q; b: number } {
  const w = new World({ seed: 3, dungeon: 'foundry', tier: 4, omens: [], cls: 'duskblade' });
  const q = w as unknown as Q;
  for (const e of w.enemies) e.alive = false;
  w.player.x = dx; w.player.y = 0;
  const b = q.spawn('maelra', 0, 0);
  q.bossIndex = b; q.bossSpawned = true;
  return { w, q, b };
}
const others = (w: World) => { for (const e of w.enemies) if (e.alive && e.kind !== 'maelra') e.alive = false; };

describe('melee answers: Maelra (the Dowager Bellows)', () => {
  it('never hurts by touch: a melee hero standing against her takes nothing between her red marks', () => {
    const { w, b } = maelra(40);
    const e = w.enemies[b];
    const hp = w.player.hp;
    for (let n = 0; n < 30 * 3; n++) {
      e.abilityT = 99; e.touchCd = 0; e.x = 0; e.y = 0;
      w.player.x = 40; w.player.y = 0;
      for (const t of w.telegraphs) t.alive = false;
      others(w);
      w.step({ x: 0, y: 0 });
    }
    expect(w.player.hp).toBeGreaterThanOrEqual(hp);
  });

  it('her cone is hers (a Bulwark can parry it, and a loss names her), her circle under the hero is not', () => {
    let cone = false, circle = false;
    for (let seed = 0; seed < 40 && !(cone && circle); seed++) {
      const { w, q, b } = maelra(60);
      (w as unknown as { rng: { int(n: number): number } }).rng.int = () => seed % 2;
      w.enemies[b].abilityT = 0;
      q.runAbilities(b, 0.01);
      const t = w.telegraphs.find((x) => x.alive)!;
      if (t.shape === 'cone') { cone = true; expect(t.owner).toBe(b); expect(t.dmg).toBe(MAELRA_HITS.cone); }
      else { circle = true; expect(t.owner).toBe(-1); }
    }
    expect(cone && circle).toBe(true);
  });
});

/** A Glarewell room with only the Glass Heir up, the hero `dx` east of her. */
function heir(dx: number): { w: World; q: Q; b: number } {
  const w = new World({ seed: 3, dungeon: 'glarewell', tier: 7, omens: [], cls: 'duskblade' });
  const q = w as unknown as Q;
  for (const e of w.enemies) e.alive = false;
  w.player.x = dx; w.player.y = 0;
  const b = q.spawn('lensmother', 0, 0);
  q.bossIndex = b; q.bossSpawned = true;
  return { w, q, b };
}

describe('melee answers: the Glass Heir (the Glarewell)', () => {
  it('never hurts by touch: a melee hero standing against her takes nothing between her red marks', () => {
    const { w, b } = heir(50);
    const e = w.enemies[b];
    const hp = w.player.hp;
    const g = w as unknown as { glareT: number; bossBrandT: number };
    for (let n = 0; n < 30 * 3; n++) {
      e.abilityT = 99; e.touchCd = 0; e.x = 0; e.y = 0; g.glareT = 99; g.bossBrandT = 99;
      w.player.x = 50; w.player.y = 0;
      for (const t of w.telegraphs) t.alive = false;
      for (const o of w.enemies) if (o.alive && o.kind !== 'lensmother') o.alive = false;
      w.step({ x: 0, y: 0 });
    }
    expect(w.player.hp).toBeGreaterThanOrEqual(hp);
  });

  it('her Lens Sweep is still hers when it lands, even when a Quickened cast ends first (parryable, named on a loss)', () => {
    // Quickened shortens her cast bar but not the cone, so the cast used to end first and leave the cone unowned.
    for (const omens of [[], ['quickened']]) {
      const w = new World({ seed: 3, dungeon: 'glarewell', tier: 7, omens: omens as never, cls: 'duskblade' });
      const q = w as unknown as Q & { glareT: number; bossBrandT: number; tgT: number };
      for (const e of w.enemies) e.alive = false;
      const b = q.spawn('lensmother', 0, 0);
      q.bossIndex = b; q.bossSpawned = true;
      const e = w.enemies[b];
      const by: (string | undefined)[] = [];
      for (let n = 0; n < 30 * 8; n++) {
        w.player.x = 60; w.player.y = 0; e.x = 0; e.y = 0; q.glareT = 99; q.bossBrandT = 99; q.tgT = 99; // her Lens Focus ring (TOGETHER) is its own test
        w.player.hp = w.player.maxHp; w.player.lastHurtBy = undefined;
        for (const o of w.enemies) if (o.alive && o.kind !== 'lensmother') o.alive = false;
        w.step({ x: 0, y: 0 });
        if (w.player.lastHurtBy) by.push(w.player.lastHurtBy);
      }
      expect(by.length).toBeGreaterThan(1);
      expect(new Set(by)).toEqual(new Set([GLASS_HEIR]));
    }
  });
});

describe('melee answers: the Banked Queen (the Coldmarrow)', () => {
  it('never hurts by touch: a melee hero standing against her takes nothing between her casts', () => {
    const w = new World({ seed: 3, dungeon: 'coldmarrow', tier: 10, omens: [], cls: 'duskblade' });
    const q = w as unknown as Q;
    for (const e of w.enemies) e.alive = false;
    const b = q.spawn('nhevra', 0, 0);
    q.bossIndex = b; q.bossSpawned = true;
    const e = w.enemies[b];
    const c = w as unknown as { snuffT: number; tideT: number; nightT: number };
    const hp = w.player.hp;
    for (let n = 0; n < 30 * 3; n++) {
      e.touchCd = 0; e.x = 0; e.y = 0; c.snuffT = 99; c.tideT = 99; c.nightT = 99;
      w.player.x = 50; w.player.y = 0;
      for (const o of w.enemies) if (o.alive && o.kind !== 'nhevra') o.alive = false;
      w.step({ x: 0, y: 0 });
    }
    expect(w.player.hp).toBeGreaterThanOrEqual(hp);
  });
});

describe('melee answers: Aunt Ebb (the Wrackline)', () => {
  it('never hurts by touch: a melee hero standing against her takes nothing between the Ebbs', () => {
    const w = new World({ seed: 3, dungeon: 'wrackline', tier: 13, omens: [], cls: 'duskblade' });
    const q = w as unknown as Q;
    for (const e of w.enemies) e.alive = false;
    const b = q.spawn('hessa', 0, 0);
    q.bossIndex = b; q.bossSpawned = true;
    const e = w.enemies[b];
    const c = w as unknown as { tideClockT: number; ebbT: number; ebbWarnT: number; sinkT: number; shoalT: number };
    const hp = w.player.hp;
    for (let n = 0; n < 30 * 3; n++) {
      e.touchCd = 0; e.x = 0; e.y = 0; c.tideClockT = 99; c.ebbT = 0; c.ebbWarnT = 0; c.sinkT = 99; c.shoalT = 99;
      w.player.x = 50; w.player.y = 0;
      for (const o of w.enemies) if (o.alive && o.kind !== 'hessa') o.alive = false;
      w.step({ x: 0, y: 0 });
    }
    expect(w.player.hp).toBeGreaterThanOrEqual(hp);
  });
});

describe('melee answers: the Iron Uncle (the Hammerdeep)', () => {
  type O = Q & { ondrelClock(dt: number): void; finishCast(i: number): void; gripT: number; choirT: number; anvilT: number; ondrelStage: number };
  const party = [{ cls: 'duskblade' as const, name: 'a' }, { cls: 'lumen' as const, name: 'b' }];
  function uncle(omens: string[] = []): { w: World; q: O; b: number } {
    const w = new World({ seed: 3, dungeon: 'hammerdeep', tier: 4, omens: omens as never, cls: 'duskblade', party });
    const q = w as unknown as O;
    for (const e of w.enemies) e.alive = false;
    const b = q.spawn('ondrel', 0, 0);
    q.bossIndex = b; q.bossSpawned = true;
    for (let k = 0; k < w.heroes.length; k++) { const p = w.heroData(k).player; p.x = k === 0 ? 50 : 0; p.y = k === 0 ? 0 : 400; }
    return { w, q, b };
  }

  it('never hurts by touch: a melee hero standing against him takes nothing between his casts and his Grip', () => {
    const { w, q, b } = uncle();
    const e = w.enemies[b];
    const p = w.heroData(0).player;
    const hp = p.hp;
    for (let n = 0; n < 30 * 3; n++) {
      e.abilityT = 99; e.touchCd = 0; e.x = 0; e.y = 0; q.gripT = 99; q.choirT = 99; q.anvilT = 99;
      p.x = 50; p.y = 0;
      for (const t of w.telegraphs) t.alive = false;
      for (const o of w.enemies) if (o.alive && o.kind !== 'ondrel') o.alive = false;
      w.step([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }]);
    }
    expect(p.hp).toBeGreaterThanOrEqual(hp);
  });

  it('Slag Grip is a warned grab, not a touch: a 0.8 s boss wind-up, then it lands only on a hero still in its wedge (batch 15 step 9b)', () => {
    for (const stay of [true, false]) {
      const { w, q, b } = uncle();
      const e = w.enemies[b];
      const p = w.heroData(0).player;
      e.abilityT = 99; e.x = 0; e.y = 0; q.gripT = 0;
      p.x = e.def.radius + 12 + 6; p.y = 0;
      const hp = p.hp;
      q.runAbilities(b, 1 / 30);
      expect(e.swingT).toBeCloseTo(ONDREL.gripWind);
      expect(ONDREL.gripWind).toBeGreaterThanOrEqual(MIN_WARNING_SEC);
      // Nothing lands during the wind-up.
      for (let t = 0; t < ONDREL.gripWind - 0.1; t += 1 / 30) { q.runAbilities(b, 1 / 30); expect(p.hp).toBe(hp); }
      if (!stay) p.x = -(e.def.radius + 12 + 6); // step round behind him
      for (let n = 0; n < 6; n++) q.runAbilities(b, 1 / 30);
      expect(e.swingT).toBe(0);
      if (stay) { expect(p.hp).toBeLessThan(hp); expect(p.slag).toBe(1); } else { expect(p.hp).toBe(hp); expect(p.slag ?? 0).toBe(0); }
    }
  });

  it('his Hammer Sweep is still his when it lands, with or without Quickened (parryable, named on a loss)', () => {
    for (const omens of [[], ['quickened']]) {
      const { w, q, b } = uncle(omens);
      const e = w.enemies[b];
      e.abilityT = 0; e.x = 0; e.y = 0; q.gripT = 99; // a Slag Grip wind-up holds his Sweep (step 9b)
      q.runAbilities(b, 0.01);
      const t = w.telegraphs.find((x) => x.alive && x.shape === 'cone')!;
      expect(t.owner).toBe(b);
      // Run the cast out: it ends as (or before) the cone lands, and the cone must stay his.
      while (e.castId) q.runAbilities(b, 1 / 30);
      expect(t.alive && t.owner).toBe(b);
    }
  });

  it('a cast ending leaves his other marks his: the stage-3 slag bursts', () => {
    const { w, q, b } = uncle();
    const e = w.enemies[b];
    (w as unknown as { slagPatches: { x: number; y: number; tick: number; glow: number }[] }).slagPatches = [{ x: 200, y: 0, tick: 0.5, glow: 0 }];
    q.ondrelStage = 2; e.hp = e.maxHp * 0.1;
    q.ondrelClock(0.01);
    const burst = w.telegraphs.find((x) => x.alive && x.x === 200)!;
    expect(burst.owner).toBe(b);
    e.castId = 'choir'; e.castName = 'Choir of Iron';
    q.finishCast(b);
    expect(burst.owner).toBe(b);
  });
});

describe('melee answers: Cousin Fork (the Ashvents)', () => {
  type Y = Q & { twinVentT: number; scatterT: number; bellowT: number; ysSplit(i: number): void };
  const party = [{ cls: 'duskblade' as const, name: 'a' }, { cls: 'lumen' as const, name: 'b' }];

  it('never hurts by touch, nor do her two flames: a melee hero standing against her takes nothing between her casts', () => {
    for (const split of [false, true]) {
      const w = new World({ seed: 3, dungeon: 'ashvents', tier: 7, omens: [], cls: 'duskblade', party });
      const q = w as unknown as Y;
      for (const e of w.enemies) e.alive = false;
      const b = q.spawn('ysmeret', 0, 0);
      q.bossIndex = b; q.bossSpawned = true;
      if (split) q.ysSplit(b);
      const p = w.heroData(0).player;
      const hp = p.hp;
      for (let n = 0; n < 30 * 3; n++) {
        q.twinVentT = 99; q.scatterT = 99; q.bellowT = 99;
        for (const e of w.enemies) {
          if (!e.alive) continue;
          if (e.kind !== 'ysmeret') { e.alive = false; continue; }
          e.abilityT = 99; e.touchCd = 0; e.castId = '';
        }
        const f = w.enemies[b];
        p.x = f.x + 50; p.y = f.y;
        for (let k = 1; k < w.heroes.length; k++) { const o = w.heroData(k).player; o.x = f.x; o.y = f.y + 120; }
        for (const t of w.telegraphs) t.alive = false;
        w.step([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }]);
      }
      expect(p.hp).toBeGreaterThanOrEqual(hp);
    }
  });
});

describe('melee answers: Cousin Stamp (the Pressworks)', () => {
  type S = Q & { downT: number; rivetT: number; stampT: number; bossVariant: string; oskelClock(dt: number): void; finishCast(i: number): void };
  const party = [{ cls: 'duskblade' as const, name: 'a' }, { cls: 'lumen' as const, name: 'b' }];
  function stamp(variant = 'rivets'): { w: World; q: S; b: number } {
    const w = new World({ seed: 3, dungeon: 'pressworks', tier: 10, omens: [], cls: 'duskblade', party });
    const q = w as unknown as S;
    for (const e of w.enemies) e.alive = false;
    const b = q.spawn('oskel', 0, 0);
    q.bossIndex = b; q.bossSpawned = true; q.bossVariant = variant;
    for (let k = 0; k < w.heroes.length; k++) { const p = w.heroData(k).player; p.x = k === 0 ? 50 : 0; p.y = k === 0 ? 0 : 300; }
    return { w, q, b };
  }

  it('never hurts by touch: a melee hero standing against him takes nothing between his marks', () => {
    const { w, q, b } = stamp();
    const e = w.enemies[b];
    const p = w.heroData(0).player;
    const hp = p.hp;
    for (let n = 0; n < 30 * 3; n++) {
      e.touchCd = 0; e.x = 0; e.y = 0; e.castId = ''; q.downT = 99; q.rivetT = 99; q.stampT = 99;
      p.x = 50; p.y = 0;
      for (const t of w.telegraphs) t.alive = false;
      for (const o of w.enemies) if (o.alive && o.kind !== 'oskel') o.alive = false;
      w.step([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }]);
    }
    expect(p.hp).toBeGreaterThanOrEqual(hp);
  });

  it('his Rivets, Die Cut and Punch Line are his (parryable, named on a loss), and his Stamp ending leaves them his', () => {
    for (const v of ['rivets', 'cut', 'punch']) {
      const { w, q, b } = stamp(v);
      q.downT = 99; q.stampT = 99; q.rivetT = 0;
      q.oskelClock(0.01);
      const marks = w.telegraphs.filter((t) => t.alive && t.kind === 'hit');
      expect(marks.length, v).toBeGreaterThan(0);
      for (const t of marks) expect(t.owner, v).toBe(b);
      const e = w.enemies[b];
      e.castId = 'stamp'; e.castName = 'Stamp';
      q.finishCast(b);
      for (const t of marks) expect(t.alive && t.owner, v).toBe(b);
    }
  });
});

describe('melee answers: Grandmother Slag (the Crucible)', () => {
  type G = Q & { ladleT: number; pourT: number; addsT: number; heatT: number; bossPhase: number; bossVariant: string; slagClock(dt: number): void; finishCast(i: number): void };
  const party = [{ cls: 'duskblade' as const, name: 'a' }, { cls: 'lumen' as const, name: 'b' }, { cls: 'emberwright' as const, name: 'c' }];
  function slag(): { w: World; q: G; b: number } {
    const w = new World({ seed: 3, dungeon: 'crucible', tier: 8, omens: [], cls: 'duskblade', party });
    const q = w as unknown as G;
    for (const e of w.enemies) e.alive = false;
    const b = q.spawn('grandmotherSlag', 0, 0);
    q.bossIndex = b; q.bossSpawned = true; q.bossVariant = 'pour';
    for (let k = 0; k < w.heroes.length; k++) { const p = w.heroData(k).player; p.x = k === 0 ? 60 : 0; p.y = k === 0 ? 0 : 300 + k * 60; }
    return { w, q, b };
  }

  it('never hurts by touch: she swings at her target with a 0.8 s warning, and only the hero in the wedge is hit', () => {
    // Steve, 28 Nov: no touch damage. Her Ladle Pour (every 9-13 s) was her only blow on the tank, too few hits for the
    // Bulwark's Resolve, so she swings at her target (FOE_SWING, as the Colossus does). Two melee heroes stand on either
    // side of her: each hit lands on the hero the wind-up pointed at, never on the one behind her, and only after the
    // full wind-up.
    const { w, q, b } = slag();
    const e = w.enemies[b];
    const hs = [w.heroData(0).player, w.heroData(1).player];
    let hits = 0, windStart = -1, aimed = -1;
    for (let n = 0; n < 30 * 6; n++) {
      e.x = 0; e.y = 0; e.castId = ''; q.ladleT = 99; q.pourT = 99; q.addsT = 99; q.heatT = 99;
      hs[0].x = 60; hs[0].y = 0; hs[1].x = -66; hs[1].y = 0;
      for (const h of hs) h.hp = h.maxHp;
      for (const t of w.telegraphs) t.alive = false;
      for (const o of w.enemies) if (o.alive && o.kind !== 'grandmotherSlag') o.alive = false;
      const wasWinding = e.swingT > 0;
      w.step([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }]);
      if (!wasWinding && e.swingT > 0) { windStart = w.time; aimed = Math.cos(e.swingA) > 0 ? 0 : 1; }
      for (let k = 0; k < 2; k++) {
        if (hs[k].hp >= hs[k].maxHp) continue;
        hits++;
        expect(k).toBe(aimed);
        expect(w.time - windStart).toBeGreaterThanOrEqual(FOE_SWING.bossWind - 0.05);
      }
    }
    expect(hits).toBeGreaterThan(0);
  });

  it("the Pour's lanes are hers when they land, as its cast ends (parryable, named on a loss)", () => {
    const { w, q, b } = slag();
    const e = w.enemies[b];
    e.hp = e.maxHp * 0.5; q.bossPhase = 2; q.ladleT = 99; q.pourT = 0;
    q.slagClock(0.01);
    expect(e.castId).toBe('pour');
    const lanes = w.telegraphs.filter((t) => t.alive && t.shape === 'cone');
    expect(lanes.length).toBeGreaterThan(0);
    for (const t of lanes) expect(t.owner).toBe(b);
    q.finishCast(b);
    for (const t of lanes) expect(t.alive && t.owner).toBe(b);
  });
});

describe('melee answers: Uncle Glut (the Strongroom)', () => {
  type G = Q & { gorgeT: number; swallowT: number; spillT: number; chompT: number; coalFed: number; bossPhase: number; coalClock(dt: number): void; finishCast(i: number): void };
  const party = [{ cls: 'duskblade' as const, name: 'a' }, { cls: 'lumen' as const, name: 'b' }, { cls: 'emberwright' as const, name: 'c' }];
  function glut(): { w: World; q: G; b: number } {
    const w = new World({ seed: 3, dungeon: 'hoard', tier: 9, omens: [], cls: 'bulwark', party });
    const q = w as unknown as G;
    for (const e of w.enemies) e.alive = false;
    const b = q.spawn('vorhulm', 0, 0);
    q.bossIndex = b; q.bossSpawned = true;
    for (let k = 0; k < w.heroes.length; k++) { const p = w.heroData(k).player; p.x = k === 0 ? 70 : 0; p.y = k === 0 ? 0 : 300 + k * 60; }
    return { w, q, b };
  }

  it('never hurts by touch: the tank standing against him takes nothing between his casts', () => {
    const { w, q, b } = glut();
    const e = w.enemies[b];
    const p = w.heroData(0).player;
    const hp = p.hp;
    for (let n = 0; n < 30 * 3; n++) {
      e.touchCd = 0; e.x = 0; e.y = 0; e.castId = ''; q.gorgeT = 99; q.swallowT = 99; q.spillT = 99; q.chompT = 99;
      p.x = 70; p.y = 0;
      for (const t of w.telegraphs) t.alive = false;
      for (const o of w.enemies) if (o.alive && o.kind !== 'vorhulm') o.alive = false;
      w.step([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }]);
    }
    expect(p.hp).toBeGreaterThanOrEqual(hp);
  });

  it('Chomp is his warned blow on his target, harder for every ember he has eaten', () => {
    const hit = (fed: number): number => {
      const { w, q, b } = glut();
      const e = w.enemies[b];
      q.gorgeT = 99; q.swallowT = 99; q.chompT = 0; q.coalFed = fed;
      q.coalClock(0.01);
      expect(e.castId).toBe('coalChomp');
      expect(e.castDur).toBeGreaterThanOrEqual(0.8);
      const p = w.heroData(w.chompTargetHero).player;
      const hp = p.hp;
      q.finishCast(b);
      return hp - p.hp;
    };
    const plain = hit(0);
    expect(plain).toBeGreaterThan(0);
    expect(hit(4)).toBeGreaterThan(plain);
  });

  it('his Gorge clock keeps running through a Chomp', () => {
    const { w, q, b } = glut();
    const e = w.enemies[b];
    q.gorgeT = 5; q.swallowT = 99; q.chompT = 0;
    q.coalClock(0.01);
    expect(e.castId).toBe('coalChomp');
    const g = q.gorgeT;
    q.coalClock(0.5);
    expect(q.gorgeT).toBeCloseTo(g - 0.5, 5);
  });
});

describe('loss screen names every mark (no more "red marks on the floor")', () => {
  type C = Q & { slagSweep(i: number): void; finishCast(i: number): void; telegraphCause(t: unknown): string; runOmens(dt: number): void; volatileT: number };
  const party = [{ cls: 'duskblade' as const, name: 'a' }, { cls: 'lumen' as const, name: 'b' }, { cls: 'emberwright' as const, name: 'c' }];

  it("the Colossus's Slag Sweep cone is his when it lands, as its cast ends (parryable, named on a loss)", () => {
    const w = new World({ seed: 3, dungeon: 'smeltery', tier: 10, omens: [], cls: 'bulwark', party });
    const q = w as unknown as C;
    for (const e of w.enemies) e.alive = false;
    for (const t of w.telegraphs) t.alive = false;
    const b = q.spawn('colossus', 0, 0);
    q.bossIndex = b; q.bossSpawned = true;
    q.slagSweep(b);
    const cone = w.telegraphs.find((t) => t.alive && t.shape === 'cone')!;
    expect(cone.owner).toBe(b);
    q.finishCast(b);
    expect(cone.alive && cone.owner).toBe(b);
    expect(q.telegraphCause(cone)).toBe(ENEMIES.colossus.name);
  });

  it("a trash foe's mark it lets go of at cast end still names it", () => {
    const w = new World({ seed: 3, dungeon: 'kiln', tier: 3, omens: [], cls: 'bulwark' });
    const q = w as unknown as C;
    for (const e of w.enemies) e.alive = false;
    for (const t of w.telegraphs) t.alive = false;
    const i = q.spawn('emberSpitter', 0, 0);
    const e = w.enemies[i];
    e.castId = 'test'; e.castName = 'Test'; e.castT = 0; e.castDur = 1;
    (w as unknown as { addTelegraph(...a: unknown[]): void }).addTelegraph('circle', 100, 0, 70, 0, 0, 1, 10, 'hit', i);
    const t = w.telegraphs.find((x) => x.alive)!;
    q.finishCast(i);
    expect(t.owner).toBe(-1);
    expect(q.telegraphCause(t)).toBe(ENEMIES.emberSpitter.name);
  });

  it('an Omen mark names the Omen', () => {
    const w = new World({ seed: 3, dungeon: 'kiln', tier: 3, omens: ['volatileGround'], cls: 'bulwark' });
    const q = w as unknown as C;
    for (const t of w.telegraphs) t.alive = false;
    q.volatileT = 999;
    q.runOmens(0.01);
    const t = w.telegraphs.find((x) => x.alive)!;
    expect(q.telegraphCause(t)).toBe('Bursting Floor');
  });
});
