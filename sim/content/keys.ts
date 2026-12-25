/**
 * P3 Delver's Keys (Mythic+ style). Each solo dungeon has a key level per hero.
 * A key run is played at the hero's best beaten tier, with tougher foes per key
 * level and one more Omen every two levels (up to all five). Win inside the par time and
 * the key goes up; lose and it goes down. Pure data and functions; spec:
 * docs/design/keys.md.
 */
import { OMEN_IDS, OmenId, omenCount, omenOrder } from './omens';
import { MAX_TIER } from './scaling';
import type { DungeonId } from './dungeon';
import type { ClassId } from './emberwright';

/** The Bulwark's share of Key foes' growth, the same in every place (KEYS.growBy). Hits 1.8 since batch 20 step 2 (was 1.5): with every trade taken it won 81% of late Keys. */
const BULWARK_KEYS = { hp: 0.6, dmg: 1.8 };
/** The Slagbinder's, since chests past the caps offer trades (batch 19 step 6). */
const SLAG_KEYS = { hp: 1, dmg: 1.3 };
/** The Lumen's: hits 1.3 in batch 19 step 2d, 1.1 since its Key bosses hit harder (batch 20 step 1, `bossHitBy`). */
const LUMEN_KEYS = { hp: 1, dmg: 1.1 };
/** The Emberwright's: hits 1.2 since chests teach skill tricks (batch 20 step 2: she won 83% of late Keys with them, 80% without). Coldmarrow has its own row, and so has the Lumen's (loot-chase.md section 54). */
const EMBER_KEYS = { hp: 1, dmg: 1.2 };

