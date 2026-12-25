import { describe, expect, it } from 'vitest';
import { KEYS, keyEmbers, keyIlvl, keyOmens, keyPar, keyScale, keyStep, keyTier } from '../sim/content/keys';
import { mastery } from '../sim/mastery';
import { keyForgeLead, maxForgeLevel } from '../sim/forge';
import { OMEN_IDS, omensFor } from '../sim/content/omens';
import { applyRun, keyLevelOf, keysOpen, keyTryKey, newHero } from '../sim/hero';
import { SOLO_DUNGEON_IDS } from '../sim/content/dungeon';
import { World, RunSummary } from '../sim/world';

const run = (over: Partial<RunSummary>): RunSummary => ({
  victory: true, tier: 7, time: 300, kills: 80, level: 9, damageDealt: 9000, talents: {}, dungeon: 'kiln', fightsCleared: 5, ...over,
});

describe("Delver's Keys (P3)", () => {
  it('a key adds the week\'s next Omens on top of the tier\'s, one every two levels, up to all of them', () => {
    const week = 2900;
    expect(keyOmens(7, week, 1)).toEqual(omensFor(7, week));
    expect(keyOmens(7, week, 2).slice(0, 2)).toEqual(omensFor(7, week));
    expect(keyOmens(7, week, 2)).toHaveLength(3);
    expect(keyOmens(7, week, 20)).toHaveLength(OMEN_IDS.length);
    expect(new Set(keyOmens(7, week, 20)).size).toBe(OMEN_IDS.length);
  });

  it('foes get tougher per level, and a key run plays tougher than the same delve without it', () => {
    expect(keyScale(0)).toEqual({ hp: 1, dmg: 1 });
    expect(keyScale(5).hp).toBeCloseTo(1 + 5 * KEYS.hpPerLevel, 9);
    const plain = new World({ seed: 3, tier: 7, omens: [] });
    const keyed = new World({ seed: 3, tier: 7, omens: [], keyLevel: 5 });
    expect(keyed.tierDamage / plain.tierDamage).toBeCloseTo(keyScale(5, 'kiln', 'emberwright').dmg, 9);
    expect(keyed.summary().keyLevel).toBe(5);
    expect(plain.summary().keyLevel).toBeUndefined();
  });

  it("a class's own row in a place grows its Key foes faster there, for that class only", () => {
    const by = KEYS.growBy.emberwright!.coldmarrow!;
    expect(keyScale(10, 'coldmarrow', 'emberwright').hp).toBeCloseTo(1 + 10 * KEYS.hpPerLevel * by.hp, 9);
    expect(keyScale(10, 'coldmarrow', 'emberwright').dmg).toBeCloseTo(1 + 10 * KEYS.dmgPerLevel * by.dmg, 9);
    expect(keyScale(10, 'coldmarrow', 'duskblade')).toEqual(keyScale(10));
    expect(keyScale(10, 'kiln', 'emberwright').dmg).toBeCloseTo(1 + 10 * KEYS.dmgPerLevel * KEYS.growBy.emberwright!.kiln!.dmg, 9);
    expect(keyScale(0, 'coldmarrow', 'emberwright')).toEqual({ hp: 1, dmg: 1 });
    const run = (cls: 'emberwright' | 'duskblade') => {
      const at = (keyLevel?: number) => new World({ seed: 3, tier: 15, dungeon: 'coldmarrow', cls, omens: [], keyLevel }).tierDamage;
      return at(10) / at();
    };
    expect(run('emberwright')).toBeCloseTo(keyScale(10, 'coldmarrow', 'emberwright').dmg, 9);
    expect(run('duskblade')).toBeCloseTo(keyScale(10).dmg, 9);
  });

  it('Key foes are softer and hit harder for a solo Bulwark, in every solo place', () => {
    for (const d of SOLO_DUNGEON_IDS) {
      const own = keyScale(30, d, 'bulwark'), all = keyScale(30);
      expect(own.hp).toBeLessThan(all.hp);
      expect(own.dmg).toBeGreaterThan(all.dmg);
    }
  });

  it('the key moves: +2 fast, +1 inside par, 0 slow, −1 on a loss, never below 1', () => {
    expect(keyStep(true, KEYS.par * KEYS.fast)).toBe(2);
    expect(keyStep(true, KEYS.par)).toBe(1);
    expect(keyStep(true, KEYS.par + 1)).toBe(0);
    expect(keyStep(false, 10)).toBe(-1);
    // Batch 7 fix step 5a: a fast win goes up two only back to ground already won; new ground one level at a time.
    expect(keyStep(true, 1, 5, 9)).toBe(2);
    expect(keyStep(true, 1, 9, 9)).toBe(1);
    expect(keyStep(true, 1, 12, 9)).toBe(1);
    expect(keyStep(true, KEYS.par, 12, 9)).toBe(1);
    expect(keyStep(false, 1, 12, 9)).toBe(-1);
    const h = newHero();
    h.maxTier = 8;
    expect(keysOpen(h)).toBe(false);
    h.level = KEYS.openLevel;
    expect(keysOpen(h)).toBe(true);
    expect(keyTier(h.maxTier)).toBe(7);
    expect(keyLevelOf(h, 'kiln')).toBe(1);
    // New ground: a fast first win goes up one (batch 7 fix step 5a).
    let r = applyRun(h, 1, run({ keyLevel: 1, time: 150 }), false);
    expect(r.keyTo).toBe(2);
    expect(r.keyEmbers).toBe(KEYS.emberPerLevel);
    r = applyRun(h, 2, run({ keyLevel: 2, victory: false }), false);
    expect(keyLevelOf(h, 'kiln')).toBe(1);
    expect(h.keyBest?.kiln).toBe(1);
    // Back below a best won before, a fast win (inside 0.8 x the Kiln's 4:45 par) goes up two.
    h.keyBest = { ...h.keyBest, kiln: 5 };
    r = applyRun(h, 3, run({ keyLevel: 3, time: 150 }), false);
    expect(r.keyTo).toBe(5);
    r = applyRun(h, 4, run({ keyLevel: 5, time: 150 }), false);
    expect(r.keyTo).toBe(6);
    // The Foundry was never played: its Key sits at the floor, floorGap under the best Key won (Kiln +5).
    const floor = Math.max(1, 5 - KEYS.floorGap);
    expect(keyLevelOf(h, 'foundry')).toBe(floor);
    applyRun(h, 3, run({ keyLevel: floor, victory: false, dungeon: 'foundry' }), false);
    expect(keyLevelOf(h, 'foundry')).toBe(floor);
  });

  // Batch 12 fix 9b (17 Dec 2026): par per place, about 1.3 x the average bot's median Key win there.
  it('par is per place, and keyStep uses the par it is given', () => {
    expect(keyPar('kiln')).toBe(285);
    expect(keyPar('wrackline')).toBe(300);
    expect(keyPar('hammerdeep')).toBe(KEYS.par);
    for (const d of ['kiln', 'foundry', 'glarewell', 'coldmarrow', 'wrackline'] as const) expect(keyPar(d)).toBeLessThan(KEYS.par);
    expect(keyStep(true, 260, 5, 9, keyPar('kiln'))).toBe(1);
    expect(keyStep(true, 228, 5, 9, keyPar('kiln'))).toBe(2);
    expect(keyStep(true, 286, 5, 9, keyPar('kiln'))).toBe(0);
    expect(keyStep(true, 226, 5, 9)).toBe(2);
  });

  it('a place\'s Key never sits more than floorGap under the best Key won anywhere (batch 7 fix 5d)', () => {
    const h = newHero();
    h.maxTier = 16;
    h.level = 20;
    h.keys = { glarewell: 30, kiln: 4 };
    h.keyBest = { glarewell: 29, kiln: 3 };
    expect(keyLevelOf(h, 'glarewell')).toBe(30);
    expect(keyLevelOf(h, 'kiln')).toBe(29 - KEYS.floorGap);
    expect(keyLevelOf(h, 'foundry')).toBe(29 - KEYS.floorGap);
    // A loss at the floor moves the Key down, but the floor holds it.
    applyRun(h, 1, run({ keyLevel: keyLevelOf(h, 'kiln'), victory: false, tier: 15 }), false);
    expect(keyLevelOf(h, 'kiln')).toBe(29 - KEYS.floorGap);
    // A win there is new ground in that place: up one, and it becomes that place's best.
    const r = applyRun(h, 2, run({ keyLevel: keyLevelOf(h, 'kiln'), time: 100, tier: 15 }), false);
    expect(r.keyTo).toBe(29 - KEYS.floorGap + 1);
    expect(h.keyBest?.kiln).toBe(29 - KEYS.floorGap);
    const off = KEYS.floorGap;
    KEYS.floorGap = 0;
    expect(keyLevelOf(h, 'foundry')).toBe(1);
    KEYS.floorGap = off;
  });

  it('a key run never moves the tier ladder or Grit', () => {
    const h = newHero();
    h.maxTier = 8;
    applyRun(h, 1, run({ keyLevel: 2, tier: 8 }), false);
    expect(h.maxTier).toBe(8);
    applyRun(h, 2, run({ keyLevel: 2, victory: false }), false);
    expect(h.grit).toBeUndefined();
  });

  it('past the caps (batch 6 fix 6a): key loot rolls higher and a new best Key raises the Forge cap', () => {
    const plain = new World({ seed: 4, dungeon: 'kiln', tier: 15, heroLevel: 20 });
    const keyed = new World({ seed: 4, dungeon: 'kiln', tier: 15, heroLevel: 20, keyLevel: 5 });
    expect(keyed.itemLevel - plain.itemLevel).toBe(keyIlvl(5));
    const h = newHero();
    h.level = 20;
    h.maxTier = 16;
    const cap = maxForgeLevel(h);
    const won = applyRun(h, 1, run({ keyLevel: 3, tier: 15, time: 300 }), false);
    expect(maxForgeLevel(h)).toBe(cap + keyIlvl(3));
    expect(won.keyCapUp).toBe(keyIlvl(3));
    // A lower Key won elsewhere is no new best: the cap stays, the end screen says nothing.
    const low = applyRun(h, 2, run({ keyLevel: 2, tier: 15, dungeon: 'foundry' }), false);
    expect(maxForgeLevel(h)).toBe(cap + keyIlvl(3));
    expect(low.keyCapUp).toBeUndefined();
    // A lost key run never raises it.
    applyRun(h, 3, run({ keyLevel: 9, tier: 15, victory: false }), false);
    expect(maxForgeLevel(h)).toBe(cap + keyIlvl(3));
  });

  it('fix 6e: best Keys won in other places add a Forge level per 10 Key levels together', () => {
    const h = newHero();
    h.level = 20;
    h.maxTier = 16;
    const cap = maxForgeLevel(h);
    h.keyBest = { glarewell: 30 };
    expect(keyForgeLead(h)).toBe(15);
    // One place's player is unchanged from 6a: only the best Key counts.
    expect(maxForgeLevel(h)).toBe(cap + keyIlvl(30));
    h.keyBest = { glarewell: 30, kiln: 13, foundry: 15, coldmarrow: 14, wrackline: 8 };
    expect(keyForgeLead(h)).toBe(15 + 5);
    // A Key win away from the top Key that takes the others past the next 10 raises the cap and says so.
    const won = applyRun(h, 1, run({ keyLevel: 16, tier: 15, dungeon: 'foundry', time: 300 }), false);
    expect(h.keyBest.foundry).toBe(16);
    expect(keyForgeLead(h)).toBe(15 + 5);
    expect(won.keyCapUp).toBeUndefined();
    const won2 = applyRun(h, 2, run({ keyLevel: 17, tier: 15, dungeon: 'wrackline', time: 300 }), false);
    expect(keyForgeLead(h)).toBe(15 + 6);
    expect(won2.keyCapUp).toBe(1);
  });
});

