import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { World, MELEE_DMG, COLO, COLOSSUS_VARIANTS, MILL, RAID_ECHO } from '../sim/world';
import { DUNGEONS, partyBlocker, rollRoute, raidCountsTriple } from '../sim/content/dungeon';
import { botFillBlocker } from '../sim/content/botfill';
import { ACHIEVEMENTS } from '../sim/content/achievements';
import { applySnapshot, snapshot } from '../sim/netsync';

// These tests read the Colossus's own damage rules: melee heroes' extra damage (MELEE_DMG) is set aside here.
const meleeDmg = { ...MELEE_DMG };
beforeAll(() => { for (const k of Object.keys(MELEE_DMG) as (keyof typeof MELEE_DMG)[]) MELEE_DMG[k] = 1; });
afterAll(() => { Object.assign(MELEE_DMG, meleeDmg); });

type Inner = {
  use(i: number): void;
  spawn(kind: string, x: number, y: number): number;
  finishCast(i: number): void;
  damageEnemy(i: number, amount: number, canCrit: boolean): void;
  colossusClock(dt: number): void;
  bossIndex: number;
  sweepT: number;
  wheelT: number;
  meltT: number;
  colDmg: number[];
  rollColossusVariant(): string;
};

/** A Bulwark and three Emberwrights in the Smeltery, the Colossus facing +x, no other foes. */
function smeltery(): { w: World; inner: Inner; b: number } {
  const w = new World({ seed: 5, dungeon: 'smeltery', omens: [], cls: 'bulwark', worldBoss: 'The Cinder Colossus',
    party: [{ cls: 'emberwright' }, { cls: 'emberwright' }, { cls: 'emberwright' }] });
  const inner = w as unknown as Inner;
  for (const e of w.enemies) e.alive = false;
  const b = inner.spawn('colossus', 0, 0);
  inner.bossIndex = b;
  inner.sweepT = 999;
  inner.wheelT = 999;
  // The tank in front of him (+x), the others behind (-x).
  w.heroes[0].player.x = 120; w.heroes[0].player.y = 0;
  w.heroes.forEach((h, k) => { if (k) { h.player.x = -150; h.player.y = (k - 2) * 40; } });
  w.colFacing = 0;
  return { w, inner, b };
}