export const KEYS = {
  /** Keys open once the hero has unlocked this tier (two Omens by then). */
  unlockTier: 6,
  /** Batch 4 fix step 6c (15 Dec 2026): and this hero level (about 100 minutes in), so Keys are a first of hour 2. */
  openLevel: 10,
  /**
   * Each key level: enemy health and damage up this much (on top of the tier). Batch 7 fix step 5a (16 Dec 2026): 0.08
   * and 0.04 (were 0.06 and 0.03), with `newGroundStep`. At 0.06/0.03 the 20-hour run's average bot won 85 of 87 Keys
   * and reached +99 at about hour 13: gear power multiplies (Power x Haste x Precision) and outgrew straight-line foe
   * growth. tools/pastcaps.ts AVG=1 MIX=1 from +10, 340 runs (about hours 6-20), with 5b's Refire: average bot +82/+72
   * at about hour 19 and still climbing, Key wins in hours 14-19 about 55%; perfect bot +99/+95. 0.07 (tuned before
   * Refire landed) went back to +99 by hour 18-19 once Refire's extra item levels were in; 0.09 stalls near +56-67.
   * Batch 7 fix step 5d (16 Dec 2026): 0.12 and 0.06, with `floorGap`. The 20-hour re-run's average bot still won 92%
   * of Keys in hours 14-20 (target 50-85%): +1 a win on new ground could not keep up with gear, and the Keys in places
   * away from the top Key sat 20-40 levels lower and never lost. tools/pastcaps.ts AVG=1 MIX=1 FIRE=1 from the run's
   * hour-13 Keys, 160 runs (about hours 13-20), 4 seeds: 0.08 + no floor 98%; 0.08 + floor 3-10 91-100%; 0.10 + floor 5
   * 85-96%; 0.12 + floor 5 67-86% (mean 78%), best Key +34 to +45 at the end and still climbing 1-4 levels every 20 runs.
   * Batch 7 fix step 5e (16 Dec 2026): kept at 0.12/0.06 once a lost Key pays and shows something (`lossEmberShare`,
   * keyTry in sim/hero.ts). Full 20-hour runs, seed 7, Key wins hours 14-20: 0.10/0.05 87-92%, 0.11/0.055 74%,
   * 0.12/0.06 70%, none with a 3-delve dry stretch (pastcaps reads 20-30 points easier than the 20-hour run here).
   * 18 Dec 2026 (after #1374 took Keys off the TIER_BOSS curve): 0.13/0.065 with `floorGap` 3. Main read 84% (seed 7)
   * and 88% (seed 8); floorGap 3 alone 70%/75%; 0.13/0.065 + floorGap 3 72%/62%, top Key +41/+31 at hour 20.
   * Batch L step L7f (21 Dec 2026): 0.185/0.0925. Batch F's shorter runs (24-35% more delves an hour), L7b and L7e (every
   * past-cap Key win lifts a worn piece) grew gear past 0.13: L7d read 82%/86% Key wins in hours 14-20, top Key +99.
   * Full 20-hour runs (tools/firsthour.cjs, seeds 7 / 8), Key wins hours 14-20: 0.17 85% (+99, then 5 dry stretches) /
   * 66%; 0.185 74% / 70%, top Key +89 / +50, 0 fails; 0.20 63% / 48% (12 / 3 dry stretches: lower Keys pay fewer embers
   * for the Forge); 0.26 about 40% by hour 16. One seed swings ~10 points: judge on both. docs/design/loot-chase.md
   * section 20.
   * Batch 16 step 5zzp (23 Dec 2026): 0.215/0.1075, for the effects won Keys add (now fxWins below) and move speed's item
   * score (#1558). Same runs, Key wins hours 14-20: 0.185 78% / 78%; 0.205 76% (one seed); 0.215 73% / 71% / 74% (seeds
   * 7, 8, 10), top Key +76 / +88 / +99, 5 / 1 / 0 dry stretches; 0.23 58% / 71% (7 / 2 dry); 0.255 67% / 61% (3 / 18 dry).
   * docs/design/loot-chase.md section 29.
   * Batch 16 step 5zzzz (23 Dec 2026): 0.22/0.11, set together with longer Key bosses (bossFull below), par +60 s and the
   * Mirror Ward cap (#1633), which made Keys easier. 20-hour runs, Key wins hours 14-20: 69% / 77% / 64% (seeds 7, 8, 1007). Runs: docs/design/loot-chase.md section 40.
   */
  hpPerLevel: 0.22,
  dmgPerLevel: 0.11,
  /**
   * 24 Dec 2026 (the 20-hour check after the skill tricks): one class's share of that growth in one place (1 with no row).
   * The Emberwright won 129 of 129 late Coldmarrow Keys (83 of 103 elsewhere): HARDER.byClass still gives it 0.6 of the
   * hits there, made for tiers 4-6 in light gear, and the ladder settles wherever Keys are won. In Keys only, so the climb
   * to tier 15 is as it was. Fitted on nine saved heroes (tools/keyfights.ts GROW=). docs/design/loot-chase.md section 46.
   * 25 Dec 2026: the Bulwark in every place (BULWARK_KEYS). It won 91% of its Keys in hours 14-20 (the other four classes
   * 66-77%) and lost almost no health to a boss, but the fights ran 4-7 minutes, so par held its Keys back instead of
   * danger. Softer foes that hit harder: 68%, over par 3 wins of 165 (was 50 of 144). tools/keycareer.ts, section 48.
   * 25 Dec 2026, batch 19 step 6: the Slagbinder in every place (SLAG_KEYS). The chest's trades suit it most: taking every
   * one it won 82% of its late Keys. Hits x1.15 79%, x1.3 63% (61% taking none). Section 51.
   * 25 Dec 2026, batch 19 step 2d: the Lumen in every place (LUMEN_KEYS): 79% of its late Keys won, 69% at hits x1.3. balance.md "The Lumen's play-changers".
   * x1.1 since batch 20 step 1 (section 53).
   */
  growBy: {
    emberwright: { kiln: EMBER_KEYS, foundry: EMBER_KEYS, glarewell: EMBER_KEYS, coldmarrow: { hp: 1.3, dmg: 2.8 }, wrackline: EMBER_KEYS },
    bulwark: { kiln: BULWARK_KEYS, foundry: BULWARK_KEYS, glarewell: BULWARK_KEYS, coldmarrow: BULWARK_KEYS, wrackline: BULWARK_KEYS },
    slagbinder: { kiln: SLAG_KEYS, foundry: SLAG_KEYS, glarewell: SLAG_KEYS, coldmarrow: SLAG_KEYS, wrackline: SLAG_KEYS },
    lumen: { kiln: LUMEN_KEYS, foundry: LUMEN_KEYS, glarewell: LUMEN_KEYS, coldmarrow: { hp: 1, dmg: 1.6 }, wrackline: LUMEN_KEYS },
  } as Partial<Record<ClassId, Partial<Record<DungeonId, { hp: number; dmg: number }>>>>,
  /**
   * Par time for the whole delve, in seconds, for a place with no row in `parBy`. Inside `fast` × par the key goes up
   * two (climbing back), inside par one, slower holds.
   */
  par: 480,
  /**
   * Batch 12 fix 9b (17 Dec 2026, design call): par per place, about 1.3 x the average bot's median Key win there,
   * rounded to 15 s. At one 8:00 par every Key win in the 20-hour runs took 1:15-4:00 (the panel's veteran 2:24-3:18),
   * so par never decided a step and a slow win was never seen. Medians of Key wins in the three seed-7 20-hour runs on
   * the shipped Key numbers (key-ladder-5e runD, batch8-fix9b run1 and run3): Kiln 159-182 s, Foundry 124-165,
   * Glarewell 133-140, Coldmarrow 139-164, Wrackline 171-198. So about one win in eight is over par (Key stays) and
   * about half of the climb-back wins are fast (+2).
   * Batch 16 step 5zzzz (23 Dec 2026): 60 s more in every place (was 225/180/180/195/240), the time the longer boss fight
   * takes. At the old par 13% of Wrackline wins ran over (0-4% anywhere before) and the Keys climbed too slowly.
   */
  parBy: { kiln: 285, foundry: 240, glarewell: 240, coldmarrow: 255, wrackline: 300 } as Partial<Record<DungeonId, number>>,
  fast: 0.8,
  /** One more Omen every this many key levels, up to all five. */
  levelsPerOmen: 2,
  /** Embers for a key win: per key level. */
  emberPerLevel: 8,
  /**
   * Batch 7 fix step 5e (16 Dec 2026): a lost Key pays this share of a win's Key embers. At 0 a Key loss past the caps
   * paid only the few embers of the fights it cleared, so it fed no Refire and showed nothing.
   */
  lossEmberShare: 0.5,
  /**
   * Batch 9 fix 2b (17 Dec 2026): past the caps (pastCaps) a plain win at the best beaten tier in a solo place pays
   * this share of a Key win at that place's Key level (keyLevelOf, with its floor), toward the Forge. The seed 8 20-hour
   * run went dry three times in hour 17 on the same loop: a plain Wrackline t15 win paid 30-60 embers against a Refire of
   * ~600-670. At 0.5 a plain win pays what a lost Key pays, so two plain wins and a lost Key fund a Refire, and a Key is
   * still worth more on average (a win pays all of it, raises the Key and its loot). 0 = off (main before 2b).
   */
  plainShare: 0.5,
  /**
   * Batch 6 fix step 6a: 99 (was 30), the leaderboard's own check (migration 0004). At 30 a capped hero topped the
   * ladder in about 20 key runs and was dry again; keys.md says the ladder never ends, and with Key loot at half an
   * item level a level the climb slows by itself (see ilvlPerLevel).
   */
  maxLevel: 99,
  /**
   * Batch 6 fix step 6a (15 Dec 2026): something to earn past the level and Forge caps. A key run's loot rolls this
   * many item levels higher per key level (rounded down), and a new best Key win raises the Forge cap the same way
   * (`keyForgeLead` in sim/forge.ts). So past level 20 and tier 15 the Key ladder is the one way up, paid in play
   * (no-chores rule). 0.5, not 1: at 1 the climb fed itself (tools/pastcaps.ts: a perfect bot +70 and gear 36 -> 100 in
   * 45 runs); at 0.5 it reaches about +40-50 and gear about 54, and slows there with 2 runs at most between upgrades.
   */
  ilvlPerLevel: 0.5,
  /**
   * Batch 6 fix step 6e (16 Dec 2026): Forge cap levels per Key level of the best Keys won in the OTHER places, added
   * together (`keyForgeLead`). With only the single best Key lifting the cap, the 10-hour re-run went 3 delves in a row
   * with no visible upgrade twice and held 1,130 embers in hour 10: Key and built-up-fire wins away from the top Key
   * paid 300-450 embers the capped Forge could not take. At 0.1 every 10 Key levels held elsewhere add a Forge level;
   * one place's player is unchanged. 0.25 put the cap 15 item levels over the best Key's drops (runs away from loot).
   */
  otherForgePerLevel: 0.1,
  /**
   * Batch 7 fix step 5a: a fast win only goes up two while climbing back to a Key already won in that place; at or past
   * the best Key it goes up one. Without it a fast bot took new ground two levels a win and topped the ladder in a few
   * hours (every Key run was inside 0.8 x par).
   */
  newGroundStep: true,
  /**
   * Batch 7 fix step 5d (16 Dec 2026): a place's Key never sits more than this many levels under the best Key won in
   * any place (`keyLevelOf` in sim/hero.ts). 0 = off. The 20-hour re-run climbed Keys in the Glarewell (+59 at hour 20)
   * while the Kiln, Foundry and Coldmarrow Keys built up fire at +10 to +26 and were won every time, so Keys there were
   * no test and paid little. 5 keeps every place's Key a real fight without making a new place start at the top.
   * 18 Dec 2026: 3. On main the floored places won ~95% of their Keys in hours 13-20 on seeds 7 and 8 (top place ~80%).
   */
  floorGap: 3,
  /**
   * Batch L step L7b (21 Dec 2026): past the caps (pastCaps) a Refire lifts worn pieces over every drop (hour-15 save:
   * worn iLvl 76-77, Key +43 drops 54-56), so every Key win read "none better". A won Key run's first chest piece now
   * arrives this many item levels over the piece worn in the slot it lands in (when its own roll is lower), so it
   * competes: a Legendary or plain piece can beat a Refired Mythic Treasure, and a Treasure copy raises the held one
   * (takeCopy). -1 = off (main before L7b). Design call, open to Steve's veto: see docs/design/loot-chase.md section 16.
   */
  lootOver: 1,
  /**
   * Batch 16 step 5zzzzl (Steve's pick, 23 Dec 2026: "Steer the effects"): past the caps every won own Key offers two
   * effects (sim/keyfx.ts), and this many wins spent on one add it or raise it a rank. The same pace as the 1 win in 5 at
   * random it replaces (step 5zzp). On a lower picked Key fewer wins offer it (keyPieceShare), as the piece above does.
   * 0 = off.
   */
  fxWins: 5,
  /**
   * Batch 16 step 5zzzz (23 Dec 2026): a Key boss past the tier cap is as big as the same place's tier-15 boss (TIER_BOSS
   * and SOLO_TIER_SHARE in sim/world.ts), and grows from there by `hpPerLevel`. Since #1374 (18 Dec) she had none of that
   * share, and Emberwrights with Key gear killed most of them in 4-25 s, less than one room (10-26 s). The share comes
   * in over the first `bossFull` Key levels, so a hero's first Keys stay near what they were; below tier 15 nothing changed
   * (a hero there has tier gear, and the first Keys' bosses already run 21-66 s). `bossHit` softens her hits further, so the
   * longer fight does not cost the Key (four classes have their own since, `bossHitBy`), and `bossBy` is a class's own share, fitted on Key saves (tools/keyfights.ts).
   * Design call, open to Steve's veto. Table: docs/design/loot-chase.md section 40. bossFull 0 = off (main before).
   */
  bossFull: 20,
  bossHit: 0.65,
  /**
   * Batch 20 step 1 (25 Dec 2026): a class's own share of her hits, in place of `bossHit`. Only 10 of 200 lost late Keys fell
   * to the boss in the four classes listed; the rooms' uncapped Fire Circles (OMEN_TUNING.kindledShare) took the rest first.
   * The Emberwright is not listed: 21 of its 36 did. Design call, open to Steve's veto. docs/design/loot-chase.md section 53.
   */
  bossHitBy: { bulwark: 1.8, duskblade: 3, lumen: 2, slagbinder: 1.4 } as Partial<Record<ClassId, number>>,
  /** A class's own share of her health; re-fitted with `bossHitBy`. */
  bossBy: {
    emberwright: { kiln: 1.3, foundry: 1.6, glarewell: 1.42, coldmarrow: 1.28, wrackline: 1.25 },
    bulwark: { kiln: 1.2, foundry: 1.05, glarewell: 1.25, coldmarrow: 0.95, wrackline: 1.05 },
    duskblade: { kiln: 0.75, foundry: 0.65, glarewell: 0.62, coldmarrow: 0.65, wrackline: 0.63 },
    lumen: { kiln: 0.95, foundry: 1.5, glarewell: 1.2, coldmarrow: 1.5, wrackline: 1.2 },
    slagbinder: { kiln: 0.85, foundry: 0.9, glarewell: 0.85, coldmarrow: 0.8, wrackline: 0.63 },
  } as Partial<Record<ClassId, Partial<Record<DungeonId, number>>>>,
  /** Batch 19 step 2a (25 Dec 2026): the tier 15 class share a Key boss keeps where SOLO_TIER_SHARE's was re-fitted since, so Keys did not move. */
  bossOwn: { emberwright: { foundry: 0.74, wrackline: 0.8 }, bulwark: { coldmarrow: 1.27, wrackline: 0.79 } } as Partial<Record<ClassId, Partial<Record<DungeonId, number>>>>,
};

