import { describe, expect, it } from 'vitest';
import { World, SLAG_KIT, Stance } from '../sim/world';
import { TALENTS } from '../sim/content/emberwright';
import { CLASSES } from '../sim/content/classes';
import { roleOf } from '../sim/content/dungeon';
import { mythicPool, weaponFxFor, WEAPON_NAMES } from '../sim/content/items';
import type { ClassId } from '../sim/content/emberwright';
import { harderOff } from './harderoff';

harderOff();

type Inner = {
  use(i: number): void;
  spawn(kind: string, x: number, y: number): number;
  rebuildHash(): void;
  hurtPlayer(amount: number, src?: number, unblockable?: boolean): void;
  damageEnemy(i: number, amount: number, canCrit: boolean, silent?: boolean, forceCrit?: boolean): void;
  moltenPlating(): void;
  interpose(input: { x: number; y: number }): void;
  coolingShell(): void;
  updatePlates(): void;
  quench(): void;
  bossIndex: number;
  time: number;
};

/** A world for `cls` with no foes alive (a party if `rest` is given). */
function world(cls: ClassId, rest: ClassId[] = [], stance?: Stance): { w: World; inner: Inner } {
  const w = new World({ seed: 5, cls, gunner: false, stance, tier: 4, omens: [], party: rest.length ? rest.map((c) => ({ cls: c })) : undefined });
  for (const e of w.enemies) e.alive = false;
  return { w, inner: w as unknown as Inner };
}

