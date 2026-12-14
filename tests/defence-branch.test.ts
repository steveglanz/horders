import { describe, expect, it } from 'vitest';
import { World, DEFENCE_BRANCH, ONE_THING } from '../sim/world';
import { MAXED_SPARK, TALENTS, TalentId } from '../sim/content/emberwright';
import type { ClassId } from '../sim/content/emberwright';

type Inner = { talents: Partial<Record<TalentId, number>> };

function world(cls: ClassId): { w: World; inner: Inner } {
  const w = new World({ seed: 5, cls, tier: 4, omens: [] });
  for (const e of w.enemies) e.alive = false;
  return { w, inner: w as unknown as Inner };
}

describe('defence branches deal damage (Ashguard, Crust)', () => {
  it('Cinder Skin and Mend in Embers do one thing each: no damage rider, and the card says only that', () => {
    const { w, inner } = world('emberwright');
    const base = w.dmgMult;
    const regen = w.regen;
    inner.talents = { cinderSkin: 2, mend: 3 };
    expect(w.dmgMult).toBeCloseTo(base * (1 + MAXED_SPARK.dmg * w.maxedSparks));
    expect(w.regen - regen).toBeCloseTo(3 * ONE_THING.mendRegen);
    expect(TALENTS.cinderSkin.text).toBe(`+${ONE_THING.skinHp} max health.`);
    expect(TALENTS.mend.text).toBe(`Heal ${ONE_THING.mendRegen} health every second.`);
  });

  it('Ring of Ash orbits wide and its tip states the burn', () => {
    const { w, inner } = world('emberwright');
    inner.talents.ringOfAsh = 1;
    for (const o of w.orbiters()) expect(Math.hypot(o.x - w.player.x, o.y - w.player.y)).toBeCloseTo(DEFENCE_BRANCH.ringR);
    expect(TALENTS.ringOfAsh.tip).toContain(`${DEFENCE_BRANCH.ringDamage} damage`);
    expect(TALENTS.ringOfAsh.tip).toContain(`${DEFENCE_BRANCH.ringR} px`);
  });

  it('Clinker Heart hits harder only while plated, and says so', () => {
    const { w, inner } = world('slagbinder');
    const p = w.player;
    const base = w.dmgMult;
    p.plate = 20;
    p.plateUntil = w.time + 5;
    expect(w.dmgMult).toBeCloseTo(base);
    inner.talents = { clinkerHeart: 1 };
    expect(w.dmgMult).toBeCloseTo(base * (1 + DEFENCE_BRANCH.clinkerDmg));
    p.plateUntil = w.time - 1;
    expect(w.dmgMult).toBeCloseTo(base);
    // Clarity pass 7: the card says one thing; the damage while shielded is in the hold tip.
    expect(TALENTS.clinkerHeart.tip).toContain(`${Math.round(DEFENCE_BRANCH.clinkerDmg * 100)}% more damage while shielded`);
  });
});

describe('more branch coverage (Forge, Grace, Wildfire)', () => {
  it('Twin Coat hits harder only while plated, and says so', () => {
    const { w, inner } = world('slagbinder');
    const p = w.player;
    const base = w.dmgMult;
    p.plate = 20;
    p.plateUntil = w.time + 5;
    inner.talents = { twinPour: 1 };
    expect(w.dmgMult).toBeCloseTo(base * (1 + DEFENCE_BRANCH.twinDmg));
    p.plateUntil = w.time - 1;
    expect(w.dmgMult).toBeCloseTo(base);
    // Clarity pass 7: the card says one thing; the damage while shielded is in the hold tip.
    expect(TALENTS.twinPour.tip).toContain(`${Math.round(DEFENCE_BRANCH.twinDmg * 100)}% more damage while shielded`);
  });

  it('Renewal, Gleam Guard and Kindled Ground do one thing each, and say only that', () => {
    const lumen = world('lumen');
    const lb = lumen.w.dmgMult;
    lumen.inner.talents = { renewal: 2, aegisOfLight: 1 };
    expect(lumen.w.dmgMult).toBeCloseTo(lb * (1 + MAXED_SPARK.dmg * lumen.w.maxedSparks));
    const ember = world('emberwright');
    const eb = ember.w.dmgMult;
    ember.inner.talents = { kindledGround: 3 };
    expect(ember.w.dmgMult).toBeCloseTo(eb * (1 + MAXED_SPARK.dmg * ember.w.maxedSparks));
    expect(TALENTS.renewal.text).toBe(`Heal ${ONE_THING.renewalRegen} health every second.`);
    expect(TALENTS.aegisOfLight.text).toBe('Radiant Burst also gives you a shield.');
    expect(TALENTS.aegisOfLight.tip).toContain(`${Math.round(ONE_THING.gleamShield * 100)}%`);
    expect(TALENTS.kindledGround.text).toBe('Your basic attack leaves burning ground.');
    expect(TALENTS.kindledGround.tip).toContain(`${ONE_THING.groundDps} damage per second`);
  });

});

describe('one clear thing per Spark card (clarity pass 5)', () => {
  it('no base Spark card tacks a damage rider or a second clause after a semicolon', async () => {
    const { SPARKS } = await import('../sim/content/emberwright');
    for (const c of Object.keys(SPARKS) as ClassId[]) {
      for (const id of [...SPARKS[c].plain, ...SPARKS[c].change]) {
        const t = TALENTS[id].text;
        expect(t, id).not.toMatch(/, and \+\d+% damage|;/);
      }
    }
  });
});