/** Extra item levels on a key run's loot. */
export function keyIlvl(level: number): number {
  return Math.floor(Math.max(0, Math.floor(level)) * KEYS.ilvlPerLevel);
}

/** The tier a key run is played at: the hero's best beaten tier. */
export function keyTier(maxTier: number): number {
  return Math.max(1, Math.min(MAX_TIER, maxTier - 1));
}

/** The key run's Omens: the week's tier Omens plus one more every `levelsPerOmen` key levels, up to all of them (8 from CP5). */
export function keyOmens(tier: number, week: number, level: number): OmenId[] {
  const extra = Math.floor(Math.max(0, level) / KEYS.levelsPerOmen);
  return omenOrder(week).slice(0, Math.min(OMEN_IDS.length, omenCount(tier) + extra));
}

/** Enemy health and damage multipliers for a key level in place `d` (its own share of the growth: `KEYS.growBy`). */
export function keyScale(level: number, d?: DungeonId, cls?: ClassId): { hp: number; dmg: number } {
  const k = Math.max(0, level);
  const by = d && cls && KEYS.growBy[cls]?.[d];
  return { hp: 1 + KEYS.hpPerLevel * (by?.hp ?? 1) * k, dmg: 1 + KEYS.dmgPerLevel * (by?.dmg ?? 1) * k };
}