describe('a lost Key keeps its closest try (batch 7 fix 5e)', () => {
  const run = (over: Partial<RunSummary>): RunSummary => ({
    victory: false, tier: 15, time: 120, kills: 40, level: 20, damageDealt: 9000, talents: {}, dungeon: 'coldmarrow', fights: 5, fightsCleared: 1, ...over,
  });

  it('a first loss at a Key level is a new try; only getting further is new again; a win there clears it', () => {
    const h = newHero();
    h.maxTier = 16;
    h.level = 20;
    let r = applyRun(h, 1, run({ keyLevel: 17 }), false);
    expect(r.newTry).toBe(true);
    expect(r.tryNow?.fight).toBe(2);
    expect(h.bestTry?.[keyTryKey('coldmarrow', 17)]).toBeDefined();
    r = applyRun(h, 2, run({ keyLevel: 17, fightsCleared: 0 }), false);
    expect(r.newTry).toBeUndefined();
    expect(r.tryBefore?.fight).toBe(2);
    r = applyRun(h, 3, run({ keyLevel: 17, fightsCleared: 4, bossLeft: 0.3 }), false);
    expect(r.newTry).toBe(true);
    expect(r.tryNow?.boss).toBe(30);
    // A plain tier-15 loss keeps no try (tier 15 is beaten), and the Key mark stays its own.
    h.bestClear = { 'coldmarrow:15': 300 };
    applyRun(h, 4, run({ fightsCleared: 2 }), false);
    expect(Object.keys(h.bestTry ?? {})).toEqual([keyTryKey('coldmarrow', 17)]);
    applyRun(h, 5, run({ keyLevel: 17, victory: true, time: 300, fightsCleared: 5 }), false);
    expect(h.bestTry).toBeUndefined();
  });

  it('the end card names the Key level', () => {
    const base = { victory: false, player: new World({ seed: 1 }).player, kick: false, fName: 'F', soaks: 0, soaksMade: 0, time: 90, place: 'Coldmarrow', tier: 15, timed: false };
    expect(mastery({ ...base, key: 17, tryNow: { p: 0.2, fight: 2, of: 5 }, newTry: true }).best).toBe('First try in Coldmarrow Key +17: fight 2 of 5. Come back closer.');
    expect(mastery({ ...base }).best).toBe('');
  });

  it('a lost Key pays its share of the Key embers', () => {
    expect(keyEmbers(10, false)).toBe(Math.floor(KEYS.emberPerLevel * 10 * KEYS.lossEmberShare));
    expect(keyEmbers(10, true)).toBe(KEYS.emberPerLevel * 10);
  });
});
