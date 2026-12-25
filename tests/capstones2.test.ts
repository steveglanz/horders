import { describe, expect, it } from 'vitest';
import { World, CAPSTONES_2, LONG_POKER, LUMEN_CAPS, DEFENCE_BRANCH } from '../sim/world';
import { TALENTS, TalentId } from '../sim/content/emberwright';
import type { ClassId } from '../sim/content/emberwright';
import { harderOff } from './harderoff';

harderOff();

type Inner = {
  talents: Partial<Record<TalentId, number>>;
  applyTalent(id: TalentId): void;
  spawn(kind: string, x: number, y: number): number;
  rebuildHash(): void;
  flameWave(): void;
  blink(input: { x: number; y: number }): void;
  hurtPlayer(amount: number, src?: number): void;
  damageEnemy(i: number, amount: number, canCrit: boolean, silent?: boolean, forceCrit?: boolean): void;
  swing(t: number): void;
};

/** A tier 4 world for `cls` with no foes alive. */
function world(cls: ClassId): { w: World; inner: Inner } {
  const w = new World({ seed: 5, cls, tier: 4, omens: [] });
  for (const e of w.enemies) e.alive = false;
  return { w, inner: w as unknown as Inner };
}

describe('capstone choices (C5)', () => {
  it('1.0 CP2 Sparks: catching one play-changing Spark closes the other two', () => {
    const { w, inner } = world('duskblade');
    inner.talents = { quickBlades: 1 };
    const ids = w.rollDraft().map((o) => o.id);
    expect(ids).toHaveLength(3);
    expect(ids.filter((id) => TALENTS[id].capstone)).toHaveLength(1);
    inner.talents.killingRhythm = 1;
    for (let k = 0; k < 4; k++) {
      const next = w.rollDraft().map((o) => o.id);
      expect(next.filter((id) => TALENTS[id].capstone)).toHaveLength(0);
      inner.talents.quickBlades = (inner.talents.quickBlades ?? 0) + 1;
    }
  });

  it('every branch of the Emberwright and Duskblade has two capstones', () => {
    for (const b of ['wildfire', 'kindling', 'ashguard', 'bloodletting', 'tempo', 'guard']) {
      expect(Object.values(TALENTS).filter((d) => d.branch === b && d.capstone)).toHaveLength(2);
    }
  });

  it('Cinder Tide: Flame Wave hits a foe behind you and leaves fire at your feet', () => {
    const hitBehind = (tide: boolean) => {
      const { w, inner } = world('emberwright');
      if (tide) inner.talents.cinderTide = 1;
      const p = w.player;
      const front = inner.spawn('cinderBrute', p.x + 120, p.y);
      const back = w.enemies[inner.spawn('cinderBrute', p.x - 120, p.y)];
      void front;
      const before = back.hp;
      inner.rebuildHash();
      inner.flameWave();
      return before - back.hp;
    };
    expect(hitBehind(false)).toBe(0);
    expect(hitBehind(true)).toBeGreaterThan(0);
  });

  it('Searing Bloom: a crit splashes onto foes next to the target and burns it', () => {
    const { w, inner } = world('emberwright');
    inner.talents.searingBloom = 1;
    const p = w.player;
    const t = inner.spawn('cinderBrute', p.x + 200, p.y);
    const n = w.enemies[inner.spawn('cinderBrute', p.x + 240, p.y)];
    const before = n.hp;
    inner.rebuildHash();
    inner.damageEnemy(t, 100, false, false, true);
    expect(before - n.hp).toBeCloseTo(200 * CAPSTONES_2.bloomShare, 0);
  });

  it('Ashen Mantle: 40% less damage for 3 s after Blink', () => {
    const { w, inner } = world('emberwright');
    inner.talents.ashenMantle = 1;
    const p = w.player;
    inner.blink({ x: 1, y: 0 });
    p.shieldT = 0;
    const hp0 = p.hp;
    inner.hurtPlayer(50);
    expect(hp0 - p.hp).toBeCloseTo(50 * (1 - CAPSTONES_2.mantleCut));
  });

  it('Open Veins: Duskblade bleeds deal 60% more', () => {
    const bleed = (veins: boolean) => {
      const { w, inner } = world('duskblade');
      inner.talents.serratedEdge = 1;
      if (veins) inner.talents.openVeins = 1;
      const p = w.player;
      const e = inner.spawn('cinderBrute', p.x + 50, p.y);
      inner.rebuildHash();
      inner.swing(e);
      return w.enemies[e].burnDps;
    };
    expect(bleed(true)).toBeCloseTo(bleed(false) * CAPSTONES_2.veinsMult);
  });

  it('Killing Rhythm: swings in quick succession speed up, a pause resets them', () => {
    const { w, inner } = world('duskblade');
    inner.talents.killingRhythm = 1;
    const p = w.player;
    const e = inner.spawn('cinderBrute', p.x + 50, p.y);
    w.enemies[e].hp = 1e9;
    inner.rebuildHash();
    const base = w.swingCooldown;
    inner.swing(e);
    inner.swing(e);
    inner.swing(e);
    expect(p.rhythmN).toBe(2);
    expect(w.swingCooldown).toBeCloseTo(base / (1 + 2 * CAPSTONES_2.rhythmStep));
    (w as unknown as { time: number }).time += 5;
    inner.swing(e);
    expect(p.rhythmN).toBe(0);
  });

  it('Shadow Slip: Sidestep holds a second charge', () => {
    const { w, inner } = world('duskblade');
    inner.applyTalent('shadowSlip');
    w.player.cds[1] = 5;
    expect(w.canCast(1)).toBe(true);
  });
});