/**
 * Batch 16 step 5zzzz: a Key boss's health and hit share, from the plain boss's share at that tier (`row`: TIER_BOSS with
 * the class's SOLO_TIER_SHARE). Undefined below the tier cap, where a Key boss takes none of it.
 */
export function keyBoss(level: number, tier: number, d: DungeonId, cls: ClassId, row: { hp: number; hit: number }): { hp: number; hit: number } | undefined {
  if (!(KEYS.bossFull > 0) || level <= 0 || tier < MAX_TIER) return undefined;
  const k = Math.min(1, level / KEYS.bossFull);
  const hp = row.hp * (KEYS.bossBy[cls]?.[d] ?? 1), hit = row.hit * (KEYS.bossHitBy[cls] ?? KEYS.bossHit);
  return { hp: 1 + (hp - 1) * k, hit: 1 + (hit - 1) * k };
}

/** A place's Key par in seconds (batch 12 fix 9b). */
export function keyPar(d?: DungeonId): number {
  return (d && KEYS.parBy[d]) || KEYS.par;
}

/**
 * How the key moves after a run: +2 fast, +1 inside par, 0 for a slow win, −1 for a loss. Batch 7 fix step 5a: with
 * `best` (the best Key already won in that place) +2 only climbs back to ground already won; a fast win at or above
 * the best goes up one, so new ground is taken a level at a time. `par`: the place's (keyPar).
 */