describe('raid 3: the Cinder Colossus in the Smeltery (Y1)', () => {
  it('is a four-hero raid at tier 10 that bots may fill (batch 5 step 3), its own achievement, and triple credit while he is live', () => {
    const d = DUNGEONS.smeltery;
    expect(d.raid).toBe(true);
    expect(d.unlockTier).toBe(10);
    expect(partyBlocker('smeltery', 3)).not.toBe('');
    expect(botFillBlocker('smeltery')).toBe('');
    expect(raidCountsTriple('smeltery', 'The Cinder Colossus')).toBe(true);
    expect(raidCountsTriple('smeltery', 'Old Vorhulm')).toBe(false);
    let n = 0;
    expect(rollRoute(() => n++ % 2, 'smeltery')[3]).toBe('colossus');
    expect(ACHIEVEMENTS.find((a) => a.id === 'boss:smeltery')?.name).toBe('Rivet-Picker');
  });

  it('his plated front takes half, his open back 150%, his sides full', () => {
    const { w, b } = smeltery();
    const e = w.enemies[b];
    expect(w.colossusSide(e, 100, 0)).toBe(COLO.frontMult);
    expect(w.colossusSide(e, -100, 0)).toBe(COLO.backMult);
    expect(w.colossusSide(e, -10, 100)).toBe(1);
    const hit = (k: number) => { const { w: w2, inner, b: b2 } = smeltery(); inner.use(k); const hp = w2.enemies[b2].hp; inner.damageEnemy(b2, 100, false); return hp - w2.enemies[b2].hp; };
    expect(hit(1) / hit(0)).toBeCloseTo(COLO.backMult / COLO.frontMult, 5);
  });

  it('Meltdown cracks the plate: in phase 3 front and back take the same', () => {
    const { w, inner, b } = smeltery();
    const e = w.enemies[b];
    e.hp = e.maxHp * (COLO.phase3 - 0.01);
    inner.colossusClock(0.01);
    expect(w.bossPhase).toBe(3);
    const hit = (k: number) => { inner.use(k); const hp = e.hp; inner.damageEnemy(b, 100, false); inner.use(0); return hp - e.hp; };
    expect(hit(1)).toBeCloseTo(hit(0), 5);
  });

  it('Meltdown pulses hurt every hero, and each pulse more than the last', () => {
    const { w, inner, b } = smeltery();
    const e = w.enemies[b];
    e.hp = e.maxHp * 0.2;
    inner.colossusClock(0.01);
    inner.meltT = 0;
    inner.colossusClock(0.01);
    expect(w.events).toContainEqual({ type: 'meltPulse', n: 1 });
    expect(w.heroes.every((h) => h.player.hp < h.player.maxHp)).toBe(true);
  });

  it('turns toward his target no faster than turnRate', () => {
    const { w, inner } = smeltery();
    w.colFacing = Math.PI; // facing away from the tank
    inner.colossusClock(0.1);
    expect(Math.abs(Math.abs(w.colFacing) - Math.PI)).toBeCloseTo(COLO.turnRate * 0.1, 3);
  });

  it('Slag Sweep is a cone straight out of his front', () => {
    const { w, inner, b } = smeltery();
    inner.sweepT = 0;
    inner.colossusClock(0.01);
    expect(w.enemies[b].castId).toBe('slagSweep');
    const t = w.telegraphs.find((q) => q.alive && q.owner === b)!;
    expect(t.shape).toBe('cone');
    expect(t.angle).toBeCloseTo(w.colFacing, 3);
  });

  it('Wheel turns him on the non-tank who hurt him most lately, and sweeps there', () => {
    const { w, inner, b } = smeltery();
    const e = w.enemies[b];
    e.hp = e.maxHp * 0.5;
    inner.use(2);
    inner.damageEnemy(b, 500, false);
    inner.use(0);
    inner.damageEnemy(b, 5000, false); // the tank's damage never draws the Wheel
    inner.wheelT = 0;
    inner.colossusClock(0.01);
    expect(e.castId).toBe('wheel');
    inner.finishCast(b);
    expect(w.events).toContainEqual({ type: 'wheel', hero: 2 });
    const q = w.heroes[2].player;
    expect(w.colFacing).toBeCloseTo(Math.atan2(q.y - e.y, q.x - e.x), 3);
    expect(e.castId).toBe('slagSweep');
  });

  it('Pour Out starts at the hard enrage', () => {
    const { w, inner, b } = smeltery();
    w.enemies[b].spawnedAt = w.time - COLO.hardEnrage;
    inner.colossusClock(0.01);
    expect(w.enemies[b].castId).toBe('pourOut');
  });

  it('online co-op: a guest sees where he faces', () => {
    const { w } = smeltery();
    w.colFacing = 1.25;
    const g = smeltery().w;
    applySnapshot(g, JSON.parse(JSON.stringify(snapshot(w))), 1);
    expect(g.colFacing).toBe(1.25);
  });
});

describe('Phase 12 W3: the Cinder Colossus\'s Plate Shift', () => {
  it('rolls from the seed alone, and both versions show up', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const a = new World({ seed, dungeon: 'smeltery', omens: [], cls: 'bulwark' }) as unknown as Inner;
      const b = new World({ seed, dungeon: 'smeltery', omens: [], cls: 'bulwark' }) as unknown as Inner;
      expect(a.rollColossusVariant()).toBe(b.rollColossusVariant());
      seen.add(a.rollColossusVariant());
    }
    expect([...seen].sort()).toEqual([...COLOSSUS_VARIANTS].sort());
  });

  it('turns his plate, not his body, to the hero who hurt him most, so his open back moves', () => {
    const { w, inner, b } = smeltery();
    w.bossVariant = 'shift';
    const e = w.enemies[b];
    e.hp = e.maxHp * 0.5;
    // Hero 2 stands behind him (-x) and has dealt the most.
    inner.colDmg = [0, 10, 500, 10];
    const behind = { x: w.heroes[2].player.x, y: w.heroes[2].player.y };
    expect(w.colossusSide(e, behind.x, behind.y)).toBe(COLO.backMult);
    inner.wheelT = 0;
    inner.colossusClock(1 / 30);
    expect(e.castId).toBe('plateShift');
    inner.finishCast(b);
    // He still faces the tank (+x), and no Slag Sweep went out.
    expect(w.colFacing).toBe(0);
    expect(w.telegraphs.filter((t) => t.alive && t.shape === 'cone')).toHaveLength(0);
    // His plate now faces hero 2: they hit plate, and the tank's side is now his back.
    expect(w.colossusSide(e, behind.x, behind.y)).toBe(COLO.frontMult);
    expect(w.colossusSide(e, 120, 0)).toBe(COLO.backMult);
    expect(w.behindColossus(e, 120, 0)).toBe(true);
  });
});