describe('Slagbinder (fifth class)', () => {
  it('has a full class: four abilities, three branches with two capstones, weapon effects, Mythics and weapon names', () => {
    expect(CLASSES.slagbinder.abilities).toHaveLength(4);
    for (const b of ['forge', 'clinker', 'crust']) {
      const defs = Object.values(TALENTS).filter((d) => d.branch === b);
      expect(defs.every((d) => d.cls === 'slagbinder')).toBe(true);
      expect(defs.filter((d) => d.capstone)).toHaveLength(2);
    }
    // An Epic weapon drop rolls a real weapon effect (weaponFxFor would be undefined with none).
    expect(weaponFxFor('slagbinder', 'i7')).toBeDefined();
    expect(mythicPool('slagbinder')).toContain('moltenCore');
    expect(WEAPON_NAMES.slagbinder).toHaveLength(4);
  });

  it('stance sets threat on the old Slagbinder; the gunner is damage whatever its saved stance', () => {
    expect(roleOf('slagbinder', 'anvil')).toBe('damage');
    expect(roleOf('slagbinder', 'bellows')).toBe('damage');
    expect(roleOf('slagbinder')).toBe('damage');
    expect(world('slagbinder').w.player.stance).toBe('bellows');
    expect(world('slagbinder', [], 'anvil').w.threatMult).toBe(4);
    expect(world('slagbinder').w.threatMult).toBe(SLAG_KIT.bellowsThreat);
    // Other classes carry no stance.
    expect(world('bulwark').w.player.stance).toBeUndefined();
  });

  it('Molten Plating wards you, and bursts on nearby foes when it breaks', () => {
    const { w, inner } = world('slagbinder');
    const e = w.enemies[inner.spawn('cinderBrute', w.player.x + 60, w.player.y)];
    e.hp = 1e6;
    inner.rebuildHash();
    inner.moltenPlating();
    const plate = w.player.maxHp * SLAG_KIT.plateShare;
    expect(w.player.plate).toBeCloseTo(plate);
    const hp = w.player.hp;
    inner.hurtPlayer(plate + 10);
    expect(w.player.hp).toBeCloseTo(hp - 10, 0);
    // Plating stops blows, not unblockable ticks.
    expect(w.player.plate).toBe(0);
    const before = e.hp;
    inner.updatePlates();
    expect(e.hp).toBeLessThan(before);
    expect(w.player.plateUntil).toBeUndefined();
  });

  it('your own plating that runs out unspent heals you for what is left', () => {
    const { w, inner } = world('slagbinder');
    inner.rebuildHash();
    inner.moltenPlating();
    const left = w.player.plate ?? 0;
    w.player.hp = w.player.maxHp * 0.5;
    const hp = w.player.hp;
    inner.time = (w.player.plateUntil ?? 0) + 0.01;
    inner.updatePlates();
    expect(w.player.hp - hp).toBeCloseTo(left * SLAG_KIT.plateMend);
  });

  it('Molten Plating never soaks an unblockable tick', () => {
    const { w, inner } = world('slagbinder');
    inner.moltenPlating();
    const plate = w.player.plate ?? 0;
    const hp = w.player.hp;
    inner.hurtPlayer(10, -1, true);
    expect(w.player.plate).toBeCloseTo(plate);
    expect(hp - w.player.hp).toBeCloseTo(10);
  });

  it('Brittle makes a foe take 15% more damage from everyone', () => {
    const { w, inner } = world('emberwright');
    const e = w.enemies[inner.spawn('cinderBrute', w.player.x + 100, w.player.y)];
    e.hp = 1e6;
    inner.damageEnemy(w.enemies.indexOf(e), 100, false);
    const plain = 1e6 - e.hp;
    e.hp = 1e6;
    e.brittleUntil = w.time + 5;
    inner.damageEnemy(w.enemies.indexOf(e), 100, false);
    expect(1e6 - e.hp).toBeCloseTo(plain * SLAG_KIT.brittleMult);
  });

  it('Interpose takes most of a direct hit on the covered ally, but never a percent tick or an unsourced hit', () => {
    const { w, inner } = world('slagbinder', ['lumen']);
    const ally = w.heroes[1].player;
    ally.x = w.player.x + 200;
    ally.y = w.player.y;
    ally.hp = ally.maxHp * 0.4;
    const src = inner.spawn('cinderBrute', ally.x + 50, ally.y);
    inner.rebuildHash();
    inner.interpose({ x: 0, y: 0 });
    expect(ally.interposeBy).toBe(0);
    const me = w.player;
    me.shieldT = 0;
    const myHp = me.hp;
    inner.use(1);
    const hp0 = w.player.hp;
    inner.hurtPlayer(20, src);
    expect(hp0 - w.player.hp).toBeCloseTo(20 * (1 - SLAG_KIT.interposeShare));
    // An unblockable percent tick and an unsourced telegraph hit stay on the ally.
    const hp1 = w.player.hp;
    inner.hurtPlayer(10, src, true);
    inner.hurtPlayer(5);
    expect(hp1 - w.player.hp).toBeCloseTo(15);
    inner.use(0);
    expect(myHp - me.hp).toBeCloseTo(20 * SLAG_KIT.interposeShare * (1 - SLAG_KIT.interposeCut));
  });

  it('Cooling Shell cuts damage and makes the attacker Brittle', () => {
    const { w, inner } = world('slagbinder');
    const src = inner.spawn('cinderBrute', w.player.x + 50, w.player.y);
    inner.coolingShell();
    const hp = w.player.hp;
    inner.hurtPlayer(20, src);
    expect(hp - w.player.hp).toBeCloseTo(20 * (1 - SLAG_KIT.shellCut));
    expect(w.enemies[src].brittleUntil ?? 0).toBeGreaterThan(w.time);
  });

  it('co-op Clinker with nothing to interrupt makes the boss Brittle, and an Anvil takes the boss back', () => {
    const { w, inner } = world('slagbinder', ['duskblade'], 'anvil');
    const b = inner.spawn('ondrel', w.player.x + 200, w.player.y);
    inner.bossIndex = b;
    inner.rebuildHash();
    inner.quench();
    expect(w.enemies[b].brittleUntil ?? 0).toBeGreaterThan(w.time);
    expect(w.bossTarget).toBe(0);
  });
});