export function keyStep(victory: boolean, time: number, level?: number, best?: number, par: number = KEYS.par): number {
  if (!victory) return -1;
  if (time <= par * KEYS.fast) return KEYS.newGroundStep && level !== undefined && level >= (best ?? 0) ? 1 : 2;
  if (time <= par) return 1;
  return 0;
}

/**
 * Batch 16 step 5zzb: how often a won Key's first chest piece is the one made over a worn piece (`lootOver`), when the
 * player picked a Key under their own (`own`, keyLevelOf). Embers, loot item levels and chest steps already grow with
 * the Key level, but that piece does not: without this a +1 win gave the same sure upgrade as a +46 win. So it falls in
 * proportion, as the embers do: +23 of +46 is half the wins. Always at the own Key, so bots are untouched. Design call,
 * open to Steve's veto.
 */
export function keyPieceShare(level: number, own: number): number {
  return level >= own ? 1 : Math.max(0, level) / own;
}

/**
 * Batch 16 step 5zzp: the lower Key a loss at Key `level` offers beside "Key +N again" (0 = none, at +1). Three quarters
 * of it: on the hour-15 save a casual player model wins 0 of 8 Kiln Keys at +46, 5 of 8 at +30 and 7 of 8 at +20
 * (loot-chase.md section 21), so one level less would lose the same way. Design call, open to Steve's veto.
 */
export function easierKey(level: number): number {
  return level > 1 ? Math.max(1, Math.floor(level * 0.75)) : 0;
}

export function keyEmbers(level: number, victory: boolean): number {
  const win = KEYS.emberPerLevel * Math.max(1, level);
  return victory ? win : Math.floor(win * KEYS.lossEmberShare);
}