type Inner2 = Inner & {
  shieldSlam(): void;
  charge(): void;
  shieldSweep(t: number): void;
  bastion(): void;
  sanctuary(): void;
  sunmote(t: number): void;
  shieldParry(from: number): void;
  hurtPlayer(amount: number, src?: number, unblockable?: boolean, cause?: string): void;
  rng: { chance(p: number): boolean };
};

describe('capstone choices (C5, part 2: Bulwark and Lumen)', () => {
  const w2 = (cls: ClassId) => {
    const { w, inner } = world(cls);
    return { w, inner: inner as Inner2 };
  };

  it('every branch of the Bulwark and Lumen has two capstones', () => {
    for (const b of ['bastion', 'retribution', 'vanguard', 'dawn', 'grace', 'choir']) {
      expect(Object.values(TALENTS).filter((d) => d.branch === b && d.capstone)).toHaveLength(2);
    }
  });

  it('Iron Vigil: Anvil Skin lasts 10 s', () => {
    const { w, inner } = w2('bulwark');
    inner.talents.ironVigil = 1;
    inner.bastion();
    expect(w.player.bastionT).toBe(CAPSTONES_2.vigilTime);
  });

  it('Grudge: every 4th hit taken lashes out at foes around the Bulwark with that damage', () => {
    const { w, inner } = w2('bulwark');
    inner.talents.grudge = 1;
    w.player.ward = 0;
    const e = w.enemies[inner.spawn('cinderBrute', w.player.x + 100, w.player.y)];
    e.hp = 1e6;
    inner.rebuildHash();
    const before = e.hp;
    for (let k = 0; k < CAPSTONES_2.grudgeEvery - 1; k++) inner.hurtPlayer(10);
    expect(e.hp).toBe(before);
    inner.hurtPlayer(10);
    expect(e.hp).toBeLessThan(before);
    expect(e.stunT).toBeGreaterThanOrEqual(CAPSTONES_2.grudgeStun);
    expect(w.player.grudge).toBe(0);
  });

  it('Shield Wake: Charge lands with a shockwave that stuns foes near the landing', () => {
    const { w, inner } = w2('bulwark');
    inner.talents.shieldWake = 1;
    const p = w.player;
    inner.spawn('cinderBrute', p.x + 300, p.y);
    const near = w.enemies[inner.spawn('ashling', p.x + 260, p.y + 60)];
    near.hp = 1e6;
    inner.rebuildHash();
    inner.charge();
    expect(near.stunT).toBeGreaterThanOrEqual(CAPSTONES_2.wakeStun);
  });

  it('Thornwall: Shield Sweep hits the same with or without Anvil Skin (one thing per card)', () => {
    const sweep = (skin: boolean) => {
      const { w, inner } = w2('bulwark');
      inner.talents.thornwall = 1;
      const e = w.enemies[inner.spawn('cinderBrute', w.player.x + 40, w.player.y)];
      e.hp = 1e6;
      inner.rebuildHash();
      w.player.bastionT = skin ? 5 : 0;
      const before = e.hp;
      inner.shieldSweep(w.enemies.indexOf(e));
      return before - e.hp;
    };
    const off = sweep(false);
    expect(off).toBeGreaterThan(0);
    expect(sweep(true)).toBeCloseTo(off);
    expect(TALENTS.thornwall.tip).toContain('Three quarters');
    expect(TALENTS.thornwall.tip).toContain(`${CAPSTONES_2.thornBlow} damage`);
    expect(CAPSTONES_2.thornReflect).toBe(0.75);
  });

  it('Shield Wake: the shockwave hits a big foe too, no harder than any other, even when Charge starts up close', () => {
    const hit = (wake: boolean) => {
      const { w, inner } = w2('bulwark');
      if (wake) inner.talents.shieldWake = 1;
      const p = w.player;
      const big = w.enemies[inner.spawn('cinderBrute', p.x + 60, p.y)];
      big.hp = 1e6;
      inner.rebuildHash();
      inner.rng.chance = () => false;
      inner.charge();
      return 1e6 - big.hp;
    };
    // Charge's own hit on its target (35), then the shockwave's 80 on top.
    expect(hit(true) / hit(false)).toBeCloseTo((35 + CAPSTONES_2.wakeDamage) / 35);
  });

  it('Thornwall: a blow taken or parried hits a big foe back, at most once per thornRest', () => {
    const { w, inner } = w2('bulwark');
    inner.talents.thornwall = 1;
    const p = w.player;
    p.shieldT = 0; p.ward = 0;
    const i = inner.spawn('cinderBrute', p.x + 60, p.y);
    const j = inner.spawn('ashling', p.x - 60, p.y);
    for (const k of [i, j]) w.enemies[k].hp = 1e6;
    inner.rebuildHash();
    const lost = (k: number, f: () => void) => { const h = w.enemies[k].hp; f(); return h - w.enemies[k].hp; };
    const first = lost(i, () => inner.hurtPlayer(10, i));
    const soon = lost(i, () => inner.hurtPlayer(10, i));
    expect(first).toBeGreaterThan(CAPSTONES_2.thornBlow);
    expect(soon).toBeLessThan(CAPSTONES_2.thornBlow / 5);
    p.thornAt = -99;
    // A parry strikes back too, at big foes only.
    expect(lost(i, () => inner.shieldParry(i))).toBeGreaterThanOrEqual(CAPSTONES_2.thornBlow);
    p.thornAt = -99;
    expect(lost(j, () => inner.shieldParry(i))).toBe(0);
    // An unblockable tick (heat, lava) does not.
    p.thornAt = -99;
    expect(lost(i, () => inner.hurtPlayer(1, -1, true, 'lava'))).toBeLessThan(CAPSTONES_2.thornBlow / 5);
    // Nor does any of it without the card.
    inner.talents.thornwall = 0;
    expect(lost(i, () => inner.shieldParry(i))).toBe(0);
  });

  it('Warpath: the fourth sweep blasts big foes harder', () => {
    const blast = (kind: string) => {
      const { w, inner } = w2('bulwark');
      const e = w.enemies[inner.spawn(kind, w.player.x + 40, w.player.y)];
      e.hp = 1e6;
      inner.rebuildHash();
      inner.rng.chance = () => false;
      const at = (path: number) => { inner.talents.warpath = path; w.player.swings = 3; const h = e.hp; inner.shieldSweep(w.enemies.indexOf(e)); inner.rebuildHash(); return h - e.hp; };
      const plain = at(0);
      return at(1) - plain;
    };
    expect(blast('cinderBrute') / blast('ashling')).toBeCloseTo(CAPSTONES_2.warpathBig);
  });

  it('Long Poker: a stab hits elites and bosses five times as hard as a normal foe', () => {
    const { w, inner } = w2('emberwright');
    inner.talents.phoenixLance = 1;
    const p = w.player;
    const lost = (rank: 'normal' | 'boss') => {
      const e = w.enemies[inner.spawn('cinderBrute', p.x + 100, p.y)];
      e.def = { ...e.def, rank };
      e.hp = e.maxHp = 1e6;
      inner.rebuildHash();
      // The mean of many stabs, so a crit here and there does not decide it.
      for (let k = 0; k < 400; k++) (w as unknown as { fireLance(): boolean }).fireLance();
      e.alive = false;
      return 1e6 - e.hp;
    };
    expect(lost('boss') / lost('normal')).toBeCloseTo(LONG_POKER.big, 0);
    expect(TALENTS.phoenixLance.tip).toContain('five times that on elites and bosses');
  });

  it('Noonfire: Sunmotes hit big foes 15% harder', () => {
    const mote = (on: boolean) => {
      const { w, inner } = w2('lumen');
      if (on) inner.talents.noonfire = 1;
      w.player.brilliance = 0;
      const e = w.enemies[inner.spawn('cinderBrute', w.player.x + 100, w.player.y)];
      e.hp = 1e6;
      const before = e.hp;
      inner.sunmote(w.enemies.indexOf(e));
      return before - e.hp;
    };
    const a = mote(false);
    const b = mote(true);
    // Same seed, same crit roll: exactly noonfireMult more.
    expect(b).toBeCloseTo(a * CAPSTONES_2.noonfireMult);
  });

  it('Haven: 30% less damage inside your own Sanctuary', () => {
    const { w, inner } = w2('lumen');
    inner.talents.haven = 1;
    inner.sanctuary();
    const hp0 = w.player.hp;
    inner.hurtPlayer(50);
    expect(hp0 - w.player.hp).toBeCloseTo(50 * (1 - CAPSTONES_2.havenCut));
  });

  it('Haven: Sanctuary lasts twice as long and costs less light than Radiant Burst, so it can always be raised', () => {
    const { w, inner } = w2('lumen');
    const cost0 = w.abilityCost(2);
    inner.sanctuary();
    const plain = w.player.sanctT;
    inner.talents.haven = 1;
    inner.sanctuary();
    expect(w.player.sanctT).toBeCloseTo(plain * 2);
    // The skill's own words follow (pause menu, HUD chip): they said 6s and 60 light with Haven held.
    expect(w.abilityText(2)).toContain('for 12s');
    inner.talents.haven = 0;
    expect(w.abilityText(2)).toBe(w.abilities[2].text);
    expect(w.abilityText(2)).toContain('for 6s');
    inner.talents.haven = 1;
    expect(w.abilityCost(2)).toBeCloseTo(cost0 / 3);
    expect(w.abilityCost(2)).toBeLessThan(w.abilityCost(0));
    expect(TALENTS.haven.tip).toContain(`${CAPSTONES_2.havenLast}s longer`);
    expect(TALENTS.haven.tip).toContain(`${Math.round(CAPSTONES_2.havenDmg * 100)}% more damage`);
    expect(TALENTS.noon.tip).toContain(`${LUMEN_CAPS.noonPer} per point`);
  });

  it('Haven: harder hits while standing in your own Sanctuary', () => {
    const mote = (inside: boolean) => {
      const { w, inner } = w2('lumen');
      inner.talents.haven = 1;
      inner.sanctuary();
      if (!inside) w.player.sanctX += 10000;
      w.player.brilliance = 0;
      const e = w.enemies[inner.spawn('cinderBrute', w.player.x + 100, w.player.y)];
      e.hp = 1e6;
      const before = e.hp;
      inner.sunmote(w.enemies.indexOf(e));
      return before - e.hp;
    };
    // Same seed, same crit roll: exactly havenDmg more inside.
    expect(mote(true)).toBeCloseTo(mote(false) * (1 + CAPSTONES_2.havenDmg));
  });

  it('Chorus: every 8th Sunmote strikes its target twice', () => {
    const { w, inner } = w2('lumen');
    inner.talents.chorus = 1;
    const t = inner.spawn('cinderBrute', w.player.x + 100, w.player.y);
    w.enemies[t].hp = 1e6;
    let motes = 0;
    const n = () => w.events.filter((e) => e.type === 'mote').length;
    for (let k = 0; k < CAPSTONES_2.chorusEvery; k++) {
      w.events.length = 0;
      inner.sunmote(t);
      motes += n();
    }
    expect(motes).toBe(CAPSTONES_2.chorusEvery + 1);
  });

  it('High Noon fires every few seconds even with no Brilliance stored', () => {
    const { w, inner } = w2('lumen');
    inner.talents.noon = 1;
    w.player.brilliance = 0;
    const e = w.enemies[inner.spawn('cinderBrute', w.player.x + 200, w.player.y)];
    e.hp = 1e6;
    inner.rebuildHash();
    const any = inner as unknown as { sunbeam(): void; updateLight(dt: number): void };
    let beams = 0;
    const orig = any.sunbeam.bind(inner);
    any.sunbeam = () => { beams++; orig(); };
    for (let t = 0; t < LUMEN_CAPS.noonEvery * 2 + 0.1; t += 1 / 30) any.updateLight(1 / 30);
    expect(beams).toBe(2);
  });

  it('Choir of Dawn and Ring of Ash each circle at their own radius', () => {
    const { w, inner } = w2('lumen');
    inner.talents.choirOfDawn = 1;
    for (const o of w.orbiters()) expect(Math.hypot(o.x - w.player.x, o.y - w.player.y)).toBeCloseTo(LUMEN_CAPS.choirR);
    const ash = world('emberwright');
    ash.inner.talents.ringOfAsh = 1;
    for (const o of ash.w.orbiters()) expect(Math.hypot(o.x - ash.w.player.x, o.y - ash.w.player.y)).toBeCloseTo(DEFENCE_BRANCH.ringR);
  });
});
