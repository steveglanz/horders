import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { RELICS, RELIC, RELIC_IDS, RelicId } from '../sim/content/relics';
import { runEmbers } from '../sim/hero';
import { botInput } from '../sim/bot';

// CP4 (vision.md section 9): Relics grow from 4 to 12. One test per new rule, each against the same hero without it.
type Inner = {
  takePick(o: unknown): void;
  hurtPlayer(a: number, s?: number, u?: boolean): void;
  damageEnemy(i: number, a: number, c: boolean): void;
  healPlayer(a: number): number;
};
const kiln = (seed = 6) => new World({ seed, tier: 2, halls: true });
const carry = (w: World, relic: RelicId) => (w as unknown as Inner).takePick({ id: 'relic', nextRank: 1, relic });
const inner = (w: World) => w as unknown as Inner;
/** A living foe to hit, put at full health with no ward. */
const foe = (w: World) => {
  // (The Kiln run opens on a Spark pick, KILN_RUN.startSparks: take it.)
  for (let k = 0; k < 600 && !w.enemies.some((e) => e.alive); k++) { if (w.state === 'draft') w.choose(0); else w.step(botInput(w)); }
  // (Not one that stands still, as a Wall Crack or a Court Seal: those can't be slowed.)
  return w.enemies.findIndex((e) => e.alive && !e.def.stationary && e.kind !== 'courtSeal');
};

describe('CP4: twelve Relics', () => {
  it('every Relic has a unique plain name and a short line with no "!"', () => {
    const names = RELIC_IDS.map((id) => RELICS[id].name);
    expect(new Set(names).size).toBe(12);
    for (const id of RELIC_IDS) {
      const { name, text } = RELICS[id];
      expect(name).not.toMatch(/^(Ember|Cinder|Ash|Smolder)/);
      expect(text).not.toContain('!');
      expect(text.split(/\s+/).length).toBeLessThanOrEqual(20);
    }
  });

  it('Kiln Wash: lower health, one blow turned aside every 8 s', () => {
    const w = kiln();
    const max = w.player.maxHp;
    carry(w, 'kilnWash');
    expect(w.player.maxHp).toBeCloseTo(max * RELIC.washMaxHp, 6);
    const hp = w.player.hp;
    inner(w).hurtPlayer(30);
    expect(w.player.hp).toBe(hp);
    inner(w).hurtPlayer(30);
    expect(w.player.hp).toBeLessThan(hp);
    // An unblockable tick never spends it.
    w.time += RELIC.washEvery;
    const hp2 = w.player.hp;
    inner(w).hurtPlayer(10, -1, true);
    expect(w.player.hp).toBeLessThan(hp2);
    inner(w).hurtPlayer(10);
    expect(w.player.hp).toBeCloseTo(hp2 - 10, 4);
  });

  it('Sand Glass: the boss boils over 30 s later', () => {
    const w = kiln();
    const before = w.boilAfter('kilnMother')!;
    carry(w, 'sandGlass');
    expect(w.boilAfter('kilnMother')).toBe(before + RELIC.sandLater);
    expect(RELICS.sandGlass.needsBoil).toBe(true);
  });

  it('Wet Rag: F comes back twice as fast, the rest 15% slower', () => {
    const a = kiln();
    const b = kiln();
    carry(b, 'wetRag');
    for (const slot of [0, 1, 2]) expect(b.abilityCooldown(slot)).toBeCloseTo(a.abilityCooldown(slot) * RELIC.ragOther, 6);
    expect(b.abilityCooldown(3)).toBeCloseTo(a.abilityCooldown(3) * RELIC.ragF, 6);
  });

  it('Wet Clay: slower hero; a hit slows the foe', () => {
    const a = kiln();
    const b = kiln();
    carry(b, 'wetClay');
    expect(b.moveSpeed).toBeCloseTo(a.moveSpeed * RELIC.claySpeed, 6);
    const i = foe(b);
    b.enemies[i].hp = b.enemies[i].maxHp = 1e6;
    inner(b).damageEnemy(i, 1, false);
    expect(b.enemies[i].slowUntil ?? 0).toBeGreaterThan(b.time);
  });

  it('Crackle Jar: half the crit chance', () => {
    const a = kiln();
    const b = kiln();
    carry(b, 'crackleJar');
    expect(b.critChance).toBeCloseTo(a.critChance * RELIC.jarChance, 6);
  });

  it('Thin Wall: softer above half health, harder below', () => {
    const dealt = (relic: boolean, low: boolean) => {
      const w = kiln();
      if (relic) carry(w, 'thinWall');
      if (low) w.player.hp = w.player.maxHp * 0.3;
      const i = foe(w);
      const e = w.enemies[i];
      e.hp = e.maxHp = 1e6;
      e.ward = 0;
      inner(w).damageEnemy(i, 100, false);
      return 1e6 - e.hp;
    };
    expect(dealt(true, false)).toBeCloseTo(dealt(false, false) * RELIC.wallHigh, 4);
    expect(dealt(true, true)).toBeCloseTo(dealt(false, true) * RELIC.wallLow, 4);
  });

  it('Warming Pan: hits mend, other heals are halved', () => {
    const w = kiln();
    carry(w, 'warmingPan');
    w.player.hp = w.player.maxHp / 2;
    const hp = w.player.hp;
    expect(inner(w).healPlayer(20)).toBeCloseTo(20 * RELIC.panHeal, 6);
    const i = foe(w);
    w.enemies[i].hp = w.enemies[i].maxHp = 1e6;
    w.enemies[i].ward = 0;
    const before = w.player.hp;
    inner(w).damageEnemy(i, 100, false);
    expect(w.player.hp).toBeGreaterThan(before);
    expect(w.player.hp).toBeGreaterThan(hp);
  });

  it('Deep Pocket: a win carries 50% more embers home, a loss none', () => {
    const base = { fightsCleared: 4, tier: 3 };
    expect(runEmbers({ ...base, victory: true, relic: 'deepPocket' })).toBe(Math.round(runEmbers({ ...base, victory: true }) * RELIC.pocketWin));
    expect(runEmbers({ ...base, victory: false })).toBeGreaterThan(0);
    expect(runEmbers({ ...base, victory: false, relic: 'deepPocket' })).toBe(0);
  });
});