describe('Slagbinder gunner (Steve 25 Nov: a slow cannon that hits hard)', () => {
  const gun = (rest: ClassId[] = [], stance?: Stance) => {
    const w = new World({ seed: 5, cls: 'slagbinder', stance, tier: 4, omens: [], party: rest.length ? rest.map((c) => ({ cls: c })) : undefined });
    for (const e of w.enemies) e.alive = false;
    // Build the foe hash once: an unbuilt one loops forever in forEachNear.
    (w as unknown as Inner).rebuildHash();
    return { w, inner: w as unknown as Inner & { updateSlag(dt: number): void } };
  };

  it('is a ranged gunner with no stances: never a tank, normal threat, less health', () => {
    const { w } = gun(['lumen'], 'anvil');
    expect(CLASSES.slagbinder.role).toBe('Ranged gunner');
    expect(w.player.stance).toBe('bellows');
    expect(w.isTank(0)).toBe(false);
    expect(w.threatMult).toBe(1);
    const old = new World({ seed: 5, cls: 'slagbinder', tier: 4, omens: [], gunner: false });
    expect(old.player.maxHp - gun().w.player.maxHp).toBe(SLAG_KIT.gunnerHp);
  });

  it('a Cannon shot hits its target hard and pierces every foe in the line behind it, not ones beside it', () => {
    const { w, inner } = gun();
    w.player.x = 0;
    w.player.y = 0;
    const a = inner.spawn('cinderBrute', 200, 0);
    const b = inner.spawn('cinderBrute', 320, 5);
    const c = inner.spawn('cinderBrute', 200, 160);
    inner.rebuildHash();
    for (const i of [a, b, c]) w.enemies[i].hp = w.enemies[i].maxHp = 10000;
    w.player.volleyT = 0;
    // Planted (PLANT): a full-power shot.
    w.player.standT = 1;
    inner.updateSlag(0.01);
    const lost = (i: number) => 10000 - w.enemies[i].hp;
    expect(lost(a)).toBeGreaterThan(SLAG_KIT.cannonDamage * SLAG_KIT.gunnerSoloDmg * 0.9);
    expect(lost(b)).toBeCloseTo(lost(a) * SLAG_KIT.cannonPierce, 0);
    expect(lost(c)).toBe(0);
    expect(w.events.some((e) => e.type === 'cannon')).toBe(true);
    // Slow: the next shot waits cannonEvery.
    expect(w.player.volleyT).toBeGreaterThan(SLAG_KIT.cannonEvery * 0.8);
  });

  it('Recoil in a party is a self leap, not a cover on an ally', () => {
    const { w, inner } = gun(['emberwright']);
    const ally = w.hero(1).player;
    ally.hp = ally.maxHp * 0.2;
    ally.x = 300;
    w.player.x = 0;
    w.player.y = 0;
    inner.interpose({ x: -1, y: 0 });
    expect(w.player.x).toBeLessThan(-100);
    expect(ally.interposeUntil ?? -1).toBeLessThan(w.time);
  });

  it('Slag Tide breaks where Recoil leaps from, not where it lands, and the card says its numbers', () => {
    const run = (tide: boolean) => {
      const { w, inner } = gun();
      w.player.x = 0;
      w.player.y = 0;
      // One foe beside the gunner, and one waiting where the leap ends.
      const near = inner.spawn('cinderBrute', 60, 0);
      const landing = inner.spawn('cinderBrute', -SLAG_KIT.interposeLeap - 40, 0);
      inner.rebuildHash();
      for (const i of [near, landing]) w.enemies[i].hp = w.enemies[i].maxHp = 10000;
      (w as unknown as { talents: Record<string, number> }).talents = tide ? { slagTide: 1 } : {};
      inner.interpose({ x: -1, y: 0 });
      return { w, near: w.enemies[near], landing: w.enemies[landing] };
    };
    const on = run(true);
    expect(10000 - on.near.hp).toBeCloseTo(SLAG_KIT.tideDamage * on.w.dmgMult, 0);
    expect(on.near.stunT).toBeCloseTo(SLAG_KIT.tideStun);
    expect(on.landing.hp).toBe(10000);
    expect(on.w.events.some((e) => e.type === 'explode' && Math.abs(e.x) < 1 && e.r === SLAG_KIT.tideRadius)).toBe(true);
    const off = run(false);
    expect(off.near.hp).toBe(10000);
    expect(TALENTS.slagTide.tip).toContain(`within ${SLAG_KIT.tideRadius} px for ${SLAG_KIT.tideDamage} damage and stuns it for ${SLAG_KIT.tideStun}s`);
  });
});