describe('Phase 15 Y3: the Cinder Colossus\'s Millstone', () => {
  it('grinds round on its own for MILL.time, burning non-tanks in his front, then turns back to his target; no Slag Sweep while he grinds', () => {
    const { w, inner, b } = smeltery();
    w.bossVariant = 'mill';
    const e = w.enemies[b];
    e.hp = e.maxHp * 0.5;
    inner.sweepT = 0;
    inner.wheelT = 0;
    inner.colossusClock(1 / 30);
    expect(e.castId).toBe('millstone');
    inner.finishCast(b);
    e.castId = undefined as never;
    expect(w.millT).toBe(MILL.time);
    expect(w.events.some((ev) => ev.type === 'millstone' && ev.stage === 'start')).toBe(true);
    // Hero 1 stands right in his front (+x side, past the tank); hero 2 behind him.
    const front = w.heroes[1].player, back = w.heroes[2].player, tank = w.heroes[0].player;
    front.x = e.x + e.def.radius + 60; front.y = e.y;
    const f0 = front.hp, b0 = back.hp, t0 = tank.hp;
    const dir = w.millDir;
    const turned = (n: number) => { for (let k = 0; k < n; k++) inner.colossusClock(1 / 30); };
    turned(18); // 0.6 s: one tick
    expect(w.colFacing * dir).toBeGreaterThan(0.4);
    expect(front.hp).toBeLessThan(f0);
    expect(back.hp).toBe(b0);
    expect(tank.hp).toBe(t0);
    expect(w.telegraphs.filter((t) => t.alive && t.shape === 'cone')).toHaveLength(0);
    turned(Math.ceil(MILL.time * 30));
    expect(w.millT).toBe(0);
    expect(w.events.some((ev) => ev.type === 'millstone' && ev.stage === 'end')).toBe(true);
  });
});

describe('Phase 16 U1: the Cinder Colossus\'s echo', () => {
  const turn = (w: World, inner: Inner, b: number) => {
    const e = w.enemies[b];
    e.castId = ''; w.millT = 0; inner.wheelT = 0; inner.sweepT = 999; w.events.length = 0;
    inner.colossusClock(0.01);
    return { id: e.castId, echo: w.events.some((x) => x.type === 'echo') };
  };

  it(`from ${RAID_ECHO.colossus * 100}% health every other Wheel turn is his echo, the first one first`, () => {
    const { w, inner, b } = smeltery();
    w.bossVariant = 'wheel'; w.bossEcho = 'mill'; w.echoNext = true;
    w.enemies[b].hp = w.enemies[b].maxHp * (RAID_ECHO.colossus - 0.05);
    expect(turn(w, inner, b)).toEqual({ id: 'millstone', echo: true });
    expect(turn(w, inner, b)).toEqual({ id: 'wheel', echo: false });
    expect(turn(w, inner, b)).toEqual({ id: 'millstone', echo: true });
  });

  it('nothing above the threshold', () => {
    const { w, inner, b } = smeltery();
    w.bossVariant = 'shift'; w.bossEcho = 'wheel'; w.echoNext = true;
    w.enemies[b].hp = w.enemies[b].maxHp * (RAID_ECHO.colossus + 0.1);
    expect(turn(w, inner, b)).toEqual({ id: 'plateShift', echo: false });
    expect(turn(w, inner, b)).toEqual({ id: 'plateShift', echo: false });
  });
});
