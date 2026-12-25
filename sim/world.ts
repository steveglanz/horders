/**
 * The shared simulation. Pure TypeScript with no rendering or browser code, so
 * the same file can run in the player's browser (alpha) and on an
 * authoritative game server (co-op, beta).
 *
 * Determinism rules: fixed time step, every random number comes from `rng`,
 * no Date/Math.random/performance calls in here.
 */
import { dacos, datan, datan2, dcos, dexp, dhypot, dpow, dsin, sq } from './dmath';
import { tierGrowth } from './content/tiergrowth';
import { kilnTaunt, type KilnSay } from './content/kilnmother';
import { courtSpeaks, courtTaunt, type CourtSay } from './content/court';
import { Rng } from './rng';
import { fillLootShare } from './content/botfill';
import { NAMED, NAMED_TITLES, AFFIXES, Affix, BROOD_KIND, C2_AFFIXES } from './content/named';
import { KEYS, keyBoss, keyIlvl, keyScale } from './content/keys';
import { ENEMIES, EnemyDef, EnemyKind, SPILLS, like } from './content/enemies';
import { ABILITIES, AbilityDef, Branch, canMax, CRIT_ONLY, FUSION, FUSIONS, fusesWith, GCD, MAX_HEAT, MAXED_SPARK, TALENTS, sparkPool, TalentDef, TalentId, ClassId, Situation } from './content/emberwright';
import { trickFor, trickText, type TrickId } from './content/tricks';
import { CHEST_TRICK, chestTrickOf, type ChestTrickKind } from './content/chesttricks';
import { ALT_BY_ID, ALT_OPTIONS, AltId, AltOption, CLASSES, ClassDef, MAX_UNLOCK, SLAG_GUNNER, cleanAlts, slotOpen } from './content/classes';
import { Loadout, PointId, heroScore, loadoutFrom, rollDrop, swapCost } from './hero';
import { TREE, TreeNodeId } from './content/trees';
/** Character tree numbers, re-exported so the tools' TUNE=TREE.bulkHp=8 reaches them. */
export { TREE };
import { Item, LootSource, RARITIES, RARITY, RING, Rarity, RingFxId, hasTreasures, treasureValue } from './content/items';
import { CHEST } from './content/chests';
import { BOUNTY } from './content/bounty';
import { FIRST_DELVE } from './content/firstdelve';
import { BlueprintId, RELIC, RELICS, RELIC_OFFER, RelicId, isRelicBlueprint, relicPool } from './content/relics';
import { SETS, SET_SLOTS, SET_TUNING, SetId, setForDungeon } from './content/sets';
import { soakName } from './content/soaks';
import { DUNGEONS, DungeonId, ENCOUNTERS, EncounterDef, EncounterId, GateKind, VisitorId, rollFork, rollRoute } from './content/dungeon';
import { OMENS, OMEN_TUNING, OmenId, bossOmenAt, omensFor } from './content/omens';
import { DARE_TUNING, daresFor } from './content/dares';
import { SEALED_JAR, JarResult, jarResult } from './content/sealedjar';
import { RUSH_RUN, type RushLeg } from './content/bossrush';
import { TIER_RULE_TUNING, TierRuleId, tierRules } from './content/tierrules';
import { HEATS, HEAT_TUNING, HeatId, heatFits } from './content/heat';
import { clampParty, partyHealth, gritMult, GRIT, MAX_PARTY, MAX_TIER } from './content/scaling';
import { type HallsPack, DOOR_ASSIST, doorAssist, HALLS, HALLS_CHEST, HALLS_GEN, KILNTRASH, KILN_RUN, EASE_IN_FOES, HallsMap, twoFightMap, TWO_FIGHT_TUNE, addVisitors, buildHalls, clampGrates, clampHalls, clearJobSpots, clearWalk, corridorAt, corridorEnds, grateCut, hallsFor, hallsStart, hallsThemes, hallsWay, BOT_WALK_STEP, WAY_NONE, WayMemo, layoutFrame, roomAt, roomClamp, roomGap } from './halls';
import { ThreatTable, damageThreat, dropHero, healThreat, newThreat, scaleThreat, taunt, updateTarget, THREAT } from './threat';
import { BIG_HIT_SHARE, BURST_SHARE, BURST_WINDOW, DRAIN_LINES, DRAIN_REARM, DRAIN_WINDOW, HAZARD_NAME, LUNGE_BLOW, TANK_HITS, bigHitLine, burstLine } from './mastery';

/** Re-exported so tools' TUNE=KILNTRASH.hp=0.3 can reach it. */
export { KILNTRASH };
/** Every foe's name, to tell a foe's mark from a hazard's or an Omen's (hurtPlayer). */
const FOE_NAMES = new Set<string>(Object.values(ENEMIES).map((e) => e.name));
export const TICK = 1 / 30;
export const MINI_BOSS_AT = 240; // seconds
export const BOSS_AT = 480; // seconds
export const SPAWN_RADIUS = 700;
export const RARE_AT = 150;
/** Radius of the dungeon arena; everything stays inside it. */
export const ARENA = 560;
/**
 * Batch 16 step 5zzzk: Sparks a hero takes from one deal of three cards when that many are waiting. Three since step 5zzzr
 * (a group place's first room pays its own, its chest's and the door guard's); the opening's rematch keeps two and one,
 * which its lose-then-rematch beat is tuned on.
 */
export const DEAL_TAKES = 3;
const OPENING_TAKES = 2;
/** Seconds between a cleared fight (after the draft) and the next one. */
export const INTRO_TIME = 2.5;

/**
 * Top ten step 6 (docs/design/top-ten.md idea 7, "The Deeper Door"): after a solo delve's boss falls, an optional hard
 * room at +`tiers` tier (one of the place's hard fights, in the boss's room). Win: one more item at `min` rarity or
 * better (rolled on the `source` table) and the run's embers again. Lose: the boss's loot stays, half the run's embers
 * go. The ember stake is the client's (hero.ts DEEPER_EMBERS); the sim only plays the room.
 */
export const DEEPER = {
  tiers: 1, hp: 1, dmg: 1, adds: 0, source: 'elite' as const, min: 'rare' as const,
  /**
   * First hour (batch 3 step 8, 14 Dec 2026): the door is offered from this tier. At tier 2 the first Foundry win's end
   * screen showed it beside the first Treasure, the first Deed and the Journal (tools/firsthour.cjs).
   */
  fromTier: 3,
  /**
   * The room's heat (bots dodge nearly every red mark, so only a clock makes the stake real): from `at` s into the
   * fight a red ring rolls through the whole room every `every` s (shown `show` s ahead; a roll gets through one),
   * for `share` of max health, `step` more each time.
   */
  heat: { at: 45, every: 2.5, show: 1.2, share: 0.05, step: 0.04 },
};
/** Seconds to pick a gate at a fork before the steady path is taken. */
export const CHOOSE_TIME = 10;
/** Gate size and spacing at a fork. */
export const GATE_RADIUS = 46;
export const RIFT_TIMES = [60, 200, 330];
/** The Kiln Mother's own enrage (her harder, faster attacks); her Boil-over starts before it, at BOIL.kilnMother. */
const BOSS_ENRAGE_AFTER = 150;
/**
 * Boil-over (1.0 CP2, replaces Burnout; docs/design/fight-budgets.md, rename-map section 4): the boss's clock, shown.
 * The Kiln Mother boils over `kilnMother` s after she comes in; each other boss when it enrages (its own enrageAfter,
 * a raid boss's hard enrage) until its place is remade. It glows, taunts once, and every `every` s after that each hit
 * on a hero lands `step` harder. The boss plate counts down to it. No hidden timer kills anyone: you fall to the boss,
 * and the loss screen names the blow. The Kiln Mother's own enrage (BOSS_ENRAGE_AFTER, 150 s) still comes on top,
 * by then at Boil-over's 7th step (design, 27 Nov: moving her whole enrage to 90 s cost the Bulwark at tier 3 8 of 20
 * wins, Boil-over grid in teams/design.md).
 */
export const BOIL = { kilnMother: 90, every: 10, step: 0.2 };
/** Boil-over's one taunt (vision.md section 6 item 5; the Kiln Mother calls you "little thief", world.md), and the line for the other bosses until they get taunts. */
export const BOIL_TAUNT: { kilnMother: string; other: string } = { kilnMother: "You've stayed too long, little thief.", other: 'It hits harder every 10 s.' };
/**
 * Burnout's trash and named-fight timers are gone (1.0 CP2). What's left is a stall breaker that never hurts a hero:
 * a regular fight still going after `fight` s (`named` more for the delve's named foe) cracks its own foes, `ramp` of
 * their max health a second, plus `ramp` more each second. `addCap`: a fight never holds more than this many live
 * foes (summons past it fizzle).
 */
export const STALL = { fight: 240, named: 60, ramp: 0.04, addCap: 150 };

/**
 * Top ten step 4 (docs/design/top-ten.md idea 6), "Carry the ember", the Kiln fork's easy door. Walk over an ember to
 * pick it up; its carrier moves at `speed` and can't auto-attack (abilities still work). Set it in the brazier by walking
 * within `setR`. The room's foes go for a carrier, and while any ember is still out, `huntN` Hounds come in from the rim
 * every `huntEvery` s (no more while `huntCap` of the room's foes stand). The last ember set flares the brazier: every
 * foe left in the room burns away and the room clears (still paying the easy door's extra Spark). A carrier who falls
 * drops the ember where they stood. Spots: EMBER_SPOTS in sim/halls.ts.
 * Batch 16 step 5zzzzo: with a fight on (more than `busyN` of the room's foes within `busyR` of the hero) walking over an
 * ember does nothing; standing on it, within `holdR`, for `hold` s takes it. Backing off a Hound used to take your attack
 * away by accident (tools/emberpick.ts).
 */
export const EMBER_JOB = { speed: 0.7, pickR: 44, setR: 70, huntEvery: 8, huntFirst: 5, huntN: 1, huntCap: 4, huntGap: 280, busyR: 320, busyN: 1, hold: 1, holdR: 28 };

/**
 * Top ten step 11 (docs/design/top-ten.md idea 6), "Hold the hearth", a Kiln easy-door job (JOB_ROLL in sim/halls.ts).
 * The brazier in the room's middle burns; keep it lit for `hold` s. The room's pack fights as usual, and every `every` s
 * (first after `first`) a Douser (a Hound) comes in from the rim (none while `cap` of the room's foes stand) and runs for
 * the brazier, not the hero, unless a hero is within `aggro`. A Douser within `reach` of the bowl stands and smothers it:
 * the fire (`heat`, 0-1) drops `douse` a second for each. At 0 the fire is out and the clock stops (it is kept, not reset);
 * a hero within `relightR` of the bowl with no Douser at it brings it back at `relight` a second. When the clock is full
 * the brazier roars: every foe left in the room burns away and the room clears (still paying the easy door's Spark).
 * Outside the Kiln (part 3) `capAway` stands in for `cap`: with 5 a Foundry t4 Emberwright fell in 4-8 of 20 rooms, with 4 in 0-1.
 */
export const HEARTH_JOB = { hold: 25, every: 3.5, first: 2, cap: 5, capAway: 4, aggro: 130, reach: 46, douse: 0.25, relight: 0.4, relightR: 90, gap: 260 };

/**
 * Top ten step 11 part 2 (docs/design/top-ten.md idea 6), "Break the seals", a Kiln easy-door job (JOB_ROLL in sim/halls.ts).
 * Three Court Seals (sim/content/enemies.ts courtSeal) stand round the room (SEAL_SPOTS) at `hp` of their sheet health
 * (the trash pack's KILNTRASH share too), each casting Court Ward for `cast` s; it can't be stopped. A finished Ward gives
 * every foe left in the room (the seals too) a ward of `share` of its health and the seal starts again. Breaking the last
 * seal strips every ward in the room. The room clears as any room does: when its pack and its seals are all down.
 * Outside the Kiln (part 3) `hpAway` stands in for `hp`: at 1.5 a Wrackline t13 Lumen took 75 s on average, at 1 it took 45.
 */
export const SEAL_JOB = { cast: 22, hp: 1.5, hpAway: 1, share: 0.5 };

/**
 * Top ten step 11 part 3: the foe a job room sends in from its rim (Carry the ember's hunters, Hold the hearth's Dousers)
 * is the place's own swarm or charger (its Brood foe, BROOD_KIND). The Foundry keeps the Hound, as its Brood does: its
 * one charger, the Kettle (520 health, an elite), as a Douser cost a t4 Emberwright 8 of 20 hearth rooms (Hounds: 1).
 */
export const JOB_RUNNER: Partial<Record<DungeonId, EnemyKind>> = { glarewell: 'shade', coldmarrow: 'rimehound', wrackline: 'shoalLurker', ashvents: 'clinker' };
export const jobRunner = (d: DungeonId): EnemyKind => JOB_RUNNER[d] ?? 'cinderhound';

export const SHADOW_TIME = 60;
/** How near a hero has to be to take a loot bag (px), before pickup range. */
export const BAG_REACH = 46;
/** Chance that a normal enemy drops an item. */
const TRASH_DROP = 1 / 800;
export const PLAYER_RADIUS = 12;
/** G6: an ally standing within this distance of a downed hero picks them up... */
export const REVIVE_RADIUS = 40;
/** ...at this share of their health. Leaving the circle resets the count. */
export const REVIVE_HEALTH = 0.3;
/**
 * G6 pick-up timing. Outside a boss fight a pick-up takes `seconds`, with no limit. While a boss
 * is up it takes `bossSeconds`, and the party gets `bossCap` pick-ups for the whole boss fight.
 */
export const REVIVE_RULES = { seconds: 3, bossSeconds: 4, bossCap: 3 };
/**
 * Batch 6 step 5 (design, 15 Dec 2026): a fall in a group fight costs something. The Pressworks' Downstroke goes round in
 * turns: each plate is one hero's turn (the non-tank hero, down or up, who took one longest ago; never taken first, then
 * the nearest), fixed when it appears (Telegraph.turn). Bots never take another hero's turn, so an idle or fallen hero's
 * turn is a missed plate. With `owed` the next plate is that hero's turn again ("Final notice"), and each miss in a row
 * by them multiplies (`owedMult`, at most 4 times) what that plate does to everyone if it is missed again. `downed` 0
 * skips a downed hero when the turn is handed out; `on` 0 is the old nearest-hero rule (both for measuring only).
 * Batch 17 step 2 (22 Dec 2026): `owedMult` 2 -> 1.3. Doubling ended most casual runs that reached Cousin Stamp; at 1.3 a
 * lead who skips every turn still loses 20 of 32 (batch 6's bar: at least half).
 */
export const DOWN_TURNS = { on: 1, downed: 1, owed: 1, owedMult: 1.3 };
/** Share of every hit the Bulwark's armor stops. */
const BULWARK_ARMOR = 0.2;
/** Shield Block: share of each hit stopped from the foe the Bulwark is sweeping. */
const BULWARK_BLOCK = 0.35;
/**
 * Blade Guard (novice aid): share of each hit the Duskblade stops from the foe it is swinging at, fading with the
 * rest of the aid (full at tier 1, none from tier 4; Grit Guard takes over from there). #618 had kept it at 0.7
 * through tiers 2 and 3, from laggedBot numbers; with reactBot the fading version already wins more than the
 * Emberwright at those tiers (design, 23 Nov; docs/skills.md).
 */
export const BLADE_GUARD = 0.5;
/**
 * Grit Guard (aid from tier 4, where Blade Guard ends): each Grit stack (a loss in a row on this tier, see GRIT) gives the
 * Duskblade `perStack` Blade Guard against the foe it is swinging at, up to `cap`. A win clears Grit, so a player who wins
 * never has it. In QA's career sim (LAG 0.5 SKILL 0.3, 190 t4 runs) it took the novice Duskblade from 0 to 26 t4 wins and its
 * worst losing streak from 21 to 13, with every career breaking through (skills, 23 Nov). See docs/skills.md.
 */
export const GRIT_GUARD = { perStack: 0.2, cap: 0.7, fromTier: 4 };
/**
 * Grit Cut (aid from tier 4 for every class but the Duskblade, which has Grit Guard instead): each Grit stack cuts all
 * damage the hero takes by `perStack`, up to GRIT.maxStacks stacks. Like Grit Guard it only exists after losses in a row on
 * that tier, so first tries and players who win are untouched (design, 23 Nov). See docs/skills.md.
 */
export const GRIT_CUT = { perStack: 0.07, fromTier: 4 };
/**
 * Ability unlocks (SLOT_UNLOCK in content/classes.ts): a hero below character level `until` deals `dmg` more damage and
 * takes `cut` less for each level it is short of it (level 1 three steps, 2 two, 3 one). This was one step per locked
 * slot when F opened at level 4; F now opens at level 1 (opening.md), and the aid stays by level, because dropping it with
 * F cost the Emberwright Kiln t3 at level 3 55 -> 46 of 60 wins at average skill (classes grid, 27 Nov). Only the first
 * character levels get it, so it only reaches the first delve and the first tiers a new character plays.
 */
/**
 * Batch 17 step 12b (23 Dec 2026): HARDER.early's row for Wrackline tiers 11-14, the climb of hour two. The four other classes
 * lost there in the rooms, not to Aunt Ebb (68 of 71 losses in 192 runs), so each takes a softer share of the hits. The
 * Emberwright's rooms already held. docs/design/loot-chase.md section 36.
 */
const WRACK_CLIMB = { foes: 1, hit: 1, cls: { duskblade: 0.85, bulwark: 0.8, lumen: 0.75, slagbinder: 0.8 } as Partial<Record<ClassId, number>> };
/**
 * Batch 17 step 12d (23 Dec 2026): the same rows for the other solo places' tiers 11-14 (the Foundry needs none). On main the
 * Emberwright fell to the Kiln Mother and the Glass Heir, and Lumen and the Slagbinder to Coldmarrow's Rimehound rooms.
 * docs/design/loot-chase.md section 38.
 */
const KILN_CLIMB = { foes: 1, hit: 1, cls: { emberwright: 0.6, bulwark: 0.85, lumen: 0.85, slagbinder: 0.9 } as Partial<Record<ClassId, number>> };
const GLARE_CLIMB = { foes: 1, hit: 1, cls: { emberwright: 0.85 } as Partial<Record<ClassId, number>> };
/**
 * 25 Dec 2026: the Cutwick keeps her tier 3 share of the hits at tiers 6-8 too (tiers 4-5 ease her boss fight in ENTRY_BOSS). A casual
 * in the gear a player has there won 46 of 128, the lowest class at every one of them. balance.md "The Glarewell for casual players".
 */
const GLARE_CUTWICK = { foes: 1, hit: 1, cls: { duskblade: 0.6 } as Partial<Record<ClassId, number>> };
/**
 * 25 Dec 2026: the Cutwick's softer share of the hits at the Kiln's and the Foundry's middle tiers, which had no row. HARDER.hit gives her
 * the Bulwark's 2.2 with none of its armour, so one Ground Pound took 30% of her health at Kiln 7 (Bulwark 21%, the others 10-24%), and a
 * casual in the gear a player has there won 59 of 192 at Kiln 4-9 and 83 of 160 at Foundry 5-9. balance.md "The Cutwick at the Kiln and the Foundry".
 */
const CUTWICK_MID = { foes: 1, hit: 1, cls: { duskblade: 0.6 } as Partial<Record<ClassId, number>> };
/**
 * 25 Dec 2026: the Kiln's first tiers past the ease-in, which had no row either. "Delve again" after a class's first win starts Kiln
 * tier 2, and her Swipe there took 19% of a Cutwick's health and 13% of a Bulwark's (Emberwright 5%). A casual on the save that player
 * has won 5 of 32 as the Cutwick, 15 as the Bulwark, 17 as the Slagbinder, against 27 and 29 for the other two, who are unchanged.
 * Tier 1 is for a Cutwick who steps back down to it. balance.md "Staying at the Kiln".
 */
const KILN_STAY: Record<1 | 2 | 3, { foes: number; hit: number; cls: Partial<Record<ClassId, number>> }> = {
  1: { foes: 1, hit: 1, cls: { duskblade: 0.6 } },
  2: { foes: 1, hit: 1, cls: { duskblade: 0.6, bulwark: 0.7, slagbinder: 0.8 } },
  3: { foes: 1, hit: 1, cls: { duskblade: 0.6, bulwark: 0.65, slagbinder: 0.8 } },
};
const COLD_CLIMB = { foes: 1, hit: 1, cls: { emberwright: 0.85, lumen: 0.75, slagbinder: 0.85 } as Partial<Record<ClassId, number>> };
/**
 * HARDER (Steve's playtest, 12 Dec 2026: his son "just circled around things, didn't take enough damage, was too fast").
 * Measured on main 9f93eae (average skill, Kiln tiers 1-3, no gear, 8 seeds x 5 classes): 120/120 wins, and the hero never
 * fell under 48-92% health (median lowest point by class); melee cleared a trash room in ~4 s and bosses died in 40-60 s.
 * - `hit`: every blockable hit a foe lands on a hero (not lava or other floor ticks) is this much bigger, by class, in a
 *   solo place. Melee and the cannon took ~2x less than the casters (they kill fast and stand in front), so they get more.
 *   The ease-in delves (2nd and 3rd) take `easeIn` of the extra, the Wrackline `place`. The opening, raids,
 *   Boss Rush: none. Group places: HARDER.group.
 * - `hp`: the Kiln's foes and boss have this much more health past the opening and the ease-in, so a fight lasts long
 *   enough to hurt (trash rooms ~6-20 s, the Kiln Mother ~50-85 s, inside the 60-90 s budget for most classes).
 * After (same runs): 117/120 wins, lowest point 35-75%. Probe: /mnt/project-files/horders/classes/harder/hard.ts.
 */
export const HARDER = {
  /**
   * 14 Dec 2026 (strict PLANT, playtest panel "ready for strangers"): Emberwright 1 -> 0.8, Slagbinder 2 -> 1.8. With no
   * shots on the move the two stalled one or two tiers into the places past the Kiln (average bot, hero-t4, seeds 1-8,
   * Foundry t2-4 / Glarewell t3-5: Emberwright 21/24 and 19/24, lowest health 10-32%; Slagbinder 19/24 and 16/24, the
   * panel's Slagbinder lost Foundry fight 4 at tiers 1-3). Lumen unchanged (it found those places easy).
   */
  hit: { emberwright: 0.8, duskblade: 2.2, bulwark: 2.2, lumen: 1.6, slagbinder: 1.8 } as Record<ClassId, number>,
  easeIn: 0.5,
  /** Share of the extra by place (1 off the table): at the full extra the Wrackline's Cutwick won 2 of 6 and Bulwark 3 of 6 (gate seeds). */
  place: { wrackline: 0.5 } as Partial<Record<DungeonId, number>>,
  hp: { kiln: { foes: 1.4, boss: 1.15 }, hammerdeep: { foes: 1.4, boss: 1.3 }, ashvents: { foes: 1, boss: 1.2 }, pressworks: { foes: 1, boss: 1.2 } } as Partial<Record<DungeonId, { foes: number; boss: number }>>,
  /**
   * Group places (12 Dec 2026, thread "Make group dungeons harder"): every hit a foe lands on any hero in the party
   * outside the boss fight is this much bigger (trash barely hurt: the party's lowest point in a trash fight was 72-86%).
   * Raids keep RAID_BOSS. Their foe and boss health is in `hp` above, like the Kiln's.
   * Measured on a 4-bot average-skill party (as tools/matrix.ts, gear hero-t4/t6/t10), seeds 1-10 x 5 classes, before -> after:
   *   Hammerdeep t4: wins 49/50 -> 41/50, Iron Uncle median 51 -> 65 s, party's lowest health in trash 86% -> 76%, in the boss 37% -> 27%.
   *   Ashvents t7: wins 46/50 -> 42/50, Cousin Fork 64 -> 77 s, trash 73% -> 55%, boss 33% -> 20%.
   *   Pressworks t10: wins 50/50 -> 50/50, Cousin Stamp 65 -> 79 s, trash 72% -> 54%, boss 27% -> 16%.
   * Probe: /mnt/project-files/horders/classes/harder/grp.ts.
   * Batch 17 step 2 (22 Dec 2026): Pressworks 1.6 -> 1.2, the Hand Press's Ground Pound and the Press Weight's Weight Drop
   * felled a casual player in its rooms (docs/design/fight-danger.md "Batch 17 step 2").
   */
  group: { hammerdeep: 1.8, ashvents: 1.6, pressworks: 1.2 } as Partial<Record<DungeonId, number>>,
  /**
   * Places past the Kiln at the tiers a new hero meets them (roadmap batch 3 step 3, 14 Dec 2026: "hard enough for a kid
   * past the Kiln"). `hit` and FOE_PACE already reach every solo place; this adds, on the tiers listed only, `foes` (trash
   * and named health, not the boss: EARLY_BOSS_HP has it) and `hit` (on top of HARDER.hit). The doors moved down to tiers
   * 2-5 (#1186) while the foes keep their growth anchored at the old door, so the entry tier was the easiest tier of each
   * place and the next two much harder; this flattens that toward one band (average-skill wins 85-95%, the hero's lowest
   * health in a delve 30-70%). Grid and reasons: docs/design/variety.md "Built: hard enough past the Kiln".
   * 22 Dec 2026 (batch 17 step 1): the two doors a new player opens second and third were sized on the average bot, which
   * won all 80 Foundry t2 runs while the casual (roomfeel PLAYER=casual) won 30. `hit` 1.4 -> 1.15 there and 1.5 -> 1.2 at
   * Glarewell t3, and `cls` is one class's own share of the hits on that tier: melee stand in every blow and take
   * HARDER.hit 2.2, so the Cutwick and the Bulwark fell most. Table: docs/design/fight-danger.md "Batch 17 step 1".
   * 22 Dec 2026 (step 1b): Foundry t3 the same way, `hit` 1.3 -> 1.1 with a melee share; the casual won 27 of 80 there.
   * 23 Dec 2026 (step 11j): Foundry t4 had no row; the casual won 64 of 160. `hit` 0.9 with a melee share close to t3's (106 of 160
   * with ENTRY_BOSS's t4 hits 0.57 -> 0.45). fight-danger.md "Batch 17 step 11j".
   */
  early: {
    kiln: { ...KILN_STAY, 4: CUTWICK_MID, 5: CUTWICK_MID, 6: CUTWICK_MID, 7: CUTWICK_MID, 8: CUTWICK_MID, 9: CUTWICK_MID, 11: KILN_CLIMB, 12: KILN_CLIMB, 13: KILN_CLIMB, 14: KILN_CLIMB },
    foundry: { 2: { foes: 1.3, hit: 1.15, cls: { duskblade: 0.6, bulwark: 0.8 } }, 3: { foes: 1.2, hit: 1.1, cls: { duskblade: 0.55, bulwark: 0.75 } }, 4: { foes: 1, hit: 0.9, cls: { duskblade: 0.55, bulwark: 0.7 } }, 5: CUTWICK_MID, 6: CUTWICK_MID, 7: CUTWICK_MID, 8: CUTWICK_MID, 9: CUTWICK_MID },
    glarewell: { 3: { foes: 1.3, hit: 1.2, cls: { duskblade: 0.6 } }, 6: GLARE_CUTWICK, 7: GLARE_CUTWICK, 8: GLARE_CUTWICK, 11: GLARE_CLIMB, 12: GLARE_CLIMB, 13: GLARE_CLIMB, 14: GLARE_CLIMB },
    coldmarrow: { 4: { foes: 1.15, hit: 1.3 }, 11: COLD_CLIMB, 12: COLD_CLIMB, 13: COLD_CLIMB, 14: COLD_CLIMB },
    wrackline: { 5: { foes: 1.1, hit: 1.25 }, 11: WRACK_CLIMB, 12: WRACK_CLIMB, 13: WRACK_CLIMB, 14: WRACK_CLIMB },
  } as Partial<Record<DungeonId, Record<number, { foes: number; hit: number; cls?: Partial<Record<ClassId, number>> }>>>,
  /**
   * One class in one solo place: every hit on that hero there is multiplied by this too (after `hit`, `place`, `early`).
   * 14 Dec 2026 (follow-up to #1197): after the strict plant the Emberwright still lost trash rooms one or two tiers into
   * Coldmarrow and the Wrackline (average bot, hero-t4/t6, seeds 1-8, Coldmarrow t4-6 + Wrackline t5-7: 38/48 wins,
   * lowest health 15-24% at Coldmarrow t5-6, 5/8 at Wrackline t7), while the Slagbinder found the Wrackline easy (24/24,
   * lowest health 71-74%). After: Emberwright 44/48, lowest 24-69%; Slagbinder Wrackline 24/24, lowest 63-68%.
   * The Slagbinder keeps 1 at Coldmarrow: at 1.15-1.3 Rimehound packs killed it in the first room on 2 of 8 seeds at t6
   * while its median lowest point barely moved (77 -> 73%). Probe: /mnt/project-files/horders/classes/caster-stall/ptband.ts (BC=).
   */
  byClass: {
    coldmarrow: { emberwright: 0.6 },
    wrackline: { emberwright: 0.6, slagbinder: 1.3 },
  } as Partial<Record<DungeonId, Partial<Record<ClassId, number>>>>,
};
/**
 * PLANT, plant to shoot (Steve picked option A, 13 Dec 2026; doc https://claude.ai/artifact/Fzn6uZF2imrYbMRj1aEdNg):
 * the ranged heroes' basic attack (Emberwright orbs, Lumen Sunmote, Slagbinder lob or cannon) is at full power only once
 * the hero has stood still `settle` s (no stick, no roll). Abilities and the Sparks that fire on their own work as before
 * on the move; melee is unchanged. Everywhere:
 * solo, parties, raids.
 * - `moving`: on the move the basic attack still fires, at this much damage (0 would hold it). With no shots at all on
 *   the move the Emberwright won 7-11 of 24 Kiln t1-3 runs whatever its planted damage (Hounds and her blows caught it
 *   standing); a weak shot on the move keeps it alive while planting stays the way to do damage.
 * - `dmg`: a planted basic attack (and its splash) hits this much harder, on every foe. The Emberwright needs it: its
 *   orbs are most of its damage.
 * Bots plant too (sim/bot.ts BOT_PLANT). Measured (average bot as the gate, Kiln t1-3, seeds 1-8, ranged classes):
 * before 31/36 on seeds 1-4 (86%); after 56/72 (78%: Emberwright 16/24, Lumen 22/24, Slagbinder 18/24), Kiln Mother
 * 54-89 s, health taken up. Pausing RESTLESS while a ranged hero stands planted changed nothing, so Restless is as it was. Probe: /mnt/project-files/horders/classes/plant-to-shoot/plant2.ts.
 * STRICT (Steve 14 Dec 2026, "auto attacking still happening on ranged even while moving"): no basic attack at all on
 * the move (moving 0). What keeps the ranged heroes alive is a shorter settle (0.25 -> 0.08 s), bots that plant sooner
 * (BOT_PLANT clear 120 -> 80, hold 0.7 -> 1, kite 1 -> 0.6, and pullBoss 0.6: a solo hero with a boss up plants through
 * her steady pull), harder planted shots (Ember 2.2 -> 3.5, Lumen 1.25 -> 2.2, Slag 1.15 -> 1.35) and `boss` (autos on a
 * boss: Ember x1.8, Slag x1.4). Kiln t1-3, seeds 1-16, average bot: 0.3 trickle 102/144 (Ember 28/48, Lumen 44/48,
 * Slag 30/48); strict 124/144 (Ember 41/48, Lumen 43/48, Slag 40/48), Kiln Mother median 44-69 s. The opening rematch
 * (seeds 1-10): Ember skilled bot 10/10 (was 10/10), average bot 9/10 (was 8/10); Lumen and Slag 10/10. Fight-budget
 * gate passes in all six places. Strict at the old numbers: Ember 0/24 on seeds 1-8.
 */
export const PLANT = {
  settle: 0.08,
  moving: { emberwright: 0, lumen: 0, slagbinder: 0 } as Partial<Record<ClassId, number>>,
  dmg: { emberwright: 3.5, lumen: 2.2, slagbinder: 1.35 } as Partial<Record<ClassId, number>>,
  /** Strict PLANT: on a boss the auto hits (orbs, the lob or cannon, and the Sparks that fire on their own) hit this much harder too. */
  boss: { emberwright: 1.8, slagbinder: 1.4 } as Partial<Record<ClassId, number>>,
  classes: ['emberwright', 'lumen', 'slagbinder'] as ClassId[],
};
export const UNLOCK_AID = { dmg: 0.1, cut: 0.1, until: 4 };
/**
 * CP4 item 4, solo boss kills (classes, 27 Nov 2026): a solo hero's damage to a boss is scaled by class so every class's
 * boss fight lands near the 60-90 s budget (docs/design/fight-budgets.md). Cutwick x1.6 and Bulwark x1.7 (#913): their
 * fights ran ~2x the Emberwright's at the same gear (Foundry 4: Cutwick 125 vs Emberwright 246 boss damage a second,
 * same gear dmgMult 1.37 vs 1.33); the ranged kits multiply their own damage (Overheat's x2, Quickcast/extra orbs, the
 * cannon), the swing and shield don't, and it only shows against a boss's big health pool. Lumen x1.75: its boss fights
 * were as long as melee's (gate seeds 1-6, K1/F4/G7/C10/W13: 80/87/168/120/115 s -> 51/52/95/68/63). Slagbinder
 * x0.55: the cannon killed bosses under the 60 s floor (39/29/47/30/30 -> 52/56/82/50/51); a lower cut pushes the Glass
 * Heir over 90 s (x0.5 gave Glarewell 97 s on seeds 1-20, x0.55 88 s). Trash and named fights keep full damage.
 * Solo only: group bosses are tuned for the party.
 * 14 Dec 2026: Slagbinder 0.55 -> 0.85. Strict PLANT (no cannon on the move) made its solo boss fights the longest of any
 * class (Foundry/Glarewell t3-5: 73-98 s vs 15-47 s for the other ranged) and it lost 11 of 48 runs there in the boss fight;
 * at 0.85 (with HARDER.hit 1.8) those fights run 31-54 s and it lost none there (seeds 1-8).
 */
export const SOLO_BOSS: Partial<Record<ClassId, number>> = { duskblade: 1.6, bulwark: 1.7, lumen: 1.75, slagbinder: 0.85 };
/**
 * Combat pass step 3 (Steve 5 Dec 2026, teams/classes.md "Auto-attack rethink"): melee heroes hit harder than ranged ones,
 * the reward for standing in reach of the foe. Every hit a Duskblade or Bulwark lands on any foe (trash, named or boss,
 * solo or in a party) deals this much more; it stacks on SOLO_BOSS and ABILITY_IMPACT.
 */
export const MELEE_DMG: Partial<Record<ClassId, number>> = { duskblade: 1.33, bulwark: 1.33 };
/** A hero's level is kept for unlocks while it still has a locked slot or UNLOCK_AID; past that it plays as unset. */
const UNLOCK_LEVEL_KEPT = Math.max(MAX_UNLOCK, UNLOCK_AID.until);
/**
 * 1.0 Checkpoint 2 (docs/design/checkpoint-2-grey-box.md, piece 4): the dodge roll every class has, on its own button.
 * The hero rolls `dist` px over `time` s (the way the stick points, else the way it faces), and no blow can touch it for
 * `guard` s (it uses shieldT, as Blink does: soaks, heat, cold and other unblockable ticks still land). `cd` s to recharge.
 */
export const ROLL = { dist: 120, time: 0.3, guard: 0.3, cd: 3 };
/**
 * 1.0 CP2 signature verb, Emberwright Overheat (vision.md section 6 item 7): at `from` Heat or more its fire deals `mult`
 * damage (dmgMult, so burns and burning ground lit while hot keep it), and its orb hits feed no more Heat. Reaching
 * full Heat in a fight (the slow drift, or Heat from kills and talents) scorches it for `scorch` of its max health
 * (unblockable) and vents the Heat down to `vent`.
 * Classes, 27 Nov (60% floor): orbs used to keep feeding Heat while hot, about 13.6 Heat/s in a long boss fight against
 * 10.7 at most that Flame Wave and Combustion on cooldown can spend, so the scorch could not be avoided and killed the
 * Emberwright in every boss loss at Wrackline 13 (65-100% of the damage taken).
 */
export const OVERHEAT = { from: 80, mult: 2, scorch: 0.04, vent: 55 };
/**
 * Emberwright volley Sparks (classes, 27 Nov 2026): Quickcast and Twin Cinders (id extraOrb) are worth about the same
 * per rank. Each Quickcast rank divides the volley cooldown by `quickHaste`; each extra orb from Twin Cinders hits for
 * `extraOrbDmg` of a full orb. Before this a first Twin Cinders doubled volley damage and a Quickcast added 16%, so the
 * opening's Kiln Mother ran ~55 s with two Twin Cinders and ~125 s with two Quickcasts. Searing Burn's burn is `burnDps`
 * per rank (was 6: two Searing Burns ran ~110 s). Measured with tools/kmfight.ts FIRST=1 ULVL=1, seeds 1-20: every pick
 * now lands the fight in 63-86 s.
 */
export const EMBER_SPARKS = { quickHaste: 1.5, extraOrbDmg: 0.65, burnDps: 10 };
/**
 * Long Poker (id phoenixLance): damage a stab, and `big` = its share on elites and bosses (as Shield Wake). 25 Dec 2026: the
 * planted orbs (PLANT, 13 Dec) more than doubled what Conflagration adds, and the poker stayed at 75 every 2.5 s, so an
 * average-skill Emberwright who drew it fought the Glass Heir (Glarewell t3) for 105 s against 47-51 s with the other two
 * play-changers, and every boss fight she lost there was a Long Poker run (12 of 12, 144 runs). Tripled: 77 s.
 * Table: docs/design/balance.md "The Long Poker on bosses".
 * Batch 19 step 2e (25 Dec 2026): 3 -> 5, still 80 s on a solo boss against 50 and 60. balance.md "The Emberwright's play-changers".
 */
export const LONG_POKER = { damage: 75, big: 5 };
/**
 * How far the Emberwright's orbs reach for a target (Steve's playtest, 20 Dec 2026: "mage has unlimited range it seems,
 * should not be able to fire off the screen"). The volley reached 650 and a boss 480, while a 390x844 phone shows about
 * 320 to either side of your hero (client/hd2d/renderer.ts VIEW 640), so orbs flew at foes nobody could see. `reach` is
 * the half-width of that view plus a little, and applies to every target the volley picks; a boss's body counts, so
 * one standing at the edge with its middle just off screen is still in reach. Her other aimed attacks keep to it too:
 * Long Poker, Combustion, and Ember Dart and White Heat (ALT_KIT.emberDartRange, whiteHeatLeap).
 */
export const EMBER_REACH = { reach: 340 };
/**
 * The same rule for the Lumen (24 Dec 2026): Sunmote, Prism's extra hits, Sunlance and High Noon's beam only go to foes this near
 * (500 before, and 540-580 with Long Note), so nothing is struck off screen. Her heals still reach friends out to
 * lumenRange. The Slagbinder's ranges are in SLAG_KIT (cannonRange, lobRange) and ALT_KIT (mortarRange, pitRange).
 */
export const LUMEN_REACH = { reach: 340 };
/**
 * 1.0 CP2 signature verb, Cutwick (duskblade) Snip (id backstab; "Backstab" is a WoW Rogue ability, rename-map section 4): its direct hits on a foe from behind (outside `front` radians of
 * the way the foe faces) always crit, and a killing blow from behind readies Rending Dash at once. Foes face the way
 * they move, else their target, turning at `turn` rad/s (`bossTurn` for bosses), so a dash through a pack lands behind it.
 */
export const BACKSTAB = { front: (110 * Math.PI) / 180, turn: 5, bossTurn: 2.5 };
/** The dodge button's press id where a press travels as a slot number (the client's queue, a co-op guest's press). */
export const ROLL_SLOT = 4;
/**
 * 1.0 CP2 hold verbs (Bulwark Parry on E, Slagbinder charged shot on Q): an ability button held down. The client sends
 * Input.hold while the button is down; a release sooner than `tap` s is a plain press (the client casts the ability).
 */
export const HOLD = { tap: 0.22 };
/**
 * 1.0 CP2 signature verb, Bulwark Parry (vision.md section 6 item 7): hold E to raise the shield. While it is up the
 * Bulwark moves at `slow` speed and blows land `block` lighter. A red tell (a telegraph landing, a lunge, or a blow from
 * an elite, rare or boss) that lands within `window` s of raising it is parried: no damage, the attacker is staggered
 * `stagger` s (`bossStagger` for a boss) and Resolve refills. Raising it again within `rest` s of the last raise gives
 * no parry window, so tapping can't keep one open.
 */
/**
 * Combat pass step 1, ability impact (Steve 4-5 Dec 2026, teams/classes.md "Auto-attack rethink"): on a boss, a pressed
 * ability hits `press` times as hard and the class's auto-attack `auto` times as hard, so pressing buttons carries about
 * half the boss's damage instead of almost none. Trash, elites and rares are unchanged (their pacing is tuned already).
 * A pressed hit on a boss also slows it (`slow` for `slowTime` s, the stagger) and its hit event says `press`, so the
 * client gives it the heavy hit's stop, shake and buzz. Only damage dealt while the press resolves counts (zones, burns
 * and bleeds it leaves behind keep their numbers).
 */
export const ABILITY_IMPACT: { press: Record<ClassId, number>; auto: Record<ClassId, number>; slow: number; slowTime: number } = {
  press: { emberwright: 4.5, duskblade: 1.9, bulwark: 1.9, lumen: 4, slagbinder: 1 },
  auto: { emberwright: 0.5, duskblade: 0.78, bulwark: 0.7, lumen: 0.9, slagbinder: 1 },
  slow: 0.5,
  slowTime: 0.4,
};

/**
 * Boss epic step 3, hits that land (Steve 11 Dec 2026: "bosses just soak up our regular hits that barely do anything"):
 * a hero's auto hits on a boss land in beats. Each auto hit is banked, and every `every`th one lands the whole bank as
 * one hit (one number, one flash), so each pop is about 3x bigger at the same damage per second. The fire rate is
 * unchanged on purpose: Heat, Resolve, light motes and every per-hit proc still count each hit. A bank older than
 * `hold` s lands on its own, and a bank that would kill lands at once. Pressed abilities, burns and splash never bank.
 */
export const AUTO_BEAT = { every: 3, hold: 1.0 };

export const PARRY = { window: 0.3, block: 0.4, slow: 0.5, stagger: 1.2, bossStagger: 0.5, rest: 0.8 };
/**
 * 1.0 CP2 signature verb, Lumen light motes: every `every`th Sunmote hit drops a mote of light by the foe it struck.
 * A hurt hero (any class) who walks within `reach` takes it and heals `heal` of its max health. A mote lasts `life` s;
 * at most `cap` lie on the floor (the oldest goes).
 */
export const LIGHT_MOTE = { every: 3, heal: 0.06, reach: 26, life: 8, cap: 5 };
/**
 * 1.0 CP2 signature verb, Slagbinder (gunner) charged shot: hold Q to charge the cannon (no shots while charging, `slow`
 * move speed); release after `min` s fires one shot, charged over `time` s: up to `mult` damage, and its pierce grows
 * from SLAG_KIT.cannonPierce to full. A fully charged shot shatters every Brittle foe it passes: `shatter` x its base
 * cannon damage to that foe and every foe within `shatterR`, and the Brittle is spent.
 */
export const CHARGE = { min: 0.25, time: 1.0, mult: 2.5, slow: 0.6, shatter: 1.0, shatterR: 100, slag: 18 };
/** Share of max health Sidestep heals. */
const SIDESTEP_HEAL = 0.03;
/** Share of max health Steady Breath restores, once per fight, to a melee hero below 30%. */
const SECOND_WIND = 0.2;
/** Share of max health Anvil Skin heals before Mended Iron. */
const BASTION_HEAL = 0.1;
/**
 * Group tools (roadmap G1). Each class gets one, and each fires only with more than one
 * hero, so solo play is unchanged.
 */
/** Second capstones (roadmap C5). Each branch's two capstones are offered together; taking one closes the other. */
export const CAPSTONES_2 = {
  /** Cinder Tide: Flame Wave all around you, and fire at your feet (radius, damage per second, seconds). */
  tideZoneR: 70, tideZoneDps: 14, tideZoneTime: 3,
  /** Searing Bloom: a crit splashes this share of the hit onto foes within this radius, and burns the target. */
  bloomShare: 0.6, bloomRadius: 90, bloomBurnDps: 30, bloomBurnTime: 3,
  /** Ashen Mantle: damage taken is cut by this share for this long after Blink. */
  mantleCut: 0.4, mantleTime: 3,
  /** Open Veins: bleed damage multiplier. */
  veinsMult: 1.6,
  /** Killing Rhythm: swing speed per stack, stack cap, and the longest gap that keeps the rhythm. */
  rhythmStep: 0.04, rhythmMax: 10, rhythmGap: 1.2,
  /** Iron Vigil: Anvil Skin's length. */
  vigilTime: 10,
  /**
   * Grudge: every this-many hits taken, the Bulwark lashes out at every foe within the radius,
   * for a flat amount plus this share of the damage those hits did, and staggers them.
   */
  grudgeEvery: 4, grudgeRadius: 150, grudgeDamage: 30, grudgeShare: 2, grudgeStun: 0.5,
  /** Shield Wake: the shockwave where Charge lands (radius, damage, stun seconds). The same on every foe since batch 19 (25 Dec 2026): tripled on
   * big foes it ended a solo boss in 43 s, against 86 with Warpath and 96 with Thornwall. balance.md "The Bulwark's play-changers". */
  wakeRadius: 120, wakeDamage: 80, wakeStun: 1,
  /** Thornwall: the share of each hit always turned back (it hits every foe around you). One thing per card since 12 Dec:
   * the old "Shield Sweep x3 while Anvil Skin is up" half went, and the share grew from 0.15 (bot wins Kiln t1/Foundry t4/Glarewell t7 seeds 1-16: 43/48, main 44/48). 0.75 since batch 10
   * step 6 (17 Dec): at 0.5 it won Wrackline t13 22/40 against Shield Wake 36 and Warpath 31 (each alone); 0.75 wins 30/40. */
  thornReflect: 0.75,
  /** Thornwall: every blow the Bulwark takes or parries also hits the elites, rares and bosses around it (and the one that struck) for this much, at
   * most once per `thornRest` s. A boss lands about 10-20 blows a fight and they are soft, so the share alone was 2% of its health (batch 19, 25 Dec 2026). */
  thornBlow: 300, thornRest: 1,
  /** Warpath: the blast hits elites, rares and bosses this many times as hard (batch 19: 86 -> 77 s on a solo boss). */
  warpathBig: 1.5,
  /** Conflagration: the blast's extra hit on the orb's own target, as a share of the orb's damage. 2 since batch 10 step 6
   * (17 Dec): at 0.5 it was the weak play-changer everywhere (each changer alone, seeds 1-20: Kiln t1 14/20 vs 20/20,
   * Foundry t4 boss 127 s vs 66-72, Glarewell t7 21/40 vs 27-28/40), so the other two filled over 40% of winning builds.
   * 1.5 since batch 19 (25 Dec 2026): the planted orbs (PLANT) had since made it the strong one, a solo boss in 50 s. balance.md "The Emberwright's play-changers". */
  conflagSelf: 1.5,
  /** Noonfire: Sunmote damage multiplier against elites, rares and bosses. */
  noonfireMult: 1.15,
  /** Haven: damage taken is cut by this share inside your own Sanctuary. */
  havenCut: 0.3,
  /** Haven: and the Lumen's hits land harder while it stands there. 0.35 since batch 19 (25 Dec 2026, was 0.25), with the
   * two below: the Lumen stood in the circle for 13% of a boss fight, so a solo boss took 85 s against 59 with High Noon. balance.md "The Lumen's play-changers". */
  havenDmg: 0.35,
  /** Haven: and the Sanctuary lasts this many seconds longer (it doubles the plain 6). */
  havenLast: 6,
  /** Haven: and costs this share of its light (60 -> 20). It has to cost less than Radiant Burst (25), or the Burst spends the light first: at 60 the
   * circle sat ready and unpaid for in 76% of a room fight, and at 30 a hurt Lumen still never raised it. */
  havenCost: 1 / 3,
  /** Chorus: every this-many Sunmotes, the target is struck twice. */
  chorusEvery: 8,
};

/**
 * Defence branches (Emberwright Ashguard, Slagbinder Crust): enough damage that a run committed to them
 * still finishes a boss before it enrages. Ring of Ash reach and damage; Cinder Skin and Mend in Embers
 * add damage per rank; Clinker Heart hits harder while the Slagbinder is plated.
 */
export const DEFENCE_BRANCH = {
  ringDamage: 45, ringR: 200, clinkerDmg: 0.5,
  /** Twin Coat (Forge): damage while plated. */
  twinDmg: 0.4,
};

/**
 * One clear thing per Spark card (clarity pass 5, 12 Dec 2026, from Steve's son's playtest: cards with 2-3 effects lose a
 * kid). The defence cards lost their "+X% damage" riders (and Renewal its max health); each one's own effect grew to
 * make up for it. Per rank.
 */
export const ONE_THING = {
  /** Mend in Embers and Renewal: health healed every second. */
  mendRegen: 2, renewalRegen: 2.5,
  /** Cinder Skin: max health (and healed at once). */
  skinHp: 40,
  /** Gleam Guard: Radiant Burst shields you for this share of your max health. */
  gleamShield: 0.12,
  /** Kindled Ground: burning ground damage per second. */
  groundDps: 12,
  /** Planted Heels: share of each hit taken away (armour). */
  heelsArmor: 0.07,
  /**
   * Momentum (Bulwark): seconds off Charge's cooldown. 15 Dec 2026: was 3, so rank 3 took the 9 s Charge to 0 and the
   * Bulwark charged every global cooldown; each Charge stuns its target 0.8 s, so the Iron Uncle stood stunned the whole
   * fight and never cast (Hammerdeep t4 party, 12 of 60 bot runs). Now 2 a rank and never under `chargeMinCd`.
   */
  chargeCd: 2,
  /** Charge's cooldown never drops below this (Momentum + the Battering Ram tree). */
  chargeMinCd: 3,
  /** Searing Radiance (Lumen): basic attack damage. Was 0.15: the Lumen lost Renewal's and Gleam Guard's damage riders. */
  radiance: 0.2,
};

/** Party cards (Season 2): deep talent cards offered only with 2 or more heroes. Per rank unless noted. */
export const PARTY_CARDS = {
  leeRadius: 200, leeCut: 0.04, broadHeal: 0.06, frontMend: 0.04, wideDawn: 0.2, turnedBack: 0.06,
  breathRange: 300, breathHeal: 0.04, kindleTime: 2, kindleRadius: 60, warmRadius: 260, warmRegen: 0.2,
  standTime: 1, shellRadius: 50,
};

/**
 * Batch 16 step 5zu (5zr panel, 3 testers: "a wasted tap costs the cooldown"): Quench (Kick, Shield Toss, Hush...)
 * pressed with no cast in reach goes on this short lockout, not half its cooldown, so a tap a beat early can be tried
 * again before the cast lands. The small bolt casters threw on a miss is gone: no tester saw it, and a 1 s bolt would
 * let a ranged hero shoot on the move (STRICT plant, Steve 14 Dec). Bots never press it with nothing to stop.
 */
export const QUENCH_MISS_CD = 1;

export const GROUP_TOOLS = {
  /** Emberwright, Kindling: Combustion lifts allies within this radius by this much damage for this long. */
  kindleRadius: 320, kindleMult: 1.1, kindleTime: 6,
  /**
   * Lumen, Purify: Hush with nothing to silence clears Slag Grip from an ally within this range.
   * It doesn't heal and doesn't clear Sundered: an 8% heal on top took a 4-hero party from 40 to 57
   * wins in 60 and a Bulwark + Lumen pair from 15 to 47, and clearing Sundered undoes the tank swap.
   */
  purifyRange: 500,
  /** Bulwark, Called Out: Shield Toss with nothing to interrupt taunts the boss within this range. */
  callOutRange: 420,
};
/** Health each Sunmote hit gives the Lumen. */
const SUNMOTE_HEAL = 1;
/**
 * Batch 16 step 5zs part 2 (5zr panel, co-op duo: "make the healer matter: let me heal a friend"). The Lumen taps a party
 * row to aim at that friend: her next Radiant Burst or Sunlance also sends a bolt of light to them, wherever they stand
 * within her reach, and heals `share` of their max health (Radiant Burst's 15 is 15% of a level-1 hero; at tier 12 it is
 * about 2% of a friend). Until then her Sunmote heals go to them too. The aim waits while the friend is full or out of
 * reach, and goes when it lands, the friend goes down, or the row is tapped again. Numbers open to Steve's veto.
 */
export const HEAL_AIM = { share: 0.15 };
/**
 * Batch 16 step 5zy (Steve's pick, 22 Dec 2026): a heal on another hero under this share of their max health is still
 * applied, but its event is marked small and draws no number. Measured: 92-94% of a Lumen's heals on friends (Sunmote
 * ticks on nearly full friends) were +1 / +2, under 1% (docs/design/party-share.md).
 */
export const HEAL_SMALL = 0.01;
/** Shield Sweep damage multiplier against elites and bosses. */
const SWEEP_BIG_MULT = 1.15;
/** Duskblade Open Wounds: how long a swing's cut halves the foe's healing. */
const OPEN_WOUNDS_TIME = 3;
/** Resolve a Bulwark spends to smother a Sluice Crawler's bloom. */
const SMOTHER_COST = 10;
/** Lumen: Sunmote reach and the most Brilliance (stored overheal) it can hold. */
/** Long Note: extra Sunmote damage per rank (0.1 until 24 Dec 2026, when it also stretched her attack's reach). */
const LONG_NOTE_DMG = 0.15;
/** How far the Lumen's heals reach a friend. Her attacks stop at LUMEN_REACH. */
const LUMEN_RANGE = 500;
const LUMEN_MAX_BRILLIANCE = 200;
/** The Slagbinder, the fifth class: an off-tank and support hybrid (docs/skills.md). */
export const SLAG_KIT = {
  lobEvery: 0.7, lobRange: 340, lobDamage: 20, lobSplash: 14, lobSplashR: 50, lobSlag: 4,
  slagPerDamage: 0.5,
  plateShare: 0.15, plateTime: 6, plateBurst: 40, plateBurstR: 90, plateRange: 300,
  interposeLeap: 150, interposeRange: 450, interposeTime: 3, interposeShare: 0.6, interposeCut: 0.3,
  plateMend: 1, shellTime: 5, shellCut: 0.35, shellRadius: 160,
  brittleMult: 1.15, brittleTime: 6,
  bellowsThreat: 2, anvilPlate: 0.75, anvilShell: 2, bellowsInterpose: 1,
  anvilArmor: 0.35, anvilHp: 40,
  /** Party only: the Anvil's damage cut when it has allies (a party tank also has a healer). */
  partyAnvilArmor: 0.2,
  everMoltenRefund: 15, heartAt: 0.3, heartShare: 0.25, heartEvery: 30,
  /** Slag Tide: the wave Recoil leaves where the leap began. It broke at the landing until 25 Dec 2026, 150 px from the foes, and hit almost nothing. balance.md "The Slagbinder's play-changers". */
  tideRadius: 120, tideDamage: 60, tideStun: 1,
  hailEvery: 4, shatterMult: 1.25,
  /** Party only: Cooling Shell's cut on allies (its own wearer keeps shellCut), and plating poured on an ally. */
  allyShellCut: 0.2, allyPlate: 0.5,
  /** Party only: how much harder Brittle foes take hits from the Slagbinder's allies (its own hits use brittleMult). */
  allyBrittle: 1.15,
  /**
   * Solo only: a Bellows Slagbinder's damage when alone (design, 25 Nov). It was the slowest class everywhere, and a third
   * to a half of its Kiln 6/8 losses were the boss timer: 1.2 takes Kiln 8 from 20.7 to 29.0 of 40 (inside the L7 +-15 gate,
   * +13.3 over the Emberwright: a watch item) and its delve from 624 to 539 s. See docs/skills.md.
   */
  soloDmg: 1.2,
  /** Party only: a Bellows Slagbinder's damage when it has allies. */
  partyDmg: 0.7,
  /** The Flue (raid 4) is a damage race, where the Bellows' Brittle and sustain count for less: a lighter party cut there. */
  fluePartyDmg: 0.85,
  /**
   * The gunner (Steve 25 Nov: "a slower sniper type that fires a gun or cannon slowly but does heavier damage"; brief section 5).
   * The Slag Lob becomes a slow Cannon shot that pierces in a line, the Anvil stance goes (the Bulwark is the only tank),
   * Interpose is a self leap (Recoil), and the gunner has less health. The gunner uses gunnerSoloDmg alone instead of soloDmg.
   */
  cannonEvery: 1.6, cannonRange: 340, cannonDamage: 62, cannonWidth: 22, cannonPierce: 0.5, cannonSlag: 9, gunnerHp: 35,
  /**
   * Solo only: the gunner's damage when alone (classes, 26 Nov). With its tree it won 198-199 of 200 at one hard tier per
   * solo dungeon (heroes-r2, 40 seeds), against 171-185 for the Lumen and Emberwright; at 0.88 it is 188-194, delves
   * 169-316 s. 0.85 measured the same, so wins sit near the ceiling there. Parties keep partyDmg.
   */
  gunnerSoloDmg: 0.88,
};

/** Ability options (ALT_ABILITIES in content/classes.ts): tuning. */
export const ALT_KIT = {
  emberWardShare: 0.25, emberWardTime: 3, emberWardBurn: 12, emberWardBurnTime: 3,
  hamstringDamage: 55, hamstringBleed: 12, hamstringRadius: 120, hamstringTime: 4, slowNormal: 0.5, slowBig: 0.2,
  cryTime: 5, cryCut: 0.25, cryRadius: 200, cryHeal: 0.15,
  wellTime: 6, wellRadius: 90, wellHeal: 3,
  pitTime: 5, pitRadius: 80, pitDps: 10, pitSlowNormal: 0.4, pitRange: 340,
  /** Wide Cut (Duskblade R, level 12) and Quicken (Duskblade E, level 16). */
  wideCutDamage: 110, wideCutRadius: 150, wideCutBleed: 10, quickenTime: 5, quickenHaste: 0.4,
  /** Clout (Bulwark Q, level 12) and Gather (Bulwark E, level 16). */
  cloutDamage: 120, cloutSplash: 50, cloutSplashR: 90, cloutMend: 0.5, cloutStun: 1, cloutStunBig: 0.3,
  gatherRadius: 260, gatherTime: 4, gatherCut: 0.2, gatherResolve: 10, gatherStunBig: 0.8,
  /** Sunlance (Lumen Q, level 12) and Canopy (Lumen R, level 16; reuses Sanctuary's ground, radius and timer). */
  sunlanceDamage: 95, sunlanceHeal: 15, canopyCut: 0.25, canopyBurn: 0.5,
  /** Ember Dart (Emberwright Q, level 12) and White Heat (Emberwright R, level 16). */
  emberDartDamage: 110, emberDartBurn: 15, emberDartBurnTime: 4, emberDartRange: 340, whiteHeatDamage: 200, whiteHeatRadius: 200, whiteHeatShove: 80, whiteHeatBurn: 20, whiteHeatBurnTime: 4, whiteHeatLeap: 340,
  /**
   * Slag Spray (Slagbinder Q, level 12): a cone of molten slag; the splashback plates the gunner at sprayPlate of
   * Molten Plating's thickness. Slag Mortar (Slagbinder R, level 16): a shell that lands on a foe in reach.
   */
  sprayDamage: 75, sprayReach: 240, sprayHalf: 35, sprayShove: 50, sprayPlate: 0.5,
  mortarDamage: 110, mortarRadius: 110, mortarRange: 340, mortarStun: 1,
};

/** 1.0 CP4: the Blueprints a hero brings, kept to its own class's BLUEPRINTS ids (undefined when none). */
function blueprintsFor(cls: ClassId, ids: readonly string[] | undefined): TalentId[] | undefined {
  if (!ids?.length) return undefined;
  const own = sparkPool(cls, ids);
  const out = [...own.plain, ...own.change].filter((id) => ids.includes(id));
  return out.length ? out : undefined;
}

/** 1.0 CP4 step 4: the Relic Blueprints a hero brings (RELIC_BLUEPRINTS ids; every class keeps them). */
function relicBpsFor(ids: readonly string[] | undefined): RelicId[] | undefined {
  const out = ids?.filter(isRelicBlueprint);
  return out?.length ? out : undefined;
}

/** A hero's ability options for a run: `alts` by id (cleaned), else `alt` as the class's level-8 option. */
function altsFor(cls: ClassId, o: { alt?: boolean; alts?: AltId[] }): AltId[] | undefined {
  const ids = o.alts ? cleanAlts(cls, o.alts) : o.alt ? [ALT_OPTIONS[cls][0].id] : [];
  return ids.length ? ids : undefined;
}

/** Slagbinder stance, picked before the run and kept all run: Anvil tanks, Bellows fills a damage slot. */
export type Stance = 'anvil' | 'bellows';

/** High Noon and Choir of Dawn, reworked in L7 because both added almost nothing (see docs/skills.md). */
/**
 * Lumen vs Snuffers (15 Dec 2026, follow-up to PR #1211): every hit a Lumen lands on a Snuffer is multiplied by `dmg`
 * (damageEnemy): its light burns the thieves of light. The Sunmote is one bolt with no splash, so in the Banked Queen's
 * fight the Lumen could not keep up with her three Snuffer sources (Snuffer Hunt, Snuffer Tide, Coal Brood): they
 * lunged in, each touch dimmed the coal, it froze and burned down. Avg bot, 16 seeds a cell, before -> after (seeds
 * 1-16 / 17-32): Coldmarrow t4 (hero-t4) 10/6 -> 12/14, t5 (hero-t4) 8/8 -> 13/14, t6 (hero-t6, with ENTRY_BOSS
 * coldmarrow 6 cls lumen 1.2 so her fight stays ~74 s, it ran 50 s at x3 alone) 6/3 -> 12/10. Tried and dropped: a
 * Sunmote that shoots a foe beside the hero before the boss (wins unchanged, slower), Radiant Burst relighting the coal
 * (no more Frozen, wins unchanged: the Snuffers' hits were the killer), less damage taken (HARDER.byClass, wins flat),
 * a lighter boss alone (wins up only with fights under 60 s). Probe: horders/classes/lumen-snuffers/cmlose.ts.
 *
 * Emberwright vs Snuffers (15 Dec 2026, follow-up to the above): the same pile-up took the Emberwright at Coldmarrow t6
 * (hero-t6): 22/48 wins, 21 of 26 losses in the Banked Queen's fight with 6-10 Snuffers on the hero. Its orbs burn a
 * Snuffer `cls.emberwright` times as hard, and ENTRY_BOSS coldmarrow 6 cls emberwright 1.15 keeps her fight in 60-90 s
 * (median 52 -> 60 s at x2 alone, 65 s with it). Avg bot, seeds 1-48: t6 22/48 -> 34/48, boss losses 21 -> 9; t4 and
 * t5 (hero-t4, seeds 1-32) 21 -> 20 and 19 -> 20 (noise). x3 was no better than x2 (21/32 vs 23/32).
 */
export const LUMEN_SNUFF: { dmg: number; cls: Partial<Record<ClassId, number>> } = { dmg: 3, cls: { emberwright: 2 } };

export const LUMEN_CAPS = {
  /** noonPer 1.1 since batch 19 (25 Dec 2026, was 1.5): High Noon ended a solo boss in 59 s, under the 60 s floor in half the places. */
  noonEvery: 4, noonBase: 40, noonPer: 1.1,
  choirR: 170, choirDamage: 16,
};

const CAP = { enemies: 900, orbs: 256, gems: 900, zones: 128, telegraphs: 24, strikes: 64, lances: 16, drops: 24, veins: 6, cracks: 4 };

export interface Input {
  /** Desired move direction; any length, normalised inside. */
  x: number;
  y: number;
  /** Ability button pressed this tick (0-3), if any. */
  cast?: number;
  /** The dodge button (ROLL) was pressed this tick. */
  roll?: boolean;
  /** 1.0 CP2: the ability button (0-3) held down this tick (HOLD; Parry, charged shot). */
  hold?: number;
  /** Batch 16 step 5zn: a person's stick or keys (client/GameScene.ts readInput, co-op guests), never a bot's: World.doorAssist. */
  steer?: boolean;
  /**
   * Batch 16 step 5zs part 2: the healer tapped a party row. The hero index whose row was tapped aims the healer's next
   * heal at them (HEAL_AIM); -1 takes the aim off. Only the Lumen in a party uses it; bots never set it.
   */
  aim?: number;
}

export interface Enemy {
  alive: boolean;
  kind: EnemyKind;
  def: EnemyDef;
  x: number;
  y: number;
  px: number;
  py: number;
  hp: number;
  maxHp: number;
  touchCd: number;
  orbitCd: number;
  burnDps: number;
  burnT: number;
  /** The hero who last lit the burn or bleed (the Colossus judges its ticks from where they stand). */
  burnBy?: number;
  /** Duskblade Open Wounds: while above 0, this foe takes half healing. */
  woundT: number;
  flash: number;
  abilityT: number;
  spawnedAt: number;
  /** BOSSV2: when a hero last hit it (Vorhulm the Glutton Gorges after KILN_V2.gorgeQuiet s without one). */
  hitAt?: number;
  /** Character tree, Kickback: which hero this foe last hit, and when. */
  struckBy?: number;
  struckAt?: number;
  /** Current cast ('' when not casting); shown on cast bars. */
  castId: string;
  castName: string;
  castT: number;
  castDur: number;
  interruptible: boolean;
  stunT: number;
  /** Kilnstopper 3-piece: takes extra damage after being interrupted. */
  exposedT?: number;
  /** The opening: a Quenched caster is staggered, taking FIRST_DELVE.stagger.taken times the damage while this runs. */
  staggerT?: number;
  /** Slagbinder: the run time until which this foe is Brittle (takes more damage from everyone). */
  brittleUntil?: number;
  /** LAST_FOE: the room's last big foe, alone long enough to crack: it takes more and strikes sooner until it falls. */
  cracked?: boolean;
  /** Hamstring and Cinder Sump: the run time until which this foe is slowed, and its speed factor. */
  slowUntil?: number;
  slowMult?: number;
  /** Ember Twins: the fallen twin's maxHp while this one casts Rekindle (design, 25 Nov: it returns at half of that). */
  rekindleHp?: number;
  /** Damage taken during the current Kindle cast; enough of it breaks the cast. */
  /** Spare per-enemy timers and counters for scripted abilities. */
  aux: number;
  aux2: number;
  /** Glass Warden: health each hero (by index) has lost to the Mirror Ward now up (FOUNDRY.mirrorCap). Host only. */
  mirrorTook?: number[];
  /** Warded Omen: remaining shield, and whether it has been granted yet. */
  ward: number;
  warded: boolean;
  /** C2: index into NAMED_TITLES (-1 for an ordinary foe), and into AFFIXES. */
  named: number;
  affix: number;
  /** Phase 18 Halls: the map pack (World.halls.packs index) this foe belongs to; set only on Halls runs. */
  pack?: number;
  /** FILL_AIM: in a run with Fill bots, this trash foe goes for a real (non-bot) hero instead of following threat. */
  aimReal?: boolean;
  /** FILL_BOT_AIM (batch 16 step 5b): in a run with Fill bots, the Fill bot (hero index) this trash foe goes for, or undefined. */
  aimBot?: number;
  /** Backstab (BACKSTAB): the way this foe faces, turned toward where it moves or its target. */
  face?: number;
  /** FOE_AI lunge: seconds until it may lunge again, wind-up left (red lane showing), dash left, and the lane's angle. */
  lungeT: number;
  lungeW: number;
  lungeD: number;
  lungeA: number;
  /** Halls: where it was last heading round the walls (hallsWay), so it keeps to it. */
  way: WayMemo;
  /** BOSS_RUSH: seconds her target has stayed out of her reach. */
  farT?: number;
  /** BOSS_RUSH: the length of the lane she showed (she rushes that far). */
  rushLen?: number;
  /** RESTLESS: seconds since she last landed a hit on any hero. */
  restCalm?: number;
  /** RESTLESS: how many times she has gone Restless since her last hit (0 = calm; she walks faster while above 0). */
  restN?: number;
  /** RESTLESS: warning left before her Restless move lands (0 = none showing). */
  restWarn?: number;
  /** RESTLESS: a Hound she called; it lunges even in the opening (the red-lane lesson is behind the hero by then). */
  restHound?: boolean;
  /** FOE_SWING: wind-up left on its swing (0 = not swinging), and the way the swing points. */
  swingT: number;
  swingA: number;
}

export interface Orb {
  alive: boolean;
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  life: number;
  target: number;
  dmg: number;
  /** Hero index that fired it. */
  owner: number;
  /** Piercing Cinders: foes it can still pass through, and the last one it hit. */
  pierce: number;
  lastHit: number;
}

export interface Gem {
  alive: boolean;
  x: number;
  y: number;
  px: number;
  py: number;
  value: number;
  pulled: boolean;
  /** Co-op: the hero this gem is flying to. */
  to?: number;
}

export interface Zone {
  alive: boolean;
  x: number;
  y: number;
  r: number;
  dps: number;
  life: number;
  maxLife: number;
  tickT: number;
  /** Hero index that made it. */
  owner: number;
}

export interface Telegraph {
  alive: boolean;
  shape: 'circle' | 'cone';
  x: number;
  y: number;
  r: number;
  angle: number;
  arc: number;
  t: number;
  dur: number;
  dmg: number;
  /** 'hit' damages whoever is inside; 'soak' punishes the raid if nobody stands in it. */
  /** 'bloom' (Sluice Crawler) also heals any enemy inside when it bursts. */
  kind: 'hit' | 'soak' | 'bloom';
  /** Enemy whose cast created it; interrupting that enemy removes it. */
  owner: number;
  /**
   * What the loss screen names its hit by when it has no owner (telegraphCause): the foe whose finished cast let go of
   * it, or the hazard or Omen that drew it. Left out, the hit reads "red marks on the floor".
   */
  cause?: string;
  /** Batch 16 step 5c: the name of the cast that drew this mark ("Ground Pound"), '' if none (World.blowFor). */
  blow?: string;
  /** Twice Fired (an Omen): this is the second burst, so it doesn't fire again. */
  echo?: boolean;
  /**
   * Drawn only: which boss Fury move this mark is, so the client can draw its art inside it (client/propart.ts, GameScene
   * furyMarkArt): 'lob', 'gust', 'vent', 'inhale', 'beam', 'tide', 'flood', 'anvil', 'run', 'hook', 'stamp', 'tine', 'flame'.
   * '' for every other mark. No rule reads it.
   */
  art?: string;
  /** The hero was inside when it appeared (so leaving it before it lands is a dodge). */
  wasIn?: boolean;
  /** Co-op: bit i set if hero i was inside when it appeared. */
  inMask?: number;
  /**
   * The Pressworks' Downstroke (DOWN_TURNS): the hero whose turn it is to stand under this plate, fixed when it appears.
   * Bots leave another hero's turn to them, so a turn nobody takes is missed. -1 on every other mark.
   */
  turn?: number;
}

export interface Drop {
  alive: boolean;
  x: number;
  y: number;
  item: Item | null;
}

/** Coldmarrow phase 2: a crack in the frozen river, a straight strip of open water across the arena. */
export interface Crack {
  alive: boolean;
  /** A point on the crack's centre line, and the line's direction. */
  x: number;
  y: number;
  angle: number;
  /** Seconds since it appeared: it is a warning until COLD.crackWarn, then open water until COLD.crackWarn + COLD.crackOpen. */
  t: number;
}

/** The Wrackline: a raft drifting round the arena. Standing on one anchors you against the undertow. */
export interface Raft {
  /** Angle on its drift circle (radians) and the drift circle's radius. */
  a: number;
  ring: number;
  /** +1 or -1: which way round it drifts. */
  dir: number;
  x: number;
  y: number;
  /** Seconds left sunk by Hessa's Sink (0 = afloat). */
  sunkT: number;
}

export interface Vein {
  alive: boolean;
  x: number;
  y: number;
  progress: number;
}

export interface Gate {
  kind: GateKind;
  encounter: EncounterId;
  x: number;
  y: number;
  r: number;
}

export interface Strike {
  alive: boolean;
  x: number;
  y: number;
  r: number;
  t: number;
  dmg: number;
}

export interface Lance {
  alive: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
}

export interface Player {
  /** Batch 16 step 5zs part 2: the Lumen's aimed friend (a hero index), set by Input.aim, until the aimed heal lands (HEAL_AIM). */
  healAim?: number;
  /** The Coldmarrow: Hearthcoal warmth (0 to 1), its light radius in world units, and Chill stacks (frozen at COLD.frozenAt). */
  coal?: number;
  coalR?: number;
  chill?: number;
  chillT?: number;
  /** Phase 15 Y10: share of max health this hero has lost in the current fight (for the dungeon's stir). */
  stirHurt?: number;
  /** The loss screen's "what hurt most": health lost this fight by what took it (foe names, 'Lava', 'Burnout'...), and the last blow. */
  hurtBy?: Record<string, number>;
  lastHurtBy?: string;
  /** Batch 16 step 5zzzq: the same loss by attack, where it had a name: by what took it, then the attack ("Cousin Fork": "Bellow Slam"). */
  hurtMoves?: Record<string, Record<string, number>>;
  /**
   * Batch 16 step 5c: the attack's own name behind the last blow ("Ground Pound"), when it was a foe's named cast or a
   * mark that cast drew; '' or unset for a swing, a hazard or anything without a name. The down banner and the end
   * screen name it (sim/mastery.ts blowLine). Cleared with hurtBy.
   */
  lastBlow?: string;
  /** Batch 16 step 5zzs: the last blow was a foe's plain swing (runSwing), so the loss tip is about swings, not red ground. */
  lastSwing?: boolean;
  /** Batch 16 step 5zzzv: the last blow was a boss's blow on its target that nothing dodges (sim/mastery.ts TANK_HITS), not a red mark of the same cast. */
  lastTankHit?: boolean;
  /** Hammerdeep: Slag Grip stacks (an ally's heal clears them) and Sundered time left. */
  slag?: number;
  /** P1 weekly quests: casts this hero interrupted this run. */
  interrupts?: number;
  /** Heals this hero landed on another hero (healAllies); the client's bot pings read it (client/botpings.ts). */
  healsGiven?: number;
  /** Batch 16 step 5zy: effective healing this hero gave other heroes this run (healAllies), for the end screen's share. */
  healDone?: number;
  /** Batch 16 step 5zzzzf: party runs: the damage aimed at this hero over the run, before armour, shields and blocks (partyShare). */
  faced?: number;
  /**
   * 1.0 CP2 mastery card (sim/mastery.ts): red blows aimed at this hero (it stood in the tell when it appeared, or when it
   * landed) and the ones it walked or rolled out of; casts it could have Kicked (a kick class with F open) that went off.
   */
  tells?: number;
  dodges?: number;
  castsMissed?: number;
  sunderT?: number;
  /** Relay (verb set): seconds left of the damage bonus from a soak. */
  relayT?: number;
  /** Crawsplitter (verb set): seconds left of the damage bonus after the Craw breaks. */
  freedT?: number;
  /** Raid 2: seconds left inside Old Vorhulm (swallowed: can't act, can't be hit, digests at 0). */
  swallowT?: number;
  /** Raid 4: seconds left before this hero can hold a Decree again (after passing one on). */
  spentT?: number;
  /** The Pressworks: seconds left Pressed after taking a Downstroke (a Pressed hero can't take the next one). */
  pressedT?: number;
  /** The Pressworks: the run time this hero last had a Downstroke turn or took one (DOWN_TURNS: the next turn goes to who waited longest). */
  downTookAt?: number;
  /** The Pressworks (DOWN_TURNS.owed): this hero let a Downstroke turn go by, so the next plate is theirs again. */
  turnOwed?: boolean;
  /** The Pressworks: Downstroke turns this hero has let go by in a row (DOWN_TURNS.owedMult). */
  turnMissN?: number;
  /** Co-op: the run time until which an Emberwright's Kindling lifts this hero's damage. */
  kindleUntil?: number;
  /** Ashen Mantle: the run time until which this hero takes less damage. */
  mantleUntil?: number;
  /** Killing Rhythm: swings in a row, and when the last one landed. */
  rhythmN?: number;
  lastSwingAt?: number;
  /** Hits taken toward the next Grudge lash (Bulwark), and Sunmotes fired (Chorus). */
  grudge?: number;
  grudgeDmg?: number;
  motesFired?: number;
  /** Slagbinder: its stance, plating on this hero (until when, how much, who poured it), Interpose cover, Cooling Shell, Lobs thrown, Clinker Heart. */
  stance?: Stance;
  /** Ability options (ALT_OPTIONS) this hero swapped in, at most one per slot. */
  alts?: AltId[];
  /** 1.0 CP4: the Blueprints this hero's account holds (BLUEPRINTS ids); each adds a Spark to the draft pool. */
  blueprints?: TalentId[];
  /** 1.0 CP4 step 4: the Relic Blueprints this hero's account holds; each adds a Relic to the Relic pick's pool. */
  relicBps?: RelicId[];
  /** Batch 16 step 5zzzzx: the skill trick this hero wears (content/tricks.ts): that Fusion's own effect, all run, or a chest's on one skill (content/chesttricks.ts). */
  trick?: TrickId;
  /** Batch 20 step 2: Lent Heat's free press (until when, and the slot that lent it) and Fast Bellows' end. */
  lentUntil?: number;
  lentBy?: number;
  bellowsUntil?: number;
  /** Character level that sets which action-bar slots this hero has unlocked (SLOT_UNLOCK in content/classes.ts). Unset means all 4. */
  unlockLevel?: number;
  /** Slots open whatever unlockLevel says (WorldOptions.bonusSlots: the opening's Forge upgrade). */
  bonusSlots?: number[];
  /** Muster, Glow Pool, Cinder Sump and Quicken timers and positions. */
  cryUntil?: number;
  quickUntil?: number;
  /** Gather (Bulwark E option): takes less damage until then. */
  gatherUntil?: number;
  /** Canopy (Lumen R option): the Lumen's Sanctuary ground is a Canopy (no heal, half burn, cuts damage). */
  canopy?: boolean;
  /** Under a Lumen's Canopy until then (refreshed each pulse). */
  canopyUntil?: number;
  wellUntil?: number;
  wellX?: number;
  wellY?: number;
  wellT?: number;
  pitUntil?: number;
  pitX?: number;
  pitY?: number;
  plateUntil?: number;
  /** Plating left (its own pool, apart from ward: it stops blows, never unblockable ticks), and how much was poured. */
  plate?: number;
  plateAmt?: number;
  plateBy?: number;
  interposeUntil?: number;
  interposeBy?: number;
  shellUntil?: number;
  lobs?: number;
  heartReadyAt?: number;
  x: number;
  y: number;
  px: number;
  py: number;
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  xpToNext: number;
  pendingLevels: number;
  /** Batch 16 step 5zzzk: Sparks still to take from the cards on screen (a deal of three gives up to DEAL_TAKES). */
  dealTakes?: number;
  /** The Spark just taken from the deal still on screen (its second pick waits). */
  dealTook?: TalentId;
  /**
   * Design 11 Dec (playtest: Mend in Embers in every draft): the plain Sparks the last draft showed, with the rank each
   * offered. One the hero passed on sits out the next draft when another card can fill its place (rollDraft).
   */
  lastPlain?: DraftOption[];
  /** 1.0 CP2: a Relic pick is waiting (after the door guard), the Relic carried, and whether a Spare Wick has caught them. */
  relicPick?: boolean;
  /** Top ten step 5: the Relic pick waiting is the Sealed Jar's swap (the held Relic is offered too). */
  relicSwap?: boolean;
  relic?: RelicId;
  relicSpent?: boolean;
  /** Kiln Wash (a Relic): when it last turned a blow aside. */
  washAt?: number;
  /** Set timers (R4): Kilnstopper damage, time on the move and a charged Tidewalker hit, Glarewarden damage. */
  kbT?: number;
  moveT?: number;
  moving?: boolean;
  surge?: boolean;
  gwT?: number;
  gwReadyAt?: number;
  /** Hearthkeeper: Warmth stacks from kills, and seconds since the last kill (a stack fades every SET_TUNING.hkFade). */
  warmth?: number;
  warmT?: number;
  /** Wrackrider: seconds standing still, and seconds left Planted, and whether the hero is Planted (still long enough, or on a raft in the Wrackline). */
  stillT?: number;
  /** Kinbound: seconds left Covered (an ally healed you, 2 pieces) and Bonded (you covered an ally, or one covered you, 3 pieces). */
  coverT?: number;
  bondT?: number;
  plantT?: number;
  planted?: boolean;
  /** PLANT: seconds since this hero last moved or rolled (ranged autos wait for PLANT.settle). */
  standT?: number;
  /** Batch 16 step 5zn: the stick angle a wall stopped and doorAssist is sliding along it (kept while it stays the same). */
  doorSlide?: number;
  /** Co-op, while downed: seconds an ally has stood on this hero (G6 in-fight revive). */
  reviveT?: number;
  volleyT: number;
  rainT: number;
  lanceT: number;
  orbitAngle: number;
  hurtFlash: number;
  facing: number;
  heat: number;
  /** Remaining cooldown per action-bar slot. */
  cds: number[];
  gcd: number;
  shieldT: number;
  /** Duskblade: swings so far, parry recharge, and a guaranteed crit. */
  swings: number;
  parryT: number;
  nextCrit: boolean;
  /** Vent-Fed: the next Cinder Volley deals double damage. */
  ventVolley?: boolean;
  /** Read the Lane: swings left with the bonus. */
  laneN?: number;
  /** Seconds left on the Hot Heels run boost. */
  hasteT: number;
  /** Dodge roll (ROLL): seconds left rolling, seconds until the next roll, its direction, and blows rolled through. */
  rollT?: number;
  rollCd?: number;
  rollAng?: number;
  rolled?: number;
  /** Rolls started this run (the opening's end card: "Rolled N"). */
  rolls?: number;
  /** 1.0 CP2 hold verbs (HOLD): the slot held (-1 or unset: none) and for how long. */
  holdSlot?: number;
  holdT?: number;
  /** Parry (PARRY): when the shield was last raised, whether this raise has a parry window, and parries made. */
  raiseAt?: number;
  parryOpen?: boolean;
  /** Thornwall: when it last struck back at a big foe. */
  thornAt?: number;
  parries?: number;
  /** Light motes (LIGHT_MOTE): Sunmote hits toward the next mote. */
  moteHits?: number;
  /** Stored extra Blink charges (Hot Heels rank 2) and the timer refilling one. */
  blinkCharges: number;
  blinkChargeT: number;
  /** Bulwark: absorb shield, its refresh timer, Anvil Skin time left, damage Anvil Skin stopped, Shield Echo timer and angle. */
  ward: number;
  wardT: number;
  bastionT: number;
  /** Character tree, Onrush: seconds left of the cut after a Charge. */
  onrushT?: number;
  /** Rim Rush (Fusion, top ten step 3): seconds left in which the next Rim Smash hits harder after a Charge. */
  rushT?: number;
  /** Shear Spin (Fusion): Rending Dash landed, and the next swing is its spin. */
  spinNext?: boolean;
  prevented: number;
  echoT: number;
  /** Bulwark: the foe its shield faces (the last Shield Sweep target); its hits are partly blocked. */
  guardId: number;
  /** Bulwark: direction of the last Shield Sweep; big foes in front of it are blocked too. */
  guardAng: number;
  echoAng: number;
  /** Lumen: stored overheal, Sanctuary and healing pool timers and centres, High Noon timer, Martyr's Halo used this fight. */
  brilliance: number;
  sanctT: number;
  sanctX: number;
  sanctY: number;
  sanctTick: number;
  poolT: number;
  poolX: number;
  poolY: number;
  noonT: number;
  haloUsed: boolean;
  /** Melee Steady Breath: used this fight. */
  windUsed: boolean;
  /** Mirrorstep: afterimage time left and where it stands. */
  imageT: number;
  imageX: number;
  imageY: number;
  /** Tethered Shield: the caster the shield hit, and how long Charge may rush it. */
  tossId: number;
  tossT: number;
  /** Banked Flame: orbs fired. Worrying Edge: the swing target and its stacks. */
  orbsFired: number;
  worryId: number;
  worryN: number;
  /** AUTO_BEAT: auto damage banked on boss `beatI` (`beatN` hits since `beatAt`; `beatCrit` if any of them crit). */
  beatI?: number;
  beatN?: number;
  beatAmt?: number;
  beatAt?: number;
  beatCrit?: boolean;
}

export type SimEvent =
  /** `hero`: who landed it (World.acting), so a screen can tell its own hits from an ally's. */
  | { type: 'hit'; x: number; y: number; amount: number; crit: boolean; hero?: number; /** Phase 16 U2: an Ashwall's shield cut this hit (its front, or a foe sheltering behind it). */ glance?: true; /** A pressed ability hit a boss (ABILITY_IMPACT): the client gives it the heavy hit's feel. */ press?: true; /** The foe struck, so the hit sounds like what it hit (clay, iron, fire, steam, glass; client/audio/cues.ts MATERIAL). */ kind?: EnemyKind; /** The foe slot struck (batch 15 step 9): the client flashes and pushes that foe. Its x/y are where it stood when struck; it may move later in the same tick, so a search by position missed 57% of hits. */ foe?: number }
  | { type: 'kill'; x: number; y: number; kind: EnemyKind }
  /** name: batch 16 step 5k, a big hit's words (sim/mastery.ts bigHitLine), set only at BIG_HIT_SHARE of max health or more. */
  | { type: 'playerHurt'; amount: number; hero?: number; name?: string }
  | { type: 'levelUp'; level: number; hero?: number }
  | { type: 'eliteSpawn' }
  | { type: 'bossSpawn' }
  /** C2: a named elite joined this fight, and one fell. */
  | { type: 'namedKill'; x: number; y: number; name: string }
  | { type: 'namedSpawn'; index: number; name: string; affix: Affix }
  | { type: 'bossEnrage' }
  /** Boil-over (1.0 CP2): the boss glows and taunts, and from now on hits harder every BOIL.every s. */
  /** `line`: the boss's own Boil-over taunt (batch 5 step 5, sim/content/court.ts); none for the Kiln Mother (BOIL_TAUNT.kilnMother) or a boss without lines. */
  | { type: 'boilOver'; line?: string }
  /** The Deeper Door (DEEPER): its fight starts, and later its heat starts rolling through the room. */
  | { type: 'deeper'; stage: 'start' | 'heat' }
  /** CP3 Kiln Mother remake: one of her taunts (sim/content/kilnmother.ts), once per moment per fight. */
  | { type: 'bossSay'; say: KilnSay | CourtSay; line: string; who?: string }
  /** C7: a fight has gone on too long (`warn`: 30 s left; otherwise the fire now takes everything). */
  | { type: 'emberTaken'; x: number; y: number }
  | { type: 'emberEaten'; x: number; y: number; fed: number }
  | { type: 'swallowed'; hero: number }
  | { type: 'digested'; hero: number }
  | { type: 'spatOut'; hero: number }
  | { type: 'wheel'; hero: number }
  /** Phase 15 Y3 Millstone: the Colossus starts or stops grinding round (`dir` +1 or -1). */
  | { type: 'millstone'; stage: 'start' | 'end'; dir: number }
  /** Phase 16 U1: the boss uses her echo's move (`id`, a version id) in her last phase. */
  | { type: 'echo'; id: string }
  /** Phase 15 Y3 Tithe: the Regent's gold circle landed with `n` heroes in it; `ok` when that was enough. */
  | { type: 'tithe'; ok: boolean; n: number }
  | { type: 'meltPulse'; n: number }
  /** Raid 4 (the Flue): a Decree landed on a hero, was passed (`from` to `hero`; `done`: its last pass, so it fades), or burst. */
  | { type: 'decree'; hero: number }
  | { type: 'decreePassed'; from: number; hero: number; done: boolean }
  | { type: 'decreeBurst'; hero: number }
  | { type: 'officePulse'; n: number }
  | { type: 'explode'; x: number; y: number; r: number }
  /**
   * Batch 16 step 5zzzzz: a Fusion's own effect (worn as a skill trick or drafted) plays, on its skill's beat, for its own
   * look and sound. A blow round (x, y) out to `r`, facing `angle`; for one that travels, from (x, y) along `angle` for `r`.
   * `echo`: its other beat (a burning foe bursting for Brush Fire, Charge readying the smash for Rim Rush).
   */
  | { type: 'trick'; id: TalentId | ChestTrickKind; hero: number; x: number; y: number; angle: number; r: number; echo?: true }
  /** Glarewell: a Glare went off; `hit` is whether it caught the hero in the light. */
  | { type: 'glare'; x: number; y: number; hit: boolean }
  | { type: 'brandBurst'; x: number; y: number; r: number }
  /** TOGETHER spread: one hero's mark burst. */
  | { type: 'tgBurst'; x: number; y: number; r: number }
  | { type: 'pillarCrack'; index: number }
  | { type: 'strike'; x: number; y: number; r: number }
  | { type: 'ysFlare'; /** YSMERETV2 stage 2: a flame with no hero near it flared and hit every hero. */ x: number; y: number }
  | { type: 'slam'; x: number; y: number; r: number; /** What landed, where a sound or draw needs to tell slams apart: 'slagBurst' is Ondrel v2's stage 3 burst, 'crush' Oskel v2's crush line (a hero hit or a foe crushed). */ source?: 'slagBurst' | 'crush' }
  /** V1: an Ember Spitter lobbed a fire circle from (x1, y1) to (x2, y2); an Ashbuck started down its lane. */
  | { type: 'spitLob'; index: number; x1: number; y1: number; x2: number; y2: number }
  | { type: 'charge'; index: number }
  /** Combat pass step 2 (BOSS_RUSH): a boss shows her rush lane at a hero who kept out of her reach; `name` is the move's. */
  | { type: 'bossRush'; index: number; name: string }
  /** RESTLESS (Steve, 11 Dec): a boss nobody let her hit for RESTLESS.after s grows restless (`stage` 'warn'), then her move lands ('go'). */
  | { type: 'bossRestless'; index: number; name: string; stage: 'warn' | 'go'; count: number }
  /** Top ten step 14, Boss Rush: a leg starts at its boss door (World.rushStart) with `picks` Sparks to draft and, after the first, the heal. */
  | { type: 'rushLeg'; leg: number; of: number; picks: number }
  /** V2: this fight's arena layout (not sent for an open arena), and a Kiln vent flaring at (x, y). */
  | { type: 'layout'; id: LayoutId }
  | { type: 'arenaEvent'; id: ArenaEventId; stage: 'warn' | 'land' }
  /** Phase 15 Y10: the dungeon stirred: this fight has a reaction (and drops a second bag). */
  | { type: 'stir'; id: StirId }
  /** Phase 15 Y1: a fight's wave came in a new shape (`start`), or its held pack is about to come (`warn`) or came (`land`). */
  | { type: 'waveShape'; id: Exclude<WaveShape, 'arc'>; stage: 'start' | 'warn' | 'land'; x: number; y: number }
  | { type: 'ventFlare'; x: number; y: number }
  /** V8: Nhevra's Emberdrift drops `n` embers; a hero picks one up. */
  | { type: 'emberDrift'; n: number }
  | { type: 'emberPick'; x: number; y: number; hero: number }
  /** V8: Maelra's Sluicetide turns; `angle` is the way the water now flows. */
  | { type: 'tideTurn'; angle: number }
  /** Y3 Carried Light: the Glarewell's light now comes from here. */
  | { type: 'lightMove'; x: number; y: number }
  | { type: 'homeward'; stage: 'out' | 'back'; x: number; y: number }
  /** FOE_SWING: a foe starts winding up a melee swing (sound only; `boss` = the long boss wind-up). */
  | { type: 'foeSwing'; index: number; x: number; y: number; boss: boolean }
  | { type: 'ventRoll'; x: number; y: number; left: number }
  | { type: 'overflow'; stage: 'warn' | 'rise' | 'ebb' }
  | { type: 'inhale'; stage: 'warn' | 'draw' | 'end' }
  /** Y3 Creeping Rime: the rime rises here as phase 2 starts. */
  | { type: 'rimeRise'; x: number; y: number }
  /** Y3 Sealed Vents: the steam is about to move to `vent` ('warn'), or has moved there ('open'). */
  | { type: 'ventShift'; stage: 'warn' | 'open'; vent: number }
  | { type: 'chest'; x: number; y: number }
  /** Batch 16 step 5zzzk: a tough foe's chest raised a Spark hero `hero` holds to `rank` (or gave a new one, rank 1), with no card. */
  | { type: 'sparkUp'; id: TalentId; rank: number; hero: number; x: number; y: number }
  | { type: 'revive'; hero?: number; /** Co-op: the ally who picked them up (absent for a Phoenix Feather). */ by?: number }
  /** FILL_LEAD: hero `hero` did a job in a run with Fill bots, and the bots hit harder for a while. */
  | { type: 'rally'; why: RallyWhy; hero: number }
  /** A Relic (1.0 CP2) did its thing: the Spare Wick caught a hero, or one was picked up (`picked`). */
  | { type: 'relic'; id: RelicId; hero: number; x: number; y: number; picked?: boolean }
  /** Top ten step 5, the Sealed Jar: 'ready' when the door guard's room is clear, 'broken' with what came out. */
  | { type: 'sealedJar'; stage: 'ready' | 'broken'; x: number; y: number; result?: JarResult; omen?: OmenId }
  | { type: 'ability'; slot: number; x: number; y: number; angle: number; r: number; /** The hero's ability option (ALT_ABILITIES), not the class's own. */ alt?: boolean; /** Who cast it (World.acting), so a screen draws and sounds it as that hero's class, from that hero. */ hero?: number }
  | { type: 'blink'; x1: number; y1: number; x2: number; y2: number; /** Who moved (World.acting), for its class's sound; as in 'dash'. */ hero?: number }
  | { type: 'dash'; x1: number; y1: number; x2: number; y2: number; dodge: boolean; hero?: number }
  | { type: 'swing'; x: number; y: number; angle: number; r: number; arc: number; spin: boolean; /** Cutwick's blades (its own cut sound); absent for the Bulwark's shield. */ blade?: true }
  /** The Emberwright's auto-attack: a volley of n orbs leaves the hero (its own sound; the orbs land as hits). */
  | { type: 'volley'; x: number; y: number; n: number; hero: number }
  | { type: 'parry'; x: number; y: number }
  | { type: 'mote'; x1: number; y1: number; x2: number; y2: number }
  /** Batch 16 step 5zs part 2: the Lumen's aimed heal (HEAL_AIM) flew from her to hero `hero`. */
  /** Batch 16 step 5zzk: hero `by`'s aimed heal went off without healing the aimed friend: `full` health, else out of reach. */
  | { type: 'aimMiss'; by: number; hero: number; full: boolean }
  | { type: 'aimHeal'; hero: number; x1: number; y1: number; x2: number; y2: number; amount: number }
  /** The Slagbinder's Slag Lob, from the hero to the foe it hits. */
  | { type: 'lob'; x1: number; y1: number; x2: number; y2: number }
  /** The Slagbinder gunner's Cannon shot: from the hero (x1, y1) along its line to (x2, y2). */
  | { type: 'cannon'; x1: number; y1: number; x2: number; y2: number }
  /** id is the cast's stable key (sound keys on it; the name is display text and may be renamed). */
  | { type: 'castStart'; index: number; id: string; name: string }
  | { type: 'cleanse'; x: number; y: number }
  | { type: 'plate'; x: number; y: number; hero: number }
  | { type: 'brittle'; x: number; y: number }
  /** LAST_FOE: the room's last big foe cracked. */
  | { type: 'lastCrack'; index: number; x: number; y: number }
  | { type: 'slagGrip'; x: number; y: number; stacks: number }
  | { type: 'interrupt'; x: number; y: number; name: string; hero: number }
  /** The opening: a Quenched caster is staggered for `time` s (FIRST_DELVE.stagger). */
  | { type: 'staggered'; x: number; y: number; time: number }
  /** The opening's fight 1: an action-bar slot lit mid-fight (FIRST_DELVE.midFire: Combustion at half her health). */
  | { type: 'slotLit'; slot: number }
  | { type: 'dodge'; x: number; y: number; healed: number }
  /** 1.0 CP2 Backstab: a Cutwick hit foe (x, y) from behind (a sure crit). */
  | { type: 'backstab'; x: number; y: number; hero: number }
  /** 1.0 CP2 Overheat: an Emberwright hit full Heat and scorched itself. */
  | { type: 'overheat'; x: number; y: number; hero: number }
  /** 1.0 CP2: a hero started a dodge roll (ROLL) from (x, y) toward `angle`. */
  | { type: 'roll'; x: number; y: number; angle: number; hero: number }
  /** 1.0 CP2 Parry: a Bulwark's raised shield turned a red tell aside at (x, y). */
  | { type: 'shieldParry'; x: number; y: number; hero: number }
  /** 1.0 CP2 light motes: a Lumen's hit dropped a mote at (x, y); a hero took one. */
  | { type: 'lightMote'; x: number; y: number }
  | { type: 'lightMoteTaken'; x: number; y: number; hero: number }
  /** 1.0 CP2 charged shot: a Slagbinder released a shot charged `c` (0-1) along the line; a full one shattered a Brittle foe. */
  | { type: 'chargedShot'; x1: number; y1: number; x2: number; y2: number; c: number; hero: number }
  | { type: 'shatter'; x: number; y: number; hero: number }
  | { type: 'castDone'; x: number; y: number; id: string; name: string }
  | { type: 'heal'; x: number; y: number; amount: number; /** Batch 16 step 5zy: a heal on another hero: who (healAllies). */ to?: number; /** ...under HEAL_SMALL of their max health: the client draws no number (the 5zv co-op duo read the Sunmote ticks' "+1 / +2" as the heal). */ small?: true; /** ...the aimed heal (HEAL_AIM): the client draws it big from the aimHeal event instead. */ aim?: true; /** Batch 16 step 5zzza: the Omen that healed a foe, and the share of its max health: the client names it ("Shared Pain +15%"). */ omen?: string; share?: number }
  | { type: 'ward'; index: number; amount: number }
  | { type: 'fork'; gates: Gate[] }
  /** Carry the ember (EMBER_JOB): the job starts, an ember is picked up, set in the brazier, dropped, or the last one lights it. */
  | { type: 'emberJob'; stage: 'start' | 'take' | 'set' | 'drop' | 'lit'; x: number; y: number; left: number }
  /** Hold the hearth (HEARTH_JOB): the job starts, a Douser reaches the bowl, the fire goes out or is relit, or it is held. `left` = seconds to hold. */
  | { type: 'hearthJob'; stage: 'start' | 'douse' | 'out' | 'relit' | 'held'; x: number; y: number; left: number }
  /** Break the seals (SEAL_JOB): the job starts, a seal breaks (`left` seals stand), the last breaks, or a Ward lands. */
  | { type: 'sealJob'; stage: 'start' | 'broken' | 'free' | 'ward'; x: number; y: number; left: number }
  | { type: 'gateChosen'; kind: GateKind; id: EncounterId; timedOut: boolean }
  | { type: 'phase'; phase: number }
  | { type: 'rareSpawn' }
  | { type: 'riftOpen'; x: number; y: number }
  | { type: 'riftClosed'; x: number; y: number }
  /** V1: a Hollow Rift spat out `n` Ashlings. */
  | { type: 'riftSpawn'; index: number; n: number }
  | { type: 'gather'; x: number; y: number }
  | { type: 'soak'; ok: boolean; x: number; y: number; /** The telegraph's owner: -4 is a Banked Coal (a miss feeds Vorhulm, no blast). */ owner?: number }
  | { type: 'drop'; x: number; y: number; rarity: Rarity }
  /** Variety V6 part 2: hero `hero` opened the Kiln run's side-room chest at x, y. */
  | { type: 'hallsChest'; x: number; y: number; hero: number }
  | { type: 'loot'; item: Item; equipped: boolean; delta: number; hero?: number }
  | { type: 'encounterStart'; index: number; id: EncounterId; /** Variety V5: the pack's visitors, named on its banner. */ visit?: VisitorId }
  /** Phase 18 Halls: map pack `pack` woke (World.halls.packs), and the party went through the boss door. */
  | { type: 'hallsWake'; pack: number }
  | { type: 'hallsDoor' }
  | { type: 'hallsGrateWarn'; room: number }
  | { type: 'hallsGrateDrop'; room: number }
  | { type: 'hallsGrateLift'; room: number }
  | { type: 'hallsLeash'; room: number }
  | { type: 'encounterClear'; index: number; id: EncounterId; /** Health each hero got back for it, by hero index (batch 16 step 5zzzzs). */ healed?: number[] }
  | { type: 'end'; victory: boolean };

export type SimState = 'running' | 'draft' | 'ended';

export interface DraftOption {
  id: TalentId;
  nextRank: number;
  /** 1.0 CP2: a Relic card (after the door guard) instead of a Spark; `id` is then unused. */
  relic?: RelicId;
}

/** Another hero in a co-op party (the main hero comes from WorldOptions itself). */
/** P6: what a hero wears for the rest of the party to see. Looks only. */
export interface HeroLooks {
  title?: string;
  glow?: string;
  /** Season trail worn (a TRAILS id) and its best stage, 1 to 3. */
  trail?: { id: string; stage: number };
}

export interface HeroOptions {
  cls?: ClassId;
  /** Slagbinder stance for this run (default Bellows). */
  stance?: Stance;
  /** The class's level-8 ability option for this run (ALT_ABILITIES); `alts` names options by id instead. */
  alt?: boolean;
  /** Ability options for this run (ALT_OPTIONS ids, one per slot). */
  alts?: AltId[];
  /** 1.0 CP4: Blueprints held (BLUEPRINTS and RELIC_BLUEPRINTS ids), which add Sparks to this hero's draft pool and Relics to its Relic pick. */
  blueprints?: BlueprintId[];
  /** Batch 16 step 5zzzzx: the skill trick worn (content/tricks.ts); another class's is dropped. */
  trick?: string;
  /** This hero's character level, for ability unlocks (SLOT_UNLOCK); unset means all 4 slots. */
  unlockLevel?: number;
  gear?: Item[];
  passives?: Partial<Record<PointId, number>>;
  name?: string;
}

/** The per-hero state a co-op snapshot carries (the rest of HeroSlot comes from the start options). */
export interface HeroSlotData {
  player: Player;
  talents: Partial<Record<TalentId, number>>;
  choices: DraftOption[];
  revived: boolean;
  damageDealt: number;
  shadowDamage: number;
  runDrops: Item[];
  runEquipped: string[];
  bagEmbers?: number;
}

/** Everything that belongs to one hero; World swaps these in with use(). */
interface HeroSlot {
  id: string;
  name: string;
  player: Player;
  talents: Partial<Record<TalentId, number>>;
  choices: DraftOption[];
  loadout: Loadout;
  cls: ClassId;
  classDef: ClassDef;
  passives: Partial<Record<PointId, number>>;
  gear: Item[];
  revived: boolean;
  runDrops: Item[];
  runEquipped: string[];
  bagEmbers: number;
  damageDealt: number;
  shadowDamage: number;
}

export interface WorldOptions {
  seed: number;
  /** Co-op: the main hero's name, shown over them to the rest of the party. */
  heroName?: string;
  /** Co-op: the other heroes in the party, after the main hero (at most 3). */
  party?: HeroOptions[];
  /** P6, client only (the sim never reads it): each hero's worn season title and glow, by hero index (0 is the main hero). */
  looks?: HeroLooks[];
  /** Stress test: hundreds of enemies from the start, player cannot die. */
  stress?: boolean;
  /** Developer option: the player takes no damage. */
  invulnerable?: boolean;
  /** Equipped gear brought into the run. */
  gear?: Item[];
  /** Permanent hero passives. */
  passives?: Partial<Record<PointId, number>>;
  /** Hero level, which sets the item level of drops. */
  heroLevel?: number;
  /** First free item id, so run drops never collide with the hero's bag. */
  nextItemId?: number;
  /** Fixed encounter route; rolled from the seed when left out. */
  route?: EncounterId[];
  /** Difficulty tier, 1 and up. Higher tiers hit harder and drop better loot. */
  tier?: number;
  /** Which class the hero plays this run. */
  cls?: ClassId;
  /** Slagbinder stance for this run (default Bellows). */
  stance?: Stance;
  /** The class's level-8 ability option for this run (ALT_ABILITIES); `alts` names options by id instead. */
  alt?: boolean;
  /** Ability options for this run (ALT_OPTIONS ids, one per slot). */
  alts?: AltId[];
  /** 1.0 CP4: Blueprints held (BLUEPRINTS and RELIC_BLUEPRINTS ids), which add Sparks to this hero's draft pool and Relics to its Relic pick. */
  blueprints?: BlueprintId[];
  /** Batch 16 step 5zzzzx: the skill trick worn (content/tricks.ts); another class's is dropped. */
  trick?: string;
  /** The main hero's character level, for ability unlocks (SLOT_UNLOCK); unset means all 4 slots (tools and tests). */
  unlockLevel?: number;
  /**
   * Action-bar slots open whatever the character level. The opening's one Forge upgrade (FIRST_DELVE.upgrade): after
   * the first fight with the Kiln Mother, Combustion (slot 2) is lit before level 3.
   */
  bonusSlots?: number[];
  /**
   * The opening's rematch (epic bosses step 2, FIRST_DELVE.rematch): 1 for the first rematch after losing the opening's
   * boss fight, 2 for the next, and so on. The run starts at the boss door with the door's levels to pick. Unset or 0:
   * the opening's first fight (or any other run).
   */
  rematch?: number;
  /**
   * Top ten step 14, Boss Rush (content/bossrush.ts): this run is one boss of a Rush. It starts at the boss door with
   * the Sparks, level and health the last leg carried (plus the heal and this door's picks). No jar, Deeper Door or Relic.
   */
  rush?: RushLeg;
  /** Week number for the Omen rotation (the client passes it; the sim never reads the clock). */
  week?: number;
  /** P2 season track: the day number (dayOf in bounty.ts), for the first win of the day. */
  day?: number;
  /** V4: today's Heat (heatFor in content/heat.ts). The sim keeps it only where it fits (heatFits: a solo dungeon whose pool has it; not the first delve, a bounty or a key run). */
  heat?: HeatId;
  /** Fixed Omens, overriding the weekly rotation (tests and tools). */
  omens?: OmenId[];
  /** Fixed tier rules, overriding the tier's own (tests and tools; RULES= in tools/matrix.ts). */
  rules?: TierRuleId[];
  /** The living world boss's Omen: added to every delve on top of the tier's Omens, for extra luck. */
  bossOmen?: OmenId;
  /** Top ten step 13: Omens the player dared for this run (sim/content/dares.ts), each for DARE_TUNING.luckEach more luck. Solo delves only. */
  dares?: OmenId[];
  /** Name of the living world boss; when set, hits on the run's own boss count triple toward it (shadowDamage). */
  worldBoss?: string;
  /** Which dungeon to delve (default the Kiln Depths). */
  dungeon?: DungeonId;
  /** Heroes in the party (1 to 4). Scales enemy health and targeted mechanics. */
  partySize?: number;
  /** Fill with bots: how many of the party heroes are bots (content/botfill). A bot-filled party gets no extra group boss item. */
  fillBots?: number;
  /** Grit stacks from losses in a row on this tier (see content/scaling). */
  grit?: number;
  /** True when this tier is the hero's highest unlocked one: beating its boss guarantees an Epic. */
  firstClear?: boolean;
  /** L1: a brand-new hero's first delve (the Kiln, tier 1, solo): a fixed teaching route and softer foes. */
  firstDelve?: boolean;
  /** Where this class is in the ease-in (hero.ts easeRuns): 0 the opening, 1 or 2 the ease-in (World.easeIn), more is past it. */
  runsDone?: number;
  /** Day number of a daily bounty run: no forks, and the summary is marked so it doesn't count toward tiers or Grit. */
  bounty?: number;
  /** P3: a Delver's Key run at this key level (foes tougher per level; pass keyOmens as `omens`). */
  keyLevel?: number;
  /** Phase 18 Halls: play the dungeon as a map of rooms and sleeping packs (every dungeon in HALLS_ON; sim/halls.ts). The client always sets it; tools and tests may leave it off for the arena. */
  halls?: boolean;
  /** H2c: a Halls run on H1's hand-made map instead of the generated one (tests and tools only). */
  hallsTemplate?: boolean;
  /** The Slagbinder as the cannon gunner (default SLAG_GUNNER; false keeps the old Slag Lob and stances, for measuring). */
  gunner?: boolean;
}

export interface RunSummary {
  victory: boolean;
  /** The run ended with the hero fallen (a loss played out), not quit or abandoned mid-run (runEmbers pays a fall). */
  fell?: boolean;
  tier?: number;
  time: number;
  kills: number;
  level: number;
  damageDealt: number;
  /** Damage dealt to the world boss's shadow, and seconds spent fighting it. */
  shadowDamage?: number;
  shadowTime?: number;
  talents: Partial<Record<TalentId, number>>;
  omens?: OmenId[];
  paths?: GateKind[];
  dungeon?: DungeonId;
  /** Day number when this was a daily bounty. */
  bounty?: number;
  /** Fights cleared before the run ended (a run that clears none earns no chest). */
  fightsCleared?: number;
  /** Batch L step L1: embers this hero's foe bags paid in place of gear (tier CHEST.bagEmbersFrom and up). */
  bagEmbers?: number;
  /** Phase 18: a Halls run (the dungeon as a map, ?halls=1). */
  halls?: boolean;
  /** The delve twist, where it changes what the run pays (Quick Study: hero experience). */
  heat?: HeatId;
  /** P3: the key level, for a Delver's Key run. */
  keyLevel?: number;
  /** P1 weekly quests: the week, this hero's interrupts, and named elites the party felled. */
  week?: number;
  /** P2: the day the run was played (first win of the day). */
  day?: number;
  interrupts?: number;
  namedKills?: number;
  /** The hero's first delve (the tutorial Kiln): it sets no best time. */
  firstDelve?: boolean;
  /** 1.0 CP4 (blueprints.md step 3): the Kiln fork's hard door was taken and its named fight cleared. */
  forkHard?: boolean;
  /** The ease-in after the opening (World.easeIn): this run was one of a class's first two after it, with smaller packs. */
  easeIn?: number;
  /** The opening: blows that would have felled the hero, held at 1 health instead (opening.md rule 1). */
  floorSaves?: number;
  /** The opening's rematch number (WorldOptions.rematch), when this run was one. */
  rematch?: number;
  /** Boss Rush: which boss of how many this run was. */
  rush?: { leg: number; of: number };
  /** Real heroes in the party (bots left out), for a party run only. */
  realHeroes?: number;
  /** The Relic this hero carried (1.0 CP2; Deep Pocket changes the embers carried home). */
  relic?: RelicId;
  /** Top ten step 5: what this run's Sealed Jar broke into (absent when it had none or it was left sealed). */
  jar?: JarResult;
  /** Top ten step 13: the Omens the player dared this run (also in `omens`). */
  dares?: OmenId[];
  /**
   * Batch 4 step 6b: a lost run that reached its boss, the boss's health left (0-1, all of its boss-rank units together,
   * so both Ember Twins count), and the run's fights (route length, world boss shadow left out). The loss screen's
   * best try (hero.ts tryMark) reads them.
   */
  bossLeft?: number;
  fights?: number;
  /** Step 5zx: fights won as the player counts them (World.fightTally; fightsCleared counts route slots for embers). */
  fightsMet?: number;
}

function pool<T>(n: number, make: () => T): T[] {
  return Array.from({ length: n }, make);
}

const HASH_SIZE = 4096; // power of two
const CELL = 64;

export class World {
  readonly rng: Rng;
  readonly stress: boolean;
  readonly invulnerable: boolean;
  loadout: Loadout;
  readonly tier: number;
  cls: ClassId;
  classDef: ClassDef;
  readonly worldBoss: string;
  /** P3: key level of a Delver's Key run (0 for a normal delve). */
  readonly keyLevel: number;
  private keyHp = 1;
  private keyDmg = 1;
  /** The week (weekOf in omens.ts) this run was played in, for weekly quests. */
  readonly week: number | undefined;
  /** The day (dayOf in bounty.ts) this run was played in, for the season track's first win of the day. */
  readonly day: number | undefined;
  shadowDamage = 0;
  shadowStart = -1;
  /**
   * C3: when the raid boss appeared (-1 until then). Her fight is the "shadow" part of the strike. Outside a raid
   * it is when the run's own boss was first hit, since that fight is the tripled part of the strike (design, 30 Nov).
   */
  raidStart = -1;
  shadowDone = false;
  passives: Partial<Record<PointId, number>>;
  /** Gear currently worn (upgrades picked up mid-run replace pieces). */
  gear: Item[];
  /** Items picked up this run and the ids auto-equipped as upgrades. */
  runDrops: Item[] = [];
  runEquipped: string[] = [];
  /** Batch L step L1: embers foe bags paid this hero in place of gear (dropLoot, tier CHEST.bagEmbersFrom and up). */
  bagEmbers = 0;
  nextItemId: number;
  readonly itemLevel: number;
  readonly luck: number;
  /** Tier modifiers active in every fight of this run. */
  readonly omens: OmenId[];
  /** The world boss's Omen when it added one the tier didn't already have. */
  readonly bossOmen: OmenId | undefined;
  /** Top ten step 13: the Omens the player dared (also in `omens`), each paying DARE_TUNING.luckEach more luck. */
  readonly dares: OmenId[];
  /** CP5 tier rules this run carries (sim/content/tierrules.ts): fixed per tier, from tier 4. */
  readonly rules: TierRuleId[];
  readonly dungeonId: DungeonId;
  /** Relics (1.0 CP2): whether this run offers one after the door guard (not the first delve, the bounty or a stress run). */
  readonly relicsOn: boolean;
  /** Loose Lid: the boss fight's health cut is in (it lands once, whoever carries it). */
  private lidDone = false;
  /** The run's seed, for side streams that mustn't disturb the main rolls. */
  readonly seed: number;
  readonly bounty: number | undefined;
  readonly firstClear: boolean;
  /** FIRST_TOP: a lone climbing hero's first win at the last tier is still ahead here (softer hits, a boss their size). */
  readonly firstTop: boolean;
  /** Fill with bots: how many party heroes are bots (0 for a real party). */
  readonly fillBots: number;
  /** Fill with bots: its own dice for thinning the loot, so the fight itself plays out the same. */
  private fillRng: Rng | null = null;
  /** L1: this is the hero's first delve (FIRST_DELVE). */
  readonly firstDelve: boolean;
  /**
   * The ease-in after the opening (design, 27 Nov 2026): 2 on a class's first delve after the opening, 1 on its next, else 0 (hero.ts easeRuns). Only a solo Kiln
   * tier 1 run that isn't a bounty or key. Its trash packs are smaller (EASE_IN_FOES), and it has no Court's Mood and no
   * world boss's Omen, so the jump from the can't-lose opening to a full run comes in two steps.
   */
  readonly easeIn: number;
  /** The opening: blows that would have felled the hero (held at 1 health instead). */
  floorSaves = 0;
  /** The opening's rematch number (WorldOptions.rematch), 0 for its first fight and for every other run. */
  readonly rematch: number;
  /** Boss Rush (WorldOptions.rush): this leg, or undefined for any other run. Solo only. */
  readonly rush: RushLeg | undefined;
  /** Boss Rush: the leg's start (carry, heal, picks) is done. */
  private rushIn = false;
  /** The Deeper Door (DEEPER): 0 not taken, 1 in its room, 2 won it. A lost room ends with 1 (deeperWon is false). */
  deeper = 0;
  /** runDrops.length when the Deeper Door was taken: the room's own finds come after it. */
  deeperFrom = 0;
  /** The Deeper Door's heat rings so far (DEEPER.heat). */
  private deeperPulses = 0;
  /** BOSSV2: the three-stage Kiln Mother and the new Gorge, on every run but the first delve (which keeps the old fight). */
  readonly bossV2: boolean;
  /** Every Slagbinder in this run is the cannon gunner (no Anvil stance). */
  readonly gunner: boolean;
  /** ONDRELV2: 0 = not a v2 fight, else his stage (1 the hammer, 2 the burning slag, 3 the last heat). */
  ondrelStage = 0;
  /** OSKELV2: 0 = not a v2 fight, else his stage (1 the press, 2 the belt, 3 full speed). */
  osStage = 0;
  /** OSKELV2 stage 2-3: the way the press bed carries everyone (radians), and the s left until it flips (-1: no flip due). */
  osDir = 0;
  osFlipT = -1;
  /** OSKELV2: crush-line hits on heroes this run (for tools/group.ts). */
  osCrushHits = 0;
  /** YSMERETV2: 0 off, 1 the vents, 2 twofold (two flames). */
  ysStage = 0;
  /** YSMERETV2 stage 2: the two flames (enemy indices), where each landed (it stays there), and how long each has had no hero near it. */
  ysF0 = -1;
  ysF1 = -1;
  ysAx0 = 0;
  ysAy0 = 0;
  ysAx1 = 0;
  ysAy1 = 0;
  ysAway0 = 0;
  ysAway1 = 0;
  ysBel0 = 0;
  /** YSMERETV2 stage 2: the flames' one shared health (both show it). */
  ysPool = 0;
  /** YSMERETV2 stage 2: how much of her whole health she had left as she split (0..1). Display only (bossShare). */
  ysSplitAt = 0;
  /**
   * ONDRELV2 stage 2: the burning slag each Anvilfall leaves (design, 25 Nov: flat patches, no block). A patch burns a
   * hero standing in it until stage 3; then `glow` counts down to its burst (0 = still burning).
   */
  slagPatches: { x: number; y: number; tick: number; glow: number }[] = [];
  /** Parry: while a telegraph lands, its owner (a red tell, so a raised shield can parry it); -1 otherwise. Not state. */
  private tellFrom = -1;
  /** 1.0 CP2 light motes (LIGHT_MOTE) lying on the floor: where, seconds left, and the Lumen that dropped it. */
  lightMotes: { x: number; y: number; t: number; by: number }[] = [];
  /** Someone in the party has an interrupt (Bulwark, Duskblade, Emberwright) with F unlocked. Set at the start. */
  partyKick = false;
  /** Someone in the party has F unlocked (an interrupt or a stun). Set at the start. */
  partyF = false;
  /** BOSSV2 Kiln Mother: 0 = not a v2 fight, else her stage (1 the duel, 2 in the kiln, 3 the last fire). */
  kmStage = 0;
  /** The opening's short Kiln Mother (opening.md, FIRST_DELVE.boss): her stage, 1 or 2, or 0 when she isn't that fight. */
  kmOpen = 0;
  /**
   * The opening's fight 1 (FIRST_DELVE.midFire, Steve 14 Dec): when the Forge's one upgrade (Combustion) lit mid-fight,
   * in s of world time, or -1 while it hasn't.
   */
  midFireAt = -1;
  /** The opening's short Kiln Mother: s until her next Swipe and her next blue cast. Host only. */
  private kmOpenClock: { swipe: number; cast: number; pulse?: number } = { swipe: 0, cast: 0 };
  /** BOSSV2: she's inside the kiln (stage 2; she can't be hit all through stage 2, the walk in too). */
  kmInKiln = false;
  /** CP3 remake: which taunts she has said this fight, and the ones waiting to be said (at World.time). */
  private kmSaid = new Set<KilnSay>();
  private kmSayQ: { say: KilnSay; at: number }[] = [];
  /** Batch 5 step 5: the other bosses' taunts (sim/content/court.ts). Which fight (encounter and boss kind) they are for, what was said, what waits. */
  private courtFor = '';
  private courtSaid = new Set<CourtSay>();
  private courtSayQ: { say: CourtSay; at: number }[] = [];
  /** BOSSV2 stage 1: ember eggs (hatch at t >= dur unless a hero touches one). */
  kmEggs: { x: number; y: number; t: number; dur: number; alive: boolean }[] = Array.from({ length: 4 }, () => ({ x: 0, y: 0, t: 0, dur: 0, alive: false }));
  /** BOSSV2 stage 2: the heated quarters. Quarter q is the angle q*90 deg +-45 round the arena's centre (0 = east, y down). */
  kmHeat = { safe: 0, warn: 0, on: false };
  /** BOSSV2 stage 3: eruption rings rolling out from her, each with two gaps [centre, width, centre, width] (radians). */
  kmRings: { x: number; y: number; r: number; w: number; gaps: number[]; alive: boolean; hit: number }[] = Array.from({ length: 3 }, () => ({ x: 0, y: 0, r: 0, w: 0, gaps: [0, 0, 0, 0], alive: false, hit: 0 }));
  private kmClock = { swipe: 0, egg: 0, kiln: 0, heat: 0, tick: 0, rings: 0, ringNext: 0, vuln: 0, bellows: 0 };
  /**
   * BOSS_FURY (epic bosses, PR 1): how many of her health steps (80/60/40/20%) she has passed, 0-4; until when her last
   * Crack lets her take double damage; and s until her next Last Firing lob (step 4).
   */
  furyStep = 0;
  furyCrackUntil = 0;
  private furyLob = 0;
  /**
   * BELLOWS_FURY (epic bosses step 4, the Dowager Bellows): s until her next Gust, Vents Flare and Inhale; flares still
   * to come in this burst and s to the next; and the Gust in flight (when it lands, and its cones' angles).
   */
  private bfClock = { gust: 0, flare: 0, flareN: 0, flareGap: 0, inhale: 0 };
  private bfGust = { at: 0, x: 0, y: 0, angs: [] as number[] };
  /** RESTLESS: the Dowager Bellows' Bellows Draw: s left of her draw, and its pull in px/s. */
  private bfDraw = { t: 0, pull: 0 };
  /** HEIR_FURY (epic bosses step 4, the Glass Heir): s until her next Glare Lanes. */
  private ghClock = { lanes: 0 };
  /** HEIR_FURY Mirror Shards (her 60% step on): where the shards stand that bounce her Lens Sweep at you. */
  ghShards: { x: number; y: number }[] = [];
  /** QUEEN_FURY (epic bosses step 4, the Banked Queen): s until her next Coal Brood, Cold Floor, Snuffed Out and All Flare; when a Snuffed Out cast puts the lights out (0: none coming). */
  private bqClock = { brood: 0, floor: 0, dark: 0, darkAt: 0, flare: 0 };
  /** QUEEN_FURY: marks of hers still to land and what each does then (a coal hatches a Snuffer; a Cold Floor patch chills). The client draws them (GameScene.furyArtDraw); only the sim writes it. */
  bqPend: { at: number; x: number; y: number; kind: 'hatch' | 'chill' }[] = [];
  /** EBB_FURY (epic bosses step 4, Aunt Ebb): s until her next Tide Lane (Crosstide from 40%) and Flood; when the Flood's second half shows, and its angle (0: none coming). */
  private aeClock = { lane: 0, flood: 0, floodAt: 0, floodA: 0, restUntil: 0 };
  /**
   * IRON_FURY (epic bosses step 5, the Iron Uncle): when the Hammer Sweep's slag lands and where (0: none coming); s until
   * his next Hammer Run and Forge Fury anvil; when the Run lands and where he ends up; which hero the next anvil drops on.
   */
  private iuClock = { slagAt: 0, slagX: 0, slagY: 0, run: 0, runAt: 0, runX: 0, runY: 0, forge: 0, forgeK: 0, hookAt: 0, hookA: 0, hookLen: 0, hookX: 0, hookY: 0 };
  /** TOGETHER (top ten steps 9-10): s until the boss's next together-or-apart move. */
  private tgT = 0;
  /** TOGETHER spread: s until every hero's mark bursts (0: none on), and the move's name (the HUD line and the loss screen). */
  tgMarkT = 0;
  tgName = '';
  /**
   * Batch 16 step 5za (20 Dec 2026): alone, the spread mark is planted where you stood as it showed (tgPlanted, at
   * tgSpotX/tgSpotY) and bursts there, so stepping off it is the answer and standing still pays (TOGETHER.spread.planted).
   */
  tgPlanted = false;
  tgSpotX = 0;
  tgSpotY = 0;
  /** FILL_LEAD: when a real hero last moved, rolled, guarded or used a skill (or a fight was not on), and how long the bots stay rallied (World.time). */
  leadAt = 0;
  rallyUntil = -1;
  /** STAMP_FURY (epic bosses step 5, Cousin Stamp): s until his next Platen Drop, and how many he has dropped (its side turns). */
  private csClock = { platen: 0, n: 0, restUntil: 0 };
  /** FORK_FURY (epic bosses step 5, Cousin Fork): s until her next Fork Fire, Flame Bridge and Tine Lash; Fork Fires thrown (in stage 2 the flames take turns). `clk`, `quiet`, `wait`: whose turn it is (forkTurn). */
  private cfClock = { fork: 0, bridge: 0, lash: 0, n: 0, leapAt: 0, leapLen: 0, leapFx: 0, leapFy: 0, leapX: 0, leapY: 0, restUntil: 0, clk: 0, quiet: 99, wait: {} as Record<string, [number, number]> };
  /** BOSSV2, for the bot: seconds until the kiln stage's safe quarter next steps, and the warning it then gets. */
  get kmStepIn(): { next: number; warn: number } { return { next: this.kmClock.heat, warn: this.kmShow(KILN_V2.heatWarn) }; }
  /** RESTLESS Fork Leap, for drawing only: how far through her leap Cousin Fork is (0 at take-off, 1 as she lands), or -1 when she isn't in the air. */
  get forkLeapF(): number { const c = this.cfClock; return c.leapAt > 0 && c.leapLen > 0 ? 1 - c.leapAt / c.leapLen : -1; }
  readonly partySize: number;
  readonly grit: number;
  /** Current arena radius (Maelra's Rising Water shrinks it). */
  arenaR = ARENA;
  /** V2 (variety): this fight's arena layout, and its pieces (empty when the layout doesn't use them). */
  layout: LayoutId = 'open';
  /** V3: the Kiln Mother's signature from phase 2 this run ('' until she rises). */
  /**
   * Phase 16 U1: this run's echo, a second version of the same boss (never the rolled one) whose move she also uses in her
   * last phase, every other time her signature comes round. '' when none (below ECHO.minTier, the first delve, stress runs).
   */
  bossEcho: string = '';
  /** Phase 16 U3: the U2 new foes this run has met (spawned), as bits of NEW_FOE_BIT. */
  foesMet = 0;
  /** Phase 16 U3: true once this run's echo has actually gone off (its first 'echo' event), for the Seen log and run summary. */
  echoMet = false;
  /** Phase 16 U1: true when the next signature in the last phase is the echo's. */
  echoNext = false;
  /** Phase 16 U1: a boss whose versions are lasting effects (Maelra) runs her echo in windows; true while one is on. */
  echoLive = false;
  /** Phase 16 U1: the way Ysmeret's current vents run (her version, or her echo's). */
  ventMove: string = '';
  echoT = 0;
  bossVariant: KilnVariant | MaelraVariant | LensVariant | NhevraVariant | HessaVariant | OndrelVariant | YsmeretVariant | OskelVariant | SlagVariant | VorhulmVariant | ColossusVariant | RegentVariant | '' = '';
  /** Phase 12 W3: Grandmother Slag's cooling islands in the Brimming (her phase 2, `brim` version); `t` is seconds until it sinks. */
  islands: { x: number; y: number; t: number }[] = [];
  private islandN = 0;
  /** Phase 15 Y3 the Overflow: 0 still, 1 warning, 2 risen; time left on this stage (or until the next warning, when still). */
  flowStage = 0;
  flowT = 0;
  private flowTickT = 0;
  /** Phase 12 W3: how many Banked Coals Old Vorhulm has laid (turns where they land). */
  private bankN = 0;
  /** Phase 12 W2: how many Die Cuts Oskel has made this fight (turns the side). */
  cutCount = 0;
  /** V8 Emberdrift: embers on the floor that refill a coal. */
  driftEmbers: { x: number; y: number }[] = [];
  /** Y3 Creeping Rime: whether it's up, and where. */
  /** Y3 the Whirl: which way Hessa's water turns this Ebb (1 or -1). */
  whirlDir = 1;
  rimeOn = false;
  rimeX = 0;
  rimeY = 0;
  private driftT = 0;
  private driftN = 0;
  /** V8 Sluicetide: the way the water flows (radians), while it runs. */
  tideAngle = 0;
  private sluiceT = 0;
  private tideTurns = 0;
  /** Y3 Sealed Vents: the one open vent (-1 before it starts), the vent the steam moves to next (-1 until warned), and its clock. */
  openVent = -1;
  nextVent = -1;
  private sealT = 0;
  private sealMoves = 0;
  /** V4: the Day's Heat on this run, or '' for none. */
  heat: HeatId | '' = '';
  /** Standing stones: they block heroes and foes alike. */
  stones: { x: number; y: number; r: number }[] = [];
  /** Lava channels: a strip from (x1, y1) to (x2, y2), `w` wide, that burns a hero standing in it. */
  /**
   * V2 lava channels. Phase 18 Halls: a map room's strip carries `room` and `heat` (0 cooled crust .. 1 hot): it heats
   * over HALLS.lockDelay s (as its grates drop) while that room's pack is awake and burns only at 1 (undefined heat, an arena run: always hot).
   */
  lava: { x1: number; y1: number; x2: number; y2: number; w: number; room?: number; heat?: number }[] = [];
  /** Kiln vents: they flare one at a time, in turn. */
  flareVents: { x: number; y: number }[] = [];
  private flareT = 0;
  private flareK = 0;
  /** Phase 14 X3: this fight's arena event ('' for none), its clock, and its stage (0 waiting, 1 warned, 2 landed). */
  arenaEvent: ArenaEventId | '' = '';
  /** Phase 15 Y1: how this fight's wave came in. */
  waveShape: WaveShape = 'arc';
  /** Phase 15 Y1: how many foes a `reinforce` wave still holds back, the seconds until they come, and the angle they come from. */
  reinforceN = 0;
  reinforceT = 0;
  reinforceA = 0;
  /** Phase 15 Y10: the dungeon's hidden count of clean clears, the reactions so far, whether the next trash fight stirs, and this fight's reaction. */
  stirCount = 0;
  stirs = 0;
  stirNext = false;
  stir: StirId | '' = '';
  /** Phase 15 Y10/Y4: the reactions this run has met, as bits of STIR_BIT. */
  stirsMet = 0;
  /** Phase 15 Y10: this fight's damage taken (each hero's share of their own health, averaged over the party) and whether a hero went down. */
  fightHurt = 0;
  /** Phase 15 Y10: which hero was worst off in the last cleared fight (-1: none hurt), for the tools. */
  fightWorst = -1;
  fightDown = false;
  /** Phase 15 Y1/Y4: the wave shapes this run has met, as bits of WAVE_BIT (a pincer or ring when it starts, reinforcements when they warn). */
  wavesMet = 0;
  arenaEventT = 0;
  arenaEventStage = 0;
  /** Phase 15 Y4 (Seen log): each arena event this delve has warned of, one bit per id in ARENA_EVENT_ORDER. Read-only to the sim. */
  arenaEventsMet = 0;
  /** Phase 15 Y4: the named foe's affix index once it has spawned this delve (-1 before), for the Seen log. */
  namedMet = -1;
  /**
   * Batch 17 step 11d: the floors this delve's fights really had, two bits a place (FLOOR_ORDER's index + 1; a map's room,
   * else the route slot). Stones and lava count when a fight starts on them, vents once one flares; never the boss's floor.
   */
  floorsMet = 0;
  /** Maelra's steam vents (empty in other fights). */
  vents: { x: number; y: number; r: number }[] = [];
  /** Maelra's Temper stacks: each cuts her damage taken. */
  temper = 0;
  /** Glarewell stone pillars around the central lens; each casts a shadow wedge outward. Empty elsewhere. */
  /** Glarewell cover. `fixed`: a Cross room's own stone pillar on a Halls map (H3b), which a Brand can't crack. */
  pillars: { x: number; y: number; r: number; cracked: boolean; fixed?: boolean }[] = [];
  /** Where the Glarewell's light comes from: the centre lens, or (Y3 Carried Light) where the Lensmother last began a Glare. */
  lightX = 0;
  lightY = 0;
  /** Seconds until the Brand on the hero bursts (0 when there's none). */
  markT = 0;
  /** A second Brand queued by the Lensmother's Twin Brand. */
  private markQueued = 0;
  /** The Twin Lamps' beam between them, or null. */
  lampBeam: { x1: number; y1: number; x2: number; y2: number } | null = null;
  /**
   * Top ten step 5, the Sealed Jar (sim/content/sealedjar.ts), or null when this run has none: where it stands (the door
   * guard's spot), 'hidden' until the guard falls, 'sealed' while it waits, 'broken' once broken; `t` is how long a hero
   * has stood on it.
   */
  jar: { x: number; y: number; pack: number; state: 'hidden' | 'sealed' | 'broken'; t: number; result?: JarResult } | null = null;
  private lampTickT = 0;
  private glareT = 0;
  /** Ondrel of the Hammerdeep (the Hammerdeep's group boss). */
  private anvilT = 0;
  private anvilTarget = 0;
  /** Hammerdeep: the hero Anvilfall will land on (read by the client to mark them during the wind-up). */
  /** Ysmeret's Bellow Slam target (the hero it is winding up on), for the client's wind-up. */
  get bellowSlamTarget(): number {
    return this.bellowTarget;
  }

  /** The Pressworks: the hero Oskel's Stamp is winding up on, for the client's wind-up. */
  get stampOn(): number {
    return this.stampTarget;
  }

  get anvilfallTarget(): number {
    return this.anvilTarget;
  }
  /** The raid: the hero Grandmother Slag's Ladle Pour will land on, for the client's wind-up. */
  get ladlePourTarget(): number {
    return this.ladleTarget;
  }

  /** Uncle Glut's Chomp: the hero it lands on (picked at its wind-up). */
  get chompTargetHero(): number {
    return this.chompTarget;
  }
  private choirT = 0;
  private choirN = 0;
  /** Phase 12 W2: Ondrel's Ironload. The marked hero (-1: none), and how long until it lands. */
  loadHero = -1;
  loadT = 0;
  /** Phase 15 Y3 the Homeward Hammer: 0 in his hand, 1 thrown (landing), 2 flying home; where it lies, and the time left on this leg. */
  homeStage = 0;
  homeX = 0;
  homeY = 0;
  homeT = 0;
  /** Set while a dungeon verb that wards must not soak (Glare) lands. */
  private verbHit = false;
  private gripT = 0;
  // The Ashvents (Ysmeret): Twin Vents, Scatter Embers, Bellow Slam.
  private ventT = 0;
  private scatterT = 0;
  private bellowT = 0;
  private bellowTarget = 0;
  // The Pressworks (Oskel): Downstroke, Rivets, Stamp.
  private downT = 0;
  /** Raid 2 (the Hoard): Old Vorhulm's clocks, the swallowed hero, the Craw and the spilled embers. */
  private gorgeT = 0;
  /** CP4: Uncle Glut's Chomp (COAL.chomp): seconds to the next, and the hero picked at its wind-up. */
  private chompT = 0;
  private chompTarget = 0;
  private sweepT = 0;
  private wheelT = 0;
  private meltT = 0;
  private meltPulses = 0;
  /** Raid 3: the Cinder Colossus's facing (radians), and each hero's recent damage to him (Wheel). */
  colFacing = 0;
  /** Phase 12 W3 (Plate Shift): how far his plate's middle is turned from his facing, radians. 0 in the Wheel version. */
  colPlate = 0;
  /** Phase 15 Y3 Millstone: seconds left of his grind (0 when not grinding), its turn (+1 or -1), and the next heat tick. */
  millT = 0;
  millDir = 1;
  millTickT = 0;
  /** Phase 12 W3 (the Regent's Summons): seconds until the Summons lands, 0 when none is called. */
  summonsT = 0;
  /**
   * Seconds until the Regent next calls a Summons (it comes with each Ash Fall in phase 2 of his
   * court version), or Infinity when none is coming. Bots read it to walk in before the call.
   */
  summonsDue(): number {
    if (this.regentNextMove() !== 'court' || this.bossPhase !== 2 || this.summonsT > 0 || this.bossIndex < 0 || !this.enemies[this.bossIndex]?.alive) return Infinity;
    return this.ashT;
  }
  /**
   * Phase 16 U1: the Furnace Regent's next Ash-timer move: his own version, or his echo when the next turn is the
   * echo's (sound's check: with a Tithe echo in a court run, bots walked to the throne for a Summons that never came).
   */
  regentNextMove(): string {
    const e = this.bossIndex >= 0 ? this.enemies[this.bossIndex] : undefined;
    if (this.bossEcho && this.echoNext && e && e.hp <= e.maxHp * RAID_ECHO.regent) return this.bossEcho;
    return this.bossVariant;
  }
  /** True while a burn or bleed tick lands (see `burnBy`). */
  private burnTick = false;
  /** PLANT: a ranged hero's basic attack is resolving now (orbs, Sunmote, the lob or cannon), for PLANT.dmg. */
  private plantShot = false;
  /** PLANT: what the basic attack resolving now is scaled by (planted: PLANT.dmg, on the move: PLANT.moving). */
  private plantMul = 1;
  /** Mirror Ward: the PLANT boost an Emberwright orb hit carries in its damage (orb.dmg has it baked in), divided back out of the reflection. */
  private orbPlant = 1;
  /**
   * PLANT, for the client only (the first-time "stand still" coach line): when each hero (by index) last had a basic
   * attack ready with a foe in reach but held it (or, with PLANT.moving above 0, weakened it) because it was moving.
   * Nothing in the sim reads it.
   */
  movingShotAt: number[] = [];
  /** Which kind of hit is resolving now: 1 an auto-attack, 2 a pressed ability (ABILITY_IMPACT), 0 anything else. */
  private hitSrc: 0 | 1 | 2 = 0;
  colDmg: number[] = [];
  /** Raid 4 (the Flue): the live Decrees: who holds each, seconds left, passes made, and seconds since it last moved. */
  regentDecree: { hero: number; t: number; passes: number; held: number }[] = [];
  private decreeT = 0;
  private ashT = 0;
  private officeT = 0;
  private officePulses = 0;
  private swallowT = 0;
  private spillT = 0;
  /** Phase 15 Y3 Inhale: 0 still, 1 warning, 2 breathing in; time left on this stage. */
  inhaleStage = 0;
  inhaleT = 0;
  private inhaleTickT = 0;
  private swallowed = -1;
  private crawIndex = -1;
  /** The Hoard's Craw while it is up (for the bot), or -1. */
  get craw(): number {
    return this.crawIndex >= 0 && this.enemies[this.crawIndex]?.alive && this.enemies[this.crawIndex].kind === 'craw' ? this.crawIndex : -1;
  }
  /** The Craw if it is up and within `range` of the acting hero: ranged attacks hit it before the boss, as blades do. */
  private crawIn(range: number): number {
    const c = this.craw;
    if (c < 0) return -1;
    const e = this.enemies[c];
    return dist2(this.player.x, this.player.y, e.x, e.y) < sq(range + e.def.radius) ? c : -1;
  }
  /** Embers he has eaten: each heals him and makes him hit harder for the rest of the fight. */
  coalFed = 0;
  /** Spilled embers on the floor, with seconds left before he inhales them. */
  coalEmbers: { x: number; y: number; t: number }[] = [];
  /**
   * Carry the ember (EMBER_JOB), while its room is awake: which pack, the brazier, each ember (where it lies or which hero
   * carries it, -1 none; `set` once in the brazier; `t` s stood on in a fight), and seconds to the next Hounds. A plain object a guest draws.
   */
  emberJob: { pack: number; bx: number; by: number; embers: { x: number; y: number; carrier: number; set: boolean; t?: number }[]; huntT: number } | null = null;
  /**
   * Hold the hearth (HEARTH_JOB), while its room is awake: which pack, the brazier, its fire (0-1), seconds held, seconds to
   * the next Douser, the Dousers' enemy indices, and how many stand at the bowl now. A plain object a guest draws.
   */
  hearthJob: { pack: number; bx: number; by: number; heat: number; held: number; spawnT: number; dousers: number[]; atBowl: number } | null = null;
  /** Break the seals (SEAL_JOB), while its room is awake: which pack, its seals' enemy indices, how many still stand, Wards landed. */
  sealJob: { pack: number; seals: number[]; left: number; wards: number } | null = null;
  private rivetT = 0;
  private stampT = 0;
  private stampTarget = 0;
  // The raid (Grandmother Slag).
  private ladleT = 0;
  private ladleTarget = 0;
  private addsT = 0;
  private pourT = 0;
  private heatT = 0;
  /** Phase 14 X1 High Sun: how far a pillar's shadow reaches this run. */
  get shadowLen(): number { return GLARE.shadowLength * (this.heat === 'highSun' ? HEAT_TUNING.sunShadow : 1); }
  /** Phase 14 X1 Bright Coal: a full coal's light radius this run. */
  get coalMaxR(): number { return COLD.maxR * (this.heat === 'brightCoal' ? HEAT_TUNING.coalRadius : 1); }
  /** Phase 14 X1 Thick Steam: seconds between Temper stacks this run. */
  get temperEvery(): number { return FOUNDRY.temperEvery * (this.heat === 'thickSteam' ? HEAT_TUNING.steamTemper : 1); }
  private raidVentT = 0;
  private marksT = 0;
  private raidBurnT = 0;
  private lastEmberCast = false;
  private slagTickT = 0;
  private bossBrandT = 0;
  private crackT = 0;
  private crackPending: { index: number; t: number } | null = null;
  private temperT = 0;
  private undertowT = 0;
  private twinVentT = 0;
  /** Phase 15 Y3 Rolling Vents: vents still to open in this roll, the last one's angle round her, and the way round (1 or -1). */
  rollLeft = 0;
  rollAng = 0;
  rollDir = -1;
  /** C2: the fight (encounter index) that hides this delve's named elite; -2 until rolled, -1 for none. */
  private namedAt = -2;
  /** Named elites felled this run (the whole party's). */
  namedKills = 0;
  /** 1.0 CP2 mastery card: gold circles that landed this run, and the ones somebody stood in. */
  soaks = 0;
  soaksMade = 0;
  private namedTitle = 0;
  private namedAffix = 0;
  // The Coldmarrow (Nhevra): Snuff, Snuffer Tide, Long Night.
  private snuffT = 0;
  /** Coldmarrow phase 2 (Thin Ice): 1 until Nhevra drops to COLD.phase2, then 2; and the clock to the next cracks. */
  coldPhase = 1;
  private iceT = 0;
  private tideT = 0;
  private nightT = 0;
  private waterT = 0;
  private volatileT = 0;
  /** Close Ranks: an elite or named foe (not a boss) lives in the fight, so plain foes take OMEN_TUNING.closeRanksTaken. Set each tick by runOmens. */
  private ranksClosed = false;
  rareSpawned = false;
  rareIndex = -1;
  riftsOpened = 0;
  bossPhase = 1;
  private brandT = 4;
  private nextVeinAt = 20;
  /** The dungeon: the route of fights, which one is next, and where we are in it. */
  route: EncounterId[] = [];
  encounter = 0;
  /** Batch 16 step 5zzzk: this fight's first tough-foe chest has paid its Spark (the next ones raise one, chestSpark). */
  private chestPaid = false;
  /**
   * Batch 16 step 5zzzr (casual, veteran and small phone, 5zzzm: a Spark screen, then the delve power straight behind it):
   * the door guard pays the Relic alone. Its clear's level and Spark are paid earlier in the run: at the entrance where the
   * run opens on one Spark, else with the first main room's clear. True once they are.
   */
  private guardAhead = false;
  /** 'cleared' is the Halls map between fights: walking the rooms, nothing awake (drafts open then, as after a clear). */
  phase: 'intro' | 'fight' | 'cleared' | 'choose' = 'intro';
  /** Phase 18 Halls H1: this run's map (sim/halls.ts), or null for an arena run. Not synced (H1 is local play only). */
  halls: HallsMap | null = null;
  /** Halls: main-path packs cleared so far (World.encounter between fights). */
  hallsMain = 0;
  /** Halls: the pack whose foes are spawning right now (-1 otherwise), so spawn() tags them. */
  private hallsWaking = -1;
  /** KILNTRASH: set while a trash pack's clear pays out, so it drops no bag. */
  private trashClear = false;
  /** Halls "Catch breath": seconds with no pack awake and no foe alive (resting starts at HALLS.rest.delay). */
  hallsQuietT = 0;
  /** Gates on offer while `phase` is 'choose'. */
  gates: Gate[] = [];
  /** Paths taken at each fork, for the summary. */
  paths: GateKind[] = [];
  /** The current fight was a named path: its loot bag is one rarity better. */
  private namedFight = false;
  phaseT = INTRO_TIME;
  eliteKilled = false;
  revived = false;
  state: SimState = 'running';
  time = 0;
  tick = 0;
  kills = 0;
  damageDealt = 0;
  victory = false;
  bossIndex = -1;
  /** G6: pick-ups used in this boss fight (REVIVE_RULES.bossCap). */
  bossRevives = 0;
  eliteSpawned = false;
  bossSpawned = false;
  /** FILL_AIM: walking trash spawned so far in a Fill-bot run (picks every FILL_AIM.every-th). */
  private fillAimN = 0;
  /** FILL_BOT_AIM: FILL_AIM picks so far, and the next bot in turn. */
  private fillBotAimN = 0;
  private fillBotAimTurn = 0;
  bossEnraged = false;
  /** LAST_FOE: seconds the room's last big foe has stood alone. */
  private lastFoeT = 0;
  nextSwarmAt = 90;

  player: Player;
  talents: Partial<Record<TalentId, number>> = {};
  choices: DraftOption[] = [];
  /** Every hero in the run. heroes[0] is the main (host) hero; `player` and the other per-hero fields show the acting hero. */
  heroes: HeroSlot[] = [];
  /** Index of the hero whose fields are swapped in. Always 0 between calls. */
  acting = 0;
  /** Co-op: who each enemy is attacking (parallel to `enemies`; unused solo). */
  threat: ThreatTable[] = [];

  enemies: Enemy[];
  orbs: Orb[];
  gems: Gem[];
  zones: Zone[];
  telegraphs: Telegraph[];
  strikes: Strike[];
  /** Which hero cast each strike, by pool index (kept off Strike: the extra field slowed V8 about 3x). */
  private readonly strikeOwner = new Int8Array(CAP.strikes);
  lances: Lance[];
  drops: Drop[];
  veins: Vein[];
  cracks: Crack[];
  /** The Wrackline: the rafts (empty elsewhere), and the undertow's clock and state. */
  rafts: Raft[] = [];
  /**
   * H3d: the Ebb's drain, the middle the rafts drift round: (0, 0) in the arena, the woken quay room's middle on a Halls
   * map. `wrackRoom` is that room (-1 in the arena); the Ebb only takes heroes and foes in it, so corridors stay dry.
   */
  wrackX = 0;
  wrackY = 0;
  wrackRoom = -1;
  /** Seconds until the next undertow warning starts. */
  private tideClockT = 0;
  /** Seconds left of the Ebb's warning (>0 while warning), then of the pull itself. */
  ebbWarnT = 0;
  ebbT = 0;
  /** Hessa: phase 2 (Riptide) from WRACK.phase2, and her clocks. */
  wrackPhase = 1;
  /** Phase 16 U1: this Ebb runs Hessa's echo instead of her own version. */
  ebbEcho = false;
  private sinkT = 0;
  private shoalT = 0;
  events: SimEvent[] = [];
  aliveEnemies = 0;
  /** When the current fight started (Burnout counts from here). */
  private fightStartedAt = 0;
  private stallTickT = 0;
  /** Boil-over: when this boss fight's boss boiled over (its enrage began), or -1. */
  boilStart = -1;

  // Spatial hash over enemies, rebuilt every tick.
  private head = new Int32Array(HASH_SIZE);
  private next = new Int32Array(CAP.enemies);

  constructor(opts: WorldOptions) {
    this.rng = new Rng(opts.seed);
    this.seed = opts.seed;
    this.stress = !!opts.stress;
    this.invulnerable = !!opts.invulnerable || this.stress;
    this.tier = Math.max(1, Math.floor(opts.tier ?? 1));
    this.cls = opts.cls && CLASSES[opts.cls] ? opts.cls : 'emberwright';
    this.classDef = CLASSES[this.cls];
    this.worldBoss = opts.worldBoss ?? '';
    this.week = opts.week;
    this.day = opts.day;
    this.passives = { ...(opts.passives ?? {}) };
    this.gear = [...(opts.gear ?? [])];
    this.loadout = loadoutFrom(this.passives, this.gear);
    this.nextItemId = opts.nextItemId ?? 1;
    // Batch 6 fix step 6a: a key run's drops roll keyIlvl item levels higher (the ladder past the caps).
    this.itemLevel = Math.max(1, (opts.heroLevel ?? 1) + (this.tier - 1)) + keyIlvl(opts.keyLevel ?? 0);
    this.dungeonId = opts.dungeon ?? 'kiln';
    this.bounty = opts.bounty;
    this.keyLevel = opts.keyLevel ?? 0;
    this.firstClear = !!opts.firstClear && opts.bounty === undefined;
    this.fillBots = opts.fillBots ?? 0;
    this.partySize = clampParty(opts.partySize ?? 1 + Math.min(MAX_PARTY - 1, opts.party?.length ?? 0));
    // KEYS.growBy answers a class's solo share of the hits (HARDER.byClass), so a party's Key grows as everywhere.
    ({ hp: this.keyHp, dmg: this.keyDmg } = keyScale(this.keyLevel, this.dungeonId, this.partySize === 1 ? this.cls : undefined));
    this.firstTop = this.firstClear && this.tier === MAX_TIER && !this.keyLevel && !opts.rush && !opts.stress && this.partySize === 1
      && opts.heroLevel !== undefined && opts.heroLevel <= FIRST_TOP.level && FIRST_TOP.boss[this.dungeonId] !== undefined;
    this.firstDelve = !!opts.firstDelve && this.dungeonId === 'kiln' && this.tier === 1 && opts.bounty === undefined && !this.keyLevel && this.partySize === 1;
    this.rematch = this.firstDelve ? Math.max(0, Math.floor(opts.rematch ?? 0)) : 0;
    // A Rush is the hero alone, or the hero and Fill with bots stand-ins on a group leg (the Iron Uncle).
    this.rush = opts.rush && !this.firstDelve && opts.bounty === undefined && !opts.keyLevel && this.partySize === 1 + this.fillBots && opts.halls ? opts.rush : undefined;
    // Relics from the second delve on (unlock-curve.md); the bounty is the same run for everyone.
    this.relicsOn = !this.firstDelve && !this.stress && opts.bounty === undefined;
    const done = opts.runsDone ?? 0;
    this.easeIn = !this.firstDelve && !this.stress && (done === 1 || done === 2) && this.dungeonId === 'kiln' && this.tier === 1
      && opts.bounty === undefined && !this.keyLevel && this.partySize === 1 ? 3 - done : 0;
    this.bossV2 = !this.firstDelve;
    this.gunner = opts.gunner ?? SLAG_GUNNER;
    if (this.firstDelve) {
      this.keyHp *= FIRST_DELVE.hp;
      this.keyDmg *= FIRST_DELVE.dmg;
      // The opening (opening.md rule 4): the world boss stays out of it, so the Kiln Mother's hits don't count triple.
      this.worldBoss = '';
    }
    this.grit = Math.max(0, Math.floor(opts.grit ?? 0));
    this.heat = opts.heat && HEATS[opts.heat] && heatFits(this.dungeonId, opts.heat) && !this.firstDelve && !this.stress
      && !this.easeIn && opts.bounty === undefined && !opts.keyLevel ? opts.heat : '';
    // The opening (opening.md rule 4): no Omens, not even the world boss's.
    const omens = this.firstDelve ? [] : opts.omens ?? (this.stress ? [] : omensFor(this.tier, opts.week ?? 0));
    // A Quick Delve (bounty) never takes the world boss Omen: it is the same run for everyone that day, and the server
    // check (sim/quickcheck.ts) replays it without one. Tiers 1-2 carry no Omen at all, the boss's included (bossOmenAt).
    const bossOmen = opts.bossOmen && OMENS[opts.bossOmen] && !this.stress && !this.firstDelve && !this.easeIn && opts.bounty === undefined && bossOmenAt(this.tier) ? opts.bossOmen : undefined;
    this.bossOmen = bossOmen && !omens.includes(bossOmen) ? bossOmen : undefined;
    this.omens = this.bossOmen ? [...omens, this.bossOmen] : omens;
    // Top ten step 13: Dares, a solo delve's opt-in Omens on top of the tier's (never the opening, ease-in, a Quick
    // Delve, a key run or a party, and never an Omen the run already carries).
    this.dares = this.firstDelve || this.stress || this.easeIn || opts.bounty !== undefined || this.keyLevel || this.partySize > 1
      ? [] : daresFor(opts.dares, this.omens);
    if (this.dares.length) this.omens = [...this.omens, ...this.dares];
    // Tier rules go with Omens: none in the opening or a stress run.
    this.rules = this.firstDelve || this.stress ? [] : opts.rules ?? tierRules(this.tier);
    // The boss's Omen always pays its bonus, even when the tier already rolled that Omen.
    // Omen luck only: the tier's own lean towards better loot is in the loot tables (LOOT.tierStep).
    this.luck = (1 + OMEN_TUNING.luckPerOmen * (this.omens.length - this.dares.length) + DARE_TUNING.luckEach * this.dares.length) * (bossOmen ? 1 + OMEN_TUNING.bossOmenLuck : 1)
      * (this.heat === 'richHaul' ? HEAT_TUNING.richHaulLuck : 1); // V4 Rich Haul
    const hp = Math.round((this.classDef.baseHp + this.loadout.maxHpBonus) * gritMult(this.grit));
    this.player = {
      x: 0, y: 0, px: 0, py: 0,
      hp, maxHp: hp,
      level: 1, xp: 0, xpToNext: xpFor(1), pendingLevels: 0,
      volleyT: 0.5, rainT: 4, lanceT: 2.5, orbitAngle: 0, hurtFlash: 0, facing: 0,
      heat: 0, cds: [0, 0, 0, 0], gcd: 0, shieldT: 0, swings: 0, parryT: 0, nextCrit: false, hasteT: 0, blinkCharges: 0, blinkChargeT: 0,
      ward: 0, wardT: 8, bastionT: 0, prevented: 0, echoT: 0, echoAng: 0, guardId: -1, guardAng: 0,
      brilliance: 0, sanctT: 0, sanctX: 0, sanctY: 0, sanctTick: 0, poolT: 0, poolX: 0, poolY: 0, noonT: 4, haloUsed: false, windUsed: false, imageT: 0, imageX: 0, imageY: 0, tossId: -1, tossT: 0, orbsFired: 0, worryId: -1, worryN: 0,
    };
    this.player.alts = altsFor(this.cls, opts);
    this.player.blueprints = blueprintsFor(this.cls, opts.blueprints);
    this.player.relicBps = relicBpsFor(opts.blueprints);
    this.player.trick = trickFor(this.cls, opts.trick, this.player.alts);
    if (opts.unlockLevel !== undefined && opts.unlockLevel < UNLOCK_LEVEL_KEPT) this.player.unlockLevel = opts.unlockLevel;
    if (opts.bonusSlots?.length) this.player.bonusSlots = [...opts.bonusSlots];
    if (this.cls === 'slagbinder') {
      this.player.stance = this.gunner ? 'bellows' : opts.stance ?? 'bellows';
      if (this.player.stance === 'anvil') { this.player.maxHp += SLAG_KIT.anvilHp; this.player.hp = this.player.maxHp; }
      if (this.gunner) { this.player.maxHp -= SLAG_KIT.gunnerHp; this.player.hp = this.player.maxHp; }
    }
    this.enemies = pool(CAP.enemies, () => ({
      alive: false, kind: 'ashling' as EnemyKind, def: ENEMIES.ashling,
      x: 0, y: 0, px: 0, py: 0, hp: 0, maxHp: 0, touchCd: 0, orbitCd: 0,
      burnDps: 0, burnT: 0, woundT: 0, flash: 0, abilityT: 0, spawnedAt: 0,
      castId: '', castName: '', castT: 0, castDur: 0, interruptible: false, stunT: 0, aux: 0, aux2: 0, ward: 0, warded: false, named: -1, affix: 0, lungeT: 0, lungeW: 0, lungeD: 0, lungeA: 0, way: { to: WAY_NONE }, swingT: 0, swingA: 0,
    }));
    this.orbs = pool(CAP.orbs, () => ({ alive: false, x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, life: 0, target: -1, dmg: 0, owner: 0, pierce: 0, lastHit: -1 }));
    this.gems = pool(CAP.gems, () => ({ alive: false, x: 0, y: 0, px: 0, py: 0, value: 0, pulled: false }));
    this.zones = pool(CAP.zones, () => ({ alive: false, x: 0, y: 0, r: 0, dps: 0, life: 0, maxLife: 0, tickT: 0, owner: 0 }));
    this.telegraphs = pool(CAP.telegraphs, () => ({
      alive: false, shape: 'circle' as const, x: 0, y: 0, r: 0, angle: 0, arc: 0, t: 0, dur: 0, dmg: 0, kind: 'hit' as const, owner: -1, art: '',
    }));
    this.drops = pool(CAP.drops, () => ({ alive: false, x: 0, y: 0, item: null }));
    this.veins = pool(CAP.veins, () => ({ alive: false, x: 0, y: 0, progress: 0 }));
    this.cracks = pool(CAP.cracks, () => ({ alive: false, x: 0, y: 0, angle: 0, t: 0 }));
    this.route = opts.route ?? (this.firstDelve ? [...FIRST_DELVE.route] : rollRoute((n) => this.rng.int(n), this.dungeonId));
    if (this.bounty !== undefined) {
      // A bounty's head start (BOUNTY.headStart, 0 since batch 8 fix 6a: it plays both openers now).
      this.player.level += BOUNTY.headStart;
      this.player.pendingLevels += BOUNTY.headStart;
      this.player.xpToNext = xpFor(this.player.level);
    }
    this.strikes = pool(CAP.strikes, () => ({ alive: false, x: 0, y: 0, r: 0, t: 0, dmg: 0 }));
    this.lances = pool(CAP.lances, () => ({ alive: false, x1: 0, y1: 0, x2: 0, y2: 0, life: 0 }));
    this.heroes.push(this.saveSlot('h0', opts.heroName ?? 'Hero'));
    const extra = (opts.party ?? []).slice(0, MAX_PARTY - 1);
    extra.forEach((h, k) => {
      this.heroes.push(this.makeHero(h, k + 1, opts));
    });
    // Foes adapt to the party (Steve, 26 Nov): who can stop a cast is fixed at the start (partyStops).
    this.partyKick = this.heroes.some((h) => h.classDef.kick && slotOpen(3, h.player.unlockLevel));
    this.partyF = this.heroes.some((h) => slotOpen(3, h.player.unlockLevel));
    if (this.heroes.length > 1) this.threat = this.enemies.map(() => newThreat());
    // Phase 18 Halls H1: the map is rolled after the route (its side room takes a fork roll from the run's rng).
    // Steve, 26 Nov: room to room is the standard game everywhere, the first delve included (on its own small map,
    // genTutorial). 1.0 CP6: the daily run (Quick Delve, the old open-arena bounty) is a small fixed map too (genQuick).
    if (opts.halls && hallsFor(this.dungeonId) && !this.stress) {
      this.halls = buildHalls(this.seed, this.route, this.dungeonId, (n) => this.rng.int(n), (q) => this.rng.chance(q), !!opts.hallsTemplate, this.tier, this.firstDelve,
        this.easeIn ? EASE_IN_FOES[2 - this.easeIn] : KILNTRASH.foes, this.bounty !== undefined);
      // Variety V5: a pair of visitors from a neighbouring place joins one trash room (not the opening, the ease-in,
      // Quick Delve or Boss Rush). From the map seed, so it takes nothing from the run's rng.
      if (!this.firstDelve && !this.easeIn && this.bounty === undefined && !this.rush) addVisitors(this.halls, this.seed, this.dungeonId);
      this.hallsLayouts();
      // Batch 16 step 5zw: the party starts HALLS_START.lead short of the first room's wake (it keeps its spread round the spot).
      const st = hallsStart(this.halls);
      for (let h = 0; h < this.heroes.length; h++) {
        const q = this.heroPlayer(h);
        q.x += st.x; q.y += st.y; q.px = q.x; q.py = q.y;
      }
      this.phase = 'cleared';
      // Fewer, bigger fights (Steve, 21 Dec 2026): the Kiln run is two rooms before the boss, so each hero picks
      // KILN_RUN.startSparks Sparks at the entrance (the first room is the fork, a job room or a named foe, for a level 1 hero).
      // Batch F: a TWO_FIGHTS place's map (two fights before the boss) too.
      if (twoFightMap(this.halls) && !this.firstDelve && !this.rematch && !this.rush && this.bounty === undefined) {
        const own = TWO_FIGHT_TUNE[this.dungeonId]?.sparks ?? KILN_RUN.startSparks;
        this.guardAhead = own < 2 && this.relicsOn && this.halls.packs.some((pk) => pk.guard);
        const n = own + (this.guardAhead ? 1 : 0);
        for (let h = 0; h < this.heroes.length; h++) {
          const q = this.heroPlayer(h);
          q.level += n; q.pendingLevels += n; q.xpToNext = xpFor(q.level);
        }
      }
      // Top ten step 5: the Sealed Jar, solo delves past the ease-in only (no opening, Quick Delve or party run).
      const done = opts.runsDone ?? 0;
      const guard = this.halls.packs.findIndex((pk) => pk.guard);
      if (guard >= 0 && !this.firstDelve && !this.easeIn && !this.rush && done !== 1 && done !== 2 && this.bounty === undefined && this.heroes.length === 1) {
        const pk = this.halls.packs[guard];
        this.jar = { x: pk.x, y: pk.y, pack: guard, state: 'hidden', t: 0 };
      }
    }
  }

  /**
   * Steve, 26 Nov (Kiln tier 1: "the boss fight took too long spinning in circles around it"): the Kiln Mother's health
   * share at tier 1, solo or not (KILN_T1); the first delve's own (FIRST_DELVE.bossHp) on top of its softer foes.
   */
  private kilnT1BossHp(): number {
    if (this.stress || this.dungeonId !== 'kiln') return 1;
    if (this.firstDelve) return (this.tier === 1 ? FIRST_DELVE.bossHp : 1) * BOSS_FURY.hp.kilnOpen * this.openingBossHp();
    // CP3 remake: the remade fight's share at tiers 1 to 3 (KILN_BOSS_HP), so it lasts 60-90 s at each.
    if (this.bossV2) return (KILN_BOSS_HP[this.tier] ?? 1) * BOSS_FURY.hp.kiln;
    return this.tier === 1 ? KILN_T1.bossHp : 1;
  }

  /**
   * Epic bosses step 2 (the opening loses, then rematches): the opening Kiln Mother's health share in fight 1
   * (FIRST_DELVE.lose.hp) or a rematch (FIRST_DELVE.rematch.hp, less `retry` for each rematch after the first, down to
   * `minHp`).
   */
  private openingBossHp(): number {
    if (!this.rematch) return FIRST_DELVE.lose.hp;
    const R = FIRST_DELVE.rematch;
    return R.hp * Math.max(R.minHp, 1 - R.retry * (this.rematch - 1));
  }

  /** PLACE_HP: this dungeon's own health share for its foes or its boss (1 off the table, and in a stress run). */
  private placeHp(boss: boolean): number {
    const t = PLACE_HP[this.dungeonId];
    // Boss Rush: its bosses take RUSH_RUN.bossHp on top (the hero comes in with more Sparks and no Omens).
    // Variety step 2: a place opened sooner than it was tuned for gives its boss EARLY_BOSS_HP on those tiers.
    const early = boss && !this.stress ? EARLY_BOSS_HP[this.dungeonId]?.[this.tier] ?? 1 : 1;
    // Batch 4 step 2: the entry tiers' boss fights run 60-90 s (ENTRY_BOSS).
    const entry = boss ? this.entryBoss?.hp ?? 1 : 1;
    const h = this.firstDelve || this.easeIn || this.stress || this.rush ? undefined : HARDER.hp[this.dungeonId];
    const e = boss ? undefined : this.harderEarly;
    // Batch 8 fix 6a: a Quick Delve's boss is sized to the 60-90 s boss budget (QUICK_RUN): at least bossHp in all,
    // counting a share EARLY_BOSS_HP / ENTRY_BOSS already gives it at that tier.
    const quick = boss ? this.quickBoss() : 1;
    // Batch 12 step 3: a solo hero's class can take its own share of the place's foe health (`cls`, not the boss).
    const cls = !t || this.stress || boss || this.heroes.length !== 1 ? 1 : t.cls?.[this.cls] ?? 1;
    // Batch 16 step 5b: with Fill bots the rooms hurt the bots and the healer heals, which costs the party time; the room foes
    // take FILL_BOT_AIM.roomHp so the rooms keep their 15-30 s budget.
    const fillRun = this.fillBots > 0 && this.fillBots < this.heroes.length;
    // Step 5zm: Fill bots deal FILL_PLAYER_JOB.botDmg, so every foe of a Fill run takes FILL_PLAYER_JOB.hp (fights keep their length).
    const fill = (fillRun && !boss ? FILL_BOT_AIM.roomHp : 1) * (fillRun ? FILL_PLAYER_JOB.hp : 1);
    return (!t || this.stress ? 1 : boss ? t.boss : t.foes) * cls * fill * early * entry * quick * (h ? (boss ? h.boss : h.foes) : 1) * (e?.foes ?? 1) * (boss && this.rush ? (this.fillBots ? RUSH_RUN.partyBossHp : RUSH_RUN.bossHp) : 1);
  }

  /**
   * QUICK_RUN: the Quick Delve boss's extra health share (1 off a Quick Delve), less the share the tier's own 60-90 s
   * sizing already gives it (EARLY_BOSS_HP, ENTRY_BOSS, the Kiln Mother's KILN_BOSS_HP).
   */
  private quickBoss(): number {
    if (this.bounty === undefined || this.stress) return 1;
    const had = (EARLY_BOSS_HP[this.dungeonId]?.[this.tier] ?? 1) * (this.entryBoss?.hp ?? 1) * (this.dungeonId === 'kiln' && this.bossV2 ? KILN_BOSS_HP[this.tier] ?? 1 : 1);
    return Math.max(1, QUICK_RUN.bossHp / had);
  }

  /** Halls: walking on the map (not yet through the boss door). */
  get hallsOn(): boolean {
    return !!this.halls && !this.halls.done;
  }

  // ---------------------------------------------------------------- heroes

  private saveSlot(id: string, name: string): HeroSlot {
    return {
      id, name, player: this.player, talents: this.talents, choices: this.choices, loadout: this.loadout,
      cls: this.cls, classDef: this.classDef, passives: this.passives, gear: this.gear, revived: this.revived,
      runDrops: this.runDrops, runEquipped: this.runEquipped, bagEmbers: this.bagEmbers, damageDealt: this.damageDealt, shadowDamage: this.shadowDamage,
    };
  }

  /** Builds a party member: a fresh level 1 hero beside the main one. */
  private makeHero(h: HeroOptions, index: number, opts: WorldOptions): HeroSlot {
    const cls = h.cls && CLASSES[h.cls] ? h.cls : 'emberwright';
    const classDef = CLASSES[cls];
    const passives = { ...(h.passives ?? {}) };
    const gear = [...(h.gear ?? [])];
    const loadout = loadoutFrom(passives, gear);
    const hp = Math.round((classDef.baseHp + loadout.maxHpBonus) * gritMult(this.grit));
    const a = (index / MAX_PARTY) * Math.PI * 2;
    const player: Player = { ...this.heroes[0].player, cds: [0, 0, 0, 0], hp, maxHp: hp, x: dcos(a) * 40, y: dsin(a) * 40 };
    player.stance = cls === 'slagbinder' ? (this.gunner ? 'bellows' : h.stance ?? 'bellows') : undefined;
    player.alts = altsFor(cls, h);
    player.blueprints = blueprintsFor(cls, h.blueprints);
    player.relicBps = relicBpsFor(h.blueprints);
    player.trick = trickFor(cls, h.trick, player.alts);
    player.unlockLevel = h.unlockLevel !== undefined && h.unlockLevel < UNLOCK_LEVEL_KEPT ? h.unlockLevel : undefined;
    if (player.stance === 'anvil') { player.maxHp += SLAG_KIT.anvilHp; player.hp = player.maxHp; }
    if (cls === 'slagbinder' && this.gunner) { player.maxHp -= SLAG_KIT.gunnerHp; player.hp = player.maxHp; }
    player.px = player.x;
    player.py = player.y;
    if (opts.bounty === undefined) { player.level = 1; player.pendingLevels = 0; player.xpToNext = xpFor(1); }
    return {
      id: 'h' + index, name: h.name ?? 'Hero ' + (index + 1), player, talents: {}, choices: [], loadout, cls, classDef, passives, gear,
      revived: false, runDrops: [], runEquipped: [], bagEmbers: 0, damageDealt: 0, shadowDamage: 0,
    };
  }

  /** Swaps hero `i`'s fields in. Every loop over heroes ends with use(0). */
  use(i: number): void {
    if (i === this.acting) return;
    const cur = this.heroes[this.acting];
    cur.player = this.player; cur.talents = this.talents; cur.choices = this.choices; cur.loadout = this.loadout;
    cur.cls = this.cls; cur.classDef = this.classDef; cur.passives = this.passives; cur.gear = this.gear; cur.revived = this.revived;
    cur.runDrops = this.runDrops; cur.runEquipped = this.runEquipped; cur.bagEmbers = this.bagEmbers; cur.damageDealt = this.damageDealt; cur.shadowDamage = this.shadowDamage;
    const h = this.heroes[i];
    this.player = h.player; this.talents = h.talents; this.choices = h.choices; this.loadout = h.loadout;
    this.cls = h.cls; this.classDef = h.classDef; this.passives = h.passives; this.gear = h.gear; this.revived = h.revived;
    this.runDrops = h.runDrops; this.runEquipped = h.runEquipped; this.bagEmbers = h.bagEmbers; this.damageDealt = h.damageDealt; this.shadowDamage = h.shadowDamage;
    this.acting = i;
  }

  /** Runs `fn` as each living hero in turn (all heroes with `all`), then swaps the main hero back. */
  private eachHero(fn: (i: number) => void, all = false): void {
    for (let i = 0; i < this.heroes.length; i++) {
      this.use(i);
      if (all || this.player.hp > 0 || this.heroes.length === 1) fn(i);
    }
    this.use(0);
  }

  /** Co-op snapshot: hero `i`'s changing state. */
  /**
   * Batch 16 step 5zy (Steve's pick, 22 Dec 2026): each hero's damage this run and effective healing given to other
   * heroes (and the damage aimed at each, what a tank soaks), by hero index, for the end screen's "Your share" line and party bars (docs/design/party-share.md).
   */
  partyShare(): { dmg: number[]; heal: number[]; soak: number[] } {
    const dmg = this.heroes.map((_, k) => (k === this.acting ? this.damageDealt : this.heroes[k].damageDealt));
    const heal = this.heroes.map((_, k) => this.heroPlayer(k).healDone ?? 0);
    const soak = this.heroes.map((_, k) => this.heroPlayer(k).faced ?? 0);
    return { dmg, heal, soak };
  }

  heroData(i: number): HeroSlotData {
    const h = i === this.acting ? this : this.heroes[i];
    return {
      player: h.player, talents: h.talents, choices: h.choices, revived: h.revived,
      damageDealt: h.damageDealt, shadowDamage: h.shadowDamage, runDrops: h.runDrops, runEquipped: h.runEquipped, bagEmbers: h.bagEmbers,
    };
  }

  /** Co-op guest: overwrite hero `i`'s changing state from a snapshot. */
  setHeroData(i: number, d: HeroSlotData): void {
    const h = (i === this.acting ? this : this.heroes[i]) as { -readonly [K in keyof HeroSlotData]: HeroSlotData[K] };
    if (!h) return;
    h.player = d.player; h.talents = d.talents; h.choices = d.choices; h.revived = d.revived;
    h.damageDealt = d.damageDealt; h.shadowDamage = d.shadowDamage; h.runDrops = d.runDrops; h.runEquipped = d.runEquipped; h.bagEmbers = d.bagEmbers ?? 0;
  }

  /** A hero's live fields, whichever hero is swapped in. */
  hero(i: number): HeroSlot {
    const saved = this.acting;
    this.use(i);
    const slot = this.saveSlot(this.heroes[i].id, this.heroes[i].name);
    this.use(saved);
    return slot;
  }

  /** Who enemy `i` attacks: by threat in co-op, else the only hero. */
  private targetOf(i: number, dt: number): number {
    if (this.heroes.length === 1) return 0;
    // Carry the ember: the room's foes go for a carrier (the nearest, if two carry).
    const job = this.emberJob, me = this.enemies[i];
    if (job && me.pack === job.pack) {
      let best = -1, bd = Infinity;
      for (const m of job.embers) {
        if (m.carrier < 0) continue;
        const q = this.heroPlayer(m.carrier);
        const d = dist2(q.x, q.y, me.x, me.y);
        if (q.hp > 0 && d < bd) { bd = d; best = m.carrier; }
      }
      if (best >= 0) return best;
    }
    const id = updateTarget(this.threat[i], dt);
    // FILL_AIM: part of each trash pack goes for the real hero(es), so bots don't hold every foe off the player.
    if (me.aimReal && !this.bossUp) {
      const real = this.nearestRealHero(me.x, me.y);
      if (real >= 0) return real;
    }
    // FILL_BOT_AIM: part of the rest goes for a bot other than the tank, so the party frames move and a heal matters.
    if (me.aimBot !== undefined && !this.bossUp) {
      const q = this.heroPlayer(me.aimBot);
      if (q.hp > 0 && !((q.swallowT ?? 0) > 0)) return me.aimBot;
    }
    let k = id ? this.heroes.findIndex((h) => h.id === id) : -1;
    if (k >= 0 && this.heroPlayer(k).hp > 0 && !((this.heroPlayer(k).swallowT ?? 0) > 0)) return k;
    // Nobody has threat yet (or the target is down): the nearest living hero.
    const e = this.enemies[i];
    let best = 0;
    let bestD = Infinity;
    for (let j = 0; j < this.heroes.length; j++) {
      const hp = this.heroPlayer(j);
      if (hp.hp <= 0 || (hp.swallowT ?? 0) > 0) continue;
      const d = dist2(hp.x, hp.y, e.x, e.y);
      if (d < bestD) { bestD = d; best = j; }
    }
    k = best;
    return k;
  }

  /** FILL_AIM: whether a foe spawning now goes for a real hero (Fill bots only; trash that walks; every FILL_AIM.every-th). */
  private fillAims(def: EnemyDef): boolean {
    if (!this.fillBots || this.fillBots >= this.heroes.length || def.rank === 'boss' || def.stationary || this.bossUp) return false;
    if (FILL_AIM.titles.includes(def.title ?? '')) return true;
    return this.fillAimN++ % FILL_AIM.every === 0;
  }

  /**
   * FILL_BOT_AIM (batch 16 step 5b): of the foes FILL_AIM picks, every FILL_BOT_AIM.every-th goes for the next Fill bot
   * that doesn't tank (healer and damage bots in turn) instead of the player, so the party frames move and a heal matters.
   * The hero index, or undefined (it goes for the player).
   */
  private fillBotAim(): number | undefined {
    if (FILL_BOT_AIM.every <= 0 || this.encounterDef.id === this.dungeonDef.boss || this.fillBotAimN++ % FILL_BOT_AIM.every !== FILL_BOT_AIM.every - 1) return undefined;
    const pool: number[] = [];
    for (let j = this.heroes.length - this.fillBots; j < this.heroes.length; j++) if (!this.isTank(j)) pool.push(j);
    if (!pool.length) return undefined;
    return pool[this.fillBotAimTurn++ % pool.length];
  }

  /** FILL_BOT_AIM: the acting hero is a Fill bot in a room (not the boss's encounter, even before she is up, and no boss up). */
  fillBotInRoom(): boolean {
    return this.fillBots > 0 && this.acting >= this.heroes.length - this.fillBots && this.encounterDef.id !== this.dungeonDef.boss && !this.bossUp;
  }

  /** FILL_LEAD: whether hero `k` is a real hero in a run with Fill bots. */
  private leads(k: number): boolean {
    return this.fillBots > 0 && k >= 0 && k < this.heroes.length - this.fillBots;
  }

  /** FILL_LEAD: every real hero has stood idle for `wait` s of a fight, so the Fill bots hold back. */
  get botsWait(): boolean {
    return FILL_LEAD.on && this.leads(0) && this.phase === 'fight' && this.time - this.leadAt >= FILL_LEAD.wait;
  }

  /** FILL_LEAD: the Fill bots are rallied by a job a real hero did. */
  get rallied(): boolean {
    return this.fillBots > 0 && this.time < this.rallyUntil;
  }

  /** FILL_LEAD: what the Fill bots' damage is worth right now. */
  private get leadMult(): number {
    return !FILL_LEAD.on ? 1 : this.rallied ? FILL_LEAD.rally : this.botsWait ? FILL_LEAD.idle : 1;
  }

  /** FILL_LEAD: notes whether a real hero is playing this tick. Down or swallowed there is nothing to do, so the bots never wait then. */
  private noteLead(inputs: Input[]): void {
    if (this.phase !== 'fight') { this.leadAt = this.time; return; }
    for (let k = 0; this.leads(k); k++) {
      const q = this.heroPlayer(k), i = inputs[k];
      if (q.hp <= 0 || (q.swallowT ?? 0) > 0 || (i && (dhypot(i.x, i.y) > 0.01 || i.roll || i.hold !== undefined))) { this.leadAt = this.time; return; }
    }
  }

  /** FILL_LEAD: hero `k` did a job (`why`); if it is a real hero, the Fill bots rally. */
  private rally(k: number, why: RallyWhy): void {
    if (!FILL_LEAD.on || !this.leads(k)) return;
    this.leadAt = this.time;
    this.rallyUntil = this.time + FILL_LEAD.rallyS;
    this.events.push({ type: 'rally', why, hero: k });
  }

  /** FILL_AIM: the acting hero is a Fill bot, outside a boss fight (it picks the player's foes last). */
  private fillBotActing(): boolean {
    return this.fillBots > 0 && this.acting >= this.heroes.length - this.fillBots && !this.bossUp;
  }

  /**
   * FILL_LEASH: for a Fill bot acting now, the nearest living real hero's offset and distance (null if the acting hero
   * isn't a Fill bot, or no real hero is up). Out of a boss fight only.
   */
  fillLeashTo(): { dx: number; dy: number; d: number } | null {
    if (!this.fillBotActing()) return null;
    const p = this.player;
    const j = this.nearestRealHero(p.x, p.y);
    if (j < 0) return null;
    const q = this.heroPlayer(j);
    const dx = q.x - p.x, dy = q.y - p.y;
    return { dx, dy, d: dhypot(dx, dy) };
  }

  /** The nearest living real (non-bot) hero, or -1. Fill bots are the last `fillBots` heroes. */
  private nearestRealHero(x: number, y: number): number {
    let best = -1, bd = Infinity;
    for (let j = 0; j < this.heroes.length - this.fillBots; j++) {
      const q = this.heroPlayer(j);
      if (q.hp <= 0 || (q.swallowT ?? 0) > 0) continue;
      const d = dist2(q.x, q.y, x, y);
      if (d < bd) { bd = d; best = j; }
    }
    return best;
  }

  private heroPlayer(i: number): Player {
    return i === this.acting ? this.player : this.heroes[i].player;
  }

  // ---------------------------------------------------------------- talents

  rank(id: TalentId): number {
    return this.talents[id] ?? (this.player.trick === id ? 1 : 0);
  }

  /** Plain Sparks the acting hero holds at their last rank (MAXED_SPARK). */
  get maxedSparks(): number {
    let n = 0;
    for (const id of Object.keys(this.talents) as TalentId[]) {
      const d = TALENTS[id];
      if (d && canMax(d) && (this.talents[id] ?? 0) >= d.maxRank) n++;
    }
    return n;
  }

  /** Character tree points the acting hero has in `id` (content/trees.ts; 0 unless its class uses the tree). */
  tree(id: TreeNodeId): number {
    return this.passives[id] ?? 0;
  }

  /** Character tree: the highest points in `id` among the other living heroes within `r` of q. */
  private allyTree(id: TreeNodeId, q: Player, r: number): number {
    let best = 0;
    for (let k = 0; k < this.heroes.length; k++) {
      if (k === this.acting) continue;
      const n = this.heroes[k].passives[id] ?? 0;
      if (n <= best) continue;
      const h = this.heroes[k].player;
      if (h.hp > 0 && dist2(h.x, h.y, q.x, q.y) <= r * r) best = n;
    }
    return best;
  }

  /** Resolve a Bulwark spends to Smother a bloom (Damper lowers it). */
  private smotherCost(k: number): number {
    const n = (k === this.acting ? this.passives : this.heroes[k].passives).damper ?? 0;
    return SMOTHER_COST - TREE.damperCost * n;
  }

  /** Party cards: the highest rank of `id` among the other living heroes within `r` of q. */
  private allyRank(id: TalentId, q: Player, r: number): number {
    let best = 0;
    for (let k = 0; k < this.heroes.length; k++) {
      if (k === this.acting) continue;
      const n = this.heroes[k].talents[id] ?? 0;
      if (n <= best) continue;
      const h = this.heroes[k].player;
      if (h.hp > 0 && dist2(h.x, h.y, q.x, q.y) <= r * r) best = n;
    }
    return best;
  }

  branchRanks(branch: Branch): number {
    let n = 0;
    for (const id of Object.keys(this.talents) as TalentId[]) {
      const def = TALENTS[id];
      if (def.branch === branch && !def.capstone && !def.fusion) n += this.talents[id]!;
    }
    return n;
  }

  /** Threat from this hero's damage: the Bulwark and an Anvil Slagbinder tank; a Bellows Slagbinder peels adds. */
  get threatMult(): number {
    if (this.cls === 'bulwark') return THREAT.tankMult;
    if (this.cls === 'slagbinder') return this.gunner ? 1 : this.player.stance === 'anvil' ? THREAT.tankMult : SLAG_KIT.bellowsThreat;
    return 1;
  }

  /** UNLOCK_AID steps for this hero: character levels short of UNLOCK_AID.until, 0 to 3 (0 when no level is set). */
  get aidSteps(): number {
    const lv = this.player.unlockLevel;
    if (lv === undefined) return 0;
    return Math.max(0, Math.min(3, UNLOCK_AID.until - Math.max(1, Math.floor(lv) || 1)));
  }
  get dmgMult(): number {
    // Small growth per level keeps damage in step with the horde's health.
    const p = this.player;
    // Rancor: the Bulwark hits harder the more hurt it is.
    const missing = Math.floor(Math.max(0, 1 - p.hp / p.maxHp) * 10);
    const vengeance = 1 + 0.04 * this.rank('vengeance') * missing;
    const kindled = this.time < (p.kindleUntil ?? -1) ? GROUP_TOOLS.kindleMult : 1;
    const plated = (p.plate ?? 0) > 0 && (p.plateUntil ?? -1) > this.time;
    const clinker = (this.rank('clinkerHeart') > 0 && plated ? DEFENCE_BRANCH.clinkerDmg : 0) + (this.rank('twinPour') > 0 && plated ? DEFENCE_BRANCH.twinDmg : 0);
    const guard = 1 + clinker;
    const party = this.cls !== 'slagbinder' || p.stance === 'anvil' ? 1 : this.heroes.length > 1 ? (this.dungeonId === 'flue' ? SLAG_KIT.fluePartyDmg : SLAG_KIT.partyDmg) : this.gunner ? SLAG_KIT.gunnerSoloDmg : SLAG_KIT.soloDmg;
    const hot = this.cls === 'emberwright' && p.heat >= OVERHEAT.from ? OVERHEAT.mult : 1;
    const fillBot = this.fillBots > 0 && this.acting >= this.heroes.length - this.fillBots ? FILL_PLAYER_JOB.botDmg * this.leadMult : 1;
    return fillBot * hot * party * guard * (1 + UNLOCK_AID.dmg * this.aidSteps) * (1 + 0.1 * this.rank('stoke')) * (1 + MAXED_SPARK.dmg * this.maxedSparks) * (1 + 0.03 * (p.level - 1)) * this.loadout.dmgMult * vengeance * gritMult(this.grit) * kindled;
  }
  get volleyCooldown(): number {
    return (0.9 / dpow(EMBER_SPARKS.quickHaste, this.rank('quickcast'))) / this.loadout.hasteMult / this.bellows / (1 + TREE.briskHaste * this.tree('brisk'));
  }
  get orbCount(): number {
    return 1 + this.rank('extraOrb');
  }
  get critChance(): number {
    // Crackle Jar (a Relic): crits half as often (and three times as hard, in damageEnemy).
    return (0.05 + 0.12 * (this.rank('searingFocus') + this.rank('precision')) + 0.08 * this.rank('brightWick') + TREE.whetCrit * this.tree('whet') + TREE.sparkCrit * this.tree('spark') + TREE.dazzleCrit * this.tree('dazzle') + this.loadout.critBonus) * (this.player.relic === 'crackleJar' ? RELIC.jarChance : 1);
  }
  /** Pickup range: gear's Reach times Ember Pull or Nimble. It stretches how far off a loot bag flies to you (updateDrops). */
  get pickupRange(): number {
    return (1 + 0.4 * (this.rank('magnetism') + this.rank('nimble'))) * this.loadout.pickupMult;
  }
  get pickupRadius(): number {
    return 80 * this.pickupRange;
  }
  get moveSpeed(): number {
    const boost = this.player.hasteT > 0 ? 1.3 : 1;
    const chill = this.player.chill ? 1 - COLD.chillSlow * this.player.chill : 1;
    // Halls H2a: everything moves HALLS.moveScale faster on a Halls run (its boss fight too). One number, no travel run
    // (design, 25 Nov: Steve's "keep it simple").
    const halls = this.moveScale;
    // Hold verbs: the raised shield (Parry) and a charging cannon slow the hero.
    const held = (this.player.holdSlot ?? -1) < 0 ? 1 : this.cls === 'bulwark' ? PARRY.slow : this.cls === 'slagbinder' ? CHARGE.slow : 1;
    // Wet Clay (a Relic): its carrier moves slower.
    const clay = this.player.relic === 'wetClay' ? RELIC.claySpeed : 1;
    // Carry the ember: its carrier walks slower.
    const ember = this.carrying(this.acting) ? EMBER_JOB.speed : 1;
    return ember * clay * held * this.classDef.speed * (1 + 0.06 * this.rank('magnetism') + 0.07 * this.rank('nimble')) * this.loadout.speedMult * boost * chill * halls;
  }
  /** Halls H2a (Steve, 25 Nov: "monster and player movements are very slow"): the move speed scale, 1 off a Halls run. */
  /** Share of max health a Sluice Crawler's Bloom heals a foe caught in its burst (less on a Halls run). */
  get bloomHeal(): number {
    return this.halls ? FOUNDRY.hallsBloomHeal : FOUNDRY.bloomHeal;
  }
  get moveScale(): number {
    return this.halls ? HALLS.moveScale : 1;
  }
  get regen(): number {
    const low = this.player.hp < this.player.maxHp * 0.5 ? 4 * this.rank('slowPulse') + 3 * this.rank('bankedFire') + 3 * this.rank('quietMend') : 0;
    // Close Warmth (party card): an Emberwright that took it warms the heroes around it.
    const warm = this.heroes.length > 1 ? PARTY_CARDS.warmRegen * this.allyRank('closeWarmth', this.player, PARTY_CARDS.warmRadius) : 0;
    return ONE_THING.mendRegen * this.rank('mend') + 1 * this.rank('secondWind') + ONE_THING.renewalRegen * this.rank('renewal') + low + warm;
  }
  get abilities(): AbilityDef[] {
    if (!this.player.alts) return this.classDef.abilities;
    return this.classDef.abilities.map((d, k) => this.altAt(k)?.def ?? d);
  }

  /** The ability option this hero swapped into `slot`, if any. */
  altAt(slot: number): AltOption | undefined {
    const ids = this.player.alts;
    if (!ids) return undefined;
    for (const id of ids) if (ALT_BY_ID[id].slot === slot) return ALT_BY_ID[id];
    return undefined;
  }

  /** Whether this hero swapped in the option `id`. */
  hasAlt(id: AltId): boolean {
    return !!this.player.alts?.includes(id);
  }

  /** Whether `slot` holds this hero's ability option instead of the class's own ability. */
  isAlt(slot: number): boolean {
    return this.altAt(slot) !== undefined;
  }

  /** A slot's text as this hero has it now: Sanctuary and Canopy say how long they really last (Haven, Anchored Dawn). */
  abilityText(slot: number): string {
    const own = this.abilities[slot].text, trick = this.player.trick;
    const text = chestTrickOf(trick)?.slot === slot ? `${own} ${trickText(trick!, this.cls, this.player.alts)}` : own;
    return this.cls === 'lumen' && slot === 2 ? text.replace('for 6s', `for ${Math.round(this.sanctuarySeconds * 10) / 10}s`) : text;
  }

  /** Resource cost of an action-bar slot after talents. */
  abilityCost(slot: number): number {
    // Batch L step L4: an amulet's cost buff on this slot (amuletBuff); rounded, so a 25 cost at 8% is 23.
    const a = this.loadout.amulet;
    // Lent Heat (a chest trick): the next other skill is free.
    if ((this.player.lentUntil ?? 0) > this.time && slot !== this.player.lentBy) return 0;
    const c = this.baseCost(slot);
    return a && a.kind === 'cost' && a.slot === slot ? Math.round(c * (1 - a.pct / 100)) : c;
  }

  private baseCost(slot: number): number {
    const alt = this.altAt(slot);
    const haven = this.cls === 'lumen' && slot === 2 && this.rank('haven') > 0 ? CAPSTONES_2.havenCost : 1;
    if (alt) return alt.def.cost * haven;
    if (this.cls === 'emberwright' && slot === 0) return Math.max(0, ABILITIES[0].cost - 6 * this.rank('rollingInferno') - TREE.tinderCost * this.tree('tinder'));
    if (this.cls === 'duskblade' && slot === 0 && this.rank('flurryStep') >= 2) return this.abilities[0].cost - 10;
    return (this.abilities[slot]?.cost ?? 0) * haven;
  }

  abilityCooldown(slot: number): number {
    // Batch L step L4: an amulet's cooldown buff on this slot (amuletBuff), after every talent and Relic.
    const a = this.loadout.amulet;
    const amulet = a && a.kind === 'cd' && a.slot === slot ? 1 - a.pct / 100 : 1;
    // Wet Rag (a Relic): the F slot comes back faster, the rest slower.
    if (this.player.relic === 'wetRag') return this.baseCooldown(slot) * (slot === 3 ? RELIC.ragF : RELIC.ragOther) * amulet;
    return this.baseCooldown(slot) * amulet;
  }

  private baseCooldown(slot: number): number {
    const base = this.abilities[slot]?.cooldown ?? 0;
    // Ram (Bulwark tree) speeds Gather like the Charge it replaces.
    if (this.isAlt(slot)) {
      const id = this.altAt(slot)?.id;
      if (id === 'gather') return base - TREE.ramCd * this.tree('ram');
      // Chime (Lumen tree) speeds Canopy like the Sanctuary it replaces.
      if (id === 'canopy') return base - TREE.chimeCd * this.tree('chime');
      // Fan and Primer (Emberwright tree) speed Ember Dart and White Heat like Flame Wave and Combustion.
      if (id === 'emberDart') return base - TREE.fanCd * this.tree('fan');
      if (id === 'whiteHeat') return base - TREE.primerCd * this.tree('primer');
      // Quickset and Ladle speed Slag Spray like the Molten Plating it replaces.
      if (id === 'slagSpray') return base - this.rank('quickset') - TREE.ladleCd * this.tree('ladle');
      return base;
    }
    if (this.cls === 'slagbinder') {
      if (slot === 0) return base - this.rank('quickset') - TREE.ladleCd * this.tree('ladle');
      // Recoil never drops below 1s.
      if (slot === 1) return Math.max(1, base - TREE.springCd * this.tree('spring'));
      if (slot === 2) return base + (this.hasMythic('clinkerCrown') ? 4 : 0);
      return base;
    }
    if (this.cls === 'bulwark') {
      if (slot === 1) return Math.max(ONE_THING.chargeMinCd, base - ONE_THING.chargeCd * this.rank('momentum') - TREE.ramCd * this.tree('ram'));
      if (slot === 2) return base - TREE.bedrockCd * this.tree('bedrock');
      return base;
    }
    if (this.cls === 'duskblade') {
      if (slot === 0) return base - 1 * this.rank('deepCuts') - TREE.openerCd * this.tree('opener');
      // Sidestep never drops below 1s, so its small heal can't be spammed when Evasion, Mirrorstep and Footwork stack.
      if (slot === 1) return Math.max(1, base - 1.5 * this.rank('evasion') - (this.hasMythic('mirrorstep') ? 2 : 0) - TREE.footworkCd * this.tree('footwork'));
      if (slot === 2) return base - 3 * this.rank('momentumFlow') - TREE.cadenceCd * this.tree('cadence');
      return base;
    }
    if (this.cls === 'lumen') {
      if (slot === 0) return base - 0.5 * this.rank('daybreakPulse');
      // Glimmer Step never drops below 1s (Flicker and Drift stack).
      if (slot === 1) return Math.max(1, base - 1.5 * this.rank('flicker') - TREE.driftCd * this.tree('drift'));
      if (slot === 2) return base - 3 * this.rank('heatSink') - 3 * this.rank('fastFuse') - TREE.chimeCd * this.tree('chime');
      return base;
    }
    if (this.cls === 'emberwright') {
      if (slot === 0) return base - TREE.fanCd * this.tree('fan');
      if (slot === 1) return Math.max(1, (base - 1.5 * this.rank('flicker') - TREE.skipCd * this.tree('skip')) * (this.hasMythic('wanderersWake') ? this.treasureNum('wanderersWake') : 1));
      if (slot === 2) return base - 3 * this.rank('heatSink') - 3 * this.rank('fastFuse') - TREE.primerCd * this.tree('primer');
      return base;
    }
    if (slot === 1) return base - 1.5 * this.rank('flicker');
    if (slot === 2) return base - 3 * this.rank('heatSink') - 3 * this.rank('fastFuse');
    return base;
  }

  /** Whether this hero's character level has unlocked the slot yet (SLOT_UNLOCK). */
  unlocked(slot: number): boolean {
    return slotOpen(slot, this.player.unlockLevel) || !!this.player.bonusSlots?.includes(slot);
  }

  /** Whether the slot can be used right now (ignores whether a target exists). */
  canCast(slot: number): boolean {
    const p = this.player;
    const def = this.abilities[slot];
    if (!def || !this.unlocked(slot)) return false;
    if (p.cds[slot] > 0 && !(slot === 1 && p.blinkCharges > 0)) return false;
    if (!def.offGcd && p.gcd > 0) return false;
    return p.heat >= this.abilityCost(slot);
  }

  // ---------------------------------------------------------------- main step

  step(input: Input | Input[]): void {
    const inputs = Array.isArray(input) ? input : [input];
    const idle: Input = { x: 0, y: 0 };
    this.events.length = 0;
    if (this.state !== 'running') return;
    const dt = TICK;
    this.tick++;
    this.time += dt;

    if (this.stress) this.director();
    else this.dungeon(dt);
    if (this.heroes.length === 1) {
      // Solo fast path: the same calls in the same order, without the hero loops.
      const inp = inputs[0] ?? idle;
      this.updatePlayer(inp, dt);
      this.rebuildHash();
      this.updateAbilities(inp, dt);
      this.updateWeapons(dt);
      this.hitSrc = 1;
      this.updateOrbs(dt, 0);
      this.hitSrc = 0;
      this.updateEnemies(dt);
      this.updateZones(dt, 0);
      this.updateStrikes(dt, 0);
      this.updateLances(dt);
      this.updateTelegraphs(dt);
      if (this.kmStage) this.kmTick(dt);
      else if (this.kmOpen) this.kmOpenTalk();
      this.updateDrops();
      this.updateVeins(dt);
      this.updateGems(dt);
      if (this.lightMotes.length) this.updateLightMotes(dt);
      if (this.hallsOn && this.ebbT > 0) this.raftsClear();
      this.noteEcho();
      this.courtTalk();
      this.checkEnd();
      return;
    }
    if (this.fillBots) this.noteLead(inputs);
    this.eachHero((h) => this.updatePlayer((this.player.swallowT ?? 0) > 0 ? idle : inputs[h] ?? idle, dt));
    this.rebuildHash();
    this.eachHero((h) => {
      // Swallowed (raid 2): held inside the boss, the hero neither moves nor fights.
      if ((this.player.swallowT ?? 0) > 0) return this.holdSwallowed();
      this.updateAbilities(inputs[h] ?? idle, dt);
      this.updateWeapons(dt);
    });
    this.hitSrc = 1;
    this.eachHero((h) => this.updateOrbs(dt, h), true);
    this.hitSrc = 0;
    this.updateEnemies(dt);
    this.eachHero((h) => this.updateZones(dt, h), true);
    this.eachHero((h) => this.updateStrikes(dt, h), true);
    this.updateLances(dt);
    // Shared things tick once per step and then resolve for each hero (not once per hero).
    this.updatePartyTelegraphs(dt);
    if (this.kmStage) this.kmTick(dt);
    else if (this.kmOpen) this.kmOpenTalk();
    this.eachHero(() => this.updateDrops());
    this.updatePartyVeins(dt);
    this.updatePartyGems(dt);
    if (this.lightMotes.length) this.updateLightMotes(dt);
    this.updateRevives(dt);
    if (this.hallsOn && this.ebbT > 0) this.raftsClear();
    this.noteEcho();
    this.courtTalk();
    this.checkEnd();
  }

  /** Light motes (LIGHT_MOTE): age them, and a hurt hero who walks over one takes it. */
  private updateLightMotes(dt: number): void {
    const back = this.acting;
    const r2 = sq(LIGHT_MOTE.reach + PLAYER_RADIUS);
    this.lightMotes = this.lightMotes.filter((m) => {
      m.t -= dt;
      if (m.t <= 0) return false;
      for (let h = 0; h < this.heroes.length; h++) {
        const q = this.heroPlayer(h);
        if (q.hp <= 0 || q.hp >= q.maxHp || dist2(q.x, q.y, m.x, m.y) > r2) continue;
        this.use(h);
        this.healPlayer(q.maxHp * LIGHT_MOTE.heal);
        this.events.push({ type: 'lightMoteTaken', x: m.x, y: m.y, hero: h });
        this.use(back);
        return false;
      }
      return true;
    });
  }

  /** Phase 16 U3: marks the echo met the first step it goes off. Reads this step's events only; no rng. */
  private noteEcho(): void {
    if (this.echoMet || !this.bossEcho) return;
    for (const e of this.events) if (e.type === 'echo') { this.echoMet = true; return; }
  }

  /** True while a boss is spawned and still standing (G6 boss revive rules apply). */
  get bossUp(): boolean {
    const b = this.bossSpawned && this.bossIndex >= 0 ? this.enemies[this.bossIndex] : undefined;
    return !!b && b.alive && b.hp > 0;
  }

  /** Seconds an ally must stand on a downed hero right now. */
  get reviveSeconds(): number {
    return this.bossUp ? REVIVE_RULES.bossSeconds : REVIVE_RULES.seconds;
  }

  /** Pick-ups the party still has in this boss fight (Infinity outside a boss fight). */
  get revivesLeft(): number {
    return this.bossUp ? Math.max(0, REVIVE_RULES.bossCap - this.bossRevives) : Infinity;
  }

  /** G6: a downed hero gets back up after a living ally stands on them for reviveSeconds. */
  private updateRevives(dt: number): void {
    const need = this.reviveSeconds;
    for (let i = 0; i < this.heroes.length; i++) {
      const d = this.heroPlayer(i);
      if (d.hp > 0) {
        d.reviveT = 0;
        continue;
      }
      let by = -1;
      if (this.revivesLeft > 0) {
        for (let j = 0; j < this.heroes.length && by < 0; j++) {
          const a = this.heroPlayer(j);
          if (j !== i && a.hp > 0 && dist2(a.x, a.y, d.x, d.y) <= REVIVE_RADIUS * REVIVE_RADIUS) by = j;
        }
      }
      if (by < 0) {
        d.reviveT = 0;
        continue;
      }
      d.reviveT = (d.reviveT ?? 0) + dt;
      if (d.reviveT >= need - 1e-9) {
        d.reviveT = 0;
        d.hp = d.maxHp * REVIVE_HEALTH;
        if (this.bossUp) this.bossRevives++;
        this.events.push({ type: 'revive', hero: i, by });
        this.rally(by, 'revive');
      }
    }
  }

  /** Apply a draft choice while the sim is paused for a level-up. */
  choose(index: number, hero = 0): void {
    if (this.state !== 'draft') return;
    if (this.heroes.length === 1) {
      const opt = this.choices[index];
      if (!opt) return;
      this.takePick(opt);
      this.choices = this.leftOfDeal(opt);
      if (this.choices.length) return;
      if (this.picksWaiting()) this.openDraft();
      else this.state = 'running';
      return;
    }
    this.use(hero);
    const opt = this.choices[index];
    if (opt) {
      this.takePick(opt);
      this.choices = this.leftOfDeal(opt);
    }
    this.use(0);
    // Deal the next cards to anyone with picks left, including a hero who levelled
    // on the same tick the draft opened. The run resumes once nobody has cards.
    this.openDraftAll();
    if (this.heroes.every((_, i) => this.choicesOf(i).length === 0)) this.state = 'running';
  }

  /**
   * Batch 16 step 5zzzk (casual, 5zzzb: "two cards to read before I've swung once", "three Spark picks back to back"):
   * two Sparks waiting come from one deal. The cards stay up for the second, in place of a fresh three; the one taken
   * stays too while it has a rank left, now offering that rank (without it a hero could no longer stack a Spark, and the
   * Emberwright won 65 of 92 Kiln runs, not 72; with it 72).
   * A Spark that completes a Fusion becomes that Fusion on the spot (25 Dec 2026). A delve is two deals, so waiting for
   * the next deal showed one in 5-8% of delves while 25-34% ended holding both parts. Not in the opening, tuned without it,
   * nor for Fill bots: a raid is tuned on the ranks they take instead (Smeltery Lumen party 73 of 144 won with it, 95 without, 88 before).
   */
  private leftOfDeal(took: DraftOption): DraftOption[] {
    const p = this.player;
    if (took.relic || !p.dealTakes || --p.dealTakes < 1) return [];
    p.dealTook = took.id;
    const made = this.firstDelve || this.rematch || (this.fillBots > 0 && this.acting >= this.heroes.length - this.fillBots) || !fusesWith(took.id).length ? undefined : this.readyFusion();
    return this.choices.flatMap((o) => {
      if (o !== took) return [o];
      if (made) return [{ id: made, nextRank: 1 }];
      const d = TALENTS[o.id];
      const more = this.rank(o.id) < d.maxRank && !this.deadCrit(o.id);
      return more ? [{ ...o, nextRank: this.rank(o.id) + 1 }] : [];
    });
  }

  /** A card taken: a Spark (a level's pick) or, once the levels are picked, the Relic. */
  private takePick(opt: DraftOption): void {
    const p = this.player;
    if (opt.relic) {
      p.relicPick = false;
      p.relicSwap = false;
      // The Sealed Jar's swap may keep the Relic already held; a real swap takes the old one's health change back off.
      if (opt.relic === p.relic) return;
      if (p.relic === 'spareWick') p.maxHp /= RELIC.wickMaxHp;
      if (p.relic === 'kilnWash') p.maxHp /= RELIC.washMaxHp;
      p.hp = Math.min(p.hp, p.maxHp);
      p.relic = opt.relic;
      if (opt.relic === 'spareWick') { p.maxHp *= RELIC.wickMaxHp; p.hp = Math.min(p.hp, p.maxHp); }
      if (opt.relic === 'kilnWash') { p.maxHp *= RELIC.washMaxHp; p.hp = Math.min(p.hp, p.maxHp); }
      this.events.push({ type: 'relic', id: opt.relic, hero: this.acting, x: p.x, y: p.y, picked: true });
      return;
    }
    this.applyTalent(opt.id);
    p.pendingLevels--;
  }

  /** Whether the acting hero has a pick waiting: a level's Spark, or the Relic after the door guard. */
  private picksWaiting(): boolean {
    return this.player.pendingLevels > 0 || !!this.player.relicPick;
  }

  /** The acting hero's next cards: Sparks while levels wait, then the Relic pick. */
  private nextCards(): DraftOption[] {
    this.player.dealTook = undefined;
    this.player.dealTakes = !this.rush ? Math.min(this.firstDelve || this.rematch ? OPENING_TAKES : DEAL_TAKES, this.player.pendingLevels) : 1;
    if (this.player.pendingLevels > 0) return this.rollDraft();
    return this.player.relicPick ? this.relicCards() : [];
  }

  /**
   * RELIC_OFFER Relics from the acting hero's pool (the starting four plus its Relic Blueprints, CP4 step 4), of those
   * that fit this dungeon (Spare Wick only in a solo dungeon; Loose Lid only where the boss has a Boil-over clock),
   * drawn on the run's rng.
   */
  relicCards(): DraftOption[] {
    const pool = relicPool(this.player.relicBps).filter((id) => (!RELICS[id].soloOnly || this.dungeonDef.style === 'solo') && (!RELICS[id].needsBoil || this.boilAfter(this.dungeonDef.boss as EnemyKind) !== undefined));
    const out: DraftOption[] = [];
    // The Sealed Jar's swap: the Relic held comes first (keep it), then RELIC_OFFER others.
    const held = this.player.relicSwap ? this.player.relic : undefined;
    if (held) {
      out.push({ id: 'relic' as TalentId, nextRank: 1, relic: held });
      const at = pool.indexOf(held);
      if (at >= 0) pool.splice(at, 1);
    }
    while (out.length < RELIC_OFFER + (held ? 1 : 0) && pool.length) out.push({ id: 'relic' as TalentId, nextRank: 1, relic: pool.splice(this.rng.int(pool.length), 1)[0] });
    return out;
  }

  /** Co-op: the draft cards hero `i` is choosing from (empty when they're done). */
  choicesOf(i: number): DraftOption[] {
    return i === this.acting ? this.choices : this.heroes[i].choices;
  }

  /**
   * The Deeper Door (DEEPER): whether this ended run may go on to it. A won solo delve of a solo place, played on the map,
   * from tier DEEPER.fromTier, not the opening, the ease-in, a Quick Delve, a key run, a party or a stress run, and not taken yet.
   */
  get deeperOpen(): boolean {
    return this.state === 'ended' && this.victory && this.deeper === 0 && !!this.halls && !this.stress && !this.firstDelve
      && !this.easeIn && !this.rush && this.bounty === undefined && !this.keyLevel && this.heroes.length === 1 && this.partySize === 1
      && this.dungeonDef.style === 'solo' && !this.dungeonDef.raid && this.tier >= DEEPER.fromTier && this.deeperFight() !== undefined;
  }

  /**
   * The Deeper Door's fight: one of the place's hard fights the run didn't already meet (any of them if it met all),
   * hashed from the seed (no run-rng draw), or none.
   */
  deeperFight(): EncounterId | undefined {
    if (this.deeper) return this.route[this.route.length - 1];
    const met = new Set<EncounterId>([...this.route, ...(this.halls?.packs.map((p) => p.enc) ?? [])]);
    const fresh = this.dungeonDef.hard.filter((e) => !met.has(e));
    const hard = fresh.length ? fresh : this.dungeonDef.hard;
    if (!hard.length) return undefined;
    let h = Math.imul(this.seed ^ 0x44656570, 0x9e3779b1) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
    return hard[(h >>> 4) % hard.length];
  }

  /** The opener pack that comes in with the Deeper Door's fight (DEEPER.adds), hashed from the seed like deeperFight. */
  deeperAdds(): EncounterId {
    const open = this.dungeonDef.openers;
    let h = Math.imul(this.seed ^ 0x41646473, 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
    return open[(h >>> 4) % open.length];
  }

  /**
   * The Deeper Door (DEEPER): an ended, won run goes on to one more hard fight at +1 tier, in the boss's room, at full
   * health. The run is open again until that fight is won (deeperWon) or the hero falls. Returns false when the door
   * isn't open (deeperOpen).
   */
  goDeeper(): boolean {
    const id = this.deeperFight();
    if (!this.deeperOpen || !id) return false;
    this.deeper = 1;
    this.deeperFrom = this.runDrops.length;
    this.victory = false;
    this.state = 'running';
    for (const e of this.enemies) if (e.alive) { e.alive = false; this.aliveEnemies--; }
    for (const pool of [this.telegraphs, this.zones, this.strikes, this.orbs, this.lances] as { alive: boolean }[][]) for (const o of pool) o.alive = false;
    // The boss is gone: nothing may read a reused enemy slot as her.
    this.bossIndex = -1;
    this.route.push(id);
    this.encounter = this.route.length - 1;
    const p = this.player;
    p.hp = p.maxHp;
    p.x = p.px = 0;
    p.y = p.py = ARENA * 0.45;
    this.phase = 'intro';
    this.phaseT = INTRO_TIME;
    this.events.push({ type: 'deeper', stage: 'start' });
    return true;
  }

  /** The Deeper Door was taken and its fight won. */
  get deeperWon(): boolean {
    return this.deeper === 2;
  }

  /** The Deeper Door's heat (DEEPER.heat): the stall breaker of its fight, and the clock that makes it a real stake. */
  private deeperHeat(): void {
    const H = DEEPER.heat, t = this.time - this.fightStartedAt - H.at;
    if (t < 0) return;
    const k = Math.floor(t / H.every);
    if (k < this.deeperPulses) return;
    if (k === 0) this.events.push({ type: 'deeper', stage: 'heat' });
    this.deeperPulses = k + 1;
    const p = this.player;
    this.addTelegraph('circle', p.x, p.y, ARENA * 2.2, 0, 0, H.show, (p.maxHp * (H.share + H.step * k)) / this.tierDamage, 'hit', -1, 'the deep heat');
  }

  /** The Deeper Door's fight is cleared: one more item at DEEPER.min or better, and the run ends as a win. */
  private deeperClear(): void {
    this.deeper = 2;
    this.events.push({ type: 'encounterClear', index: this.encounter, id: this.encounterDef.id });
    this.pickUp(this.makeItem(DEEPER.source, DEEPER.min));
    this.victory = true;
  }

  /**
   * Batch 16 step 5zx (5zv panel, 6 testers: the boss bar said "Fight 5 of 5" while the goal line said "2 rooms to the
   * boss"): the delve's fights as the player counts them, the boss and a Deeper Door fight included, the world boss's
   * shadow left out. A Halls map counts its main-path packs (the fork's two doors as one) and the boss, so a two-fight
   * map is 3 fights; `route` keeps the old length there (pack slots and run embers read it, so it stays as is).
   * `cleared` is the fights won so far (all of them on a win).
   */
  fightTally(): { of: number; cleared: number } {
    const m = this.halls;
    if (!m) {
      const of = this.route.filter((r) => r !== 'worldShadow').length;
      return { of, cleared: this.victory ? of : Math.min(this.encounter, of) };
    }
    const main = m.packs.filter((p) => p.main && !p.fork).length + (m.packs.some((p) => p.main && p.fork) ? 1 : 0);
    const deeper = this.deeper ? 1 : 0;
    const of = main + 1 + deeper;
    return { of, cleared: this.victory ? of : m.done ? main + deeper : Math.min(this.hallsMain, main) };
  }

  /** Step 5zx: the fight under way (or the next one, between fights), 1 to fightTally().of. */
  fightNow(): number {
    const t = this.fightTally();
    return Math.min(t.cleared + 1, t.of);
  }

  summary(): RunSummary {
    return {
      victory: this.victory,
      ...(this.state === 'ended' && !this.victory ? { fell: true } : {}),
      tier: this.tier,
      omens: [...this.omens],
      paths: [...this.paths],
      dungeon: this.dungeonId,
      bounty: this.bounty,
      fightsCleared: this.encounter,
      ...(this.bagEmbers ? { bagEmbers: this.bagEmbers } : {}),
      ...(this.halls ? { halls: true } : {}),
      ...(this.heat === 'quickStudy' ? { heat: this.heat } : {}),
      time: this.time,
      kills: this.kills,
      level: this.player.level,
      damageDealt: Math.round(this.damageDealt),
      shadowDamage: Math.round(this.shadowDamage),
      shadowTime: this.shadowStart >= 0 ? Math.round(Math.min(SHADOW_TIME, this.time - this.shadowStart))
        : this.raidStart >= 0 ? Math.round(this.time - this.raidStart) : 0,
      talents: { ...this.talents },
      week: this.week,
      ...(this.day !== undefined ? { day: this.day } : {}),
      ...(this.keyLevel ? { keyLevel: this.keyLevel } : {}),
      interrupts: this.player.interrupts ?? 0,
      namedKills: this.namedKills,
      ...(this.firstDelve ? { firstDelve: true, floorSaves: this.floorSaves } : {}),
      ...(this.rematch ? { rematch: this.rematch } : {}),
      ...(this.rush ? { rush: { leg: this.rush.leg, of: this.rush.of } } : {}),
      ...(this.easeIn ? { easeIn: this.easeIn } : {}),
      ...(this.halls?.packs.some((p) => p.fork === 'hard' && !p.skipped && p.state === 'cleared') ? { forkHard: true } : {}),
      ...(this.heroes.length > 1 ? { realHeroes: this.heroes.length - this.fillBots } : {}),
      ...(this.player.relic ? { relic: this.player.relic } : {}),
      ...(this.jar?.result ? { jar: this.jar.result } : {}),
      ...(this.dares.length ? { dares: [...this.dares] } : {}),
      // Step 5zx: the fights the player met, as the HUD and end screen count them (fightTally), for the best-try mark.
      fights: this.fightTally().of,
      fightsMet: this.fightTally().cleared,
      ...(!this.victory && this.bossSpawned ? { bossLeft: this.bossLeft() } : {}),
    };
  }

  /**
   * Batch 16 step 5zzzj (casual, 5zzzb panel: Cousin Fork's bar fell to 59%, then read 81%, "she healed"): how full a foe's
   * bar is drawn (0-1), for `hp` of its health. Her two flames start a new pool (ysSplit), so in stage 2 the bar carries on
   * from where she split instead of filling up again. It meets each Fury step's notch exactly when forkFuryCheck fires
   * the step, also when one hit took her past the split. Display only.
   */
  bossShare(e: Enemy, hp = e.hp): number {
    const f = Math.max(0, hp) / e.maxHp;
    if (e.kind !== 'ysmeret' || this.ysStage !== 2) return f;
    const from = this.ysSplitAt || YSMERETV2.split;
    const step = BOSS_FURY.at.find((a) => a < from) ?? 0;
    const at = step / YSMERETV2.split; // the pool left when that step comes
    return f <= at ? f * YSMERETV2.split : step + ((f - at) * (from - step)) / (1 - at);
  }

  /** Batch 4 step 6b: the boss's health left now (0-1), every boss-rank foe of the fight together. */
  private bossLeft(): number {
    // Step 5zzzj: two flames, one health: what is left is what her bar showed, not the new pool's share.
    const flame = this.ysStage === 2 ? this.enemies.find((e) => e.alive && e.kind === 'ysmeret') : undefined;
    if (flame) return Math.round(100 * this.bossShare(flame)) / 100;
    let hp = 0, max = 0;
    for (const e of this.enemies) {
      if (e.def.rank !== 'boss' || e.kind === 'worldShadow' || e.maxHp <= 0) continue;
      if (!e.alive && e.hp > 0) continue; // a pooled slot, not a felled boss
      max += e.maxHp;
      hp += e.alive ? Math.max(0, e.hp) : 0;
    }
    return max > 0 ? Math.round((100 * hp) / max) / 100 : 1;
  }

  /** Cheap state fingerprint for determinism tests and future server checks. */
  hash(): number {
    let h = 2166136261 >>> 0;
    const mix = (v: number) => {
      h ^= Math.round(v * 100) | 0;
      h = Math.imul(h, 16777619) >>> 0;
    };
    mix(this.tick);
    mix(this.player.x);
    mix(this.player.y);
    mix(this.player.hp);
    mix(this.kills);
    mix(this.rng.state);
    for (const e of this.enemies) if (e.alive) { mix(e.x); mix(e.y); mix(e.hp); }
    return h;
  }

  // ---------------------------------------------------------------- spawning

  // ---------------------------------------------------------------- dungeon

  get dungeonDef() {
    return DUNGEONS[this.dungeonId];
  }

  get encounterDef() {
    return ENCOUNTERS[this.route[Math.min(this.encounter, this.route.length - 1)]];
  }

  private dungeon(dt: number): void {
    if (this.hallsOn) {
      this.hallsClock(dt);
      return;
    }
    if (this.phase === 'intro') {
      this.phaseT -= dt;
      if (this.phaseT <= 0) this.startEncounter();
      return;
    }
    if (this.phase === 'choose') {
      this.phaseT -= dt;
      const p = this.player;
      const g = this.gates.find((q) => sq(q.x - p.x) + sq(q.y - p.y) <= sq(q.r + PLAYER_RADIUS));
      if (g) this.takeGate(g, false);
      else if (this.phaseT <= 0) this.takeGate(this.gates[0], true);
      return;
    }
    if (this.inShadow) {
      if (this.time - this.shadowStart >= SHADOW_TIME) this.shadowDone = true;
      return;
    }
    if (this.phase === 'fight') this.runOmens(dt);
    if (this.phase === 'fight' && this.bossSpawned) this.togetherTick(dt);
    if (this.phase === 'fight') this.dungeonClocks(dt);
    if (this.phase === 'fight' && this.layout !== 'open') this.layoutClock(dt);
    if (this.phase === 'fight' && this.arenaEvent) this.arenaEventClock(dt);
    if (this.phase === 'fight' && this.aliveEnemies > 0 && !this.victory) this.fightClock(dt);
    if (this.phase === 'fight' && this.reinforceN > 0 && !this.victory) this.reinforceClock(dt);
    if (this.phase === 'fight' && this.aliveEnemies === 0 && this.reinforceN === 0 && (!this.victory || this.shadowPending)) {
      if (this.deeper === 1) this.deeperClear();
      else this.clearEncounter();
    }
  }

  /**
   * Each dungeon's own per-tick fight clock. The arena's step and a Halls fight (hallsClock) both run it, so a
   * dungeon's mechanics can't run in one and not the other (H3b: the Glarewell's Brands never burst on the map
   * while this lived in the arena's step alone). Arena events stay arena-only (design, 25 Nov).
   */
  private dungeonClocks(dt: number): void {
    switch (this.dungeonId) {
      case 'glarewell': if (this.pillars.length || this.hallsOn) this.runGlarewell(dt); break;
      case 'hammerdeep': this.ondrelClock(dt); break;
      case 'ashvents': this.ysmeretClock(dt); break;
      case 'pressworks': this.oskelClock(dt); break;
      case 'coldmarrow': this.coldClock(dt); break;
      case 'wrackline': this.wrackClock(dt); break;
      case 'crucible': this.slagClock(dt); break;
      case 'hoard': this.coalClock(dt); break;
      case 'smeltery': this.colossusClock(dt); break;
      case 'flue': this.regentClock(dt); break;
    }
  }

  /** A won delve with a living world boss goes on to the shadow fight. */
  get shadowPending(): boolean {
    return this.victory && this.route[this.route.length - 1] === 'worldShadow' && !this.shadowDone;
  }
  get inShadow(): boolean {
    return this.shadowStart >= 0 && !this.shadowDone;
  }
  /** Seconds left in the shadow fight. */
  get shadowLeft(): number {
    return this.shadowStart >= 0 ? Math.max(0, SHADOW_TIME - (this.time - this.shadowStart)) : SHADOW_TIME;
  }

  /** C2's draws, made once per delve (the same whenever they are made, so namedPlan can ask early). */
  private planNamed(): void {
    if (this.namedAt === -2) {
      const r = new Rng((this.seed ^ 0x6e616d65) >>> 0);
      const fights = this.route.length - 1; // never the boss fight
      // Named Hunt (a tier rule): every delve has one. The chance is still drawn first, so lower tiers don't move.
      this.namedAt = r.chance(NAMED.chance) || this.hasRule('namedHunt') ? r.int(fights) : -1;
      this.namedTitle = r.int(NAMED_TITLES.length);
      this.namedAffix = r.int(C2_AFFIXES);
      // Phase 14 X2: an extra draw after the C2 ones, so the route pick and title don't move.
      if (r.chance(NAMED.newAffixChance)) this.namedAffix = C2_AFFIXES + r.int(AFFIXES.length - C2_AFFIXES);
      if (NAMED.forceAffix >= 0) this.namedAffix = NAMED.forceAffix;
      if (NAMED.forceNamed && this.namedAt < 0) this.namedAt = 1;
      // Batch 17 step 11g: a two-fight map holds two of the route's fights, so half the picks above fell on a fight the
      // map doesn't have. Under Named Hunt such a pick moves to one it has (an extra draw, last, so the rest don't move).
      if (this.namedAt >= 0 && this.hasRule('namedHunt')) {
        const slots = this.namedSlots();
        if (slots.length && !slots.includes(this.namedAt)) this.namedAt = slots[r.int(slots.length)];
      }
    }
  }

  /** The route slots a named foe can take on this map: its main-path packs that hold an elite, in order ([] with no map). */
  private namedSlots(): number[] {
    const packs = this.halls?.packs.filter((p) => p.main && p.foes.some((f) => ENEMIES[f.kind].rank === 'elite')) ?? [];
    return [...new Set(packs.map((p) => p.slot))].sort((a, b) => a - b);
  }

  /**
   * Phase 14 X4: this delve's named foe as it stands: the route position of its fight (a shrine there moves
   * it one on) and its affix, or null when the delve has none. Never in stress runs.
   */
  namedPlan(): { at: number; affix: Affix } | null {
    if (this.stress || this.route.length < 2) return null;
    this.planNamed();
    return this.namedAt >= 0 ? { at: this.namedAt, affix: AFFIXES[this.namedAffix] } : null;
  }

  /**
   * C2: some delves (every one under Named Hunt) hide one named elite in a fight before the boss.
   * Rolled on its own stream, so a delve's other rolls don't move.
   */
  private rollNamed(elite: number): void {
    // The first delve is the tutorial: no named elite with an affix in it.
    if (this.stress || this.firstDelve || this.route.length < 2) return;
    this.planNamed();
    if (this.encounter !== this.namedAt) return;
    if (elite < 0) {
      // A fight with no elite in it (a shrine, a fork's easy door): the next fight before the boss gets it.
      const later = this.hasRule('namedHunt') ? this.namedSlots().find((s) => s > this.encounter) : undefined;
      this.namedAt = later !== undefined ? later : this.encounter + 1 < this.route.length - 1 ? this.encounter + 1 : -1;
      return;
    }
    const e = this.enemies[elite];
    e.named = this.namedTitle;
    e.affix = this.namedAffix;
    this.namedMet = this.namedAffix;
    e.maxHp *= NAMED.hp;
    e.hp = e.maxHp;
    // Named Ward (a tier rule): every named foe shields itself below half, as the Warded mark does.
    if (AFFIXES[e.affix] === 'Warded' || this.hasRule('namedWard')) {
      e.ward = e.maxHp * NAMED.ward;
      e.warded = true;
    }
    this.events.push({ type: 'namedSpawn', index: elite, name: this.namedName(elite), affix: AFFIXES[e.affix] });
  }

  /** "Ashjaw, Rimehound" for a named elite, else the kind's name. */
  namedName(i: number): string {
    const e = this.enemies[i];
    return e.named >= 0 ? `${NAMED_TITLES[e.named]}, ${e.def.name}` : e.def.name;
  }

  /** The opening's fight 1 (meant to be lost): a first delve that isn't a rematch. */
  get kmLoseFight(): boolean {
    return this.firstDelve && !this.rematch;
  }

  /** Boil-over's steps so far: 0 before the boss boils over, then 1, 2, 3... one more every BOIL.every s. */
  get boilSteps(): number {
    return this.boilStart < 0 ? 0 : 1 + Math.floor((this.time - this.boilStart) / BOIL.every + 1e-9);
  }

  /** Boil-over's share on every hit a hero takes now (1 until the second step). */
  get boilMult(): number {
    const n = this.boilSteps;
    return n > 1 ? 1 + (this.firstDelve ? (this.kmLoseFight ? FIRST_DELVE.lose.boilStep : FIRST_DELVE.boil.step) : BOIL.step) * (n - 1) : 1;
  }

  /** Every hit a hero takes now is multiplied by this: Boil-over, times the raid's own share in its boss fight (RAID_BOSS.hit). */
  /**
   * HARDER (Steve's playtest, 12 Dec 2026): what every hit on a hero is multiplied by in a solo place, past the opening
   * and its ease-in delves (1 there, in raids, Boss Rush and stress runs); a group place uses HARDER.group outside its boss fight.
   */
  get harderHit(): number {
    // Batch 15 step 13a1: the opening's rooms hit for real (FIRST_DELVE.room.hit); her fight keeps 1.
    if (this.firstDelve) return this.kmOpen ? 1 : FIRST_DELVE.room.hit;
    if (this.stress || this.rush || this.dungeonDef.raid) return 1;
    if (this.dungeonDef.style === 'group') return this.encounterDef.id === this.dungeonDef.boss ? 1 : HARDER.group[this.dungeonId] ?? 1;
    if (this.heroes.length > 1) return 1;
    return (1 + ((HARDER.hit[this.cls] ?? 1) - 1) * (this.easeIn ? HARDER.easeIn : 1) * (HARDER.place[this.dungeonId] ?? 1)) * (this.harderEarly?.hit ?? 1) * (this.harderEarly?.cls?.[this.cls] ?? 1) * (HARDER.byClass[this.dungeonId]?.[this.cls] ?? 1) * this.guardHit;
  }

  /** TWO_FIGHT_TUNE.guardHp: the health share of the door guard's room at this tier (undefined off the table; solo two-fight maps only). */
  private get guardShare(): number | undefined {
    if (this.heroes.length > 1 || this.stress || !this.halls || !twoFightMap(this.halls)) return undefined;
    return TWO_FIGHT_TUNE[this.dungeonId]?.guardHp?.[this.tier];
  }

  /** GUARD_LOB: seconds the door guard's room has gone without taking health off the hero, and its health a tick ago. */
  private guardQuiet = 0;
  private guardSeenHp = 0;

  /**
   * GUARD_LOB (batch 16 step 5zzzzw): when the door guard's room has not touched the hero for `quiet` s, its nearest
   * free foe Lobs at the hero's feet, the Kiln Spout's move. Only on places with TWO_FIGHT_TUNE.guardLob, solo, never on
   * a Key run or for a hero still in the ease-in. Draws nothing from the run's rng.
   */
  private guardLobTick(dt: number): void {
    const tune = TWO_FIGHT_TUNE[this.dungeonId], share = tune?.guardLob;
    if (!share || this.tier > GUARD_LOB.top || this.heroes.length > 1 || this.stress || this.keyLevel || this.easeIn || !twoFightMap(this.halls!)) return;
    const k = this.halls!.packs.findIndex((pk) => pk.guard && pk.state === 'awake' && (tune!.guardLobIn?.includes(pk.enc) ?? true));
    const p = this.player;
    if (k < 0 || p.hp <= 0) { this.guardQuiet = 0; this.guardSeenHp = p.hp; return; }
    this.guardQuiet = p.hp < this.guardSeenHp ? 0 : this.guardQuiet + dt;
    this.guardSeenHp = p.hp;
    if (this.guardQuiet < GUARD_LOB.quiet || p.hp < p.maxHp * GUARD_LOB.spare) return;
    // A pack chaser (a hound, a Shade, a Snuffer) never throws; nor does a foe already in a cast.
    let i = -1, best = Infinity;
    for (let j = 0; j < this.enemies.length; j++) {
      const e = this.enemies[j];
      if (!e.alive || e.pack !== k || e.castId || FOE_AI_LUNGERS.has(e.kind)) continue;
      const d = dist2(p.x, p.y, e.x, e.y);
      if (d < best) { best = d; i = j; }
    }
    if (i < 0) return;
    this.guardQuiet = 0;
    const e = this.enemies[i];
    this.startCast(i, 'emberLob', 'Lob', VARIETY.lobCast, false);
    this.addTelegraph('circle', p.x, p.y, VARIETY.lobRadius, 0, 0, VARIETY.lobLand, (p.maxHp * share) / (this.tierDamage * this.harderHit), 'hit', i);
    this.events.push({ type: 'spitLob', index: i, x1: e.x, y1: e.y, x2: p.x, y2: p.y });
  }

  /** TWO_FIGHT_TUNE.guardHit: this class's share of the hits while the door guard's room is awake, on the tiers guardHp lists. */
  private get guardHit(): number {
    const hit = TWO_FIGHT_TUNE[this.dungeonId]?.guardHit?.[this.cls];
    return hit && this.guardShare !== undefined && this.halls!.packs.some((p) => p.guard && p.state === 'awake') ? hit : 1;
  }

  /** HARDER.early: this place's share at this tier (solo, past the opening and the ease-in; not Boss Rush or a stress run). */
  get harderEarly(): { foes: number; hit: number; cls?: Partial<Record<ClassId, number>> } | undefined {
    if (this.firstDelve || this.easeIn || this.stress || this.rush || this.heroes.length > 1 || this.dungeonDef.style === 'group' || this.dungeonDef.raid) return undefined;
    // Batch 17 step 12f: a first visit to the last tier is the climb's last step, so it keeps the hits of the tier below.
    return HARDER.early[this.dungeonId]?.[this.firstTop ? this.tier - 1 : this.tier];
  }

  get bossFightMult(): number {
    const hit = RAID_BOSS.hit[this.dungeonId];
    // Epic bosses step 2: the opening's Kiln Mother hits harder in fight 1 (FIRST_DELVE.lose.hit) than in a rematch.
    const open = this.kmOpen ? (this.rematch ? FIRST_DELVE.rematch.hit : FIRST_DELVE.lose.hit) : 1;
    const inBoss = this.encounterDef.id === this.dungeonDef.boss;
    // Batch 4 step 2: a longer entry-tier boss fight hits a little softer (ENTRY_BOSS.hit).
    const entry = inBoss ? this.entryBoss?.hit ?? 1 : 1;
    const quick = inBoss && this.quickBoss() > 1 ? QUICK_RUN.bossHit : 1;
    // Batch 12 step 1: a class whose remade Kiln Mother fight KILN_SOLO lengthened takes softer hits in it (KILN_SOLO_HIT).
    // Steve's 20 Dec playtest ("boss still easy"): the ease-in delves take KILN_EASE_IN_HIT in her fight.
    const kiln = inBoss && this.kilnSolo ? (this.easeIn ? KILN_EASE_IN_HIT[this.cls] : KILN_SOLO_HIT[this.cls]) ?? 1 : 1;
    return this.boilMult * open * entry * quick * kiln * (hit !== undefined && inBoss ? hit : 1);
  }

  /** A lone hero against the remade Kiln Mother at a KILN_BOSS_HP tier (not the opening): KILN_SOLO and KILN_SOLO_HIT apply. */
  get kilnSolo(): boolean {
    return this.dungeonId === 'kiln' && this.bossV2 && this.heroes.length === 1 && KILN_BOSS_HP[this.tier] !== undefined;
  }

  /** ENTRY_BOSS: this place's boss share at this tier (not the opening, Boss Rush or a stress run). */
  get entryBoss(): { hp: number; hit: number } | undefined {
    if (this.firstDelve || this.stress || this.rush) return undefined;
    // Batch 13 step 2: a solo place's tier with no ENTRY_BOSS row reads its TIER_BOSS curve (and the Kiln past KILN_BOSS_HP).
    // Not on a Delver's Key run (18 Dec 2026): with the curve on top (x3-6 health at tier 15) the 20-hour run's top Key sat
    // at +2-3 by hour 10 (was +16-26), and Key wins ran past par. Batch 16 step 5zzzz: past the tier cap a solo hero's Key
    // boss has it again, with much softer hits and brought in over the first Key levels (keyBoss, KEYS.bossFull).
    if (this.keyLevel && this.heroes.length === 1) {
      const row = tierBoss(this.dungeonId, this.tier);
      const own = KEYS.bossOwn[this.cls]?.[this.dungeonId] ?? SOLO_TIER_SHARE[this.dungeonId]?.[this.cls]?.[this.tier] ?? 1;
      const key = row && keyBoss(this.keyLevel, this.tier, this.dungeonId, this.cls, { hp: row.hp * (row.cls?.[this.cls] ?? 1) * own, hit: row.hit * (row.clsHit?.[this.cls] ?? 1) * soloTierHit(own) });
      if (key) return key;
    }
    const e = ENTRY_BOSS[this.dungeonId]?.[this.tier] ?? (this.keyLevel ? undefined : tierBoss(this.dungeonId, this.tier));
    // A solo hero's class can take its own share of her health (`cls`), for the classes that ran far off the rest.
    // Batch 12 step 2: and its own share of her hits (`clsHit`), where a longer fight lost more of its runs than the rest.
    const solo = this.heroes.length === 1;
    // Batch 12 step 3a: a party's share for each listed class it holds (`party`).
    const party = solo || !e?.party ? 1 : this.heroes.reduce((m, h) => m * (e.party![h.cls] ?? 1), 1);
    // Batch 17 step 11m: the one real hero of a Fill with bots run brings a share by class (`lead`, `leadHit`), as a solo hero does.
    const led = this.fillBots > 0 && this.heroes.length - this.fillBots === 1 ? this.heroes[0].cls : undefined;
    const lead = (led && e?.lead?.[led]) ?? 1, leadHit = (led && e?.leadHit?.[led]) ?? 1;
    // Batch 15 step 7: a solo hero's class share at this one tier (SOLO_TIER_SHARE), on top of the row; not on a Key run.
    const t = solo && !this.keyLevel ? SOLO_TIER_SHARE[this.dungeonId]?.[this.cls]?.[this.tier] : undefined;
    if (!e) return t === undefined ? undefined : { hp: t, hit: soloTierHit(t) };
    // Batch 17 step 12f: a climbing hero's first visit to tier 15 (FIRST_TOP), health only.
    const first = this.firstTop && solo ? FIRST_TOP.boss[this.dungeonId]?.[this.cls] ?? 1 : 1;
    const tf = t ?? 1;
    return { hp: e.hp * (solo ? e.cls?.[this.cls] ?? 1 : party * lead) * tf * first, hit: e.hit * (solo ? e.clsHit?.[this.cls] ?? 1 : leadHit) * soloTierHit(tf) * (solo && !this.keyLevel ? SOLO_TIER_HIT[this.dungeonId]?.[this.cls]?.[this.tier] ?? 1 : 1) };
  }

  /**
   * When this boss boils over, in seconds after it spawned (its enrage), or undefined for a boss that has none of its
   * own (a raid boss ends on its hard enrage instead). The boss plate counts down to it.
   */
  boilAfter(kind: EnemyKind): number | undefined {
    const at: Partial<Record<EnemyKind, number>> = {
      kilnMother: BOIL.kilnMother, maelra: FOUNDRY.enrageAfter, lensmother: GLARE.enrageAfter, nhevra: COLD.enrageAfter,
      hessa: WRACK.enrageAfter, ysmeret: YSMERET.enrageAfter, oskel: OSKEL.enrageAfter, ondrel: ONDREL.enrageAfter,
      grandmotherSlag: RAID_BOSS.boilAfter, vorhulm: RAID_BOSS.boilAfter, colossus: RAID_BOSS.boilAfter, regent: RAID_BOSS.boilAfter,
    };
    // The opening: her own Boil-over (FIRST_DELVE.boil, epic bosses step 2), sooner and steeper; nothing else moves it.
    if (this.firstDelve) return kind === 'kilnMother' ? (this.kmLoseFight ? FIRST_DELVE.lose.boilAt : FIRST_DELVE.boil.at) : undefined;
    const t = at[kind];
    if (t === undefined) return t;
    // Loose Lid (a Relic): the boss boils over sooner. Sand Glass: later (whoever in the party carries them).
    const has = (id: RelicId) => this.heroes.some((_, i) => this.heroPlayer(i).relic === id);
    // Early Boil (a tier rule): sooner by TIER_RULE_TUNING.boilSooner.
    return t - (has('looseLid') ? RELIC.lidSooner : 0) + (has('sandGlass') ? RELIC.sandLater : 0) - (this.hasRule('earlyBoil') ? TIER_RULE_TUNING.boilSooner : 0);
  }

  /** Every step of a fight: Boil-over in a boss fight, the stall breaker in any other (see BOIL and STALL). */
  private fightClock(dt: number): void {
    if (this.deeper === 1) { this.deeperHeat(); return; }
    if (this.encounterDef.id === this.dungeonDef.boss) {
      const b = this.bossIndex >= 0 ? this.enemies[this.bossIndex] : undefined;
      // Loose Lid (a Relic): the boss comes in with less health (once, whoever in the party carries it).
      if (!this.lidDone && b?.alive && b.def.rank === 'boss' && this.heroes.some((_, i) => this.heroPlayer(i).relic === 'looseLid')) {
        this.lidDone = true;
        b.hp *= RELIC.lidHp;
        b.maxHp *= RELIC.lidHp;
      }
      if (this.boilStart >= 0) {
        if (this.kmOpen && b?.alive && b.kind === 'kilnMother') this.kmOpenBoil(dt);
        return;
      }
      const after = b?.alive ? this.boilAfter(b.kind) : undefined;
      if (this.bossEnraged || (b?.alive && after !== undefined && this.time - b.spawnedAt >= after)) {
        this.boilStart = this.time;
        this.events.push({ type: 'boilOver', line: b && courtSpeaks(b.kind) ? courtTaunt(b.kind, 'boil', this.seed) : undefined });
      }
      return;
    }
    const limit = this.fightStartedAt + STALL.fight + (this.encounter === this.namedAt ? STALL.named : 0);
    if (this.time < limit) return;
    this.stallTickT -= dt;
    if (this.stallTickT > 0) return;
    this.stallTickT += 1;
    const share = STALL.ramp * (1 + Math.floor(this.time - limit));
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.alive) this.damageEnemy(i, e.maxHp * share, false, true);
    }
  }

  /**
   * The start of a fight, shared by an arena fight (startEncounter) and a Halls pack waking with nothing else awake
   * (hallsWake), so each dungeon's per-fight setup runs on both (design, H3 plan: Coldmarrow's full Hearthcoal, the
   * Glarewell's fresh pillars, the Wrackline's rafts).
   */
  private fightSetup(def: EncounterDef): void {
    this.phase = 'fight';
    this.fightStartedAt = this.time;
    for (let k = 0; k < this.heroes.length; k++) { const q = this.heroPlayer(k); q.hurtBy = {}; q.hurtMoves = {}; q.lastHurtBy = undefined; q.lastBlow = undefined; q.lastSwing = undefined; q.lastTankHit = undefined; }
    if (this.dungeonId === 'coldmarrow') {
      // Every fight starts with a full Hearthcoal and no Chill.
      for (let k = 0; k < this.heroes.length; k++) {
        const q = this.heroPlayer(k);
        q.coal = 1;
        q.coalR = this.coalMaxR;
        q.chill = 0;
        q.chillT = 0;
      }
    }
    if (this.dungeonId === 'wrackline') {
      // Fresh rafts every fight, spread round their circles; the first pull comes after a breather.
      // Phase 12 W1: every fight but Hessa's rolls its currents from the seed (which way each raft drifts,
      // and where they start), so the quay plays differently from fight to fight.
      const cur = this.rollCurrents(def.id);
      this.wrackX = 0;
      this.wrackY = 0;
      this.wrackRoom = -1;
      this.rafts = [0, 1, 2].map((k) => {
        const a = (k * 2 * Math.PI) / 3 + 0.5 + cur.turn;
        const ring = WRACK.raftRings[k];
        const dir = CURRENTS[cur.pattern][k];
        return { a, ring, dir, x: dcos(a) * ring, y: dsin(a) * ring, sunkT: 0 };
      });
      this.tideClockT = WRACK.firstTide;
      this.ebbWarnT = 0;
      this.ebbT = 0;
    }
    this.stallTickT = 0;
    this.player.haloUsed = false;
    this.player.windUsed = false;
    // Glarewell: fresh pillars every fight (a cracked pillar only stays down for that fight).
    this.pillars = this.dungeonId === 'glarewell'
      ? [0, 1, 2, 3].map((k) => {
        const a = Math.PI / 4 + (k * Math.PI) / 2;
        return { x: dcos(a) * GLARE.pillarRing, y: dsin(a) * GLARE.pillarRing, r: GLARE.pillarRadius, cracked: false };
      })
      : [];
    // The lens stands in the middle at the start of every fight (H3b: hallsGlare moves it to a woken pack's room).
    if (this.dungeonId === 'glarewell') { this.lightX = 0; this.lightY = 0; }
    this.markT = 0;
    this.markQueued = 0;
    this.tgMarkT = 0;
    this.lampBeam = null;
  }

  /**
   * H3b (design, 25 Nov): a Glarewell pack's room gets the fight's fresh pillars round its own middle, where the lens
   * stands: the arena's four on GLARE.pillarRing scaled to the room (clear of a Ring's island), left out where one
   * would stand off the floor or within reach of a doorway. A Cross room's own four stone pillars are its cover instead.
   */
  /**
   * H3d (design, 25 Nov): a woken quay room gets the arena's three rafts, drifting round its middle (a twin's: the half
   * the pack stands in). Their circles shrink with the room so a raft's far edge stays `HALLS_WRACK.clear` inside the
   * wall, which keeps every raft out of the doorways (moved in, never dropped).
   */
  private hallsWrack(room: number, px: number, py: number): void {
    const rm = this.halls!.rooms[room];
    let f = layoutFrame(rm);
    if (rm.shape === 'twin' && rm.parts) {
      const near = rm.parts.map((p) => (p as { c: number[] }).c).sort((a, b) => sq(a[0] - px) + sq(a[1] - py) - (sq(b[0] - px) + sq(b[1] - py)))[0];
      f = { x: near[0], y: near[1], r: near[2] };
    }
    this.wrackX = f.x;
    this.wrackY = f.y;
    this.wrackRoom = room;
    const s = Math.min(1, (f.r - WRACK.raftR - HALLS_WRACK.clear) / Math.max(...WRACK.raftRings));
    for (const r of this.rafts) {
      r.ring *= s;
      r.x = f.x + dcos(r.a) * r.ring;
      r.y = f.y + dsin(r.a) * r.ring;
    }
  }

  private hallsGlare(room: number): void {
    const m = this.halls!, rm = m.rooms[room], f = layoutFrame(rm);
    this.lightX = f.x;
    this.lightY = f.y;
    if (rm.shape === 'cross' && rm.holes?.length) {
      this.pillars = rm.holes.map((h) => {
        const b = (h as { b: number[] }).b;
        return { x: b[0], y: b[1], r: Math.min(b[2], b[3]), cracked: false, fixed: true };
      });
      return;
    }
    const pr = GLARE.pillarRadius;
    const ring = Math.max((GLARE.pillarRing * f.r) / ARENA, (rm.shape === 'ring' ? HALLS_GEN.island : 0) + pr + 40);
    const doors = m.corridors.flatMap((c) => (c.a === room ? [{ x: c.ax ?? rm.x, y: c.ay ?? rm.y }] : c.b === room ? [{ x: c.bx ?? rm.x, y: c.by ?? rm.y }] : []));
    const clear = HALLS.corridor / 2 + pr + 40;
    this.pillars = [0, 1, 2, 3].map((k) => {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      return { x: f.x + dcos(a) * ring, y: f.y + dsin(a) * ring, r: pr, cracked: false };
    }).filter((c) => roomGap(rm, c.x, c.y) >= c.r + 20 && doors.every((d) => dhypot(d.x - c.x, d.y - c.y) > clear));
  }

  private startEncounter(): void {
    const def = this.encounterDef;
    // FILL_BOT_AIM (batch 16 step 5b): the rooms now hurt the Fill bots, so they walk into the boss fight at full health and
    // the boss fight stays the fight it was (as the opening's doorHeal). The player's own hero keeps what it has.
    if (FILL_BOT_AIM.doorHeal && this.fillBots && def.id === this.dungeonDef.boss) {
      for (let j = this.heroes.length - this.fillBots; j < this.heroes.length; j++) { const q = this.heroPlayer(j); if (q.hp > 0) q.hp = q.maxHp; }
    }
    // The Deeper Door's room: its hard fight with one of the place's opener packs alongside (DEEPER.adds).
    const spawns = this.deeper && DEEPER.adds ? [...def.spawns, ...ENCOUNTERS[this.deeperAdds()].spawns] : def.spawns;
    this.fightSetup(def);
    const p = this.player;
    this.rollLayout(def.id);
    this.rollArenaEvent(def.id);
    this.rollStir(def.id);
    // Enter from the far side of the arena.
    const base = datan2(-p.y, -p.x) + this.rng.range(-0.6, 0.6);
    const all = spawns.reduce((a, s) => a + s.n, 0);
    // Phase 15 Y1: how this wave comes in (a hash, so the run rng above is untouched).
    this.waveShape = this.waveShapeAt(this.encounter, def.id);
    if (this.stir === 'wave') this.waveShape = (this.stirHash() >>> 12) & 1 && !ringless(spawns) ? 'ring' : 'pincer';
    this.reinforceN = this.waveShape === 'reinforce' ? reinforceCount(spawns) : 0;
    this.reinforceT = WAVES.reinforceAt;
    this.reinforceA = base - Math.PI / 2; // a flank, never the hero's own side
    const held = heldMask(spawns, this.reinforceN);
    const n = all - this.reinforceN;
    if (this.waveShape !== 'arc') {
      const r = this.arenaR - 60;
      this.events.push({ type: 'waveShape', id: this.waveShape, stage: 'start', x: dcos(base) * r, y: dsin(base) * r });
      if (this.waveShape !== 'reinforce') this.wavesMet |= WAVE_BIT[this.waveShape];
    }
    let at = 0;
    const edge = this.arenaR - 60;
    const onEdge = (a: number) => ({ x: dcos(a) * edge, y: dsin(a) * edge });
    const outside = [0, 0];
    const wavePos = (k: number): { x: number; y: number } => {
      if (this.waveShape === 'pincer') {
        // The two flanks (a quarter turn either side of the far side), so neither half lands on the hero.
        const side = k % 2, m = side ? Math.floor(n / 2) : Math.ceil(n / 2), idx = Math.floor(k / 2);
        return onEdge(base + (side ? -1 : 1) * (Math.PI / 2) + (idx - (m - 1) / 2) * 0.35);
      }
      if (this.waveShape === 'ring') {
        // A ring round the hero. A foe that would stand outside the arena goes to the wall instead, at least
        // ringR from the hero (further round the wall for each one, so they don't stack).
        const a = base + (k * 2 * Math.PI) / n;
        const rr = Math.min(WAVES.ringR, edge);
        const x = p.x + dcos(a) * rr, y = p.y + dsin(a) * rr;
        if (dhypot(x, y) <= edge) return { x, y };
        const d0 = dhypot(p.x, p.y), u = datan2(p.y, p.x);
        const c = (edge * edge + d0 * d0 - rr * rr) / (2 * edge * d0);
        const th = dacos(Math.max(-1, Math.min(1, c)));
        const side = dsin(a - u) >= 0 ? 1 : -1;
        outside[side > 0 ? 0 : 1]++;
        return onEdge(u + side * (th + 0.3 * (outside[side > 0 ? 0 : 1] - 1)));
      }
      return onEdge(base + (k - (n - 1) / 2) * 0.35);
    };
    let k = 0;
    let lead = -1;
    let firstElite = -1;
    for (const sp of spawns) {
      for (let j = 0; j < sp.n; j++, k++) {
        if (held[k]) continue;
        const pos = wavePos(at++);
        const a = datan2(pos.y, pos.x);
        const i = this.spawn(sp.kind, pos.x, pos.y);
        if (i < 0) continue;
        const e = this.enemies[i];
        if (firstElite < 0 && e.def.rank === 'elite') firstElite = i;
        if (like(sp.kind) === 'acolyte') {
          e.aux = a;
          e.aux2 = lead;
        } else if (lead < 0) lead = i;
        if (like(sp.kind) === 'rift') this.events.push({ type: 'riftOpen', x: e.x, y: e.y }); // V1: the Kiln's Hollow Rift fight
        if (sp.kind === 'worldShadow') {
          this.bossIndex = i;
          this.shadowStart = this.time;
          e.aux = 8; // first Molten Cataclysm
          this.bossPhase = 1;
          this.bossEnraged = false;
        }
        if (sp.kind === 'kilnMother') {
          this.bossSpawned = true;
          this.bossIndex = i;
          e.aux = 12; // first Molten Cataclysm
          this.bossVariant = this.rollKilnVariant();
          this.bossEcho = this.rollEcho(KILN_VARIANTS, this.bossVariant);
          this.echoNext = true; // QA #658: her first phase-3 signature is the echo, so a short last phase still hears it
          if (this.bossV2) this.kmStart();
          else if (this.firstDelve) this.kmOpenStart();
          this.events.push({ type: 'bossSpawn' });
        }
        // Wardens take turns mirroring, so one Quench can answer each Mirror Ward.
        if (like(sp.kind) === 'glassWarden') e.abilityT = 3 + j * 2.5;
        if (sp.kind === 'maelra') {
          this.bossSpawned = true;
          this.bossIndex = i;
          this.startMaelra();
          this.bossVariant = this.rollMaelraVariant();
          // Rising water is already in every version but the Sluicetide, so only the other two echo.
          this.bossEcho = this.rollEcho(MAELRA_ECHOES, this.bossVariant);
          this.echoLive = false; this.echoT = MAELRA_ECHO.first;
          this.events.push({ type: 'bossSpawn' });
        }
        if (sp.kind === 'lensmother') {
          this.bossSpawned = true;
          this.bossIndex = i;
          this.glareT = 6;
          this.bossBrandT = 4;
          this.crackT = GLARE.crackEvery;
          this.furyStart();
          this.ghClock = { lanes: 0 };
          this.ghShards = [];
          this.bossVariant = this.rollLensVariant();
          this.bossEcho = this.rollEcho(LENS_VARIANTS, this.bossVariant);
          this.echoNext = true; // her first brand-timer cast (or Glare, for a Carried Light echo) in phase 3 is the echo
          this.events.push({ type: 'bossSpawn' });
        }
        if (sp.kind === 'ondrel') {
          this.bossSpawned = true;
          this.bossIndex = i;
          this.anvilT = ONDREL.firstAnvil;
          this.choirT = ONDREL.firstChoir; // batch 4 step 3: his version's move, about 9 s in (STAGE1_VERSIONS note)
          this.choirN = 0;
          this.loadHero = -1;
          this.loadT = 0;
          this.homeStage = 0;
          this.homeT = 0;
          this.bossVariant = this.rollOndrelVariant();
          this.bossEcho = this.rollEcho(ONDREL_VARIANTS, this.bossVariant);
          this.echoNext = true;
          this.gripT = 0;
          this.slagTickT = 1;
          this.ondrelStage = 1;
          this.slagPatches = [];
          this.furyStart();
          this.iuClock = { slagAt: 0, slagX: 0, slagY: 0, run: 0, runAt: 0, runX: 0, runY: 0, forge: 0, forgeK: 0, hookAt: 0, hookA: 0, hookLen: 0, hookX: 0, hookY: 0 };
          e.maxHp *= ONDRELV2.hpMult; e.hp = e.maxHp;
          e.abilityT = ONDREL.sweepEvery;
          this.events.push({ type: 'bossSpawn' });
        }
        if (sp.kind === 'hessa') {
          // She holds the drain at the centre.
          e.x = e.px = 0;
          e.y = e.py = 0;
          this.bossSpawned = true;
          this.bossIndex = i;
          this.wrackPhase = 1;
          this.bossVariant = this.rollHessaVariant();
          this.bossEcho = this.rollEcho(HESSA_VARIANTS, this.bossVariant);
          this.echoNext = true; this.ebbEcho = false;
          this.sinkT = WRACK.firstSink;
          this.shoalT = WRACK.firstShoal;
          this.furyStart();
          this.aeClock = { lane: 0, flood: 0, floodAt: 0, floodA: 0, restUntil: 0 };
          this.events.push({ type: 'bossSpawn' });
        }
        if (sp.kind === 'nhevra') {
          this.bossSpawned = true;
          this.bossIndex = i;
          this.snuffT = COLD.firstSnuff;
          this.tideT = COLD.firstTide;
          this.nightT = COLD.firstNight;
          this.bossVariant = this.rollNhevraVariant();
          this.bossEcho = this.rollNhevraEcho();
          this.iceT = STAGE1_VERSIONS.firstCrack; // batch 4 step 3: a Cracking run's first crack in phase 1
          this.echoLive = false; this.echoT = 0;
          this.driftEmbers = [];
          this.furyStart();
          this.bqClock = { brood: 0, floor: 0, dark: 0, darkAt: 0, flare: 0 };
          this.bqPend = [];
          this.events.push({ type: 'bossSpawn' });
        }
        if (sp.kind === 'grandmotherSlag') {
          this.bossSpawned = true;
          this.bossIndex = i;
          this.bossPhase = 1;
          this.tgT = TOGETHER.first;
          this.tgMarkT = 0;
          this.ladleT = SLAG.firstLadle;
          this.raidStart = this.time;
          this.addsT = SLAG.firstAdds;
          this.pourT = SLAG.pourEvery;
          this.heatT = SLAG.heatEvery;
          this.raidVentT = 4;
          this.marksT = 9;
          this.raidBurnT = 1;
          this.lastEmberCast = false;
          this.bossVariant = this.rollSlagVariant();
          this.bossEcho = this.rollEcho(SLAG_VARIANTS, this.bossVariant);
          this.echoLive = false; this.echoT = 0;
          this.islands = [];
          this.islandN = 0;
          this.flowStage = 0;
          this.flowT = 0;
          this.events.push({ type: 'bossSpawn' });
        }
        if (sp.kind === 'regent') {
          this.bossSpawned = true;
          this.bossIndex = i;
          this.bossPhase = 1;
          this.tgT = TOGETHER.first;
          this.tgMarkT = 0;
          this.raidStart = this.time;
          this.decreeT = REGENT.firstDecree;
          this.ashT = REGENT.ashEvery;
          this.officeT = REGENT.officeEvery;
          this.officePulses = 0;
          this.regentDecree = [];
          this.lastEmberCast = false;
          this.summonsT = 0;
          this.bossVariant = this.rollRegentVariant();
          this.bossEcho = this.rollEcho(REGENT_VARIANTS, this.bossVariant);
          this.echoNext = true;
          this.events.push({ type: 'bossSpawn' });
        }
        if (sp.kind === 'colossus') {
          this.bossSpawned = true;
          this.bossIndex = i;
          this.bossPhase = 1;
          this.tgT = TOGETHER.first;
          this.tgMarkT = 0;
          this.raidStart = this.time;
          this.sweepT = COLO.firstSweep;
          this.wheelT = COLO.firstWheel;
          this.meltT = COLO.meltEvery;
          this.meltPulses = 0;
          this.colDmg = this.heroes.map(() => 0);
          const t = this.heroPlayer(this.targetOf(i, 0));
          this.colFacing = datan2(t.y - e.y, t.x - e.x);
          this.colPlate = 0;
          this.millT = 0;
          this.millDir = 1;
          this.millTickT = 0;
          this.bossVariant = this.rollColossusVariant();
          this.bossEcho = this.rollEcho(COLOSSUS_VARIANTS, this.bossVariant);
          this.echoNext = true;
          this.lastEmberCast = false;
          this.events.push({ type: 'bossSpawn' });
        }
        if (sp.kind === 'vorhulm') {
          this.bossSpawned = true;
          this.bossIndex = i;
          this.bossPhase = 1;
          this.tgT = TOGETHER.first;
          this.tgMarkT = 0;
          this.raidStart = this.time;
          this.gorgeT = COAL.firstGorge;
          this.chompT = COAL.firstChomp;
          this.swallowT = COAL.firstSwallow;
          this.spillT = COAL.firstSpill;
          this.swallowed = -1;
          this.crawIndex = -1;
          this.coalFed = 0;
          this.coalEmbers.length = 0;
          this.lastEmberCast = false;
          this.bossVariant = this.rollVorhulmVariant();
          this.bossEcho = this.rollEcho(VORHULM_VARIANTS, this.bossVariant);
          this.echoNext = true;
          this.bankN = 0;
          this.inhaleStage = 0;
          this.inhaleT = 0;
          this.events.push({ type: 'bossSpawn' });
        }
        if (sp.kind === 'hoarfrostWeaver') e.abilityT = 3;
        if (sp.kind === 'conchblower') e.abilityT = CONCH.first;
        if (sp.kind === 'ysmeret') {
          this.bossSpawned = true;
          this.bossIndex = i;
          this.twinVentT = YSMERET.firstVents;
          this.rollLeft = 0;
          this.rollDir = -1;
          this.bossVariant = this.rollYsmeretVariant();
          this.bossEcho = this.rollEcho(YSMERET_VARIANTS, this.bossVariant);
          this.echoNext = true; this.ventMove = this.bossVariant;
          this.scatterT = YSMERET.firstScatter;
          this.bellowT = YSMERET.firstBellow;
          this.ysStage = 1;
          this.ysF0 = this.ysF1 = -1;
          this.furyStart();
          this.cfClock = { fork: 0, bridge: 0, lash: 0, n: 0, leapAt: 0, leapLen: 0, leapFx: 0, leapFy: 0, leapX: 0, leapY: 0, restUntil: 0, clk: 0, quiet: 99, wait: {} as Record<string, [number, number]> };
          this.events.push({ type: 'bossSpawn' });
        }
        if (sp.kind === 'oskel') {
          this.bossSpawned = true;
          this.bossIndex = i;
          this.downT = OSKEL.firstDown;
          this.rivetT = OSKEL.firstRivets;
          this.stampT = OSKEL.firstStamp;
          this.bossVariant = this.rollOskelVariant();
          this.bossEcho = this.rollEcho(OSKEL_VARIANTS, this.bossVariant);
          this.echoNext = true;
          this.cutCount = 0;
          // OSKELV2: the belt's first way comes from the seed, not the rng, so the rest of the run's draws don't move.
          this.osStage = 1;
          this.osDir = ((this.seed & 7) * Math.PI) / 4;
          this.osFlipT = -1;
          if (OSKELV2.hpMult !== 1) { e.maxHp *= OSKELV2.hpMult; e.hp = e.maxHp; }
          this.furyStart();
          this.csClock = { platen: 0, n: 0, restUntil: 0 };
          this.events.push({ type: 'bossSpawn' });
        }
        if (sp.kind === 'lensbearer') e.abilityT = 4 + j * 3;
        if (sp.kind === 'brandkeeper') e.abilityT = 3;
        if (like(sp.kind) === 'cinderBrute') this.eliteSpawned = true;
        if (sp.kind === 'ashmaw') { this.rareSpawned = true; this.rareIndex = i; }
      }
    }
    if (this.stir === 'elite') {
      // One more of the fight's first elite kind joins from the far side.
      const kind = spawns.find((x) => ENEMIES[x.kind].rank === 'elite')!.kind;
      this.spawn(kind, dcos(base) * (this.arenaR - 60), dsin(base) * (this.arenaR - 60));
    }
    if (this.stir === 'named') this.namedAt = this.encounter;
    this.rollNamed(firstElite);
    if (this.stir) this.events.push({ type: 'stir', id: this.stir });
    this.events.push({ type: 'encounterStart', index: this.encounter, id: def.id });
  }

  private clearEncounter(): void {
    const def = this.encounterDef;
    this.events.push({ type: 'encounterClear', index: this.encounter, id: def.id });
    if (this.heroes.length === 1) this.clearEncounterFor(def);
    else this.eachHero(() => this.clearEncounterFor(def), true);
    this.afterClear(def);
  }

  private clearEncounterFor(def: (typeof ENCOUNTERS)[EncounterId], levels = 1): void {
    const p = this.player;
    // Every clear is a level: a talent draft, some healing, and a loot bag. (The door guard's level may be paid ahead: guardAhead.)
    if (levels > 0) {
      p.level += levels;
      p.pendingLevels += levels;
      this.events.push({ type: 'levelUp', level: p.level, hero: this.acting });
    }
    // Lean Clears (a tier rule): half the heal.
    // Batch F: a TWO_FIGHTS place may give back more on a clear (TWO_FIGHT_TUNE heal; no room between B and the door guard).
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * (this.halls && twoFightMap(this.halls) ? TWO_FIGHT_TUNE[this.dungeonId]?.heal ?? 0.3 : 0.3) * (this.hasRule('leanClears') ? TIER_RULE_TUNING.clearHeal : 1));
    if (def.id === 'shrine') {
      p.hp = p.maxHp;
    } else {
      // A clear bag rolls on the trash table, or the elite table after a named gate's fight (LOOT, 26 Nov: no floors).
      const src: LootSource = this.namedFight ? 'elite' : 'trash';
      // KILNTRASH: a trash pack drops no bag.
      if (this.trashClear) return;
      this.dropLoot(p.x + 40, p.y, src);
      // Phase 15 Y10: a stirred fight leaves a second bag.
      if (this.stir) this.dropLoot(p.x - 40, p.y, src);
    }
  }

  private afterClear(_def: (typeof ENCOUNTERS)[EncounterId]): void {
    this.chestPaid = false;
    this.douseMarks();
    // Co-op: heroes who went down get back up between fights.
    if (this.heroes.length > 1) for (let i = 0; i < this.heroes.length; i++) { const hp = this.heroPlayer(i); if (hp.hp <= 0) hp.hp = hp.maxHp * 0.3; }
    this.namedFight = false;
    this.countStir(this.route[this.encounter]);
    this.encounter++;
    this.openFork();
  }

  /** After a clear: offer a fork if this point in the route has one, else count down to the next fight. */
  private openFork(): void {
    const offer = this.stress || this.bounty !== undefined || this.firstDelve ? null : rollFork(this.route, this.encounter, (n) => this.rng.int(n), (q) => this.rng.chance(q), this.dungeonId);
    if (!offer) {
      this.phase = 'intro';
      this.phaseT = INTRO_TIME;
      return;
    }
    // Two gates side by side, a short walk from the player towards the arena's
    // centre, so both are on a phone screen at once.
    const p = this.player;
    const toward = dhypot(p.x, p.y) > 60 ? datan2(-p.y, -p.x) : -Math.PI / 2;
    const cx = p.x + dcos(toward) * 140;
    const cy = p.y + dsin(toward) * 140;
    const px = -dsin(toward) * 85;
    const py = dcos(toward) * 85;
    this.gates = offer.map((o, k) => ({ kind: o.kind, encounter: o.encounter, x: cx + (k ? px : -px), y: cy + (k ? py : -py), r: GATE_RADIUS }));
    this.phase = 'choose';
    this.phaseT = CHOOSE_TIME;
    this.events.push({ type: 'fork', gates: this.gates.map((g) => ({ ...g })) });
  }

  private takeGate(g: Gate, timedOut: boolean): void {
    this.route[this.encounter] = g.encounter;
    this.namedFight = g.kind === 'named';
    this.paths.push(g.kind);
    this.gates = [];
    this.events.push({ type: 'gateChosen', kind: g.kind, id: g.encounter, timedOut });
    this.phase = 'intro';
    this.phaseT = INTRO_TIME * 0.6;
  }

  // ---------------------------------------------------------------- Phase 18 Halls H1

  /**
   * Halls: R1, R3 and R5 roll a layout as their fights would today (layoutAt, by the route slot of the room's
   * main-path pack), placed inside the room and scaled to it. Stones and lava stand all run; vents flare only while a
   * pack in their room is awake.
   */
  private hallsLayouts(): void {
    const m = this.halls!;
    this.stones = [];
    this.lava = [];
    this.flareVents = [];
    this.layout = 'open';
    const rolled = new Map<number, string>();
    for (const { room, slot } of m.layoutRooms) {
      const rm = m.rooms[room];
      const id = this.route[slot];
      const h = this.layoutHash(slot);
      if (h === undefined || !this.layoutRolls(id)) continue;
      const lay = this.layoutAt(slot, id);
      rolled.set(room, lay);
      let turn = ((h >>> 8) % 360) * (Math.PI / 180);
      // H2c: placed round the room's layout frame; a piece that would stand off the floor (in a cross's pillar, on a
      // ring's island) is left out. A round room is placed exactly as H1's.
      const f = layoutFrame(rm);
      const s = f.r / ARENA;
      const shaped = !!(rm.parts || rm.holes);
      const onFloor = (x: number, y: number, r: number) => !shaped || roomGap(rm, x, y) >= r + 20;
      if (lay === 'pillars') {
        for (let k = 0; k < LAYOUT.stoneCount; k++) {
          const a = turn + (k * 2 * Math.PI) / LAYOUT.stoneCount;
          const x = f.x + dcos(a) * LAYOUT.stoneRing * s, y = f.y + dsin(a) * LAYOUT.stoneRing * s;
          if (onFloor(x, y, LAYOUT.stoneRadius)) this.stones.push({ x, y, r: LAYOUT.stoneRadius });
        }
      } else if (lay === 'channel') {
        if (!shaped) {
          const L = rm.r - 40;
          this.lava.push({ x1: rm.x + dcos(turn) * L, y1: rm.y + dsin(turn) * L, x2: rm.x - dcos(turn) * L, y2: rm.y - dsin(turn) * L, w: LAYOUT.lavaWidth, room, heat: 0 });
        } else {
          // Along one of the room's axes (a hall's or a cross's arm), across the whole floor, in runs that keep 40 off
          // every wall and island past its own half width (a ring's channel is two runs either side of its hearth).
          turn = Math.round(turn / (Math.PI / 2)) * (Math.PI / 2);
          const ux = dcos(turn), uy = dsin(turn);
          let run: number | null = null;
          for (let t = -rm.r * 2; t <= rm.r * 2 + 10; t += 10) {
            const ok = t <= rm.r * 2 && roomGap(rm, f.x + ux * t, f.y + uy * t) >= 40 + LAYOUT.lavaWidth / 2;
            if (ok && run === null) run = t;
            if (!ok && run !== null) {
              const t1 = t - 10;
              if (t1 - run >= 120) this.lava.push({ x1: f.x + ux * run, y1: f.y + uy * run, x2: f.x + ux * t1, y2: f.y + uy * t1, w: LAYOUT.lavaWidth, room, heat: 0 });
              run = null;
            }
          }
        }
      } else if (lay === 'vents') {
        for (let k = 0; k < LAYOUT.ventCount; k++) {
          const a = turn + (k * 2 * Math.PI) / LAYOUT.ventCount;
          const x = f.x + dcos(a) * LAYOUT.ventRing * s, y = f.y + dsin(a) * LAYOUT.ventRing * s;
          if (onFloor(x, y, 30)) m.vents.push({ room, x, y });
        }
      }
    }
    // Batch 16 step 5zc: a job room's embers and brazier never lie in its lava or on a pillar (clearJobSpots).
    for (const pk of m.packs) {
      const job = pk.job;
      if (!job || job.kind === 'seals' || !rolled.has(pk.room)) continue;
      const spots = job.kind === 'ember' ? [...job.embers, job.brazier] : [job.brazier];
      clearJobSpots(m.rooms[pk.room], spots, this.lava.filter((c) => c.room === pk.room), this.stones);
    }
    // H2d: each room's theme, matched to the layout it rolled.
    hallsThemes(m, this.seed, (r) => rolled.get(r), this.dungeonId);
  }

  /**
   * H2b room lock (Steve, 25 Nov: "if you start attacking something in a room it should lock"). A pack waking starts its
   * room sealing; HALLS.lockDelay s later the grates drop. Then a hero in a doorway is pushed in, the room's foes are
   * brought in, and if no living hero is inside, the room's awake packs leash (their foes go and they sleep again, at full
   * health when next woken). The grates lift once no pack in the room is awake.
   */
  private hallsLocks(dt: number): void {
    const m = this.halls!;
    const packRoom = (k: number) => m.packs[k].room;
    m.rooms.forEach((rm, i) => {
      const awake = m.packs.some((pk, k) => pk.state === 'awake' && packRoom(k) === i);
      if (rm.lock === undefined || rm.lock < 0) {
        if (rm.lifted !== undefined) rm.lifted += dt;
        if (!awake) return;
        rm.lock = 0;
        this.events.push({ type: 'hallsGrateWarn', room: i });
        return;
      }
      if (!awake) {
        // Lifts once no pack in the room is awake (cleared). A seal that never dropped just stops warning.
        if (rm.lock >= HALLS.lockDelay) this.events.push({ type: 'hallsGrateLift', room: i });
        rm.lock = -1;
        rm.lifted = 0;
        return;
      }
      const was = rm.lock;
      rm.lock += dt;
      // A Fill bot who gets back up outside after the drop is brought in too.
      if (was >= HALLS.lockDelay) { this.bringBotsIn(i); return; }
      if (rm.lock < HALLS.lockDelay) return;
      // The grates drop. A hero standing in a doorway (within reach of the room's rim) is pushed inside.
      let inside = 0;
      for (let h = 0; h < this.heroes.length; h++) {
        const q = this.heroPlayer(h);
        if (q.hp <= 0) continue;
        const g = roomGap(rm, q.x, q.y);
        if (g < 0 && g >= -HALLS.corridor / 2 && corridorAt(m, q.x, q.y) >= 0) {
          const to = roomClamp(rm, q.x, q.y, 20);
          q.x = q.px = to.x;
          q.y = q.py = to.y;
        }
        if (roomGap(rm, q.x, q.y) >= 0) inside++;
      }
      if (!inside) {
        // Everyone walked away: the room's awake packs leash.
        m.packs.forEach((pk, k) => {
          if (pk.state !== 'awake' || packRoom(k) !== i) return;
          for (const e of this.enemies) if (e.alive && e.pack === k) { e.alive = false; this.aliveEnemies--; }
          pk.state = 'asleep';
        });
        rm.lock = -1;
        rm.lifted = 0;
        this.events.push({ type: 'hallsLeash', room: i });
        return;
      }
      // The room's own foes caught outside are brought in through the nearest doorway.
      for (const e of this.enemies) {
        if (!e.alive || e.pack === undefined || packRoom(e.pack) !== i) continue;
        if (roomGap(rm, e.x, e.y) >= e.def.radius) continue;
        const to = roomClamp(rm, e.x, e.y, e.def.radius + 10);
        e.x = e.px = to.x;
        e.y = e.py = to.y;
      }
      this.bringBotsIn(i);
      this.events.push({ type: 'hallsGrateDrop', room: i });
    });
  }

  /**
   * Batch 16 step 5zzi: no living Fill bot stays shut outside sealed room `i` (the panel's casual saw two bots stand at
   * the grates for 18 s). Each one outside comes in through the doorway nearest to it. A bot in another sealed room stays
   * in its own fight. Real heroes are never moved: they walk in through the grates (clampGrates letIn).
   */
  private bringBotsIn(i: number): void {
    if (!this.fillBots) return;
    const m = this.halls!, rm = m.rooms[i];
    for (let h = this.heroes.length - this.fillBots; h < this.heroes.length; h++) {
      const q = this.heroPlayer(h);
      if (q.hp <= 0 || (q.swallowT ?? 0) > 0 || roomGap(rm, q.x, q.y) >= 0) continue;
      if (m.rooms.some((r) => r !== rm && r.lock !== undefined && r.lock >= HALLS.lockDelay && roomGap(r, q.x, q.y) >= 0)) continue;
      let dx = q.x, dy = q.y, bd = Infinity;
      for (const c of m.corridors) {
        if (c.a !== i && c.b !== i) continue;
        // The doorway: where the corridor's line, walked from its other end, first stands on this room's floor.
        const e = corridorEnds(m, c), near = c.a === i;
        const ox = near ? e.x2 : e.x1, oy = near ? e.y2 : e.y1, ex = near ? e.x1 : e.x2, ey = near ? e.y1 : e.y2;
        const n = Math.max(1, Math.ceil(dhypot(ex - ox, ey - oy) / 10));
        let k = 0;
        while (k < n && roomGap(rm, ox + ((ex - ox) * k) / n, oy + ((ey - oy) * k) / n) < 0) k++;
        const x = ox + ((ex - ox) * k) / n, y = oy + ((ey - oy) * k) / n;
        const d = dist2(x, y, q.x, q.y);
        if (d < bd) { bd = d; dx = x; dy = y; }
      }
      const to = roomClamp(rm, dx, dy, 20);
      q.x = q.px = to.x;
      q.y = q.py = to.y;
    }
  }

  /** The sealed room (grates down) a Halls pack's foe belongs to, or null. */
  private sealedRoomOf(e: Enemy): HallsMap['rooms'][number] | null {
    if (!this.hallsOn || e.pack === undefined) return null;
    const m = this.halls!;
    const rm = m.rooms[m.packs[e.pack]?.room ?? -1];
    return rm && rm.lock !== undefined && rm.lock >= HALLS.lockDelay ? rm : null;
  }

  /** The living hero inside `rm` nearest (x, y), or -1. */
  private heroInRoom(rm: HallsMap['rooms'][number], x: number, y: number): number {
    let best = -1, bd = Infinity;
    for (let k = 0; k < this.heroes.length; k++) {
      const q = this.heroPlayer(k);
      if (q.hp <= 0 || roomGap(rm, q.x, q.y) < 0) continue;
      const d = dist2(q.x, q.y, x, y);
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  }

  /** Whether the party is catching its breath on the map (the client's cue). */
  get hallsResting(): boolean {
    return this.hallsOn && this.hallsQuietT >= HALLS.rest.delay;
  }

  /**
   * Halls "Catch breath" (design, 24 Nov): once nothing has been awake or alive for HALLS.rest.delay s, each living hero
   * gets back HALLS.rest.hp of max hp a second and its class resource builds HALLS.rest.res a second faster. It stops the
   * moment a pack wakes. Only on the map: never in the boss arena or an arena delve.
   */
  private hallsRest(dt: number): void {
    const m = this.halls!;
    if (this.aliveEnemies > 0 || m.packs.some((pk) => pk.state === 'awake')) { this.hallsQuietT = 0; return; }
    this.hallsQuietT += dt;
    if (this.hallsQuietT < HALLS.rest.delay) return;
    const at = this.acting;
    for (let k = 0; k < this.heroes.length; k++) {
      const q = this.heroPlayer(k);
      if (q.hp <= 0) continue;
      q.hp = Math.min(q.maxHp, q.hp + q.maxHp * HALLS.rest.hp * dt);
      this.use(k);
      this.addHeat(HALLS.rest.res * dt);
    }
    this.use(at);
  }

  /** Halls: a room's lava heats while its pack is awake and cools back to crust once nothing there is (design, 24 Nov). */
  private hallsLavaHeat(dt: number): void {
    const m = this.halls!;
    for (const c of this.lava) {
      if (c.room === undefined || c.heat === undefined) continue;
      const hot = m.packs.some((pk) => pk.state === 'awake' && roomAt(m, pk.x, pk.y) === c.room);
      c.heat = Math.max(0, Math.min(1, c.heat + (hot ? dt : -dt) / HALLS.lockDelay));
    }
  }

  /** Halls: the awake pack whose centre is nearest (x, y), or -1 with none awake. */
  private hallsNearestAwake(x: number, y: number): number {
    const m = this.halls;
    if (!m) return -1;
    let best = -1, bd = Infinity;
    m.packs.forEach((pk, k) => {
      if (pk.state !== 'awake') return;
      const d = sq(pk.x - x) + sq(pk.y - y);
      if (d < bd) { bd = d; best = k; }
    });
    return best;
  }

  /** Halls, every step on the map: rooms seen, packs waking, fights clearing, and the boss door. */
  private hallsClock(dt: number): void {
    const m = this.halls!;
    // The opening's rematch starts at the boss door: the rooms count as cleared, and the hero brings the door's levels
    // (FIRST_DELVE.rematch.levels Sparks to pick again, at full health), as it had on fight 1.
    if (this.rematch && !this.kmOpen) {
      for (const pk of m.packs) pk.state = 'cleared';
      const p = this.player;
      for (let k = 0; k < FIRST_DELVE.rematch.levels; k++) {
        p.level++;
        p.xpToNext = xpFor(p.level);
        p.pendingLevels++;
      }
      p.hp = p.maxHp;
      this.hallsEnterBoss();
      return;
    }
    if (this.rush && !this.rushIn) { this.rushStart(); return; }
    this.hallsLocks(dt);
    for (let k = 0; k < this.heroes.length; k++) {
      const q = this.heroPlayer(k);
      if (q.hp <= 0) continue;
      const r = roomAt(m, q.x, q.y);
      if (r >= 0) m.seen[r] = true;
      // Variety V6 part 2: the Kiln run's side-room chest opens when a hero walks up to it: one bag on the elite table.
      // dropLoot is called only then, so a run that skips the room draws nothing more from the rng.
      if (m.chest && !m.chest.open && dhypot(q.x - m.chest.x, q.y - m.chest.y) <= HALLS_CHEST.reach) {
        m.chest.open = true;
        this.dropLoot(m.chest.x, m.chest.y + HALLS_CHEST.bagOut, 'elite');
        this.events.push({ type: 'hallsChest', x: m.chest.x, y: m.chest.y, hero: k });
      }
    }
    for (let k = 0; k < m.packs.length; k++) if (m.packs[k].state === 'asleep' && this.hallsStirs(k)) this.hallsWake(k);
    if (this.lava.length) this.hallsLavaHeat(dt);
    if (this.phase === 'fight') {
      this.runOmens(dt);
      this.dungeonClocks(dt);
      if (this.lava.length || this.flareVents.length) this.layoutClock(dt);
      if (this.aliveEnemies > 0 && !this.victory) this.fightClock(dt);
      if (this.emberJob) this.emberTick(dt);
      if (this.hearthJob) this.hearthTick(dt);
      if (this.sealJob) this.sealTick();
      this.guardLobTick(dt);
      for (let k = 0; k < m.packs.length; k++) {
        if (m.packs[k].state !== 'awake') continue;
        // Carry the ember / Hold the hearth: the room clears when the job is done, not when its foes fall.
        if (this.emberJob?.pack === k || this.hearthJob?.pack === k) continue;
        if (!this.enemies.some((e) => e.alive && e.pack === k)) this.hallsClear(k);
      }
      if (!m.packs.some((pk) => pk.state === 'awake')) {
        this.phase = 'cleared';
        this.encounter = this.hallsMain;
        this.douseMarks();
      }
      this.hallsQuietT = 0;
      return;
    }
    this.hallsRest(dt);
    if (this.lava.length) this.layoutClock(dt);
    if (this.jar) this.jarTick(dt);
    const guard = m.packs.find((pk) => pk.guard);
    if (guard && guard.state !== 'cleared') return;
    for (let k = 0; k < this.heroes.length; k++) {
      const q = this.heroPlayer(k);
      if (q.hp > 0 && sq(q.x - m.door.x) + sq(q.y - m.door.y) <= sq(HALLS.door)) { this.hallsEnterBoss(); return; }
    }
  }

  /**
   * Top ten step 5, the Sealed Jar: it shows once the door guard's pack is cleared, and breaks after the hero has stood on
   * it SEALED_JAR.breakT. The result rolls on its own stream (the run's rng is untouched, so leaving it sealed changes
   * nothing else). Spark: one more pick. Relic: a swap pick. Embers: doubled at the end (runEmbers). Cracked: an Omen joins
   * the run (luck is not raised) and the boss's item rolls up a rarity.
   */
  private jarTick(dt: number): void {
    const j = this.jar!;
    const m = this.halls!;
    if (j.state === 'hidden') {
      if (m.packs[j.pack].state !== 'cleared') return;
      j.state = 'sealed';
      this.events.push({ type: 'sealedJar', stage: 'ready', x: j.x, y: j.y });
    }
    if (j.state !== 'sealed') return;
    const p = this.player;
    if (p.hp > 0 && sq(p.x - j.x) + sq(p.y - j.y) <= sq(SEALED_JAR.r)) j.t += dt;
    else j.t = 0;
    if (j.t < SEALED_JAR.breakT - 1e-9) return;
    const r = new Rng((this.seed ^ 0x5ea1ed) >>> 0);
    let result = jarResult(r.next());
    if (result === 'relic' && !this.relicsOn) result = 'spark';
    j.state = 'broken';
    j.result = result;
    let omen: OmenId | undefined;
    if (result === 'spark') p.pendingLevels++;
    if (result === 'relic') { p.relicPick = true; p.relicSwap = true; }
    if (result === 'cracked') {
      const order = [...SEALED_JAR.omens];
      for (let i = order.length - 1; i > 0; i--) { const k = r.int(i + 1); [order[i], order[k]] = [order[k], order[i]]; }
      omen = order.find((o) => !this.omens.includes(o));
      if (omen) this.omens.push(omen);
    }
    this.events.push({ type: 'sealedJar', stage: 'broken', x: j.x, y: j.y, result, ...(omen ? { omen } : {}) });
  }

  /** Halls: whether sleeping pack `k` wakes this step (a living hero inside its ring, or an awake foe close by). */
  private hallsStirs(k: number): boolean {
    const m = this.halls!;
    const pk = m.packs[k];
    for (let h = 0; h < this.heroes.length; h++) {
      const q = this.heroPlayer(h);
      if (q.hp > 0 && sq(q.x - pk.x) + sq(q.y - pk.y) <= sq(HALLS.reach)) return true;
      // Every map (Steve, 11 Dec 2026; the Kiln run since 1.0 CP2): stepping into the room is enough.
      if (q.hp > 0 && pk.roomWake && roomAt(m, q.x, q.y) === pk.room) return true;
    }
    for (const e of this.enemies) if (e.alive && sq(e.x - pk.x) + sq(e.y - pk.y) <= sq(HALLS.pull)) return true;
    return false;
  }

  /**
   * H3c (design, 25 Nov): on a Halls map the Dimhorn's Dark Call brings its hounds in from the dark edge of its own
   * room, behind it as seen from the room's middle, and they join its pack. A spot off the floor or within a sleeping
   * pack's pull is walked in toward the Dimhorn, so the call never wakes a pack in another room.
   */
  private hallsDarkCall(e: Enemy): void {
    const m = this.halls!;
    const pack = e.pack ?? -1;
    const ri = pack >= 0 ? m.packs[pack].room : roomAt(m, e.x, e.y);
    if (ri < 0) return;
    const rm = m.rooms[ri], f = layoutFrame(rm), R = ENEMIES.rimehound.radius;
    const a = datan2(e.y - f.y, e.x - f.x);
    const ok = (x: number, y: number) => roomGap(rm, x, y) >= R + 20 && m.packs.every((pk) => pk.state !== 'asleep' || sq(pk.x - x) + sq(pk.y - y) > sq(HALLS.pull + 40));
    const was = this.hallsWaking;
    this.hallsWaking = pack;
    let lx = e.x, ly = e.y;
    for (let k = 0; k < DIMHORN.calls; k++) {
      const b = a + (k - (DIMHORN.calls - 1) / 2) * 0.35;
      // From the room's rim inward to the Dimhorn's own spot.
      let x = e.x, y = e.y;
      const rx = f.x + dcos(b) * f.r, ry = f.y + dsin(b) * f.r;
      for (let t = 1; t >= 0; t -= 0.05) {
        const qx = e.x + (rx - e.x) * t, qy = e.y + (ry - e.y) * t;
        if (ok(qx, qy)) { x = qx; y = qy; break; }
      }
      if (!ok(x, y)) continue;
      this.spawn('rimehound', x, y);
      lx = x; ly = y;
    }
    this.hallsWaking = was;
    this.events.push({ type: 'waveShape', id: 'reinforce', stage: 'land', x: lx, y: ly });
  }

  /**
   * Halls: pack `k` wakes. Its foes spawn where they stood (hp depth from the pack's route slot), and the first pack
   * awake starts a fight as startEncounter does. A shrine has no foes: stepping in clears it at once.
   */
  private hallsWake(k: number): void {
    const m = this.halls!;
    const pk = m.packs[k];
    const def = ENCOUNTERS[pk.enc];
    const first = !m.packs.some((q) => q.state === 'awake');
    pk.state = 'awake';
    this.events.push({ type: 'hallsWake', pack: k });
    // 1.0 CP2, the Kiln run's fork: taking one door sends the other door's pack away, unfought and unpaid.
    if (pk.fork) for (const q of m.packs) if (q.fork && q !== pk && q.state === 'asleep') { q.state = 'cleared'; q.skipped = true; }
    if (!def.spawns.length) {
      this.hallsClear(k);
      return;
    }
    this.encounter = pk.slot;
    if (first) this.fightSetup(def);
    if (first && this.dungeonId === 'glarewell') this.hallsGlare(pk.room);
    if (first && this.dungeonId === 'wrackline') this.hallsWrack(pk.room, pk.x, pk.y);
    this.hallsWaking = k;
    let lead = -1;
    let firstElite = -1;
    // Batch 16 step 5zzzzd: the door guard's room carries its own health share on the tiers TWO_FIGHT_TUNE.guardHp lists (solo).
    const guardHp = pk.guard ? this.guardShare ?? 1 : 1;
    pk.foes.forEach((f, j) => {
      const i = this.spawn(f.kind, f.x, f.y);
      if (i < 0) return;
      const e = this.enemies[i];
      if (pk.trash || f.trash) e.maxHp = e.hp = e.maxHp * KILNTRASH.hp;
      // The opening: each room's foe at its own health (FIRST_DELVE.kindHp); R1's hounds bigger and slower.
      else if (this.firstDelve) {
        e.maxHp = e.hp = e.maxHp * (FIRST_DELVE.kindHp[f.kind] ?? 1);
        if (f.kind === 'cinderhound') e.def = OPENING_HOUND;
      }
      // KILNTRASH.named (design, 25 Nov): on a map with trash, the other packs' foes at this share of health.
      else if (KILNTRASH.named !== 1 && this.halls!.packs.some((q) => q.trash)) e.maxHp = e.hp = e.maxHp * KILNTRASH.named;
      if (guardHp !== 1) e.maxHp = e.hp = e.maxHp * guardHp;
      if (firstElite < 0 && e.def.rank === 'elite') firstElite = i;
      // As startEncounter: acolytes circle the pack's first foe, and some foes start their ability clocks offset.
      if (like(f.kind) === 'acolyte') {
        e.aux = datan2(f.y - pk.y, f.x - pk.x);
        e.aux2 = lead;
      } else if (lead < 0) lead = i;
      if (like(f.kind) === 'rift') this.events.push({ type: 'riftOpen', x: e.x, y: e.y });
      if (like(f.kind) === 'glassWarden') e.abilityT = 3 + j * 2.5;
      if (f.kind === 'hoarfrostWeaver') e.abilityT = 3;
      if (f.kind === 'conchblower') e.abilityT = CONCH.first;
      if (f.kind === 'lensbearer') e.abilityT = 4 + j * 3;
      if (f.kind === 'brandkeeper') e.abilityT = 3;
      if (like(f.kind) === 'cinderBrute') this.eliteSpawned = true;
      if (f.kind === 'ashmaw') { this.rareSpawned = true; this.rareIndex = i; }
    });
    this.hallsWaking = -1;
    // Break the seals: the seals stand before the rafts settle, so a raft slides off them as off a rift (H3d).
    if (pk.job?.kind === 'seals') {
      const seals: number[] = [];
      this.hallsWaking = k;
      for (const s of pk.job.seals) {
        const i = this.spawn('courtSeal', s.x, s.y);
        if (i < 0) continue;
        const e = this.enemies[i];
        e.maxHp = e.hp = e.maxHp * (this.dungeonId === 'kiln' ? SEAL_JOB.hp : SEAL_JOB.hpAway) * (pk.trash ? KILNTRASH.hp : 1);
        this.startCast(i, 'courtWard', 'Court Ward', SEAL_JOB.cast, false);
        seals.push(i);
      }
      this.hallsWaking = -1;
      this.sealJob = { pack: k, seals, left: seals.length, wards: 0 };
      this.events.push({ type: 'sealJob', stage: 'start', x: pk.x, y: pk.y, left: seals.length });
    }
    // H3d: a raft that would start on one of the pack's rifts slides along its circle until it's clear.
    if (this.dungeonId === 'wrackline' && first) {
      for (const r of this.rafts) {
        for (let k = 1; k <= 60 && this.raftOnRift(r.x, r.y); k++) {
          const a = r.a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.05;
          const x = this.wrackX + dcos(a) * r.ring, y = this.wrackY + dsin(a) * r.ring;
          if (!this.raftOnRift(x, y)) { r.a = a; r.x = x; r.y = y; }
        }
      }
    }
    // C2: the delve's named elite still hides in one of the main-path fights (namedAt is a route slot).
    if (pk.main) this.rollNamed(firstElite);
    // Vents are noted when they flare (layoutClock).
    for (const l of this.roomFloors(pk.room)) if (l !== 'vents') this.noteFloor(pk.room, l);
    const vents = m.vents.filter((v) => v.room === pk.room);
    if (vents.length && !this.flareVents.length) { this.flareT = LAYOUT.ventFirst; this.flareK = 0; }
    for (const v of vents) if (!this.flareVents.some((f) => f.x === v.x && f.y === v.y)) this.flareVents.push({ x: v.x, y: v.y });
    this.events.push({ type: 'encounterStart', index: pk.slot, id: def.id, ...(pk.visit ? { visit: pk.visit } : {}) });
    if (pk.job?.kind === 'ember') {
      this.emberJob = { pack: k, bx: pk.job.brazier.x, by: pk.job.brazier.y, embers: pk.job.embers.map((e) => ({ x: e.x, y: e.y, carrier: -1, set: false })), huntT: EMBER_JOB.huntFirst };
      this.events.push({ type: 'emberJob', stage: 'start', x: pk.job.brazier.x, y: pk.job.brazier.y, left: pk.job.embers.length });
    }
    if (pk.job?.kind === 'hearth') {
      this.hearthJob = { pack: k, bx: pk.job.brazier.x, by: pk.job.brazier.y, heat: 1, held: 0, spawnT: HEARTH_JOB.first, dousers: [], atBowl: 0 };
      this.events.push({ type: 'hearthJob', stage: 'start', x: pk.job.brazier.x, y: pk.job.brazier.y, left: HEARTH_JOB.hold });
    }
  }

  /** Break the seals (SEAL_JOB): counts the seals still standing; the last one down strips every ward in its room. */
  private sealTick(): void {
    const job = this.sealJob!;
    const up = job.seals.filter((i) => this.enemies[i].alive && this.enemies[i].kind === 'courtSeal' && this.enemies[i].pack === job.pack);
    if (up.length === job.left) return;
    job.seals = up;
    job.left = up.length;
    const pk = this.halls!.packs[job.pack];
    if (job.left > 0) { this.events.push({ type: 'sealJob', stage: 'broken', x: pk.x, y: pk.y, left: job.left }); return; }
    for (const e of this.enemies) if (e.alive && e.pack === job.pack) e.ward = 0;
    this.events.push({ type: 'sealJob', stage: 'free', x: pk.x, y: pk.y, left: 0 });
  }

  /**
   * Break the seals: a Court Seal's Ward, every step. It can't be stopped (a stun doesn't hold it); when it lands every
   * foe in its room is warded for SEAL_JOB.share of its health, and the seal starts the next one.
   */
  private sealCast(i: number, dt: number): void {
    const e = this.enemies[i];
    if (!e.castId) { this.startCast(i, 'courtWard', 'Court Ward', SEAL_JOB.cast, false); return; }
    e.castT += dt;
    if (e.castT < e.castDur) return;
    e.castId = '';
    e.castName = '';
    e.castT = 0;
    for (let k = 0; k < this.enemies.length; k++) {
      const o = this.enemies[k];
      if (!o.alive || o.pack !== e.pack) continue;
      o.ward = Math.max(o.ward, o.maxHp * SEAL_JOB.share);
      this.events.push({ type: 'ward', index: k, amount: o.ward });
    }
    if (this.sealJob) this.sealJob.wards++;
    this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'courtWard', name: 'Court Ward' });
    this.events.push({ type: 'sealJob', stage: 'ward', x: e.x, y: e.y, left: this.sealJob?.left ?? 0 });
    this.startCast(i, 'courtWard', 'Court Ward', SEAL_JOB.cast, false);
  }

  /**
   * Hold the hearth (HEARTH_JOB), every step of its fight: the fire drops for each Douser at the bowl and comes back with a
   * hero by it, the clock runs while it burns, a Douser comes in from the rim every few seconds, and a full clock burns
   * every foe left in the room away. The Dousers' walk is in updateEnemies (hearthWalk).
   */
  private hearthTick(dt: number): void {
    const job = this.hearthJob!, J = HEARTH_JOB, m = this.halls!;
    job.dousers = job.dousers.filter((i) => this.enemies[i]?.alive && this.enemies[i].pack === job.pack);
    let at = 0;
    for (const i of job.dousers) { const e = this.enemies[i]; if (sq(e.x - job.bx) + sq(e.y - job.by) <= sq(J.reach + e.def.radius)) at++; }
    let near = false;
    for (let h = 0; h < this.heroes.length; h++) { const q = this.heroPlayer(h); if (q.hp > 0 && sq(q.x - job.bx) + sq(q.y - job.by) <= sq(J.relightR)) near = true; }
    const was = job.heat;
    job.heat = Math.max(0, Math.min(1, job.heat - at * J.douse * dt + (near && !at ? J.relight * dt : 0)));
    if (was > 0 && job.heat <= 0) this.events.push({ type: 'hearthJob', stage: 'out', x: job.bx, y: job.by, left: Math.ceil(J.hold - job.held) });
    else if (was <= 0 && job.heat > 0) this.events.push({ type: 'hearthJob', stage: 'relit', x: job.bx, y: job.by, left: Math.ceil(J.hold - job.held) });
    if (at && !job.atBowl) this.events.push({ type: 'hearthJob', stage: 'douse', x: job.bx, y: job.by, left: Math.ceil(J.hold - job.held) });
    job.atBowl = at;
    if (job.heat > 0) job.held += dt;
    if (job.held >= J.hold) {
      this.events.push({ type: 'hearthJob', stage: 'held', x: job.bx, y: job.by, left: 0 });
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        // Straight to killEnemy, not through damageEnemy: a ten-health burn there came back off a Glass Warden's Mirror
        // Ward as 546 damage at the hero (Foundry t4, part 3).
        if (e.alive && e.pack === job.pack) { e.hp = 0; this.killEnemy(i); }
      }
      const k = job.pack;
      this.hearthJob = null;
      if (m.packs[k].state === 'awake') this.hallsClear(k);
      return;
    }
    job.spawnT -= dt;
    if (job.spawnT > 0) return;
    job.spawnT += J.every;
    if (this.enemies.filter((e) => e.alive && e.pack === job.pack).length >= (this.dungeonId === 'kiln' ? J.cap : J.capAway)) return;
    const pk = m.packs[job.pack], rm = m.rooms[pk.room];
    const wake = this.hallsWaking;
    this.hallsWaking = job.pack;
    for (let tries = 0; tries < 16; tries++) {
      // From a point on the room's rim, well away from every hero.
      const a = this.rng.next() * Math.PI * 2;
      const p = roomClamp(rm, rm.x + dcos(a) * rm.r, rm.y + dsin(a) * rm.r, 50);
      let close = false;
      for (let h = 0; h < this.heroes.length; h++) { const q = this.heroPlayer(h); if (q.hp > 0 && sq(q.x - p.x) + sq(q.y - p.y) < sq(J.gap)) close = true; }
      if (close && tries < 12) continue;
      const i = this.spawn(jobRunner(this.dungeonId), p.x, p.y);
      if (i >= 0) { const e = this.enemies[i]; e.maxHp = e.hp = e.maxHp * KILNTRASH.hp; job.dousers.push(i); }
      break;
    }
    this.hallsWaking = wake;
  }

  /**
   * Hold the hearth: where Douser `i` walks this step (speed `speed`), or null to chase its hero as usual (a hero within
   * HEARTH_JOB.aggro, or not a Douser). At the bowl it stands still.
   */
  private hearthWalk(i: number, speed: number): { x: number; y: number } | null {
    const job = this.hearthJob;
    if (!job || !job.dousers.includes(i)) return null;
    const e = this.enemies[i], J = HEARTH_JOB;
    for (let h = 0; h < this.heroes.length; h++) { const q = this.heroPlayer(h); if (q.hp > 0 && sq(q.x - e.x) + sq(q.y - e.y) <= sq(J.aggro)) return null; }
    const dx = job.bx - e.x, dy = job.by - e.y, d = dhypot(dx, dy) || 1;
    if (d <= J.reach + e.def.radius - 6) return { x: 0, y: 0 };
    return { x: (dx / d) * speed, y: (dy / d) * speed };
  }

  /** Carry the ember (EMBER_JOB): whether hero `h` holds an ember. */
  carrying(h: number): boolean {
    return !!this.emberJob && this.emberJob.embers.some((m) => m.carrier === h);
  }

  /** Carry the ember: whether hero `h` has a fight on, more than `busyN` of the room's foes within `busyR`. */
  emberBusy(h: number): boolean {
    const job = this.emberJob, J = EMBER_JOB, q = this.heroPlayer(h);
    if (!job) return false;
    let n = 0;
    for (const e of this.enemies) if (e.alive && e.pack === job.pack && sq(e.x - q.x) + sq(e.y - q.y) < sq(J.busyR)) n++;
    return n > J.busyN;
  }

  /**
   * Carry the ember, every step of its fight: carried embers move with their carriers (and drop where one falls), a hero
   * who walks over a loose ember picks it up (in a fight: who stays on it), one brought within reach of the brazier is set, the Hounds come in while
   * any ember is out, and the last one set flares the brazier, burning every foe left in the room away.
   */
  private emberTick(dt: number): void {
    const job = this.emberJob!, J = EMBER_JOB, m = this.halls!;
    const left = () => job.embers.filter((e) => !e.set).length;
    for (const e of job.embers) {
      if (e.set) continue;
      if (e.carrier >= 0) {
        const q = this.heroPlayer(e.carrier);
        e.x = q.x; e.y = q.y;
        if (q.hp <= 0) {
          e.carrier = -1;
          this.events.push({ type: 'emberJob', stage: 'drop', x: e.x, y: e.y, left: left() });
        } else if (sq(e.x - job.bx) + sq(e.y - job.by) <= sq(J.setR)) {
          e.carrier = -1; e.set = true; e.x = job.bx; e.y = job.by;
          this.events.push({ type: 'emberJob', stage: left() ? 'set' : 'lit', x: job.bx, y: job.by, left: left() });
        }
        continue;
      }
      let best = -1, bd = sq(J.pickR);
      for (let h = 0; h < this.heroes.length; h++) {
        const q = this.heroPlayer(h);
        if (q.hp <= 0 || this.carrying(h)) continue;
        const d = sq(q.x - e.x) + sq(q.y - e.y);
        if (d <= bd) { bd = d; best = h; }
      }
      if (best >= 0 && this.emberBusy(best)) {
        // A fight on: only a hero who stays on it takes it (EMBER_JOB.hold).
        e.t = bd <= sq(J.holdR) ? (e.t ?? 0) + dt : 0;
        if (e.t < J.hold) continue;
      }
      e.t = 0;
      if (best >= 0) {
        e.carrier = best;
        this.events.push({ type: 'emberJob', stage: 'take', x: e.x, y: e.y, left: left() });
      }
    }
    if (!left()) {
      // The brazier flares: the room's foes burn away, and the room clears on this step's check.
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        // Straight to killEnemy, not through damageEnemy: a ten-health burn there came back off a Glass Warden's Mirror
        // Ward as 546 damage at the hero (Foundry t4, part 3).
        if (e.alive && e.pack === job.pack) { e.hp = 0; this.killEnemy(i); }
      }
      const k = job.pack;
      this.emberJob = null;
      if (m.packs[k].state === 'awake') this.hallsClear(k);
      return;
    }
    job.huntT -= dt;
    if (job.huntT > 0) return;
    job.huntT += J.huntEvery;
    const standing = this.enemies.filter((e) => e.alive && e.pack === job.pack).length;
    const n = Math.min(J.huntN, J.huntCap - standing);
    if (n <= 0) return;
    const pk = m.packs[job.pack], rm = m.rooms[pk.room];
    const was = this.hallsWaking;
    this.hallsWaking = job.pack;
    for (let s = 0, tries = 0; s < n && tries < 16; tries++) {
      // From a point on the room's rim, well away from every hero.
      const a = this.rng.next() * Math.PI * 2;
      const p = roomClamp(rm, rm.x + dcos(a) * rm.r, rm.y + dsin(a) * rm.r, 50);
      let near = false;
      for (let h = 0; h < this.heroes.length; h++) { const q = this.heroPlayer(h); if (q.hp > 0 && sq(q.x - p.x) + sq(q.y - p.y) < sq(J.huntGap)) near = true; }
      if (near && tries < 12) continue;
      const i = this.spawn(jobRunner(this.dungeonId), p.x, p.y);
      if (i >= 0) { const e = this.enemies[i]; e.maxHp = e.hp = e.maxHp * KILNTRASH.hp; }
      s++;
    }
    this.hallsWaking = was;
  }

  /**
   * Halls: pack `k` is cleared. Every hero gets today's clear (a level, a talent draft once the fight is over, 30% heal
   * and a bag by the pack's slot); D pays a second bag. Heroes who went down get back up, as between arena fights.
   */
  private hallsClear(k: number): void {
    const m = this.halls!;
    const pk = m.packs[k];
    const def = ENCOUNTERS[pk.enc];
    pk.state = 'cleared';
    if (this.emberJob?.pack === k) this.emberJob = null;
    if (this.hearthJob?.pack === k) this.hearthJob = null;
    if (this.sealJob?.pack === k) this.sealJob = null;
    const at = this.encounter;
    const hpWas = this.heroes.map((_, i) => this.heroPlayer(i).hp);
    this.encounter = pk.slot;
    this.namedFight = pk.gate === 'named';
    const cleared: Extract<SimEvent, { type: 'encounterClear' }> = { type: 'encounterClear', index: pk.slot, id: def.id };
    this.events.push(cleared);
    // Batch 16 step 5zzzr: the door guard's level comes with the first main room's, if the entrance didn't pay it (guardAhead).
    const ahead = !this.guardAhead && !!pk.main && !pk.guard && this.relicsOn && twoFightMap(m) && m.packs.some((q) => q.guard);
    const levels = ahead ? 2 : pk.guard && this.guardAhead ? 0 : 1;
    if (ahead) this.guardAhead = true;
    const clear = () => {
      this.clearEncounterFor(def, levels);
      if (def.id === 'shrine') return;
      const src: LootSource = this.namedFight ? 'elite' : 'trash';
      for (let b = 1; b < pk.bags; b++) this.dropLoot(this.player.x, this.player.y + 40 * b, src);
    };
    this.trashClear = !!pk.trash;
    const forkPay = () => {
      // 1.0 CP2 (checkpoint-2-grey-box.md): the hard door pays an extra roll on the rare loot table, the easy door an extra Spark.
      if (pk.fork === 'hard') this.dropLoot(this.player.x, this.player.y - 40, 'rare');
      // Batch F (TWO_FIGHT_TUNE guardRare): a TWO_FIGHTS map has no named fight on its path, so the door guard pays that roll.
      if (pk.guard && !pk.fork && TWO_FIGHT_TUNE[this.dungeonId]?.guardRare && twoFightMap(m)) this.dropLoot(this.player.x, this.player.y - 40, 'rare');
      if (pk.fork === 'easy') this.player.pendingLevels++;
    };
    // 1.0 CP2: the door guard falls, and each hero picks 1 of 2 Relics (this clear's Spark was paid ahead: guardAhead).
    const relic = () => { if (pk.guard && this.relicsOn) this.player.relicPick = true; };
    if (this.heroes.length === 1) { clear(); forkPay(); relic(); }
    else { this.eachHero(clear, true); this.eachHero(forkPay, true); this.eachHero(relic, true); }
    this.chestPaid = false;
    this.trashClear = false;
    if (this.heroes.length > 1) for (let i = 0; i < this.heroes.length; i++) { const hp = this.heroPlayer(i); if (hp.hp <= 0) hp.hp = hp.maxHp * 0.3; }
    cleared.healed = hpWas.map((was, i) => Math.max(0, Math.round(this.heroPlayer(i).hp - was)));
    this.namedFight = false;
    if (pk.gate) this.paths.push(pk.gate);
    if (pk.main) this.hallsMain++;
    // Its room's vents go quiet unless another pack there is still awake.
    if (!m.packs.some((q) => q.state === 'awake' && q.room === pk.room)) {
      const mine = m.vents.filter((v) => v.room === pk.room);
      this.flareVents = this.flareVents.filter((f) => !mine.some((v) => v.x === f.x && v.y === f.y));
    }
    this.encounter = m.packs.some((q) => q.state === 'awake') ? at : this.hallsMain;
  }

  /**
   * Boss Rush (content/bossrush.ts): a leg starts at the boss door. The rooms count as cleared; the Sparks the last legs
   * took come back at their ranks (applyTalent, so their health and charges apply), then the heal (RUSH_RUN.heal of max
   * health on what was left), then this door's picks (doorLevels on the first boss, legLevels after).
   */
  private rushStart(): void {
    const m = this.halls!;
    const r = this.rush!;
    this.rushIn = true;
    for (const pk of m.packs) pk.state = 'cleared';
    const p = this.player;
    const c = r.carry;
    if (c) {
      for (const [id, n] of Object.entries(c.talents) as [TalentId, number][]) for (let k = 0; k < n; k++) this.applyTalent(id);
      p.level = Math.max(1, c.level);
      p.hp = Math.max(1, Math.min(p.maxHp, p.maxHp * (Math.max(0, Math.min(1, c.hp)) + RUSH_RUN.heal)));
    } else p.hp = p.maxHp;
    const picks = c ? RUSH_RUN.legLevels : RUSH_RUN.doorLevels;
    for (let k = 0; k < picks; k++) {
      p.level++;
      p.pendingLevels++;
    }
    // The door's picks open the draft with no levelUp event: this one says a boss of the Rush is next (client/audio cues).
    this.events.push({ type: 'rushLeg', leg: r.leg, of: r.of, picks });
    p.xp = 0;
    p.xpToNext = xpFor(p.level);
    // A group leg's bots (bossrush.ts rushParty) come in at the hero's level, full health, and draft a Spark per level.
    for (let k = 0; k < this.heroes.length; k++) {
      if (k === this.acting) continue;
      const q = this.heroPlayer(k);
      const n = Math.max(0, p.level - q.level);
      q.level += n;
      q.pendingLevels += n;
      q.xp = 0;
      q.xpToNext = xpFor(q.level);
      q.hp = q.maxHp;
    }
    this.hallsEnterBoss();
  }

  /**
   * Halls: the party walks through the boss door into today's Kiln arena, as if the boss fight of an arena run were
   * starting: levels, talents, hp and gear carry over, and the boss code runs unchanged. Loot and xp still lying on the
   * map come along (the arena sits where the map's first rooms are).
   */
  private hallsEnterBoss(): void {
    const m = this.halls!;
    const at = this.acting;
    for (const d of this.drops) {
      if (!d.alive || !d.item) continue;
      // The nearest living hero takes it, as walking over it would.
      let best = 0, bd = Infinity;
      for (let h = 0; h < this.heroes.length; h++) { const q = this.heroPlayer(h); const dd = sq(q.x - d.x) + sq(q.y - d.y); if (q.hp > 0 && dd < bd) { bd = dd; best = h; } }
      this.use(best);
      d.alive = false;
      this.takeBag(d.item);
      d.item = null;
    }
    this.use(at);
    for (const g of this.gems) if (g.alive) { g.alive = false; this.gainXp(g.value); }
    for (const e of this.enemies) if (e.alive) { e.alive = false; this.aliveEnemies--; }
    for (const pool of [this.telegraphs, this.zones, this.strikes, this.orbs, this.lances] as { alive: boolean }[][]) for (const o of pool) o.alive = false;
    m.done = true;
    m.vents = [];
    this.stones = [];
    this.lava = [];
    this.flareVents = [];
    this.layout = 'open';
    // The party comes in at the south of the arena; the boss enters from the far side (startEncounter).
    for (let h = 0; h < this.heroes.length; h++) {
      const q = this.heroPlayer(h);
      q.x = q.px = (h - (this.heroes.length - 1) / 2) * 50;
      q.y = q.py = ARENA * 0.45;
    }
    // Batch 15 step 13a1: the opening's rooms now hit for real, so the hero walks through her door at full health and
    // her fight is the same fight it was (FIRST_DELVE.room.doorHeal; the rematch already starts full).
    if (this.firstDelve && FIRST_DELVE.room.doorHeal) for (let h = 0; h < this.heroes.length; h++) { const q = this.heroPlayer(h); if (q.hp > 0) q.hp = q.maxHp; }
    this.encounter = this.route.length - 1;
    this.phase = 'intro';
    this.phaseT = HALLS.fade;
    this.events.push({ type: 'hallsDoor' });
  }

  /**
   * V2 (variety): each fight in a dungeon that has layouts rolls one, from a hash of the seed and
   * the fight's place in the route, so the run's own rng is untouched. Boss fights and the first
   * delve stay open.
   */
  /**
   * Phase 16 U1: from ECHO.minTier, a boss also echoes one of her other versions in her last phase. Hashed from the seed
   * (no run-rng draws), never the rolled version, and none on the first delve or in stress runs.
   */
  /** Phase 16 U1: Nhevra's echo, from her other versions; a Creeping Rime run only ever echoes the Emberdrift (NHEVRA_RIME_ECHOES). */
  private rollNhevraEcho(): NhevraVariant | '' {
    return this.rollEcho(this.bossVariant === 'rime' ? NHEVRA_RIME_ECHOES : NHEVRA_VARIANTS, this.bossVariant);
  }

  private rollEcho<V extends string>(all: readonly V[], rolled: string): V | '' {
    if (this.firstDelve || this.stress || this.tier < ECHO.minTier || ECHO.off) return '';
    const others = all.filter((v) => v !== rolled);
    if (!others.length) return '';
    if (ECHO.force && (others as string[]).includes(ECHO.force)) return ECHO.force as V;
    let h = Math.imul(this.seed ^ 0x6c8e9cf5, 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
    return others[(h >>> 4) % others.length];
  }

  /** V3: which signature the Kiln Mother uses from phase 2, hashed from the seed (no run-rng draws). The first delve keeps Molten Cataclysm. */
  private rollKilnVariant(): KilnVariant {
    if (this.firstDelve || this.stress) return 'cataclysm';
    let h = Math.imul(this.seed ^ 0x5bd1e995, 0x2c1b3c6d) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x297a2d39) >>> 0;
    return KILN_VARIANTS[(h >>> 4) % KILN_VARIANTS.length];
  }

  /** Phase 12 W3: Grandmother Slag's version this run, hashed from the seed (no run-rng draws). */
  private rollSlagVariant(): SlagVariant {
    if (this.stress) return 'pour';
    let h = Math.imul(this.seed ^ 0x6a09e667, 0x9e3779b1) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x27d4eb2f) >>> 0;
    return SLAG_VARIANTS[(h >>> 4) % SLAG_VARIANTS.length];
  }

  /** Phase 12 W3: the Furnace Regent's version this run, hashed from the seed (no run-rng draws). */
  private rollRegentVariant(): RegentVariant {
    if (this.stress) return 'ash';
    let h = Math.imul(this.seed ^ 0x5be0cd19, 0xcc9e2d51) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x27d4eb2f) >>> 0;
    return REGENT_VARIANTS[(h >>> 4) % REGENT_VARIANTS.length];
  }

  /** Phase 12 W3: the Cinder Colossus's version this run, hashed from the seed (no run-rng draws). */
  private rollColossusVariant(): ColossusVariant {
    if (this.stress) return 'wheel';
    let h = Math.imul(this.seed ^ 0x9b05688c ^ 0x1f83d9ab, 0xc2b2ae35) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x27d4eb2f) >>> 0;
    return COLOSSUS_VARIANTS[(h >>> 4) % COLOSSUS_VARIANTS.length];
  }

  /** Old Vorhulm eats an ember (or a Banked Coal) at (x, y): he heals and hits harder for the rest of the fight. */
  private feedVorhulm(x: number, y: number): void {
    const e = this.bossIndex >= 0 ? this.enemies[this.bossIndex] : null;
    if (!e || !e.alive || e.kind !== 'vorhulm') return;
    this.coalFed++;
    const amount = e.maxHp * COAL.emberHeal * this.healTakenMult(e);
    e.hp = Math.min(e.maxHp, e.hp + amount);
    this.events.push({ type: 'heal', x: e.x, y: e.y, amount });
    this.events.push({ type: 'emberEaten', x, y, fed: this.coalFed });
  }

  /** Phase 12 W3: Old Vorhulm's version this run, hashed from the seed (no run-rng draws). */
  private rollVorhulmVariant(): VorhulmVariant {
    if (this.stress) return 'spill';
    let h = Math.imul(this.seed ^ 0x510e527f, 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x27d4eb2f) >>> 0;
    return VORHULM_VARIANTS[(h >>> 4) % VORHULM_VARIANTS.length];
  }

  /** Is (x, y) on a cooling island that hasn't sunk? */
  onIsland(x: number, y: number): boolean {
    return this.islands.some((s) => s.t > 0 && dist2(x, y, s.x, s.y) <= sq(BRIM.radius + PLAYER_RADIUS * 0.5));
  }

  /** The Brimming: place island `n` round Slag, turning by the golden angle, near and far in turn. */
  private placeIsland(e: { x: number; y: number }, n: number, life: number): { x: number; y: number; t: number } {
    const a = n * 2.39996 + (this.seed & 7) * 0.785;
    const r = n % 2 === 0 ? BRIM.near : BRIM.far;
    const c = { x: e.x + dcos(a) * r, y: e.y + dsin(a) * r };
    this.clampArena(c, BRIM.radius + 10);
    return { x: c.x, y: c.y, t: life };
  }

  /** Phase 12 W2: Oskel's version this run, hashed from the seed (no run-rng draws). */
  private rollOskelVariant(): OskelVariant {
    if (this.stress) return 'rivets';
    let h = Math.imul(this.seed ^ 0x3c6ef372, 0x1f83d9ab) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x27d4eb2f) >>> 0;
    return OSKEL_VARIANTS[(h >>> 4) % OSKEL_VARIANTS.length];
  }

  /** Phase 12 W2: Ysmeret's version this run, hashed from the seed (no run-rng draws). */
  private rollYsmeretVariant(): YsmeretVariant {
    if (this.stress) return 'still';
    let h = Math.imul(this.seed ^ 0x9b05688c, 0x5be0cd19) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x27d4eb2f) >>> 0;
    return YSMERET_VARIANTS[(h >>> 4) % YSMERET_VARIANTS.length];
  }

  /** Phase 12 W2: Ondrel's version this run, hashed from the seed (no run-rng draws). */
  private rollOndrelVariant(): OndrelVariant {
    if (this.stress) return 'choir';
    let h = Math.imul(this.seed ^ 0x510e527f, 0x9b05688c) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x1f83d9ab) >>> 0;
    return ONDREL_VARIANTS[(h >>> 4) % ONDREL_VARIANTS.length];
  }

  /** Phase 12 W1: Hessa's phase-2 signature this run, hashed from the seed (no run-rng draws). */
  private rollHessaVariant(): HessaVariant {
    if (this.stress) return 'riptide';
    let h = Math.imul(this.seed ^ 0x3c6ef372, 0x1b56c4e9) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x2545f491) >>> 0;
    return HESSA_VARIANTS[(h >>> 4) % HESSA_VARIANTS.length];
  }

  /** Phase 16 U1: the version this Ebb runs: her echo's on an echoed Ebb, else her own. */
  private hessaEbb(): string {
    return this.ebbEcho && this.bossEcho ? this.bossEcho : this.bossVariant;
  }

  /** Phase 12 W1: is the Ebb running backwards right now (Hessa's Outsurge, from phase 2; batch 4 step 3, from the start)? */
  /** Phase 15 Y3: Hessa's Whirl version, in phase 2 while she lives. */
  get whirl(): boolean {
    return this.hessaEbb() === 'whirl' && (this.wrackPhase >= 2 || this.stage1On()) && this.bossIndex >= 0 && !!this.enemies[this.bossIndex]?.alive && this.enemies[this.bossIndex].kind === 'hessa';
  }

  get outsurge(): boolean {
    return this.hessaEbb() === 'outsurge' && (this.wrackPhase >= 2 || this.stage1On()) && this.bossIndex >= 0 && !!this.enemies[this.bossIndex]?.alive && this.enemies[this.bossIndex].kind === 'hessa';
  }

  /** V8: Nhevra's phase-2 signature this run, hashed from the seed (no run-rng draws). */
  private rollNhevraVariant(): NhevraVariant {
    if (this.stress) return 'ice';
    let h = Math.imul(this.seed ^ 0x7a3d1f29, 0x5f356495) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x1b873593) >>> 0;
    return NHEVRA_VARIANTS[(h >>> 4) % NHEVRA_VARIANTS.length];
  }

  /** V8: the Lensmother's phase-2 signature this run, hashed from the seed (no run-rng draws). */
  private rollLensVariant(): LensVariant {
    if (this.stress) return 'brand';
    let h = Math.imul(this.seed ^ 0x2545f491, 0x4cf5ad43) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
    return LENS_VARIANTS[(h >>> 4) % LENS_VARIANTS.length];
  }

  /** V8: Maelra's phase-2 signature this run, hashed from the seed (no run-rng draws). */
  /** Y3 Sealed Vents: the next open vent, never `not`, from the seed; the one under Maelra is skipped when another is free. */
  private pickVent(not: number, e: Enemy): number {
    const n = this.vents.length;
    let h = Math.imul(this.seed ^ 0x2c1b3c6d, 0x9e3779b1) + Math.imul(++this.sealMoves, 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35) >>> 0;
    const free: number[] = [];
    for (let k = 0; k < n; k++) {
      const v = this.vents[k];
      if (k !== not && dist2(e.x, e.y, v.x, v.y) > sq(v.r + e.def.radius)) free.push(k);
    }
    if (!free.length) for (let k = 0; k < n; k++) if (k !== not) free.push(k);
    if (MAELRA_SEAL.near) {
      // The free vent nearest her, so a slow melee lead can reach it.
      let best = free[0], bd = Infinity;
      for (const k of free) { const d = dist2(e.x, e.y, this.vents[k].x, this.vents[k].y); if (d < bd) { bd = d; best = k; } }
      return best;
    }
    return free[h % free.length];
  }

  /** Batch 3 step 4: the Dowager Bellows and the Glass Heir use their version from phase 1 (not in stress runs). Batch 4 step 3: the Banked Queen and Aunt Ebb too. */
  private stage1On(): boolean {
    return !this.stress && !STAGE1_VERSIONS.off;
  }

  /**
   * The Banked Queen's version `v` is in effect now: in phase 2 as before (rolled, or a live echo), and batch 4 step 3,
   * in phase 1 too while she lives (her own version only; echoes stay a phase-2 thing).
   */
  private nhevraLive(v: NhevraVariant): boolean {
    if (this.coldPhase >= 2) return versionLive(this, v);
    if (!this.stage1On() || this.bossVariant !== v || this.bossIndex < 0) return false;
    const e = this.enemies[this.bossIndex];
    return !!e && e.alive && e.kind === 'nhevra';
  }

  private rollMaelraVariant(): MaelraVariant {
    if (this.stress) return 'water';
    let h = Math.imul(this.seed ^ 0x1b873593, 0x7feb352d) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
    return MAELRA_VARIANTS[(h >>> 4) % MAELRA_VARIANTS.length];
  }

  /** The layout hash for the fight at route position `k` (no run-rng draws). */
  private layoutHash(k: number): number | undefined {
    if (!LAYOUTS[this.dungeonId] || this.firstDelve || this.stress) return undefined;
    const h = (Math.imul(this.seed ^ 0x9e3779b9, 0x85ebca6b) + Math.imul(k + 1, 0xc2b2ae35)) >>> 0;
    return Math.imul(h ^ (h >>> 13), 0x27d4eb2f) >>> 0;
  }

  private layoutRolls(id: EncounterId): boolean {
    return id !== this.dungeonDef.boss && id !== 'shrine' && id !== 'worldShadow';
  }

  /** The layout the fight `id` at route position `k` gets (rollLayout uses this too). */
  layoutAt(k: number, id: EncounterId): LayoutId {
    const h = this.layoutHash(k);
    if (h === undefined || !this.layoutRolls(id)) return 'open';
    const pool = LAYOUTS[this.dungeonId]!;
    const forced = this.heat === 'stoneFloor' ? 'pillars' : this.heat === 'ventFloor' ? 'vents' : undefined;
    return forced ?? pool[h % pool.length];
  }

  /**
   * Site cards: whether `s` is still ahead in this run. On a map (batch 17 step 11h) only a fight the hero is sure to
   * reach counts: a main-path pack still asleep, in a room that has the floor or with the foe in it. Of the Kiln fork's two
   * doors only one is fought, so both must have it. The boss counts by her foes; her arena is always open. The old arena
   * route reads its own rolls (a fork can still swap a fight), and the fight under way counts only before it starts.
   */
  situationAhead(s: Situation): boolean {
    // Solo dungeons only for now: group tables (the Hammerdeep's stones and vents since W2) are measured without them.
    if (SITE_CARDS.off || this.dungeonDef.style !== 'solo') return false;
    const brings = (kinds: EnemyKind[]) => (s === 'spitter' || s === 'lane') && kinds.some((k) => SPITTERS.has(k) || (s === 'lane' && like(k) === 'ashbuck'));
    const m = this.halls;
    if (m && !m.done) {
      // The Glarewell's pillars stand in every fight, the boss's too.
      if (s === 'pillars' && this.dungeonId === 'glarewell') return true;
      const has = (pk: HallsPack) => (s === 'vents' || s === 'lava' || s === 'pillars'
        ? this.roomFloors(pk.room).includes(s === 'lava' ? 'channel' : s) : brings(pk.foes.map((f) => f.kind)));
      const ahead = m.packs.filter((pk) => pk.main && pk.state === 'asleep' && !pk.skipped);
      const doors = ahead.filter((pk) => pk.fork);
      return ahead.some((pk) => !pk.fork && has(pk)) || (doors.length > 0 && doors.every(has))
        || brings(ENCOUNTERS[this.dungeonDef.boss].spawns.map((x) => x.kind));
    }
    const from = this.phase === 'fight' ? this.encounter + 1 : this.encounter;
    for (let k = from; k < this.route.length; k++) {
      const id = this.route[k];
      const def = ENCOUNTERS[id];
      if (!def) continue;
      if (s === 'vents' && this.layoutAt(k, id) === 'vents') return true;
      if (s === 'lava' && this.layoutAt(k, id) === 'channel') return true;
      if (s === 'pillars' && (this.layoutAt(k, id) === 'pillars' || this.dungeonId === 'glarewell')) return true;
      if (brings(def.spawns.map((x) => x.kind))) return true;
    }
    return false;
  }

  /** The floors a map room really has (a piece that would stand off its floor was left out, hallsLayouts). */
  private roomFloors(room: number): Exclude<LayoutId, 'open'>[] {
    const m = this.halls!, out: Exclude<LayoutId, 'open'>[] = [];
    if (this.stones.some((c) => roomGap(m.rooms[room], c.x, c.y) > 0)) out.push('pillars');
    if (this.lava.some((c) => c.room === room)) out.push('channel');
    if (m.vents.some((v) => v.room === room)) out.push('vents');
    return out;
  }

  /** Read the Lane: the hero stands in an Ember Lob circle or an Ashbuck charge lane that hasn't landed. */
  inLaneTelegraph(): boolean {
    for (const t of this.telegraphs) {
      if (!t.alive || t.kind !== 'hit' || t.owner < 0) continue;
      const k = this.enemies[t.owner]?.kind;
      if (k && (SPITTERS.has(k) || like(k) === 'ashbuck') && this.insideFor(t, this.player)) return true;
    }
    return false;
  }

  /**
   * Bots' "roll on red" (1.0 CP2): the red mark (a hit or bloom telegraph) the acting hero stands in that lands within
   * `within` s, or null. A gold soak is never one: rolling out of it would miss the soak.
   */
  redLanding(within: number): Telegraph | null {
    const p = this.player;
    for (const t of this.telegraphs) {
      if (!t.alive || t.kind === 'soak' || t.dur - t.t > within) continue;
      // A Bulwark takes a bloom on its shield (Smother) instead.
      if (t.kind === 'bloom' && this.cls === 'bulwark') continue;
      if (!this.insideFor(t, p)) continue;
      // Only when walking out can't make it in time: a roll is a last resort, so a tank doesn't tumble off its spot.
      const d = Math.sqrt(dist2(p.x, p.y, t.x, t.y));
      let exit = t.r + PLAYER_RADIUS * 0.5 - d;
      if (t.shape === 'cone') {
        const off = Math.abs(angleDiff(datan2(p.y - t.y, p.x - t.x), t.angle));
        exit = Math.min(t.r - d, d * dsin(Math.max(0, t.arc / 2 - off)));
      }
      if (exit > this.moveSpeed * Math.max(0, t.dur - t.t)) return t;
    }
    return null;
  }

  /** Bots' parry (PARRY): a hit or bloom mark the acting hero stands in that lands within `within` s. */
  tellLanding(within: number): boolean {
    const p = this.player;
    for (const t of this.telegraphs) if (t.alive && t.kind !== 'soak' && t.dur - t.t <= within && this.insideFor(t, p)) return true;
    return false;
  }

  /** Bots: whether point (x, y) lies inside any live hit or bloom mark. */
  markedAt(x: number, y: number): boolean {
    const q = { x, y } as Player;
    for (const t of this.telegraphs) if (t.alive && t.kind !== 'soak' && this.insideFor(t, q)) return true;
    return false;
  }

  /** A red mark that lands within `within` s covers this spot (its real shape, so a cone pointing away doesn't count). */
  landingAt(x: number, y: number, within: number): boolean {
    const q = { x, y } as Player;
    for (const t of this.telegraphs) if (t.alive && t.kind !== 'soak' && t.dur - t.t < within && this.insideFor(t, q)) return true;
    return false;
  }

  /** Back to Stone: the hero is within reach of a layout stone or a standing Glarewell pillar. */
  nearStone(p: Player = this.player): boolean {
    const r = SITE_CARDS.stoneRange + PLAYER_RADIUS;
    for (const c of this.stones) if (dhypot(p.x - c.x, p.y - c.y) - c.r <= r) return true;
    for (const c of this.pillars) if (!c.cracked && dhypot(p.x - c.x, p.y - c.y) - c.r <= r) return true;
    return false;
  }

  /** Slag Wade: the hero stands in a lava channel. */
  inLava(p: Player = this.player): boolean {
    for (const c of this.lava) if ((c.heat ?? 1) >= 1 && segDist2(p.x, p.y, c.x1, c.y1, c.x2, c.y2) <= sq(c.w / 2)) return true;
    return false;
  }

  /** Phase 12 W1: the Wrackline's currents for this fight, hashed from the seed and the fight's place (no run-rng draws). Hessa's fight keeps the first pattern. */
  private rollCurrents(id: EncounterId): { pattern: number; turn: number } {
    if (this.dungeonId !== 'wrackline' || this.stress || id === this.dungeonDef.boss) return { pattern: 0, turn: 0 };
    let h = (Math.imul(this.seed ^ 0x6a09e667, 0x9e3779b1) + Math.imul(this.encounter + 1, 0x85ebca77)) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae3d) >>> 0;
    return { pattern: h % CURRENTS.length, turn: ((h >>> 8) % 360) * (Math.PI / 180) };
  }

  private rollLayout(id: EncounterId): void {
    this.stones = [];
    this.lava = [];
    this.flareVents = [];
    this.layout = 'open';
    const h = this.layoutHash(this.encounter);
    // V3 (12 Dec): the remade Kiln Mother's room follows her version (KM_ARENA), so the floor differs from the first second.
    if (id === 'kilnMother' && this.bossV2 && !this.stress && !this.deeper) {
      this.layout = KM_ARENA[this.rollKilnVariant()];
      if (this.layout === 'open') return;
      this.layBoss(this.layout, ((this.seed * 2654435761) >>> 8) % 360 * (Math.PI / 180));
      this.events.push({ type: 'layout', id: this.layout });
      return;
    }
    // The Deeper Door's fight is in the boss's open room (no floor blocks, events or stirs).
    if (h === undefined || !this.layoutRolls(id) || this.deeper) return;
    this.layout = this.layoutAt(this.encounter, id);
    const turn = ((h >>> 8) % 360) * (Math.PI / 180);
    this.layBoss(this.layout, turn);
    if (this.layout === 'pillars' || this.layout === 'channel') this.noteFloor(this.encounter, this.layout);
    this.events.push({ type: 'layout', id: this.layout });
  }

  /** Puts down a layout's stones, lava or vents, turned by `turn`. */
  private layBoss(layout: LayoutId, turn: number): void {
    if (layout === 'pillars') {
      for (let k = 0; k < LAYOUT.stoneCount; k++) {
        const a = turn + (k * 2 * Math.PI) / LAYOUT.stoneCount;
        this.stones.push({ x: dcos(a) * LAYOUT.stoneRing, y: dsin(a) * LAYOUT.stoneRing, r: LAYOUT.stoneRadius });
      }
    } else if (layout === 'channel') {
      const L = ARENA - 40;
      this.lava.push({ x1: dcos(turn) * L, y1: dsin(turn) * L, x2: -dcos(turn) * L, y2: -dsin(turn) * L, w: LAYOUT.lavaWidth });
    } else if (layout === 'vents') {
      for (let k = 0; k < LAYOUT.ventCount; k++) {
        const a = turn + (k * 2 * Math.PI) / LAYOUT.ventCount;
        this.flareVents.push({ x: dcos(a) * LAYOUT.ventRing, y: dsin(a) * LAYOUT.ventRing });
      }
      this.flareT = LAYOUT.ventFirst;
      this.flareK = 0;
    }
  }

  /** Phase 15 Y3: which way this Turning Fire turns (1 anticlockwise, -1 clockwise). */
  turnDir = 1;

  /** Phase 15 Y10: whether this run can stir at all. */
  get stirOn(): boolean {
    return !STIR.off && !this.firstDelve && !this.stress && !this.dungeonDef.raid && this.tier >= STIR.minTier && this.fillBots === 0;
  }

  private stirHash(): number {
    const h = (Math.imul(this.seed ^ 0x7f4a7c15, 0x9e3779b1) + Math.imul(this.encounter + 1, 0x85ebca77)) >>> 0;
    return Math.imul(h ^ (h >>> 13), 0xc2b2ae3d) >>> 0;
  }

  /** Phase 15 Y10: after a trash clear, a clean fight builds the count and a rough one sets it back. */
  private countStir(id: EncounterId): void {
    const was = this.stir;
    this.stir = '';
    if (!this.stirOn || !this.layoutRolls(id) || was) return;
    // The worst-off hero decides, each judged against their own class's usual cost (STIR_CLASS).
    // A rough fight for anyone resets the count; the rough bar never loosens past STIR.roughMax of max health.
    let worst = 0;
    let rough = false;
    this.fightWorst = -1;
    for (let k = 0; k < this.heroes.length; k++) {
      const cls = k === this.acting ? this.cls : this.heroes[k].cls;
      const hurt = this.heroPlayer(k).stirHurt ?? 0;
      if (hurt / STIR_CLASS[cls] > worst) { worst = hurt / STIR_CLASS[cls]; this.fightWorst = k; }
      if (hurt >= Math.min(STIR.roughMax, STIR.rough * STIR_CLASS[cls])) rough = true;
    }
    this.fightHurt = worst;
    if (this.fightDown || rough) {
      this.stirCount = 0;
      this.stirNext = false;
    } else if (this.fightHurt <= STIR.clean * (this.heroes.length > 1 ? STIR.groupClean : 1) && ++this.stirCount >= STIR.need && this.stirs < STIR.max) {
      this.stirCount = 0;
      this.stirNext = true;
    }
  }

  /** The reactions fight `id` could take now. */
  private stirChoices(id: EncounterId): StirId[] {
    const def = ENCOUNTERS[id];
    const n = def.spawns.reduce((a, x) => a + x.n, 0);
    const elite = def.spawns.some((x) => ENEMIES[x.kind].rank === 'elite');
    const out: StirId[] = [];
    if (elite) out.push('elite');
    this.planNamed();
    if (elite && this.namedAt === -1) out.push('named');
    if (ARENA_EVENT_POOLS[this.dungeonId] && !this.arenaEvent && !ARENA_EVENTS.off) out.push('event');
    if (n >= 2 && this.waveShapeAt(this.encounter, id) === 'arc' && !WAVES.off && !def.spawns.some((x) => x.kind === 'twinLamp')) out.push('wave');
    return out;
  }

  /** Phase 15 Y10: a stirred fight picks its reaction (a hash, no run-rng draws) and applies the arena event one now. */
  private rollStir(id: EncounterId): void {
    this.stir = '';
    this.fightHurt = 0;
    this.fightDown = false;
    for (let k = 0; k < this.heroes.length; k++) this.heroPlayer(k).stirHurt = 0;
    if (!this.stirOn || !this.layoutRolls(id) || this.encounter === 0 || this.deeper) return;
    if (!this.stirNext && !STIR.force) return;
    const choices = this.stirChoices(id);
    const pick = STIR.force && STIR.force !== 'any' ? (choices.includes(STIR.force as StirId) ? (STIR.force as StirId) : undefined) : choices[this.stirHash() % Math.max(1, choices.length)];
    if (!pick) return;
    this.stir = pick;
    this.stirNext = false;
    this.stirs++;
    this.stirsMet |= STIR_BIT[pick];
    if (pick === 'event') {
      const pool = ARENA_EVENT_POOLS[this.dungeonId]!;
      this.arenaEvent = pool[(this.stirHash() >>> 8) % pool.length];
      this.arenaEventStage = 0;
      this.arenaEventT = ARENA_EVENTS.at;
    }
  }

  /** Phase 15 Y1: a `reinforce` wave's held pack: warns, then comes in from the far side (at once if the first half is dead). */
  private reinforceClock(dt: number): void {
    const r = this.arenaR - 60;
    const x = dcos(this.reinforceA) * r, y = dsin(this.reinforceA) * r;
    const early = this.aliveEnemies === 0 && this.reinforceT > WAVES.reinforceWarn;
    const was = early ? Infinity : this.reinforceT;
    this.reinforceT = (early ? WAVES.reinforceWarn : this.reinforceT) - dt;
    if (was > WAVES.reinforceWarn && this.reinforceT <= WAVES.reinforceWarn) {
      this.events.push({ type: 'waveShape', id: 'reinforce', stage: 'warn', x, y });
      this.wavesMet |= WAVE_BIT.reinforce;
    }
    if (this.reinforceT > 0) return;
    const def = this.encounterDef;
    const held = heldMask(def.spawns, this.reinforceN);
    const m = this.reinforceN;
    let k = 0, at = 0;
    for (const sp of def.spawns) {
      for (let j = 0; j < sp.n; j++, k++) {
        if (!held[k]) continue;
        const a = this.reinforceA + (at++ - (m - 1) / 2) * 0.35;
        this.spawn(sp.kind, dcos(a) * r, dsin(a) * r);
      }
    }
    this.reinforceN = 0;
    this.events.push({ type: 'waveShape', id: 'reinforce', stage: 'land', x, y });
  }

  /** Phase 15 Y1: the wave shape the fight `id` at route position `k` gets: 'arc' unless a solo or group trash fight rolls another. */
  waveShapeAt(k: number, id: EncounterId): WaveShape {
    // The opener stays an arc: the hero has no talents yet, and a ring of hounds at level 1 killed in 11 s (Coldmarrow t10).
    if (WAVES.off || k === 0 || this.firstDelve || this.stress || this.dungeonDef.raid || !this.layoutRolls(id) || id === 'worldShadow') return 'arc';
    let h = (Math.imul(this.seed ^ 0x51ed270b, 0x9e3779b1) + Math.imul(k + 1, 0xc2b2ae35)) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
    const def = ENCOUNTERS[id];
    const n = def ? def.spawns.reduce((a, s) => a + s.n, 0) : 0;
    if (WAVES.force) {
      const f = WAVES.force as WaveShape;
      if (f === 'reinforce') return def && reinforceCount(def.spawns) > 0 ? f : 'arc';
      return n >= 2 && !def!.spawns.some((x) => x.kind === 'twinLamp') && !(f === 'ring' && ringless(def!.spawns)) ? f : 'arc';
    }
    if (n < 2) return 'arc';
    // The Twin Lamps' beam runs between them, so split lamps would sweep the whole arena: they keep the arc.
    const lamps = def!.spawns.some((x) => x.kind === 'twinLamp');
    const u = (h % 1000) / 1000;
    if (u < WAVES.pincer) return lamps ? 'arc' : 'pincer';
    // Skills' Y5: three or more Rimehounds closing from every side at once took 405 health in 3.5 s, and only healers lived.
    if (u < WAVES.pincer + WAVES.ring) return lamps || ringless(def!.spawns) ? 'arc' : 'ring';
    if (u < WAVES.pincer + WAVES.ring + WAVES.reinforce && reinforceCount(def!.spawns) > 0) return 'reinforce';
    return 'arc';
  }

  /** Phase 14 X3: the arena event hash for route position `k` (its own salt, no run-rng draws). */
  private arenaEventHash(k: number): number {
    const h = (Math.imul(this.seed ^ 0x2f8a6b1d, 0x9e3779b1) + Math.imul(k + 1, 0x85ebca6b)) >>> 0;
    return Math.imul(h ^ (h >>> 15), 0xc2b2ae35) >>> 0;
  }

  /** Phase 14 X3: the event the fight `id` at route position `k` gets, if any (solo and group trash fights; never a raid). */
  arenaEventAt(k: number, id: EncounterId): ArenaEventId | '' {
    const pool = ARENA_EVENT_POOLS[this.dungeonId];
    if (!pool || ARENA_EVENTS.off || this.firstDelve || this.stress || !this.layoutRolls(id)) return '';
    const forced = ARENA_EVENTS.force as ArenaEventId | '';
    if (forced) return pool.includes(forced) ? forced : '';
    const h = this.arenaEventHash(k);
    if ((h % 1000) >= ARENA_EVENTS.chance * 1000) return '';
    return pool[(h >>> 10) % pool.length];
  }

  private rollArenaEvent(id: EncounterId): void {
    this.arenaEvent = this.deeper ? '' : this.arenaEventAt(this.encounter, id);
    this.arenaEventStage = 0;
    this.arenaEventT = this.arenaEvent ? ARENA_EVENTS.at + ((this.arenaEventHash(this.encounter) >>> 20) % (ARENA_EVENTS.spread + 1)) : 0;
  }

  /** Phase 14 X3: where a Cave-in's stones fall (fixed by the hash, so warn and land agree and co-op guests can draw them). */
  caveInSpots(): { x: number; y: number }[] {
    const h = this.arenaEventHash(this.encounter);
    const turn = ((h >>> 4) % 360) * (Math.PI / 180);
    const out: { x: number; y: number }[] = [];
    for (let k = 0; k < ARENA_EVENTS.caveCount; k++) {
      const a = turn + (k * 2 * Math.PI) / ARENA_EVENTS.caveCount;
      out.push({ x: dcos(a) * ARENA_EVENTS.caveRing, y: dsin(a) * ARENA_EVENTS.caveRing });
    }
    return out;
  }

  /** Phase 14 X3: where a Vent Surge erupts: the fight's own vents, or a ring of them on any other floor. */
  surgeSpots(): { x: number; y: number }[] {
    if (this.flareVents.length) return this.flareVents;
    const h = this.arenaEventHash(this.encounter);
    const turn = ((h >>> 4) % 360) * (Math.PI / 180);
    const out: { x: number; y: number }[] = [];
    for (let k = 0; k < LAYOUT.ventCount; k++) {
      const a = turn + (k * 2 * Math.PI) / LAYOUT.ventCount;
      out.push({ x: dcos(a) * LAYOUT.ventRing, y: dsin(a) * LAYOUT.ventRing });
    }
    return out;
  }

  /** Phase 14 X3: the arena event's clock: a warning, then it lands. */
  private arenaEventClock(dt: number): void {
    if (this.arenaEventStage >= 2) return;
    this.arenaEventT -= dt;
    if (this.arenaEventT > 0) return;
    const ev = this.arenaEvent as ArenaEventId;
    const A = ARENA_EVENTS;
    if (this.arenaEventStage === 0) {
      this.arenaEventStage = 1;
      this.arenaEventsMet |= 1 << ARENA_EVENT_ORDER.indexOf(ev);
      this.events.push({ type: 'arenaEvent', id: ev, stage: 'warn' });
      if (ev === 'caveIn') {
        for (const c of this.caveInSpots()) this.addTelegraph('circle', c.x, c.y, A.caveRadius + PLAYER_RADIUS, 0, 0, A.caveWarn, A.caveDamage, 'hit', -1, 'a cave-in'); // scaled by tier as it lands
        this.arenaEventT = A.caveWarn;
      } else if (ev === 'ventSurge') {
        for (const v of this.surgeSpots()) this.addTelegraph('circle', v.x, v.y, LAYOUT.ventRadius, 0, 0, A.surgeWarn, A.surgeDamage, 'hit', -1, 'a vent surge');
        this.arenaEventT = A.surgeWarn;
      } else if (ev === 'coldSnap') {
        this.arenaEventT = A.snapWarn;
      } else {
        // High Water: the Ebb comes now (its own warning follows), whatever its clock said.
        if (this.ebbT <= 0 && this.ebbWarnT <= 0) this.tideClockT = 0;
        this.arenaEventT = 0;
      }
      return;
    }
    this.arenaEventStage = 2;
    this.events.push({ type: 'arenaEvent', id: ev, stage: 'land' });
    if (ev === 'caveIn') for (const c of this.caveInSpots()) this.stones.push({ x: c.x, y: c.y, r: A.caveRadius });
    if (ev === 'coldSnap') {
      // Every living hero's coal dims at once; kills feed it back as usual.
      for (let k = 0; k < this.heroes.length; k++) {
        const q = this.heroPlayer(k);
        if (q.hp > 0 && q.coal !== undefined) q.coal = Math.max(0, q.coal - A.snapCut);
      }
    }
  }

  /** Batch 17 step 11d: records a floor in `floorsMet`. */
  private noteFloor(at: number, l: Exclude<LayoutId, 'open'>): void {
    this.floorsMet |= (FLOOR_ORDER.indexOf(l) + 1) << (at * 2);
  }

  /** V2: lava burns whoever stands in it; Kiln vents flare in turn. */
  private layoutClock(dt: number): void {
    const at = this.acting;
    for (const c of this.lava) {
      if ((c.heat ?? 1) < 1) continue; // Halls: cooled crust, or still heating
      for (let k = 0; k < this.heroes.length; k++) {
        const q = this.heroPlayer(k);
        if (q.hp <= 0 || segDist2(q.x, q.y, c.x1, c.y1, c.x2, c.y2) > sq(c.w / 2)) continue;
        this.use(k);
        this.hurtPlayer(this.player.maxHp * LAYOUT.lavaBurn * (1 - SITE_CARDS.wadeBurn * this.rank('slagWade')) * dt, -1, true, 'lava');
      }
    }
    this.use(at);
    // V3: a Turning Kiln Mother's vents rest while she is in the kiln (the heat quarters are that stage's floor).
    if (this.flareVents.length && this.kmStage !== 2) {
      this.flareT -= dt;
      if (this.flareT <= 0) {
        this.flareT = LAYOUT.ventEvery;
        const v = this.flareVents[this.flareK % this.flareVents.length];
        this.flareK++;
        this.addTelegraph('circle', v.x, v.y, LAYOUT.ventRadius, 0, 0, LAYOUT.ventCast, LAYOUT.ventDamage, 'hit', -1, 'a flaring vent'); // scaled by tier as it lands
        this.events.push({ type: 'ventFlare', x: v.x, y: v.y });
        if (this.hallsOn) this.noteFloor(this.halls!.vents.find((o) => o.x === v.x && o.y === v.y)!.room, 'vents');
        else if (this.layoutRolls(this.route[this.encounter])) this.noteFloor(this.encounter, 'vents');
        // Vent-Fed: an Emberwright close to the flare, but outside its circle, feeds on it.
        for (let k = 0; k < this.heroes.length; k++) {
          const q = this.heroPlayer(k);
          if (q.hp <= 0) continue;
          this.use(k);
          const n = this.rank('ventFed');
          const d = dhypot(q.x - v.x, q.y - v.y);
          if (n > 0 && d <= SITE_CARDS.ventRange && d > LAYOUT.ventRadius + PLAYER_RADIUS) {
            this.addHeat(SITE_CARDS.ventHeat * n);
            q.ventVolley = true;
          }
        }
        this.use(at);
      }
    }
  }

  /**
   * Batch 16 step 5zn: out of a fight, a person's hero (Input.steer: bots walk the map's ways and never set it, so the
   * bot matrix doesn't move) whose push the wall stopped slides along it to the doorway in that wall (sim/halls.ts
   * doorAssist), so holding "up" under a room's top wall walks out of its top door.
   */
  private doorAssist(p: Player, ux: number, uy: number, dt: number): void {
    if (!this.hallsOn || this.stress || this.phase === 'fight') return;
    const want = this.moveSpeed * dt;
    // Headway along the push. A slide starts when the wall stopped the hero (a slanted push slides along a flat wall,
    // away from the doorway too) and goes on while the stick holds the same way and the hero still touches the wall
    // (on a curved wall the push alone slides back away from the doorway). A hero grazing a wall on the way to a bag
    // keeps its own way.
    const head = ((p.x - p.px) * ux + (p.y - p.py) * uy) / want;
    const ang = datan2(uy, ux);
    const held = p.doorSlide !== undefined && Math.abs(angleDiff(p.doorSlide, ang)) < DOOR_ASSIST.hold;
    p.doorSlide = undefined;
    if (head >= (held ? DOOR_ASSIST.touch : DOOR_ASSIST.blocked)) return;
    // A standing stone or pillar stopped the hero, not the wall: walk round it (tools/doorcheck.ts, Foundry seed 1: a
    // stone in the guard room's doorway held a hero sliding to the doorway's axis on its crown).
    const near = (c: { x: number; y: number; r: number }) => dhypot(p.x - c.x, p.y - c.y) - c.r - PLAYER_RADIUS < DOOR_ASSIST.hole;
    if (this.stones.some(near) || this.pillars.some((c) => !c.cracked && near(c))) return;
    const s = doorAssist(this.halls!, p.x, p.y, ux, uy);
    if (!s) return;
    p.doorSlide = ang;
    // From where the step began, not where the wall left it: on a curved wall the two moves would cancel.
    p.x = p.px + s.x * want;
    p.y = p.py + s.y * want;
    this.clampArena(p, PLAYER_RADIUS);
  }

  private clampArena(o: { x: number; y: number }, r: number): void {
    if (this.stress) return;
    if (this.hallsOn) {
      clampHalls(this.halls!, o, r);
      // Co-op only: grates let heroes in, never out (foes and shots still never cross). Solo play doesn't change.
      clampGrates(this.halls!, o, r, this.heroes.length > 1 && this.heroes.some((h) => h.player === o));
    }
    else {
      const d = dhypot(o.x, o.y);
      const max = this.arenaR - r;
      if (d > max) {
        o.x *= max / d;
        o.y *= max / d;
      }
    }
    for (const c of this.stones) {
      const dx = o.x - c.x;
      const dy = o.y - c.y;
      const dd = dhypot(dx, dy);
      const min = c.r + r;
      if (dd < min) {
        const k = dd > 0.001 ? min / dd : 1;
        o.x = c.x + (dd > 0.001 ? dx * k : min);
        o.y = c.y + (dd > 0.001 ? dy * k : 0);
      }
    }
    for (const c of this.pillars) {
      if (c.cracked) continue;
      const dx = o.x - c.x;
      const dy = o.y - c.y;
      const dd = dhypot(dx, dy);
      const min = c.r + r;
      if (dd < min) {
        const k = dd > 0.001 ? min / dd : 1;
        o.x = c.x + (dd > 0.001 ? dx * k : min);
        o.y = c.y + (dd > 0.001 ? dy * k : 0);
      }
    }
  }

  /**
   * Whether no wall stands between the lens and this point. A ring room's lens stands on its island, so the light starts at the
   * island's edge: measured from the middle, the island blocked its own lens and the whole room was in shadow (25 Dec 2026).
   */
  private lightReaches(x: number, y: number): boolean {
    const m = this.halls!, dx = x - this.lightX, dy = y - this.lightY, d = dhypot(dx, dy);
    let rim = 0;
    for (const rm of m.rooms) {
      for (const h of rm.holes ?? []) {
        if ('c' in h && dhypot(h.c[0] - this.lightX, h.c[1] - this.lightY) < h.c[2]) rim = h.c[2];
      }
    }
    if (d <= rim) return true;
    return clearWalk(m, this.lightX + (dx / (d || 1)) * rim, this.lightY + (dy / (d || 1)) * rim, x, y);
  }

  /** Is this point in a standing pillar's shadow (cast outward from the lens at the centre)? */
  shadowed(x: number, y: number): boolean {
    // H3b: on a Halls map a room's walls block the light too.
    if (this.hallsOn && !this.lightReaches(x, y)) return true;
    for (const c of this.pillars) {
      if (c.cracked) continue;
      const cx = c.x - this.lightX, cy = c.y - this.lightY;
      const d = dhypot(cx, cy);
      if (d < CARRIED_LIGHT.minD) continue;
      const ux = cx / d;
      const uy = cy / d;
      const px = x - this.lightX, py = y - this.lightY;
      const along = px * ux + py * uy - d;
      if (along <= 0 || along > this.shadowLen) continue;
      const across = Math.abs(px * uy - py * ux);
      if (across <= c.r + along * GLARE.shadowWiden) return true;
    }
    return false;
  }

  private director(): void {
    const t = this.time;
    if (!this.eliteSpawned && t >= MINI_BOSS_AT && !this.stress) {
      this.eliteSpawned = true;
      this.spawnAtRing('cinderBrute', 520);
      this.events.push({ type: 'eliteSpawn' });
    }
    if (!this.bossSpawned && t >= BOSS_AT && !this.stress) {
      this.bossSpawned = true;
      this.bossIndex = this.spawnAtRing('kilnMother', 480);
      if (this.bossIndex >= 0) this.enemies[this.bossIndex].aux = 12; // first Molten Cataclysm
      this.bossVariant = 'cataclysm';
      // Lesser named foes flee when the Kiln Mother rises, so the fight stays readable.
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.alive && (e.kind === 'ashmaw' || e.kind === 'cinderBrute' || e.kind === 'rift')) this.despawn(i);
      }
      this.events.push({ type: 'bossSpawn' });
    }
    if (!this.rareSpawned && t >= RARE_AT && !this.stress) {
      this.rareSpawned = true;
      this.rareIndex = this.spawnAtRing('ashmaw', 520);
      // KILNTRASH.named: the rare too, on a map with trash.
      const rare = this.enemies[this.rareIndex];
      if (rare && KILNTRASH.named !== 1 && this.halls?.packs.some((q) => q.trash)) rare.maxHp = rare.hp = rare.maxHp * KILNTRASH.named;
      this.events.push({ type: 'rareSpawn' });
    }
    if (!this.stress && !this.bossSpawned && this.riftsOpened < RIFT_TIMES.length && t >= RIFT_TIMES[this.riftsOpened]) {
      this.riftsOpened++;
      const i = this.spawnAtRing('rift', 330);
      if (i >= 0) this.events.push({ type: 'riftOpen', x: this.enemies[i].x, y: this.enemies[i].y });
    }
    if (!this.stress && !this.bossSpawned && t >= this.nextVeinAt) {
      this.nextVeinAt += 30;
      this.spawnVein();
    }

    let target = Math.min(28 + t * 0.6, 380);
    if (this.bossSpawned) target = 70;
    if (this.stress) target = 600;

    if (!this.bossSpawned && !this.stress && t >= this.nextSwarmAt) {
      this.nextSwarmAt += 75;
      const n = 36;
      const off = this.rng.next() * Math.PI * 2;
      for (let i = 0; i < n; i++) {
        const a = off + (i / n) * Math.PI * 2;
        this.spawn('ashling', this.player.x + dcos(a) * 560, this.player.y + dsin(a) * 560);
      }
    }

    let budget = this.stress ? 40 : 6;
    while (this.aliveEnemies < target && budget-- > 0) {
      this.spawnAtRing(this.pickKind(t), SPAWN_RADIUS);
    }
  }

  private pickKind(t: number): EnemyKind {
    const wHound = t > 45 ? 0.6 : 0;
    const wHusk = t > 120 ? 0.35 + Math.min(0.4, (t - 120) / 600) : 0;
    const roll = this.rng.next() * (1 + wHound + wHusk);
    if (roll < 1) return 'ashling';
    if (roll < 1 + wHound) return 'cinderhound';
    return 'husk';
  }

  private spawnAtRing(kind: EnemyKind, radius: number): number {
    const a = this.rng.next() * Math.PI * 2;
    return this.spawn(kind, this.player.x + dcos(a) * radius, this.player.y + dsin(a) * radius);
  }

  private spawn(kind: EnemyKind, x: number, y: number): number {
    const def = ENEMIES[kind];
    // C7: summons past the cap fizzle, so a stalled fight can't flood the arena.
    if (!this.stress && this.phase === 'fight' && def.rank === 'normal' && kind !== 'kilnBellows' && this.aliveEnemies >= STALL.addCap) return -1;
    const idx = this.enemies.findIndex((e) => !e.alive);
    if (idx < 0) return -1;
    const e = this.enemies[idx];
    const tierHp = this.tierGrowth.hp * (this.stress ? 1 : partyHealth(this.partySize) * this.keyHp);
    const depth = this.stress ? 1 : def.rank === 'boss' ? 1 : 1 + 0.12 * this.encounter;
    const scale = (this.stress && def.rank === 'normal' ? 1 + this.time / 220 : depth) * tierHp;
    e.alive = true;
    e.kind = kind;
    e.def = def;
    const nb = NEW_FOE_BIT[kind];
    if (nb) this.foesMet |= nb;
    if (this.threat.length) this.threat[idx] = newThreat();
    e.x = e.px = x;
    e.y = e.py = y;
    e.maxHp = e.hp = def.hp * scale * (kind === 'kilnMother' ? this.kilnT1BossHp() : kind === 'maelra' && !this.stress ? (FOUNDRY_BOSS_HP[this.tier] ?? 1) * BOSS_FURY.hp.maelra : kind === 'lensmother' && !this.stress ? BOSS_FURY.hp.lensmother : kind === 'nhevra' && !this.stress ? BOSS_FURY.hp.nhevra : kind === 'hessa' && !this.stress ? BOSS_FURY.hp.hessa : kind === 'ondrel' && !this.stress ? BOSS_FURY.hp.ondrel : kind === 'oskel' && !this.stress ? BOSS_FURY.hp.oskel : kind === 'ysmeret' && !this.stress ? BOSS_FURY.hp.ysmeret : 1) * this.placeHp(def.rank === 'boss') * (this.stress ? 1 : PLACE_HP[this.dungeonId]?.kinds?.[kind] ?? 1);
    e.touchCd = 0;
    e.swingT = 0;
    e.orbitCd = 0;
    e.brittleUntil = 0;
    e.cracked = false;
    e.slowUntil = 0;
    e.burnDps = 0;
    e.burnT = 0;
    e.woundT = 0;
    e.flash = 0;
    e.abilityT = def.rank === 'boss' ? 2 : def.stationary ? 1 : 4;
    e.spawnedAt = this.time;
    e.hitAt = this.time;
    e.castId = '';
    e.castName = '';
    e.castT = 0;
    e.castDur = 0;
    e.interruptible = false;
    e.stunT = 0;
    // Phase 16 U2: an Ashwall comes in with its shield already toward the hero (aux is its facing).
    e.aux = kind === 'ashwall' ? datan2(this.player.y - y, this.player.x - x) : 0;
    e.aux2 = 0;
    e.mirrorTook = undefined;
    // FOE_AI: the first lunge waits a while after it wakes, staggered per foe so a pack doesn't lunge as one.
    e.lungeT = FOE_AI.lungeFirst + foeHash(idx, 3) * FOE_AI.lungeSpread;
    e.lungeW = 0;
    e.lungeD = 0;
    e.lungeA = 0;
    e.way.to = WAY_NONE;
    e.ward = 0;
    e.warded = false;
    e.restCalm = 0;
    e.restN = 0;
    e.restWarn = 0;
    e.restHound = false;
    e.named = -1;
    e.affix = 0;
    // Halls: a waking pack's foe is that pack's; anything summoned later joins the awake pack nearest it.
    if (this.halls) e.pack = this.hallsWaking >= 0 ? this.hallsWaking : this.hallsNearestAwake(x, y);
    // FILL_AIM picks a share of the trash; FILL_BOT_AIM sends part of those picks at a bot other than the tank.
    const picked = this.fillAims(def);
    e.aimBot = picked ? this.fillBotAim() : undefined;
    e.aimReal = picked && e.aimBot === undefined;
    this.aliveEnemies++;
    return idx;
  }

  // ---------------------------------------------------------------- player

  private updatePlayer(input: Input, dt: number): void {
    const p = this.player;
    p.px = p.x;
    p.py = p.y;
    const len = dhypot(input.x, input.y);
    if ((p.rollCd ?? 0) > 0) p.rollCd = Math.max(0, (p.rollCd ?? 0) - dt);
    if (input.roll && (p.rollCd ?? 0) <= 0 && (p.rollT ?? 0) <= 0 && p.hp > 0) this.startRoll(input);
    if (input.aim !== undefined) this.setHealAim(input.aim);
    this.updateHold(input, dt);
    if ((p.rollT ?? 0) > 0) {
      // Rolling: the roll carries the hero, whatever the stick says.
      const step = (ROLL.dist / ROLL.time) * Math.min(dt, p.rollT ?? 0);
      p.x += dcos(p.rollAng ?? 0) * step;
      p.y += dsin(p.rollAng ?? 0) * step;
      p.rollT = Math.max(0, (p.rollT ?? 0) - dt);
    } else if (len > 0.01) {
      const k = Math.min(1, len) / len;
      p.x += input.x * k * this.moveSpeed * dt;
      p.y += input.y * k * this.moveSpeed * dt;
      p.facing = datan2(input.y, input.x);
    }
    this.updateSets(len > 0.01, dt);
    p.standT = len > 0.01 || (p.rollT ?? 0) > 0 ? 0 : (p.standT ?? 0) + dt;
    this.clampArena(p, PLAYER_RADIUS);
    if (input.steer && len > 0.01 && (p.rollT ?? 0) <= 0) this.doorAssist(p, input.x / len, input.y / len, dt);
    p.hp = Math.min(p.maxHp, p.hp + this.regen * this.panHeal(p) * dt);
    if (p.hurtFlash > 0) p.hurtFlash -= dt;
    if (this.stress) p.hp = p.maxHp;
  }

  /** The slot whose hold is a verb for the acting hero (Bulwark E Parry, gunner Q charged shot), or -1. */
  get holdVerbSlot(): number {
    if (this.cls === 'bulwark') return this.unlocked(1) ? 1 : -1;
    if (this.cls === 'slagbinder' && this.gunner) return 0;
    return -1;
  }

  /** 1.0 CP2 hold verbs (HOLD): start, keep or release the held button. */
  private updateHold(input: Input, dt: number): void {
    const p = this.player;
    const want = input.hold !== undefined && input.hold === this.holdVerbSlot && p.hp > 0 && this.state === 'running' ? input.hold : -1;
    const had = p.holdSlot ?? -1;
    if (want === had) {
      if (want >= 0) p.holdT = (p.holdT ?? 0) + dt;
      return;
    }
    if (had >= 0) this.releaseHold(had);
    p.holdSlot = want;
    p.holdT = 0;
    if (want >= 0 && this.cls === 'bulwark') {
      // Parry: a raise opens a parry window only if the last one was PARRY.rest ago.
      p.parryOpen = this.time - (p.raiseAt ?? -99) >= PARRY.rest;
      p.raiseAt = this.time;
    }
  }

  private releaseHold(slot: number): void {
    const p = this.player;
    const held = p.holdT ?? 0;
    if (this.cls === 'slagbinder' && slot === 0 && held >= CHARGE.min) {
      // A charged shot is a pressed (held) ability: it gets ABILITY_IMPACT's press number and feel.
      this.hitSrc = 2;
      this.chargedShot(Math.min(1, held / CHARGE.time + 1e-6));
      this.hitSrc = 0;
    }
  }

  /** Parry (PARRY): the acting Bulwark's shield is up. */
  get shieldRaised(): boolean {
    return this.cls === 'bulwark' && (this.player.holdSlot ?? -1) === 1;
  }

  /** Charged shot (CHARGE): how far the acting gunner's charge has built (0-1), or -1 when it isn't charging. */
  get chargeLevel(): number {
    const p = this.player;
    return this.cls === 'slagbinder' && (p.holdSlot ?? -1) === 0 ? Math.min(1, (p.holdT ?? 0) / CHARGE.time + 1e-6) : -1;
  }

  /** The dodge roll (ROLL): the way the stick points (else the way the hero faces), a short guard against blows. */
  private startRoll(input: Input): void {
    const p = this.player;
    const ang = dhypot(input.x, input.y) > 0.01 ? datan2(input.y, input.x) : p.facing;
    p.rollAng = ang;
    p.facing = ang;
    p.rollT = ROLL.time;
    p.rolls = (p.rolls ?? 0) + 1;
    p.rollCd = ROLL.cd * (p.relic === 'slipGlaze' ? RELIC.glazeCd : 1);
    p.shieldT = Math.max(p.shieldT, ROLL.guard + TICK);
    // Slip Glaze (a Relic): each roll costs a little health (never the last of it).
    if (p.relic === 'slipGlaze') p.hp = Math.max(1, p.hp - p.maxHp * RELIC.glazeCost);
    this.events.push({ type: 'roll', x: p.x, y: p.y, angle: ang, hero: this.acting });
  }

  /** Whether the acting hero can roll right now. */
  get rollReady(): boolean {
    return (this.player.rollCd ?? 0) <= 0 && (this.player.rollT ?? 0) <= 0;
  }

  /** Whether the acting hero is the one Ondrel is winding up Anvilfall on (for the bots). */
  /** The hero a boss tank-buster (Anvilfall, Bellow Slam, Ladle Pour) is winding up on, or -1. For the bots. */
  get busterTarget(): number {
    const b = this.bossIndex >= 0 ? this.enemies[this.bossIndex] : undefined;
    if (!b || !b.alive) return -1;
    if (b.castId === 'anvilfall') return this.anvilTarget;
    if (b.castId === 'bellowSlam') return this.bellowTarget;
    if (b.castId === 'ladlePour') return this.ladleTarget;
    if (b.castId === 'stamp') return this.stampTarget;
    return -1;
  }

  /** Whether this boss fight has a tank-buster worth saving a cooldown for. */
  get busterFight(): boolean {
    const b = this.bossIndex >= 0 ? this.enemies[this.bossIndex] : undefined;
    return !!b && b.alive && (b.kind === 'ondrel' || b.kind === 'ysmeret' || b.kind === 'grandmotherSlag' || b.kind === 'oskel');
  }

  get anvilOnMe(): boolean {
    const b = this.bossIndex >= 0 ? this.enemies[this.bossIndex] : undefined;
    return !!b && b.alive && b.castId === 'anvilfall' && this.acting === this.anvilTarget;
  }

  /** Co-op: the hero the boss is attacking, or -1 (solo, no boss, or nobody yet). */
  get bossTarget(): number {
    if (this.heroes.length === 1 || this.bossIndex < 0 || !this.enemies[this.bossIndex]?.alive) return -1;
    const id = this.threat[this.bossIndex]?.target;
    return id ? this.heroes.findIndex((h) => h.id === id) : -1;
  }

  /**
   * Co-op: the Bulwark's taunt cue. The boss is on another living hero, and Charge or
   * Shield Toss can take it back. The HUD and the bot both read it.
   */
  get tauntCue(): boolean {
    if (this.cls !== 'bulwark') return false;
    const k = this.bossTarget;
    if (k < 0 || k === this.acting || this.heroPlayer(k).hp <= 0 || !(this.canCast(1) || this.canCast(3))) return false;
    // The raid: leave the boss on another tank until Ladle Pour has Seared it.
    if (this.dungeonDef.raid && this.isTank(k)) return this.swapCue;
    return true;
  }

  /** Whether hero k tanks: a Bulwark, or a Slagbinder in the Anvil stance. */
  isTank(k: number): boolean {
    return this.heroes[k].cls === 'bulwark' || this.heroPlayer(k).stance === 'anvil';
  }

  /**
   * The raid's tank swap cue: Ladle Pour left Seared on the tank the boss is on, and the
   * acting hero is a fresh tank, so it should taunt the boss now. The HUD and the bots read it.
   */
  get swapCue(): boolean {
    if (!this.dungeonDef.raid || !this.isTank(this.acting) || (this.player.sunderT ?? 0) > 0) return false;
    const k = this.bossTarget;
    if (k < 0 || k === this.acting) return false;
    const t = this.heroPlayer(k);
    return t.hp > 0 && (t.sunderT ?? 0) > 0;
  }

  get tierDamage(): number {
    return this.tierGrowth.dmg * this.keyDmg;
  }

  /** Foe health and damage growth for this tier and place: full up to the place's entry tier, halved above (sim/content/tiergrowth.ts). */
  get tierGrowth(): { hp: number; dmg: number } {
    const g = tierGrowth(this.tier + (this.deeper ? DEEPER.tiers : 0), this.dungeonDef.tunedTier ?? this.dungeonDef.unlockTier);
    return this.deeper ? { hp: g.hp * DEEPER.hp, dmg: g.dmg * DEEPER.dmg } : g;
  }

  /**
   * The loss screen's "what hurt most" line: health this hero lost this fight, by what took it, and the last blow.
   * Kept on Player so it reaches guests with the rest of the hero (Snapshot.heroes); startEncounter clears it.
   */
  private noteHurt(p: Player, amount: number, cause: string, blow: string): void {
    if (!(amount > 0)) return;
    const by = p.hurtBy ?? (p.hurtBy = {});
    by[cause] = (by[cause] ?? 0) + amount;
    if (blow && blow !== cause) {
      const m = ((p.hurtMoves ??= {})[cause] ??= {});
      m[blow] = (m[blow] ?? 0) + amount;
    }
    p.lastHurtBy = cause;
    p.lastBlow = blow;
    p.lastSwing = this.swinging && !blow;
  }

  /**
   * Batch 16 step 5c: the cast finishing right now (finishCast), and whose, so a mark it draws or a hit it lands as it
   * ends keeps the cast's name after castName is cleared. -1 outside finishCast.
   */
  private castBlow = '';
  private castBlowBy = -1;

  /** The cast name a mark or hit from this foe (or, with no owner, this cause) is put down to: '' when there is none. */
  private blowFor(owner: number, cause?: string): string {
    if (owner >= 0) return this.enemies[owner]?.castName || (owner === this.castBlowBy ? this.castBlow : '');
    if (this.castBlowBy >= 0 && (cause === undefined || cause === this.enemies[this.castBlowBy]?.def.name)) return this.castBlow;
    return '';
  }

  /**
   * What a telegraph's hit is put down to: the foe whose cast drew it, else what the hero saw, since many boss and arena
   * strikes draw without an owner (owner is also what an interrupt clears, so it isn't added just for this line).
   */
  private telegraphCause(t: Telegraph): string {
    if (t.kind === 'soak') return soakName(t.owner, t.cause);
    if (t.owner >= 0 && this.enemies[t.owner]) return this.enemies[t.owner].def.name;
    return t.cause || 'red marks on the floor';
  }

  /** Batch 16 step 5zzk: true while a foe's plain swing (runSwing) lands, so its float says "Crock's swing!". */
  private swinging = false;

  /** Batch 16 step 5p: each hero's hits in the last DRAIN_WINDOW seconds (share of max health, big-hit line). */
  private burstLog: { t: number; a: number; k: string }[][] = [];
  /** Batch 16 step 5v: per hero, which DRAIN_LINES have named a drain and wait to re-arm. */
  private drainSpent: boolean[][] = [];
  /** Batch 16 step 5zc: per hero, when a hazard last named itself (HAZARD_NAME). */
  private hazardNamed: number[] = [];

  /**
   * Batch 16 step 5p: damage that adds up. Books this hit on the acting hero; once BURST_SHARE of max health has gone
   * inside BURST_WINDOW seconds, returns the burst's words (sim/mastery.ts burstLine: what took most of it) and starts
   * the count again, so the next name needs a fresh BURST_SHARE. A hit that named itself (`named`) also starts it again.
   * Step 5v: a slow drain too: a hit that takes health (`before` -> `after`, shares of max) past one of DRAIN_LINES names
   * what took most of the last DRAIN_WINDOW seconds. Step 5zc: a `hazard` you stand in names itself every
   * HAZARD_NAME.every s while health is under HAZARD_NAME.under.
   */
  private burstName(share: number, line: string, named: boolean, before: number, after: number, hazard = false, always = false): string {
    const log = this.burstLog[this.acting] ?? (this.burstLog[this.acting] = []);
    const spent = this.drainSpent[this.acting] ?? (this.drainSpent[this.acting] = DRAIN_LINES.map(() => false));
    let crossed = false;
    DRAIN_LINES.forEach((l, i) => {
      if (spent[i] && before >= l + DRAIN_REARM) spent[i] = false;
      if (!spent[i] && before >= l && after < l) { spent[i] = true; crossed = true; }
    });
    if (named) { log.length = 0; return ''; }
    log.push({ t: this.time, a: share, k: line });
    while (log.length && log[0].t < this.time - DRAIN_WINDOW) log.shift();
    let sum = 0;
    for (const h of log) if (h.t >= this.time - BURST_WINDOW) sum += h.a;
    const burst = sum >= BURST_SHARE;
    if (!burst && !crossed) {
      // Batch 16 step 5zz part 2: a room rule's burn (Kiln Heat) names itself at any health, once every HAZARD_NAME.every s.
      if (always && line && this.time - (this.hazardNamed[this.acting] ?? -99) >= HAZARD_NAME.every) {
        this.hazardNamed[this.acting] = this.time;
        return line;
      }
      if (!hazard || !line || after >= HAZARD_NAME.under || this.time - (this.hazardNamed[this.acting] ?? -99) < HAZARD_NAME.every) return '';
      this.hazardNamed[this.acting] = this.time;
      return line;
    }
    if (hazard || always) this.hazardNamed[this.acting] = this.time;
    const by = new Map<string, { a: number; n: number }>();
    for (const h of log) {
      if (burst && h.t < this.time - BURST_WINDOW) continue;
      if (!h.k) continue;
      const v = by.get(h.k) ?? { a: 0, n: 0 };
      v.a += h.a;
      v.n++;
      by.set(h.k, v);
    }
    log.length = 0;
    let top = '';
    let best = { a: 0, n: 0 };
    for (const [k, v] of by) if (v.a > best.a) { top = k; best = v; }
    return burstLine(top, best.n);
  }

  /**
   * `src` is the enemy that dealt the hit, when known (Bulwark thorns and reflects go back to it). `cause` names a hit
   * with no `src` for the loss screen's "what hurt most" line (noteHurt); left out, the hit is put down to `src`.
   */
  private hurtPlayer(amount: number, src = -1, unblockable = false, cause?: string, blow?: string): void {
    if (this.invulnerable || (this.player.shieldT > 0 && !unblockable)) return;
    // Swallowed: nothing outside can reach this hero (coalClock digests them).
    if ((this.player.swallowT ?? 0) > 0) return;
    const p = this.player;
    if (this.heroes.length > 1 && amount > 0) p.faced = (p.faced ?? 0) + amount;
    // Parry (Bulwark, shield raised on E): a red tell timed just after the raise is turned aside; any other blow lands lighter.
    if (!unblockable && amount > 0 && this.shieldRaised) {
      const from = src >= 0 ? src : this.tellFrom;
      const foe = src >= 0 ? this.enemies[src] : undefined;
      const red = this.tellFrom !== -1 || (!!foe && (foe.def.rank !== 'normal' || foe.lungeD > 0));
      if (red && p.parryOpen && (p.holdT ?? 0) <= PARRY.window) {
        this.shieldParry(from);
        return;
      }
      amount *= 1 - PARRY.block;
    }
    // Kiln Wash (a Relic): every RELIC.washEvery s one blow is turned aside (never an unblockable tick).
    if (!unblockable && amount > 0 && p.relic === 'kilnWash' && this.time - (p.washAt ?? -99) >= RELIC.washEvery) {
      p.washAt = this.time;
      this.events.push({ type: 'relic', id: 'kilnWash', hero: this.acting, x: p.x, y: p.y });
      return;
    }
    // Boil-over: from its second step, every hit in the boss fight lands harder (BOIL); a raid boss's fight hits harder from the start (RAID_BOSS).
    amount *= this.bossFightMult * (unblockable ? 1 : this.harderHit);
    // FILL_BOT_AIM (batch 16 step 5b): outside a boss fight, a Fill bot takes room hits harder, so its frame moves.
    if (this.fillBotInRoom()) amount *= FILL_BOT_AIM.hit;
    // FILL_PLAYER_JOB (step 5zm): at the boss a Fill bot takes hits harder, so the healer has work.
    if (this.fillBots > 0 && this.acting >= this.heroes.length - this.fillBots && this.bossUp) amount *= FILL_PLAYER_JOB.botHurt;
    // Sand Glass (a Relic): until the boss boils over, its fight hits its carrier harder.
    if (p.relic === 'sandGlass' && this.boilStart < 0 && this.encounterDef.id === this.dungeonDef.boss) amount *= RELIC.sandHit;
    // Fire Brick (a Relic): less from every hit while standing still, more while moving.
    if (p.relic === 'fireBrick') amount *= p.moving ? RELIC.brickMoving : RELIC.brickStill;
    // Interpose: a Slagbinder beside this hero takes most of each direct hit, at less damage.
    // Only hits from a foe that can be blocked: never soaks, percent ticks, Ladle Burn or Slag Grip.
    if (src >= 0 && !unblockable && (p.interposeUntil ?? -1) > this.time) {
      const k = p.interposeBy ?? -1;
      if (k >= 0 && k !== this.acting && k < this.heroes.length && this.heroPlayer(k).hp > 0) {
        const moved = amount * SLAG_KIT.interposeShare;
        amount -= moved;
        p.faced = Math.max(0, (p.faced ?? 0) - moved / (this.bossFightMult * this.harderHit)); // the Slagbinder's now
        const back = this.acting;
        this.use(k);
        // (Boil-over and the raid share are already in `moved`: the inner call would add them again.)
        this.hurtPlayer((moved * (1 - SLAG_KIT.interposeCut)) / (this.bossFightMult * this.harderHit), src);
        this.use(back);
      }
    }
    // Cooling Shell: a Slagbinder's shell covers it, and in a party every hero close by.
    const ownShell = this.cls === 'slagbinder' && (p.shellUntil ?? -1) > this.time;
    if (ownShell || this.shellCovers(p)) amount *= 1 - (ownShell ? SLAG_KIT.shellCut : SLAG_KIT.allyShellCut) - (this.cls === 'slagbinder' ? 0.05 * this.rank('slowCool') : 0);
    // Steady Halo (Lumen) and Slag Scales (Slagbinder): a flat cut to every hit.
    if (this.cls === 'lumen') amount *= 1 - 0.05 * this.rank('steadyHalo');
    // A hero in its first character levels (UNLOCK_AID) is hit softer for each level it is short of level 4.
    amount *= 1 - UNLOCK_AID.cut * this.aidSteps;
    if (this.cls === 'slagbinder') amount *= (1 - 0.04 * this.rank('slagScales')) * (1 - TREE.shaleCut * this.tree('shale'));
    if (this.cls === 'emberwright') amount *= (1 - 0.04 * this.rank('sootCloak')) * (1 - TREE.sootCut * this.tree('soot'));
    if (this.cls === 'duskblade') amount *= (1 - 0.04 * this.rank('lowStance')) * (1 - TREE.poiseCut * this.tree('poise'));
    // Muster: in a party, heroes near the Bulwark take less.
    if (this.heroes.length > 1 && (p.cryUntil ?? -1) > this.time) amount *= 1 - ALT_KIT.cryCut;
    // Gather: the Bulwark braces for the pack it pulled in.
    if ((p.gatherUntil ?? -1) > this.time) amount *= 1 - ALT_KIT.gatherCut;
    // Canopy: heroes under a Lumen's dome take less.
    if ((p.canopyUntil ?? -1) > this.time) amount *= 1 - ALT_KIT.canopyCut;
    // Lee Side (party card): heroes close to a Bulwark that took it take less.
    if (this.heroes.length > 1) amount *= 1 - PARTY_CARDS.leeCut * this.allyRank('leeSide', p, PARTY_CARDS.leeRadius);
    // Cover (character tree): heroes close to a Bulwark with it take less.
    if (this.heroes.length > 1) amount *= 1 - TREE.coverCut * this.allyTree('cover', p, TREE.coverRadius);
    // Ember Mantle: whatever strikes the ward catches fire.
    if (src >= 0 && p.plateBy === -1 && (p.plate ?? 0) > 0 && (p.plateUntil ?? -1) > this.time && this.enemies[src]?.alive) {
      const e = this.enemies[src];
      e.burnDps = Math.max(e.burnDps, ALT_KIT.emberWardBurn * this.dmgMult);
      e.burnT = Math.max(e.burnT, ALT_KIT.emberWardBurnTime);
      e.burnBy = this.acting;
    }
    // Molten Plating and Ember Mantle stop blows, not unblockable ticks (heat, cold, Ladle Pour, Slag Grip) or Glare.
    if (!unblockable && !this.verbHit && (p.plate ?? 0) > 0 && (p.plateUntil ?? -1) > this.time) {
      const soak = Math.min(p.plate ?? 0, amount);
      p.plate = (p.plate ?? 0) - soak;
      amount -= soak;
      if (amount <= 0) return;
    }
    if (this.cls === 'slagbinder') {
      // Anvil stance: the slag plate is worn thick, so every hit lands lighter.
      if (p.stance === 'anvil') amount *= 1 - (this.heroes.length > 1 ? SLAG_KIT.partyAnvilArmor : SLAG_KIT.anvilArmor);
      this.addHeat(amount * SLAG_KIT.slagPerDamage + 2 * this.rank('hotBlood'));
      // Whatever strikes a shelled Slagbinder cracks.
      if (src >= 0 && (p.shellUntil ?? -1) > this.time) this.makeBrittle(src);
    }
    if (this.cls === 'bulwark') {
      amount = this.bulwarkMitigate(amount, src);
      if (!unblockable) this.thornBlow(src);
      if (amount <= 0) return;
    } else if (p.ward > 0) {
      // Shields (Gleam Guard) soak the hit first.
      const soak = Math.min(p.ward, amount);
      p.ward -= soak;
      amount -= soak;
      if (amount <= 0) return;
    }
    // Haven: the Lumen is sheltered inside its own Sanctuary.
    if (p.sanctT > 0 && this.rank('haven') > 0 && dist2(p.x, p.y, p.sanctX, p.sanctY) <= sq(this.sanctuaryRadius)) amount *= 1 - CAPSTONES_2.havenCut;
    // Grudge: every few hits that land, the Bulwark lashes out at everything around it.
    if (this.rank('grudge') > 0) {
      p.grudge = (p.grudge ?? 0) + 1;
      p.grudgeDmg = (p.grudgeDmg ?? 0) + amount;
      if (p.grudge >= CAPSTONES_2.grudgeEvery) {
        const dmg = (CAPSTONES_2.grudgeDamage + CAPSTONES_2.grudgeShare * p.grudgeDmg) * this.dmgMult;
        p.grudge = 0;
        p.grudgeDmg = 0;
        const gr = CAPSTONES_2.grudgeRadius;
        this.forEachNear(p.x, p.y, gr + 40, (i) => {
          const e = this.enemies[i];
          if (dist2(p.x, p.y, e.x, e.y) > sq(gr + e.def.radius)) return;
          this.damageEnemy(i, dmg, true);
          if (e.alive && !e.def.stationary) e.stunT = Math.max(e.stunT, CAPSTONES_2.grudgeStun);
        });
        this.events.push({ type: 'explode', x: p.x, y: p.y, r: gr });
      }
    }
    // Ashen Mantle: Blink leaves the Emberwright wrapped in ash for a moment.
    if (this.time < (p.mantleUntil ?? -1)) amount *= 1 - CAPSTONES_2.mantleCut;
    // Tidewalker: harder to pin down while moving.
    if (p.moving && this.setCount('tidewalker') >= 2) amount *= 1 - SET_TUNING.twCut * this.treasureNum('tidewalker');
    // Hearthkeeper: a hero kept warm by a chain of kills shrugs off part of each hit.
    if ((p.warmth ?? 0) >= SET_TUNING.hkMax && this.setCount('hearthkeeper') >= 3) amount *= 1 - SET_TUNING.hkCut * this.treasureNum('hearthkeeper');
    // Wrackrider: a Planted hero is hard to knock about.
    if (p.planted && this.setCount('wrackrider') >= 2) amount *= 1 - SET_TUNING.wrCut * this.treasureNum('wrackrider');
    // Platewalker: behind the Cinder Colossus, his blows land glancing.
    if (this.setCount('platewalker') >= 2 && this.bossIndex >= 0) {
      const b = this.enemies[this.bossIndex];
      if (b.alive && b.kind === 'colossus' && this.behindColossus(b, p.x, p.y)) amount *= 1 - SET_TUNING.pwCut * this.treasureNum('platewalker');
    }
    // The Pourer's Visor (batch 7): anywhere but behind the Colossus, his blows land lighter.
    if (this.hasMythic('frontGuard') && this.bossIndex >= 0) {
      const b = this.enemies[this.bossIndex];
      if (b.alive && b.kind === 'colossus' && !this.behindColossus(b, p.x, p.y)) amount *= 1 - this.treasureNum('frontGuard');
    }
    // Thick Glaze (a ring, L3): low on health, every hit lands lighter.
    if (p.hp < p.maxHp * RING.lowAt) amount *= 1 - this.ringFx('thickGlaze');
    // Deepguard: stay close. Less damage with an ally near (2), and a wearer of 3 guards the allies near it.
    if (this.heroes.length > 1) amount *= this.deepguardMult();
    // Kinbound: an ally's heal leaves you Covered.
    if ((p.coverT ?? 0) > 0) amount *= 1 - SET_TUNING.knCovered * this.treasureNum('kinbound');
    // Blade Guard: the Duskblade turns part of each hit from the foe it is cutting.
    if (this.cls === 'duskblade' && src >= 0 && src === p.guardId) amount *= 1 - (this.noviceAid > 0 ? BLADE_GUARD * this.noviceAid : this.gritGuard);
    // Grit Cut: every other class shrugs off part of each hit after losses in a row from tier 4 (0 for the Duskblade).
    amount *= 1 - this.gritCut;
    if (amount >= p.hp && this.rank('martyrsHalo') > 0 && !p.haloUsed) {
      // Martyr's Halo: the killing blow is turned aside once per fight.
      p.haloUsed = true;
      p.hp = 1;
      p.shieldT = 2;
      this.events.push({ type: 'revive', hero: this.acting });
      return;
    }
    // Spare Wick (a Relic, offered in solo dungeons only): the first blow that would fell its carrier leaves them at a quarter.
    if (amount >= p.hp && p.relic === 'spareWick' && !p.relicSpent) {
      p.relicSpent = true;
      p.hp = p.maxHp * RELIC.wickHp;
      p.shieldT = RELIC.wickShield;
      this.events.push({ type: 'relic', id: 'spareWick', hero: this.acting, x: p.x, y: p.y });
      return;
    }
    if (this.rank('riposte') > 0 && p.parryT <= 0 && amount >= 5 && !unblockable) {
      // Parry: the hit is turned aside and answered.
      p.parryT = 6;
      const t = this.nearestEnemies(p.x, p.y, 1, 170)[0];
      if (t !== undefined) this.damageEnemy(t, 140 * this.dmgMult, true);
      this.events.push({ type: 'parry', x: p.x, y: p.y });
      return;
    }
    // RESTLESS: a boss that lands a hit calms down (her clock and her count start again).
    const by = src >= 0 ? src : this.tellFrom;
    // A Glass Double's beam is the Glass Heir's own hit.
    const calm = by >= 0 && this.enemies[by]?.kind === 'glassDouble' ? this.bossIndex : by;
    if (calm >= 0 && this.enemies[calm]?.def.rank === 'boss') {
      const b = this.enemies[calm];
      b.restCalm = 0;
      b.restN = 0;
    }
    // The opening (opening.md rule 1): its rooms can't be lost. The hero holds at 1 health, nothing says so, and the run
    // counts the blows that would have felled it (floorSaves), to see where new players struggle. Epic bosses step 2
    // (Steve 11 Dec): the boss fight has no floor, so the first fight with the Kiln Mother can be (and mostly is) lost.
    if (this.firstDelve && !this.kmOpen && amount >= p.hp && p.hp > 0) {
      this.floorSaves++;
      amount = Math.max(0, p.hp - 1);
    }
    const hurtCause = cause ?? (src >= 0 ? this.enemies[src]?.def.name : undefined) ?? 'the dungeon';
    const hurtBlow = blow ?? (cause === undefined ? this.blowFor(src) : '');
    this.noteHurt(p, Math.min(amount, Math.max(0, p.hp)), hurtCause, hurtBlow);
    if (amount > 0) p.lastTankHit = src >= 0 && unblockable && TANK_HITS.includes(hurtBlow);
    const hpBefore = p.hp / p.maxHp;
    p.hp -= amount;
    p.hurtFlash = 0.15;
    p.stirHurt = (p.stirHurt ?? 0) + amount / p.maxHp;
    if (p.hp <= 0) this.fightDown = true;
    // Batch 16 step 5k: a big hit names its attack by the hero as it lands (client/GameScene.ts playerHurt). Step 5p:
    // so does damage that adds up (burstName).
    // Step 5zzzzf: a mark drawn with no cast behind it (telegraphs pass their blow, '' for none) says it was a red mark.
    const line = bigHitLine(hurtCause, hurtBlow, this.swinging, blow === '' && FOE_NAMES.has(hurtCause));
    // Step 5v: the blow that downs the hero names itself as it lands, whatever its size (the end screen and the down
    // banner already name it; the 20 Dec panel's veteran fell to an unnamed 3% Ground Pound).
    const single = amount >= p.maxHp * BIG_HIT_SHARE || p.hp <= 0 ? line : '';
    const burst = this.burstName(amount / p.maxHp, line, !!single, hpBefore, p.hp / p.maxHp, src < 0 && unblockable && HAZARD_NAME.causes.includes(hurtCause), src < 0 && HAZARD_NAME.always.includes(hurtCause));
    const big = single || burst;
    this.events.push(big ? { type: 'playerHurt', amount, hero: this.acting, name: big } : { type: 'playerHurt', amount, hero: this.acting });
    // Steady Breath: once per fight, a melee hero knocked low catches its breath. The Emberwright gets it too: a novice
    // one lost every tier-3 career run at the Kiln Mother, to many different hits rather than one (skills, 23 Nov).
    // Clinker Heart: knocked low, the Slagbinder's own slag sets over it.
    if (this.cls === 'slagbinder' && this.rank('clinkerHeart') > 0 && p.hp > 0 && p.hp < p.maxHp * SLAG_KIT.heartAt && this.time >= (p.heartReadyAt ?? 0)) {
      p.heartReadyAt = this.time + SLAG_KIT.heartEvery;
      this.plate(this.acting, p.maxHp * SLAG_KIT.heartShare);
    }
    if ((this.cls === 'duskblade' || this.cls === 'bulwark' || this.cls === 'slagbinder' || this.cls === 'emberwright') && this.noviceAid > 0 && !p.windUsed && p.hp > 0 && p.hp < p.maxHp * 0.3) {
      p.windUsed = true;
      const healed = this.healPlayer(p.maxHp * SECOND_WIND * this.noviceAid);
      if (healed > 0) this.events.push({ type: 'heal', x: p.x, y: p.y, amount: healed });
    }
  }

  /** Parry (PARRY): no damage, Resolve to full, and the attacker staggers (never mid-cast: a parry is not an interrupt). */
  private shieldParry(from: number): void {
    const p = this.player;
    p.heat = MAX_HEAT;
    p.parries = (p.parries ?? 0) + 1;
    const e = from >= 0 ? this.enemies[from] : undefined;
    if (e && e.alive && !e.def.stationary && !e.castId) e.stunT = Math.max(e.stunT, e.def.rank === 'boss' ? PARRY.bossStagger : PARRY.stagger);
    this.events.push({ type: 'shieldParry', x: p.x, y: p.y, hero: this.acting });
    this.rally(this.acting, 'guard');
    this.thornBlow(from);
  }

  // ---------------------------------------------------------------- action bar

  private addHeat(v: number): void {
    const p = this.player;
    p.heat = Math.min(MAX_HEAT, p.heat + v);
    // Overheat: full Heat in a fight burns the Emberwright and vents it (only fights: Heat fills on its own between them).
    if (p.heat >= MAX_HEAT && this.cls === 'emberwright' && this.phase === 'fight' && p.hp > 0) {
      p.heat = OVERHEAT.vent;
      this.hurtPlayer(p.maxHp * OVERHEAT.scorch, -1, true, 'Overheat');
      this.events.push({ type: 'overheat', x: p.x, y: p.y, hero: this.acting });
    }
  }

  /** Overheat (OVERHEAT): the acting Emberwright's fire is running hot. */
  get overheated(): boolean {
    return this.cls === 'emberwright' && this.player.heat >= OVERHEAT.from;
  }

  private updateAbilities(input: Input, dt: number): void {
    const p = this.player;
    for (let k = 0; k < p.cds.length; k++) if (p.cds[k] > 0) p.cds[k] = Math.max(0, p.cds[k] - dt);
    if (p.gcd > 0) p.gcd -= dt;
    if (p.shieldT > 0) p.shieldT -= dt;
    if (p.parryT > 0) p.parryT -= dt;
    if (p.hasteT > 0) p.hasteT -= dt;
    if (p.imageT > 0) p.imageT -= dt;
    if (p.tossT > 0) p.tossT -= dt;
    // Anchored Dawn: Radiant Burst recovers 50% faster inside your own Sanctuary.
    if (p.sanctT > 0 && p.cds[0] > 0 && this.hasMythic('anchoredDawn') && dist2(p.x, p.y, p.sanctX, p.sanctY) <= sq(this.sanctuaryRadius)) {
      p.cds[0] = Math.max(0, p.cds[0] - 0.5 * dt);
    }
    // Hot Heels rank 2 (Blink) and Shadow Slip (Sidestep): a second charge refills on the cooldown.
    // Spare Taper (a chest trick) does the same for any class's E.
    if ((this.rank('blazingSpeed') >= 2 || this.rank('shadowSlip') > 0 || p.trick === 'spareTaper:1') && p.blinkCharges < 1) {
      p.blinkChargeT -= dt;
      if (p.blinkChargeT <= 0) {
        p.blinkCharges = 1;
        p.blinkChargeT = this.abilityCooldown(1);
      }
    }
    this.addHeat((this.cls === 'duskblade' ? 3 : this.cls === 'bulwark' || this.cls === 'slagbinder' ? 1 : this.cls === 'lumen' ? 4 : 2) * dt);
    const slot = input.cast;
    if (slot === undefined || slot < 0 || slot >= this.abilities.length || !this.canCast(slot)) return;
    if (this.leads(this.acting)) this.leadAt = this.time;
    const cost = this.abilityCost(slot);
    p.heat -= cost;
    if (p.lentUntil && slot !== p.lentBy && this.baseCost(slot) > 0) p.lentUntil = 0;
    const spare = slot === 1 && p.cds[1] > 0;
    if (slot === 1 && p.cds[1] > 0 && !this.isAlt(1)) {
      // Spend the stored charge; the main cooldown keeps running.
      p.blinkCharges--;
      p.blinkChargeT = this.abilityCooldown(1);
    } else p.cds[slot] = this.abilityCooldown(slot);
    if (!this.abilities[slot].offGcd) p.gcd = GCD;
    this.hitSrc = 2;
    const chest = chestTrickOf(p.trick);
    if (chest?.slot === slot) {
      const said = this.events.length, killed = this.kills;
      this.castSlot(input, slot);
      this.chestTrick(chest.kind, slot, said, this.kills - killed, spare);
    } else this.castSlot(input, slot);
    this.hitSrc = 0;
  }

  /**
   * Batch 20 step 2: a chest's trick (content/chesttricks.ts) on the skill just cast. It plays where the skill landed: its own
   * 'ability' event since `said`, or the hero for a dash, a step or a coat. A press that hit nothing (no event) plays nothing.
   */
  private chestTrick(kind: ChestTrickKind, slot: number, said: number, kills: number, spare: boolean): void {
    const p = this.player, K = CHEST_TRICK;
    let at: { x: number; y: number } | undefined;
    for (let i = said; i < this.events.length; i++) {
      const ev = this.events[i];
      if (ev.type === 'ability' && ev.slot === slot && ev.hero === this.acting) at = ev;
    }
    if (!at && !this.isAlt(slot) && (slot === 1 || (slot === 0 && (this.cls === 'duskblade' || this.cls === 'slagbinder')))) at = p;
    if (!at) return;
    const { x, y } = at;
    const near = (r: number, f: (i: number) => void) => this.forEachNear(x, y, r + 40, (i) => {
      const e = this.enemies[i];
      if (e.alive && !e.def.stationary && dist2(x, y, e.x, e.y) <= sq(r + e.def.radius)) f(i);
    });
    let r = 60;
    switch (kind) {
      case 'indraught':
        r = K.pullR;
        near(r, (i) => {
          const e = this.enemies[i];
          if (e.def.rank !== 'normal' || e.named >= 0) return;
          const d = dhypot(e.x - x, e.y - y) || 1, by = Math.min(K.pull, Math.max(0, d - e.def.radius - K.pullTo));
          e.x -= ((e.x - x) / d) * by;
          e.y -= ((e.y - y) / d) * by;
          this.clampArena(e, e.def.radius);
        });
        break;
      case 'kilnThump':
        r = K.thumpR;
        near(r, (i) => {
          const e = this.enemies[i], small = e.def.rank === 'normal' && e.named < 0;
          if (small || (e.def.rank !== 'boss' && !e.castId)) e.stunT = Math.max(e.stunT, small ? K.thump : K.thumpBig);
        });
        break;
      case 'spiltCoals': r = K.coalsR; this.addZone(x, y, r, K.coalsDps * this.dmgMult, K.coalsTime); break;
      case 'slipCoat': p.ward = Math.max(p.ward, p.maxHp * K.coat); break;
      case 'wetClay': r = K.clayR; near(r, (i) => this.slow(i, K.clay, K.clayTime)); break;
      case 'lentHeat': p.lentUntil = this.time + K.lentTime; p.lentBy = slot; break;
      case 'quickDraught': for (let k = 0; k < 3; k++) if (k !== slot) p.cds[k] = Math.max(0, p.cds[k] - K.draught); break;
      case 'fastBellows': p.bellowsUntil = this.time + K.bellowsTime; break;
      case 'liveWick':
        if (!kills) return;
        p.cds[slot] *= K.wick;
        break;
      case 'spareTaper':
        if (!spare) return;
        break;
    }
    const mine = kind === 'slipCoat' || kind === 'lentHeat' || kind === 'quickDraught' || kind === 'fastBellows' || kind === 'liveWick';
    this.trickShown(kind, mine ? p.x : x, mine ? p.y : y, p.facing, r);
  }

  /** Fast Bellows (a chest trick): how much faster the basic attack goes now. */
  private get bellows(): number {
    return (this.player.bellowsUntil ?? 0) > this.time ? 1 + CHEST_TRICK.bellows : 1;
  }

  /** Casts ability `slot` (its cost and cooldown already paid); hits that land now are pressed hits (ABILITY_IMPACT). */
  private castSlot(input: Input, slot: number): void {
    if (this.isAlt(slot)) {
      this.castAlt(input, slot);
      return;
    }
    if (this.cls === 'lumen') {
      if (slot === 0) this.radiantBurst();
      else if (slot === 1) this.glimmerStep(input);
      else if (slot === 2) this.sanctuary();
      else this.quench();
      return;
    }
    if (this.cls === 'slagbinder') {
      if (slot === 0) this.moltenPlating();
      else if (slot === 1) this.interpose(input);
      else if (slot === 2) this.coolingShell();
      else this.quench();
      return;
    }
    if (this.cls === 'bulwark') {
      if (slot === 0) this.shieldSlam();
      else if (slot === 1) this.charge();
      else if (slot === 2) this.bastion();
      else this.quench();
      return;
    }
    if (this.cls === 'duskblade') {
      if (slot === 0) this.rendingDash();
      else if (slot === 1) this.sidestep(input);
      else if (slot === 2) this.execution();
      else this.quench();
      return;
    }
    if (slot === 0) this.flameWave();
    else if (slot === 1) this.blink(input);
    else if (slot === 2) this.combustion();
    else this.quench();
  }

  private flameWave(): void {
    const p = this.player;
    const t = this.nearestEnemies(p.x, p.y, 1, 400)[0];
    const ang = t !== undefined ? datan2(this.enemies[t].y - p.y, this.enemies[t].x - p.x) : p.facing;
    const r = 230;
    const tide = this.rank('cinderTide') > 0;
    const half = tide ? Math.PI : (110 * Math.PI) / 360;
    const dmg = 50 * (1 + 0.2 * this.rank('emberCarpet')) * (1 + TREE.charWave * this.tree('char')) * this.dmgMult;
    if (tide) this.addZone(p.x, p.y, CAPSTONES_2.tideZoneR, CAPSTONES_2.tideZoneDps * this.dmgMult, CAPSTONES_2.tideZoneTime);
    const brush = this.rank('brushFire') > 0;
    if (brush) this.trickShown('brushFire', p.x, p.y, ang, r);
    this.forEachNear(p.x, p.y, r + 40, (i) => {
      const e = this.enemies[i];
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = dhypot(dx, dy) || 1;
      if (d > r + e.def.radius) return;
      if (Math.abs(angleDiff(datan2(dy, dx), ang)) > half + e.def.radius / d) return;
      if (e.def.rank === 'normal' && !e.def.stationary && !this.hasMythic('wanderersWake')) {
        e.x += (dx / d) * 60;
        e.y += (dy / d) * 60;
      }
      const wasBurning = e.burnT > 0;
      this.damageEnemy(i, dmg, true, false, this.rank('ignition') > 0);
      if (brush) this.brushFire(i, wasBurning, dmg);
    });
    const inferno = this.rank('rollingInferno');
    if (inferno > 0) {
      for (const k of [70, 140, 210]) {
        this.addZone(p.x + dcos(ang) * k, p.y + dsin(ang) * k, 34, 10 * inferno * this.dmgMult, 3);
      }
    }
    this.events.push({ type: 'ability', hero: this.acting, slot: 0, x: p.x, y: p.y, angle: ang, r });
  }

  /** Batch 16 step 5zzzzz: tells the view and the sound that the acting hero's Fusion or skill trick just played (the 'trick' event). */
  private trickShown(id: TalentId | ChestTrickKind, x: number, y: number, angle: number, r: number, echo = false): void {
    this.events.push({ type: 'trick', id, hero: this.acting, x, y, angle, r, ...(echo ? { echo: true } : {}) });
  }

  /** Brush Fire (Fusion): the wave sets its foe burning; one that was already burning bursts onto the foes around it. */
  private brushFire(i: number, wasBurning: boolean, dmg: number): void {
    const e = this.enemies[i];
    if (wasBurning) {
      const x = e.x, y = e.y, r = FUSION.burstR;
      this.forEachNear(x, y, r + 40, (j) => {
        const o = this.enemies[j];
        if (j !== i && o.alive && dist2(x, y, o.x, o.y) <= sq(r + o.def.radius)) this.damageEnemy(j, dmg * FUSION.burstK, true);
      });
      this.trickShown('brushFire', x, y, 0, r, true);
    }
    if (!e.alive) return;
    e.burnDps = Math.max(e.burnDps, FUSION.brushDps * Math.max(1, this.rank('searingBurn')) * this.dmgMult);
    e.burnT = Math.max(e.burnT, FUSION.burnTime);
    e.burnBy = this.acting;
  }

  private blink(input: Input): void {
    const p = this.player;
    const moving = dhypot(input.x, input.y) > 0.01;
    const ang = moving ? datan2(input.y, input.x) : p.facing;
    const x1 = p.x;
    const y1 = p.y;
    p.x += dcos(ang) * 170;
    p.y += dsin(ang) * 170;
    this.clampArena(p, PLAYER_RADIUS);
    p.px = p.x;
    p.py = p.y;
    p.shieldT = 0.3 + 0.6 * this.rank('flicker');
    if (this.rank('blazingSpeed') > 0) p.hasteT = 2;
    if (this.rank('ashenMantle') > 0) p.mantleUntil = this.time + CAPSTONES_2.mantleTime;
    this.addZone(x1, y1, 44, 14 * this.dmgMult, 3);
    // Wanderer's Wake: the whole path burns.
    if (this.hasMythic('wanderersWake')) {
      for (const k of [0.33, 0.67, 1]) this.addZone(x1 + (p.x - x1) * k, y1 + (p.y - y1) * k, 44, 14 * this.dmgMult, 3);
    }
    // Poker Step (Fusion): the path is stabbed through, and the Long Poker fires on the next tick from where you land.
    if (this.rank('pokerStep') > 0) {
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.alive && segDist2(e.x, e.y, x1, y1, p.x, p.y) <= sq(30 + e.def.radius)) this.damageEnemy(i, FUSION.pathDmg * this.dmgMult, true);
      }
      p.lanceT = 0;
      this.trickShown('pokerStep', x1, y1, datan2(p.y - y1, p.x - x1), dhypot(p.x - x1, p.y - y1));
    }
    this.events.push({ type: 'blink', hero: this.acting, x1, y1, x2: p.x, y2: p.y });
  }

  /** Combustion goes for the target that matters most: healers, then named foes. */
  private combustionTarget(): number {
    const p = this.player;
    const order = ['craw', 'acolyte', 'ashmaw', 'cinderBrute', 'kilnMother', 'rift'];
    let best = -1;
    let bestRank = Infinity;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive || dist2(p.x, p.y, e.x, e.y) > sq(EMBER_REACH.reach + e.def.radius)) continue;
      const r = order.indexOf(like(e.kind));
      if (r >= 0 && r < bestRank) { bestRank = r; best = i; }
    }
    return best >= 0 ? best : (this.nearestEnemies(p.x, p.y, 1, EMBER_REACH.reach)[0] ?? -1);
  }

  private combustion(): void {
    const p = this.player;
    // Banked Heart: Combustion bursts around the Emberwright instead, and wider, unless it is
    // going for a healer (the Kiln's acolytes still have to die).
    let t = this.combustionTarget();
    const banked = this.hasMythic('bankedHeart');
    if (banked && t >= 0 && like(this.enemies[t].kind) !== 'acolyte') t = -1;
    const x = t >= 0 ? this.enemies[t].x : p.x;
    const y = t >= 0 ? this.enemies[t].y : p.y;
    const r = banked ? 190 : 150;
    let kills = 0;
    // Co-op Kindling: the blast lifts nearby allies' damage for a few seconds.
    if (this.heroes.length > 1) {
      for (let k = 0; k < this.heroes.length; k++) {
        if (k === this.acting) continue;
        const ally = this.heroes[k].player;
        const long = this.rank('longKindle');
        if (ally.hp > 0 && dist2(p.x, p.y, ally.x, ally.y) <= sq(GROUP_TOOLS.kindleRadius + PARTY_CARDS.kindleRadius * long)) {
          ally.kindleUntil = this.time + GROUP_TOOLS.kindleTime + PARTY_CARDS.kindleTime * long;
        }
      }
    }
    const dmg = 240 * this.dmgMult * (1 + 0.2 * this.rank('heatSink') + 0.2 * this.rank('fastFuse'));
    this.forEachNear(x, y, r + 50, (i) => {
      const e = this.enemies[i];
      if (dist2(x, y, e.x, e.y) > sq(r + e.def.radius)) return;
      this.damageEnemy(i, dmg, true);
      if (e.alive) {
        e.burnDps = Math.max(e.burnDps, 20 * this.dmgMult);
        e.burnT = 4;
        e.burnBy = this.acting;
      } else kills++;
    });
    if (banked) this.addHeat(this.treasureNum('bankedHeart') * kills);
    const pyro = this.rank('pyroclasm');
    if (pyro > 0) this.addZone(x, y, 90, 14 * pyro * this.dmgMult, 4);
    this.events.push({ type: 'ability', hero: this.acting, slot: 2, x, y, angle: 0, r });
  }

  /**
   * Whether the acting hero's F can stop this foe's cast. An interrupt stops any. The Lumen's and Slagbinder's stun stops
   * any alone too (solo bosses are tuned for every class), but in a party a boss shrugs it off: its casts need an interrupter.
   */
  canStop(e: { interruptible: boolean; def: { rank: string }; castT?: number }): boolean {
    // Hard Casts (a tier rule): not in a cast's first TIER_RULE_TUNING.hardCastLock s (the cast bar turns blue when it can).
    if (this.hasRule('hardCasts') && (e.castT ?? 0) < TIER_RULE_TUNING.hardCastLock) return false;
    return e.interruptible && this.unlocked(3) && (this.classDef.kick || e.def.rank !== 'boss' || this.heroes.length === 1);
  }

  /**
   * Whether anyone in the party can stop this foe's casts with F: an interrupt stops any, a stun any but a boss's in a
   * party (canStop). A foe facing a party that can't skips its STOP_ONLY casts and uses its other skills (Steve, 26 Nov).
   */
  partyStops(e: { def: { rank: string } }): boolean {
    return e.def.rank === 'boss' ? this.partyKick || (this.heroes.length === 1 && this.partyF) : this.partyF;
  }

  /** The enemy the acting hero's F would stop right now (interrupt, or the Lumen's and Slagbinder's stun), or -1. */
  interruptTarget(): number {
    const p = this.player;
    // The most dangerous caster first: boss, then rare, then elite.
    const weight = { boss: 0, rare: 1, elite: 2, normal: 3 };
    let best = -1;
    let bestW = Infinity;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      // The interrupt split: a Lumen's or Slagbinder's F is a stun, and in a party a boss shrugs it off (canStop).
      if (!e.alive || !e.castId || !this.canStop(e)) continue;
      const d = dist2(p.x, p.y, e.x, e.y);
      const reach = this.classDef.interruptRange + e.def.radius;
      if (d > reach * reach) continue;
      const w = weight[e.def.rank] * 1e7 + d;
      if (w < bestW) { bestW = w; best = i; }
    }
    return best;
  }

  private quench(): void {
    const p = this.player;
    const t = this.interruptTarget();
    if (t >= 0) {
      const e = this.enemies[t];
      this.events.push({ type: 'interrupt', x: e.x, y: e.y, name: e.castName, hero: this.acting });
      this.rally(this.acting, 'quench');
      p.interrupts = (p.interrupts ?? 0) + 1;
      this.cancelCast(t);
      e.stunT = 2;
      // The opening (R5, opening.md): a Quenched cast staggers the caster.
      if (this.firstDelve && e.def.rank !== 'boss') {
        e.staggerT = FIRST_DELVE.stagger.time;
        this.events.push({ type: 'staggered', x: e.x, y: e.y, time: FIRST_DELVE.stagger.time });
      }
      // Reaching Light: Hushing a Spitter gives some of Hush back.
      if (SPITTERS.has(e.kind) && this.rank('reachingLight') > 0) p.cds[3] = Math.max(0, p.cds[3] - SITE_CARDS.hushRefund * this.rank('reachingLight'));
      // Kilnstopper: an interrupt sharpens you (2 pieces) and exposes the foe (3).
      const kb = this.setCount('kilnbreaker');
      if (kb >= 2) p.kbT = SET_TUNING.kbTime;
      if (kb >= 3) e.exposedT = SET_TUNING.kbExposedTime;
      this.events.push({ type: 'ability', hero: this.acting, slot: 3, x: e.x, y: e.y, angle: 0, r: 40 });
      if (this.cls === 'slagbinder' && this.hasMythic('clinkerCrown')) this.crownBounce(t);
      if (this.cls === 'bulwark' && this.hasMythic('tetheredShield')) {
        // Tethered Shield: the shield bounces on to two more casters, and Charge can follow it.
        p.tossId = t;
        p.tossT = this.treasureNum('tetheredShield');
        for (let k = 0; k < 2; k++) {
          const n = this.interruptTarget();
          if (n < 0) break;
          const o = this.enemies[n];
          this.events.push({ type: 'interrupt', x: o.x, y: o.y, name: o.castName, hero: this.acting });
          p.interrupts = (p.interrupts ?? 0) + 1;
          this.cancelCast(n);
          o.stunT = 2;
        }
      }
      return;
    }
    // Co-op group tools on the interrupt slot, when there's nothing to interrupt.
    if (this.heroes.length > 1 && this.cls === 'lumen' && this.purify()) return;
    if (this.heroes.length > 1 && this.cls === 'bulwark' && this.callOut()) return;
    if (this.heroes.length > 1 && this.cls === 'slagbinder' && this.clinkerBoss()) return;
    // Nothing to interrupt: only a short lockout (QUENCH_MISS_CD), so an early tap can be tried again in time.
    p.cds[3] = QUENCH_MISS_CD;
  }

  /** The ally a Lumen's Purify would cleanse: the one in range with the most Slag Grip stacks. -1 if none. */
  purifyTarget(): number {
    if (this.heroes.length === 1 || this.cls !== 'lumen') return -1;
    const p = this.player;
    let best = -1;
    let bestScore = 0;
    for (let k = 0; k < this.heroes.length; k++) {
      if (k === this.acting) continue;
      const a = this.heroPlayer(k);
      if (a.hp <= 0 || dist2(p.x, p.y, a.x, a.y) > sq(GROUP_TOOLS.purifyRange)) continue;
      const score = a.slag ?? 0;
      if (score > bestScore) {
        bestScore = score;
        best = k;
      }
    }
    return best;
  }

  /** Lumen, Purify: clears Slag Grip from one ally. False if nobody needs it. */
  private purify(): boolean {
    const k = this.purifyTarget();
    if (k < 0) return false;
    const a = this.heroPlayer(k);
    a.slag = 0;
    this.events.push({ type: 'cleanse', x: a.x, y: a.y });
    this.events.push({ type: 'ability', hero: this.acting, slot: 3, x: a.x, y: a.y, angle: 0, r: 40 });
    return true;
  }

  /** Bulwark, Called Out: Shield Toss taunts the boss when it's on someone else. False if not. */
  private callOut(): boolean {
    const b = this.bossIndex;
    if (b < 0 || !this.enemies[b].alive || !this.threat[b]) return false;
    const k = this.bossTarget;
    if (k < 0 || k === this.acting) return false;
    const e = this.enemies[b];
    const p = this.player;
    if (dist2(p.x, p.y, e.x, e.y) > sq(GROUP_TOOLS.callOutRange + e.def.radius)) return false;
    taunt(this.threat[b], this.heroes[this.acting].id);
    this.events.push({ type: 'ability', hero: this.acting, slot: 3, x: e.x, y: e.y, angle: 0, r: 40 });
    this.kinCover(k, true);
    this.broadBack(k);
    return true;
  }

  /** Broad Back (party card): taking the boss off hero k heals k. */
  private broadBack(k: number): void {
    if (k < 0 || k === this.acting || this.rank('broadBack') === 0) return;
    const a = this.heroPlayer(k);
    if (a.hp > 0) this.healAllies(a.x, a.y, 1, a.maxHp * PARTY_CARDS.broadHeal, k, false);
  }

  // ---------------------------------------------------------------- weapons

  private updateWeapons(dt: number): void {
    this.updateAlt(dt);
    this.hitSrc = 1;
    this.weaponsTick(dt);
    if (this.plantShot && !this.plantedToShoot()) this.movingShotAt[this.acting] = this.time;
    this.plantShot = false;
    this.hitSrc = 0;
    const p = this.player;
    if ((p.beatN ?? 0) > 0 && this.time - (p.beatAt ?? 0) >= AUTO_BEAT.hold) this.landBeat();
  }

  /** AUTO_BEAT: the acting hero's banked auto damage lands on its boss now, as one hit. */
  private landBeat(): void {
    const p = this.player;
    const i = p.beatI ?? -1;
    const amount = p.beatAmt ?? 0;
    const crit = !!p.beatCrit;
    p.beatN = 0;
    p.beatAmt = 0;
    p.beatCrit = false;
    const e = this.enemies[i];
    if (!e || !e.alive || e.def.rank !== 'boss' || amount <= 0) return;
    e.hp -= amount;
    if ((e.hp > 0 || (this.kmStage === 1 && e.kind === 'kilnMother')) && this.furyOn(e)) this.furyHit(i);
    e.flash = 0.08;
    this.events.push({ type: 'hit', x: e.x, y: e.y, amount, crit, hero: this.acting, kind: e.kind, foe: i });
    if (e.hp <= 0) this.killEnemy(i);
  }

  /** PLANT: true when the acting hero's basic attack may fire (melee always; ranged once it has stood still PLANT.settle s). */
  plantedToShoot(k = this.acting): boolean {
    const cls = k === this.acting ? this.cls : this.heroes[k].cls;
    if (!PLANT.classes.includes(cls)) return true;
    return (this.heroPlayer(k).standT ?? 0) >= PLANT.settle - 1e-6;
  }

  /** PLANT: the acting hero's basic attack's damage scale now (0: it can't fire). Melee: 1. */
  private shotMul(): number {
    if (!PLANT.classes.includes(this.cls)) return 1;
    return this.plantedToShoot() ? PLANT.dmg[this.cls] ?? 1 : PLANT.moving[this.cls] ?? 0;
  }

  /** The class's auto-attack (and the Sparks that fire on their own), counted as auto hits for ABILITY_IMPACT. */
  private weaponsTick(dt: number): void {
    const p = this.player;
    // Carry the ember: both hands are full, so no auto-attack (and no Spark that fires on its own).
    if (this.carrying(this.acting)) return;
    if (this.cls === 'duskblade') {
      this.updateBlades(dt);
      return;
    }
    if (this.cls === 'bulwark') {
      this.updateShield(dt);
      return;
    }
    if (this.cls === 'slagbinder') {
      this.updateSlag(dt);
      return;
    }
    if (this.cls === 'lumen') {
      this.updateLight(dt);
      return;
    }

    p.volleyT -= dt;
    // PLANT: on the move the volley waits, ready, and looses the moment the hero plants.
    if (p.volleyT <= 0 && this.shotMul() <= 0) {
      p.volleyT = 0;
      if (this.nearestEnemies(p.x, p.y, 1, EMBER_REACH.reach).length) this.movingShotAt[this.acting] = this.time;
    }
    else if (p.volleyT <= 0) {
      // No foe in reach: hold fire (ABILITY_IMPACT step), and loose the volley the moment one comes in reach.
      if (this.fireVolley()) {
        p.volleyT += this.volleyCooldown;
        if (!this.plantedToShoot()) this.movingShotAt[this.acting] = this.time;
      } else p.volleyT = 0;
    }

    const rain = this.rank('emberRain');
    if (rain > 0) {
      p.rainT -= dt;
      if (p.rainT <= 0) {
        p.rainT += 4;
        for (let i = 0; i < rain * 2; i++) {
          const target = this.randomEnemyNear(p.x, p.y, 380);
          if (target < 0) break;
          const e = this.enemies[target];
          this.addStrike(e.x, e.y, 55, 28 * this.dmgMult);
        }
      }
    }

    if (this.rank('phoenixLance') > 0) {
      p.lanceT -= dt;
      if (p.lanceT <= 0) {
        // No foe on screen: the poker waits, ready, and stabs the moment one comes in reach.
        p.lanceT = this.fireLance() ? p.lanceT + 2.5 : 0;
      }
    }

    this.updateOrbit(dt);
  }

  /** Three orbiting motes: Ring of Ash (Emberwright) or Choir of Dawn (Lumen, heals on hit). */
  private updateOrbit(dt: number): void {
    const p = this.player;
    const choir = this.rank('choirOfDawn') > 0;
    if (this.rank('ringOfAsh') > 0 || choir) {
      p.orbitAngle += 3.2 * dt;
      const r = this.orbitR;
      for (let k = 0; k < 3; k++) {
        const a = p.orbitAngle + (k * Math.PI * 2) / 3;
        const ox = p.x + dcos(a) * r;
        const oy = p.y + dsin(a) * r;
        this.forEachNear(ox, oy, 60, (i) => {
          const e = this.enemies[i];
          if (e.orbitCd > 0) return;
          if (dist2(ox, oy, e.x, e.y) <= sq(14 + e.def.radius)) {
            e.orbitCd = 0.4;
            this.damageEnemy(i, (choir ? LUMEN_CAPS.choirDamage : DEFENCE_BRANCH.ringDamage) * this.dmgMult, true);
            if (choir) this.healPlayer(1.5);
          }
        });
      }
    }
  }

  // ---------------------------------------------------------------- ability options

  /** One White Heat hit: the damage and its burn. */
  private whiteHeatHit(i: number, dmg: number): void {
    const e = this.enemies[i];
    this.damageEnemy(i, dmg, true);
    if (e.alive) {
      e.burnDps = Math.max(e.burnDps, ALT_KIT.whiteHeatBurn * this.dmgMult);
      e.burnT = Math.max(e.burnT, ALT_KIT.whiteHeatBurnTime);
      e.burnBy = this.acting;
    }
  }

  /** Casts the ability option in `slot` (ALT_OPTIONS). */
  private castAlt(input: Input, slot: number): void {
    const p = this.player;
    const id = this.altAt(slot)?.id;
    if (id === 'wideCut') {
      // Wide Cut: a full spin, every foe in reach takes the hit and a bleed. Execution's single-target answer for packs.
      const r = ALT_KIT.wideCutRadius;
      this.forEachNear(p.x, p.y, r + 40, (i) => {
        const e = this.enemies[i];
        if (dist2(p.x, p.y, e.x, e.y) > sq(r + e.def.radius)) return;
        this.damageEnemy(i, ALT_KIT.wideCutDamage * this.dmgMult, true);
        if (e.alive) {
          e.burnDps = Math.max(e.burnDps, ALT_KIT.wideCutBleed * this.bleedMult * this.dmgMult);
          e.burnT = Math.max(e.burnT, 4);
          e.burnBy = this.acting;
        }
      });
      this.events.push({ type: 'ability', alt: true, hero: this.acting, slot, x: p.x, y: p.y, angle: 0, r });
      return;
    }
    if (id === 'quicken') {
      p.quickUntil = this.time + ALT_KIT.quickenTime;
      this.events.push({ type: 'ability', alt: true, hero: this.acting, slot, x: p.x, y: p.y, angle: 0, r: 40 });
      return;
    }
    if (id === 'sunlance') {
      // Sunlance: one lance of light at the target; Radiant Burst's single-target answer. Pulse (tree) works on it.
      const t = this.bladeTarget(LUMEN_REACH.reach);
      if (t < 0) return;
      const e = this.enemies[t];
      p.facing = datan2(e.y - p.y, e.x - p.x);
      const lance = this.lances.find((l) => !l.alive);
      if (lance) Object.assign(lance, { alive: true, x1: p.x, y1: p.y, x2: e.x, y2: e.y, life: 0.25 });
      this.damageEnemy(t, ALT_KIT.sunlanceDamage * (1 + TREE.pulseBurst * this.tree('pulse')) * this.dmgMult, true);
      // Batch 16 step 5zs part 2: an aimed friend takes the heal (HEAL_AIM) in place of the most hurt.
      if (!this.aimedHeal()) {
        const ally = this.woundedAlly(this.lumenRange);
        if (ally >= 0) this.healAllies(this.heroes[ally].player.x, this.heroes[ally].player.y, 1, ALT_KIT.sunlanceHeal, ally);
        else this.healPlayer(ALT_KIT.sunlanceHeal);
      }
      this.events.push({ type: 'ability', alt: true, hero: this.acting, slot, x: e.x, y: e.y, angle: p.facing, r: 30 });
      return;
    }
    if (id === 'canopy') {
      this.sanctuary(true);
      return;
    }
    if (id === 'emberDart') {
      // Ember Dart: one dart of fire at the target and a burn; Flame Wave's single-target answer. Char (tree) works on it.
      const t = this.nearestEnemies(p.x, p.y, 1, ALT_KIT.emberDartRange)[0];
      if (t === undefined) return;
      const e = this.enemies[t];
      p.facing = datan2(e.y - p.y, e.x - p.x);
      const lance = this.lances.find((l) => !l.alive);
      if (lance) Object.assign(lance, { alive: true, x1: p.x, y1: p.y, x2: e.x, y2: e.y, life: 0.2 });
      this.damageEnemy(t, ALT_KIT.emberDartDamage * (1 + TREE.charWave * this.tree('char')) * this.dmgMult, true);
      if (e.alive) {
        e.burnDps = Math.max(e.burnDps, ALT_KIT.emberDartBurn * this.dmgMult);
        e.burnT = Math.max(e.burnT, ALT_KIT.emberDartBurnTime);
        e.burnBy = this.acting;
      }
      this.events.push({ type: 'ability', alt: true, hero: this.acting, slot, x: e.x, y: e.y, angle: p.facing, r: 30 });
      return;
    }
    if (id === 'whiteHeat') {
      // White Heat: a burst all around the Emberwright that throws the press back, and a tongue of it leaps to the
      // nearest big foe in reach (Combustion's job on elites and bosses).
      const r = ALT_KIT.whiteHeatRadius;
      const dmg = ALT_KIT.whiteHeatDamage * (1 + 0.2 * this.rank('heatSink')) * this.dmgMult;
      let big = -1;
      let bigD = sq(ALT_KIT.whiteHeatLeap);
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (!e.alive || e.def.rank === 'normal') continue;
        const d = dist2(p.x, p.y, e.x, e.y);
        if (d < bigD) { bigD = d; big = i; }
      }
      let bigHit = false;
      this.forEachNear(p.x, p.y, r + 40, (i) => {
        const e = this.enemies[i];
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const d = dhypot(dx, dy) || 1;
        if (d > r + e.def.radius) return;
        if (e.def.rank === 'normal' && !e.def.stationary) {
          e.x += (dx / d) * ALT_KIT.whiteHeatShove;
          e.y += (dy / d) * ALT_KIT.whiteHeatShove;
        }
        if (i === big) bigHit = true;
        this.whiteHeatHit(i, dmg);
      });
      if (big >= 0 && !bigHit) {
        const e = this.enemies[big];
        const lance = this.lances.find((l) => !l.alive);
        if (lance) Object.assign(lance, { alive: true, x1: p.x, y1: p.y, x2: e.x, y2: e.y, life: 0.2 });
        this.whiteHeatHit(big, dmg);
      }
      this.events.push({ type: 'ability', alt: true, hero: this.acting, slot, x: p.x, y: p.y, angle: 0, r });
      return;
    }
    if (id === 'slagSpray') {
      // Slag Spray: a cone of molten slag at the foe in reach; everything it hits turns Brittle and small foes are
      // shoved back. The splashback plates the gunner thinly, so Coat, Blast and Glaze (tree) still count.
      const t = this.bladeTarget(ALT_KIT.sprayReach + 60);
      const ang = t >= 0 ? datan2(this.enemies[t].y - p.y, this.enemies[t].x - p.x) : dhypot(input.x, input.y) > 0.01 ? datan2(input.y, input.x) : p.facing;
      p.facing = ang;
      const r = ALT_KIT.sprayReach;
      const half = (ALT_KIT.sprayHalf * Math.PI) / 180;
      this.forEachNear(p.x, p.y, r + 40, (i) => {
        const e = this.enemies[i];
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const d = dhypot(dx, dy) || 1;
        if (d > r + e.def.radius) return;
        if (Math.abs(angleDiff(datan2(dy, dx), ang)) > half + e.def.radius / d) return;
        this.damageEnemy(i, ALT_KIT.sprayDamage * this.dmgMult, true);
        if (!e.alive) return;
        this.makeBrittle(i);
        if (e.def.rank === 'normal' && !e.def.stationary) {
          e.x += (dx / d) * ALT_KIT.sprayShove;
          e.y += (dy / d) * ALT_KIT.sprayShove;
          this.clampArena(e, e.def.radius);
        }
      });
      this.plate(this.acting, this.plateAmount * ALT_KIT.sprayPlate);
      this.events.push({ type: 'ability', alt: true, hero: this.acting, slot, x: p.x, y: p.y, angle: ang, r });
      return;
    }
    if (id === 'slagMortar') {
      // Slag Mortar: a heavy shell on the nearest big foe in reach (else the nearest foe); everything where it lands
      // takes the hit and turns Brittle, and small foes are stunned. Cooling Shell's damage answer.
      let t = -1;
      let best = sq(ALT_KIT.mortarRange);
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (!e.alive || e.def.rank === 'normal') continue;
        const d = dist2(p.x, p.y, e.x, e.y);
        if (d < best) { best = d; t = i; }
      }
      if (t < 0) t = this.nearestEnemies(p.x, p.y, 1, ALT_KIT.mortarRange)[0] ?? -1;
      if (t < 0) return;
      const x = this.enemies[t].x;
      const y = this.enemies[t].y;
      const r = ALT_KIT.mortarRadius;
      this.forEachNear(x, y, r + 40, (i) => {
        const e = this.enemies[i];
        if (dist2(x, y, e.x, e.y) > sq(r + e.def.radius)) return;
        this.damageEnemy(i, ALT_KIT.mortarDamage * this.dmgMult, true);
        if (!e.alive) return;
        this.makeBrittle(i);
        if (e.def.rank === 'normal' && !e.def.stationary) e.stunT = Math.max(e.stunT, ALT_KIT.mortarStun);
      });
      this.events.push({ type: 'ability', alt: true, hero: this.acting, slot, x, y, angle: 0, r });
      return;
    }
    if (id === 'clout') {
      // Clout: one heavy blow on the foe in front that mends the Bulwark. Rim Smash's pack answer, for one big foe.
      const t = this.bladeTarget(this.sweepReach + 40);
      if (t < 0) return;
      const e = this.enemies[t];
      p.facing = datan2(e.y - p.y, e.x - p.x);
      if (this.threat.length) taunt(this.threat[t], this.heroes[this.acting].id);
      // The blow carries into foes pressed against the target (no stun on them); the mend counts everything it dealt.
      let dealt = 0;
      const sr = ALT_KIT.cloutSplashR;
      this.forEachNear(e.x, e.y, sr + 40, (i) => {
        const o = this.enemies[i];
        if (i !== t && dist2(e.x, e.y, o.x, o.y) > sq(sr + o.def.radius)) return;
        const hp0 = o.hp;
        this.damageEnemy(i, (i === t ? ALT_KIT.cloutDamage : ALT_KIT.cloutSplash) * this.dmgMult, true);
        dealt += Math.max(0, hp0 - Math.max(0, o.hp));
      });
      this.healPlayer(dealt * ALT_KIT.cloutMend);
      if (e.alive && !e.def.stationary) {
        e.stunT = Math.max(e.stunT, e.def.rank === 'normal' ? ALT_KIT.cloutStun : ALT_KIT.cloutStunBig);
        // Like Rim Smash, the blow shoves the foe back (big foes the most), so it can still steer them out of blooms.
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const d = dhypot(dx, dy) || 1;
        const push = e.def.rank === 'normal' ? 50 : e.def.rank === 'boss' ? 70 : 90;
        e.x += (dx / d) * push;
        e.y += (dy / d) * push;
        this.clampArena(e, e.def.radius);
      }
      this.events.push({ type: 'ability', alt: true, hero: this.acting, slot, x: e.x, y: e.y, angle: p.facing, r: 40 });
      return;
    }
    if (id === 'gather') {
      // Gather: drag the pack in to the shield and taunt it (big foes are taunted but not moved), and brace.
      const r = ALT_KIT.gatherRadius;
      p.gatherUntil = this.time + ALT_KIT.gatherTime;
      if (this.tree('onrush') > 0) p.onrushT = TREE.onrushTime;
      this.forEachNear(p.x, p.y, r + 40, (i) => {
        const e = this.enemies[i];
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const d = dhypot(dx, dy) || 1;
        if (d > r + e.def.radius) return;
        if (this.threat.length) taunt(this.threat[i], this.heroes[this.acting].id);
        // Big foes are not moved, but are rocked like Charge's target (Foundry 8: 21 -> 23-24 of 40 with it).
        if (!e.def.stationary && e.def.rank !== 'normal') e.stunT = Math.max(e.stunT, ALT_KIT.gatherStunBig);
        if (e.def.stationary || e.def.rank !== 'normal' || e.named >= 0) return;
        const pull = Math.max(0, d - e.def.radius - PLAYER_RADIUS - 6);
        e.x -= (dx / d) * pull;
        e.y -= (dy / d) * pull;
        this.clampArena(e, e.def.radius);
      });
      // Like Charge, it builds Resolve for Anvil Skin.
      this.addHeat(ALT_KIT.gatherResolve);
      this.events.push({ type: 'ability', alt: true, hero: this.acting, slot, x: p.x, y: p.y, angle: 0, r });
      return;
    }
    if (this.cls === 'emberwright') {
      // Ember Mantle: a fire ward that stops blows; plateBy -1 marks it as not a Slagbinder's plating.
      p.plate = p.maxHp * ALT_KIT.emberWardShare;
      p.plateAmt = p.plate;
      p.plateUntil = this.time + ALT_KIT.emberWardTime;
      p.plateBy = -1;
      this.events.push({ type: 'ability', alt: true, hero: this.acting, slot: 1, x: p.x, y: p.y, angle: 0, r: 40 });
    } else if (this.cls === 'duskblade') {
      let t = this.bladeTarget(this.swingReach + 40);
      if (t < 0) t = this.nearestEnemies(p.x, p.y, 1, 220)[0] ?? -1;
      if (t < 0) return;
      const e = this.enemies[t];
      this.damageEnemy(t, ALT_KIT.hamstringDamage * this.dmgMult, true);
      // The cut bleeds like Rending Dash's, on the one foe it strikes.
      if (e.alive) {
        e.burnDps = Math.max(e.burnDps, ALT_KIT.hamstringBleed * this.bleedMult * this.dmgMult);
        e.burnT = Math.max(e.burnT, 4);
        e.burnBy = this.acting;
      }
      const r = ALT_KIT.hamstringRadius;
      this.forEachNear(e.x, e.y, r + 40, (i) => {
        const o = this.enemies[i];
        if (i !== t && dist2(e.x, e.y, o.x, o.y) > sq(r + o.def.radius)) return;
        this.slow(i, ALT_KIT.slowNormal, ALT_KIT.hamstringTime);
      });
      this.events.push({ type: 'ability', alt: true, hero: this.acting, slot: 0, x: e.x, y: e.y, angle: 0, r });
    } else if (this.cls === 'bulwark') {
      p.cryUntil = this.time + ALT_KIT.cryTime;
      for (let k = 0; k < this.heroes.length; k++) {
        if (k === this.acting) continue;
        const a = this.heroPlayer(k);
        if (a.hp > 0 && dist2(p.x, p.y, a.x, a.y) <= sq(ALT_KIT.cryRadius)) a.cryUntil = this.time + ALT_KIT.cryTime;
      }
      this.events.push({ type: 'ability', alt: true, hero: this.acting, slot: 2, x: p.x, y: p.y, angle: 0, r: ALT_KIT.cryRadius });
    } else if (this.cls === 'lumen') {
      p.wellUntil = this.time + ALT_KIT.wellTime;
      p.wellX = p.x;
      p.wellY = p.y;
      this.events.push({ type: 'ability', alt: true, hero: this.acting, slot: 1, x: p.x, y: p.y, angle: 0, r: ALT_KIT.wellRadius });
    } else if (this.cls === 'slagbinder') {
      const t = this.bladeTarget(ALT_KIT.pitRange);
      const ang = dhypot(input.x, input.y) > 0.01 ? datan2(input.y, input.x) : p.facing;
      const x = t >= 0 ? this.enemies[t].x : p.x + dcos(ang) * 120;
      const y = t >= 0 ? this.enemies[t].y : p.y + dsin(ang) * 120;
      p.pitUntil = this.time + ALT_KIT.pitTime;
      p.pitX = x;
      p.pitY = y;
      this.addZone(x, y, ALT_KIT.pitRadius, ALT_KIT.pitDps * this.dmgMult, ALT_KIT.pitTime);
      this.events.push({ type: 'ability', alt: true, hero: this.acting, slot: 1, x, y, angle: 0, r: ALT_KIT.pitRadius });
    }
  }

  /** Slows foe i: `mult` for normal foes, at most ALT_KIT.slowBig for bosses, elites and named foes. */
  private slow(i: number, mult: number, time: number): void {
    const e = this.enemies[i];
    if (!e.alive || e.def.stationary) return;
    const m = e.def.rank === 'normal' && e.named < 0 ? mult : Math.min(mult, ALT_KIT.slowBig);
    e.slowMult = Math.max((e.slowUntil ?? 0) > this.time ? e.slowMult ?? 0 : 0, m);
    e.slowUntil = Math.max(e.slowUntil ?? 0, this.time + time);
  }

  /** Per-tick upkeep of the ability options: Muster's solo mend, Glow Pool, Cinder Sump's slow. */
  private updateAlt(dt: number): void {
    const p = this.player;
    if (!p.alts?.length) return;
    // Ember Mantle runs out (Slagbinder plating is cleared in updatePlates).
    if (p.plateBy === -1 && p.plateUntil !== undefined && (this.time >= p.plateUntil || (p.plate ?? 0) <= 0.01)) {
      p.plateUntil = undefined;
      p.plate = 0;
      p.plateAmt = 0;
      p.plateBy = undefined;
    }
    if (this.cls === 'bulwark' && this.heroes.length === 1 && (p.cryUntil ?? -1) > this.time) {
      this.healPlayer((p.maxHp * ALT_KIT.cryHeal * dt) / ALT_KIT.cryTime);
    }
    if (this.cls === 'lumen' && (p.wellUntil ?? -1) > this.time) {
      // Pulses twice a second, so heal events stay readable.
      p.wellT = (p.wellT ?? 0) + dt;
      if (p.wellT < 0.5) return;
      dt = p.wellT;
      p.wellT = 0;
      const x = p.wellX ?? p.x;
      const y = p.wellY ?? p.y;
      const r = ALT_KIT.wellRadius;
      if (dist2(p.x, p.y, x, y) <= r * r) this.healPlayer(ALT_KIT.wellHeal * dt);
      // Never clears Slag Grip or Ladle Burn (design: that stays Purify's and real heals' job).
      this.healAllies(x, y, r, ALT_KIT.wellHeal * dt, -1, false);
    }
    if (this.cls === 'slagbinder' && (p.pitUntil ?? -1) > this.time) {
      const x = p.pitX ?? p.x;
      const y = p.pitY ?? p.y;
      const r = ALT_KIT.pitRadius;
      this.forEachNear(x, y, r + 40, (i) => {
        const e = this.enemies[i];
        if (dist2(x, y, e.x, e.y) <= sq(r + e.def.radius)) this.slow(i, ALT_KIT.pitSlowNormal, 0.3);
      });
    }
  }

  // ---------------------------------------------------------------- slagbinder

  /** How long Brittle lasts from this hero. */
  private get brittleTime(): number {
    return (SLAG_KIT.brittleTime + 2 * this.rank('brittleMind') + TREE.flawTime * this.tree('flaw')) * (this.hasMythic('clinkerCrown') ? this.treasureNum('clinkerCrown') : 1);
  }

  private makeBrittle(i: number): void {
    const e = this.enemies[i];
    if (!e || !e.alive) return;
    const fresh = (e.brittleUntil ?? 0) <= this.time;
    e.brittleUntil = Math.max(e.brittleUntil ?? 0, this.time + this.brittleTime);
    if (fresh) this.events.push({ type: 'brittle', x: e.x, y: e.y });
  }

  /** Whether a Slagbinder's Cooling Shell covers this hero (its own, or in a party one close by). */
  private shellCovers(q: Player): boolean {
    for (let k = 0; k < this.heroes.length; k++) {
      const h = this.heroPlayer(k);
      if ((h.shellUntil ?? -1) <= this.time || h.hp <= 0) continue;
      const r = SLAG_KIT.shellRadius + PARTY_CARDS.shellRadius * (this.heroes[k].talents.wideShell ?? 0);
      if (h === q || dist2(h.x, h.y, q.x, q.y) <= r * r) return true;
    }
    return false;
  }

  /** Lays plating worth `amount` on hero k, poured by the acting Slagbinder. */
  private plate(k: number, amount: number): void {
    const q = this.heroPlayer(k);
    if (q.hp <= 0) return;
    if (k !== this.acting) amount *= SLAG_KIT.allyPlate;
    // A fresh coat replaces the old one, so it never stacks past one plating.
    q.plate = amount;
    q.plateAmt = amount;
    q.plateUntil = this.time + SLAG_KIT.plateTime + this.rank('deepCoat');
    q.plateBy = this.acting;
    this.events.push({ type: 'plate', x: q.x, y: q.y, hero: k });
  }

  /** Plating that broke or ran out bursts around its wearer. */
  private updatePlates(): void {
    for (let k = 0; k < this.heroes.length; k++) {
      const q = this.heroPlayer(k);
      if (q.plateUntil === undefined || q.plateBy !== this.acting) continue;
      const broken = (q.plate ?? 0) <= 0.01;
      const done = this.time >= q.plateUntil;
      if (!broken && !done) continue;
      if (!broken && this.rank('everMolten') > 0) this.addHeat(SLAG_KIT.everMoltenRefund);
      // Your own plating that runs out unspent melts back into you (allies' plating doesn't).
      if (k === this.acting && (q.plate ?? 0) > 0) this.healPlayer((q.plate ?? 0) * SLAG_KIT.plateMend);
      q.plateUntil = undefined;
      q.plate = 0;
      q.plateAmt = 0;
      const r = (SLAG_KIT.plateBurstR + 15 * this.rank('wideSpatter')) * (this.hasMythic('moltenCore') ? 1.5 : 1);
      const dmg = SLAG_KIT.plateBurst * (1 + 0.3 * this.rank('searingShell') + 0.1 * this.rank('wideSpatter') + TREE.blastBurst * this.tree('blast')) * this.dmgMult;
      this.forEachNear(q.x, q.y, r + 40, (i) => {
        const e = this.enemies[i];
        if (dist2(q.x, q.y, e.x, e.y) <= sq(r + e.def.radius)) this.damageEnemy(i, dmg, true);
      });
      this.events.push({ type: 'explode', x: q.x, y: q.y, r });
    }
  }

  private get plateAmount(): number {
    const p = this.player;
    return p.maxHp * SLAG_KIT.plateShare * (1 + 0.2 * this.rank('thickPour') + 0.1 * this.rank('deepCoat') + TREE.coatPlate * this.tree('coat')) * (p.stance === 'anvil' ? SLAG_KIT.anvilPlate : 1);
  }

  /** The most hurt living ally (not the acting hero) within r, or -1. */
  private hurtAlly(r: number, skip = -1): number {
    const p = this.player;
    let best = -1;
    let bestShare = 2;
    for (let k = 0; k < this.heroes.length; k++) {
      if (k === this.acting || k === skip) continue;
      const a = this.heroPlayer(k);
      if (a.hp <= 0 || dist2(p.x, p.y, a.x, a.y) > r * r) continue;
      const share = a.hp / a.maxHp;
      if (share < bestShare) { bestShare = share; best = k; }
    }
    return best;
  }

  /** Molten Plating: on yourself solo; in a party, on the most hurt hero in reach (you included). */
  private moltenPlating(): void {
    const p = this.player;
    const amt = this.plateAmount;
    const twin = this.rank('twinPour') > 0;
    // Hot Coat (Fusion): putting on Molten Plating fires the cannon at once, fully charged (a gunner's shot).
    if (this.gunner && this.rank('hotCoat') > 0 && this.chargedShot(1, false)) this.trickShown('hotCoat', p.x, p.y, p.facing, SLAG_KIT.cannonRange);
    if (this.heroes.length === 1) {
      this.plate(this.acting, amt * (twin ? 1.5 : 1));
      return;
    }
    const wounded = this.woundedAlly(SLAG_KIT.plateRange);
    const first = wounded >= 0 ? wounded : this.acting;
    this.plate(first, amt);
    if (first !== this.acting && this.hasMythic('moltenCore')) this.plate(this.acting, amt * this.treasureNum('moltenCore'));
    if (twin) {
      // The second coat goes to whoever is next most hurt, you included.
      let second = -1;
      let share = 2;
      for (let k = 0; k < this.heroes.length; k++) {
        const q = this.heroPlayer(k);
        if (k === first || q.hp <= 0 || dist2(p.x, p.y, q.x, q.y) > sq(SLAG_KIT.plateRange)) continue;
        if (q.hp / q.maxHp < share) { share = q.hp / q.maxHp; second = k; }
      }
      if (second >= 0 && !(second === this.acting && first !== this.acting && this.hasMythic('moltenCore'))) this.plate(second, amt);
    }
  }

  /** Interpose: leap to the most hurt ally and cover them; solo (or no one to cover), a short leap. */
  private interpose(input: Input): void {
    const p = this.player;
    const x1 = p.x;
    const y1 = p.y;
    // The gunner's Recoil is always the self leap: it has no one to cover.
    const ally = this.heroes.length > 1 && !this.gunner ? this.hurtAlly(SLAG_KIT.interposeRange) : -1;
    if (ally >= 0) {
      const a = this.heroPlayer(ally);
      const dx = a.x - p.x;
      const dy = a.y - p.y;
      const d = dhypot(dx, dy) || 1;
      const go = Math.max(0, d - 40);
      p.x += (dx / d) * go;
      p.y += (dy / d) * go;
      a.interposeUntil = this.time + SLAG_KIT.interposeTime + (p.stance === 'anvil' ? 0 : SLAG_KIT.bellowsInterpose) + PARTY_CARDS.standTime * this.rank('longStand');
      a.interposeBy = this.acting;
    } else {
      let ang: number;
      if (dhypot(input.x, input.y) > 0.01) ang = datan2(input.y, input.x);
      else {
        const n = this.nearestEnemies(p.x, p.y, 1, 300)[0];
        ang = n !== undefined ? datan2(p.y - this.enemies[n].y, p.x - this.enemies[n].x) : p.facing + Math.PI;
      }
      p.x += dcos(ang) * SLAG_KIT.interposeLeap;
      p.y += dsin(ang) * SLAG_KIT.interposeLeap;
    }
    this.clampArena(p, PLAYER_RADIUS);
    p.px = p.x;
    p.py = p.y;
    p.shieldT = Math.max(p.shieldT, 0.4);
    // Landing: small foes are shoved aside.
    this.forEachNear(p.x, p.y, 90 + 40, (i) => {
      const e = this.enemies[i];
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = dhypot(dx, dy) || 1;
      if (d > 90 + e.def.radius || e.def.rank !== 'normal' || e.def.stationary) return;
      e.x += (dx / d) * 60;
      e.y += (dy / d) * 60;
    });
    // Slag Tide: a wave breaks where the leap began, on the foes being left behind (covering an ally: where it lands).
    if (this.rank('slagTide') > 0) {
      const wx = ally >= 0 ? p.x : x1;
      const wy = ally >= 0 ? p.y : y1;
      const r = SLAG_KIT.tideRadius;
      this.forEachNear(wx, wy, r + 40, (i) => {
        const e = this.enemies[i];
        if (dist2(wx, wy, e.x, e.y) > sq(r + e.def.radius)) return;
        this.damageEnemy(i, SLAG_KIT.tideDamage * this.dmgMult, true);
        if (e.alive && !e.def.stationary) e.stunT = Math.max(e.stunT, SLAG_KIT.tideStun);
      });
      this.events.push({ type: 'explode', x: wx, y: wy, r });
    }
    this.events.push({ type: 'dash', hero: this.acting, x1, y1, x2: p.x, y2: p.y, dodge: true });
  }

  /** Cooling Shell: the Slagbinder hardens; in a party it covers heroes close by. */
  private coolingShell(): void {
    const p = this.player;
    p.shellUntil = this.time + SLAG_KIT.shellTime + this.rank('hardened') + (p.stance === 'anvil' ? SLAG_KIT.anvilShell : 0);
    this.events.push({ type: 'ability', hero: this.acting, slot: 2, x: p.x, y: p.y, angle: 0, r: this.heroes.length > 1 ? SLAG_KIT.shellRadius + PARTY_CARDS.shellRadius * this.rank('wideShell') : 50 });
  }

  /** Co-op Clinker with nothing to interrupt: the boss goes Brittle, and an Anvil takes it back. */
  private clinkerBoss(): boolean {
    const b = this.bossIndex;
    if (b < 0 || !this.enemies[b].alive) return false;
    const e = this.enemies[b];
    const p = this.player;
    if (dist2(p.x, p.y, e.x, e.y) > sq(this.classDef.interruptRange + e.def.radius)) return false;
    this.makeBrittle(b);
    if (p.stance === 'anvil' && this.threat[b]) taunt(this.threat[b], this.heroes[this.acting].id);
    this.damageEnemy(b, 30 * this.dmgMult, true);
    if (this.hasMythic('clinkerCrown')) this.crownBounce(b);
    this.events.push({ type: 'ability', hero: this.acting, slot: 3, x: e.x, y: e.y, angle: 0, r: 40 });
    return true;
  }

  /** Clinker Crown: the clinker bounces on to the nearest other foe and cracks it. */
  private crownBounce(from: number): void {
    const n = this.nearInReach(from, 1, 300, SLAG_KIT.lobRange)[0];
    if (n === undefined) return;
    this.damageEnemy(n, 30 * this.dmgMult, true);
    this.makeBrittle(n);
  }

  /** Slag Lob, the basic attack: a glob on the nearest foe that splashes around it. Also ticks plating. */
  private updateSlag(dt: number): void {
    const p = this.player;
    this.updatePlates();
    p.volleyT -= dt;
    // Charged shot: the cannon holds its fire while it charges.
    if (this.gunner && (p.holdSlot ?? -1) === 0) {
      p.volleyT = Math.max(0, p.volleyT);
      return;
    }
    if (p.volleyT > 0) return;
    const range = this.gunner ? SLAG_KIT.cannonRange : SLAG_KIT.lobRange;
    let t = this.bladeTarget(range);
    if (t < 0) {
      p.volleyT = 0;
      return;
    }
    // PLANT: the lob (or cannon) waits for the hero to stand still.
    if (this.shotMul() <= 0) {
      p.volleyT = 0;
      this.movingShotAt[this.acting] = this.time;
      return;
    }
    if (this.bossIndex >= 0) {
      const boss = this.enemies[this.bossIndex];
      if (boss.alive && boss.def.rank === 'boss' && dist2(p.x, p.y, boss.x, boss.y) < sq(range + boss.def.radius)) t = this.bossIndex;
      if (this.crawIn(range) >= 0) t = this.crawIn(range);
      // As with Sunmote: an acolyte healing a wounded boss is struck first.
      if (boss.alive && boss.hp < boss.maxHp) {
        let best = sq(range + 40);
        for (let i = 0; i < this.enemies.length; i++) {
          const e = this.enemies[i];
          if (!e.alive || e.kind !== 'acolyte' || e.aux2 !== this.bossIndex) continue;
          const d2 = dist2(p.x, p.y, e.x, e.y);
          if (d2 < best) { best = d2; t = i; }
        }
      }
    }
    p.volleyT += (this.gunner ? SLAG_KIT.cannonEvery : SLAG_KIT.lobEvery) / this.loadout.hasteMult / this.bellows / (1 + 0.1 * this.rank('fastLadle')) / (1 + TREE.reloadHaste * this.tree('reload'));
    if (p.volleyT < 0) p.volleyT = 0;
    p.lobs = (p.lobs ?? 0) + 1;
    // PLANT: from here to the end of the step it is the basic attack (updateWeapons clears it).
    this.plantShot = true;
    this.plantMul = this.shotMul();
    if (this.gunner) {
      // The gunner: one heavy Cannon shot. Cinder Hail's every-4th volley adds a splashing lob at the target; Shatterpoint still makes it Brittle.
      this.cannon(t);
      if (this.rank('shatterpoint') > 0 && p.lobs % SLAG_KIT.hailEvery === 0 && this.enemies[t].alive) this.makeBrittle(t);
      if (this.rank('cinderHail') > 0 && p.lobs % SLAG_KIT.hailEvery === 0 && this.enemies[t].alive) this.lob(t);
      return;
    }
    const hail = this.rank('cinderHail') > 0 && p.lobs % SLAG_KIT.hailEvery === 0;
    this.lob(t);
    if (this.rank('shatterpoint') > 0 && p.lobs % SLAG_KIT.hailEvery === 0) this.makeBrittle(t);
    if (hail) {
      for (const j of this.nearInReach(t, 2, 220, range)) if (this.enemies[j].alive) this.lob(j);
      if (this.enemies[t].alive) this.lob(t);
    }
  }

  /**
   * Cannon (the gunner's basic attack): a slow heavy shot at `t` that carries on in a straight line to cannonRange,
   * hitting every foe it passes through for cannonPierce of its damage. Heavy Lob, Shatterpoint and Clinging Slag apply.
   */
  private cannon(t: number, k = 1, pierce: number = SLAG_KIT.cannonPierce, shatter = false, crack = false): void {
    const p = this.player;
    const e = this.enemies[t];
    const ang = datan2(e.y - p.y, e.x - p.x);
    p.facing = ang;
    const hits: number[] = [t];
    const ux = dcos(ang);
    const uy = dsin(ang);
    const L = SLAG_KIT.cannonRange;
    this.events.push({ type: 'cannon', x1: p.x, y1: p.y, x2: p.x + ux * L, y2: p.y + uy * L });
    const brittle = (e.brittleUntil ?? 0) > this.time;
    const mult = (1 + 0.3 * this.rank('heavyLob')) * (brittle && this.rank('shatterpoint') > 0 ? SLAG_KIT.shatterMult : 1);
    const base = SLAG_KIT.cannonDamage * (1 + TREE.boreCannon * this.tree('bore')) * this.dmgMult;
    const dmg = base * mult * k;
    this.damageEnemy(t, dmg, true);
    this.addHeat(SLAG_KIT.cannonSlag + 3 * this.rank('denseGlob') + (brittle && this.hasWeaponFx('temperedLob') ? this.treasureNum('temperedLob') : 0));
    if (e.alive && this.hasWeaponFx('clingingSlag')) {
      e.burnDps = Math.max(e.burnDps, this.treasureNum('clingingSlag') * this.dmgMult);
      e.burnT = Math.max(e.burnT, 2);
      e.burnBy = this.acting;
    }
    // The shot carries on through the line: everything else it passes takes part of the hit.
    const mx = p.x + ux * L * 0.5;
    const my = p.y + uy * L * 0.5;
    this.forEachNear(mx, my, L * 0.5 + 60, (j) => {
      if (j === t) return;
      const o = this.enemies[j];
      const along = (o.x - p.x) * ux + (o.y - p.y) * uy;
      if (along < 0 || along > L) return;
      const off = Math.abs((o.x - p.x) * uy - (o.y - p.y) * ux);
      if (off <= SLAG_KIT.cannonWidth + o.def.radius) {
        hits.push(j);
        this.damageEnemy(j, dmg * pierce, false, true);
      }
    });
    // A full charged shot shatters every Brittle foe it went through.
    if (shatter) for (const j of hits) {
      const o = this.enemies[j];
      if ((o.brittleUntil ?? 0) <= this.time) continue;
      o.brittleUntil = 0;
      const sx = o.x, sy = o.y;
      this.forEachNear(sx, sy, CHARGE.shatterR + 60, (m) => {
        const q = this.enemies[m];
        if (q.alive && dist2(sx, sy, q.x, q.y) <= sq(CHARGE.shatterR + q.def.radius)) this.damageEnemy(m, base * CHARGE.shatter, false, true);
      });
      this.events.push({ type: 'shatter', x: sx, y: sy, hero: this.acting });
    }
    // Crack Line (Fusion): a well-charged shot leaves everything it went through Brittle (after any shatter).
    if (crack) for (const j of hits) this.makeBrittle(j);
  }

  /** Charged shot (CHARGE): the gunner releases Q, charged `c` (0-1), at its target (the boss first, as its cannon does). False with nothing to shoot at. */
  private chargedShot(c: number, reload = true): boolean {
    const p = this.player;
    let t = this.bladeTarget(SLAG_KIT.cannonRange);
    if (this.bossIndex >= 0) {
      const boss = this.enemies[this.bossIndex];
      if (boss.alive && boss.def.rank === 'boss' && dist2(p.x, p.y, boss.x, boss.y) < sq(SLAG_KIT.cannonRange + boss.def.radius)) t = this.bossIndex;
    }
    if (t < 0) return false;
    const e = this.enemies[t];
    const ang = datan2(e.y - p.y, e.x - p.x);
    const L = SLAG_KIT.cannonRange;
    const crack = c >= FUSION.crackCharge && this.rank('crackLine') > 0;
    this.events.push({ type: 'chargedShot', x1: p.x, y1: p.y, x2: p.x + dcos(ang) * L, y2: p.y + dsin(ang) * L, c, hero: this.acting });
    this.cannon(t, 1 + (CHARGE.mult - 1) * c, SLAG_KIT.cannonPierce + (1 - SLAG_KIT.cannonPierce) * c, c >= 1, crack);
    if (crack) this.trickShown('crackLine', p.x, p.y, ang, L);
    this.addHeat(CHARGE.slag * c);
    // The next plain shot comes a full reload later (not after Hot Coat's free shot: the cannon keeps its rhythm).
    if (reload) p.volleyT = Math.max(p.volleyT, SLAG_KIT.cannonEvery / this.loadout.hasteMult / this.bellows);
    return true;
  }

  private lob(t: number): void {
    const p = this.player;
    const e = this.enemies[t];
    p.facing = datan2(e.y - p.y, e.x - p.x);
    this.events.push({ type: 'lob', x1: p.x, y1: p.y, x2: e.x, y2: e.y });
    const brittle = (e.brittleUntil ?? 0) > this.time;
    const mult = (1 + 0.3 * this.rank('heavyLob')) * (brittle && this.rank('shatterpoint') > 0 ? SLAG_KIT.shatterMult : 1);
    this.damageEnemy(t, SLAG_KIT.lobDamage * mult * this.dmgMult, true);
    this.addHeat(SLAG_KIT.lobSlag + 3 * this.rank('denseGlob') + (brittle && this.hasWeaponFx('temperedLob') ? this.treasureNum('temperedLob') : 0));
    if (e.alive && this.hasWeaponFx('clingingSlag')) {
      e.burnDps = Math.max(e.burnDps, this.treasureNum('clingingSlag') * this.dmgMult);
      e.burnT = Math.max(e.burnT, 2);
      e.burnBy = this.acting;
    }
    const r = SLAG_KIT.lobSplashR + 15 * this.rank('shrapnel');
    const splash = SLAG_KIT.lobSplash * (1 + 0.3 * this.rank('shrapnel')) * mult * this.dmgMult;
    this.forEachNear(e.x, e.y, r + 40, (j) => {
      if (j === t) return;
      const o = this.enemies[j];
      if (dist2(e.x, e.y, o.x, o.y) <= sq(r + o.def.radius)) this.damageEnemy(j, splash, false, true);
    });
  }

  // ---------------------------------------------------------------- lumen

  /** Heals the hero. For the Lumen, overhealing is stored as Brilliance, which powers its damage. */
  /** Healing an enemy receives: Open Wounds halves it. */
  private healTakenMult(e: Enemy): number {
    return e.woundT > 0 ? 0.5 : 1;
  }

  /** Lumen: Lantern Heart raises the Brilliance cap. */
  get maxBrilliance(): number {
    return LUMEN_MAX_BRILLIANCE + 30 * this.rank('lanternHeart');
  }
  /** Lumen: how far her heals reach a friend (Long Note stretches it). Her attacks stop at LUMEN_REACH. */
  get lumenRange(): number {
    return LUMEN_RANGE + 40 * this.rank('longNote');
  }

  /** Warming Pan (a Relic): every heal on its carrier but the pan's own lands at RELIC.panHeal. */
  private panHeal(p: Player): number {
    return p.relic === 'warmingPan' ? RELIC.panHeal : 1;
  }

  healPlayer(amount: number): number {
    const p = this.player;
    amount *= this.panHeal(p);
    if (this.cls === 'lumen') amount *= (1 + 0.1 * this.rank('lampglowCare')) * (1 + TREE.tendHeal * this.tree('tend'));
    const eff = Math.max(0, Math.min(p.maxHp - p.hp, amount));
    p.hp += eff;
    // Co-op: effective healing draws threat, split across the living enemies.
    if (this.threat.length && eff > 0) healThreat(this.threat.filter((_, i) => this.enemies[i].alive), this.heroes[this.acting].id, eff);
    if (this.cls === 'lumen') {
      const over = amount - eff;
      if (over > 0) p.brilliance = Math.min(this.maxBrilliance, p.brilliance + over * (1 + 0.3 * this.rank('kindledLight')));
    }
    return eff;
  }

  /**
   * Co-op: heals every other living hero within `r` of (x, y). Effective healing draws
   * threat for the healer, like self-healing; the Lumen banks overheal as Brilliance.
   * `only` limits it to one hero. Solo it does nothing.
   */
  healAllies(x: number, y: number, r: number, amount: number, only = -1, cleanse = true): number {
    if (this.heroes.length === 1) return 0;
    const p = this.player;
    if (this.cls === 'lumen') amount *= (1 + 0.1 * this.rank('lampglowCare')) * (1 + TREE.tendHeal * this.tree('tend'));
    let total = 0;
    let over = 0;
    const tank = this.rank('frontMend') > 0 ? this.bossTarget : -1;
    for (let k = 0; k < this.heroes.length; k++) {
      if (k === this.acting || (only >= 0 && k !== only)) continue;
      const a = this.heroes[k].player;
      if (a.hp <= 0 || dist2(x, y, a.x, a.y) > r * r) continue;
      // Front Mend (party card): heals on the hero the boss is attacking land stronger.
      const amt = (k === tank ? amount * (1 + PARTY_CARDS.frontMend * this.rank('frontMend')) : amount) * this.panHeal(a);
      const eff = Math.max(0, Math.min(a.maxHp - a.hp, amt));
      a.hp += eff;
      total += eff;
      // Slag Grip: only another hero's heal can loosen it.
      if (cleanse && amount > 0 && (a.slag ?? 0) > 0) {
        a.slag = 0;
        this.events.push({ type: 'cleanse', x: a.x, y: a.y });
      }
      over += amt - eff;
      if (eff > 0) {
        this.events.push({ type: 'heal', x: a.x, y: a.y, amount: eff, to: k, ...(eff < a.maxHp * HEAL_SMALL ? { small: true as const } : {}), ...(this.aiming ? { aim: true as const } : {}) });
        this.kinCover(k);
      }
    }
    if (this.threat.length && total > 0) healThreat(this.threat.filter((_, i) => this.enemies[i].alive), this.heroes[this.acting].id, total);
    if (total > 0) {
      p.healsGiven = (p.healsGiven ?? 0) + 1;
      p.healDone = (p.healDone ?? 0) + total;
    }
    if (this.cls === 'lumen' && over > 0) p.brilliance = Math.min(this.maxBrilliance, p.brilliance + over * (1 + 0.3 * this.rank('kindledLight')));
    return total;
  }

  /** Batch 16 step 5zs part 2: aims the acting Lumen's next heal at hero `k` (HEAL_AIM); anything else takes the aim off. */
  setHealAim(k: number): void {
    const p = this.player;
    const ok = this.cls === 'lumen' && Number.isInteger(k) && k >= 0 && k < this.heroes.length && k !== this.acting && this.heroPlayer(k).hp > 0;
    p.healAim = ok ? k : undefined;
  }

  /**
   * The acting Lumen's aimed friend (HEAL_AIM) when they are hurt and within `r`, else -1. A friend who went down takes
   * the aim off.
   */
  private aimedAlly(r: number): number {
    const p = this.player;
    const k = p.healAim;
    if (k === undefined) return -1;
    const a = this.heroPlayer(k);
    if (a.hp <= 0) {
      p.healAim = undefined;
      return -1;
    }
    return a.hp < a.maxHp && dist2(p.x, p.y, a.x, a.y) <= r * r ? k : -1;
  }

  /** Batch 16 step 5zy: true while the aimed heal (HEAL_AIM) lands, so its heal event says so. */
  private aiming = false;

  /** The aimed heal (HEAL_AIM): a bolt of light to the aimed friend in reach that heals `share` of their health; spends the aim. */
  private aimedHeal(): boolean {
    const p = this.player;
    const k = this.aimedAlly(this.lumenRange);
    if (k < 0) {
      // Batch 16 step 5zzk (5zze co-op duo: the burst fired, the row stayed aimed and nothing said why).
      if (p.healAim !== undefined) this.events.push({ type: 'aimMiss', by: this.acting, hero: p.healAim, full: this.heroPlayer(p.healAim).hp >= this.heroPlayer(p.healAim).maxHp });
      return false;
    }
    const a = this.heroPlayer(k);
    this.player.healAim = undefined;
    this.aiming = true;
    const hurt = a.hp < a.maxHp * FILL_LEAD.healUnder;
    const healed = this.healAllies(a.x, a.y, 1, a.maxHp * HEAL_AIM.share, k);
    this.aiming = false;
    this.events.push({ type: 'aimHeal', hero: k, x1: p.x, y1: p.y, x2: a.x, y2: a.y, amount: healed });
    if (hurt) this.rally(this.acting, 'heal');
    return true;
  }

  /** Co-op: the living hero within `r` with the lowest share of health, or -1 when that's the acting hero. */
  private woundedAlly(r: number): number {
    if (this.heroes.length === 1) return -1;
    const p = this.player;
    let best = -1;
    let bestShare = p.hp / p.maxHp;
    for (let k = 0; k < this.heroes.length; k++) {
      if (k === this.acting) continue;
      const a = this.heroes[k].player;
      if (a.hp <= 0 || dist2(p.x, p.y, a.x, a.y) > r * r) continue;
      const share = a.hp / a.maxHp;
      if (share < bestShare) { bestShare = share; best = k; }
    }
    return best;
  }

  get moteCooldown(): number {
    return (0.7 * dpow(0.88, this.rank('hastedHymn'))) / this.loadout.hasteMult / this.bellows / (1 + TREE.liltHaste * this.tree('lilt'));
  }
  get burstRadius(): number {
    return (140 + 40 * this.rank('sunflare')) * (this.hasMythic('eclipseGlass') ? 1.1 : 1);
  }
  get sanctuaryRadius(): number {
    return 150;
  }

  private updateLight(dt: number): void {
    const p = this.player;
    // Sanctuary: hallowed ground that heals the Lumen and burns foes, in half-second pulses.
    if (p.sanctT > 0) {
      p.sanctT -= dt;
      if (this.rank('lingeringSanctuary') > 0 && !this.hasMythic('anchoredDawn')) {
        p.sanctX = p.x;
        p.sanctY = p.y;
      }
      p.sanctTick -= dt;
      if (p.sanctTick <= 0) {
        p.sanctTick += 0.5;
        const r = this.sanctuaryRadius;
        if (p.canopy) {
          // Canopy: no heal; every hero under it takes less until the next pulse.
          for (let k = 0; k < this.heroes.length; k++) {
            const a = k === this.acting ? p : this.heroes[k].player;
            if (a.hp > 0 && dist2(a.x, a.y, p.sanctX, p.sanctY) <= r * r) a.canopyUntil = this.time + 0.6;
          }
        } else {
          if (dist2(p.x, p.y, p.sanctX, p.sanctY) <= r * r) this.healPlayer(2);
          this.healAllies(p.sanctX, p.sanctY, r, 2);
        }
        const burn = p.canopy ? ALT_KIT.canopyBurn : 1;
        this.forEachNear(p.sanctX, p.sanctY, r + 40, (i) => {
          const e = this.enemies[i];
          if (dist2(p.sanctX, p.sanctY, e.x, e.y) <= sq(r + e.def.radius)) this.damageEnemy(i, 10 * burn * (1 + 0.5 * this.rank('hallowedEmbers')) * (1 + TREE.verseBurn * this.tree('verse')) * this.dmgMult, false, true);
        });
      }
    }
    if (p.poolT > 0) {
      p.poolT -= dt;
      if (dist2(p.x, p.y, p.poolX, p.poolY) <= 70 * 70) this.healPlayer(5 * this.rank('blessedGround') * dt);
      this.healAllies(p.poolX, p.poolY, 70, 5 * this.rank('blessedGround') * dt);
    }
    if (this.rank('noon') > 0) {
      p.noonT -= dt;
      if (p.noonT <= 0) {
        p.noonT = LUMEN_CAPS.noonEvery;
        if (this.bladeTarget(LUMEN_REACH.reach) >= 0) this.sunbeam();
      }
    }
    this.updateOrbit(dt);
    p.volleyT -= dt;
    if (p.volleyT > 0) return;
    let t = this.bladeTarget(LUMEN_REACH.reach);
    if (t < 0) {
      p.volleyT = 0;
      return;
    }
    // PLANT: Sunmote waits for the hero to stand still.
    if (this.shotMul() <= 0) {
      p.volleyT = 0;
      this.movingShotAt[this.acting] = this.time;
      return;
    }
    // Bosses pull focus, as they do for the Emberwright's orbs.
    if (this.bossIndex >= 0) {
      const boss = this.enemies[this.bossIndex];
      if (boss.alive && boss.def.rank === 'boss' && !(this.kmStage === 2 && boss.kind === 'kilnMother') && dist2(p.x, p.y, boss.x, boss.y) < sq(LUMEN_REACH.reach + boss.def.radius)) t = this.bossIndex;
      if (this.crawIn(LUMEN_REACH.reach) >= 0) t = this.crawIn(LUMEN_REACH.reach);
    }
    // Sunmote is a single bolt with no spread, so unlike orbs or swings it never touches the
    // acolytes on its own: light seeks out an acolyte that is healing a wounded boss first.
    if (this.bossIndex >= 0) {
      const boss = this.enemies[this.bossIndex];
      if (boss.alive && boss.hp < boss.maxHp) {
        let best = sq(LUMEN_REACH.reach);
        for (let i = 0; i < this.enemies.length; i++) {
          const e = this.enemies[i];
          if (!e.alive || e.kind !== 'acolyte' || e.aux2 !== this.bossIndex) continue;
          const d2 = dist2(p.x, p.y, e.x, e.y);
          if (d2 < best) { best = d2; t = i; }
        }
      }
    }
    p.volleyT += this.moteCooldown;
    if (p.volleyT < 0) p.volleyT = 0;
    // PLANT: the basic attack (updateWeapons clears it).
    this.plantShot = true;
    this.plantMul = this.shotMul();
    this.sunmote(t);
  }

  /** Sunmote: an instant bolt of light that heals the Lumen a little and spends Brilliance for extra damage. */
  private sunmote(t: number): void {
    const p = this.player;
    const bonus = Math.min(p.brilliance, 10);
    p.brilliance -= bonus;
    const dmg = (22 * (1 + ONE_THING.radiance * this.rank('searingRadiance') + 0.1 * this.rank('lanternHeart') + LONG_NOTE_DMG * this.rank('longNote')) + bonus) * (1 + TREE.shineMote * this.tree('shine')) * this.dmgMult;
    const hit = (i: number, k: number) => {
      const e = this.enemies[i];
      this.events.push({ type: 'mote', x1: p.x, y1: p.y, x2: e.x, y2: e.y });
      const noonfire = e.def.rank !== 'normal' && this.rank('noonfire') > 0 ? CAPSTONES_2.noonfireMult : 1;
      this.damageEnemy(i, dmg * k * noonfire * (e.castId && this.hasWeaponFx('rebukingLight') ? this.treasureNum('rebukingLight') : 1), true);
      this.addHeat(3);
      // Co-op: the mote's heal goes to whoever is lowest on health nearby, the Lumen included (her aimed friend first).
      const aimed = this.aimedAlly(this.lumenRange);
      const ally = aimed >= 0 ? aimed : this.woundedAlly(this.lumenRange);
      const who = ally >= 0 ? this.heroes[ally].player : p;
      // Tender Light: double on a hero below half health.
      const heal = SUNMOTE_HEAL * (who.hp < who.maxHp * 0.5 && this.hasWeaponFx('tenderLight') ? this.treasureNum('tenderLight') : 1);
      if (ally >= 0) this.healAllies(who.x, who.y, 1, heal, ally);
      else this.healPlayer(heal);
    };
    const e0 = this.enemies[t];
    p.facing = datan2(e0.y - p.y, e0.x - p.x);
    hit(t, 1);
    // Light motes: every few Sunmote hits drop a mote of light at the Lumen's side of the foe.
    p.moteHits = (p.moteHits ?? 0) + 1;
    if (p.moteHits % LIGHT_MOTE.every === 0) {
      const d = Math.max(1, Math.sqrt(dist2(p.x, p.y, e0.x, e0.y)));
      const off = Math.min(d * 0.5, e0.def.radius + 16);
      const x = e0.x + ((p.x - e0.x) / d) * off, y = e0.y + ((p.y - e0.y) / d) * off;
      if (this.lightMotes.length >= LIGHT_MOTE.cap) this.lightMotes.shift();
      this.lightMotes.push({ x, y, t: LIGHT_MOTE.life, by: this.acting });
      this.events.push({ type: 'lightMote', x, y });
    }
    // Chorus: every few Sunmotes, the target is struck a second time.
    if (this.rank('chorus') > 0) {
      p.motesFired = (p.motesFired ?? 0) + 1;
      if (p.motesFired % CAPSTONES_2.chorusEvery === 0 && e0.alive) hit(t, 1);
    }
    const extra = this.rank('prism');
    if (extra > 0) {
      for (const j of this.nearInReach(t, extra, 260, LUMEN_REACH.reach)) if (this.enemies[j].alive) hit(j, 0.6);
    }
  }

  /** High Noon: all stored Brilliance at once, as a piercing beam. Returns the way it went. */
  private sunbeam(): number {
    const p = this.player;
    const t = this.bladeTarget(LUMEN_REACH.reach);
    const ang = t >= 0 ? datan2(this.enemies[t].y - p.y, this.enemies[t].x - p.x) : p.facing;
    const x2 = p.x + dcos(ang) * LUMEN_REACH.reach;
    const y2 = p.y + dsin(ang) * LUMEN_REACH.reach;
    const lance = this.lances.find((l) => !l.alive);
    if (lance) Object.assign(lance, { alive: true, x1: p.x, y1: p.y, x2, y2, life: 0.25 });
    const dmg = (LUMEN_CAPS.noonBase + p.brilliance * LUMEN_CAPS.noonPer) * this.dmgMult;
    p.brilliance = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.alive && segDist2(e.x, e.y, p.x, p.y, x2, y2) <= sq(14 + e.def.radius)) this.damageEnemy(i, dmg, true);
    }
    return ang;
  }

  private radiantBurst(): void {
    const p = this.player;
    const eclipse = this.hasMythic('eclipseGlass');
    const burstHeal = (eclipse ? 7.5 : 15) * (1 + 0.1 * this.rank('daybreakPulse'));
    this.healPlayer(burstHeal);
    this.healAllies(p.x, p.y, this.burstRadius, burstHeal * (1 + PARTY_CARDS.wideDawn * this.rank('wideDawn')));
    // Batch 16 step 5zs part 2: and a bolt to the aimed friend (HEAL_AIM), wherever they stand in her reach.
    this.aimedHeal();
    const aegis = this.rank('aegisOfLight');
    if (aegis > 0) p.ward = Math.max(p.ward, p.maxHp * ONE_THING.gleamShield * aegis);
    const r = this.burstRadius;
    const dmg = 40 * (1 + 0.5 * this.rank('sunflare')) * (1 + TREE.pulseBurst * this.tree('pulse')) * this.dmgMult * (eclipse ? this.treasureNum('eclipseGlass') : 1);
    this.forEachNear(p.x, p.y, r + 40, (i) => {
      const e = this.enemies[i];
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = dhypot(dx, dy) || 1;
      if (d > r + e.def.radius) return;
      if (e.def.rank === 'normal' && !e.def.stationary) {
        e.x += (dx / d) * 40;
        e.y += (dy / d) * 40;
      }
      this.damageEnemy(i, dmg, true);
    });
    // Reaching Light: the burn also reaches Ember Spitters keeping their distance.
    const reach = this.rank('reachingLight');
    if (reach > 0) {
      const far = SITE_CARDS.reachBase + SITE_CARDS.reachPerRank * reach;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (!e.alive || !SPITTERS.has(e.kind)) continue;
        const d = dhypot(e.x - p.x, e.y - p.y);
        if (d > r + e.def.radius && d <= far + e.def.radius) this.damageEnemy(i, dmg, true);
      }
    }
    // Noon Flash (Fusion): the burst also fires the High Noon sunbeam (its own 4s timer runs on).
    if (this.rank('noonFlash') > 0 && this.bladeTarget(LUMEN_REACH.reach) >= 0) this.trickShown('noonFlash', p.x, p.y, this.sunbeam(), LUMEN_REACH.reach);
    // Lamp Walk (Fusion): the burst calls your Sanctuary to where you stand.
    if (this.rank('lampWalk') > 0 && p.sanctT > 0) {
      const from = dhypot(p.x - p.sanctX, p.y - p.sanctY);
      if (from > 1) this.trickShown('lampWalk', p.sanctX, p.sanctY, datan2(p.y - p.sanctY, p.x - p.sanctX), from);
      p.sanctX = p.x;
      p.sanctY = p.y;
    }
    this.events.push({ type: 'ability', hero: this.acting, slot: 0, x: p.x, y: p.y, angle: 0, r });
  }

  private glimmerStep(input: Input): void {
    const p = this.player;
    const moving = dhypot(input.x, input.y) > 0.01;
    const ang = moving ? datan2(input.y, input.x) : p.facing;
    const x1 = p.x;
    const y1 = p.y;
    p.x += dcos(ang) * 160;
    p.y += dsin(ang) * 160;
    this.clampArena(p, PLAYER_RADIUS);
    p.px = p.x;
    p.py = p.y;
    p.shieldT = Math.max(p.shieldT, 0.3);
    if (this.rank('blessedGround') > 0) {
      p.poolT = 4;
      p.poolX = p.x;
      p.poolY = p.y;
    }
    this.events.push({ type: 'blink', hero: this.acting, x1, y1, x2: p.x, y2: p.y });
  }

  /** How long a Sanctuary (or Canopy) raised now lasts. */
  get sanctuarySeconds(): number {
    return (6 + 2 * this.rank('lingeringSanctuary') + (this.rank('haven') > 0 ? CAPSTONES_2.havenLast : 0)) * (this.hasMythic('anchoredDawn') ? this.treasureNum('anchoredDawn') : 1);
  }

  private sanctuary(canopy = false): void {
    const p = this.player;
    p.canopy = canopy;
    p.sanctT = this.sanctuarySeconds;
    p.sanctX = p.x;
    p.sanctY = p.y;
    p.sanctTick = 0;
    this.events.push({ type: 'ability', hero: this.acting, ...(canopy ? { alt: true } : {}), slot: 2, x: p.x, y: p.y, angle: 0, r: this.sanctuaryRadius });
  }

  // ---------------------------------------------------------------- bulwark

  get sweepCooldown(): number {
    return 0.8 / this.loadout.hasteMult / this.bellows / (1 + 0.08 * this.rank('broadShoulders'));
  }
  get sweepReach(): number {
    return 95 + 15 * this.rank('wideSweep');
  }
  /** Half of Shield Sweep's arc, in radians: 150 degrees, 250 at rank 1, a full circle at rank 2. */
  get sweepHalfArc(): number {
    const r = this.rank('wideSweep');
    return r >= 2 ? Math.PI : ((r === 1 ? 250 : 150) * Math.PI) / 360;
  }
  get damageTakenMult(): number {
    const p = this.player;
    const armor = 1 - (BULWARK_ARMOR + ONE_THING.heelsArmor * this.rank('holdTheLine') + 0.05 * this.rank('rivetedPlates'));
    const stone = this.rank('backToStone');
    const guard = stone > 0 && this.nearStone(p) ? 1 - (this.dungeonId === 'glarewell' ? SITE_CARDS.glareStoneDr : SITE_CARDS.stoneDr) * stone : 1;
    const tree = (1 - TREE.braceCut * this.tree('brace')) * ((p.onrushT ?? 0) > 0 ? 1 - TREE.onrushCut : 1);
    return armor * (p.bastionT > 0 ? 0.4 : 1) * guard * tree;
  }

  /** Thornwall: a blow taken or parried strikes back at the elites, rares and bosses around the Bulwark, and at whoever dealt it. */
  private thornBlow(src: number): void {
    const p = this.player;
    if (this.turningBack || this.rank('thornwall') === 0 || this.time - (p.thornAt ?? -99) < CAPSTONES_2.thornRest) return;
    const hit: number[] = [];
    this.forEachNear(p.x, p.y, 160, (i) => {
      const e = this.enemies[i];
      if (e.alive && e.def.rank !== 'normal' && dist2(p.x, p.y, e.x, e.y) <= sq(120 + e.def.radius)) hit.push(i);
    });
    if (src >= 0 && this.enemies[src].alive && this.enemies[src].def.rank !== 'normal' && !hit.includes(src)) hit.push(src);
    if (!hit.length) return;
    p.thornAt = this.time;
    this.turningBack = true;
    try {
      for (const i of hit) this.damageEnemy(i, CAPSTONES_2.thornBlow * this.dmgMult, false);
    } finally {
      this.turningBack = false;
    }
  }

  /** Armor, Anvil Skin, the Ward shield, Resolve gain, and damage turned back. Returns what gets through. */
  /**
   * Melee forgiveness for new heroes: 1 at tier 1, fading to 0 by tier 4, so the
   * first-impression tiers forgive slow reactions and the geared tiers are untouched.
   */
  get noviceAid(): number {
    return Math.max(0, 1 - (this.tier - 1) / 3);
  }

  /** Grit Guard: the extra block a run on Grit gets from GRIT_GUARD.fromTier (0 below it or with no Grit). */
  get gritGuard(): number {
    if (this.tier < GRIT_GUARD.fromTier) return 0;
    return Math.min(GRIT_GUARD.cap, GRIT_GUARD.perStack * Math.min(GRIT.maxStacks, this.grit));
  }

  /** Grit Cut: the share of each hit a non-Duskblade run on Grit sheds from GRIT_CUT.fromTier (0 below it or with no Grit). */
  get gritCut(): number {
    if (this.tier < GRIT_CUT.fromTier || this.cls === 'duskblade') return 0;
    return GRIT_CUT.perStack * Math.min(GRIT.maxStacks, this.grit);
  }

  /** True while bulwarkMitigate is turning a hit back (see there). */
  private turningBack = false;

  private bulwarkMitigate(raw: number, src: number): number {
    const p = this.player;
    this.addHeat(raw * 0.2 * (1 + 0.25 * this.rank('grimTally')));
    let amount = raw * this.damageTakenMult;
    // Shield Block: the foe the shield faces lands only part of its hits.
    if (this.hasMythic('ringwallVow')) {
      // Ringwall Vow: a lighter block, on every side.
      if (src >= 0) amount *= 1 - this.treasureNum('ringwallVow');
    } else if (src >= 0 && src === p.guardId) amount *= 1 - BULWARK_BLOCK;
    if (p.bastionT > 0) p.prevented += raw - amount;
    if (p.ward > 0) {
      const soak = Math.min(p.ward, amount);
      p.ward -= soak;
      amount -= soak;
    }
    let back = 0;
    if (src >= 0 && this.rank('spikedShield') > 0) back += 8 * this.rank('spikedShield') * this.dmgMult;
    // Character tree: Barbs pays every attacker back; Kickback marks it for a harder hit.
    if (src >= 0) {
      back += TREE.barbsDamage * this.tree('barbs') * this.dmgMult;
      if (this.tree('kickback') > 0) { this.enemies[src].struckBy = this.acting; this.enemies[src].struckAt = this.time; }
    }
    // Anvil Skin turns back a quarter of each hit (Payback adds to it); Thornwall turns back CAPSTONES_2.thornReflect even outside it, and
    // Bristle 10% while Resolve is at half or more.
    const reflect = (p.bastionT > 0 ? 0.25 + TREE.paybackReflect * this.tree('payback') : 0) + (this.rank('thornwall') > 0 ? CAPSTONES_2.thornReflect : 0)
      + (this.tree('bristle') > 0 && p.heat >= TREE.bristleResolve ? TREE.bristleReflect : 0);
    back += raw * reflect * this.dmgMult;
    // A hit that comes back while the Bulwark is turning one back (a Glass Warden's Mirror Ward)
    // is taken but not turned back again: otherwise the two bounce it forever and the sim never returns.
    if (back > 0 && !this.turningBack) {
      this.turningBack = true;
      try {
        const t = src >= 0 && this.enemies[src].alive ? src : (this.nearestEnemies(p.x, p.y, 1, 200)[0] ?? -1);
        if (t >= 0) this.damageEnemy(t, back, false);
        if (this.rank('thornwall') > 0) {
          // Thornwall: what is turned back hits everything around the Bulwark.
          this.forEachNear(p.x, p.y, 140, (i) => {
            const e = this.enemies[i];
            if (i === t || dist2(p.x, p.y, e.x, e.y) > sq(120 + e.def.radius)) return;
            this.damageEnemy(i, back, false, true);
          });
        }
      } finally {
        this.turningBack = false;
      }
    }
    return amount;
  }

  private updateShield(dt: number): void {
    const p = this.player;
    const ward = this.rank('ward');
    if (ward > 0) {
      p.wardT -= dt;
      if (p.wardT <= 0) {
        p.wardT = 8;
        p.ward = Math.max(p.ward, p.maxHp * 0.08 * ward);
      }
    }
    if ((p.onrushT ?? 0) > 0) p.onrushT = (p.onrushT ?? 0) - dt;
    if ((p.rushT ?? 0) > 0) p.rushT = (p.rushT ?? 0) - dt;
    if (p.bastionT > 0) {
      p.bastionT -= dt;
      if (p.bastionT <= 0 && this.rank('unbreakable') > 0 && p.prevented > 0) {
        // Unbreakable: everything Anvil Skin stopped comes back out at once.
        const dmg = Math.max(60, p.prevented * 2) * this.dmgMult;
        this.forEachNear(p.x, p.y, 200, (i) => {
          const e = this.enemies[i];
          if (dist2(p.x, p.y, e.x, e.y) <= sq(170 + e.def.radius)) this.damageEnemy(i, dmg, true);
        });
        this.events.push({ type: 'explode', x: p.x, y: p.y, r: 170 });
      }
    }
    if (p.echoT > 0) {
      p.echoT -= dt;
      if (p.echoT <= 0) this.slamCone(p.echoAng, 0.5, false);
    }
    p.volleyT -= dt;
    if (p.volleyT > 0) return;
    const t = this.bladeTarget(this.sweepReach + 20);
    if (t < 0) {
      p.volleyT = 0;
      return;
    }
    p.volleyT += this.sweepCooldown;
    if (p.volleyT < 0) p.volleyT = 0;
    this.shieldSweep(t);
  }

  private shieldSweep(t: number): void {
    const p = this.player;
    const e0 = this.enemies[t];
    const ang = datan2(e0.y - p.y, e0.x - p.x);
    p.facing = ang;
    p.guardId = t;
    p.guardAng = ang;
    p.swings++;
    const r = this.sweepReach;
    const half = this.sweepHalfArc;
    // Thornwall: while Anvil Skin is up, the shield bites far harder.
    const dmg = 30 * this.dmgMult;
    let hits = 0;
    let big = false;
    this.forEachNear(p.x, p.y, r + 40, (i) => {
      const e = this.enemies[i];
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = dhypot(dx, dy) || 1;
      if (d > r + e.def.radius) return;
      if (half < Math.PI && Math.abs(angleDiff(datan2(dy, dx), ang)) > half + e.def.radius / d) return;
      hits++;
      if (e.def.rank === 'normal' && !e.def.stationary) {
        e.x += (dx / d) * 22;
        e.y += (dy / d) * 22;
      }
      // The shield lands hardest on big foes: elites and bosses take more from each sweep.
      if (e.def.rank !== 'normal') big = true;
      this.damageEnemy(i, e.def.rank === 'normal' ? dmg : dmg * SWEEP_BIG_MULT, true);
    });
    this.addHeat(Math.min(12, 3 * hits));
    if (hits > 1 && this.hasWeaponFx('rallyingSweep')) this.addHeat(this.treasureNum('rallyingSweep') * (hits - 1));
    if (big && this.hasWeaponFx('wardingSweep')) p.ward = Math.min(p.maxHp * 0.2, p.ward + p.maxHp * this.treasureNum('wardingSweep'));
    this.events.push({ type: 'swing', x: p.x, y: p.y, angle: ang, r, arc: half * 2, spin: half >= Math.PI });
    if (this.rank('warpath') > 0 && p.swings % 4 === 0) {
      // Warpath: a shockwave ring.
      const wr = 210;
      this.forEachNear(p.x, p.y, wr + 40, (i) => {
        const e = this.enemies[i];
        if (dist2(p.x, p.y, e.x, e.y) <= sq(wr + e.def.radius)) this.damageEnemy(i, dmg * 2 * (e.def.rank === 'normal' ? 1 : CAPSTONES_2.warpathBig), true);
      });
      this.events.push({ type: 'explode', x: p.x, y: p.y, r: wr });
    }
  }

  /** Rim Smash's cone. `scale` is the damage multiplier (Shield Echo hits for half). */
  private slamCone(ang: number, scale: number, stun: boolean): void {
    const p = this.player;
    const r = 150;
    const half = (100 * Math.PI) / 360;
    const dmg = 60 * scale * (1 + 0.2 * this.rank('hardKnocks')) * this.dmgMult;
    this.forEachNear(p.x, p.y, r + 40, (i) => {
      const e = this.enemies[i];
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = dhypot(dx, dy) || 1;
      if (d > r + e.def.radius) return;
      if (Math.abs(angleDiff(datan2(dy, dx), ang)) > half + e.def.radius / d) return;
      this.damageEnemy(i, dmg, true);
      if (stun && e.alive && !e.def.stationary) {
        const stoneStun = this.rank('backToStone') > 0 && this.nearStone() ? SITE_CARDS.stoneStun * this.rank('backToStone') : 0;
        e.stunT = Math.max(e.stunT, (e.def.rank === 'normal' ? 1.2 : 0.3) + stoneStun);
        // Rim Smash shoves even big foes off the Bulwark (bosses a little less), so it can steer them.
        let push = e.def.rank === 'normal' ? 50 : e.def.rank === 'boss' ? 70 : 90;
        // Ringwall Vow: the slam drags the horde in to the Bulwark instead, stopping at the shield.
        // Big foes are still shoved, so the slam can still steer them out of blooms.
        if (this.hasMythic('ringwallVow') && e.def.rank === 'normal') push = -Math.min(push, Math.max(0, d - e.def.radius - PLAYER_RADIUS - 6));
        e.x += (dx / d) * push;
        e.y += (dy / d) * push;
        this.clampArena(e, e.def.radius);
      }
    });
    this.events.push({ type: 'ability', hero: this.acting, slot: 0, x: p.x, y: p.y, angle: ang, r });
  }

  private shieldSlam(): void {
    const p = this.player;
    const t = this.bladeTarget(260);
    const ang = t >= 0 ? datan2(this.enemies[t].y - p.y, this.enemies[t].x - p.x) : p.facing;
    p.facing = ang;
    // Rim Rush (Fusion): the Rim Smash that follows a Charge hits harder.
    const rush = (p.rushT ?? 0) > 0;
    p.rushT = 0;
    this.slamCone(ang, rush ? FUSION.rushMult : 1, true);
    if (rush) this.trickShown('rimRush', p.x, p.y, ang, 150);
    const echo = this.rank('shieldEcho');
    if (echo > 0) {
      p.echoT = 0.4;
      p.echoAng = ang;
      if (echo >= 2) this.addHeat(10);
    }
  }

  /** Charge goes for the biggest foe in range, then the nearest. */
  chargeTarget(): number {
    const p = this.player;
    if (p.tossT > 0 && p.tossId >= 0 && this.enemies[p.tossId]?.alive && dist2(p.x, p.y, this.enemies[p.tossId].x, this.enemies[p.tossId].y) <= 640 * 640) return p.tossId;
    let best = -1;
    let bestScore = Infinity;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      const d = Math.sqrt(dist2(p.x, p.y, e.x, e.y));
      if (d > 420) continue;
      const score = d - (e.def.rank === 'normal' ? 0 : 300);
      if (score < bestScore) { bestScore = score; best = i; }
    }
    return best;
  }

  private charge(): void {
    const p = this.player;
    const t = this.chargeTarget();
    const x1 = p.x;
    const y1 = p.y;
    let ang = p.facing;
    let len = 200;
    if (t >= 0) {
      const e = this.enemies[t];
      ang = datan2(e.y - p.y, e.x - p.x);
      len = Math.max(0, dhypot(e.x - p.x, e.y - p.y) - e.def.radius - PLAYER_RADIUS - 4);
    }
    p.x += dcos(ang) * len;
    p.y += dsin(ang) * len;
    this.clampArena(p, PLAYER_RADIUS);
    p.px = p.x;
    p.py = p.y;
    p.facing = ang;
    p.shieldT = Math.max(p.shieldT, 0.2);
    if (t >= 0 && this.tree('onrush') > 0) p.onrushT = TREE.onrushTime;
    const ram = this.rank('batteringRam');
    const off = this.rank('broadBack') > 0 ? this.bossTarget : -1;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      const isTarget = i === t;
      if (!isTarget && (ram === 0 || segDist2(e.x, e.y, x1, y1, p.x, p.y) > sq(36 + e.def.radius))) continue;
      // Co-op: Charge taunts what it hits onto the Bulwark.
      if (this.threat.length) taunt(this.threat[i], this.heroes[this.acting].id);
      if (i === this.bossIndex) this.broadBack(off);
      this.damageEnemy(i, (isTarget ? 35 : 25 * ram) * (1 + 0.5 * this.rank('fullWeight')) * this.dmgMult, true);
      if (e.alive && !e.def.stationary) e.stunT = Math.max(e.stunT, isTarget ? 0.8 : 0.5);
    }
    p.volleyT = Math.min(p.volleyT, 0.05);
    this.addHeat(10);
    if (this.rank('shieldWake') > 0) {
      // Shield Wake: the landing sends out a shockwave.
      const wr = CAPSTONES_2.wakeRadius;
      this.forEachNear(p.x, p.y, wr + 40, (i) => {
        const e = this.enemies[i];
        if (dist2(p.x, p.y, e.x, e.y) > sq(wr + e.def.radius)) return;
        this.damageEnemy(i, CAPSTONES_2.wakeDamage * this.dmgMult, true);
        if (e.alive && !e.def.stationary) e.stunT = Math.max(e.stunT, CAPSTONES_2.wakeStun);
      });
      this.events.push({ type: 'explode', x: p.x, y: p.y, r: wr });
    }
    // Rim Rush (Fusion): Charge readies Rim Smash, and the next one soon after hits harder.
    if (this.rank('rimRush') > 0) {
      p.cds[0] = 0;
      p.rushT = FUSION.rushTime;
      this.trickShown('rimRush', p.x, p.y, ang, 70, true);
    }
    this.events.push({ type: 'dash', hero: this.acting, x1, y1, x2: p.x, y2: p.y, dodge: false });
  }

  private bastion(): void {
    const p = this.player;
    p.bastionT = this.rank('ironVigil') > 0 ? CAPSTONES_2.vigilTime : 6;
    p.prevented = 0;
    // Anvil Skin steadies you for 10% of max health; Mended Iron adds 12% per rank.
    const amount = this.healPlayer(p.maxHp * (BASTION_HEAL * this.noviceAid + 0.12 * this.rank('lastStand')));
    if (amount > 0) this.events.push({ type: 'heal', x: p.x, y: p.y, amount });
    // Spike Bloom (Fusion): raising Anvil Skin throws out a ring of spikes.
    if (this.rank('spikeBloom') > 0) {
      const r = FUSION.bloomR;
      const dmg = (FUSION.bloomDmg + FUSION.bloomPerRank * this.rank('spikedShield')) * this.dmgMult;
      this.forEachNear(p.x, p.y, r + 40, (i) => {
        const e = this.enemies[i];
        if (dist2(p.x, p.y, e.x, e.y) <= sq(r + e.def.radius)) this.damageEnemy(i, dmg * (e.def.rank === 'normal' ? 1 : FUSION.bloomBig), true);
      });
      this.trickShown('spikeBloom', p.x, p.y, 0, r);
    }
    this.events.push({ type: 'ability', hero: this.acting, slot: 2, x: p.x, y: p.y, angle: 0, r: 70 });
  }

  // ---------------------------------------------------------------- duskblade

  get swingCooldown(): number {
    const rhythm = this.rank('killingRhythm') > 0 ? 1 + CAPSTONES_2.rhythmStep * (this.player.rhythmN ?? 0) : 1;
    return (0.6 * dpow(0.88, this.rank('quickBlades'))) / this.loadout.hasteMult / this.bellows / rhythm / (1 + 0.05 * this.rank('lightGrip')) / (1 + TREE.paceHaste * this.tree('pace')) / ((this.player.quickUntil ?? -1) > this.time ? 1 + ALT_KIT.quickenHaste : 1);
  }
  /** Open Veins: the Duskblade's bleeds hit harder. */
  get bleedMult(): number {
    return (this.rank('openVeins') > 0 ? CAPSTONES_2.veinsMult : 1) * (1 + 0.1 * this.rank('slowDrip')) * (1 + TREE.gashBleed * this.tree('gash'));
  }
  get swingReach(): number {
    return 92 * (1 + 0.15 * this.rank('longReach'));
  }

  /** The foe the Duskblade is fighting: bosses and named foes first, then the nearest. */
  bladeTarget(maxDist: number): number {
    const p = this.player;
    let best = -1;
    let bestD = Infinity;
    const botFar = this.fillBotActing();
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      // BOSSV2: she can't be hit through stage 2, so blades and light look past her (to the bellows).
      if (!e.alive || (this.kmStage === 2 && e.kind === 'kilnMother')) continue;
      const d = Math.sqrt(dist2(p.x, p.y, e.x, e.y)) - e.def.radius;
      if (d > maxDist) continue;
      // Big foes count as a little closer, so the blades stay on them.
      // The Craw comes first of all: a hero is inside.
      // Break the seals: a Court Seal counts as much closer too (SEAL_JOB), so the hero's hits go to it in reach.
      const score = d - (e.kind === 'craw' ? 400 : e.kind === 'courtSeal' ? 120 : e.def.rank === 'normal' ? 0 : 40) + (botFar && e.aimReal ? FILL_AIM.botFarPx : 0);
      if (score < bestD) { bestD = score; best = i; }
    }
    return best;
  }

  private updateBlades(dt: number): void {
    const p = this.player;
    p.volleyT -= dt;
    if (p.volleyT > 0) return;
    const t = this.bladeTarget(this.swingReach + 30);
    if (t < 0) {
      p.volleyT = 0; // ready the moment something is in reach
      return;
    }
    p.volleyT += this.swingCooldown;
    if (p.volleyT < 0) p.volleyT = 0;
    this.swing(t);
  }

  private swing(t: number): void {
    const p = this.player;
    const e0 = this.enemies[t];
    const ang = datan2(e0.y - p.y, e0.x - p.x);
    p.facing = ang;
    p.swings++;
    p.guardId = t;
    if (this.rank('killingRhythm') > 0) {
      const inTime = this.time - (p.lastSwingAt ?? -99) <= CAPSTONES_2.rhythmGap;
      p.rhythmN = inTime ? Math.min(CAPSTONES_2.rhythmMax, (p.rhythmN ?? 0) + 1) : 0;
      p.lastSwingAt = this.time;
    }
    // Shear Spin's landing swing spins without the Spark too (a skill trick has no Whirling Dusk behind it).
    const shear = !!p.spinNext;
    p.spinNext = undefined;
    const spin = (shear || this.rank('bladeStorm') > 0) && p.swings % 4 === 0;
    const r = this.swingReach;
    const half = spin ? Math.PI : ((130 * Math.PI) / 360) * (1 + 0.15 * this.rank('longReach'));
    const laneK = (p.laneN ?? 0) > 0 ? 1 + SITE_CARDS.laneDmg * this.rank('readTheLane') : 1;
    if ((p.laneN ?? 0) > 0) p.laneN = (p.laneN ?? 0) - 1;
    const dmg = 24 * this.dmgMult * (spin ? 2 : 1) * laneK;
    const forceCrit = p.nextCrit;
    p.nextCrit = false;
    let hits = 0;
    const bleed = this.rank('serratedEdge');
    let worry = 0;
    if (this.hasWeaponFx('worryingEdge')) {
      p.worryN = p.worryId === t ? Math.min(5, p.worryN + 1) : 0;
      p.worryId = t;
      worry = p.worryN;
    }
    this.forEachNear(p.x, p.y, r + 40, (i) => {
      const e = this.enemies[i];
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = dhypot(dx, dy) || 1;
      if (d > r + e.def.radius) return;
      if (!spin && Math.abs(angleDiff(datan2(dy, dx), ang)) > half + e.def.radius / d) return;
      hits++;
      e.woundT = OPEN_WOUNDS_TIME;
      // Cast-Cutter: casting foes take more. Worrying Edge: the target takes more each swing in a row.
      const k = (e.castId && this.hasWeaponFx('castCutter') ? this.treasureNum('castCutter') : 1) * (i === t ? 1 + this.treasureNum('worryingEdge') * worry : 1);
      this.damageEnemy(i, (forceCrit ? dmg * 2 : dmg) * k, !forceCrit);
      if (bleed > 0 && e.alive) {
        e.burnDps = Math.max(e.burnDps, 5 * bleed * this.dmgMult * this.bleedMult);
        e.burnT = Math.max(e.burnT, 3);
        e.burnBy = this.acting;
      }
    });
    this.addHeat(Math.min(15, 5 * hits) * (1 + 0.3 * this.rank('momentumFlow')) * (1 + TREE.rushMomentum * this.tree('rush')));
    // Mirrorstep: the afterimage strikes the nearest foe in its reach for half.
    if (p.imageT > 0) {
      const n = this.nearestEnemies(p.imageX, p.imageY, 1, r + 40)[0];
      if (n !== undefined) this.damageEnemy(n, dmg * this.treasureNum('mirrorstep'), true);
    }
    this.events.push({ type: 'swing', x: p.x, y: p.y, angle: ang, r, arc: half * 2, spin, blade: true });
    if (shear) this.trickShown('shearSpin', p.x, p.y, ang, r);
  }

  private rendingDash(): void {
    const p = this.player;
    let t = this.bladeTarget(340);
    const x1 = p.x;
    const y1 = p.y;
    let ang = p.facing;
    let len = 200;
    if (t >= 0) {
      const e = this.enemies[t];
      ang = datan2(e.y - p.y, e.x - p.x);
      len = Math.max(0, Math.min(300, dhypot(e.x - p.x, e.y - p.y) - e.def.radius - 20));
    } else t = -1;
    p.x += dcos(ang) * len;
    p.y += dsin(ang) * len;
    this.clampArena(p, PLAYER_RADIUS);
    p.px = p.x;
    p.py = p.y;
    p.facing = ang;
    p.shieldT = Math.max(p.shieldT, 0.2);
    const dmg = 55 * (1 + 0.25 * this.rank('keenLunge')) * this.dmgMult;
    const bleed = 12 * (1 + 0.5 * this.rank('deepCuts')) * this.dmgMult;
    let killed = false;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      if (segDist2(e.x, e.y, x1, y1, p.x, p.y) > sq(40 + e.def.radius)) continue;
      this.damageEnemy(i, dmg, true);
      if (!e.alive) killed = true;
      if (e.alive) {
        e.burnDps = Math.max(e.burnDps, bleed * this.bleedMult);
        e.burnT = Math.max(e.burnT, 4);
        e.burnBy = this.acting;
      }
    }
    // Flurry Step: a kill brings the dash straight back.
    if (killed && this.rank('flurryStep') > 0) p.cds[0] = 0;
    // Shear Spin (Fusion): the swing you land with is the fourth one, a Whirling Dusk spin.
    if (this.rank('shearSpin') > 0) {
      p.swings += 3 - (p.swings % 4);
      p.spinNext = true;
    }
    // Land swinging.
    p.volleyT = Math.min(p.volleyT, 0.05);
    this.events.push({ type: 'dash', hero: this.acting, x1, y1, x2: p.x, y2: p.y, dodge: false });
  }

  private sidestep(input: Input): void {
    const p = this.player;
    // Read the Lane: stepping out of a lob or a charge lane before it lands.
    const lane = this.rank('readTheLane');
    if (lane > 0 && this.inLaneTelegraph()) {
      p.cds[1] = Math.max(0, p.cds[1] - SITE_CARDS.laneRefund * lane);
      p.laneN = SITE_CARDS.laneSwings;
    }
    let ang: number;
    if (dhypot(input.x, input.y) > 0.01) ang = datan2(input.y, input.x);
    else {
      const n = this.nearestEnemies(p.x, p.y, 1, 300)[0];
      ang = n !== undefined ? datan2(p.y - this.enemies[n].y, p.x - this.enemies[n].x) : p.facing + Math.PI;
    }
    const x1 = p.x;
    const y1 = p.y;
    p.x += dcos(ang) * 130;
    p.y += dsin(ang) * 130;
    this.clampArena(p, PLAYER_RADIUS);
    p.px = p.x;
    p.py = p.y;
    const counter = this.rank('counterstep');
    p.shieldT = counter >= 2 ? 1.4 : 0.7;
    if (this.hasMythic('mirrorstep')) {
      p.imageT = 2;
      p.imageX = x1;
      p.imageY = y1;
    }
    if (this.rank('evasion') > 0) p.nextCrit = true;
    // Co-op: Sidestep sheds half the Duskblade's threat on every enemy.
    if (this.threat.length) {
      const id = this.heroes[this.acting].id;
      for (const t of this.threat) scaleThreat(t, id, 0.5);
    }
    // Catch your breath: Sidestep mends a little.
    this.healPlayer(p.maxHp * SIDESTEP_HEAL * this.noviceAid);
    // Shared Breath (party card): and the most hurt ally close by.
    if (this.rank('sharedBreath') > 0) {
      let k = -1;
      let low = 1;
      for (let j = 0; j < this.heroes.length; j++) {
        const a = this.heroPlayer(j);
        if (j === this.acting || a.hp <= 0 || dist2(p.x, p.y, a.x, a.y) > sq(PARTY_CARDS.breathRange)) continue;
        if (a.hp / a.maxHp < low) { low = a.hp / a.maxHp; k = j; }
      }
      if (k >= 0) this.healAllies(p.x, p.y, PARTY_CARDS.breathRange, this.heroPlayer(k).maxHp * PARTY_CARDS.breathHeal, k);
    }
    if (counter > 0) {
      const n = this.nearestEnemies(p.x, p.y, 1, this.swingReach + 40)[0];
      if (n !== undefined) this.damageEnemy(n, 60 * this.dmgMult, true);
    }
    this.events.push({ type: 'dash', hero: this.acting, x1, y1, x2: p.x, y2: p.y, dodge: true });
  }

  private execution(): void {
    const p = this.player;
    let t = this.bladeTarget(this.swingReach + 70);
    if (t < 0) t = this.nearestEnemies(p.x, p.y, 1, 220)[0] ?? -1;
    if (t < 0) {
      // Nothing in reach: refund most of it.
      p.heat = Math.min(MAX_HEAT, p.heat + this.abilityCost(2) * 0.8);
      p.cds[2] = 1;
      return;
    }
    const e = this.enemies[t];
    const ledger = this.hasMythic('redLedger');
    const low = e.hp < e.maxHp * (ledger ? this.treasureNum('redLedger') : 0.35);
    // Wring Out: the bleed's next 3s (6s at rank 2) land at once.
    const tear = e.burnT > 0 ? e.burnDps * 3 * this.rank('exsanguinate') : 0;
    this.damageEnemy(t, 230 * (1 + 0.2 * this.rank('hungrySteel')) * this.dmgMult * (low ? 2 : 1) + tear, true);
    // Red Ledger: an Execution kill brings Rending Dash straight back.
    if (ledger && !e.alive) p.cds[0] = 0;
    const cx = e.x;
    const cy = e.y;
    // Red Spill (Fusion): the target's bleed spills onto every foe near it, kill or not.
    if (this.rank('redSpill') > 0) {
      const bleed = Math.max(e.burnDps, FUSION.spillDps * Math.max(1, this.rank('serratedEdge')) * this.dmgMult * this.bleedMult);
      const r = FUSION.spillR;
      this.forEachNear(cx, cy, r + 40, (i) => {
        const o = this.enemies[i];
        if (i === t || !o.alive || dist2(cx, cy, o.x, o.y) > sq(r + o.def.radius)) return;
        o.burnDps = Math.max(o.burnDps, bleed);
        o.burnT = Math.max(o.burnT, FUSION.spillTime);
        o.burnBy = this.acting;
      });
      this.trickShown('redSpill', cx, cy, datan2(cy - p.y, cx - p.x), r);
    }
    this.forEachNear(cx, cy, 120, (i) => {
      if (i === t) return;
      const o = this.enemies[i];
      if (dist2(cx, cy, o.x, o.y) <= sq(90 + o.def.radius)) this.damageEnemy(i, 60 * this.dmgMult, true);
    });
    this.events.push({ type: 'ability', hero: this.acting, slot: 2, x: cx, y: cy, angle: 0, r: 90 });
  }

  /** Orbit radius: Choir of Dawn's wisps circle wider than Ring of Ash, out past the Lumen's standoff. */
  private get orbitR(): number {
    return this.rank('choirOfDawn') > 0 ? LUMEN_CAPS.choirR : DEFENCE_BRANCH.ringR;
  }

  /** Orbiter positions for rendering. */
  orbiters(): { x: number; y: number }[] {
    if (this.rank('ringOfAsh') === 0 && this.rank('choirOfDawn') === 0) return [];
    const p = this.player;
    const r = this.orbitR;
    return [0, 1, 2].map((k) => {
      const a = p.orbitAngle + (k * Math.PI * 2) / 3;
      return { x: p.x + dcos(a) * r, y: p.y + dsin(a) * r };
    });
  }

  /** Looses a volley of orbs at foes in reach; false (nothing fired) when no foe is in reach. */
  private fireVolley(): boolean {
    const p = this.player;
    const n = this.orbCount;
    const R = EMBER_REACH.reach;
    const targets = this.nearestEnemies(p.x, p.y, n, R);
    // Bosses pull focus: the first orb always goes to a boss in range.
    if (this.bossIndex >= 0) {
      const b = this.enemies[this.bossIndex];
      if (b.alive && b.def.rank === 'boss' && !(this.kmStage === 2 && b.kind === 'kilnMother') && dist2(p.x, p.y, b.x, b.y) < sq(R + b.def.radius)) targets.unshift(this.bossIndex);
    }
    if (this.crawIn(R) >= 0) targets.unshift(this.crawIn(R));
    if (!targets.length) return false;
    this.events.push({ type: 'volley', x: p.x, y: p.y, n, hero: this.acting });
    for (let k = 0; k < n; k++) {
      const orb = this.orbs.find((o) => !o.alive);
      if (!orb) return true;
      const t = targets.length ? targets[k % targets.length] : -1;
      let ang: number;
      if (t >= 0) {
        const e = this.enemies[t];
        ang = datan2(e.y - p.y, e.x - p.x);
      } else {
        ang = p.facing + (k - (n - 1) / 2) * 0.3;
      }
      ang += (k - (n - 1) / 2) * 0.12;
      orb.alive = true;
      orb.x = orb.px = p.x;
      orb.y = orb.py = p.y;
      orb.vx = dcos(ang) * 330;
      orb.vy = dsin(ang) * 330;
      orb.life = 1.6;
      orb.target = t;
      orb.dmg = 12 * this.dmgMult * (k > 0 ? EMBER_SPARKS.extraOrbDmg : 1) * this.shotMul();
      orb.owner = this.acting;
      orb.pierce = this.hasWeaponFx('piercingCinders') ? this.treasureNum('piercingCinders') : 0;
      orb.lastHit = -1;
      // Banked Flame: every 5th orb is a big one.
      if (this.hasWeaponFx('bankedFlame') && ++p.orbsFired % 5 === 0) orb.dmg *= this.treasureNum('bankedFlame');
      if (p.ventVolley) orb.dmg *= 2;
    }
    p.ventVolley = false;
    return true;
  }

  /** Long Poker: stabs through the nearest foe in reach; false (nothing fired) when no foe is in reach. */
  private fireLance(): boolean {
    const p = this.player;
    const t = this.nearestEnemies(p.x, p.y, 1, EMBER_REACH.reach)[0];
    if (t === undefined) return false;
    const ang = datan2(this.enemies[t].y - p.y, this.enemies[t].x - p.x);
    const len = EMBER_REACH.reach;
    const x2 = p.x + dcos(ang) * len;
    const y2 = p.y + dsin(ang) * len;
    const lance = this.lances.find((l) => !l.alive);
    if (lance) Object.assign(lance, { alive: true, x1: p.x, y1: p.y, x2, y2, life: 0.25 });
    const dmg = LONG_POKER.damage * this.dmgMult;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      if (segDist2(e.x, e.y, p.x, p.y, x2, y2) <= sq(12 + e.def.radius)) this.damageEnemy(i, dmg * (e.def.rank === 'normal' ? 1 : LONG_POKER.big), true);
    }
    return true;
  }

  private updateOrbs(dt: number, owner = 0): void {
    const burn = this.rank('searingBurn');
    const ground = this.rank('kindledGround');
    const boom = this.rank('conflagration') > 0;
    for (const o of this.orbs) {
      if (!o.alive || o.owner !== owner) continue;
      o.px = o.x;
      o.py = o.y;
      // Gentle homing toward the chosen target while it lives.
      if (o.target >= 0) {
        const e = this.enemies[o.target];
        if (e.alive) {
          const want = datan2(e.y - o.y, e.x - o.x);
          const cur = datan2(o.vy, o.vx);
          let d = want - cur;
          while (d > Math.PI) d -= Math.PI * 2;
          while (d < -Math.PI) d += Math.PI * 2;
          const turn = Math.max(-6 * dt, Math.min(6 * dt, d));
          const sp = dhypot(o.vx, o.vy);
          o.vx = dcos(cur + turn) * sp;
          o.vy = dsin(cur + turn) * sp;
        } else o.target = -1;
      }
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.life -= dt;
      // Halls H2b: a hero's shot stops at a sealed room's grates, as foes and heroes do.
      if (o.life <= 0 || (this.hallsOn && grateCut(this.halls!, o.px, o.py, o.x, o.y))) {
        o.alive = false;
        continue;
      }
      let hit = -1;
      this.forEachNear(o.x, o.y, 50, (i) => {
        if (hit >= 0) return;
        const e = this.enemies[i];
        if (i !== o.lastHit && dist2(o.x, o.y, e.x, e.y) <= sq(6 + e.def.radius)) hit = i;
      });
      if (hit < 0) continue;
      // Piercing Cinders: the orb carries on through the horde, but stops on a big foe.
      if (o.pierce > 0 && this.enemies[hit].def.rank === 'normal') {
        o.pierce--;
        o.lastHit = hit;
      } else o.alive = false;
      const e = this.enemies[hit];
      const hx = e.x;
      const hy = e.y;
      this.orbPlant = PLANT.dmg[this.cls] ?? 1;
      this.damageEnemy(hit, o.dmg, true);
      this.orbPlant = 1;
      // Overheat: an orb that hits while the fire runs hot feeds no Heat, so only holding it (the slow drift) scorches.
      if (this.player.heat < OVERHEAT.from) this.addHeat(4 * (1 + 0.35 * this.rank('heatSink')));
      if (burn > 0 && e.alive) {
        e.burnDps = Math.max(e.burnDps, EMBER_SPARKS.burnDps * burn * (1 + 0.15 * this.rank('deepSmoulder')) * this.dmgMult);
        e.burnT = 3;
        e.burnBy = this.acting;
      }
      if (ground > 0) this.addZone(hx, hy, 26 + 8 * ground, ONE_THING.groundDps * ground * this.dmgMult, 2);
      if (boom) {
        this.events.push({ type: 'explode', x: hx, y: hy, r: 48 });
        // The blast also scorches the target itself, so the capstone helps against bosses.
        this.orbPlant = PLANT.dmg[this.cls] ?? 1;
        this.damageEnemy(hit, o.dmg * CAPSTONES_2.conflagSelf, false, true);
        this.forEachNear(hx, hy, 100, (i) => {
          if (i === hit) return;
          const n = this.enemies[i];
          if (dist2(hx, hy, n.x, n.y) <= sq(48 + n.def.radius)) this.damageEnemy(i, o.dmg * 0.6, false);
        });
        this.orbPlant = 1;
      }
    }
  }

  // ---------------------------------------------------------------- enemies

  /**
   * LAST_FOE (batch 16 step 5zzzzzj): a room's big foe, left alone for `after` s with most of its health, cracks. It
   * stays cracked until it falls. Room fights only: a boss has its own Crack, and the first delve's rooms are scripted.
   */
  private lastFoeTick(dt: number): void {
    const room = this.phase === 'fight' && !this.stress && !this.firstDelve && this.aliveEnemies === 1 && this.reinforceN === 0 && this.encounterDef.id !== this.dungeonDef.boss;
    const i = room ? this.enemies.findIndex((o) => o.alive) : -1;
    const e = i >= 0 ? this.enemies[i] : undefined;
    if (!e || e.def.rank === 'normal' || e.def.rank === 'boss' || e.def.hp < LAST_FOE.big || e.def.stationary) { this.lastFoeT = 0; return; }
    if (e.cracked) return;
    this.lastFoeT += dt;
    if (this.lastFoeT < LAST_FOE.after || e.hp < e.maxHp * LAST_FOE.from) return;
    e.cracked = true;
    this.events.push({ type: 'lastCrack', index: i, x: e.x, y: e.y });
  }

  private updateEnemies(dt: number): void {
    this.lastFoeTick(dt);
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      // The enemy acts against its target: swap that hero in so aims and hits land on them.
      let tgt = this.heroes.length > 1 ? this.targetOf(i, dt) : 0;
      // QA and design, 25 Nov (the H2b rule, applied to aim): a foe in a sealed room only goes after heroes inside it.
      // With nobody inside to fight, it holds (a Lob landed past the grate on a hero shut outside, a Ground Pound was
      // cast from 440 away). With one-way grates a hero outside can always walk in.
      const sealed = this.sealedRoomOf(e);
      if (sealed && roomGap(sealed, this.heroPlayer(tgt).x, this.heroPlayer(tgt).y) < 0) tgt = this.heroInRoom(sealed, e.x, e.y);
      if (this.heroes.length > 1 && tgt >= 0) this.use(tgt);
      const p = this.player;
      this.turnFoe(e, p, dt);
      e.px = e.x;
      e.py = e.y;
      if (e.touchCd > 0) e.touchCd -= e.cracked ? dt * LAST_FOE.pace : dt;
      if (e.orbitCd > 0) e.orbitCd -= dt;
      if (e.flash > 0) e.flash -= dt;

      if (e.woundT > 0) e.woundT -= dt;
      if ((e.exposedT ?? 0) > 0) e.exposedT = (e.exposedT ?? 0) - dt;
      if ((e.staggerT ?? 0) > 0) e.staggerT = (e.staggerT ?? 0) - dt;
      if (e.burnT > 0) {
        e.burnT -= dt;
        this.burnTick = true;
        this.damageEnemy(i, e.burnDps * dt, false, true);
        this.burnTick = false;
        if (!e.alive) continue;
      }

      if (tgt < 0) continue; // sealed in with nobody to fight
      if (e.def.stationary) {
        this.runStationary(i, dt);
        continue;
      }
      // BOSSV2 stage 2 (QA, 25 Nov): no hero's stun or shove lands on her on the walk or in the kiln. A stun would
      // stop her clocks here (the kiln's 40 s among them), and a shove would move her off the kiln mouth.
      if (e.kind === 'kilnMother' && this.kmStage === 2) {
        e.stunT = 0;
        if (this.kmInKiln) { e.x = 0; e.y = this.kmSpotY(); }
      }
      if (e.stunT > 0) {
        e.stunT -= dt;
        if (e.lungeW > 0 || e.lungeD > 0) this.stopLunge(i); // a stun breaks a lunge: the lane goes with it
        e.swingT = 0; // and a swing
        continue;
      }

      // Phase 14 X2 Smoldering: a fire circle where it stands every NAMED.smolderEvery s (timed from its spawn, so no new state).
      if (e.named >= 0 && AFFIXES[e.affix] === 'Smoldering') {
        const age = this.time - e.spawnedAt;
        if (Math.floor(age / NAMED.smolderEvery) > Math.floor((age - dt) / NAMED.smolderEvery) && age > dt) {
          this.addTelegraph('circle', e.x, e.y, NAMED.smolderR, 0, 0, NAMED.smolderDelay, NAMED.smolderDmg, 'hit', -1, e.def.name, 'Smoldering fire');
        }
      }
      let speed = e.castId ? 0 : this.foeWalk(e) * this.foePace(e) * (e.named >= 0 && AFFIXES[e.affix] === 'Swift' ? NAMED.swift : 1);
      if (e.def.rank === 'boss' && this.bossEnraged) speed = this.furyOn(e) ? Math.min(speed * 1.6, BOSS_FURY.walkCap) : speed * 1.6;
      if (e.def.rank === 'boss' && (e.restN ?? 0) > 0) speed *= RESTLESS.speed;
      if (e.restHound) speed *= e.kind === 'snuffer' ? RESTLESS.snuffers.speed : RESTLESS.hounds.speed;
      if ((e.slowUntil ?? 0) > this.time) speed *= 1 - (e.slowMult ?? 0);
      // Thin Ice: Nhevra holds her ground while the river is cracked, so her strip stays hers.
      if (e.kind === 'nhevra' && this.cracks.some((c) => c.alive)) speed = 0;
      // RESTLESS Fork Leap: in the air Cousin Fork goes where her leap takes her (World.forkLeapTick), not after a hero.
      if (e.kind === 'ysmeret' && this.cfClock.leapAt > 0) speed = 0;
      // The Wrackline: Shoal Lurkers ride the Ebb toward you.
      if (e.kind === 'shoalLurker' && this.ebbT > 0) speed *= WRACK.lurkerSurge;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = dhypot(dx, dy) || 1;
      let mx = (dx / d) * speed;
      let my = (dy / d) * speed;
      // Phase 18 Halls: a foe that can't walk straight at its hero heads round the wall, room to room.
      let roundWall = false;
      if (this.hallsOn) {
        e.way.r = e.def.radius;
        const wp = hallsWay(this.halls!, e.x, e.y, p.x, p.y, BOT_WALK_STEP, false, e.way);
        if (wp.x !== p.x || wp.y !== p.y) {
          const wx = wp.x - e.x, wy = wp.y - e.y, wd = dhypot(wx, wy) || 1;
          mx = (wx / wd) * speed;
          my = (wy / wd) * speed;
          roundWall = true;
        }
      }
      // FOE_AI (Steve, 26 Nov: "They just walk towards you"): with a clear path, a chaser cuts you off, comes in from its
      // own side and sways, so running a circle no longer drags the pack behind you in a line.
      if (!roundWall && speed > 0 && !FOE_AI_OWN_MOVE.has(e.kind) && e.def.rank !== 'boss') {
        const v = this.chaseDir(i, p, dx, dy, d, speed, dt);
        mx = v.x * speed;
        my = v.y * speed;
      }
      // The opening's hounds don't lunge: red on the floor is R3's lesson (FIRST_DELVE.hound).
      // Off the Leash (an Omen, CP5): every chaser lunges, not only the pack hunters.
      const lunger = FOE_AI_LUNGERS.has(e.kind) || (this.hasOmen('offTheLeash') && !FOE_AI_OWN_MOVE.has(e.kind));
      if (lunger && e.def.rank !== 'boss' && (!this.firstDelve || e.restHound)) {
        const l = this.runLunge(i, p, d, dt, speed);
        if (l) { mx = l.x; my = l.y; }
      }
      // Combat pass step 2 (BOSS_RUSH): a walking boss rushes a hero who keeps out of her reach.
      if (e.def.rank === 'boss' && BOSS_RUSH.names[e.kind] && !roundWall) {
        const l = this.runBossRush(i, p, d, dt, speed);
        if (l) { mx = l.x; my = l.y; }
      }
      // BOSS_ROOM: a solo boss and the foes she calls stop at arm's length instead of walking on to your very spot.
      if (this.heroes.length === 1 && this.bossUp && !roundWall && e.lungeW <= 0 && e.lungeD <= 0 && (e.def.rank === 'boss' ? !(e.kind === 'kilnMother' && this.kmStage === 2) : !FOE_AI_OWN_MOVE.has(e.kind))) {
        const m = this.bossRoom(e, dx, dy, d, speed);
        if (m) { mx = m.x; my = m.y; }
      }
      // Hold the hearth: a Douser runs for the brazier, not its hero (HEARTH_JOB).
      if (this.hearthJob && e.lungeW <= 0 && e.lungeD <= 0) {
        const h = this.hearthWalk(i, speed);
        if (h) { mx = h.x; my = h.y; }
      }
      // V1: an Ember Spitter keeps its distance: it backs off when you close in and circles at range.
      if (SPITTERS.has(e.kind)) {
        if (d < VARIETY.spitterNear) { mx = -mx; my = -my; }
        else if (d < VARIETY.spitterFar) { const s = i % 2 ? 0.5 : -0.5; const tx = -my * s; my = mx * s; mx = tx; }
      }
      // Phase 16 U2: the Ashwall turns its shield to the hero (slowly) and plants itself in front of the nearest foe it guards.
      if (e.kind === 'ashwall') {
        const want = datan2(dy, dx);
        const step = ASHWALL.turn * dt;
        const diff = angleDiff(want, e.aux);
        e.aux = angleDiff(e.aux + Math.max(-step, Math.min(step, diff)), 0);
        const g = this.ashwallWard(i);
        if (g >= 0) {
          const o = this.enemies[g];
          const ox = p.x - o.x, oy = p.y - o.y, od = dhypot(ox, oy) || 1;
          const gx = o.x + (ox / od) * ASHWALL.guardGap - e.x, gy = o.y + (oy / od) * ASHWALL.guardGap - e.y;
          const gd = dhypot(gx, gy);
          mx = gd > 8 ? (gx / gd) * speed : 0;
          my = gd > 8 ? (gy / gd) * speed : 0;
        }
      }
      // Phase 16 U2: the Dimhorn shuns the light. It hangs just outside its hero's coal light; time out of every coal's
      // light (aux) builds toward its Dark Call, and inside one it drains and the horn can't sound.
      if (e.kind === 'dimhorn') {
        const lit = this.warmthAt(e.x, e.y, e.def.radius) > 0;
        if (!e.castId) {
          e.aux = lit ? Math.max(0, e.aux - dt * DIMHORN.drain) : e.aux + dt;
          if (!lit && e.aux >= DIMHORN.callAt && e.aux2 < DIMHORN.maxCalls) this.startCast(i, 'darkCall', 'Dark Call', DIMHORN.callCast, false);
        }
        const R = (p.coal ? p.coalR ?? this.coalMaxR : COLD.minR) + DIMHORN.hang;
        if (d < R) { mx = -mx; my = -my; }
        else if (d < R + DIMHORN.band) { const tx = -my * 0.6; my = mx * 0.6; mx = tx; }
      }
      // Phase 16 U2: the Lampeye's gaze (aux) builds while it can see its hero and fades while a pillar is between
      // them. Full, it starts its Searing Look (a cast, so a hero can still step behind a pillar).
      if (e.kind === 'lampeye' && !e.castId) {
        if (this.lampeyeSees(e, p.x, p.y)) e.aux = Math.min(LAMPEYE.full, e.aux + dt);
        else e.aux = Math.max(0, e.aux - dt * LAMPEYE.fade);
        if (e.aux >= LAMPEYE.full) {
          this.startCast(i, 'searingLook', 'Searing Look', LAMPEYE.lookCast, false);
        }
        // It keeps its distance, so its gaze crosses the room.
        if (d < LAMPEYE.keep) { mx = -mx; my = -my; }
      }
      // Phase 16 U2: the Ballast drops anchor after `plantDelay` s with its hero in reach, and pulls it up `unplant`
      // s after they leave it. `aux` counts toward planting (>= plantDelay is planted); `aux2` counts the time out of reach.
      if (e.kind === 'ballast') {
        const inReach = d < BALLAST.reach + e.def.radius;
        if (e.aux >= BALLAST.plantDelay) {
          e.aux2 = inReach ? 0 : e.aux2 + dt;
          if (e.aux2 >= BALLAST.unplant) { e.aux = 0; e.aux2 = 0; this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'unanchor', name: 'Weighs Anchor' }); }
        } else if (inReach) {
          e.aux += dt;
          if (e.aux >= BALLAST.plantDelay) { e.aux2 = 0; e.abilityT = Math.min(e.abilityT, BALLAST.slamFirst); this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'anchor', name: 'Drops Anchor' }); }
        } else e.aux = Math.max(0, e.aux - dt);
        if (e.aux >= BALLAST.plantDelay) { mx = 0; my = 0; }
      }
      // V1: an Ashbuck mid-charge runs straight down its lane, fast, and doesn't steer.
      if (like(e.kind) === 'ashbuck' && e.aux2 > 0) {
        e.aux2 -= dt;
        mx = dcos(e.aux) * VARIETY.chargeSpeed;
        my = dsin(e.aux) * VARIETY.chargeSpeed;
      }

      // BOSSV2 stage 2: she walks to the kiln mouth and climbs in.
      if (e.kind === 'kilnMother' && this.kmStage === 2) {
        const sy = this.kmSpotY(), kx = -e.x, ky = sy - e.y, kd = dhypot(kx, ky);
        const run = e.def.speed * KILN_V2.walkIn;
        if (kd > 4) { mx = (kx / kd) * Math.min(run, kd / (dt * this.moveScale)); my = (ky / kd) * Math.min(run, kd / (dt * this.moveScale)); }
        else { mx = 0; my = 0; e.x = 0; e.y = sy; if (!this.kmInKiln) { this.kmInKiln = true; this.kmClock.kiln = 0; if (e.castId) this.cancelCast(i); this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'kmKiln', name: 'Into the Kiln' }); } }
      }
      // Separation so a group reads as separate foes, not a single blob.
      if (e.def.rank !== 'boss') {
        let sx = 0;
        let sy = 0;
        let count = 0;
        this.forEachNear(e.x, e.y, 30, (j) => {
          if (j === i || count > 6) return;
          const o = this.enemies[j];
          const ox = e.x - o.x;
          const oy = e.y - o.y;
          const dd = ox * ox + oy * oy;
          const min = e.def.radius + o.def.radius;
          if (dd > 0.0001 && dd < min * min) {
            const inv = 1 / Math.sqrt(dd);
            sx += ox * inv;
            sy += oy * inv;
            count++;
          }
        });
        mx += sx * speed * 0.9;
        my += sy * speed * 0.9;
      }

      // Despawn stragglers that fall far behind; they respawn ahead.
      if (e.def.rank === 'normal' && d > SPAWN_RADIUS * 1.5 && !this.hallsOn) {
        this.relocate(e);
        continue;
      }

      // Design, 25 Nov (H3a): on a Halls map a Sluice Crawler keeps the arena's speed. At 1.25x it walked its friends into
      // its own Bloom before the burst (inside a Bloom 52% of the time vs 34% in the arena).
      const ms = like(e.kind) === 'sluiceCrawler' ? 1 : this.moveScale;
      if (e.swingT > 0) { const k = this.paceShare(FOE_PACE.windMove / FOE_SWING.windMove) * FOE_SWING.windMove; mx *= k; my *= k; } // it slows to swing (still stepping in under FOE_PACE)
      e.x += mx * dt * ms;
      e.y += my * dt * ms;
      this.clampArena(e, e.def.radius);
      // The Wrackline: Shoal Lurkers swim; they can't climb onto a raft, so they circle its edge.
      // H3d (design, 25 Nov): on a Halls map, while the Ebb pulls, no foe can climb onto an afloat raft (the Lurkers' rule
      // for every foe but a boss), so a hero on a raft is safe until the water stops. The arena keeps its rule.
      if ((e.kind === 'shoalLurker' || (this.hallsOn && this.ebbT > 0 && e.def.rank !== 'boss')) && this.rafts.length) this.keepOffRafts(e);

      if (e.def.rank !== 'normal' && e.lungeW <= 0 && e.lungeD <= 0) this.runAbilities(i, dt); // no Snap mid-lunge

      // Steve, 28 Nov: "Something needs to cast or attack you to hurt you." No foe hurts by touch. Bosses in NO_TOUCH
      // only hurt with their own warned moves (CP4 melee answers; Uncle Glut's blow on his tank is his Chomp); every
      // other foe, the Colossus, the Furnace Regent and Grandmother Slag included, swings (runSwing).
      if (!NO_TOUCH.has(e.kind)) this.runSwing(i, p, dt);
    }
    this.use(0);
  }

  /** Removes an enemy without a kill (no loot, no credit). */
  private despawn(i: number): void {
    const e = this.enemies[i];
    if (e.castId) this.cancelCast(i);
    e.alive = false;
    this.aliveEnemies--;
  }

  private relocate(e: Enemy): void {
    const a = this.rng.next() * Math.PI * 2;
    e.x = e.px = this.player.x + dcos(a) * SPAWN_RADIUS;
    e.y = e.py = this.player.y + dsin(a) * SPAWN_RADIUS;
  }

  /** Rifts spawn ashlings; acolytes channel heals into the boss. */
  private runStationary(i: number, dt: number): void {
    const e = this.enemies[i];
    if (e.kind === 'kilnBellows') return; // BOSSV2: they only stand and wait to be broken
    if (e.kind === 'courtSeal') { this.sealCast(i, dt); return; } // Break the seals (SEAL_JOB)
    if (e.kind === 'glassDouble') { e.abilityT -= dt; this.runGlassDouble(i, dt); return; } // RESTLESS, the Glass Heir
    if (like(e.kind) === 'rift') {
      e.abilityT -= dt;
      const swarm: EnemyKind = SPILLS[e.kind] ?? 'ashling';
      if (e.abilityT <= 0) {
        e.abilityT = 3;
        // V1: in a dungeon fight a Rift keeps at most `riftCap` Ashlings out, so the swarm stays readable.
        let out = 0;
        if (!this.stress) for (const o of this.enemies) if (o.alive && o.kind === swarm) out++;
        const n = Math.min(3, this.stress ? 3 : VARIETY.riftCap - out);
        for (let k = 0; k < n; k++) {
          const a = this.rng.next() * Math.PI * 2;
          this.spawn(swarm, e.x + dcos(a) * 40, e.y + dsin(a) * 40);
        }
        if (n > 0 && !this.stress) this.events.push({ type: 'riftSpawn', index: i, n });
      }
      return;
    }
    const ward = like(e.kind) === 'acolyte' ? e.aux2 : -1;
    if (ward >= 0) {
      const b = this.enemies[ward];
      if (b.alive && b.def.rank !== 'normal') {
        // Acolytes circle their ward and channel Kindle into it, a steady heal.
        // The answer is to kill them (see the ACOLYTE note on why it isn't a cast).
        e.aux += 0.35 * dt;
        e.x = b.x + dcos(e.aux) * ACOLYTE_RING;
        e.y = b.y + dsin(e.aux) * ACOLYTE_RING;
        // A ward near the wall would swing its acolytes outside it, out of reach (QA, Y8): keep them in.
        this.clampArena(e, e.def.radius);
        b.hp = Math.min(b.maxHp, b.hp + b.maxHp * ACOLYTE.heal * dt * this.healTakenMult(b));
      }
    }
    // Steve, 28 Nov: no touch damage. A Wall Crack, a Censer, a Craw and the Kiln Bellows only stand there.
  }

  /**
   * FOE_SWING (Steve, 28 Nov: no touch damage; "something needs to cast or attack you to hurt you"). A foe with its hero
   * in reach plants its feet and winds up for `wind` s (drawn: it rears back and a small red arc shows in front of it),
   * then swings: the hero still in the arc and in reach takes `hit` times the foe's damage. It swings again `every` s
   * after that. Step back or roll out of the arc and it misses. A Snuffer's swing also drinks the hero's light.
   */
  private runSwing(i: number, p: Player, dt: number): void {
    const e = this.enemies[i];
    const reach = e.def.radius + PLAYER_RADIUS + FOE_SWING.reach;
    const dx = p.x - e.x, dy = p.y - e.y;
    if (e.swingT > 0) {
      e.swingT -= dt;
      if (e.swingT > 0) return;
      e.swingT = 0;
      e.touchCd = FOE_SWING.every; // the client's attack pose starts on this
      if (p.hp <= 0 || dx * dx + dy * dy > reach * reach || Math.abs(angleDiff(datan2(dy, dx), e.swingA)) > FOE_SWING.arc / 2) return;
      const boss = e.def.rank === 'boss';
      const mult = boss && this.bossEnraged ? 2.5 : 1;
      this.swinging = true;
      this.hurtPlayer(e.def.damage * (boss ? FOE_SWING.bossHit : FOE_SWING.hit * this.paceShare(FOE_PACE.swingHit)) * mult * this.tierDamage, i);
      this.swinging = false;
      if (e.kind === 'snuffer' && p.coal !== undefined) p.coal = Math.max(0, p.coal - COLD.snufferDim);
      return;
    }
    if (e.touchCd > 0 || e.castId || e.lungeW > 0 || e.lungeD > 0 || e.def.damage <= 0) return;
    if (like(e.kind) === 'ashbuck' && e.aux2 > 0) return; // mid-charge it runs its lane
    const start = reach + FOE_SWING.start;
    if (p.hp > 0 && dx * dx + dy * dy < start * start) {
      e.swingT = e.def.rank === 'boss' ? FOE_SWING.bossWind : FOE_SWING.wind;
      e.swingA = datan2(dy, dx);
      this.events.push({ type: 'foeSwing', index: i, x: e.x, y: e.y, boss: e.def.rank === 'boss' });
    }
  }

  /**
   * FOE_AI: the way a chaser walks when its path is clear (a unit vector). It aims `lead` s ahead of where its hero is
   * running (at most `leadMax` px), comes in from its own side (`flank`), and sways (`weave`). Both side pulls fade out
   * inside `close` px, so the last steps are straight at you and hits still land.
   */
  private chaseDir(i: number, p: Player, dx: number, dy: number, d: number, speed: number, dt: number): { x: number; y: number } {
    let vx = (p.x - p.px) / dt, vy = (p.y - p.py) / dt;
    const vs = dhypot(vx, vy);
    if (vs > FOE_AI.heroTop) { vx *= FOE_AI.heroTop / vs; vy *= FOE_AI.heroTop / vs; } // a blink isn't a run
    const ahead = Math.min(FOE_AI.lead, d / Math.max(1, speed * this.moveScale));
    let ax = vx * ahead, ay = vy * ahead;
    const al = dhypot(ax, ay);
    if (al > FOE_AI.leadMax) { ax *= FOE_AI.leadMax / al; ay *= FOE_AI.leadMax / al; }
    const tx = dx + ax, ty = dy + ay, td = dhypot(tx, ty) || 1;
    const ux = tx / td, uy = ty / td;
    const fade = Math.max(0, Math.min(1, (d - FOE_AI.close) / (FOE_AI.far - FOE_AI.close)));
    const side = foeHash(i, 1) < 0.5 ? -1 : 1;
    const sway = dsin(this.time * Math.PI * 2 * FOE_AI.weaveHz + foeHash(i, 2) * Math.PI * 2);
    const k = fade * (side * FOE_AI.flank + sway * FOE_AI.weave);
    const wx = ux - uy * k, wy = uy + ux * k, wl = dhypot(wx, wy) || 1;
    return { x: wx / wl, y: wy / wl };
  }

  /** A lunge lane's length: FOE_AI.lungeLen, longer under Long Lunges (a tier rule). */
  get lungeLen(): number {
    return FOE_AI.lungeLen * (this.hasRule('longLunges') ? TIER_RULE_TUNING.lungeLen : 1);
  }

  /**
   * FOE_AI lunge: from `lungeMin` to `lungeMax` away, now and then a chaser stops, shows a red lane `lungeLen` long for
   * `lungeWind` s, then dashes down it. The lane hits like `lungeHit` touches. At most `lungeCap` foes lunge at once, so
   * the floor stays readable on a phone. Returns the move to use this step, or null to keep walking.
   */
  private runLunge(i: number, p: Player, d: number, dt: number, speed: number): { x: number; y: number } | null {
    const e = this.enemies[i];
    if (e.lungeD > 0) {
      e.lungeD -= dt;
      return { x: dcos(e.lungeA) * FOE_AI.lungeSpeed, y: dsin(e.lungeA) * FOE_AI.lungeSpeed };
    }
    if (e.lungeW > 0) {
      e.lungeW -= dt;
      if (e.lungeW <= 0) {
        e.lungeW = 0;
        e.lungeD = this.lungeLen / (FOE_AI.lungeSpeed * this.moveScale); // run the lane it showed, no further
      }
      return { x: 0, y: 0 };
    }
    e.lungeT -= dt;
    if (e.lungeT > 0 || e.castId || speed <= 0 || d < FOE_AI.lungeMin || d > FOE_AI.lungeMax) return null;
    let busy = 0;
    for (const o of this.enemies) if (o.alive && (o.lungeW > 0 || o.lungeD > 0)) busy++;
    if (busy >= FOE_AI.lungeCap) { e.lungeT = 0.5; return null; }
    e.lungeT = FOE_AI.lungeEvery * (this.hasRule('restlessPacks') ? TIER_RULE_TUNING.lungeEvery : 1) * (0.75 + 0.5 * foeHash(i, 4 + Math.floor(this.time)));
    e.lungeW = FOE_AI.lungeWind;
    e.lungeA = datan2(p.y - e.y, p.x - e.x);
    this.addTelegraph('cone', e.x, e.y, this.lungeLen + e.def.radius, e.lungeA, FOE_AI.lungeArc, FOE_AI.lungeWind, e.def.damage * FOE_AI.lungeHit, 'hit', i, undefined, LUNGE_BLOW);
    return { x: 0, y: 0 };
  }

  /**
   * BOSS_RUSH (combat pass step 2; Steve, 4 Dec: "I just ran in circles around the first boss"). Once her target has stayed
   * more than `far` from her for `farFor` s, she plants and shows a red lane for `wind` s at where that hero is heading
   * (`lead` of their run over the wind-up, so a steady circle or a straight run away runs into it), then rushes down it
   * `over` past the aim. Stopping, turning back or rolling across takes a hero out of it; a stun breaks it (stopLunge).
   * Uses the lunge fields (lungeT cooldown, lungeW wind-up, lungeD dash, lungeA angle); her own moves wait while she rushes.
   * Returns the move to use this step, or null to keep walking.
   */
  private runBossRush(i: number, p: Player, d: number, dt: number, speed: number): { x: number; y: number } | null {
    const e = this.enemies[i];
    const R = BOSS_RUSH, open = this.kmOpen > 0 && e.kind === 'kilnMother';
    if (e.lungeD > 0) {
      e.lungeD -= dt;
      return { x: dcos(e.lungeA) * R.speed, y: dsin(e.lungeA) * R.speed };
    }
    if (e.lungeW > 0) {
      e.lungeW -= dt;
      if (e.lungeW <= 0) {
        e.lungeW = 0;
        e.lungeD = (e.rushLen ?? 0) / (R.speed * this.moveScale); // run the lane she showed, no further
        this.events.push({ type: 'charge', index: i });
      }
      return { x: 0, y: 0 };
    }
    if (e.lungeT > 0) e.lungeT -= dt;
    const far = open ? R.farOpen : R.far;
    e.farT = d > far ? (e.farT ?? 0) + dt : 0;
    // Not mid-cast, not while she can't walk (Thin Ice, Aunt Ebb), not on the Kiln Mother's walk into the kiln.
    if (e.farT < R.farFor || e.lungeT > 0 || e.castId || speed <= 0 || (e.kind === 'kilnMother' && this.kmStage === 2)) return null;
    // Aim where the hero is heading: their run this step (a roll or a Blink counts as no more than a run), `lead` of the wind-up ahead.
    const wind = this.kmShow(R.wind);
    const v = this.heroRun(p);
    const ax = p.x + v.x * wind * R.lead, ay = p.y + v.y * wind * R.lead;
    const ad = dhypot(ax - e.x, ay - e.y) || 1;
    const len = Math.min(R.maxLen, ad + R.over);
    e.farT = 0;
    e.lungeT = R.every;
    e.lungeW = wind;
    e.lungeA = datan2(ay - e.y, ax - e.x);
    e.rushLen = len;
    const dmg = open ? FIRST_DELVE.boss.swipeDamage : e.def.damage * R.hit;
    this.addTelegraph('cone', e.x, e.y, len, e.lungeA, 2 * datan((e.def.radius + R.width) / len), wind, dmg, 'hit', i, undefined, BOSS_RUSH.names[e.kind]);
    this.events.push({ type: 'bossRush', index: i, name: BOSS_RUSH.names[e.kind] ?? 'Rush' });
    return { x: 0, y: 0 };
  }

  /**
   * BOSS_ROOM: how a foe in a solo boss fight moves once it is `gap` from touching you: it stands, or, when it is below you
   * on the screen (where its body hides you), walks round you to your side. Null while it is further off: it walks as ever.
   * Never out of its swing's reach (FOE_SWING.reach), so it hits as before.
   */
  private bossRoom(e: Enemy, dx: number, dy: number, d: number, speed: number): { x: number; y: number } | null {
    if (e.kind === 'snuffer') return this.snufferRoom(e, dx, dy, d, speed);
    if (d > e.def.radius + PLAYER_RADIUS + BOSS_ROOM.gap) return null;
    const below = -dy / d; // 1: straight below you
    if (below <= BOSS_ROOM.below || speed <= 0) return { x: 0, y: 0 };
    // Round the nearer side.
    const side = dx === 0 ? 1 : -Math.sign(dx), k = speed * BOSS_ROOM.round;
    return { x: side * below * k, y: -Math.sqrt(1 - below * below) * k };
  }

  /**
   * bossRoom for the Banked Queen's Snuffers (batch 16 step 5zzzzzn: "I lost my hero under them"): up to six at once, whose
   * leaps end on your spot. They keep `snuffGap` off you, step back out when they land nearer, and leave your column whether
   * they are below you or above, so they stand at your sides.
   */
  private snufferRoom(e: Enemy, dx: number, dy: number, d: number, speed: number): { x: number; y: number } | null {
    const reach = e.def.radius + PLAYER_RADIUS + BOSS_ROOM.snuffGap;
    if (d > reach) return null;
    const below = -dy / d, inColumn = Math.abs(below) > BOSS_ROOM.below, tooNear = d < reach - 4;
    let x = 0, y = 0;
    if (tooNear) { x += d < 1 ? 1 : -dx / d; y += d < 1 ? 0 : -dy / d; }
    if (inColumn) { x += (dx === 0 ? 1 : -Math.sign(dx)) * Math.abs(below); y -= Math.sign(below) * Math.sqrt(1 - below * below); }
    const l = dhypot(x, y) || 1;
    return { x: (x / l) * speed, y: (y / l) * speed };
  }

  /**
   * RESTLESS (Steve, 11 Dec: "if you don't get hit on a boss for like X seconds it needs to... do something different...
   * maybe summon some enemies"). Once she has gone `after` s without landing a hit on anyone, she grows restless: her
   * name and move show for `warn` s (Halls-scaled), then the move lands. Each time it lands before she hits someone, the
   * next one is bigger; while restless she walks `speed` x faster. A hit she lands (World.hurtPlayer) calms her: clock and
   * count start again. Not while she's casting or hidden in the kiln (her stage 2), or on the way into it.
   */
  private runRestless(i: number, dt: number): void {
    const e = this.enemies[i];
    const R = RESTLESS, move = R.moves[e.kind]!;
    if (e.kind === 'kilnMother' && (this.kmStage === 2 || this.kmInKiln)) { e.restCalm = 0; e.restWarn = 0; return; }
    // Cousin Fork's flames (stage 2) stay on their spots, and a flame left alone already flares: no Fork Leap there.
    if (e.kind === 'ysmeret' && this.ysStage === 2) { e.restCalm = 0; e.restWarn = 0; return; }
    if ((e.restWarn ?? 0) > 0) {
      e.restWarn = (e.restWarn ?? 0) - dt;
      // The Banked Queen (#1086): her Snuffers don't rise while a gold ring is up or her Snuffed Out is coming.
      if (e.restWarn <= 0 && e.kind === 'nhevra' && (this.bqClock.darkAt > 0 || this.telegraphs.some((t) => t.alive && t.kind === 'soak'))) {
        e.restWarn = 0.25;
        return;
      }
      // Aunt Ebb (#1086): her Flood Tide waits while the Ebb warns or pulls or would before it lands (everyone runs for a
      // raft then), while a gold ring or a together mark is up, and while any mark of her own (a Tide Lane, her Flood) is.
      if (e.restWarn <= 0 && e.kind === 'hessa' && this.ebbFloodHeld(i)) {
        e.restWarn = 0.25;
        return;
      }
      // The Iron Uncle (#1086): his Iron Hook waits while he casts, his Hammer Run or Homeward Hammer is out, an Ironload
      // or Red Iron mark is up, or a gold ring is.
      if (e.restWarn <= 0 && e.kind === 'ondrel' && this.uncleHookHeld(e)) {
        e.restWarn = 0.25;
        return;
      }
      // Cousin Stamp (#1086): his Stamp Row waits while he casts, the belt is about to flip, a gold ring (Downstroke) or
      // Hot Blanks mark is up, or any mark of his own (Rivets, Die Cut, Punch Line, a Fury stamp) is.
      if (e.restWarn <= 0 && e.kind === 'oskel' && this.stampRowHeld(i)) {
        e.restWarn = 0.25;
        return;
      }
      // Cousin Fork (#1086): her Fork Leap waits while she casts, her vents are open or rolling, a gold ring or together
      // mark is up, or any mark of her own (a Fork Fire tine) is.
      if (e.restWarn <= 0 && e.kind === 'ysmeret' && this.forkLeapHeld(i)) {
        e.restWarn = 0.25;
        return;
      }
      if (e.restWarn <= 0) {
        e.restWarn = 0;
        e.restN = (e.restN ?? 0) + 1;
        this.restlessMove(i, e.restN);
        this.events.push({ type: 'bossRestless', index: i, name: move, stage: 'go', count: e.restN });
      }
      return;
    }
    e.restCalm = (e.restCalm ?? 0) + dt;
    if (e.restCalm < R.after || e.castId) return;
    e.restCalm = 0;
    e.restWarn = this.kmShow(R.warn);
    this.events.push({ type: 'bossRestless', index: i, name: move, stage: 'warn', count: (e.restN ?? 0) + 1 });
  }

  /**
   * RESTLESS: her move, the `n`th since she last landed a hit. The Kiln Mother: Hounds out of the clay round her. The
   * Dowager Bellows: Bellows Draw, a fire cone at the hero that lands after `draw.time` s while her bellows pull everyone in.
   */
  private restlessMove(i: number, n: number): void {
    const e = this.enemies[i];
    if (e.kind === 'maelra') {
      const D = RESTLESS.draw, grow = 1 + D.grow * (Math.min(n, D.cap) - 1);
      const p = this.player;
      this.bfDraw = { t: D.time, pull: D.pull * grow };
      const a = datan2(p.y - e.y, p.x - e.x);
      this.artMark('gust', this.addTelegraph('cone', e.x, e.y, D.reach, a, D.arc, D.time, D.damage * grow, 'hit', i));
      e.abilityT = Math.max(e.abilityT, D.time + 0.4);
      return;
    }
    if (e.kind === 'lensmother') {
      // Glass Doubles: small glass copies of her stand up in the hero's path, `ahead` px on along their run (away from
      // her if they stand still), `gap` px apart across it. Each one beams at the hero; one hit breaks it.
      const G = RESTLESS.glass, p = this.player;
      let up = 0;
      for (const f of this.enemies) if (f.alive && f.kind === 'glassDouble') up++;
      const count = Math.min(G.cap, G.first + n - 1, G.alive - up);
      const v = this.heroRun(p);
      const run = dhypot(v.x, v.y) > G.still ? datan2(v.y, v.x) : datan2(p.y - e.y, p.x - e.x);
      const nx = -dsin(run), ny = dcos(run);
      for (let k = 0; k < count; k++) {
        const off = (k - (count - 1) / 2) * G.gap;
        const spot = { x: p.x + dcos(run) * G.ahead + nx * off, y: p.y + dsin(run) * G.ahead + ny * off };
        const r = ENEMIES.glassDouble.radius;
        // Not inside a pillar (melee couldn't reach it to break it), and on the floor.
        for (const q of this.pillars) {
          const d = dhypot(spot.x - q.x, spot.y - q.y), need = q.r + r + 4;
          if (d < need) { const a = d > 0 ? datan2(spot.y - q.y, spot.x - q.x) : run; spot.x = q.x + dcos(a) * need; spot.y = q.y + dsin(a) * need; }
        }
        this.clampArena(spot, r);
        const j = this.spawn('glassDouble', spot.x, spot.y);
        if (j < 0) continue;
        const g = this.enemies[j];
        g.maxHp = g.hp = 1;
        g.ward = 0;
        g.warded = false;
        g.abilityT = G.firstBeam + k * G.stagger;
        g.aux = G.life;
        g.aux2 = 1 + G.grow * (Math.min(n, G.growCap) - 1);
        this.events.push({ type: 'slam', x: spot.x, y: spot.y, r: 30 });
      }
      return;
    }
    if (e.kind === 'nhevra') {
      // Snuffer Hunt: Snuffers rise out of the ice round the hero, the first one ahead on their run.
      const S = RESTLESS.snuffers, p = this.player;
      let up = 0;
      for (const f of this.enemies) if (f.alive && f.restHound) up++;
      const count = Math.min(S.cap, S.first + n - 1, S.alive - up);
      const v = this.heroRun(p);
      const run = dhypot(v.x, v.y) > RESTLESS.glass.still ? datan2(v.y, v.x) : datan2(p.y - e.y, p.x - e.x);
      for (let k = 0; k < count; k++) {
        const a = run + (k * 2 * Math.PI) / count;
        const spot = { x: p.x + dcos(a) * S.ring, y: p.y + dsin(a) * S.ring };
        this.clampArena(spot, ENEMIES.snuffer.radius);
        const j = this.spawn('snuffer', spot.x, spot.y);
        if (j < 0) continue;
        const h = this.enemies[j];
        h.maxHp = h.hp = h.maxHp * S.hp;
        h.lungeT = Math.max(h.lungeT, S.lungeWait);
        h.restHound = true;
        this.events.push({ type: 'slam', x: spot.x, y: spot.y, r: 30 });
      }
      return;
    }
    if (e.kind === 'hessa') {
      this.ebbFloodTide(i, n);
      return;
    }
    if (e.kind === 'ondrel') {
      this.uncleIronHook(i, n);
      return;
    }
    if (e.kind === 'oskel') {
      this.cousinStampRow(i, n);
      return;
    }
    if (e.kind === 'ysmeret') {
      this.cousinForkLeap(i, n);
      return;
    }
    if (e.kind !== 'kilnMother') return;
    const H = RESTLESS.hounds, open = this.kmOpen > 0;
    let called = 0;
    for (const f of this.enemies) if (f.alive && f.restHound) called++;
    const count = Math.min(H.cap, H.first + n - 1, H.alive - called);
    const toHero = datan2(this.player.y - e.y, this.player.x - e.x);
    for (let k = 0; k < count; k++) {
      // Spread on her far side and flanks, so they come round her at the hero rather than spawning on top of them.
      const a = toHero + Math.PI + (k - (count - 1) / 2) * H.spread;
      const j = this.spawn('cinderhound', e.x + dcos(a) * (e.def.radius + H.gap), e.y + dsin(a) * (e.def.radius + H.gap));
      if (j < 0) continue;
      const h = this.enemies[j];
      h.maxHp = h.hp = h.maxHp * (open ? H.hpOpen : H.hp);
      h.lungeT = Math.max(h.lungeT, H.lungeWait);
      h.restHound = true;
    }
  }

  /** RESTLESS Fork Leap: true while something else is already the answer on screen (#1086), so her leap waits. */
  private forkLeapHeld(i: number): boolean {
    const e = this.enemies[i];
    return !!e.castId || this.telegraphs.some((t) => t.alive && t.kind === 'soak') || !this.forkTurn('leap');
  }

  /**
   * RESTLESS Fork Leap (Cousin Fork's move): she leaps at the farthest living hero. A red ring `r` px shows where she will
   * come down: on their spot, led `lead` s along their run (at most `leadMax` px), so a hero who keeps running straight
   * runs into it. She flies there over `show` s and slams on landing: `damage` to everyone in the ring (x1 + `grow` a
   * repeat, `growCap` times, before tierDamage). Turn, stop or roll out of the ring and she lands beside you, not on you.
   * Her vents, Scatter Embers, Bellow Slam and Fork Fire wait until she is down.
   */
  private cousinForkLeap(i: number, n: number): void {
    const e = this.enemies[i];
    const L = RESTLESS.leap, c = this.cfClock;
    let far = -1, best = -1;
    for (let k = 0; k < this.heroes.length; k++) {
      const q = this.heroPlayer(k);
      if (q.hp <= 0) continue;
      const d = dist2(q.x, q.y, e.x, e.y);
      if (d > best) { best = d; far = k; }
    }
    if (far < 0) return;
    const q = this.heroPlayer(far);
    const v = this.heroRun(q);
    const sp = dhypot(v.x, v.y);
    const lead = sp > L.still ? Math.min(L.leadMax, sp * L.lead) : 0;
    const spot = { x: q.x + (sp > 0 ? (v.x / sp) * lead : 0), y: q.y + (sp > 0 ? (v.y / sp) * lead : 0) };
    this.clampArena(spot, e.def.radius);
    const dmg = L.damage * (1 + L.grow * (Math.min(n, L.growCap) - 1));
    this.artMark('flame', this.addTelegraph('circle', spot.x, spot.y, L.r, 0, 0, L.show, dmg, 'hit', i), RESTLESS.moves.ysmeret); // scaled by tier as it lands
    c.leapAt = L.show;
    c.leapLen = L.show;
    c.leapFx = e.x; c.leapFy = e.y;
    c.leapX = spot.x; c.leapY = spot.y;
    const done = L.show + 0.5;
    c.restUntil = this.time + done;
    this.twinVentT = Math.max(this.twinVentT, done);
    this.scatterT = Math.max(this.scatterT, done);
    this.bellowT = Math.max(this.bellowT, done);
    c.fork = Math.max(c.fork, done);
    this.tgT = Math.max(this.tgT, done + 0.5);
  }

  /** RESTLESS Fork Leap in the air: she flies from where she leapt to her ring, and lands (a slam) when it does. */
  private forkLeapTick(i: number, dt: number): void {
    const c = this.cfClock;
    if (c.leapAt <= 0) return;
    const e = this.enemies[i];
    c.leapAt = Math.max(0, c.leapAt - dt);
    const f = c.leapLen > 0 ? 1 - c.leapAt / c.leapLen : 1;
    e.x = c.leapFx + (c.leapX - c.leapFx) * f;
    e.y = c.leapFy + (c.leapY - c.leapFy) * f;
    if (c.leapAt <= 0) this.events.push({ type: 'slam', x: e.x, y: e.y, r: RESTLESS.leap.r });
  }

  /** RESTLESS Stamp Row: true while something else is already the answer on screen (#1086), so his row waits. */
  private stampRowHeld(i: number): boolean {
    const e = this.enemies[i];
    return !!e.castId || this.osFlipT > 0 || this.tgMarkT > 0
      || this.telegraphs.some((t) => t.alive && (t.kind === 'soak' || t.owner === i));
  }

  /**
   * RESTLESS Stamp Row (Cousin Stamp's move): a row of `first` stamps (+1 a repeat, `cap`) down the farthest living hero's
   * run, from `ahead` px on, `step` px apart, each landing `roll` s after the one before, timed so a hero who keeps
   * running the same way walks into every one. Turn, stop or roll and the row stamps empty floor. A hero standing still
   * gets the row from their own spot out, away from him. Each repeat before he lands a hit hits `grow` harder (`growCap`).
   * His Rivets, Downstroke and Hot Blanks wait until the row is down.
   */
  private cousinStampRow(i: number, n: number): void {
    const e = this.enemies[i];
    const S = RESTLESS.stamps;
    let far = -1, best = -1;
    for (let k = 0; k < this.heroes.length; k++) {
      const q = this.heroPlayer(k);
      if (q.hp <= 0) continue;
      const d = dist2(q.x, q.y, e.x, e.y);
      if (d > best) { best = d; far = k; }
    }
    if (far < 0) return;
    const q = this.heroPlayer(far);
    const v = this.heroRun(q);
    const moving = dhypot(v.x, v.y) > S.still;
    const run = moving ? datan2(v.y, v.x) : datan2(q.y - e.y, q.x - e.x);
    const count = Math.min(S.cap, S.first + n - 1);
    const dmg = S.damage * (1 + S.grow * (Math.min(n, S.growCap) - 1));
    let last = 0;
    for (let k = 0; k < count; k++) {
      const d = (moving ? S.ahead : 0) + k * S.step;
      const c = { x: q.x + dcos(run) * d, y: q.y + dsin(run) * d };
      if (dhypot(c.x, c.y) > this.arenaR - S.r * 0.5) break;
      last = S.show + k * S.roll;
      this.artMark('stamp', this.addTelegraph('circle', c.x, c.y, S.r, 0, 0, last, dmg, 'hit', i)); // scaled by tier as it lands
    }
    const done = last + 0.5;
    this.csClock.restUntil = this.time + done;
    this.rivetT = Math.max(this.rivetT, done);
    this.downT = Math.max(this.downT, done);
    this.tgT = Math.max(this.tgT, done + 0.5);
  }

  /** RESTLESS Iron Hook: true while something else is already the answer on screen (#1086), so his hook waits. */
  private uncleHookHeld(e: Enemy): boolean {
    return !!e.castId || this.homeStage > 0 || this.loadHero >= 0 || this.tgMarkT > 0 || this.iuClock.runAt > 0
      || this.telegraphs.some((t) => t.alive && t.kind === 'soak');
  }

  /**
   * RESTLESS Iron Hook (the Iron Uncle's move): a chain line from him to the farthest living hero, `show` s. Whoever is
   * still on the line when it lands takes its damage and is dragged in to his side, into his Slag Grip. Step off the line
   * or roll through it. Each repeat before he lands a hit bites `grow` harder (`cap` times).
   */
  private uncleIronHook(i: number, n: number): void {
    const e = this.enemies[i];
    const H = RESTLESS.hook, c = this.iuClock;
    let far = -1, best = -1;
    for (let k = 0; k < this.heroes.length; k++) {
      const q = this.heroPlayer(k);
      if (q.hp <= 0) continue;
      const d = dist2(q.x, q.y, e.x, e.y);
      if (d > best) { best = d; far = k; }
    }
    if (far < 0) return;
    const q = this.heroPlayer(far);
    const d = Math.max(1, dhypot(q.x - e.x, q.y - e.y));
    const grow = 1 + H.grow * (Math.min(n, H.cap) - 1);
    c.hookA = datan2(q.y - e.y, q.x - e.x);
    c.hookLen = d + H.past;
    c.hookAt = this.time + H.show;
    c.hookX = e.x;
    c.hookY = e.y;
    this.artMark('hook', this.addTelegraph('cone', e.x, e.y, c.hookLen, c.hookA, 2 * datan(H.width / d), H.show, H.damage * grow, 'hit', i));
    e.abilityT = Math.max(e.abilityT, H.show + 0.4);
    this.tgT = Math.max(this.tgT, H.show + 1);
  }

  /** RESTLESS Iron Hook lands: every hero still on the chain line (and not rolling or shielded) is dragged to his side. */
  private uncleHookLand(i: number): void {
    const e = this.enemies[i];
    const H = RESTLESS.hook, c = this.iuClock;
    c.hookAt = 0;
    const at = this.acting;
    this.eachHero(() => {
      const p = this.player;
      if (p.hp <= 0 || p.shieldT > 0 || (p.swallowT ?? 0) > 0) return;
      // On the line as it was shown (out from where he stood then, along hookA, within its width): it catches.
      const lx = p.x - c.hookX, ly = p.y - c.hookY;
      const along = lx * dcos(c.hookA) + ly * dsin(c.hookA);
      const across = Math.abs(-lx * dsin(c.hookA) + ly * dcos(c.hookA));
      if (along < 0 || along > c.hookLen || across > H.width + PLAYER_RADIUS * 0.5) return;
      // Dragged in to his side, where he stands now.
      const dx = p.x - e.x, dy = p.y - e.y;
      const d = dhypot(dx, dy);
      const to = e.def.radius + PLAYER_RADIUS + H.near;
      if (d <= to) return;
      p.x = e.x + (dx / d) * to;
      p.y = e.y + (dy / d) * to;
      this.clampArena(p, PLAYER_RADIUS);
      this.events.push({ type: 'slam', x: p.x, y: p.y, r: 30 });
    }, true);
    this.use(at);
  }

  /** RESTLESS Flood Tide: true while something else is already the answer on screen (#1086), so her flood waits. */
  private ebbFloodHeld(i: number): boolean {
    const F = RESTLESS.flood;
    return this.ebbWarnT > 0 || this.ebbT > 0 || this.tideClockT < F.show + F.roll + 1 || this.tgMarkT > 0
      || this.aeClock.floodAt > 0 || this.telegraphs.some((t) => t.alive && (t.kind === 'soak' || t.owner === i));
  }

  /**
   * RESTLESS Flood Tide (Aunt Ebb's move; she never walks, so the room comes to you): the floor floods in from the walls.
   * Rings of tide circles round her, the outer ring landing first and each ring further in `roll` s later; only a dry
   * ring `dry` px round her stays clear. A hero far off has to walk in to her (or roll through the last ring) in time.
   */
  private ebbFloodTide(i: number, n: number): void {
    const e = this.enemies[i];
    const F = RESTLESS.flood, grow = 1 + F.grow * (Math.min(n, F.cap) - 1);
    // Out to the arena's wall; on a Halls map out past the farthest hero (circles off the floor are dropped).
    let far = this.arenaR;
    if (this.hallsOn) {
      far = F.hallsMin;
      for (let k = 0; k < this.heroes.length; k++) {
        const q = this.heroPlayer(k);
        if (q.hp > 0) far = Math.max(far, dhypot(q.x - e.x, q.y - e.y) + F.r * 0.5);
      }
      far = Math.min(far, F.hallsMax);
    }
    const first = F.dry + F.r, last = Math.max(first, far - F.r * F.edge);
    const rings = Math.max(1, Math.ceil((last - first) / F.step) + 1);
    for (let k = 0; k < rings; k++) {
      const d = rings === 1 ? first : first + ((last - first) * k) / (rings - 1);
      const count = Math.ceil((2 * Math.PI * d) / F.gap);
      const show = F.show + (rings - 1 - k) * F.roll;
      const turn = k * 0.5 * ((2 * Math.PI) / count);
      for (let c = 0; c < count; c++) {
        const a = turn + (c * 2 * Math.PI) / count;
        const spot = { x: e.x + dcos(a) * d, y: e.y + dsin(a) * d };
        if (this.hallsOn) {
          const x0 = spot.x, y0 = spot.y;
          this.clampArena(spot, 0);
          if (dhypot(spot.x - x0, spot.y - y0) > F.r * 0.5) continue;
        }
        this.artMark('tide', this.addTelegraph('circle', spot.x, spot.y, F.r, 0, 0, show, F.damage * grow, 'hit', i));
      }
    }
    const done = F.show + (rings - 1) * F.roll;
    this.aeClock.restUntil = this.time + done;
    // Her Tide Lanes and Flood wait until the floor is dry again; the Sink too, so it doesn't land on the flood.
    this.aeClock.lane = Math.max(this.aeClock.lane, done + 1);
    if (this.furyStep >= 4) this.aeClock.flood = Math.max(this.aeClock.flood, done + 1);
    this.sinkT = Math.max(this.sinkT, done + 1);
  }

  /**
   * RESTLESS Glass Doubles (the Glass Heir's move): each Double beams at the hero every `every` s, a slow narrow cone
   * (`show` s red before it lands) it owns, so breaking it takes its beam away. It shatters by itself after `life` s.
   * Pillar 2 (#1086): never two answers on screen at once, so a beam doesn't start while she casts a Glare (hide behind
   * a pillar), while her Glare would go off before the beam lands, while a gold Lens Focus circle is up (stand in it),
   * or while she reels from a Crack.
   */
  private runGlassDouble(i: number, dt: number): void {
    const e = this.enemies[i];
    const G = RESTLESS.glass;
    e.aux -= dt;
    if (e.aux <= 0) { e.hp = 0; this.killEnemy(i); return; }
    if (e.abilityT > 0) return;
    const b = this.bossIndex >= 0 ? this.enemies[this.bossIndex] : undefined;
    const busy = !b || !b.alive || b.castId === 'glare' || this.glareT < G.show + G.glareGap || this.time < this.furyCrackUntil
      || this.telegraphs.some((t) => t.alive && t.kind === 'soak');
    if (busy) { e.abilityT = 0.25; return; }
    e.abilityT = G.every;
    const p = this.player;
    this.artMark('beam', this.addTelegraph('cone', e.x, e.y, G.reach, datan2(p.y - e.y, p.x - e.x), (G.arc * Math.PI) / 180, G.show, G.damage * e.aux2, 'hit', i));
  }

  /** A hero's run this step in px/s (a roll or a Blink counts as no more than a run). */
  private heroRun(p: Player): { x: number; y: number } {
    let vx = (p.x - p.px) / TICK, vy = (p.y - p.py) / TICK;
    const v = dhypot(vx, vy), top = this.moveSpeed;
    if (v > top) { vx *= top / v; vy *= top / v; }
    return { x: vx, y: vy };
  }

  /** FOE_AI: ends a lunge early (stunned or killed) and takes its lane away, so nothing lands from a foe that didn't go. */
  private stopLunge(i: number): void {
    const e = this.enemies[i];
    if (e.lungeW > 0) for (const t of this.telegraphs) if (t.alive && t.owner === i && t.angle === e.lungeA) t.alive = false;
    e.lungeW = 0;
    e.lungeD = 0;
  }

  /** Starts a cast; false (and no cast) for a STOP_ONLY cast nobody in the party can stop (partyStops). */
  private startCast(i: number, id: string, name: string, dur: number, interruptible: boolean): boolean {
    const e = this.enemies[i];
    if (interruptible && STOP_ONLY.has(id) && !this.partyStops(e)) return false;
    e.castId = id;
    e.castName = name;
    e.castT = 0;
    e.castDur = this.hasOmen('quickened') ? Math.max(Math.min(dur, OMEN_TUNING.quickenedFloor), dur * OMEN_TUNING.quickenedCast) : dur;
    e.interruptible = interruptible;
    this.events.push({ type: 'castStart', index: i, id, name });
    return true;
  }

  private cancelCast(i: number): void {
    const e = this.enemies[i];
    e.castId = '';
    e.castName = '';
    e.castT = 0;
    for (const t of this.telegraphs) if (t.alive && t.owner === i) t.alive = false;
  }

  private finishCast(i: number): void {
    // Batch 16 step 5c: what it draws or lands as it ends keeps the cast's name (blowFor), though castName is cleared below.
    const was = this.castBlow, wasBy = this.castBlowBy;
    this.castBlow = this.enemies[i].castName;
    this.castBlowBy = i;
    try { this.finishCastBody(i); } finally { this.castBlow = was; this.castBlowBy = wasBy; }
  }

  private finishCastBody(i: number): void {
    const e = this.enemies[i];
    const id = e.castId;
    const name = e.castName;
    // Mastery card: a cast a Kick could have stopped went off. (One whose caster died first counts for nothing.)
    if (e.interruptible) {
      for (let h = 0; h < this.heroes.length; h++) {
        const q = this.heroPlayer(h);
        if (q.hp > 0 && this.heroes[h].classDef.kick && slotOpen(3, q.unlockLevel)) q.castsMissed = (q.castsMissed ?? 0) + 1;
      }
    }
    e.castId = '';
    e.castName = '';
    // Let it land. CP4 (melee answers): the Glass Heir's Lens Sweep cast ends as its cone lands, so the cone stays hers
    // (a Bulwark can parry it, and a loss names her); unowned, about half of them were "red marks on the floor".
    // The Iron Uncle keeps every mark of his (Hammer Sweep ends with its cone, and any cast ending used to disown the
    // stage-3 slag bursts and the Homeward Hammer's way back): none of his casts can be stopped, so only his death clears them.
    // Cousin Stamp too: his Stamp can't be stopped, and his Rivets, Die Cut and Punch Line land while it winds up.
    // And Grandmother Slag: none of her casts can be stopped, and the Pour's lanes land as its cast ends.
    // And the Colossus: none of his casts can be stopped, and his Slag Sweep cone lands as its cast ends.
    if (id !== 'lensSweep' && e.kind !== 'ondrel' && e.kind !== 'oskel' && e.kind !== 'grandmotherSlag' && e.kind !== 'colossus') {
      // The rest let go of their marks (so the caster's death no longer clears them), but the loss screen still names the caster.
      for (const t of this.telegraphs) if (t.alive && t.owner === i) { t.owner = -1; t.cause = e.def.name; }
    }
    if (id === 'cataclysm') {
      const p = this.player;
      // The opening: un-Quenched, it lands as one light ring (FIRST_DELVE.boss.rippleDamage).
      this.hurtPlayer((this.kmOpen ? FIRST_DELVE.boss.rippleDamage : 45) * (this.bossEnraged ? 1.5 : 1) * this.tierDamage, i);
      this.events.push({ type: 'slam', x: p.x, y: p.y, r: 160 });
    } else if (id === 'charge') {
      e.aux2 = VARIETY.chargeLen / (VARIETY.chargeSpeed * this.moveScale); // run the lane it showed (faster on a Halls run, no further)
      this.events.push({ type: 'charge', index: i });
    } else if (id === 'mirror') {
      e.aux2 = FOUNDRY.mirrorTime;
      e.mirrorTook = undefined;
    } else if (id === 'rekindle') {
      // Bring the fallen twin back beside this one at half of its own health (design, 25 Nov: a trash twin's 30% or a
      // named fight's 80% carries over; a fresh spawn's maxHp would ignore them).
      const k = this.spawn(e.kind, e.x + 30, e.y);
      if (k >= 0) {
        const t = this.enemies[k];
        if (e.rekindleHp) t.maxHp = e.rekindleHp;
        t.hp = t.maxHp * 0.5;
      }
      e.rekindleHp = undefined;
    } else if (id === 'undertow') {
      const p = this.player;
      p.x += (e.x - p.x) * FOUNDRY.undertowPull;
      p.y += (e.y - p.y) * FOUNDRY.undertowPull;
      this.hurtPlayer(FOUNDRY.undertowDamage * this.tierDamage, -1, false, e.def.name);
      this.events.push({ type: 'slam', x: p.x, y: p.y, r: 60 });
    } else if (id === 'conchCall') {
      // Phase 16 U2: the next Ebb comes `hasten` s sooner (never sooner than `floor` s off). Mid-Ebb it holds the water.
      if (this.ebbT > 0) this.ebbT += CONCH.hold;
      else if (this.ebbWarnT <= 0) this.tideClockT = Math.max(CONCH.floor, this.tideClockT - CONCH.hasten);
      this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'conchBlown', name: 'The Ebb Comes Sooner' });
    } else if (id === 'darkCall') {
      // Phase 16 U2: the Dimhorn's horn calls the pack in from the dark edge behind it. A Dimhorn dragged into a coal's
      // light before the call ends is silenced, and the call is lost.
      e.aux = 0;
      if (this.warmthAt(e.x, e.y, e.def.radius) > 0) { this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'darkCallLost', name: 'Silenced' }); return; }
      e.aux2++;
      if (this.hallsOn) { this.hallsDarkCall(e); return; }
      const a = datan2(e.y, e.x), r = this.arenaR - 60;
      for (let k = 0; k < DIMHORN.calls; k++) {
        const b = a + (k - (DIMHORN.calls - 1) / 2) * 0.35;
        this.spawn('rimehound', dcos(b) * r, dsin(b) * r);
      }
      this.events.push({ type: 'waveShape', id: 'reinforce', stage: 'land', x: dcos(a) * r, y: dsin(a) * r });
    } else if (id === 'searingLook') {
      // Phase 16 U2: the Lampeye sears a hero it can still see; a pillar in the way blocks it. Either way its gaze resets.
      const at = this.acting;
      this.eachHero(() => {
        const p = this.player;
        if (p.hp > 0 && this.lampeyeSees(e, p.x, p.y)) {
          this.hurtPlayer(LAMPEYE.lookDamage * this.tierDamage, i);
          this.events.push({ type: 'slam', x: p.x, y: p.y, r: 40 });
        }
      });
      this.use(at);
      e.aux = 0;
    } else if (id === 'glare') {
      // The lens flares: anyone in the light is burned, anyone in a pillar's shadow is safe.
      const dmg = GLARE.glareDamage * (this.bossEnraged ? 1.5 : 1) * this.tierDamage;
      if (this.heroes.length === 1) {
        const p = this.player;
        const hit = !this.shadowed(p.x, p.y);
        this.verbHit = true;
        if (hit) this.hurtPlayer(dmg, i);
        this.verbHit = false;
        this.events.push({ type: 'glare', x: e.x, y: e.y, hit });
      } else {
        // Co-op: the flare burns every hero standing in the light.
        const at = this.acting;
        let hit = false;
        this.eachHero((h) => {
          if (this.shadowed(this.player.x, this.player.y)) return;
          this.hurtPlayer(dmg, i);
          if (h === at) hit = true;
        });
        this.use(at);
        this.events.push({ type: 'glare', x: e.x, y: e.y, hit });
      }
    } else if (id === 'anvilfall') {
      // The tank-buster lands on the hero it picked at wind-up, through dodges and shields.
      const at = this.acting;
      this.use(this.anvilTarget);
      const p = this.player;
      if (p.hp > 0) {
        const sundered = (p.sunderT ?? 0) > 0;
        // The Anvil-Struck Helm (batch 7): an Anvilfall on its wearer hits less.
        const helm = this.hasMythic('anvilBrace') ? 1 - this.treasureNum('anvilBrace') : 1;
        this.hurtPlayer(ONDREL.anvil * (sundered ? ONDREL.sunderMult : 1) * helm * this.tierDamage, i, true);
        p.sunderT = ONDREL.sunderTime;
        this.events.push({ type: 'slam', x: p.x, y: p.y, r: 70 });
        // ONDRELV2 stage 2: it leaves burning slag where it landed, on the tank's spot.
        if (this.ondrelStage === 2) this.leaveSlag(p.x, p.y);
        // IRON_FURY Second Fall (80%): he lifts it and brings it down again on the same spot, shown first. Step out.
        if (this.furyOn(e) && this.furyStep >= 1) {
          const I = IRON_FURY;
          this.artMark('anvil', this.addTelegraph('circle', p.x, p.y, I.secondR, 0, 0, I.secondShow, I.secondDamage, 'hit', i));
          this.events.push({ type: 'castStart', index: i, id: 'iuSecond', name: 'Second Fall' });
        }
      }
      this.use(at);
    } else if (id === 'haul') {
      // Yanked toward the Hauler, to just in front of it.
      const at = this.acting;
      this.use(Math.min(this.heroes.length - 1, Math.max(0, e.aux | 0)));
      const p = this.player;
      if (p.hp > 0) {
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const d = dhypot(dx, dy) || 1;
        // Anvil Skin anchors the Bulwark: the hook lands but can't move it.
        const pull = this.anchored(p) ? 0 : Math.min(WRACK.haul, Math.max(0, d - e.def.radius - PLAYER_RADIUS - 8));
        p.x += (dx / d) * pull;
        p.y += (dy / d) * pull;
        this.hurtPlayer(WRACK.haulDamage * this.tierDamage, i);
        this.events.push({ type: 'slam', x: p.x, y: p.y, r: 40 });
      }
      this.use(at);
    } else if (id === 'sink') {
      // Sink: the raft she marked goes under for a while.
      const r = this.rafts[e.aux | 0];
      if (r) r.sunkT = WRACK.sinkTime;
      this.events.push({ type: 'slam', x: r ? r.x : 0, y: r ? r.y : 0, r: WRACK.raftR });
    } else if (id === 'frostLace') {
      for (let k = 0; k < this.heroes.length; k++) {
        const q = this.heroPlayer(k);
        if (q.hp > 0 && dist2(q.x, q.y, e.aux, e.aux2) <= sq(COLD.laceR + PLAYER_RADIUS * 0.5)) q.chill = Math.min(COLD.frozenAt, (q.chill ?? 0) + COLD.laceChill);
      }
    } else if (id === 'snuff') {
      // Snuff: every hero's coal dims.
      for (let k = 0; k < this.heroes.length; k++) {
        const q = this.heroPlayer(k);
        if (q.coal !== undefined) q.coal = Math.max(0, q.coal - COLD.snuffCut);
      }
    } else if (id === 'longNight') {
      // The Long Night: the cold takes whatever your warmest coal can't hold back.
      const at = this.acting;
      const warmth: number[] = [];
      for (let k = 0; k < this.heroes.length; k++) { const q = this.heroPlayer(k); warmth.push(this.warmthAt(q.x, q.y)); }
      for (let k = 0; k < this.heroes.length; k++) {
        this.use(k);
        if (this.player.hp <= 0) continue;
        // Co-op huddle: each other living hero close by takes a share of the cold off you.
        const me = this.player;
        let near = 0;
        for (let j = 0; j < this.heroes.length; j++) {
          if (j === k) continue;
          const o = this.heroPlayer(j);
          if (o.hp > 0 && dist2(o.x, o.y, me.x, me.y) <= COLD.huddleR * COLD.huddleR) near++;
        }
        const huddle = 1 - COLD.huddleCut * Math.min(COLD.huddleMax, near);
        this.hurtPlayer(this.player.maxHp * COLD.nightMax * (1 - warmth[k]) * huddle, i, true);
        this.events.push({ type: 'slam', x: this.player.x, y: this.player.y, r: 40 });
      }
      this.use(at);
    } else if (id === 'ladlePour') {
      // Grandmother Slag's tank hit: worse for every Ladle Burn stack nobody healed off.
      const at = this.acting;
      this.use(this.ladleTarget);
      const p = this.player;
      if (p.hp > 0) {
        // Seared: a second pour inside `searTime` hits `searMult` harder, and no heal clears it.
        const seared = (p.sunderT ?? 0) > 0 ? 1 + SLAG.searMult : 1;
        this.hurtPlayer(SLAG.ladle * (1 + SLAG.ladleStackMult * (p.slag ?? 0)) * seared * this.tierDamage, i, true);
        p.slag = Math.min(SLAG.slagMax, (p.slag ?? 0) + SLAG.ladleStacks);
        p.sunderT = SLAG.searTime;
        this.events.push({ type: 'slagGrip', x: p.x, y: p.y, stacks: p.slag });
        this.events.push({ type: 'slam', x: p.x, y: p.y, r: 70 });
      }
      this.use(at);
    } else if (id === 'coalChomp') {
      // Uncle Glut's Chomp: lands on the hero picked at wind-up, wherever they are (a shield blocks it as it blocked
      // his touch). Every ember he has eaten makes it harder, as it made his touch.
      const at = this.acting;
      this.use(this.chompTarget);
      const p = this.player;
      if (p.hp > 0 && !((p.swallowT ?? 0) > 0)) {
        this.hurtPlayer(COAL.chomp * (1 + COAL.emberDamage * this.coalFed) * this.tierDamage, i);
        this.events.push({ type: 'slam', x: p.x, y: p.y, r: 50 });
      }
      this.use(at);
    } else if (id === 'coalGorge') {
      // Old Vorhulm's Gorge: not interrupted, he heals.
      const amount = e.maxHp * COAL.gorgeHeal * this.healTakenMult(e);
      e.hp = Math.min(e.maxHp, e.hp + amount);
      this.events.push({ type: 'heal', x: e.x, y: e.y, amount });
    } else if (id === 'plateShift') {
      // Phase 12 W3: his plate slides round to face the non-tank who hurt him most; he keeps facing his target.
      let pick = -1;
      let most = -1;
      for (let k = 0; k < this.heroes.length; k++) {
        const q = this.heroPlayer(k);
        if (q.hp <= 0 || this.isTank(k)) continue;
        if ((this.colDmg[k] ?? 0) > most) { most = this.colDmg[k] ?? 0; pick = k; }
      }
      if (pick >= 0) {
        const q = this.heroPlayer(pick);
        this.colPlate = angleDiff(datan2(q.y - e.y, q.x - e.x), this.colFacing);
        this.events.push({ type: 'wheel', hero: pick });
      }
    } else if (id === 'millstone') {
      // Phase 15 Y3: he starts to grind round.
      this.millT = MILL.time;
      this.millDir = this.rng.int(2) === 0 ? 1 : -1;
      this.millTickT = MILL.tick;
      this.events.push({ type: 'millstone', stage: 'start', dir: this.millDir });
    } else if (id === 'wheel') {
      // Raid 3: he turns on the non-tank who hurt him most in the last few seconds, and sweeps.
      let pick = -1;
      let most = -1;
      for (let k = 0; k < this.heroes.length; k++) {
        const q = this.heroPlayer(k);
        if (q.hp <= 0 || this.isTank(k)) continue;
        if ((this.colDmg[k] ?? 0) > most) { most = this.colDmg[k] ?? 0; pick = k; }
      }
      if (pick >= 0) {
        const q = this.heroPlayer(pick);
        this.colFacing = datan2(q.y - e.y, q.x - e.x);
        this.events.push({ type: 'wheel', hero: pick });
      }
      this.slagSweep(i);
    } else if (id === 'lastWord') {
      // Raid 4's hard enrage: the Regent's last word.
      const at = this.acting;
      this.eachHero(() => this.hurtPlayer(this.player.maxHp * 10, i, true));
      this.use(at);
    } else if (id === 'pourOut') {
      // Raid 3's hard enrage: the Smeltery floods.
      const at = this.acting;
      this.eachHero(() => this.hurtPlayer(this.player.maxHp * 10, i, true));
      this.use(at);
    } else if (id === 'lastMeal') {
      // Raid 2's hard enrage: he swallows everyone.
      const at = this.acting;
      this.eachHero(() => this.hurtPlayer(this.player.maxHp * 10, i, true));
      this.use(at);
    } else if (id === 'lastEmber') {
      // The hard enrage: nothing stands through it.
      const at = this.acting;
      this.eachHero(() => this.hurtPlayer(this.player.maxHp * 10, i, true));
      this.use(at);
    } else if (id === 'stamp') {
      // Oskel's tank hit: lands on the hero picked at wind-up, through dodges and shields.
      const at = this.acting;
      this.use(this.stampTarget);
      const p = this.player;
      if (p.hp > 0) {
        this.hurtPlayer(OSKEL.stamp * this.tierDamage, i, true);
        this.events.push({ type: 'slam', x: p.x, y: p.y, r: 60 });
      }
      this.use(at);
    } else if (id === 'bellowSlam') {
      // Ysmeret's tank hit: lands on the hero picked at wind-up, through dodges and shields.
      const at = this.acting;
      this.use(this.bellowTarget);
      const p = this.player;
      if (p.hp > 0) {
        this.hurtPlayer(YSMERET.bellow * this.tierDamage, i, true);
        this.events.push({ type: 'slam', x: p.x, y: p.y, r: 60 });
      }
      this.use(at);
    } else if (id === 'scatter') {
      // Scatter Embers: every marked hero bursts. Each burst singes its hero a little
      // and hits every other hero inside it hard, so the party must spread out.
      const at = this.acting;
      const r2 = YSMERET.scatterRadius * YSMERET.scatterRadius;
      const n = this.heroes.length;
      const pos = [];
      for (let k = 0; k < n; k++) { const q = this.heroPlayer(k); pos.push({ x: q.x, y: q.y, up: q.hp > 0 }); }
      for (let k = 0; k < n; k++) {
        if (!pos[k].up) continue;
        this.use(k);
        // Grandmother Slag's Cinder Marks keep their own self-burn: the Ashvents' healer check (#424) is Ysmeret's alone.
        let share = this.enemies[i]?.kind === 'grandmotherSlag' ? SLAG.marksSelf : YSMERET.scatterSelf;
        for (let j = 0; j < n; j++) if (j !== k && pos[j].up && dist2(pos[j].x, pos[j].y, pos[k].x, pos[k].y) <= r2) share += YSMERET.scatterOther;
        this.hurtPlayer(this.player.maxHp * share, i, true);
        this.events.push({ type: 'slam', x: pos[k].x, y: pos[k].y, r: YSMERET.scatterRadius });
      }
      this.use(at);
    } else if (id === 'homeward') {
      // The Homeward Hammer: thrown at the hero farthest from him (the tank only if no one else stands).
      const tank = this.targetOf(i, 0);
      const b = this.enemies[i];
      let best = -1, bd = -1;
      for (let pass = 0; pass < 2 && best < 0; pass++) {
        for (let k = 0; k < this.heroes.length; k++) {
          const q = this.heroPlayer(k);
          if (q.hp <= 0 || (pass === 0 && k === tank && this.heroes.length > 1)) continue;
          const dd = dist2(q.x, q.y, b.x, b.y);
          if (dd > bd) { bd = dd; best = k; }
        }
      }
      if (best >= 0) {
        const q = this.heroPlayer(best);
        this.homeX = q.x; this.homeY = q.y;
        const dmg = HOMEWARD.damage * (1 + HOMEWARD.grow * this.choirN);
        this.choirN++;
        this.addTelegraph('circle', q.x, q.y, HOMEWARD.radius, 0, 0, HOMEWARD.fall, dmg, 'hit', i); // scaled by tier as it lands
        this.homeStage = 1;
        this.homeT = HOMEWARD.fall;
        this.events.push({ type: 'homeward', stage: 'out', x: q.x, y: q.y });
      }
    } else if (id === 'ironload') {
      // Mark a hero other than the one holding Ondrel; it lands in `time` s, split among everyone with them.
      const tank = this.targetOf(i, 0);
      const pick: number[] = [];
      for (let k = 0; k < this.heroes.length; k++) if (k !== tank && this.heroPlayer(k).hp > 0) pick.push(k);
      if (!pick.length) for (let k = 0; k < this.heroes.length; k++) if (this.heroPlayer(k).hp > 0) pick.push(k);
      if (pick.length) {
        this.loadHero = pick[this.rng.int(pick.length)];
        this.loadT = IRONLOAD.time;
      }
    } else if (id === 'choir') {
      // Every hero takes a share of their health, a bit more each time: the healer's job.
      const at = this.acting;
      const share = ONDREL.choir + ONDREL.choirGrow * this.choirN;
      this.choirN++;
      this.eachHero(() => this.hurtPlayer(this.player.maxHp * share, i, true));
      this.use(at);
    } else if (id === 'brand') {
      this.markT = GLARE.brandTime;
    } else if (id === 'twinBrand') {
      this.markT = GLARE.brandTime;
      this.markQueued = 1;
    } else if (id === 'gorge') {
      const amount = e.maxHp * 0.1 * this.healTakenMult(e);
      e.hp = Math.min(e.maxHp, e.hp + amount);
      this.events.push({ type: 'heal', x: e.x, y: e.y, amount });
    }
    this.events.push({ type: 'castDone', x: e.x, y: e.y, id, name });
  }

  private runAbilities(i: number, dt: number): void {
    const e = this.enemies[i];
    const p = this.player;
    if (e.castId) {
      if (e.castId === 'kilnDraw') this.kilnDrawPull(i, dt, this.kmStage === 1 ? KM_OPENERS.draw.pull : KILN_DRAW.pull);
      e.castT += dt;
      if (e.castT >= e.castDur) this.finishCast(i);
      return;
    }
    e.abilityT -= e.cracked ? dt * LAST_FOE.pace : dt;
    if (SPITTERS.has(e.kind)) {
      // Ember Lob (the Wrackline's Bilge Pot lobs the same way): a slow fire circle where you stand now. Keep moving, or close in on it.
      if (e.abilityT <= 0 && dist2(p.x, p.y, e.x, e.y) < sq(VARIETY.lobRange)) {
        e.abilityT = VARIETY.lobEvery + this.rng.next() * 0.6;
        this.startCast(i, 'emberLob', 'Lob', VARIETY.lobCast, false);
        this.addTelegraph('circle', p.x, p.y, VARIETY.lobRadius, 0, 0, VARIETY.lobLand, VARIETY.lobDamage, 'hit', i);
        this.events.push({ type: 'spitLob', index: i, x1: e.x, y1: e.y, x2: p.x, y2: p.y });
      }
      return;
    }
    if (e.kind === 'ballast') {
      // Anchor Slam: only while planted, a ring round it. Being in its reach is what plants it, so step out.
      if (e.aux >= BALLAST.plantDelay && e.abilityT <= 0) {
        e.abilityT = BALLAST.slamEvery;
        this.startCast(i, 'anchorSlam', 'Anchor Slam', BALLAST.slamCast, false);
        this.addTelegraph('circle', e.x, e.y, BALLAST.slamR + e.def.radius, 0, 0, BALLAST.slamCast, BALLAST.slamDamage, 'hit', i);
      }
      return;
    }
    if (e.kind === 'ashwall') {
      // Shield Bash: a short cone off the front of its shield. Its front is also where it is hard to hurt, so get round it.
      if (e.abilityT <= 0 && dist2(p.x, p.y, e.x, e.y) < sq(ASHWALL.bashRange + e.def.radius)) {
        e.abilityT = ASHWALL.bashEvery;
        this.startCast(i, 'shieldBash', 'Shield Bash', ASHWALL.bashCast, false);
        this.addTelegraph('cone', e.x, e.y, ASHWALL.bashRange + e.def.radius, e.aux, ASHWALL.bashArc, ASHWALL.bashCast, ASHWALL.bashDamage, 'hit', i);
      }
      return;
    }
    if (like(e.kind) === 'ashbuck') {
      // Charge: it lines up on you and runs the lane. Step out of the line, not away.
      const dd = dist2(p.x, p.y, e.x, e.y);
      if (e.abilityT <= 0 && e.aux2 <= 0 && dd > sq(VARIETY.chargeMin) && dd < sq(VARIETY.chargeLen)) {
        e.abilityT = VARIETY.chargeEvery;
        e.aux = datan2(p.y - e.y, p.x - e.x);
        this.startCast(i, 'charge', 'Charge', VARIETY.chargeCast, false);
        this.addTelegraph('cone', e.x, e.y, VARIETY.chargeLen, e.aux, VARIETY.chargeArc, VARIETY.chargeCast, VARIETY.chargeDamage, 'hit', i);
      }
      return;
    }
    if (like(e.kind) === 'cinderBrute') {
      if (e.abilityT <= 0) {
        e.abilityT = 5;
        this.startCast(i, 'groundPound', 'Ground Pound', 1.4, true);
        this.addTelegraph('circle', p.x, p.y, 95, 0, 0, 1.4, 30, 'hit', i);
      }
      return;
    }
    if (like(e.kind) === 'cinderhound') {
      if (e.abilityT <= 0 && dist2(p.x, p.y, e.x, e.y) < 160 * 160) {
        e.abilityT = 3.5 + this.rng.next();
        const ang = datan2(p.y - e.y, p.x - e.x);
        // Batch 15 step 9a (polish.md F1): 0.8 s, the floor every red mark and cast bar shows (was 0.6).
        this.startCast(i, 'snap', 'Snap', 0.8, false);
        this.addTelegraph('cone', e.x, e.y, 95, ang, (70 * Math.PI) / 180, 0.8, 12, 'hit', i);
      }
      return;
    }
    if (like(e.kind) === 'husk' || e.kind === 'bollard') {
      if (e.abilityT <= 0 && dist2(p.x, p.y, e.x, e.y) < 220 * 220) {
        e.abilityT = this.firstDelve ? FIRST_DELVE.slamEvery : 4.5;
        this.startCast(i, 'slam', e.kind === 'bollard' ? 'Bollard Slam' : e.kind === 'bandedJar' ? 'Jar Slam' : e.kind === 'pressWeight' ? 'Weight Drop' : e.kind === 'coalScuttle' ? 'Scuttle Slam' : 'Warden Slam', 1.2, false);
        this.addTelegraph('circle', e.x, e.y, 115, 0, 0, 1.2, 24, 'hit', i);
      }
      return;
    }
    if (e.kind === 'ashmaw') {
      // BOSSV2: KILN_V2.gorgeQuiet s with no hit on it and it Gorges, healing gorgeHeal of its max health a second
      // until a hero hits it again (aux2 1 while it Gorges).
      if (this.bossV2) {
        const quiet = this.time - (e.hitAt ?? e.spawnedAt) >= KILN_V2.gorgeQuiet;
        if (quiet && e.hp < e.maxHp) {
          if (!e.aux2) { e.aux2 = 1; this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'gorgeStart', name: 'Gorge' }); }
          const amount = Math.min(e.maxHp - e.hp, e.maxHp * KILN_V2.gorgeHeal * dt * this.healTakenMult(e));
          e.hp += amount;
          if (Math.floor(this.time * 2) !== Math.floor((this.time - dt) * 2)) this.events.push({ type: 'heal', x: e.x, y: e.y, amount: e.maxHp * KILN_V2.gorgeHeal * 0.5 });
        } else e.aux2 = 0;
      }
      if (e.abilityT <= 0) {
        e.abilityT = 5;
        e.aux++;
        // BOSSV2: no Gorge cast; it Gorges on its own when nobody hits it (above). Nobody to stop it: it spits instead.
        if (e.aux % 2 === 0 && !this.bossV2 && this.partyStops(e)) {
          this.startCast(i, 'gorge', 'Gorge', 2.2, true);
        } else if (e.aux % 2 === 1 || !this.bossV2) {
          const ang = datan2(p.y - e.y, p.x - e.x);
          this.startCast(i, 'spit', 'Ash Spit', 1.0, false);
          this.addTelegraph('cone', e.x, e.y, 260, ang, (60 * Math.PI) / 180, 1.0, 22, 'hit', i);
        }
      }
      return;
    }
    if (e.kind === 'hoarfrostWeaver') {
      if (e.abilityT <= 0) {
        // Frost Lace: a ring at the hero's feet. Quench it, or step out, or take Chill.
        e.abilityT = COLD.laceEvery;
        e.aux = p.x;
        e.aux2 = p.y;
        this.startCast(i, 'frostLace', 'Frost Lace', COLD.laceCast, true);
        this.addTelegraph('circle', p.x, p.y, COLD.laceR, 0, 0, COLD.laceCast, COLD.laceDamage, 'hit', i);
      }
      return;
    }
    if (e.kind === 'nhevra') return; // all on coldClock
    if (e.kind === 'hessa') return; // all on wrackClock
    if (e.kind === 'conchblower') {
      // Phase 16 U2: the conch calls the Ebb sooner. Quench the blast.
      if (e.abilityT <= 0) {
        e.abilityT = CONCH.every;
        this.startCast(i, 'conchCall', 'Conch Call', CONCH.cast, true);
      }
      return;
    }
    if (e.kind === 'bargeHauler') {
      if (e.abilityT <= 0) {
        // Haul: a hook line at its target. Quench it, or get yanked toward the Hauler.
        e.abilityT = WRACK.haulEvery;
        e.aux = this.acting;
        this.startCast(i, 'haul', 'Haul', WRACK.haulCast, true);
        this.addTelegraph('cone', e.x, e.y, WRACK.haulRange, datan2(p.y - e.y, p.x - e.x), (14 * Math.PI) / 180, WRACK.haulCast, 0, 'hit', i);
      }
      return;
    }
    if (like(e.kind) === 'glassWarden' || like(e.kind) === 'emberTwin' || like(e.kind) === 'sluiceCrawler') {
      this.runFoundryElite(i, dt);
      return;
    }
    if (e.kind === 'maelra') {
      this.runMaelra(i, dt);
      return;
    }
    if (e.kind === 'lensbearer' || e.kind === 'brandkeeper') {
      this.runGlareElite(i);
      return;
    }
    if (e.kind === 'lensmother') {
      this.runLensmother(i, dt);
      return;
    }
    if (e.kind === 'ondrel') {
      this.runOndrel(i, dt);
      return;
    }
    if (e.kind === 'ysmeret') return; // all on ysmeretClock
    if (e.kind === 'oskel') return; // all on oskelClock
    if (e.kind === 'grandmotherSlag') return; // all on slagClock
    if (e.kind === 'vorhulm' || e.kind === 'craw' || e.kind === 'colossus' || e.kind === 'regent') return; // all on their raid clocks
    if (e.def.rank !== 'boss') return;
    this.runBoss(i, dt);
  }

  /** Smolderhusk, the Kiln Mother: three phases, interrupts, healers and soaks. */
  private runBoss(i: number, dt: number): void {
    const e = this.enemies[i];
    const p = this.player;
    if (this.kmOpen && e.kind === 'kilnMother') this.kmMidFire(e);
    // BOSS_FURY: her Crack and Fury steps every 20% of her health, in both her fights.
    if (this.furyOn(e)) { this.runFury(dt); if (this.time < this.furyCrackUntil) return; }
    if (RESTLESS.moves[e.kind]) this.runRestless(i, dt);
    // The opening: her short two-stage fight, with no enrage (opening.md, "The short Kiln Mother").
    if (this.kmOpen && e.kind === 'kilnMother') { this.runKilnOpening(i, dt); return; }
    if (!this.bossEnraged && this.time - e.spawnedAt > BOSS_ENRAGE_AFTER) {
      this.bossEnraged = true;
      this.events.push({ type: 'bossEnrage' });
    }
    // BOSSV2: stages 1 and 2 are her own; stage 3 is today's last phase, without the Acolytes or the interrupt.
    const v2 = this.kmStage > 0 && e.kind === 'kilnMother';
    if (v2 && this.kmStage < 3) { this.runKilnV2(i, dt); return; }
    // The shadow can't be worn down, so its phases follow the clock instead.
    const frac = e.kind === 'worldShadow' ? 1 - (this.time - e.spawnedAt) / SHADOW_TIME : e.hp / e.maxHp;
    const phase = v2 ? 3 : frac > 0.6 ? 1 : frac > 0.3 ? 2 : 3;
    if (phase > this.bossPhase) {
      this.bossPhase = phase;
      this.events.push({ type: 'phase', phase });
      if (phase === 2) {
        for (const side of [-1, 1]) {
          const a = datan2(p.y - e.y, p.x - e.x) + side * Math.PI / 2;
          const k = this.spawn('acolyte', e.x + dcos(a) * ACOLYTE_RING, e.y + dsin(a) * ACOLYTE_RING);
          if (k >= 0) {
            this.enemies[k].aux = a;
            this.enemies[k].aux2 = i;
          }
        }
        this.brandT = 3;
      }
    }
    const mult = this.bossEnraged ? 2 : 1;

    // Molten Cataclysm: interrupt it or take a big hit wherever you stand.
    e.aux -= dt;
    if (e.aux <= 0) {
      e.aux = phase === 3 ? 12 : 18;
      // Phase 16 U1: in her last phase every other signature is her echo's.
      let move: string = this.bossVariant;
      if (phase === 3 && this.bossEcho) {
        if (this.echoNext) { move = this.bossEcho; this.events.push({ type: 'echo', id: this.bossEcho }); if (v2 && this.kmSaid.has('stage3')) this.kmSay('oldTricks'); }
        this.echoNext = !this.echoNext;
      }
      if (v2) this.kmSay('stage3');
      if (phase >= 2 && move === 'turning') {
        this.startCast(i, 'turningFire', 'Turning Fire', KILN_TURN.first, false);
        // She's busy pouring: nothing else from her until the last cone lands.
        const pour = KILN_TURN.first + (KILN_TURN.cones - 1) * KILN_TURN.step;
        e.abilityT = Math.max(e.abilityT, pour + 0.5);
        // And no Kiln Brand to soak while the fire turns: one job at a time.
        this.brandT = Math.max(this.brandT, pour + 1);
        // Clockwise or not, in turn, so a player can't learn one way round.
        const dir = (this.turnDir = e.aux2 = e.aux2 > 0 ? -1 : 1);
        const a0 = datan2(p.y - e.y, p.x - e.x);
        for (let k = 0; k < KILN_TURN.cones; k++) {
          this.addTelegraph('cone', e.x, e.y, KILN_TURN.reach, a0 + dir * k * KILN_TURN.arc, KILN_TURN.arc, KILN_TURN.first + k * KILN_TURN.step, KILN_TURN.damage * (this.bossEnraged ? 1.5 : 1), 'hit', i);
        }
        return;
      }
      if (phase >= 2 && move === 'draw') {
        // V3 Kiln Draw: she breathes in and pulls everyone toward her mouth, where the fire lands. Walk out against the pull.
        this.startCast(i, 'kilnDraw', 'Kiln Draw', KILN_DRAW.cast, false);
        // CP3 remake (every boss attack has a melee answer): the fire comes out of her door-mouth, the half of the floor
        // in front of her, facing the hero as she starts. Behind her is safe, in melee reach; the pull keeps you there.
        if (v2) this.addTelegraph('cone', e.x, e.y, KILN_DRAW.frontReach, datan2(p.y - e.y, p.x - e.x), KILN_DRAW.frontArc, KILN_DRAW.cast, KILN_DRAW.damage * (this.bossEnraged ? 1.5 : 1), 'hit', i);
        else this.addTelegraph('circle', e.x, e.y, KILN_DRAW.radius, 0, 0, KILN_DRAW.cast, KILN_DRAW.damage * (this.bossEnraged ? 1.5 : 1), 'hit', i);
        return;
      }
      // BOSSV2: Molten Cataclysm is eruption rings to walk through, not an interrupt.
      if (v2) {
        // CP3 remake: a ringWarn s wind-up (a cast bar, not interruptible) before the first ring rolls, so a hero in
        // melee reach has time to find a gap or roll (vision: 0.8 s or more of warning).
        this.kmClock.rings = KILN_V2.ringN;
        this.kmClock.ringNext = KILN_V2.ringWarn;
        this.startCast(i, 'kmRipple', 'Fire Rings', KILN_V2.ringWarn, false);
        this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'kmRings', name: 'Fire Rings' });
        return;
      }
      this.startCast(i, 'cataclysm', 'Fire Rings', 3, true);
      return;
    }
    // Kiln Brand: someone has to stand in the gold circle.
    if (phase >= 2) {
      this.brandT -= dt;
      if (this.brandT <= 0) {
        this.brandT = 14;
        const a = this.rng.next() * Math.PI * 2;
        // CP3 remake (melee answers): the gold circle lands at her side, so a melee hero can stand in it and keep hitting.
        if (v2) this.addTelegraph('circle', e.x + dcos(a) * KILN_V2.brandOff, e.y + dsin(a) * KILN_V2.brandOff, 70, 0, 0, 4, KILN_V2.brandMiss, 'soak', -1);
        else this.addTelegraph('circle', p.x + dcos(a) * 150, p.y + dsin(a) * 150, 70, 0, 0, 4, 40, 'soak', -1);
      }
    }
    if (e.abilityT > 0) return;
    // BOSSV2: her basic attacks keep today's phase 2 pace from when she comes out, and today's phase 3 pace below 30%
    // (design, 25 Nov); her signature and Brand run on the stage 3 clocks above.
    const pace = v2 ? (frac > 0.3 ? 2 : 3) : phase;
    e.abilityT = this.bossEnraged ? 1.6 : pace === 3 ? 2.4 : 3.2;
    if (v2) {
      // CP3 remake: a longer fight hits less often (stage3Pace), so a glass cannon still lasts 60-90 s.
      e.abilityT = this.bossEnraged ? 1.6 : KILN_V2.stage3Pace[pace === 3 ? 1 : 0] * this.furyPace();
      // CP3 remake: one basic attack, not three. A hero in her reach gets the stage 1 Swipe (stand at her side or
      // behind); a hero out of it gets a Lob, a red circle at their feet (step or roll out). No Ashling rings: her
      // adds come from the eggs in stage 1.
      const near = dhypot(p.x - e.x, p.y - e.y) < KILN_V2.swipeNear;
      if (near) {
        const show = this.kmShow(KILN_V2.swipeShow);
        const sa = datan2(p.y - e.y, p.x - e.x);
        this.startCast(i, 'kmSwipe', 'Swipe', show, false);
        this.addTelegraph('cone', e.x, e.y, KILN_V2.swipeReach, sa, KILN_V2.swipeArc, show, KILN_V2.swipeDamage * mult, 'hit', i);
        this.furyPair(i, sa, KILN_V2.swipeReach, KILN_V2.swipeArc, show, KILN_V2.swipeDamage * mult);
      } else this.addTelegraph('circle', p.x, p.y, 120, 0, 0, 1.3, KILN_V2.lobDamage * mult, 'hit', -1, e.def.name);
      return;
    }
    const roll = this.rng.int(3);
    if (roll === 0) {
      this.addTelegraph('circle', p.x, p.y, 120, 0, 0, 1.3, 35 * mult, 'hit', -1, e.def.name);
      if (pace === 3) {
        const a = this.rng.next() * Math.PI * 2;
        this.addTelegraph('circle', p.x + dcos(a) * 170, p.y + dsin(a) * 170, 120, 0, 0, 1.6, 35 * mult, 'hit', -1, e.def.name);
      }
    } else if (roll === 1) {
      const ang = datan2(p.y - e.y, p.x - e.x);
      this.addTelegraph('cone', e.x, e.y, 320, ang, (70 * Math.PI) / 180, 1.1, 30 * mult, 'hit', -1, e.def.name);
    } else {
      const n = pace === 3 ? 10 : 7;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        this.spawn('ashling', e.x + dcos(a) * 260, e.y + dsin(a) * 260);
      }
    }
  }

  /**
   * BOSS_FURY: does this boss run Crack and Fury steps? PR 1: the Kiln Mother, in the opening and the remade fight.
   * Step 4: the Dowager Bellows (BELLOWS_FURY), the Glass Heir (HEIR_FURY), the Banked Queen (QUEEN_FURY) and Aunt Ebb
   * (EBB_FURY), not in a stress run. Step 5: the Iron Uncle (IRON_FURY), the first group boss, Cousin Stamp (STAMP_FURY) and Cousin Fork
   * (FORK_FURY; both her flames in stage 2).
   */
  private furyOn(e: Enemy): boolean {
    if (e.kind === 'maelra' || e.kind === 'lensmother' || e.kind === 'nhevra' || e.kind === 'hessa' || e.kind === 'ondrel' || e.kind === 'oskel' || e.kind === 'ysmeret') return !this.stress;
    return e.kind === 'kilnMother' && (this.kmOpen > 0 || this.kmStage > 0);
  }

  /** BOSS_FURY: a hit on a Fury boss checks her health steps, with her own check. */
  private furyHit(i: number): void {
    const k = this.enemies[i].kind;
    if (k === 'maelra') this.bellowsFuryCheck(i);
    else if (k === 'lensmother') this.heirFuryCheck(i);
    else if (k === 'nhevra') this.queenFuryCheck(i);
    else if (k === 'hessa') this.ebbFuryCheck(i);
    else if (k === 'ondrel') this.uncleFuryCheck(i);
    else if (k === 'oskel') this.stampFuryCheck(i);
    else if (k === 'ysmeret') this.forkFuryCheck(i);
    else this.furyCheck(i);
  }

  /** A foe's walk speed: its own, or BOSS_FURY's for a Fury boss (5% faster each step). */
  private foeWalk(e: Enemy): number {
    // A boss that holds its spot (Aunt Ebb at the drain) keeps holding it.
    if (!this.furyOn(e) || e.def.speed === 0) return e.def.speed;
    // Her walk in to the kiln keeps its own pace (KILN_V2.walkIn, set from her own speed).
    if (e.kind === 'kilnMother' && this.kmStage === 2) return e.def.speed;
    if (this.time < this.furyCrackUntil) return 0;
    return BOSS_FURY.walk * (1 + BOSS_FURY.walkStep * this.furyStep);
  }

  /** FOE_PACE: how much faster than its own walk a foe walks here (1 in the opening, part in an ease-in delve). */
  private foePace(e: Enemy): number {
    // A Sluice Crawler keeps the arena's speed (design, 25 Nov: faster, it walked its friends into its Bloom).
    if (like(e.kind) === 'sluiceCrawler') return 1;
    // Casters, spitters, bombers and menders work from range: walking them in faster only stacks their wards and bursts
    // on melee (Foundry t4: Cutwick fell to the Glass Warden's Mirror Ward in 53 s on 2 of 3 seeds).
    if (e.def.rank !== 'boss' && FOE_PACE.ranged.includes(e.def.title ?? '')) return 1;
    // Batch 15 step 13a1: the opening's walking foes reach the hero sooner in its rooms (FIRST_DELVE.room.walk).
    if (this.firstDelve) return this.kmOpen || e.def.rank === 'boss' ? 1 : like(e.kind) === 'cinderhound' ? FIRST_DELVE.room.houndWalk : FIRST_DELVE.room.walk;
    // FILL_AIM: a foe sent at the real hero walks in faster, so it lands blows before the bots' fire drops it.
    if ((e.aimReal || e.aimBot !== undefined) && !this.bossUp) return FILL_AIM.walk;
    return this.paceShare(e.def.rank === 'boss' ? FOE_PACE.boss : FOE_PACE.walk);
  }

  /** FOE_PACE's share of `m` here: none in the opening, parties, group places, raids, Boss Rush; part in an ease-in delve. */
  private paceShare(m: number): number {
    if (this.firstDelve || this.stress || this.rush || this.heroes.length > 1 || this.dungeonDef.style === 'group' || this.dungeonDef.raid) return 1;
    return 1 + (m - 1) * (this.easeIn ? FOE_PACE.easeIn : 1);
  }

  /** BOSS_FURY: her basic-attack timers shrink 10% a step. */
  private furyPace(): number {
    return 1 - BOSS_FURY.paceStep * this.furyStep;
  }

  private furyStart(): void {
    this.furyStep = 0;
    this.furyCrackUntil = 0;
    this.tgT = TOGETHER.first;
    this.tgMarkT = 0;
    this.furyLob = BOSS_FURY.lobEvery;
  }

  /**
   * BOSS_FURY (epic bosses, Steve 11 Dec: "every like 10-20% a boss should ... feel like its getting more agitated"):
   * at each of BOSS_FURY.at she Cracks (reels `crack` s and takes double) and then gets furious: 5% faster, her moves
   * 10% sooner, and one new move of her own (Kiln Mother: Hounds at 80%, her stage 2 at 60%, paired Swipes at 40%,
   * Last Firing lobs at 20%). In the remade fight her 60% step is the walk into the kiln, so it has no Crack.
   */
  private furyCheck(i: number): void {
    const e = this.enemies[i];
    const p = this.player;
    const F = BOSS_FURY;
    if (this.kmStage === 2) return;
    // Batch 16 step 5zo (5zl panel, min-maxer: Kiln t15 boss dead 6.5 s after engaging on the hour-10 hero): her walk
    // into the kiln starts on her next tick, but her 80% Crack skips that tick (runBoss returns while she reels), so a
    // hero who took 40% in the 2 s reel took steps 3 and 4 too and killed her without a kiln stage (h10 Ember t15, seeds
    // 1-8: 4 of 8 fights 5-8 s). Once her kiln step is crossed she holds at stage2At until she is in the kiln.
    const kilnFloor = this.kmStage === 1 && e.kind === 'kilnMother' ? e.maxHp * KILN_V2.stage2At : 0;
    if (kilnFloor && this.furyStep >= 2) { e.hp = Math.max(e.hp, kilnFloor); return; }
    while (this.furyStep < F.at.length && e.hp <= e.maxHp * F.at[this.furyStep]) {
      this.furyStep++;
      const step = this.furyStep;
      // The remade fight's 60% step is her walk into the kiln (stage 2 starts on her next tick), so it has no Crack.
      const kiln = this.kmStage === 1 && step === 2;
      if (kiln) {
        // 5zo: her reel ends so her next tick walks her in, and no health past the step is taken first.
        e.hp = Math.max(e.hp, kilnFloor);
        this.furyCrackUntil = Math.min(this.furyCrackUntil, this.time);
        this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'kmFury', name: F.names[step - 1] });
        return;
      }
      if (!kiln) {
        // She reels: no walk and no new attack for `crack` s (not a stun, so she still turns to face you), and every
        // hit on her counts double. Her basic-attack clocks wait the reel out.
        if (e.castId) this.cancelCast(i);
        this.furyCrackUntil = this.time + F.crack;
        e.abilityT = Math.max(e.abilityT, F.crack);
        this.kmOpenClock.swipe = Math.max(this.kmOpenClock.swipe, F.crack);
        this.kmClock.swipe = Math.max(this.kmClock.swipe, F.crack);
        this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'kmCrack', name: 'Cracked' });
      }
      this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'kmFury', name: F.names[step - 1] });
      if (step === 1) {
        this.kmSay('fury', F.sayDelay);
        for (const side of [-1, 1]) {
          const a = datan2(p.y - e.y, p.x - e.x) + side * Math.PI / 2;
          const k = this.spawn('cinderhound', e.x + dcos(a) * F.houndRing, e.y + dsin(a) * F.houndRing);
          if (k >= 0) { const h = this.enemies[k]; h.maxHp *= F.houndHp; h.hp = h.maxHp; }
        }
      }
      if (step === 4) this.kmSay('lastFiring', F.sayDelay);
    }
  }

  /** BOSS_FURY step 4, Last Firing: a lob at the hero's feet every lobEvery s (not while she reels or is in the kiln). */
  private runFury(dt: number): void {
    const F = BOSS_FURY;
    if (this.furyStep < 4 || this.kmStage === 2 || this.time < this.furyCrackUntil) return;
    this.furyLob -= dt;
    if (this.furyLob <= 0) {
      this.furyLob = F.lobEvery;
      this.artMark('lob', this.addTelegraph('circle', this.player.x, this.player.y, F.lobR, 0, 0, F.lobShow, F.lobDamage, 'hit', -1, this.enemies[this.bossIndex]?.def.name));
    }
  }

  /** BOSS_FURY step 3+: her Swipe comes in a pair, a second cone beside the first that lands `pairLag` s later. */
  private furyPair(i: number, ang: number, reach: number, arc: number, show: number, dmg: number): void {
    if (this.furyStep < 3) return;
    const e = this.enemies[i];
    const side = Math.floor(this.time) % 2 ? 1 : -1;
    this.addTelegraph('cone', e.x, e.y, reach, ang + side * arc * BOSS_FURY.pairOff, arc, show + BOSS_FURY.pairLag, dmg, 'hit', i);
  }

  /**
   * Epic bosses step 2: once the opening's Kiln Mother boils over (FIRST_DELVE.boil), the kiln's heat rolls through the
   * whole room every `pulseEvery` s, even while she casts or reels: a red ring from her that reaches every wall (a roll
   * still gets through one). It's what fight 1 is lost to.
   */
  private kmOpenBoil(dt: number): void {
    const c = this.kmOpenClock, P = FIRST_DELVE.boil, e = this.enemies[this.bossIndex];
    c.pulse = (c.pulse ?? 0) - dt;
    if (c.pulse > 0) return;
    c.pulse = this.kmLoseFight ? FIRST_DELVE.lose.pulseEvery : P.pulseEvery;
    this.addTelegraph('circle', e.x, e.y, ARENA * 2.2, 0, 0, P.pulseShow, P.pulseDamage, 'hit', this.bossIndex, 'the boiling kiln');
  }

  /** The opening's short Kiln Mother starts in stage 1 (called when she spawns on a first delve). */
  private kmOpenStart(): void {
    this.kmOpen = 1;
    this.kmOpenClock = { swipe: FIRST_DELVE.boss.swipeFirst, cast: 0 };
    this.furyStart();
    this.kmSaid.clear();
    this.kmSayQ = [];
    this.kmSay('enter', KILN_V2.sayDelay);
  }

  /** The opening's short Kiln Mother: her lines, once a step (her fall line too, which comes after her last step). */
  private kmOpenTalk(): void {
    const boss = this.bossIndex >= 0 ? this.enemies[this.bossIndex] : undefined;
    this.kmTalk(!!boss?.alive && boss.kind === 'kilnMother', boss);
  }

  /**
   * Fight 1 (Steve 14 Dec: replaying her after a sure loss felt bad): at half her health the Forge's one upgrade
   * (Combustion) lights in the hero's hand, so the fight can be won; the client freezes on it (OpeningCoach 'fire').
   * Batch 15 step 13a1: checked before her Crack pause (runBoss), so it lights at half health even when she crosses it
   * mid-Crack (it lit at 40% on a seed where the hero's run reached her a little differently).
   */
  private kmMidFire(e: Enemy): void {
    const p = this.player;
    const slot = FIRST_DELVE.upgrade.slot;
    if (this.kmLoseFight && this.midFireAt < 0 && e.hp <= e.maxHp * FIRST_DELVE.midFire.at) {
      this.midFireAt = this.time;
      if (!this.unlocked(slot)) {
        p.bonusSlots = [...(p.bonusSlots ?? []), slot];
        p.cds[slot] = 0;
        // Ready to press the moment it lights: at least its cost in Heat (not near full: a moment later full Heat vents to
        // less than it costs), and no wait left from the skill that brought her to half health.
        p.heat = Math.min(Math.max(p.heat, this.abilityCost(slot)), FIRST_DELVE.midFire.heatTop);
        p.gcd = 0;
      }
      this.events.push({ type: 'slotLit', slot });
      // Her lines already waiting hold off until the lit banner has been read (FIRST_DELVE.midFire.quiet).
      for (const q of this.kmSayQ) if (q.say !== 'sheFalls' && q.say !== 'heroFalls') q.at = Math.max(q.at, this.time + FIRST_DELVE.midFire.quiet);
    }
  }

  /**
   * The opening's short Kiln Mother (opening.md, "The short Kiln Mother"; FIRST_DELVE.boss). Stage 1: a Swipe (a red
   * cone at the hero, shown ahead) every few seconds. Stage 2 from half health: slower Swipes, plus one blue cast (Kiln
   * Ripple) to Quench. No eggs, bellows, gold circles, adds, Boil-over or Old Tricks: those are taught in the remade
   * fight. One thing at a time: a move that comes due while she's casting waits for the cast to end.
   */
  private runKilnOpening(i: number, dt: number): void {
    const e = this.enemies[i];
    const p = this.player;
    const B = FIRST_DELVE.boss, c = this.kmOpenClock;
    // Fight 1's mid-fight Combustion is kmMidFire (runBoss calls it before her Crack pause).
    if (this.kmOpen === 1 && e.hp <= e.maxHp * B.stage2At) {
      this.kmOpen = 2;
      this.bossPhase = 2;
      this.events.push({ type: 'phase', phase: 2 });
      this.kmSay('stage2', KILN_V2.sayDelay);
      c.cast = B.castFirst;
      c.swipe = Math.max(c.swipe, B.castFirst + B.castTime + 1);
    }
    c.swipe -= dt * ((e.restN ?? 0) > 0 ? RESTLESS.pace : 1); // RESTLESS: she swings faster while restless
    if (this.kmOpen === 2) c.cast -= dt;
    if (e.castId) return;
    if (this.kmOpen === 2 && c.cast <= 0) {
      c.cast = B.castEvery * this.furyPace();
      if (this.startCast(i, 'cataclysm', 'Fire Rings', B.castTime, true)) {
        c.swipe = Math.max(c.swipe, B.castTime + 1);
        return;
      }
    }
    if (c.swipe > 0) return;
    c.swipe = B.swipeEvery[this.kmOpen - 1] * this.furyPace();
    const show = this.kmShow(B.swipeShow);
    // Combat pass step 2: she swipes where the hero is heading (`swipeLead` of their run over the wind-up), so a steady
    // circle round her runs into it; stopping or turning back steps out.
    const v = this.heroRun(p);
    const a = datan2(p.y + v.y * show * B.swipeLead - e.y, p.x + v.x * show * B.swipeLead - e.x);
    this.startCast(i, 'kmSwipe', 'Swipe', show, false);
    this.addTelegraph('cone', e.x, e.y, B.swipeReach, a, B.swipeArc, show, B.swipeDamage, 'hit', i);
    this.furyPair(i, a, B.swipeReach, B.swipeArc, show, B.swipeDamage);
  }

  /** BOSSV2: the Kiln Mother's fight starts in stage 1 (called when she spawns). */
  private kmStart(): void {
    this.kmStage = 1;
    this.furyStart();
    this.kmInKiln = false;
    this.kmClock = { swipe: KILN_V2.swipeEvery, egg: this.bossVariant === 'draw' || this.bossVariant === 'turning' ? KM_OPENERS.first : KILN_V2.eggFirst, kiln: 0, heat: 0, tick: 0, rings: 0, ringNext: 0, vuln: 0, bellows: 0 };
    this.kmHeat = { safe: 0, warn: 0, on: false };
    for (const g of this.kmEggs) g.alive = false;
    for (const r of this.kmRings) r.alive = false;
    this.kmSaid.clear();
    this.kmSayQ = [];
    this.kmSay('enter', KILN_V2.sayDelay);
  }

  /** CP3 remake: queue one of her taunts, `delay` s from now (after the stage banner), once per fight. */
  private kmSay(say: KilnSay, delay = 0): void {
    if (this.kmSaid.has(say)) return;
    this.kmSaid.add(say);
    // Batch 15 step 13a1: no line of hers in the moments after Combustion lights (FIRST_DELVE.midFire.quiet).
    const quiet = this.midFireAt >= 0 && say !== 'sheFalls' && say !== 'heroFalls' ? this.midFireAt + FIRST_DELVE.midFire.quiet : 0;
    this.kmSayQ.push({ say, at: Math.max(this.time + delay, quiet) });
  }

  /** Where she stands in the kiln mouth (the north wall, KILN_V2.mouthIn inside it). */
  private kmSpotY(): number {
    return -(this.arenaR - KILN_V2.mouthIn);
  }

  /** A telegraph's shown time on this run: design, 25 Nov, a Halls run shows them 1/moveScale as long. */
  private kmShow(t: number): number {
    return t / this.moveScale;
  }

  /** BOSSV2 stages 1 and 2 (design's kiln-mother-v2.md). */
  private runKilnV2(i: number, dt: number): void {
    const e = this.enemies[i];
    const p = this.player;
    const K = KILN_V2, c = this.kmClock;
    if (this.kmStage === 1) {
      if (e.hp / e.maxHp <= K.stage2At) {
        // Stage 2: she heads for the kiln (the walk is in updateEnemies); her swipe and eggs stop.
        this.kmStage = 2;
        this.bossPhase = 2;
        this.events.push({ type: 'phase', phase: 2 });
        this.kmSay('stage2', KILN_V2.sayDelay);
        if (e.castId) this.cancelCast(i);
        return;
      }
      // Swipe: she turns to the nearest hero, shows the cone, and holds her facing.
      c.swipe -= dt * ((e.restN ?? 0) > 0 ? RESTLESS.pace : 1); // RESTLESS: she swings faster while restless
      if (c.swipe <= 0) {
        c.swipe = K.swipeEvery * this.furyPace();
        const ang = datan2(p.y - e.y, p.x - e.x);
        const show = this.kmShow(K.swipeShow);
        this.startCast(i, 'kmSwipe', 'Swipe', show, false);
        this.addTelegraph('cone', e.x, e.y, K.swipeReach, ang, K.swipeArc, show, K.swipeDamage * (this.bossEnraged ? 1.5 : 1), 'hit', i);
        this.furyPair(i, ang, K.swipeReach, K.swipeArc, show, K.swipeDamage * (this.bossEnraged ? 1.5 : 1));
      }
      // V3 (12 Dec): her version shows from stage 1. Breathing: a short Kiln Draw; Turning: a short Turning Fire.
      // Only the Brooding version (Molten Cataclysm) lays eggs. The move waits out a Swipe (no cast while she casts).
      c.egg -= dt;
      if (this.bossVariant === 'draw' || this.bossVariant === 'turning') {
        if (c.egg <= 0 && !e.castId) { c.egg = KM_OPENERS.every * this.furyPace(); this.kmOpener(i); }
        return;
      }
      if (c.egg <= 0) {
        c.egg = K.eggEvery;
        const away = datan2(e.y - p.y, e.x - p.x);
        for (let k = 0; k < K.eggN; k++) {
          const g = this.kmEggs.find((q) => !q.alive);
          if (!g) break;
          const a = away + (this.rng.next() - 0.5) * K.eggSpread;
          const d = K.eggMin + (K.eggMax - K.eggMin) * this.rng.next();
          const o = { x: e.x + dcos(a) * d, y: e.y + dsin(a) * d };
          this.clampArena(o, K.eggR);
          Object.assign(g, { x: o.x, y: o.y, t: 0, dur: K.eggHatch, alive: true });
        }
      }
      return;
    }
    // Stage 2: in the kiln. The bellows come with her; break both and she falls out stunned, or after kilnMax s she
    // comes out on her own. Either way stage 3 starts.
    if (!this.kmInKiln) return;
    if (c.kiln === 0) {
      // CP3 remake: one bellows at a time, each in the cool quarter as it turns cool (kmTick), so the stage lasts about
      // bellowsN heat steps for every class instead of ending as fast as a ranged class can shoot three.
      c.bellows = 0;
      c.heat = 0;
      this.kmHeat.safe = 3; // the first step moves it to 0 (east)
    }
    c.kiln += dt;
    const left = c.bellows < K.bellowsN || this.enemies.some((o) => o.alive && o.kind === 'kilnBellows');
    if (!left || c.kiln >= K.kilnMax) {
      for (let k = 0; k < this.enemies.length; k++) if (this.enemies[k].alive && this.enemies[k].kind === 'kilnBellows') this.despawn(k);
      this.kmInKiln = false;
      this.kmStage = 3;
      this.kmHeat.on = false;
      this.kmHeat.warn = 0;
      e.y = this.kmSpotY() + K.fallOut;
      e.aux = K.sigFirst;
      this.brandT = K.brandFirst;
      if (!left) {
        e.stunT = K.stun;
        c.vuln = this.time + K.stun;
        this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'kmFallen', name: 'She Falls Out' });
        this.kmSay('fallen', KILN_V2.sayDelay);
      } else {
        this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'kmOut', name: 'Out of the Kiln' });
        this.kmSay('kilnOut', KILN_V2.sayDelay);
      }
    }
  }

  /** V3: the Breathing or Turning Kiln Mother's stage 1 move (KM_OPENERS), a smaller form of her stage 3 signature. */
  private kmOpener(i: number): void {
    const e = this.enemies[i];
    const p = this.player;
    const a0 = datan2(p.y - e.y, p.x - e.x);
    const mult = this.bossEnraged ? 1.5 : 1;
    if (this.bossVariant === 'draw') {
      const D = KM_OPENERS.draw, show = this.kmShow(D.cast);
      this.startCast(i, 'kilnDraw', 'Short Draw', show, false);
      this.addTelegraph('cone', e.x, e.y, D.reach, a0, D.arc, show, D.damage * mult, 'hit', i);
      this.kmClock.swipe = Math.max(this.kmClock.swipe, show + 1);
      return;
    }
    const T = KM_OPENERS.turning, first = this.kmShow(T.first), step = this.kmShow(T.step);
    this.startCast(i, 'turningFire', 'Half Turn', first, false);
    const dir = (this.turnDir = e.aux2 = e.aux2 > 0 ? -1 : 1);
    for (let k = 0; k < T.cones; k++) {
      this.addTelegraph('cone', e.x, e.y, T.reach, a0 + dir * k * KILN_TURN.arc, KILN_TURN.arc, first + k * step, T.damage * mult, 'hit', i);
    }
    this.kmClock.swipe = Math.max(this.kmClock.swipe, first + (T.cones - 1) * step + 1);
  }

  /** BOSSV2: eggs, the heated quarters and the eruption rings, once a step for the whole party. */
  private kmTick(dt: number): void {
    const K = KILN_V2, c = this.kmClock;
    const boss = this.bossIndex >= 0 ? this.enemies[this.bossIndex] : undefined;
    const live = !!boss?.alive && boss.kind === 'kilnMother';
    for (const g of this.kmEggs) {
      if (!g.alive) continue;
      let touched = false;
      this.eachHero(() => { if (dist2(this.player.x, this.player.y, g.x, g.y) < sq(K.eggR + PLAYER_RADIUS)) touched = true; });
      if (touched || !live) {
        g.alive = false;
        if (touched) { this.events.push({ type: 'castDone', x: g.x, y: g.y, id: 'kmEggStamped', name: '' }); this.kmSay('eggStamp'); }
        continue;
      }
      g.t += dt;
      if (g.t >= g.dur) {
        g.alive = false;
        for (let k = 0; k < K.eggAshlings; k++) {
          const a = (k / K.eggAshlings) * Math.PI * 2;
          this.spawn('ashling', g.x + dcos(a) * 20, g.y + dsin(a) * 20);
        }
        this.events.push({ type: 'castDone', x: g.x, y: g.y, id: 'kmEggHatch', name: 'Hatched' });
        this.kmSay('eggHatch');
      }
    }
    // Heat: every heatEvery s the safe quarter steps clockwise; the other three are shown heatWarn s, then burn.
    if (this.kmInKiln && live) {
      const h = this.kmHeat;
      c.heat -= dt;
      if (c.heat <= 0) {
        c.heat = K.heatEvery;
        h.safe = (h.safe + 1) % 4;
        h.warn = this.kmShow(K.heatWarn);
        h.on = false;
        const a = (h.safe * Math.PI) / 2;
        const standing = this.enemies.find((o) => o.alive && o.kind === 'kilnBellows');
        if (standing) {
          // A bellows still standing moves with the cool quarter, so a melee hero can always reach it safely.
          standing.x = dcos(a) * K.bellowsRing; standing.y = dsin(a) * K.bellowsRing;
        } else if (c.bellows < K.bellowsN) {
          c.bellows++;
          this.spawn('kilnBellows', dcos(a) * K.bellowsRing, dsin(a) * K.bellowsRing);
        }
      }
      if (h.warn > 0) {
        h.warn -= dt;
        if (h.warn <= 0) { h.warn = 0; h.on = true; c.tick = 0; }
      }
      if (h.on) {
        c.tick -= dt;
        if (c.tick <= 0) {
          c.tick += K.heatTick;
          // Full-build playtest 13 Dec: HARDER (x2.2 for Cutwick/Bulwark) made the heat, a share of max health, burn a
          // melee hero from full in ~5 s at tier 2. The heat is the room's rule, the same for every class: it skips HARDER.
          this.eachHero(() => {
            const p = this.player;
            if (p.hp > 0 && this.kmQuarter(p.x, p.y) !== h.safe) this.hurtPlayer((p.maxHp * K.heatShare) / this.harderHit, -1, false, 'Kiln Heat');
          });
        }
      }
    } else if (this.kmHeat.on || this.kmHeat.warn) { this.kmHeat.on = false; this.kmHeat.warn = 0; }
    // Eruption rings: one a second while any are left to roll, each hitting a hero once unless they stand in a gap.
    if (c.rings > 0 && live) {
      c.ringNext -= dt;
      if (c.ringNext <= 0) {
        const r = this.kmRings.find((q) => !q.alive);
        c.rings--;
        c.ringNext = K.ringEvery;
        if (r) {
          const g1 = this.rng.next() * Math.PI * 2;
          const g2 = g1 + Math.PI * (0.5 + this.rng.next());
          Object.assign(r, { x: boss!.x, y: boss!.y, r: boss!.def.radius, w: K.ringW, gaps: [g1, K.ringGap, angleDiff(g2, 0), K.ringGap], alive: true, hit: 0 });
        }
      }
    } else if (!live) c.rings = 0;
    for (const r of this.kmRings) {
      if (!r.alive) continue;
      const was = r.r;
      r.r += K.ringSpeed * this.moveScale * dt;
      if (was > this.arenaR * 1.5 || !live) { r.alive = false; continue; }
      this.eachHero((hi) => {
        const p = this.player;
        if (r.hit & (1 << hi) || p.hp <= 0) return;
        const d = dhypot(p.x - r.x, p.y - r.y);
        // The band sweeps from was to r.r this step: a hero it crossed is hit, unless they stand in a gap.
        if (d + PLAYER_RADIUS < was - r.w / 2 || d - PLAYER_RADIUS > r.r + r.w / 2) return;
        const a = datan2(p.y - r.y, p.x - r.x);
        for (let k = 0; k < r.gaps.length; k += 2) if (Math.abs(angleDiff(a, r.gaps[k])) < r.gaps[k + 1] / 2) return;
        r.hit |= 1 << hi;
        this.hurtPlayer(K.ringDamage * (this.bossEnraged ? 1.5 : 1) * this.tierDamage, this.bossIndex, false, 'Fire Rings');
      }, true);
    }
    this.kmTalk(live, boss);
  }

  /**
   * Batch 5 step 5: the other eleven bosses' taunts (sim/content/court.ts), on the Kiln Mother's moments. Each moment
   * speaks once a fight; queued lines keep COURT_SAY.gap s apart so two never replace each other's banner. The fight's
   * end (the boss or the party falls) clears the queue and speaks at once, before checkEnd ends the run.
   */
  private courtTalk(): void {
    const boss = this.bossIndex >= 0 ? this.enemies[this.bossIndex] : undefined;
    if (!boss || boss.def.rank !== 'boss' || !courtSpeaks(boss.kind) || this.encounterDef.id === 'worldShadow') return;
    const key = `${this.encounter}:${boss.kind}`;
    if (key !== this.courtFor) {
      if (!boss.alive) return;
      this.courtFor = key;
      this.courtSaid.clear();
      this.courtSayQ = [];
      this.courtSay('enter', KILN_V2.sayDelay);
    }
    let up = false, low = false;
    this.eachHero(() => { if (this.player.hp > 0) { up = true; if (this.player.hp < this.player.maxHp * 0.3) low = true; } });
    const C = COURT_SAY;
    if (!boss.alive) { this.courtSayQ = []; this.courtSay('falls'); }
    else if (!up) { this.courtSayQ = []; this.courtSay('heroFalls'); }
    else {
      // A Fury boss speaks on her own steps (they count Cousin Fork's whole health across her split); the rest on health.
      const fury = this.furyOn(boss), frac = boss.hp / boss.maxHp;
      if (fury ? this.furyStep >= 1 : frac <= C.furyAt) this.courtSay('fury', BOSS_FURY.sayDelay);
      if (fury ? this.furyStep >= 4 : frac <= C.lastAt) this.courtSay('last', BOSS_FURY.sayDelay);
      if (low) this.courtSay('heroLow');
    }
    for (let k = 0; k < this.courtSayQ.length; k++) {
      const q = this.courtSayQ[k];
      if (q.at > this.time) continue;
      this.events.push({ type: 'bossSay', say: q.say, line: courtTaunt(boss.kind, q.say, this.seed), who: boss.def.name });
      this.courtSayQ.splice(k--, 1);
    }
  }

  /** Batch 5 step 5: queue one of a Court boss's lines, `delay` s from now and COURT_SAY.gap s after the last queued one, once per fight. */
  private courtSay(say: CourtSay, delay = 0): void {
    if (this.courtSaid.has(say)) return;
    this.courtSaid.add(say);
    const end = say === 'falls' || say === 'heroFalls';
    const last = this.courtSayQ.length ? this.courtSayQ[this.courtSayQ.length - 1].at : -Infinity;
    this.courtSayQ.push({ say, at: end ? this.time : Math.max(this.time + delay, last + COURT_SAY.gap) });
  }

  /** CP3 remake: her taunts for the hero's state and the fight's end, then any queued line that is due. */
  private kmTalk(live: boolean, boss: Enemy | undefined): void {
    if (boss?.kind !== 'kilnMother') return;
    let up = false, low = false;
    this.eachHero(() => { if (this.player.hp > 0) { up = true; if (this.player.hp < this.player.maxHp * 0.3) low = true; } });
    if (!live && !boss.alive) { this.kmSayQ = []; this.kmSay('sheFalls'); }
    else if (!up) { this.kmSayQ = []; this.kmSay('heroFalls'); }
    else if (low && !this.kmOpen) this.kmSay('heroLow');
    for (let k = 0; k < this.kmSayQ.length; k++) {
      const q = this.kmSayQ[k];
      if (q.at > this.time) continue;
      this.events.push({ type: 'bossSay', say: q.say, line: (this.kmOpen ? FIRST_DELVE.says[q.say] : undefined) ?? kilnTaunt(q.say, this.seed) });
      this.kmSayQ.splice(k--, 1);
    }
  }

  /** Which heat quarter (0 east, 1 south, 2 west, 3 north; y down) the point is in. */
  kmQuarter(x: number, y: number): number {
    const a = datan2(y, x);
    return ((Math.round(a / (Math.PI / 2)) % 4) + 4) % 4;
  }

  /** Kiln Draw: each living hero slides toward the Kiln Mother while she breathes in, stopping at her edge. */
  private kilnDrawPull(i: number, dt: number, pull: number): void {
    const e = this.enemies[i];
    this.eachHero(() => {
      const p = this.player;
      const dx = e.x - p.x, dy = e.y - p.y;
      const d = dhypot(dx, dy);
      const room = d - e.def.radius - PLAYER_RADIUS;
      if (room <= 0 || d > KILN_DRAW.reach) return;
      const step = Math.min(room, pull * dt);
      p.x += (dx / d) * step;
      p.y += (dy / d) * step;
    });
  }

  private damageEnemy(i: number, amount: number, canCrit: boolean, silent = false, forceCrit = false): void {
    const e = this.enemies[i];
    if (!e.alive) return;
    // BOSSV2: from stage 2's start (the walk in, then inside the kiln) she can't be hit; fallen out, she takes double
    // for KILN_V2.stun s.
    if (e.kind === 'kilnMother' && this.kmStage === 2) return;
    e.hitAt = this.time;
    let dmg = amount;
    if (e.cracked) dmg *= e.named >= 0 ? LAST_FOE.named : LAST_FOE.taken;
    if (e.kind === 'kilnMother' && this.time < this.kmClock.vuln) dmg *= KILN_V2.stunTaken;
    let crit = false;
    if (e.def.rank !== 'normal' && this.hasMythic('giantsBane')) dmg *= this.treasureNum('giantsBane');
    // First Score (a ring, L3): a fresh foe takes a harder first cut.
    if (e.hp >= e.maxHp * RING.freshAt) dmg *= 1 + this.ringFx('firstScore');
    if (e.def.rank === 'boss' && this.heroes.length === 1) dmg *= SOLO_BOSS[this.cls] ?? 1;
    if (e.kind === 'kilnMother' && this.kilnSolo) {
      // The ease-in delves (2nd and 3rd) keep the shares from before batch 12 (KILN_EASE_IN), so they stay as gentle as they were.
      const k = (this.easeIn ? KILN_EASE_IN[this.cls] : KILN_SOLO[this.cls]) ?? 1;
      dmg *= typeof k === 'number' ? k : k[this.tier - 1] ?? 1;
    }
    if (e.kind === 'maelra' && this.heroes.length === 1 && FOUNDRY_BOSS_HP[this.tier] !== undefined) {
      const k = MAELRA_SOLO[this.cls] ?? 1;
      dmg *= typeof k === 'number' ? k : k[this.tier] ?? 1;
    }
    dmg *= MELEE_DMG[this.cls] ?? 1;
    // LUMEN_SNUFF: the Lumen's light (and the Emberwright's fire, LUMEN_SNUFF.cls) burns a Snuffer (a thief of light) harder.
    if (e.kind === 'snuffer') dmg *= this.cls === 'lumen' ? LUMEN_SNUFF.dmg : LUMEN_SNUFF.cls[this.cls] ?? 1;
    // PLANT: a ranged hero's basic attack hits harder, on every foe (it only fires planted).
    if (this.plantShot) dmg *= this.plantMul;
    // ABILITY_IMPACT: on a boss, pressed abilities hit hard and auto-attacks lighter (a splash a hit sets off counts as neither).
    const press = this.hitSrc === 2 && e.def.rank === 'boss';
    if (e.def.rank === 'boss' && this.hitSrc > 0) dmg *= press ? ABILITY_IMPACT.press[this.cls] : ABILITY_IMPACT.auto[this.cls];
    // PLANT (strict): the boss share a ranged hero's autos lost to standing still comes back here.
    if (e.def.rank === 'boss' && this.hitSrc === 1 && PLANT.classes.includes(this.cls)) dmg *= PLANT.boss[this.cls] ?? 1;
    const src = this.hitSrc;
    this.hitSrc = 0;
    if (e.burnT > 0) dmg *= 1 + 0.1 * this.rank('hemorrhage') + TREE.torrentDmg * this.tree('torrent') + TREE.ablazeDmg * this.tree('ablaze');
    // Steadfast (Duskblade tree keystone): harder hits while the Duskblade stays above half health.
    // Glow (Emberwright tree keystone) works the same way.
    if (this.tree('steadfast') > 0 && this.player.hp >= this.player.maxHp * 0.5) dmg *= 1 + TREE.steadfastDmg;
    if (this.tree('glow') > 0 && this.player.hp >= this.player.maxHp * 0.5) dmg *= 1 + TREE.glowDmg;
    if (this.tree('serene') > 0 && this.player.hp >= this.player.maxHp * 0.5) dmg *= 1 + TREE.sereneDmg;
    if (this.tree('core') > 0 && this.player.hp >= this.player.maxHp * 0.5) dmg *= 1 + TREE.coreDmg;
    // Thin Wall (a Relic): harder hits below half health, softer ones above.
    if (this.player.relic === 'thinWall') dmg *= this.player.hp < this.player.maxHp * 0.5 ? RELIC.wallLow : RELIC.wallHigh;
    // Glaze (Slagbinder tree keystone): harder hits while the Slagbinder's own plating holds.
    if (this.tree('glaze') > 0 && (this.player.plate ?? 0) > 0 && (this.player.plateUntil ?? -1) > this.time) dmg *= 1 + TREE.glazeDmg;
    // Breach (Slagbinder tree keystone): harder on a Brittle foe.
    if (this.tree('breach') > 0 && (e.brittleUntil ?? 0) > this.time) dmg *= 1 + TREE.breachDmg;
    // Refrain (Lumen tree keystone): harder on a foe standing in the Lumen's Sanctuary.
    if (this.tree('refrain') > 0 && this.player.sanctT > 0 && dist2(this.player.sanctX, this.player.sanctY, e.x, e.y) <= sq(this.sanctuaryRadius + e.def.radius)) dmg *= 1 + TREE.refrainDmg;
    // Haven (Lumen play-changer): harder hits while the Lumen stands in its own Sanctuary.
    if (this.rank('haven') > 0 && this.player.sanctT > 0 && dist2(this.player.x, this.player.y, this.player.sanctX, this.player.sanctY) <= sq(this.sanctuaryRadius)) dmg *= 1 + CAPSTONES_2.havenDmg;
    // Character tree, Kickback: harder on a foe that hit this hero in the last few seconds.
    if (e.struckBy === this.acting && this.time - (e.struckAt ?? -99) < TREE.kickbackWindow) dmg *= 1 + TREE.kickbackDmg * this.tree('kickback');
    // Turned Back (party card): the boss is busy with someone else.
    if (i === this.bossIndex && this.rank('turnedBack') > 0) {
      const k = this.bossTarget;
      if (k >= 0 && k !== this.acting) dmg *= 1 + PARTY_CARDS.turnedBack * this.rank('turnedBack');
    }
    // Brittle (Slagbinder): cracked slag on the foe, so every hero hits it harder.
    if ((e.brittleUntil ?? 0) > this.time) dmg *= this.cls === 'slagbinder' ? SLAG_KIT.brittleMult : SLAG_KIT.allyBrittle;
    dmg *= this.setDamageMult(e, silent);
    // Slag Wade: a Slagbinder standing in lava hits harder and leaves the foe Brittle (its own hits, not burn ticks).
    if (!this.burnTick && this.rank('slagWade') > 0 && this.inLava()) {
      dmg *= 1 + SITE_CARDS.wadeDmg * this.rank('slagWade');
      this.makeBrittle(i);
    }
    // Thin Ice: while the river is open, Nhevra's own footing is broken and she takes more.
    if (e.kind === 'nhevra' && (this.coldPhase >= 2 || this.nhevraLive('ice')) && this.riverOpen()) dmg *= 1 + COLD.thinIceExposed;
    // The Cinder Colossus: plated in front, open behind, until Meltdown cracks the plate.
    if (e.kind === 'colossus' && this.bossPhase < 3) {
      // A burn or bleed ticks while the boss's target is swapped in, so judge it from whoever lit it.
      const by = this.burnTick && e.burnBy !== undefined && e.burnBy < this.heroes.length ? this.heroPlayer(e.burnBy) : this.player;
      dmg *= this.colossusSide(e, by.x, by.y);
    }
    // Phase 16 U2: a planted Ballast barely feels hits (its glance sounds like the Ashwall's).
    let glance = false;
    if (e.kind === 'ballast' && e.aux >= BALLAST.plantDelay) { dmg *= BALLAST.planted; glance = true; }
    // Phase 16 U2: an Ashwall's shield takes the hits on its front, and on the foes sheltering behind it.
    if (this.ashwallUp()) {
      const by = this.burnTick && e.burnBy !== undefined && e.burnBy < this.heroes.length ? this.heroPlayer(e.burnBy) : this.player;
      const m = this.ashwallTaken(i, by.x, by.y);
      dmg *= m;
      glance = m < 1;
    }
    // Backstab (Cutwick): a direct hit from behind always crits.
    const backstab = canCrit && !this.burnTick && this.cls === 'duskblade' && this.behindFoe(e);
    if (backstab || forceCrit || (canCrit && this.rng.chance(this.critChance))) {
      dmg *= 2 + 0.1 * this.rank('brightWick') + TREE.glintCrit * this.tree('glint') + TREE.noondayCrit * this.tree('noonday') + (this.player.relic === 'crackleJar' ? RELIC.jarMult : 0) + this.ringFx('hotRim');
      crit = true;
      // Ignition rank 2: crits bring Flame Wave back sooner.
      if (this.rank('ignition') >= 2) this.player.cds[0] = Math.max(0, this.player.cds[0] - 0.3);
      // Searing Bloom: the crit bursts onto foes around the target (the splash can't crit, so it can't chain).
      if (this.rank('searingBloom') > 0) {
        const splash = dmg * CAPSTONES_2.bloomShare;
        const br = CAPSTONES_2.bloomRadius;
        this.forEachNear(e.x, e.y, br + 40, (j) => {
          if (j === i) return;
          const o = this.enemies[j];
          if (dist2(e.x, e.y, o.x, o.y) > sq(br + o.def.radius)) return;
          this.damageEnemy(j, splash, false, true);
        });
        this.events.push({ type: 'explode', x: e.x, y: e.y, r: br });
        // ...and sets the target burning, so it still pays against a lone boss.
        e.burnDps = Math.max(e.burnDps, CAPSTONES_2.bloomBurnDps * this.dmgMult);
        e.burnT = Math.max(e.burnT, CAPSTONES_2.bloomBurnTime);
        e.burnBy = this.acting;
      }
    }
    if (e.kind === 'maelra') dmg *= 1 - FOUNDRY.temperCut * this.temper;
    // Close Ranks (an Omen, CP5): plain foes shelter behind a living elite.
    if (this.ranksClosed && e.def.rank === 'normal') { dmg *= OMEN_TUNING.closeRanksTaken; glance = true; }
    if (e.kind === 'shade' && this.shadowed(e.x, e.y)) dmg *= GLARE.shadeShadowTaken;
    if (e.kind === 'frostWarden') dmg *= this.warmthAt(e.x, e.y, e.def.radius) > 0 ? COLD.wardenWarm : COLD.wardenCold;
    if (like(e.kind) === 'glassWarden' && e.aux2 > 0 && !this.invulnerable) {
      // Mirror Ward: part of the damage comes back at the attacker. Not the PLANT boost (14 Dec 2026): strict plant
      // made a planted shot hit x1.35-3.5, and the reflection grew with it, so the Warden's own ward killed ranged heroes
      // (Foundry t2-4 seeds 1-8: Slagbinder 3 and Emberwright 1 of their 8 losses).
      // Nor all of HARDER (18 Dec 2026): hurtPlayer scales every blockable hit by harderHit, but this is the hero's own
      // damage coming back, so it keeps only harderHit ^ FOUNDRY.mirrorHarder (see FOUNDRY.mirrorHarder).
      const plantBoost = Math.max(1, (this.plantShot ? this.plantMul : 1) * this.orbPlant);
      const harder = this.harderHit;
      // One Ward sends a hero back at most FOUNDRY.mirrorCap of its health in all (batch 17 step 12a). hurtPlayer
      // multiplies by bossFightMult and harderHit, so what is left is divided by them.
      const p = this.player;
      const took = (e.mirrorTook ??= []);
      const before = took[this.acting] ?? 0;
      const left = p.maxHp * FOUNDRY.mirrorCap - before;
      if (left > 0) {
        const hp = p.hp;
        const back = (dmg / plantBoost) * FOUNDRY.mirrorReflect * dpow(harder, FOUNDRY.mirrorHarder - 1);
        this.hurtPlayer(Math.min(back, left / (this.bossFightMult * harder)), -1, false, 'its Mirror Ward');
        // Set, not added: a Bulwark's block can answer inside that call, and this covers what came back for it too.
        took[this.acting] = before + Math.max(0, hp - p.hp);
      }
    }
    // BOSS_FURY: a Cracked boss takes double for BOSS_FURY.crack s, but the extra never adds more than crackCap of her bar
    // in one hit (a Cutwick's Execution crit already takes 13-38% of the Kiln Mother's bar; doubled it took 75%).
    if (e.def.rank === 'boss' && this.time < this.furyCrackUntil) dmg += Math.min(dmg * (BOSS_FURY.crackTaken - 1), e.maxHp * BOSS_FURY.crackCap);
    if (e.ward > 0) {
      const soak = Math.min(e.ward, dmg);
      e.ward -= soak;
      dmg -= soak;
    }
    // AUTO_BEAT: an auto hit on a boss is banked; every 3rd (or one that would kill) lands the whole bank as one hit.
    let land = dmg;
    let held = false;
    if (src === 1 && !silent && e.def.rank === 'boss') {
      const p = this.player;
      if ((p.beatN ?? 0) > 0 && p.beatI !== i) this.landBeat();
      p.beatI = i;
      if ((p.beatN ?? 0) === 0) p.beatAt = this.time;
      p.beatN = (p.beatN ?? 0) + 1;
      p.beatAmt = (p.beatAmt ?? 0) + dmg;
      p.beatCrit = !!p.beatCrit || crit;
      if (p.beatN >= AUTO_BEAT.every || p.beatAmt >= e.hp) {
        land = p.beatAmt;
        crit = p.beatCrit;
        p.beatN = 0;
        p.beatAmt = 0;
        p.beatCrit = false;
      } else {
        land = 0;
        held = true;
      }
    }
    e.hp -= land;
    // BOSS_FURY: a health step is checked as it is crossed (a stun or a cast can't make her skip one).
    // 5zo: in her remade fight's stage 1 a hit that would kill her is checked too (she holds at her kiln step).
    if ((e.hp > 0 || (this.kmStage === 1 && e.kind === 'kilnMother')) && this.furyOn(e)) this.furyHit(i);
    // Phase 14 X5: a named foe in the Coldmarrow feeds the hitter's coal for each tenth of its health they take,
    // so one long fight with a 2x elite (and nothing dying) doesn't run the coal dry.
    if (e.named >= 0 && dmg > 0 && this.dungeonId === 'coldmarrow' && this.player.coal !== undefined) {
      const tenths = (hp: number) => Math.floor(((e.maxHp - Math.max(0, hp)) / e.maxHp) * 10);
      const steps = tenths(e.hp) - tenths(e.hp + dmg);
      if (steps > 0) this.player.coal = Math.min(1, this.player.coal + steps * COLD.namedFeed);
    }
    // Design 11 Dec (playtest: a Warded boss read as a 12 s stall): the Omen skips bosses, which already have their
    // Crack and Fury steps (top ten "always hittable"). The named-foe Warded mark is unchanged.
    if (!e.warded && e.hp > 0 && e.hp < e.maxHp * 0.5 && this.hasOmen('warded') && !this.stress && e.def.rank !== 'boss') {
      e.warded = true;
      e.ward = e.maxHp * OMEN_TUNING.wardShare;
      this.events.push({ type: 'ward', index: i, amount: e.ward });
    }
    this.damageDealt += dmg;
    if (this.threat.length) damageThreat(this.threat[i], this.heroes[this.acting].id, dmg, this.threatMult);
    // Hits on the run's boss count triple toward the world boss (a raid only while its boss is the live one: raidCountsTriple).
    // A boss counts its PLACE_HP share back in, so a kill credits the world boss what a full-health boss did (CP4, RAID_BOSS).
    // Design, 30 Nov: this replaces the 60 s shadow fight that used to follow every won run (playtest cp4-cp6 issue 1).
    if (e.kind === 'worldShadow') this.shadowDamage += dmg;
    else if (e.kind === 'grandmotherSlag' || e.kind === 'vorhulm' || e.kind === 'colossus' || e.kind === 'regent') this.shadowDamage += dmg / this.placeHp(true);
    else if (this.worldBoss && e.def.rank === 'boss' && !this.dungeonDef.raid) {
      if (this.raidStart < 0) this.raidStart = this.time;
      this.shadowDamage += dmg / this.placeHp(true);
    }
    // Wheel turns on whoever hurt him most lately.
    if (e.kind === 'colossus') this.colDmg[this.acting] = (this.colDmg[this.acting] ?? 0) + dmg;
    const thirst = this.rank('thirst');
    const leech = 0.02 * thirst + TREE.leechHeal * this.tree('leech');
    if (leech > 0) this.player.hp = Math.min(this.player.maxHp, this.player.hp + dmg * leech * this.panHeal(this.player));
    // Warming Pan (a Relic): every hit mends its carrier a little.
    if (this.player.relic === 'warmingPan' && dmg > 0 && this.player.hp > 0) this.player.hp = Math.min(this.player.maxHp, this.player.hp + dmg * RELIC.panLeech);
    // Wet Clay (a Relic): a hit (not a burn tick) slows the foe.
    if (this.player.relic === 'wetClay' && !this.burnTick && dmg > 0 && e.hp > 0) this.slow(i, RELIC.claySlow, RELIC.clayTime);
    if (!silent && !held) {
      e.flash = 0.08;
      this.events.push({ type: 'hit', x: e.x, y: e.y, amount: land, crit, hero: this.acting, kind: e.kind, foe: i, ...(glance ? { glance: true as const } : {}), ...(press ? { press: true as const } : {}) });
    }
    // The stagger: a pressed hit slows the boss a moment (never a stun, so it can't cancel a swing or a cast).
    if (press && e.hp > 0 && !e.def.stationary) this.slow(i, ABILITY_IMPACT.slow, ABILITY_IMPACT.slowTime);
    if (canCrit && this.hasMythic('splittingCinders')) {
      let other = -1;
      this.forEachNear(e.x, e.y, 70, (j) => {
        if (other < 0 && j !== i) other = j;
      });
      if (other >= 0) this.damageEnemy(other, dmg * this.treasureNum('splittingCinders'), false, true);
    }
    if (backstab && !silent) this.events.push({ type: 'backstab', x: e.x, y: e.y, hero: this.acting });
    this.hitSrc = src;
    // Still standing: a Glass Warden's Mirror Ward (above) hits back mid-blow, and a Bulwark's own block can strike it dead there.
    // Killed twice, it paid twice and left aliveEnemies one short, so the boss's fight read as cleared as she walked in.
    if (e.hp <= 0 && e.alive) {
      // Backstab: a killing blow from behind readies Rending Dash (not an option swapped onto Q).
      if (backstab && !this.isAlt(0)) this.player.cds[0] = 0;
      // Second Firing (a ring, L3): each kill mends the hero who made it.
      const mend = this.ringFx('secondFiring');
      if (mend > 0 && this.player.hp > 0) this.healPlayer(this.player.maxHp * mend);
      this.killEnemy(i);
    }
  }

  /** Verb set damage bonuses (R4). `silent` hits (damage over time) don't spend a Tidewalker charge. */
  private setDamageMult(e: Enemy, silent: boolean): number {
    const p = this.player;
    let m = 1;
    // A rank-3 Kiln Mother's Mitts raises both Kilnstopper numbers by x1.25 (the hitter's rank, for exposure too).
    if ((p.kbT ?? 0) > 0) m *= 1 + SET_TUNING.kbDamage * this.treasureNum('kilnbreaker');
    if ((e.exposedT ?? 0) > 0) m *= 1 + SET_TUNING.kbExposed * this.treasureNum('kilnbreaker');
    if ((e.staggerT ?? 0) > 0) m *= FIRST_DELVE.stagger.taken;
    if ((p.gwT ?? 0) > 0) m *= 1 + SET_TUNING.gwDamage * this.treasureNum('glarewarden');
    if ((p.warmth ?? 0) > 0) m *= 1 + SET_TUNING.hkDamage * this.treasureNum('hearthkeeper') * (p.warmth ?? 0);
    if (p.planted && this.setCount('wrackrider') >= 3) m *= 1 + SET_TUNING.wrDamage * this.treasureNum('wrackrider');
    if ((p.bondT ?? 0) > 0) m *= 1 + SET_TUNING.knBond * this.treasureNum('kinbound');
    if ((p.relayT ?? 0) > 0) m *= 1 + SET_TUNING.rlDamage * this.treasureNum('relay');
    // A rank-3 Uncle Glut's Toothpick raises both Crawsplitter numbers by x1.25 (the hitter's rank, as for Kilnstopper).
    if ((p.freedT ?? 0) > 0) m *= 1 + SET_TUNING.csFreed * this.treasureNum('crawsplitter');
    if (e.kind === 'craw' && this.setCount('crawsplitter') >= 2) m *= 1 + SET_TUNING.csCraw * this.treasureNum('crawsplitter');
    if (e.kind === 'colossus' && this.setCount('platewalker') >= 3 && this.behindColossus(e, p.x, p.y)) m *= 1 + SET_TUNING.pwDamage * this.treasureNum('platewalker');
    if ((p.spentT ?? 0) > 0 && this.setCount('handover') >= 3) m *= 1 + SET_TUNING.hoDamage * this.treasureNum('handover');
    if (this.heroes.length > 1 && this.setCount('ventwalker') >= 2 && this.splitFromAllies()) m *= 1 + SET_TUNING.vwDamage * this.treasureNum('ventwalker');
    if (p.surge && !silent) {
      p.surge = false;
      p.moveT = 0;
      m *= 1 + SET_TUNING.twSurge * this.treasureNum('tidewalker');
    }
    return m;
  }

  /** Ticks the verb set timers for the acting hero. */
  private updateSets(moving: boolean, dt: number): void {
    const p = this.player;
    p.moving = moving;
    if ((p.kbT ?? 0) > 0) p.kbT = (p.kbT ?? 0) - dt;
    if ((p.gwT ?? 0) > 0) p.gwT = (p.gwT ?? 0) - dt;
    if ((p.coverT ?? 0) > 0) p.coverT = (p.coverT ?? 0) - dt;
    if ((p.bondT ?? 0) > 0) p.bondT = (p.bondT ?? 0) - dt;
    if ((p.relayT ?? 0) > 0) p.relayT = (p.relayT ?? 0) - dt;
    if ((p.freedT ?? 0) > 0) p.freedT = (p.freedT ?? 0) - dt;
    if ((p.spentT ?? 0) > 0) p.spentT = Math.max(0, (p.spentT ?? 0) - dt);
    if ((p.warmth ?? 0) > 0) {
      p.warmT = (p.warmT ?? 0) + dt;
      if (p.warmT >= SET_TUNING.hkFade) { p.warmT -= SET_TUNING.hkFade; p.warmth = (p.warmth ?? 0) - 1; }
    }
    if (this.setCount('tidewalker') >= 3) {
      p.moveT = moving ? (p.moveT ?? 0) + dt : 0;
      if ((p.moveT ?? 0) >= SET_TUNING.twCharge) p.surge = true;
    }
    if (this.setCount('wrackrider') >= 2) {
      // Standing still for wrStill plants you; walking off keeps you Planted for wrHold more.
      p.stillT = moving ? 0 : (p.stillT ?? 0) + dt;
      if (p.stillT >= SET_TUNING.wrStill || (this.rafts.length > 0 && this.onRaft(p.x, p.y))) p.plantT = SET_TUNING.wrHold;
      else if ((p.plantT ?? 0) > 0) p.plantT = (p.plantT ?? 0) - dt;
      p.planted = (p.plantT ?? 0) > 0;
    }
  }

  /**
   * Mastery card: a red tell that landed. It counts when the hero stood in it as it appeared or as it landed; it is
   * dodged when the hero walked out, or stood in it while a roll's guard was up (rolled through).
   */
  private countTell(p: Player, wasIn: boolean, inside: boolean): void {
    if (!wasIn && !inside) return;
    p.tells = (p.tells ?? 0) + 1;
    if (!inside || ((p.rollT ?? 0) > 0 && p.shieldT > 0)) p.dodges = (p.dodges ?? 0) + 1;
  }

  /** Glarewarden: the hero stepped out of a marked attack before it landed. */
  private dodged(): void {
    const n = this.setCount('glarewarden');
    if (n < 2 || this.time < (this.player.gwReadyAt ?? 0)) return;
    this.player.gwReadyAt = this.time + SET_TUNING.gwEvery;
    const healed = this.healPlayer(this.player.maxHp * SET_TUNING.gwHeal * this.treasureNum('glarewarden'));
    if (n >= 3) this.player.gwT = SET_TUNING.gwTime;
    this.events.push({ type: 'dodge', x: this.player.x, y: this.player.y, healed });
  }

  /**
   * Kinbound: the acting hero just covered ally `k` (a heal, or with `taunt` a taunt off it).
   * A healed ally wearing 2 pieces is Covered; a coverer wearing 3 Bonds itself and the ally.
   */
  private kinCover(k: number, taunted = false): void {
    const a = this.heroes[k].player;
    if (!taunted && (this.heroes[k].loadout.sets?.kinbound ?? 0) >= 2) a.coverT = SET_TUNING.knTime;
    if (this.setCount('kinbound') >= 3) {
      a.bondT = SET_TUNING.knTime;
      this.player.bondT = SET_TUNING.knTime;
    }
  }

  /** Ventwalker: an ally is alive, and none is within range of the acting hero. */
  private splitFromAllies(): boolean {
    const p = this.player;
    const r2 = SET_TUNING.dgRange * SET_TUNING.dgRange;
    let alive = false;
    for (let k = 0; k < this.heroes.length; k++) {
      if (k === this.acting) continue;
      const q = this.heroPlayer(k);
      if (q.hp <= 0) continue;
      if (dist2(p.x, p.y, q.x, q.y) <= r2) return false;
      alive = true;
    }
    return alive;
  }

  /** Deepguard (group set): the damage multiplier for the acting hero from its own pieces and from a nearby ally's 3-piece guard. */
  private deepguardMult(): number {
    const p = this.player;
    const r2 = SET_TUNING.dgRange * SET_TUNING.dgRange;
    const mine = this.setCount('deepguard');
    let near = false;
    let guard = 0;
    for (let k = 0; k < this.heroes.length; k++) {
      if (k === this.acting) continue;
      const q = this.heroPlayer(k);
      if (q.hp <= 0 || dist2(p.x, p.y, q.x, q.y) > r2) continue;
      near = true;
      // The guard is the ally's: a rank-3 Iron Uncle's Mail on them raises it (treasures.md rule 4).
      const l = this.heroes[k].loadout;
      if ((l.sets?.deepguard ?? 0) >= 3) guard = Math.max(guard, treasureValue('deepguard', l.ranks?.deepguard ?? 1));
    }
    let m = 1;
    if (near && mine >= 2) m *= 1 - SET_TUNING.dgCut * this.treasureNum('deepguard');
    if (guard > 0) m *= 1 - SET_TUNING.dgAura * guard;
    return m;
  }

  /** How many pieces of a verb set the acting hero wears. */
  setCount(id: SetId): number {
    return this.loadout.sets?.[id] ?? 0;
  }

  hasMythic(id: Loadout['mythics'][number]): boolean {
    return this.loadout.mythics.includes(id);
  }

  /** Batch L step L3: the acting hero's ring effect number (RING_FX), 0 when its ring has none. */
  ringFx(id: RingFxId): number {
    return this.loadout.ringFx?.[id] ?? 0;
  }

  hasWeaponFx(id: Loadout['weaponFx'][number]): boolean {
    return this.loadout.weaponFx.includes(id);
  }

  /** CP6: a Treasure rule's main number at the acting hero's rank (rank 1, today's number, when worn without a Treasure). */
  treasureNum(rule: string): number {
    return treasureValue(rule, this.loadout.ranks?.[rule] ?? 1);
  }

  private killEnemy(i: number): void {
    const e = this.enemies[i];
    if (e.castId) this.cancelCast(i);
    if (e.lungeW > 0 || e.lungeD > 0) this.stopLunge(i);
    e.alive = false;
    this.aliveEnemies--;
    this.kills++;
    this.events.push({ type: 'kill', x: e.x, y: e.y, kind: e.kind });
    if (this.dungeonId === 'coldmarrow' && COLD_FED_BY.includes(e.kind) && this.player.coal !== undefined) {
      // A frost-touched kill feeds the killer's Hearthcoal.
      const feed = (e.kind === 'snuffer' ? COLD.snufferFeed : COLD.feed) * (this.setCount('hearthkeeper') >= 2 ? 1 + SET_TUNING.hkFeed * this.treasureNum('hearthkeeper') : 1);
      this.player.coal = Math.min(1, this.player.coal + feed);
    }
    if (this.setCount('hearthkeeper') >= 2) {
      // Hearthkeeper: every kill stokes a Warmth.
      this.player.warmth = Math.min(SET_TUNING.hkMax, (this.player.warmth ?? 0) + 1);
      this.player.warmT = 0;
    }
    if (e.kind === 'glassDouble') {
      // RESTLESS: a broken Glass Double takes its beam with it. Her glass, not a foe: no Omen bursts or spawns from it.
      for (const t of this.telegraphs) if (t.alive && t.owner === i) t.alive = false;
    } else this.omensOnKill(e);
    // Spreading Coals: a foe that dies burning passes its fire to its neighbours.
    if (e.burnT > 0 && this.rank('pyroclasm') > 0) {
      const dps = e.burnDps;
      this.forEachNear(e.x, e.y, 110, (j) => {
        const n = this.enemies[j];
        if (j === i || dist2(e.x, e.y, n.x, n.y) > 80 * 80) return;
        n.burnDps = Math.max(n.burnDps, dps);
        n.burnT = Math.max(n.burnT, 3);
        n.burnBy = this.acting;
      });
    }
    if (like(e.kind) === 'emberTwin') this.twinFell(e.maxHp, e.kind);
    if (e.kind === 'craw') this.crawBroken();
    if (e.burnT > 0 && this.rank('crimsonTide') > 0) {
      // Crimson Tide: the bleed bursts onto everything close by.
      const bleed = Math.max(e.burnDps, 14 * this.dmgMult);
      this.forEachNear(e.x, e.y, 120, (j) => {
        const o = this.enemies[j];
        if (dist2(e.x, e.y, o.x, o.y) > 120 * 120) return;
        o.burnDps = Math.max(o.burnDps, bleed);
        o.burnT = Math.max(o.burnT, 4);
        o.burnBy = this.acting;
      });
      this.events.push({ type: 'explode', x: e.x, y: e.y, r: 120 });
    }
    // YSMERETV2 stage 2: the flames share one health, so when one goes out the other does too (and that one is the win).
    if (e.kind === 'ysmeret' && this.ysStage === 2) {
      const other = this.enemies.findIndex((o, j) => j !== i && o.alive && o.kind === 'ysmeret');
      if (other >= 0) { this.bossIndex = other; this.enemies[other].hp = 0; this.killEnemy(other); return; }
    }
    if (e.def.rank === 'boss') {
      this.victory = true;
      // The run ends on this tick, so boss loot goes straight to the bags.
      // The first time you beat a tier, the boss's item is at least FIRST_CLEAR_LADDER's rarity; otherwise it rolls on the boss table.
      // Every hero in the party gets their own boss item (not only whoever landed the
      // killing blow). Group dungeons add a second boss-table item each, but only
      // for a real party: a bot-filled run pays like a solo one.
      const raid = !!this.dungeonDef.raid;
      // The better of the first-clear ladder and a raid's guaranteed Epic.
      const floors: Rarity[] = ['common'];
      if (this.firstClear) floors.push(firstClearRarity(this.tier));
      if (raid && RAID_LOOT.epic) floors.push('epic');
      const min = floors.reduce((a, b) => (RARITIES.indexOf(b) > RARITIES.indexOf(a) ? b : a));
      const group = this.dungeonDef.style === 'group' && this.fillBots === 0;
      const give = () => {
        this.pickUp(this.withSet(this.makeItem('boss', min, this.jar?.result === 'cracked' ? SEALED_JAR.bossUp : 0)));
        if (group) this.pickUp(this.makeItem('boss'));
        if (raid) for (let k = 0; k < RAID_LOOT.extra; k++) this.pickUp(this.makeItem('boss'));
      };
      if (this.heroes.length === 1) give();
      else {
        const at = this.acting;
        for (let k = 0; k < this.heroes.length; k++) {
          this.use(k);
          give();
        }
        this.use(at);
      }
      return;
    }
    if (like(e.kind) === 'rift') {
      this.addHeat(20);
      this.events.push({ type: 'riftClosed', x: e.x, y: e.y });
    }
    if (e.named >= 0) {
      // A named elite (a rare spawn): its own loot from the rare table, and a Vengeful one bursts where it fell.
      this.dropLoot(e.x, e.y, 'rare');
      if (AFFIXES[e.affix] === 'Vengeful') this.addTelegraph('circle', e.x, e.y, NAMED.burstR, 0, 0, NAMED.burstDelay, NAMED.burstDmg, 'hit', -1, e.def.name, 'Vengeful burst');
      // Phase 14 X2 Brood: its pack comes out of it.
      if (AFFIXES[e.affix] === 'Brood') {
        const kind = BROOD_KIND[this.dungeonId] ?? 'cinderhound';
        for (let k = 0; k < NAMED.broodN; k++) {
          const a = (k / NAMED.broodN) * Math.PI * 2 + 0.6;
          this.spawn(kind, e.x + dcos(a) * 36, e.y + dsin(a) * 36);
        }
      }
      this.namedKills++;
      this.events.push({ type: 'namedKill', x: e.x, y: e.y, name: this.namedName(i) });
    }
    if (e.kind === 'ashmaw') {
      this.dropLoot(e.x, e.y, 'elite');
    }
    if (like(e.kind) === 'cinderBrute') this.dropLoot(e.x, e.y, 'elite');
    if (this.stress && e.def.rank === 'normal' && this.rng.chance(TRASH_DROP)) this.dropLoot(e.x, e.y, 'trash');
    if (like(e.kind) === 'cinderBrute' && !this.firstDelve) {
      this.eliteKilled = true;
      // Elite chest: a free bonus draft (not in the opening: one draft per room clear is enough to read).
      this.events.push({ type: 'chest', x: e.x, y: e.y });
      // Batch 16 step 5zzzk: the fight's first chest only. Another raises a Spark they hold on the spot, with no card, so a
      // fight never leaves more than one deal of Sparks (the chest's and the clear's) and the Relic.
      // Step 5zzzr: and never one beside the Relic, so every chest in the door guard's room raises one.
      if (this.chestPaid || (this.guardAhead && this.halls?.packs.some((pk) => pk.guard && pk.state === 'awake'))) {
        const at = this.acting;
        this.eachHero(() => this.chestSpark(), true);
        this.use(at);
      }
      else for (let h = 0; h < this.heroes.length; h++) this.heroPlayer(h).pendingLevels++;
      this.chestPaid = true;
    }
    if (e.def.xp > 0 && this.stress) this.dropGem(e.x, e.y, e.def.xp);
  }

  // ---------------------------------------------------------------- effects

  private addZone(x: number, y: number, r: number, dps: number, life: number): void {
    const z = this.zones.find((q) => !q.alive);
    if (!z) return;
    Object.assign(z, { alive: true, x, y, r, dps, life, maxLife: life, tickT: 0, owner: this.acting });
  }

  private updateZones(dt: number, owner = 0): void {
    for (const z of this.zones) {
      if (!z.alive || z.owner !== owner) continue;
      z.life -= dt;
      if (z.life <= 0) {
        z.alive = false;
        continue;
      }
      z.tickT -= dt;
      if (z.tickT > 0) continue;
      z.tickT = 0.5;
      this.forEachNear(z.x, z.y, z.r + 50, (i) => {
        const e = this.enemies[i];
        if (dist2(z.x, z.y, e.x, e.y) <= sq(z.r + e.def.radius)) this.damageEnemy(i, z.dps * 0.5, false, true);
      });
    }
  }

  private addStrike(x: number, y: number, r: number, dmg: number): void {
    const k = this.strikes.findIndex((q) => !q.alive);
    if (k < 0) return;
    Object.assign(this.strikes[k], { alive: true, x, y, r, t: 0.35, dmg });
    this.strikeOwner[k] = this.acting;
  }

  private updateStrikes(dt: number, owner = 0): void {
    for (let k = 0; k < this.strikes.length; k++) {
      const s = this.strikes[k];
      if (!s.alive || this.strikeOwner[k] !== owner) continue;
      s.t -= dt;
      if (s.t > 0) continue;
      s.alive = false;
      this.events.push({ type: 'strike', x: s.x, y: s.y, r: s.r });
      this.forEachNear(s.x, s.y, s.r + 50, (i) => {
        const e = this.enemies[i];
        if (dist2(s.x, s.y, e.x, e.y) <= sq(s.r + e.def.radius)) this.damageEnemy(i, s.dmg, true);
      });
    }
  }

  private updateLances(dt: number): void {
    for (const l of this.lances) if (l.alive && (l.life -= dt) <= 0) l.alive = false;
  }

  private addTelegraph(
    shape: 'circle' | 'cone', x: number, y: number, r: number, angle: number, arc: number, dur: number, dmg: number,
    kind: 'hit' | 'soak' | 'bloom' = 'hit', owner = -1, cause?: string, blow?: string,
  ): Telegraph | undefined {
    const t = this.telegraphs.find((q) => !q.alive);
    if (!t) return undefined;
    // Wide Circles (a tier rule): a red circle a living non-boss foe casts is wider (not soaks, blooms, hazards or a boss's).
    if (shape === 'circle' && kind === 'hit' && owner >= 0 && this.hasRule('wideCircles') && this.enemies[owner]?.alive && this.enemies[owner].def.rank !== 'boss') r *= TIER_RULE_TUNING.circleScale;
    // Panel 12 Dec follow-up 1c: a red mark placed after a TOGETHER gold ring never covers it (it isn't placed). The
    // ring already avoids the marks that were up when it landed (togetherTick); this covers the ones that come later
    // (Dowager Bellows' Gust, the Glass Heir's beam, Aunt Ebb's Tide Lane all landed on it, tools/_p late-ring probe).
    // Half-room moves (arc of half a turn or more, Aunt Ebb's Flood) are placed anyway: they and the ring wait for each other.
    if (kind === 'hit' && arc < Math.PI && this.tgRingCovered(shape, x, y, r, angle, arc)) return undefined;
    Object.assign(t, { alive: true, shape, x, y, r, angle, arc, t: 0, dur, dmg, kind, owner, wasIn: false, cause, blow: kind === 'hit' ? blow || this.blowFor(owner, cause) : kind === 'bloom' ? 'Bloom' : '', echo: false, art: '', turn: -1 });
    t.wasIn = kind === 'hit' && this.insideTelegraph(t);
    if (this.heroes.length > 1) {
      let m = 0;
      if (kind === 'hit') for (let i = 0; i < this.heroes.length; i++) { const q = this.heroPlayer(i); if (q.hp > 0 && this.insideFor(t, q)) m |= 1 << i; }
      t.inMask = m;
    }
    return t;
  }

  /** Would a red mark of this shape cover a live TOGETHER gold ring (its middle, or any point half its radius out)? */
  private tgRingCovered(shape: 'circle' | 'cone', x: number, y: number, r: number, angle: number, arc: number): boolean {
    for (const g of this.telegraphs) {
      if (!g.alive || g.kind !== 'soak' || g.owner !== TOGETHER.ringOwner) continue;
      if (this.markCovers(shape, x, y, r, angle, arc, g.x, g.y, g.r * TOGETHER.stack.keepClear, 8)) return true;
    }
    return false;
  }

  /** Does a red mark reach the point (gx, gy) or any of `n` points `gr` out round it? Circles and cones. */
  private markCovers(shape: 'circle' | 'cone', x: number, y: number, r: number, angle: number, arc: number, gx: number, gy: number, gr: number, n: number): boolean {
    if (shape === 'circle') return dist2(gx, gy, x, y) < sq(r + gr);
    for (let k = -1; k < n; k++) {
      const px = k < 0 ? gx : gx + dcos((k * Math.PI * 2) / n) * gr;
      const py = k < 0 ? gy : gy + dsin((k * Math.PI * 2) / n) * gr;
      if (dist2(px, py, x, y) > r * r) continue;
      let d = datan2(py - y, px - x) - angle;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      if (Math.abs(d) <= arc / 2) return true;
    }
    return false;
  }

  /** Names the boss Fury move a mark belongs to: `art` for its art (Telegraph.art, drawn only), `blow` for the hit it lands. */
  private artMark(art: string, t: Telegraph | undefined, blow = ''): void {
    if (t) t.art = art;
    if (t && blow) t.blow = blow;
  }

  /** Is the acting hero inside this telegraph's area right now? */
  private insideTelegraph(t: Telegraph): boolean {
    return this.insideFor(t, this.player);
  }

  private insideFor(t: Telegraph, p: Player): boolean {
    const dd = dist2(p.x, p.y, t.x, t.y);
    if (t.shape === 'circle') return dd <= sq(t.r + PLAYER_RADIUS * 0.5);
    if (dd > t.r * t.r) return false;
    let d = datan2(p.y - t.y, p.x - t.x) - t.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d) <= t.arc / 2;
  }

  // ---------------------------------------------------------------- the Glarewell

  /** Lensbearers raise the lens (Glare); Brandkeepers Brand the hero. */
  private runGlareElite(i: number): void {
    // runAbilities has already advanced casts and the ability timer.
    const e = this.enemies[i];
    if (e.abilityT > 0) return;
    if (e.kind === 'lensbearer') {
      e.abilityT = GLARE.glareEvery * (this.heat === 'highSun' ? HEAT_TUNING.sunGlare : 1);
      this.startCast(i, 'glare', 'Glare', GLARE.glareWarn, true);
    } else if (e.kind === 'brandkeeper') {
      // One Brand at a time, and a breather after each burst.
      if (this.markT > 0) { e.abilityT = this.markT + GLARE.brandGap; return; }
      e.abilityT = GLARE.brandEvery;
      this.startCast(i, 'brand', 'Brand', GLARE.brandCast, false);
    }
  }

  /** Brands burst, the Twin Lamps' beam burns, pillars crack. */
  private runGlarewell(dt: number): void {
    const p = this.player;
    this.lensmotherClock(dt);
    if (this.markT > 0) {
      this.markT -= dt;
      if (this.markT <= 0) {
        this.markT = 0;
        this.burstBrand();
        if (this.markQueued > 0) {
          this.markQueued--;
          this.markT = GLARE.brandTime;
        }
      }
    }
    // The Twin Lamps: a beam of light runs between them while both stand.
    let a = -1;
    let b = -1;
    for (let j = 0; j < this.enemies.length; j++) {
      const o = this.enemies[j];
      if (!o.alive || o.kind !== 'twinLamp') continue;
      if (a < 0) a = j;
      else if (b < 0) b = j;
    }
    this.lampBeam = null;
    if (a >= 0 && b >= 0) {
      const ea = this.enemies[a];
      const eb = this.enemies[b];
      // H3b: on a Halls map a wall between them breaks the beam.
      if (dist2(ea.x, ea.y, eb.x, eb.y) <= sq(GLARE.lampMaxDist) && !(this.hallsOn && !clearWalk(this.halls!, ea.x, ea.y, eb.x, eb.y))) {
        this.lampBeam = { x1: ea.x, y1: ea.y, x2: eb.x, y2: eb.y };
        this.lampTickT -= dt;
        if (this.lampTickT <= 0) {
          this.lampTickT = 0.5;
          if (segDist2(p.x, p.y, ea.x, ea.y, eb.x, eb.y) <= sq(GLARE.lampWidth + PLAYER_RADIUS)) {
            this.hurtPlayer(GLARE.lampDps * 0.5 * this.tierDamage, a);
          }
        }
      }
    }
  }

  private burstBrand(): void {
    if (this.heroes.length > 1) {
      // Co-op: every living hero carries a Brand. Each burst hits every hero
      // inside it, so a party that bunches up takes several.
      const at = this.acting;
      const centres: { x: number; y: number }[] = [];
      for (let h = 0; h < this.heroes.length; h++) {
        const q = this.heroPlayer(h);
        if (q.hp > 0) centres.push({ x: q.x, y: q.y });
      }
      for (const c of centres) this.burstBrandAt(c.x, c.y, true);
      this.use(at);
      return;
    }
    this.burstBrandAt(this.player.x, this.player.y, false);
  }

  private burstBrandAt(x: number, y: number, party: boolean): void {
    const p = { x, y };
    const r = GLARE.brandRadius;
    if (party) {
      this.eachHero(() => {
        if (dist2(this.player.x, this.player.y, x, y) <= sq(r + PLAYER_RADIUS)) this.hurtPlayer(GLARE.brandDamage * this.tierDamage, -1, false, 'the Brand');
      });
    } else this.hurtPlayer(GLARE.brandDamage * this.tierDamage, -1, false, 'the Brand');
    this.pillars.forEach((c, k) => {
      if (!c.cracked && !c.fixed && dist2(p.x, p.y, c.x, c.y) <= sq(r + c.r)) {
        c.cracked = true;
        this.events.push({ type: 'pillarCrack', index: k });
      }
    });
    // The burst feeds any enemy caught in it.
    for (const o of this.enemies) {
      if (!o.alive || dist2(p.x, p.y, o.x, o.y) > sq(r + o.def.radius)) continue;
      const amount = o.maxHp * GLARE.brandHeal * this.healTakenMult(o);
      o.hp = Math.min(o.maxHp, o.hp + amount);
      this.events.push({ type: 'heal', x: o.x, y: o.y, amount });
    }
    this.events.push({ type: 'brandBurst', x: p.x, y: p.y, r });
  }

  /** The Lensmother: Glare (hide), Twin Brand (spread), then she cracks the pillars one by one. */
  /**
   * The Lensmother's clocks: enrage, phases and the phase 3 pillar cracks.
   * They run every tick from runGlarewell, so they keep time while she casts.
   */
  private lensmotherClock(dt: number): void {
    if (this.bossIndex < 0) return;
    const e = this.enemies[this.bossIndex];
    if (!e || !e.alive || e.kind !== 'lensmother') return;
    if (!this.bossEnraged && this.time - e.spawnedAt > GLARE.enrageAfter) {
      this.bossEnraged = true;
      this.events.push({ type: 'bossEnrage' });
    }
    const frac = e.hp / e.maxHp;
    const phase = frac > 0.6 ? 1 : frac > 0.25 ? 2 : 3;
    if (phase > this.bossPhase) {
      this.bossPhase = phase;
      this.events.push({ type: 'phase', phase });
      // The first crack comes soon after phase 3 starts, so every kill sees it.
      if (phase === 3) this.crackT = GLARE.firstCrack;
    }
    // Phase 3: every so often a pillar shatters (telegraphed on the stone first).
    if (phase >= 3) {
      this.crackT -= dt;
      if (this.crackT <= 0) {
        this.crackT = GLARE.crackEvery;
        const left = this.pillars.map((c, k) => (c.cracked ? -1 : k)).filter((k) => k >= 0);
        if (left.length > 1) {
          const k = left[this.rng.int(left.length)];
          const c = this.pillars[k];
          this.addTelegraph('circle', c.x, c.y, c.r + 40, 0, 0, GLARE.crackDelay, 20, 'hit', -1, 'a cracking pillar');
          this.crackPending = { index: k, t: GLARE.crackDelay };
        }
      }
    }
    if (this.crackPending) {
      this.crackPending.t -= dt;
      if (this.crackPending.t <= 0) {
        const k = this.crackPending.index;
        this.crackPending = null;
        if (!this.pillars[k].cracked) {
          this.pillars[k].cracked = true;
          this.events.push({ type: 'pillarCrack', index: k });
        }
      }
    }
  }

  /**
   * The Lensmother's casts: Glare (hide), Twin Brand (spread) from phase 2,
   * and a Lens Sweep cone in between. runAbilities has already advanced any
   * cast and her ability timer.
   */
  private runLensmother(i: number, dt: number): void {
    const e = this.enemies[i];
    const p = this.player;
    // HEIR_FURY: her Crack and Fury steps every 20% of her health. While she reels nothing of hers moves on.
    if (this.furyOn(e) && this.runHeirFury(i, dt)) return;
    if (RESTLESS.moves[e.kind]) this.runRestless(i, dt);
    this.glareT -= dt;
    if (this.glareT <= 0) {
      this.glareT = (this.bossEnraged ? GLARE.bossGlareEvery * 0.6 : GLARE.bossGlareEvery) * (this.heat === 'highSun' ? HEAT_TUNING.sunGlare : 1);
      this.startCast(i, 'glare', 'Glare', GLARE.glareWarn, false);
      // Y3 Carried Light: from phase 2 she carries the light; the shadows swing as the warning starts.
      // Batch 3 step 4: a Carrying run carries it from the start.
      let carry = (this.bossPhase >= 2 || this.stage1On()) && this.bossVariant === 'walk';
      // Phase 16 U1: a Carried Light echo carries every other Glare in her last phase; the others come from the middle again.
      if (this.bossPhase >= 3 && this.bossEcho === 'walk') {
        carry = this.echoNext;
        this.echoNext = !this.echoNext;
        if (carry) this.events.push({ type: 'echo', id: 'walk' });
        else if (this.lightX !== 0 || this.lightY !== 0) {
          this.lightX = 0; this.lightY = 0;
          this.events.push({ type: 'lightMove', x: 0, y: 0 });
        }
      }
      if (carry) {
        this.lightX = e.x;
        this.lightY = e.y;
        this.events.push({ type: 'lightMove', x: e.x, y: e.y });
      }
      return;
    }
    // Phase 16 U1: a Twin Brand or Glintfall echo takes every other turn of this timer in her last phase.
    const brandEcho = this.bossPhase >= 3 && (this.bossEcho === 'brand' || this.bossEcho === 'glint');
    // Batch 3 step 4: Branding and Glinting runs use this timer from phase 1 (one Brand, not two, until phase 2).
    if ((this.bossPhase >= 2 || this.stage1On()) && this.markT <= 0 && (this.bossVariant !== 'walk' || brandEcho)) {
      this.bossBrandT -= dt;
      if (this.bossBrandT <= 0) {
        this.bossBrandT = GLARE.bossBrandEvery;
        let move: string = this.bossVariant;
        if (brandEcho) {
          if (this.echoNext) { move = this.bossEcho; this.events.push({ type: 'echo', id: this.bossEcho }); }
          this.echoNext = !this.echoNext;
        }
        if (move === 'walk') {
          // A Carried Light run has nothing of its own on this timer: only the echo.
        } else if (move === 'glint') {
          // V8 Glintfall: light shards fall on every standing pillar. Step off your cover until they land.
          this.startCast(i, 'glintfall', 'Glintfall', GLINTFALL.cast, false);
          for (const q of this.pillars) {
            if (!q.cracked) this.addTelegraph('circle', q.x, q.y, GLINTFALL.radius, 0, 0, GLINTFALL.cast, GLINTFALL.damage * (this.bossEnraged ? 1.5 : 1), 'hit', i);
          }
          return;
        } else if (this.bossPhase < 2) {
          this.startCast(i, 'brand', 'Brand', GLARE.brandCast, false);
          return;
        } else {
          this.startCast(i, 'twinBrand', 'Twin Brand', GLARE.brandCast, false);
          return;
        }
      }
    }
    if (e.abilityT > 0) return;
    const fury = this.furyOn(e);
    const step = fury ? this.furyStep : 0;
    e.abilityT = this.bossEnraged ? GLARE.sweepEveryEnraged : GLARE.sweepEvery * (fury ? this.furyPace() : 1) * (step >= 3 ? HEIR_FURY.quickSweep : 1);
    const ang = datan2(p.y - e.y, p.x - e.x);
    const arc = (GLARE.sweepArc * Math.PI) / 180;
    const dmg = GLARE.sweepDamage * (this.bossEnraged ? 1.5 : 1);
    this.startCast(i, 'lensSweep', step >= 3 ? 'Quick Sweep' : 'Lens Sweep', GLARE.sweepCast, false);
    this.artMark('beam', this.addTelegraph('cone', e.x, e.y, GLARE.sweepRange, ang, arc, GLARE.sweepCast, dmg, 'hit', i));
    // Twin Beam (80%): a second beam beside the first, on alternate sides, so the near side of her is no longer safe.
    if (step >= 1) {
      const side = Math.floor(this.time) % 2 ? 1 : -1;
      this.artMark('beam', this.addTelegraph('cone', e.x, e.y, GLARE.sweepRange, ang + side * arc, arc, GLARE.sweepCast, dmg, 'hit', i));
    }
    // Mirror Shards (60%): each shard bounces the beam at you, so the Sweep reaches ranged heroes too.
    if (step >= 2) {
      const H = HEIR_FURY;
      for (const m of this.ghShards) {
        this.addTelegraph('cone', m.x, m.y, H.shardReach, datan2(p.y - m.y, p.x - m.x), (H.shardArc * Math.PI) / 180, GLARE.sweepCast, H.shardDamage, 'hit', i);
      }
    }
  }

  /**
   * HEIR_FURY (epic bosses step 4): at each of BOSS_FURY.at the Glass Heir Cracks (reels BOSS_FURY.crack s and takes
   * double, as the Kiln Mother does) and gets furious: 5% faster, her Lens Sweep 10% sooner, and one new move of her own:
   * Twin Beam at 80% (a second Sweep cone beside the first), Mirror Shards at 60% (shards that bounce the Sweep at you),
   * Quick Sweep at 40% (Sweeps come twice as often) and Glare Lanes at 20% (the floor cracks into lanes of light).
   */
  private heirFuryCheck(i: number): void {
    const e = this.enemies[i];
    const F = BOSS_FURY, H = HEIR_FURY;
    while (this.furyStep < F.at.length && e.hp <= e.maxHp * F.at[this.furyStep]) {
      this.furyStep++;
      const step = this.furyStep;
      // She reels: no walk and no new cast for `crack` s (not a stun), and every hit on her counts double.
      if (e.castId) this.cancelCast(i);
      this.furyCrackUntil = this.time + F.crack;
      e.abilityT = Math.max(e.abilityT, F.crack + H.after);
      // A Glare or Brand doesn't land on top of her getting up.
      this.glareT = Math.max(this.glareT, F.crack + H.glareAfter);
      this.bossBrandT = Math.max(this.bossBrandT, F.crack + H.after);
      this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'kmCrack', name: 'Cracked' });
      this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'kmFury', name: H.names[step - 1] });
      if (step === 2) {
        // Two shards, on opposite sides of the room, a quarter turn from where you stand.
        const a = datan2(this.player.y, this.player.x) + Math.PI / 2 + (this.rng.next() - 0.5) * 0.6;
        this.ghShards = [0, Math.PI].map((o) => ({ x: dcos(a + o) * H.shardRing, y: dsin(a + o) * H.shardRing }));
        for (const m of this.ghShards) this.events.push({ type: 'slam', x: m.x, y: m.y, r: 40 });
      }
      if (step === 4) this.ghClock.lanes = F.crack + H.after;
    }
  }

  /** HEIR_FURY, every tick of her fight: Glare Lanes from her 20% step. True while she reels (the rest of her fight waits). */
  private runHeirFury(i: number, dt: number): boolean {
    if (this.time < this.furyCrackUntil) return true;
    if (this.furyStep < 4) return false;
    const e = this.enemies[i];
    const H = HEIR_FURY;
    this.ghClock.lanes -= dt;
    if (this.ghClock.lanes > 0 || e.castId) return false;
    this.ghClock.lanes = H.lanesEvery;
    // Glare Lanes: `lanes` lines of light through her, one along your line to her; step sideways off it.
    const a = datan2(this.player.y - e.y, this.player.x - e.x);
    const arc = (H.laneArc * Math.PI) / 180;
    for (let k = 0; k < H.lanes; k++) {
      const g = a + (k * Math.PI) / H.lanes;
      for (const o of [0, Math.PI]) this.artMark('beam', this.addTelegraph('cone', e.x, e.y, H.laneReach, g + o, arc, H.laneShow, H.laneDamage, 'hit', i));
    }
    this.startCast(i, 'ghLanes', 'Glare Lanes', H.laneCast, false);
    e.abilityT = Math.max(e.abilityT, H.laneCast + 0.4);
    return false;
  }

  // ---------------------------------------------------------------- the Hammerdeep

  /**
   * Ondrel between casts: Hammer Sweep at its target, and Slag Grip on whoever it's beating.
   * Batch 15 step 9b (Steve, 28 Nov: no touch damage): Slag Grip is a warned boss swing, not a touch. With his target in
   * reach he plants and winds up `gripWind` s (the boss swing wedge FOE_SWING draws, the danger ring, the rear-back
   * pose), then grabs: a hero still in reach and inside the `FOE_SWING.arc` wedge takes his damage and a burn stack.
   * Step back, roll or get behind him and it misses. Same 2.5 s rhythm as before (`gripEvery` from the wind-up's start).
   */
  private runOndrel(i: number, dt: number): void {
    const e = this.enemies[i];
    const p = this.player;
    // IRON_FURY: while he reels from a Crack he neither grips nor sweeps.
    const fury = this.furyOn(e);
    if (fury && this.time < this.furyCrackUntil) { e.swingT = 0; return; }
    // His wedge reaches `gripReach` past his edge (the client draws it that long, swingReachFor); it starts `start` px further out.
    const reach = e.def.radius + PLAYER_RADIUS + ONDREL.gripReach;
    if (e.swingT > 0) {
      e.swingT -= dt;
      if (e.swingT > 0) return; // he holds his Sweep until the grab lands
      e.swingT = 0;
      e.touchCd = FOE_SWING.every; // the client's attack pose starts on this
      const dx = p.x - e.x, dy = p.y - e.y;
      if (p.hp > 0 && dx * dx + dy * dy <= reach * reach && Math.abs(angleDiff(datan2(dy, dx), e.swingA)) <= FOE_SWING.arc / 2) {
        this.hurtPlayer(e.def.damage * this.tierDamage, i);
        p.slag = Math.min(ONDREL.slagMax, (p.slag ?? 0) + 1);
        this.events.push({ type: 'slagGrip', x: p.x, y: p.y, stacks: p.slag });
      }
    } else if (this.gripT <= 0 && p.hp > 0 && dist2(p.x, p.y, e.x, e.y) < sq(reach + FOE_SWING.start)) {
      this.gripT = ONDREL.gripEvery;
      e.swingT = ONDREL.gripWind;
      e.swingA = datan2(p.y - e.y, p.x - e.x);
      this.events.push({ type: 'foeSwing', index: i, x: e.x, y: e.y, boss: true });
      return;
    }
    if (e.abilityT > 0 || this.homeStage > 0) return;
    e.abilityT = ONDREL.sweepEvery * (fury ? this.furyPace() : 1);
    const ang = datan2(p.y - e.y, p.x - e.x);
    this.startCast(i, 'hammerSweep', 'Hammer Sweep', ONDREL.sweepCast, false);
    // IRON_FURY Slow Cooling (60%): the Sweep slops slag out along its line, where it lands.
    if (fury && this.furyStep >= 2 && this.ondrelStage === 2) {
      const d = ONDREL.sweepRange * IRON_FURY.sweepSlagAt;
      this.iuClock.slagAt = this.time + ONDREL.sweepCast;
      this.iuClock.slagX = e.x + dcos(ang) * d;
      this.iuClock.slagY = e.y + dsin(ang) * d;
    }
    this.addTelegraph('cone', e.x, e.y, ONDREL.sweepRange, ang, (ONDREL.sweepArc * Math.PI) / 180, ONDREL.sweepCast, ONDREL.sweepDamage, 'hit', i); // scaled by tier as it lands
  }

  // ---------------------------------------------------------------- the Coldmarrow

  /** The warmest living Hearthcoal whose light reaches this spot, or touches a body of radius `r` there (0 if none). */
  private warmthAt(x: number, y: number, r0 = 0): number {
    let best = 0;
    for (let k = 0; k < this.heroes.length; k++) {
      const q = this.heroPlayer(k);
      if (q.hp <= 0 || !q.coal) continue;
      const r = (q.coalR ?? this.coalMaxR) + r0;
      if (dist2(q.x, q.y, x, y) <= r * r) best = Math.max(best, q.coal);
    }
    return best;
  }

  /** Thin Ice: parallel cracks either side of Nhevra, at a random angle, so the floor splits into strips. */
  private crackRiver(x: number, y: number, lanes = COLD.crackLanes): void {
    const angle = this.rng.next() * Math.PI;
    const nx = -dsin(angle);
    const ny = dcos(angle);
    for (let k = 0; k < lanes; k++) {
      const c = this.cracks.find((q) => !q.alive);
      if (!c) return;
      const off = (k - (lanes - 1) / 2) * COLD.crackGap;
      Object.assign(c, { alive: true, x: x + nx * off, y: y + ny * off, angle, t: 0 });
    }
    this.events.push({ type: 'castStart', index: this.bossIndex, id: 'thinIce', name: 'Thin Ice' });
  }

  /** Is any crack open water right now? */
  riverOpen(): boolean {
    return this.cracks.some((c) => c.alive && c.t >= COLD.crackWarn);
  }

  /** Distance from a point to a crack's centre line. */
  crackDist(c: Crack, x: number, y: number): number {
    return Math.abs((x - c.x) * -dsin(c.angle) + (y - c.y) * dcos(c.angle));
  }

  /** Is this spot in open water (a crack past its warning)? */
  inWater(x: number, y: number): boolean {
    for (const c of this.cracks) if (c.alive && c.t >= COLD.crackWarn && this.crackDist(c, x, y) <= COLD.crackHalfW + PLAYER_RADIUS * 0.5) return true;
    return false;
  }

  /** Hearthcoals burn down, Chill builds while a coal is out, and Nhevra's clocks. */
  private coldClock(dt: number): void {
    for (let k = 0; k < this.heroes.length; k++) {
      const q = this.heroPlayer(k);
      if (q.hp <= 0) continue;
      if (q.coal === undefined) { q.coal = 1; q.chill = 0; q.chillT = 0; }
      // V8 Emberdrift: in phase 2 the cold eats coals faster, and fallen embers refill them.
      // Batch 4 step 3: a Drifting run does it from phase 1, the cold eating coals a little less fast (STAGE1_VERSIONS.driftDrain).
      const drift = this.nhevraLive('drift');
      q.coal = Math.max(0, q.coal - COLD.drain * (drift ? (this.coldPhase >= 2 ? EMBERDRIFT.drainMult : STAGE1_VERSIONS.driftDrain) : 1) * (this.heat === 'brightCoal' ? HEAT_TUNING.coalDrain : 1) * dt);
      if (drift) {
        for (let n = this.driftEmbers.length - 1; n >= 0; n--) {
          const m = this.driftEmbers[n];
          if (dist2(q.x, q.y, m.x, m.y) > EMBERDRIFT.pickR * EMBERDRIFT.pickR) continue;
          q.coal = Math.min(1, q.coal + EMBERDRIFT.refill);
          this.driftEmbers.splice(n, 1);
          this.events.push({ type: 'emberPick', x: m.x, y: m.y, hero: k });
        }
      }
      q.coalR = COLD.minR + (this.coalMaxR - COLD.minR) * q.coal;
      if (q.coal <= 0) {
        // Out: the cold creeps in a stack at a time.
        q.chillT = (q.chillT ?? 0) + dt;
        if (q.chillT >= COLD.chillEvery) {
          q.chillT -= COLD.chillEvery;
          q.chill = Math.min(COLD.frozenAt, (q.chill ?? 0) + 1);
        }
      } else if ((q.chill ?? 0) > 0) {
        q.chillT = 0;
        q.chill = Math.max(0, (q.chill ?? 0) - COLD.chillDecay * dt);
      }
      if ((q.chill ?? 0) >= COLD.frozenAt && q.hp > 0) {
        // Frozen: the cold itself hurts.
        const at = this.acting;
        this.use(k);
        this.hurtPlayer(this.player.maxHp * COLD.frozenBurn * dt, -1, true, 'being Frozen');
        this.use(at);
      }
      if (this.rimeOn && q.hp > 0 && dist2(q.x, q.y, this.rimeX, this.rimeY) <= sq(CREEPING_RIME.r)) {
        // Y3 Creeping Rime: it soaks the coal and chills, but doesn't burn.
        q.coal = Math.max(0, q.coal - CREEPING_RIME.drain * dt);
        q.chill = Math.min(COLD.frozenAt, (q.chill ?? 0) + CREEPING_RIME.chill * dt);
      }
      if ((this.coldPhase >= 2 || this.nhevraLive('ice')) && q.hp > 0 && this.inWater(q.x, q.y)) {
        // Thin Ice: open water soaks the coal, chills fast, and hurts.
        q.coal = Math.max(0, q.coal - COLD.waterDrain * dt);
        q.chill = Math.min(COLD.frozenAt, (q.chill ?? 0) + COLD.waterChill * dt);
        const at = this.acting;
        this.use(k);
        this.hurtPlayer(this.player.maxHp * COLD.waterBurn * dt, -1, true, 'open water');
        this.use(at);
      }
    }
    for (const c of this.cracks) {
      if (!c.alive) continue;
      c.t += dt;
      if (c.t >= COLD.crackWarn + COLD.crackOpen) c.alive = false;
    }
    if (this.bossIndex < 0) return;
    const i = this.bossIndex;
    const e = this.enemies[i];
    if (!e || !e.alive || e.kind !== 'nhevra') return;
    const late = this.time - e.spawnedAt > COLD.enrageAfter;
    if (late && !this.bossEnraged) {
      this.bossEnraged = true;
      this.events.push({ type: 'bossEnrage' });
    }
    if (this.coldPhase < 2 && e.hp <= e.maxHp * COLD.phase2) {
      this.coldPhase = 2;
      this.bossPhase = 2;
      this.iceT = COLD.firstCrack;
      this.events.push({ type: 'phase', phase: 2 });
    }
    // Phase 16 U1: from `NHEVRA_ECHO.below` health, her echo comes and goes, `on` s at a time.
    if (this.coldPhase >= 2 && this.bossEcho && e.hp <= e.maxHp * NHEVRA_ECHO.below) {
      this.echoT -= dt;
      if (this.echoT <= 0) {
        this.echoLive = !this.echoLive;
        this.echoT = this.echoLive ? NHEVRA_ECHO.on : NHEVRA_ECHO.off;
        if (this.echoLive) {
          this.events.push({ type: 'echo', id: this.bossEcho });
          if (this.bossEcho === 'drift') this.driftT = 0;
          if (this.bossEcho === 'ice') this.iceT = 0;
        } else if (this.bossEcho === 'drift') {
          this.driftEmbers = [];
        } else if (this.bossEcho === 'rime') {
          this.rimeOn = false;
        }
      }
    }
    const has = (v: NhevraVariant) => this.nhevraLive(v);
    if (has('drift')) {
      // V8 Emberdrift: embers fall in a ring; the old ones gutter out.
      this.driftT -= dt;
      if (this.driftT <= 0) {
        this.driftT = EMBERDRIFT.every;
        let h = Math.imul(this.seed ^ 0x3b9aca07, 0x9e3779b1) + Math.imul(++this.driftN, 0x85ebca6b) >>> 0;
        h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
        const turn = ((h >>> 8) % 360) * (Math.PI / 180);
        this.driftEmbers = [];
        for (let k = 0; k < EMBERDRIFT.n; k++) {
          const a = turn + (k * 2 * Math.PI) / EMBERDRIFT.n;
          this.driftEmbers.push({ x: dcos(a) * EMBERDRIFT.ring, y: dsin(a) * EMBERDRIFT.ring });
        }
        this.events.push({ type: 'emberDrift', n: EMBERDRIFT.n });
      }
    }
    if (has('rime')) {
      // Y3 Creeping Rime: it rises under her, then creeps after the nearest hero.
      const risen = !this.rimeOn;
      if (!this.rimeOn) {
        this.rimeOn = true;
        this.rimeX = e.x;
        this.rimeY = e.y;
        this.events.push({ type: 'rimeRise', x: e.x, y: e.y });
      }
      let tx = this.rimeX, ty = this.rimeY, best = Infinity;
      for (let k = 0; k < this.heroes.length; k++) {
        const q = this.heroPlayer(k);
        if (q.hp <= 0) continue;
        const d = dist2(q.x, q.y, this.rimeX, this.rimeY);
        if (d < best) { best = d; tx = q.x; ty = q.y; }
      }
      const dx = tx - this.rimeX, dy = ty - this.rimeY, d = dhypot(dx, dy);
      const step = Math.min(d, CREEPING_RIME.speed * (this.coldPhase >= 2 ? 1 : STAGE1_VERSIONS.rimeSpeed) * dt);
      const min = e.def.radius + CREEPING_RIME.hold;
      const nx = d > 1 ? this.rimeX + (dx / d) * step : this.rimeX, ny = d > 1 ? this.rimeY + (dy / d) * step : this.rimeY;
      if (CREEPING_RIME.hold > 0 && dhypot(nx - e.x, ny - e.y) < min) {
        // Her own body holds the rime off (`hold`, px past her edge): it creeps round her toward the hero, not through her.
        // Just risen under her, it first comes out on the hero's side. If she walks into it later, it is pushed out
        // along its own angle (QA on #550: snapping to the hero's side then made it jump up to 100 degrees round her).
        const hd = dhypot(this.rimeX - e.x, this.rimeY - e.y);
        const a0 = risen || hd < 1 ? datan2(ty - e.y, tx - e.x) : datan2(this.rimeY - e.y, this.rimeX - e.x);
        let da = datan2(ty - e.y, tx - e.x) - a0;
        while (da > Math.PI) da -= 2 * Math.PI;
        while (da < -Math.PI) da += 2 * Math.PI;
        const turn = Math.sign(da || 1) * Math.min(Math.abs(da), (CREEPING_RIME.speed * CREEPING_RIME.orbit * dt) / min);
        this.rimeX = e.x + dcos(a0 + turn) * min;
        this.rimeY = e.y + dsin(a0 + turn) * min;
      } else {
        this.rimeX = nx;
        this.rimeY = ny;
      }
    }
    // Thin Ice is her base version: any run that didn't roll the other two has it.
    if (has('ice') || (this.coldPhase >= 2 && this.bossVariant !== 'drift' && this.bossVariant !== 'rime')) {
      this.iceT -= dt;
      if (this.iceT <= 0) {
        this.iceT = COLD.crackEvery;
        // Batch 4 step 3: phase 1 of a Cracking run opens one strip, not two.
        this.crackRiver(e.x, e.y, this.coldPhase >= 2 ? COLD.crackLanes : STAGE1_VERSIONS.crackLanes);
      }
    }
    // QUEEN_FURY: her Crack and Fury steps every 20% of her health. While she reels her own clocks wait.
    if (this.furyOn(e) && this.runQueenFury(i, dt)) return;
    if (RESTLESS.moves[e.kind]) this.runRestless(i, dt);
    this.snuffT -= dt;
    this.tideT -= dt;
    this.nightT -= dt;
    if (this.tideT <= 0) {
      this.tideT = COLD.tideEvery;
      for (let n = 0; n < COLD.tideN; n++) this.spawnAtRing('snuffer', 420);
      this.events.push({ type: 'castStart', index: i, id: 'snufferTide', name: 'Snuffer Tide' });
    }
    if (e.castId || e.stunT > 0) return;
    if (this.nightT <= 0) {
      this.nightT = (this.coldPhase >= 2 ? COLD.nightEvery2 : COLD.nightEvery) / (late ? 2 : 1);
      this.startCast(i, 'longNight', 'Long Night', COLD.nightCast, false);
    } else if (this.snuffT <= 0) {
      this.snuffT = COLD.snuffEvery * (this.furyOn(e) ? this.furyPace() : 1);
      this.startCast(i, 'snuff', 'Snuff', COLD.snuffCast, true);
    }
  }

  /**
   * QUEEN_FURY (epic bosses step 4): at each of BOSS_FURY.at the Banked Queen Cracks (reels BOSS_FURY.crack s and takes
   * double, as the Kiln Mother does) and gets furious: 5% faster, her Snuff 10% sooner, and one new move of her own:
   * Coal Brood at 80% (banked coals land round you and hatch Snuffers), Cold Floor at 60% (frost patches at your feet
   * that slow whoever they catch), Snuffed Out at 40% (every coal goes out, and only a gold ring of light near each hero
   * lights it again) and All Flare at 20% (a ring of her coals flares at once round you; step into a gap).
   */
  private queenFuryCheck(i: number): void {
    const e = this.enemies[i];
    const F = BOSS_FURY, Q = QUEEN_FURY;
    while (this.furyStep < F.at.length && e.hp <= e.maxHp * F.at[this.furyStep]) {
      this.furyStep++;
      const step = this.furyStep;
      // She reels: no walk and no new cast for `crack` s (not a stun), and every hit on her counts double.
      if (e.castId) this.cancelCast(i);
      this.bqClock.darkAt = 0;
      this.furyCrackUntil = this.time + F.crack;
      // A Snuff or Long Night doesn't land on top of her getting up.
      this.snuffT = Math.max(this.snuffT, F.crack + Q.after + 1);
      this.nightT = Math.max(this.nightT, F.crack + Q.after + 2);
      this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'kmCrack', name: 'Cracked' });
      this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'kmFury', name: Q.names[step - 1] });
      // The new move comes soon after she gets back up, so it reads as the step's.
      if (step === 1) this.bqClock.brood = F.crack + Q.after;
      if (step === 2) this.bqClock.floor = F.crack + Q.after;
      if (step === 3) this.bqClock.dark = F.crack + Q.after;
      if (step === 4) this.bqClock.flare = F.crack + Q.after;
    }
  }

  /** QUEEN_FURY, every tick of her fight: her Fury moves. True while she reels (the rest of her clocks wait). */
  private runQueenFury(i: number, dt: number): boolean {
    const e = this.enemies[i];
    const Q = QUEEN_FURY;
    // Marks of hers that land now: a banked coal hatches a Snuffer where it fell; a Cold Floor patch chills whoever is in it.
    for (let n = this.bqPend.length - 1; n >= 0; n--) {
      const m = this.bqPend[n];
      if (this.time < m.at) continue;
      this.bqPend.splice(n, 1);
      if (m.kind === 'hatch') {
        const brood = this.enemies.filter((o) => o.alive && o.kind === 'snuffer').length;
        if (brood < Q.broodCap) this.spawn('snuffer', m.x, m.y);
      } else {
        this.eachHero(() => {
          const q = this.player;
          if (q.hp <= 0 || (q.rollT ?? 0) > 0 || dist2(q.x, q.y, m.x, m.y) > sq(Q.floorR + PLAYER_RADIUS * 0.5)) return;
          q.chill = Math.min(COLD.frozenAt - 1, (q.chill ?? 0) + Q.floorChill);
          q.chillT = 0;
        });
      }
    }
    // Snuffed Out lands: every hero's coal goes out at once; a gold ring of light near each hero lights it again.
    if (this.bqClock.darkAt > 0 && this.time >= this.bqClock.darkAt) {
      this.bqClock.darkAt = 0;
      this.eachHero(() => {
        const q = this.player;
        if (q.hp <= 0) return;
        q.coal = 0;
        // On her side of you, give or take a sixth of a turn, and kept on the floor, so it is always in reach.
        const a = datan2(e.y - q.y, e.x - q.x) + (this.rng.next() - 0.5) * 2;
        const ring = { x: q.x + dcos(a) * Q.ringOff, y: q.y + dsin(a) * Q.ringOff };
        this.clampArena(ring, Q.ringR);
        this.addTelegraph('circle', ring.x, ring.y, Q.ringR, 0, 0, Q.ringShow, 0, 'soak', Q.ringOwner);
      });
      this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'snuff', name: 'Snuffed Out' });
    }
    if (this.time < this.furyCrackUntil) return true;
    const step = this.furyStep;
    if (step < 1 || e.castId || e.stunT > 0) return false;
    const p = this.player;
    const pace = this.furyPace();
    // All Flare (20%): a ring of her coals round you flares at once. The gaps between them are safe.
    if (step >= 4) {
      this.bqClock.flare -= dt;
      if (this.bqClock.flare <= 0) {
        this.bqClock.flare = Q.flareEvery * pace;
        const a0 = this.rng.next() * Math.PI * 2;
        this.eachHero(() => {
          const q = this.player;
          if (q.hp <= 0) return;
          for (let k = 0; k < Q.flareN; k++) {
            const a = a0 + (k * 2 * Math.PI) / Q.flareN;
            this.addTelegraph('circle', q.x + dcos(a) * Q.flareRing, q.y + dsin(a) * Q.flareRing, Q.flareR, 0, 0, Q.flareShow, Q.flareDamage, 'hit', i);
          }
          // and one under you, so standing still is out
          this.addTelegraph('circle', q.x, q.y, Q.flareR, 0, 0, Q.flareShow, Q.flareDamage, 'hit', i);
        });
        this.startCast(i, 'bqFlare', 'All Flare', Q.castShow, false);
        return false;
      }
    }
    // Snuffed Out (40%): she puts every light out; the gold ring lights your coal again.
    if (step >= 3) {
      this.bqClock.dark -= dt;
      if (this.bqClock.dark <= 0) {
        this.bqClock.dark = Q.darkEvery * pace;
        this.bqClock.darkAt = this.time + Q.darkCast;
        this.startCast(i, 'bqDark', 'Snuffed Out', Q.darkCast, false);
        return false;
      }
    }
    // Cold Floor (60%): a frost patch at each hero's feet; caught in it, Chill stacks slow you.
    if (step >= 2) {
      this.bqClock.floor -= dt;
      if (this.bqClock.floor <= 0) {
        this.bqClock.floor = Q.floorEvery * pace;
        this.eachHero(() => {
          const q = this.player;
          if (q.hp <= 0) return;
          this.addTelegraph('circle', q.x, q.y, Q.floorR, 0, 0, Q.floorShow, Q.floorDamage, 'hit', i);
          this.bqPend.push({ at: this.time + Q.floorShow, x: q.x, y: q.y, kind: 'chill' });
        });
        this.startCast(i, 'bqFloor', 'Cold Floor', Q.castShow, false);
        return false;
      }
    }
    // Coal Brood (80%): banked coals land round you and hatch Snuffers where they fall.
    this.bqClock.brood -= dt;
    if (this.bqClock.brood <= 0) {
      this.bqClock.brood = Q.broodEvery * pace;
      for (let k = 0; k < Q.broodN; k++) {
        const a = this.rng.next() * Math.PI * 2;
        const x = p.x + dcos(a) * Q.broodRing, y = p.y + dsin(a) * Q.broodRing;
        this.addTelegraph('circle', x, y, Q.broodR, 0, 0, Q.broodShow, Q.broodDamage, 'hit', i);
        this.bqPend.push({ at: this.time + Q.broodShow, x, y, kind: 'hatch' });
      }
      this.startCast(i, 'bqBrood', 'Coal Brood', Q.castShow, false);
    }
    return false;
  }

  /**
   * TOGETHER (top ten steps 9-10): the boss's together-or-apart move. Its clock runs from her spawn; the move waits while
   * she reels or casts, in the Kiln Mother's kiln stage and while any gold circle is up (one job at a time). Never in the
   * opening fight.
   */
  private togetherTick(dt: number): void {
    if (this.bossIndex < 0 || this.victory) return;
    const e = this.enemies[this.bossIndex];
    const move = e ? TOGETHER.moves[e.kind] : undefined;
    if (!e?.alive || !move || !(this.furyOn(e) || (RAID_TOGETHER.has(e.kind) && !this.stress)) || this.kmOpen > 0) return;
    if (this.tgMarkT > 0) {
      this.tgMarkT -= dt;
      if (this.tgMarkT <= 0) { this.tgMarkT = 0; this.togetherBurst(); }
      return;
    }
    // The clock keeps running through what holds the move back, so it comes as soon as she is free again.
    this.tgT -= dt;
    if (this.tgT > 0 || this.time < this.furyCrackUntil || this.kmStage === 2) return;
    // Never over a cast of hers (an Undertow or Inhale dragging you off the ring) or a gold circle already up.
    if (e.castId || this.telegraphs.some((t) => t.alive && t.kind === 'soak')) return;
    // Aunt Ebb: not while the Ebb warns or pulls, or would before it lands (everyone is running for a raft then).
    if (e.kind === 'hessa' && (this.ebbWarnT > 0 || this.ebbT > 0 || this.tideClockT < TOGETHER.stack.show + 1)) return;
    // ... nor while her Flood Tide (RESTLESS) is coming in.
    if (e.kind === 'hessa' && this.time < this.aeClock.restUntil) return;
    // The Iron Uncle: not while his Iron Hook (RESTLESS) is out.
    if (e.kind === 'ondrel' && this.iuClock.hookAt > 0) return;
    // Cousin Stamp: not while his Stamp Row (RESTLESS) is coming down.
    if (e.kind === 'oskel' && this.time < this.csClock.restUntil) return;
    // Cousin Fork: not while her Fork Leap (RESTLESS) is coming down.
    if (e.kind === 'ysmeret' && (this.time < this.cfClock.restUntil || !this.forkTurn('mark'))) return;
    // Her Flood covers half the room: no gold ring between its halves or just before one.
    if (e.kind === 'hessa' && this.furyStep >= 4 && (this.aeClock.floodAt > 0 || this.aeClock.flood < TOGETHER.stack.show + 1)) return;
    // Uncle Glut: not while a hero is swallowed or he breathes in (nobody can answer a mark from inside him or mid-pull).
    if (e.kind === 'vorhulm' && (this.swallowed >= 0 || this.inhaleStage > 0)) return;
    // The Glass Heir: not while a Glass Double's beam is up (RESTLESS; one answer on screen at a time, #1086).
    if (e.kind === 'lensmother' && this.telegraphs.some((t) => t.alive && t.owner >= 0 && this.enemies[t.owner]?.kind === 'glassDouble')) return;
    // FILL_PLAYER_JOB.every (step 5zs): in a Fill run every boss's party move comes this often (Cousins and raid bosses were 30 s).
    this.tgT = this.fillBots ? FILL_PLAYER_JOB.every : (move.every ?? TOGETHER.every);
    this.tgName = move.name;
    if (move.kind === 'spread') {
      this.tgMarkT = TOGETHER.spread.show;
      // Alone, or the player in a Fill run (FILL_PLAYER_JOB, step 5zm): the mark stays on the floor where you stand now (step 5za).
      this.tgPlanted = this.heroes.length === 1 || (FILL_PLAYER_JOB.plant > 0 && !!this.fillBots);
      if (this.tgPlanted) { const q0 = this.heroPlayer(0); this.tgSpotX = q0.x; this.tgSpotY = q0.y; }
    } else {
      // Beside a living hero, square to her (so a pull to her or a push away doesn't carry them off it), kept on the floor.
      const alive: number[] = [];
      for (let k = 0; k < this.heroes.length; k++) if (this.heroPlayer(k).hp > 0) alive.push(k);
      if (!alive.length) return;
      const q = this.heroPlayer(alive[Math.floor(this.rng.next() * alive.length)]);
      const side = this.rng.next() < 0.5 ? -1 : 1;
      const a = datan2(q.y - e.y, q.x - e.x) + side * (Math.PI / 2 + (this.rng.next() - 0.5) * 0.8);
      const S = TOGETHER.stack;
      // Never on a live red mark (playtest 11 Dec: Aunt Ebb's Spring Tide ring sat on a Sink mark out in the water): the
      // first spot round the hero that is clear of every red mark up now, this side first, then the other side, then
      // round toward and away from her. If none is clear (a Flood half or a lane over all of them), try again in 0.5 s.
      let ring: { x: number; y: number } | undefined;
      for (const turn of [0, -side * Math.PI, side * 0.6, -side * 0.6, Math.PI - side * 0.6, Math.PI + side * 0.6, Math.PI / 2, -Math.PI / 2]) {
        const spot = { x: q.x + dcos(a + turn) * S.off, y: q.y + dsin(a + turn) * S.off };
        this.clampArena(spot, S.r);
        if (!this.redUnder(spot.x, spot.y, S.r)) { ring = spot; break; }
      }
      if (!ring) { this.tgT = 0.5; return; }
      this.addTelegraph('circle', ring.x, ring.y, S.r, 0, 0, S.show, 0, 'soak', TOGETHER.ringOwner, move.name);
      // The Glass Heir: her next Glare waits until 1 s after the ring lands (playtest 11 Dec: "stand in the gold circle"
      // and "hide behind a pillar" on screen together). The ring never starts over a Glare cast (castId above).
      if (e.kind === 'lensmother') this.glareT = Math.max(this.glareT, S.show + 1);
    }
    this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'together', name: move.name });
  }

  /** Does a live red mark (a 'hit' telegraph) reach into the circle at (x, y) of radius r? Its middle and 16 rim points. */
  private redUnder(x: number, y: number, r: number): boolean {
    for (const t of this.telegraphs) if (t.alive && t.kind === 'hit' && this.markCovers(t.shape, t.x, t.y, t.r, t.angle, t.arc, x, y, r, 16)) return true;
    return false;
  }

  /** TOGETHER stack: the gold ring lands; its cost is split among the heroes inside, or everyone pays if too few came. */
  private togetherRing(t: Telegraph): void {
    const S = TOGETHER.stack;
    const took = this.soakers(t);
    let alive = 0;
    for (let k = 0; k < this.heroes.length; k++) if (this.heroPlayer(k).hp > 0) alive++;
    const ok = took.length > 0 && took.length >= Math.min(S.need, alive);
    this.soaks++;
    if (ok) this.soaksMade++;
    this.events.push({ type: 'soak', ok, x: t.x, y: t.y, owner: t.owner });
    if (ok) this.rallySoak(took);
    const name = t.cause || this.tgName;
    if (ok) {
      const share = this.heroes.length === 1 ? S.solo : Math.min(TOGETHER.cap, S.share / took.length);
      for (const k of took) { this.use(k); this.hurtPlayer(this.player.maxHp * share * this.tgScale(), -1, true, name); }
      this.use(0);
    } else this.eachHero(() => this.hurtPlayer(this.player.maxHp * S.miss * this.tgScale(), -1, true, name));
  }

  /**
   * TOGETHER in a raid: hurtPlayer multiplies every hit in a raid boss fight by RAID_BOSS.hit; take it back out so a
   * share of max health stays a share (the 40% cap). Boil-over still adds on top, as for the launch bosses.
   */
  private tgScale(): number {
    const h = RAID_BOSS.hit[this.dungeonId];
    return h !== undefined && this.encounterDef.id === this.dungeonDef.boss ? 1 / h : 1;
  }

  /** TOGETHER spread: every living hero's mark bursts; each burst hurts every hero in it and feeds the foes it catches (not the boss). */
  private togetherBurst(): void {
    const S = TOGETHER.spread;
    const centres: { x: number; y: number }[] = [];
    const planted = this.tgPlanted && this.heroes.length === 1;
    const zmPlant = this.tgPlanted && this.heroes.length > 1;
    this.tgPlanted = false;
    if (planted) centres.push({ x: this.tgSpotX, y: this.tgSpotY });
    else for (let k = 0; k < this.heroes.length; k++) { const q = this.heroPlayer(k); if (q.hp > 0) centres.push(k === 0 && zmPlant ? { x: this.tgSpotX, y: this.tgSpotY } : { x: q.x, y: q.y }); }
    if (zmPlant) {
      // FILL_PLAYER_JOB: the player's planted spot costs `plant` to whoever stands in it (the bots' marks follow them as before).
      const c0 = centres[0], you = this.heroPlayer(0);
      if (you.hp > 0 && dist2(you.x, you.y, c0.x, c0.y) > sq(S.r + PLAYER_RADIUS)) this.rally(0, 'mark');
      this.eachHero(() => { const q = this.player; if (dist2(q.x, q.y, c0.x, c0.y) <= sq(S.r + PLAYER_RADIUS)) this.hurtPlayer(q.maxHp * Math.min(TOGETHER.cap, FILL_PLAYER_JOB.plant) * this.tgScale(), -1, true, this.tgName); });
      centres.shift();
    }
    const boss = this.bossIndex >= 0 ? this.enemies[this.bossIndex] : undefined;
    const each = planted ? S.planted : this.heroes.length === 1 ? S.solo : ((boss && TOGETHER.moves[boss.kind]?.hit) ?? S.hit);
    this.eachHero(() => {
      const q = this.player;
      let n = 0;
      for (const c of centres) if (dist2(q.x, q.y, c.x, c.y) <= sq(S.r + PLAYER_RADIUS)) n++;
      if (n) this.hurtPlayer(q.maxHp * Math.min(TOGETHER.cap, each * n) * this.tgScale(), -1, true, this.tgName);
    });
    for (const c of centres) {
      for (const o of this.enemies) {
        if (!o.alive || o.def.rank === 'boss' || dist2(c.x, c.y, o.x, o.y) > sq(S.r + o.def.radius)) continue;
        const amount = Math.min(o.maxHp - o.hp, o.maxHp * S.heal * this.healTakenMult(o));
        if (amount <= 0) continue;
        o.hp += amount;
        this.events.push({ type: 'heal', x: o.x, y: o.y, amount });
      }
      this.events.push({ type: 'tgBurst', x: c.x, y: c.y, r: S.r });
    }
  }

  /** QUEEN_FURY Snuffed Out: a gold ring of light lands; every hero standing in it has a full coal again. */
  private queenRing(t: Telegraph): void {
    const took = this.soakers(t);
    for (const k of took) {
      const q = this.heroPlayer(k);
      q.coal = 1;
      q.chill = 0;
    }
    this.events.push({ type: 'soak', ok: took.length > 0, x: t.x, y: t.y, owner: t.owner });
    this.rallySoak(took);
  }

  // ---------------------------------------------------------------- the Wrackline

  /** Push a swimmer back to the edge of any afloat raft it has drifted onto. */
  private keepOffRafts(e: Enemy): void {
    // H3d (QA, 25 Nov): on a Halls map a foe pinched between two rafts that nearly touch can be pushed off one onto the
    // other, so it resolves again (up to 4 passes), then walks out along the summed push of every raft it's still on.
    const passes = this.hallsOn ? 4 : 1;
    for (let k = 0; k < passes; k++) if (!this.keepOffRaftsOnce(e)) return;
    if (!this.hallsOn) return;
    const on = () => this.rafts.filter((r) => r.sunkT <= 0 && dhypot(e.x - r.x, e.y - r.y) < WRACK.raftR + e.def.radius * 0.5);
    let ux = 0, uy = 0;
    for (const r of on()) { const d = dhypot(e.x - r.x, e.y - r.y) || 1; ux += (e.x - r.x) / d; uy += (e.y - r.y) / d; }
    const ul = dhypot(ux, uy);
    if (ul < 0.001) { ux = e.x - this.wrackX || 1; uy = e.y - this.wrackY; }
    const l = dhypot(ux, uy) || 1;
    if (!on().length) return;
    for (let n = 0; n < 80 && on().length; n++) { e.x += (ux / l) * 4; e.y += (uy / l) * 4; }
    this.clampArena(e, e.def.radius);
  }

  /** One push off each afloat raft in turn; whether any push happened. */
  private keepOffRaftsOnce(e: Enemy): boolean {
    let moved = false;
    for (const r of this.rafts) {
      if (r.sunkT > 0) continue;
      const d = dhypot(e.x - r.x, e.y - r.y);
      const min = WRACK.raftR + e.def.radius * 0.5;
      if (d >= min) continue;
      // Out along the line from the raft's middle; dead centre, out the far side from the drain.
      let ux = d > 0.001 ? (e.x - r.x) / d : r.x;
      let uy = d > 0.001 ? (e.y - r.y) / d : r.y;
      const ul = dhypot(ux, uy) || 1;
      if (d <= 0.001 && ul === 1 && !r.x && !r.y) ux = 1;
      e.x = r.x + (ux / ul) * min;
      e.y = r.y + (uy / ul) * min;
      moved = true;
    }
    return moved;
  }

  /**
   * H3d (QA and design, 25 Nov): on a Halls map, while the Ebb pulls, the last thing each step does is push every foe but
   * a boss off an afloat raft, stunned or shoved ones too (their own move skips the push or comes before the shove).
   * Rafts turn back at rifts, so no raft sits on one.
   */
  private raftsClear(): void {
    if (!this.rafts.length) return;
    for (const e of this.enemies) if (e.alive && e.def.rank !== 'boss' && !e.def.stationary) this.keepOffRafts(e);
  }

  /** H3d: would a raft centred at (x, y) sit on a standing foe (a rift)? */
  private raftOnRift(x: number, y: number): boolean {
    for (const e of this.enemies) if (e.alive && e.def.stationary && e.def.rank !== 'boss' && sq(e.x - x) + sq(e.y - y) < sq(WRACK.raftR + e.def.radius)) return true;
    return false;
  }

  /** Is this spot on a raft that's afloat? */
  onRaft(x: number, y: number): boolean {
    for (const r of this.rafts) if (r.sunkT <= 0 && dist2(x, y, r.x, r.y) <= WRACK.raftR * WRACK.raftR) return true;
    return false;
  }

  /** The Wrackline: a Bulwark under Anvil Skin is anchored, so neither the Ebb nor a Haul moves it. */
  private anchored(q: Player): boolean {
    // Only the Bulwark's Anvil Skin sets bastionT.
    return q.bastionT > 0;
  }

  /** Rafts drift; every so often the Ebb warns, then drags everyone not on a raft toward the drain. Hessa's clocks. */
  private wrackClock(dt: number): void {
    const boss = this.bossIndex >= 0 && this.enemies[this.bossIndex]?.alive && this.enemies[this.bossIndex].kind === 'hessa' ? this.enemies[this.bossIndex] : null;
    const late = !!boss && this.time - boss.spawnedAt > WRACK.enrageAfter;
    // Phase 12 W1: in her Outsurge version, phase 2 turns the Ebb around (out to the rim) instead of Riptide.
    const out = this.outsurge;
    const whirl = this.whirl;
    const riptide = this.wrackPhase >= 2 && !out && !whirl;
    // Batch 4 step 3: Aunt Ebb's version shows from phase 1 (STAGE1_VERSIONS): a Racing run's rafts and pull already run
    // part of the way faster, an Outsurge's rim burns less, a Whirl carries you round slower. Full strength from phase 2.
    const early = !!boss && this.wrackPhase < 2 && this.stage1On();
    const race = early && this.hessaEbb() === 'riptide' ? STAGE1_VERSIONS.riptide : 0;
    const soft = early ? STAGE1_VERSIONS.hessaShare : 1;
    const drift = WRACK.drift * (riptide ? WRACK.riptideDrift : 1 + (WRACK.riptideDrift - 1) * race) * (this.heat === 'slackWater' ? HEAT_TUNING.slackDrift : 1);
    for (const r of this.rafts) {
      // H3d (design, 25 Nov): on a Halls map a rift blocks a drifting raft like a wall: it turns back the way it came.
      if (this.hallsOn) {
        const na = r.a + (r.dir * drift * dt) / r.ring;
        if (this.raftOnRift(this.wrackX + dcos(na) * r.ring, this.wrackY + dsin(na) * r.ring)) r.dir = -r.dir;
        else r.a = na;
      } else r.a += (r.dir * drift * dt) / r.ring;
      r.x = this.wrackX + dcos(r.a) * r.ring;
      r.y = this.wrackY + dsin(r.a) * r.ring;
      if (r.sunkT > 0) r.sunkT = Math.max(0, r.sunkT - dt);
    }
    if (this.ebbT > 0) {
      this.ebbT = Math.max(0, this.ebbT - dt);
      const pull = WRACK.drag * (riptide ? WRACK.riptideDrag : 1 + (WRACK.riptideDrag - 1) * race);
      const foePull = WRACK.foeDrag * (riptide ? WRACK.riptideDrag : 1 + (WRACK.riptideDrag - 1) * race);
      const rim = this.arenaR - OUTSURGE.rimR;
      const slip = !!boss && this.furyOn(boss) && this.furyStep >= 2;
      // H3d: on a Halls map the Ebb drains the woken quay room only (the drain is its middle; corridors are dry jetties).
      const cx = this.wrackX, cy = this.wrackY;
      const wet = (x: number, y: number) => !this.hallsOn || roomAt(this.halls!, x, y) === this.wrackRoom;
      for (let k = 0; k < this.heroes.length; k++) {
        const q = this.heroPlayer(k);
        if (q.hp <= 0 || !wet(q.x, q.y)) continue;
        if (this.onRaft(q.x, q.y)) {
          // EBB_FURY Raftslip (her 60% step on): the Ebb drags you on a raft too, at a share of its pull, but doesn't burn.
          if (!slip || this.anchored(q)) continue;
          const dr = dhypot(q.x - cx, q.y - cy) || 1;
          const st = Math.min(out ? Math.max(0, this.arenaR - PLAYER_RADIUS - dr) : dr, pull * EBB_FURY.slip * CLASSES[this.heroes[k].cls].speed * dt) * (out ? -1 : 1);
          q.x -= ((q.x - cx) / dr) * st;
          q.y -= ((q.y - cy) / dr) * st;
          if (this.hallsOn) this.clampArena(q, PLAYER_RADIUS);
          continue;
        }
        const d = dhypot(q.x - cx, q.y - cy) || 1;
        // Anvil Skin anchors the Bulwark: the water still burns, but it can't drag.
        // The pull is a share of the hero's own class speed, so every class walks out of it at the same pace.
        const room = out ? Math.max(0, this.arenaR - PLAYER_RADIUS - d) : d;
        const speed = CLASSES[this.heroes[k].cls].speed;
        const step = this.anchored(q) ? 0 : Math.min(room, pull * (whirl ? WHIRL.inward : 1) * speed * dt) * (out ? -1 : 1);
        q.x -= ((q.x - cx) / d) * step;
        q.y -= ((q.y - cy) / d) * step;
        if (this.hallsOn) this.clampArena(q, PLAYER_RADIUS);
        if (whirl && !this.anchored(q)) {
          // Y3 the Whirl: carried round the drain, the way it turns this Ebb.
          const s = WHIRL.spin * soft * speed * dt * this.whirlDir;
          const qx = q.x;
          q.x += (-q.y / d) * s;
          q.y += (qx / d) * s;
          this.clampArena(q, PLAYER_RADIUS);
        }
        const share = WRACK.tideBurn + (out ? (d >= rim ? OUTSURGE.rimBurn * soft : 0) : d <= WRACK.drainR ? WRACK.drainBurn : 0);
        const at = this.acting;
        this.use(k);
        this.hurtPlayer(this.player.maxHp * share * dt, -1, true, 'the Tide');
        this.use(at);
      }
      // The water takes foes too: all but Lurkers and bosses drift in, and the drain hurts them.
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (!e.alive || e.def.rank === 'boss' || e.kind === 'shoalLurker' || e.kind === 'conchblower' || e.def.stationary || !wet(e.x, e.y)) continue;
        const d = dhypot(e.x - cx, e.y - cy) || 1;
        const step = out ? -Math.min(Math.max(0, this.arenaR - e.def.radius - d), foePull * dt) : Math.min(d, foePull * dt);
        e.x -= ((e.x - cx) / d) * step * (whirl ? WHIRL.inward : 1);
        e.y -= ((e.y - cy) / d) * step * (whirl ? WHIRL.inward : 1);
        if (this.hallsOn) this.clampArena(e, e.def.radius);
        if (whirl) {
          const s = foePull * dt * this.whirlDir;
          const ex = e.x;
          e.x += (-e.y / d) * s;
          e.y += (ex / d) * s;
        }
        if (out ? d >= rim : d <= WRACK.drainR) this.damageEnemy(i, e.maxHp * WRACK.foeDrain * dt, false, true);
      }
    } else if (this.ebbWarnT > 0) {
      this.ebbWarnT = Math.max(0, this.ebbWarnT - dt);
      if (this.ebbWarnT <= 0) this.ebbT = WRACK.tideOpen;
    } else {
      this.tideClockT -= dt;
      if (this.tideClockT <= 0) {
        this.tideClockT = boss ? (late ? WRACK.tideLate : WRACK.tideBoss * (this.furyOn(boss) ? this.furyPace() : 1)) : WRACK.tideEvery * (this.heat === 'slackWater' ? HEAT_TUNING.slackTide : 1);
        this.ebbWarnT = WRACK.tideWarn;
        // Phase 16 U1: from `HESSA_ECHO.below` health, every other Ebb runs her echo's way (the first one does).
        this.ebbEcho = false;
        if (boss && this.wrackPhase >= 2 && this.bossEcho && boss.hp <= boss.maxHp * HESSA_ECHO.below) {
          this.ebbEcho = this.echoNext;
          this.echoNext = !this.echoNext;
          if (this.ebbEcho) this.events.push({ type: 'echo', id: this.bossEcho });
        }
        const nowOut = this.outsurge, nowWhirl = this.whirl;
        if (nowWhirl) this.whirlDir = -this.whirlDir;
        this.events.push({ type: 'castStart', index: boss ? this.bossIndex : -1, id: 'ebb', name: nowOut ? 'The Outsurge' : nowWhirl ? 'The Whirl' : 'The Ebb' });
      }
    }
    if (!boss) return;
    const i = this.bossIndex;
    const e = boss;
    if (late && !this.bossEnraged) {
      this.bossEnraged = true;
      this.events.push({ type: 'bossEnrage' });
    }
    if (this.wrackPhase < 2 && e.hp <= e.maxHp * WRACK.phase2) {
      this.wrackPhase = 2;
      this.bossPhase = 2;
      this.events.push({ type: 'phase', phase: 2 });
    }
    // EBB_FURY: her Crack and Fury steps every 20% of her health. While she reels her own clocks wait (the water doesn't).
    if (this.furyOn(e) && this.runEbbFury(i, dt)) return;
    if (RESTLESS.moves[e.kind]) this.runRestless(i, dt);
    this.sinkT -= dt;
    this.shoalT -= dt;
    if (this.shoalT <= 0) {
      this.shoalT = WRACK.shoalEvery;
      for (let n = 0; n < WRACK.shoalN; n++) this.spawnAtRing('shoalLurker', 420);
      this.events.push({ type: 'castStart', index: i, id: 'shoalCall', name: 'Call the Shoal' });
    }
    // Sink's circle rides along with the raft it marked.
    if (e.castId === 'sink') {
      const r = this.rafts[e.aux | 0];
      // (Only Sink's own circle: her Fury marks stay where they fell.)
      if (r) for (const t of this.telegraphs) if (t.alive && t.owner === i && t.shape === 'circle' && t.r === WRACK.raftR) { t.x = r.x; t.y = r.y; }
    }
    if (e.castId || e.stunT > 0) return;
    if (this.sinkT <= 0) {
      // Sink the afloat raft nearest her target, so the hero has to find another.
      let best = -1;
      let bd = Infinity;
      const p = this.player;
      this.rafts.forEach((r, k) => {
        if (r.sunkT > 0) return;
        const d = dist2(r.x, r.y, p.x, p.y);
        if (d < bd) { bd = d; best = k; }
      });
      if (best >= 0) {
        this.sinkT = WRACK.sinkEvery * (this.furyOn(e) ? this.furyPace() : 1);
        e.aux = best;
        this.startCast(i, 'sink', 'Sink', WRACK.sinkCast, true);
        const r = this.rafts[best];
        this.addTelegraph('circle', r.x, r.y, WRACK.raftR, 0, 0, WRACK.sinkCast, 0, 'hit', i);
      }
    }
  }

  /**
   * EBB_FURY (epic bosses step 4): at each of BOSS_FURY.at Aunt Ebb Cracks (reels BOSS_FURY.crack s and takes double,
   * as the Kiln Mother does) and gets furious: her Sink and the Ebb come 10% sooner, and one new move of her own:
   * Tide Lane at 80% (a wave rolls in from the rim along one lane through you), Raftslip at 60% (the Ebb drags you on a
   * raft too, without the burn), Crosstide at 40% (two lanes cross where you stand) and Flood at 20% (half the room goes
   * under, then the other half). She holds the drain and never walks.
   */
  private ebbFuryCheck(i: number): void {
    const e = this.enemies[i];
    const F = BOSS_FURY, A = EBB_FURY;
    while (this.furyStep < F.at.length && e.hp <= e.maxHp * F.at[this.furyStep]) {
      this.furyStep++;
      const step = this.furyStep;
      if (e.castId) this.cancelCast(i);
      this.aeClock.floodAt = 0;
      this.furyCrackUntil = this.time + F.crack;
      // A Sink doesn't land on top of her getting up.
      this.sinkT = Math.max(this.sinkT, F.crack + A.after + 1);
      this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'kmCrack', name: 'Cracked' });
      this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'kmFury', name: A.names[step - 1] });
      if (step === 1 || step === 3) this.aeClock.lane = F.crack + A.after;
      if (step === 4) this.aeClock.flood = F.crack + A.after;
    }
  }

  /** EBB_FURY: one lane of water, `laneN` circles along a line from (x, y) at angle a, the far end landing first. */
  private ebbLane(i: number, x: number, y: number, a: number, from: number): void {
    const A = EBB_FURY;
    for (let k = 0; k < A.laneN; k++) {
      const d = from + k * A.laneStep;
      this.artMark('tide', this.addTelegraph('circle', x + dcos(a) * d, y + dsin(a) * d, A.laneR, 0, 0, A.laneShow + (A.laneN - 1 - k) * A.laneRoll, A.laneDamage, 'hit', i));
    }
  }

  /** EBB_FURY, every tick of her fight: her Fury moves. True while she reels (Sink and the Shoal wait). */
  private runEbbFury(i: number, dt: number): boolean {
    const e = this.enemies[i];
    const A = EBB_FURY;
    // The Flood's second half: shown as the first lands, so you cross back over.
    if (this.aeClock.floodAt > 0 && this.time >= this.aeClock.floodAt) {
      this.aeClock.floodAt = 0;
      this.artMark('flood', this.addTelegraph('cone', e.x, e.y, A.floodReach, this.aeClock.floodA, Math.PI, A.floodShow, A.floodDamage, 'hit', i));
      this.events.push({ type: 'castStart', index: i, id: 'aeFlood', name: 'Flood' });
    }
    if (this.time < this.furyCrackUntil) return true;
    const step = this.furyStep;
    if (step < 1 || e.castId || e.stunT > 0) return false;
    const pace = this.furyPace();
    const p = this.player;
    const a = datan2(p.y - e.y, p.x - e.x);
    // Flood (20%): the half of the room you stand in goes under, then the other half.
    if (step >= 4) {
      this.aeClock.flood -= dt;
      // Panel 12 Dec follow-up 1c: the Flood waits for a live gold ring to land (it would cover it).
      if (this.aeClock.flood <= 0 && !this.telegraphs.some((t) => t.alive && t.kind === 'soak' && t.owner === TOGETHER.ringOwner)) {
        this.aeClock.flood = A.floodEvery * pace;
        this.artMark('flood', this.addTelegraph('cone', e.x, e.y, A.floodReach, a, Math.PI, A.floodShow, A.floodDamage, 'hit', i));
        this.aeClock.floodAt = this.time + A.floodShow;
        this.aeClock.floodA = a + Math.PI;
        // The lanes wait until the room is dry again.
        this.aeClock.lane = Math.max(this.aeClock.lane, A.floodShow * 2 + 1);
        this.startCast(i, 'aeFlood', 'Flood', A.castShow, false);
        return false;
      }
    }
    // Tide Lane (80%): a wave rolls in from the rim along the line through you to her; Crosstide (40%): a second one
    // across it, square to the first, through where you stand.
    this.aeClock.lane -= dt;
    if (this.aeClock.lane <= 0) {
      this.aeClock.lane = A.laneEvery * pace;
      this.ebbLane(i, e.x, e.y, a, A.laneFrom);
      const cross = step >= 3;
      if (cross) {
        const b = a + Math.PI / 2, half = ((A.laneN - 1) * A.laneStep) / 2;
        this.ebbLane(i, p.x - dcos(b) * half, p.y - dsin(b) * half, b, 0);
      }
      this.startCast(i, cross ? 'aeCross' : 'aeLane', cross ? 'Crosstide' : 'Tide Lane', A.castShow, false);
    }
    return false;
  }

  // ---------------------------------------------------------------- the Ashvents

  /**
   * Ysmeret's clocks. Twin Vents (split): two gold soak circles on opposite sides,
   * square to its target; each one needs a hero in it. Scatter Embers (spread) never
   * lands while vents are open. Bellow Slam is the tank hit.
   */
  private ysmeretClock(dt: number): void {
    if (this.bossIndex < 0) return;
    const i = this.bossIndex;
    const e = this.enemies[i];
    if (!e || !e.alive || e.kind !== 'ysmeret') return;
    const c = this.cfClock;
    c.clk += dt;
    c.quiet = this.forkBusy() ? 0 : c.quiet + dt;
    const late = this.time - e.spawnedAt > YSMERET.enrageAfter;
    if (late && !this.bossEnraged) {
      this.bossEnraged = true;
      this.events.push({ type: 'bossEnrage' });
    }
    // FORK_FURY: her Crack and Fury steps every 20% of her health (both flames' one health in stage 2). While she reels
    // nothing new starts (a lone flame still flares).
    const reel = this.furyOn(e) && this.runForkFury(i, dt);
    if (this.ysStage === 2) { this.flamesClock(dt, reel); return; }
    // RESTLESS Fork Leap: in the air she flies on (through a Crack too: she was already off the ground).
    this.forkLeapTick(i, dt);
    if (this.ysStage === 1 && YSMERETV2.split > 0 && e.hp <= e.maxHp * YSMERETV2.split) { this.ysSplit(i); return; }
    if (reel) return;
    if (RESTLESS.moves[e.kind]) this.runRestless(i, dt);
    this.twinVentT -= dt;
    this.scatterT -= dt;
    this.bellowT -= dt;
    const ventsOpen = this.telegraphs.some((t) => t.alive && t.kind === 'soak' && t.owner === -2);
    if (this.twinVentT <= 0 && !ventsOpen && this.rollLeft === 0 && this.forkTurn('vents')) {
      this.twinVentT = (late ? YSMERET.ventEnraged : YSMERET.ventEvery) * (this.furyOn(e) ? this.furyPace() : 1);
      const tgt = this.heroPlayer(this.targetOf(i, 0));
      const a = datan2(tgt.y - e.y, tgt.x - e.x) + Math.PI / 2;
      // Phase 16 U1: from `GROUP_ECHO.below` health, every other set of vents is her echo's (the first one is).
      this.ventMove = this.bossVariant;
      if (this.bossEcho && e.hp <= e.maxHp * GROUP_ECHO.below) {
        if (this.echoNext) { this.ventMove = this.bossEcho; this.events.push({ type: 'echo', id: this.bossEcho }); }
        this.echoNext = !this.echoNext;
      }
      const roll = this.ventMove === 'roll';
      if (roll) {
        // Rolling Vents: only the first opens now; the rest follow round her (below).
        this.rollLeft = ROLLING.count - 1;
        this.rollAng = a;
        this.rollDir = -this.rollDir;
      }
      for (const s of roll ? [1] : [1, -1]) {
        const x = e.x + dcos(a) * YSMERET.ventDist * s;
        const y = e.y + dsin(a) * YSMERET.ventDist * s;
        const c = { x, y };
        this.clampArena(c, YSMERET.ventRadius + 10);
        // owner -2: a boss mechanic no interrupt removes.
        this.addTelegraph('circle', c.x, c.y, YSMERET.ventRadius, 0, 0, YSMERET.ventFuse, YSMERET.ventBlast, 'soak', -2);
      }
      this.events.push({ type: 'castStart', index: i, id: 'twinVents', name: roll ? 'Rolling Vents' : this.ventMove === 'wander' ? 'Wandering Vents' : 'Twin Vents' });
    } else if (!ventsOpen && this.rollLeft > 0) {
      // Rolling Vents: as one closes, the next opens further round her.
      this.rollLeft--;
      this.rollAng += this.rollDir * (ROLLING.step * Math.PI) / 180;
      const c = { x: e.x + dcos(this.rollAng) * YSMERET.ventDist, y: e.y + dsin(this.rollAng) * YSMERET.ventDist };
      this.clampArena(c, YSMERET.ventRadius + 10);
      this.addTelegraph('circle', c.x, c.y, YSMERET.ventRadius, 0, 0, ROLLING.fuse, YSMERET.ventBlast, 'soak', -2);
      this.events.push({ type: 'ventRoll', x: c.x, y: c.y, left: this.rollLeft });
    } else if (ventsOpen && this.ventMove === 'wander') {
      // Wandering Vents: the two circles circle Ysmeret while they fuse, so the soakers walk with them.
      const turn = (WANDER.speed / YSMERET.ventDist) * dt;
      for (const t of this.telegraphs) {
        if (!t.alive || t.kind !== 'soak' || t.owner !== -2) continue;
        // Always at ventDist from her (not the clamped distance), so a circle pulled in at the rim swings back out.
        const a = datan2(t.y - e.y, t.x - e.x) + turn;
        const c = { x: e.x + dcos(a) * YSMERET.ventDist, y: e.y + dsin(a) * YSMERET.ventDist };
        this.clampArena(c, YSMERET.ventRadius + 10);
        t.x = c.x; t.y = c.y;
      }
    }
    if (e.castId || e.stunT > 0) return;
    // YSMERETV2 stage 1: Bellow Slam waits while her vents are open (its timer runs on; it goes off once they close).
    // Looked at again here, so vents that opened above in this same tick count too (QA, 25 Nov).
    const ventsNow = this.telegraphs.some((t) => t.alive && t.kind === 'soak' && t.owner === -2);
    if (this.bellowT <= 0 && !(this.ysStage === 1 && YSMERETV2.bellowWaits && (ventsNow || this.rollLeft > 0)) && this.forkTurn('slam')) {
      this.bellowT = YSMERET.bellowEvery * (this.furyOn(e) ? this.furyPace() : 1);
      this.bellowTarget = this.targetOf(i, 0);
      this.startCast(i, 'bellowSlam', 'Bellow Slam', YSMERET.bellowCast, false);
    } else if (this.scatterT <= 0 && !ventsOpen && this.rollLeft === 0 && this.twinVentT > YSMERET.scatterCast + 0.5 && this.forkTurn('scatter')) {
      this.scatterT = YSMERET.scatterEvery * (this.furyOn(e) ? this.furyPace() : 1);
      this.startCast(i, 'scatter', 'Scatter Embers', YSMERET.scatterCast, false);
    }
  }
  /**
   * Batch 16 step 5zzzq (5zzzm panel, casual at Ashvents t9: "one instruction at a time"; design call, open to Steve's
   * veto): Cousin Fork asks for one thing at a time. While any move of hers is up (her vents, Scatter Embers, Bellow
   * Slam, Split Flame, her leap, or fire on the floor) no other starts, nor for FORK_FURY.breath s after. Moves that
   * come due meanwhile wait, and the one that has waited longest goes next. A flame nobody stands by still flares: that is
   * where you stand, not a new order. Before: two or more at once for 23% of her fight, up to five (tools/forkasks.ts).
   */
  private forkBusy(): boolean {
    return this.tgMarkT > 0 || this.cfClock.leapAt > 0 || this.rollLeft > 0
      || this.enemies.some((e) => e.alive && e.kind === 'ysmeret' && !!e.castId)
      || this.telegraphs.some((t) => t.alive && ((t.kind === 'soak' && t.owner === -2) || (t.owner >= 0 && this.enemies[t.owner]?.kind === 'ysmeret')));
  }

  /** Asked every tick by each of her moves that is due: true when it may start now (forkBusy). */
  private forkTurn(move: string): boolean {
    const c = this.cfClock, mine = (c.wait[move] ??= [c.clk, c.clk]);
    mine[1] = c.clk;
    if (c.quiet < FORK_FURY.breath || this.forkBusy()) return false;
    // (A move that stopped asking, its flame stunned or gone, doesn't hold the others up.)
    for (const k in c.wait) if (k !== move && c.wait[k][0] < mine[0] && c.clk - c.wait[k][1] < 0.2) return false;
    delete c.wait[move];
    c.quiet = 0;
    return true;
  }

  /**
   * FORK_FURY (epic bosses step 5): at each of BOSS_FURY.at Cousin Fork Cracks (reels BOSS_FURY.crack s and takes double,
   * as the Kiln Mother does) and gets furious: 5% faster, her vents, Scatter Embers and Bellow Slam come 10% sooner, and one
   * new move of her own: Fork Fire at 80% (two tines of fire either side of the hero farthest from her), Third Tine at 60%
   * (a third tine down the middle, the outer two wider), Flame Bridge at 40% (fire along the line between her two flames)
   * and Tine Lash at 20% (whoever guards a flame gets a mark at their feet, and a lone flame flares twice as soon). Her
   * steps count her whole health: in stage 2 the flames' shared health is the last YSMERETV2.split of it.
   */
  private forkFuryCheck(i: number): void {
    const e = this.enemies[i];
    const F = BOSS_FURY, C = FORK_FURY;
    const whole = this.ysStage === 2 ? YSMERETV2.split : 1;
    while (this.furyStep < F.at.length && e.hp * whole <= e.maxHp * F.at[this.furyStep]) {
      this.furyStep++;
      const step = this.furyStep;
      for (let j = 0; j < this.enemies.length; j++) if (this.enemies[j].alive && this.enemies[j].kind === 'ysmeret' && this.enemies[j].castId) this.cancelCast(j);
      this.furyCrackUntil = this.time + F.crack;
      // Her Bellow Slam doesn't land on top of her getting up.
      this.bellowT = Math.max(this.bellowT, F.crack + C.after + 1);
      this.ysBel0 = Math.max(this.ysBel0, F.crack + C.after + 1);
      this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'kmCrack', name: 'Cracked' });
      this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'kmFury', name: C.names[step - 1] });
      // (Her Fury clocks wait while she reels, so `after` counts from the end of the Crack.)
      // The move the step brings goes ahead of any that are waiting (forkTurn): its banner has just named it.
      if (step === 1) { this.cfClock.fork = C.after; this.cfClock.wait.fork = [-1, -1]; }
      if (step === 3) { this.cfClock.bridge = C.after; this.cfClock.wait.bridge = [-1, -1]; }
      if (step === 4) { this.cfClock.lash = C.after; this.cfClock.wait.lash = [-1, -1]; }
    }
  }

  /** FORK_FURY, every tick of her fight: her Fury moves. True while she reels. */
  private runForkFury(i: number, dt: number): boolean {
    if (this.time < this.furyCrackUntil) return true;
    const step = this.furyStep;
    if (step < 1) return false;
    const C = FORK_FURY, c = this.cfClock;
    const pace = this.furyPace();
    const flames: number[] = [];
    if (this.ysStage === 2) { for (const j of [this.ysF0, this.ysF1]) if (j >= 0 && this.enemies[j].alive && this.enemies[j].kind === 'ysmeret') flames.push(j); }
    else flames.push(i);
    if (!flames.length) return false;
    // Fork Fire (80%): two tines of fire from her, one either side of the hero farthest from her; stand still between them.
    // Third Tine (60%): a third down the middle, on the hero, and the outer two wider; step into a gap. In stage 2 the
    // flames take turns.
    c.fork -= dt;
    if (c.fork <= 0) {
      const src = flames[c.n % flames.length];
      const f = this.enemies[src];
      if (f.stunT <= 0 && this.forkTurn('fork')) {
        c.fork = C.forkEvery * pace;
        c.n++;
        let far = -1, best = -1;
        for (let k = 0; k < this.heroes.length; k++) {
          const q = this.heroPlayer(k);
          if (q.hp <= 0) continue;
          const d = dist2(q.x, q.y, f.x, f.y);
          if (d > best) { best = d; far = k; }
        }
        if (far >= 0) {
          const q = this.heroPlayer(far);
          const d = Math.max(1, dhypot(q.x - f.x, q.y - f.y));
          const a = datan2(q.y - f.y, q.x - f.x);
          const third = step >= 2;
          for (const off of third ? [-C.thirdOff, 0, C.thirdOff] : [-C.tineOff, C.tineOff]) {
            const dd = dhypot(d, off);
            this.artMark('tine', this.addTelegraph('cone', f.x, f.y, dd + C.tinePast, a + datan(off / d), 2 * datan(C.tineW / dd), C.tineShow, C.tineDamage, 'hit', src), third ? 'Third Tine' : 'Fork Fire');
          }
          this.events.push({ type: 'castStart', index: src, id: 'cfFork', name: third ? 'Third Tine' : 'Fork Fire' });
        }
      }
    }
    // Flame Bridge (40%, stage 2): fire runs along the line between her two flames. Don't stand between them.
    if (step >= 3 && flames.length === 2) {
      c.bridge -= dt;
      if (c.bridge <= 0 && this.forkTurn('bridge')) {
        c.bridge = C.bridgeEvery * pace;
        const f0 = this.enemies[flames[0]], f1 = this.enemies[flames[1]];
        const d = dhypot(f1.x - f0.x, f1.y - f0.y);
        const a = datan2(f1.y - f0.y, f1.x - f0.x);
        for (let s = f0.def.radius + C.bridgeR; s <= d - f1.def.radius - C.bridgeR * 0.5; s += C.bridgeStep) {
          this.artMark('flame', this.addTelegraph('circle', f0.x + dcos(a) * s, f0.y + dsin(a) * s, C.bridgeR, 0, 0, C.bridgeShow, C.bridgeDamage, 'hit', flames[0]), 'Flame Bridge');
        }
        this.events.push({ type: 'castStart', index: flames[0], id: 'cfBridge', name: 'Flame Bridge' });
      }
    }
    // Tine Lash (20%): every hero guarding a flame (inside its flare reach) gets a mark at their feet; step, but stay near.
    if (step >= 4) {
      c.lash -= dt;
      if (c.lash <= 0 && this.forkTurn('lash')) {
        c.lash = C.lashEvery * pace;
        for (let k = 0; k < this.heroes.length; k++) {
          const q = this.heroPlayer(k);
          if (q.hp <= 0) continue;
          const by = flames.find((j) => dist2(q.x, q.y, this.enemies[j].x, this.enemies[j].y) < sq(YSMERETV2.flareR));
          if (by !== undefined) this.artMark('flame', this.addTelegraph('circle', q.x, q.y, C.lashR, 0, 0, C.lashShow, C.lashDamage, 'hit', by), 'Tine Lash');
        }
        this.events.push({ type: 'castStart', index: flames[0], id: 'cfLash', name: 'Tine Lash' });
      }
    }
    return false;
  }

  /**
   * YSMERETV2: at `split` of her health she splits into two flames `apart` px apart. They share one health (what she had
   * left, x `hpMult`) and each stays where it landed.
   */
  private ysSplit(i: number): void {
    const e = this.enemies[i];
    if (e.castId) this.cancelCast(i);
    // Her open vents go with her stage 1.
    for (const t of this.telegraphs) if (t.alive && t.kind === 'soak' && t.owner === -2) t.alive = false;
    this.rollLeft = 0;
    this.cfClock.wait = {};
    this.cfClock.leapAt = 0; // RESTLESS Fork Leap: she splits where she is (her ring still lands)
    this.ysSplitAt = e.hp / e.maxHp;
    const pool = e.hp * YSMERETV2.hpMult;
    const tgt = this.heroPlayer(this.targetOf(i, 0));
    const a = datan2(tgt.y - e.y, tgt.x - e.x) + Math.PI / 2;
    const d = YSMERETV2.apart / 2;
    const cx = e.x, cy = e.y;
    const j = this.spawn('ysmeret', cx - dcos(a) * d, cy - dsin(a) * d);
    e.x = e.px = cx + dcos(a) * d;
    e.y = e.py = cy + dsin(a) * d;
    this.clampArena(e, e.def.radius);
    e.maxHp = e.hp = pool;
    e.abilityT = YSMERETV2.firstScatter;
    this.ysF0 = i; this.ysAx0 = e.x; this.ysAy0 = e.y; this.ysAway0 = 0;
    this.ysF1 = j; this.ysAway1 = 0;
    if (j >= 0) {
      const f = this.enemies[j];
      this.clampArena(f, f.def.radius);
      f.maxHp = f.hp = pool;
      f.abilityT = YSMERETV2.firstScatter + YSMERET.scatterEvery / 2; // the two Scatters come half a timer apart
      this.ysAx1 = f.x; this.ysAy1 = f.y;
    }
    this.ysPool = pool;
    this.ysBel0 = YSMERETV2.bellowEvery * 0.5;
    this.ysStage = 2;
    this.bossPhase = 2;
    this.events.push({ type: 'phase', phase: 2 });
  }

  /**
   * YSMERETV2 stage 2: the flames share their health, stay on their spots, cast Scatter Embers on their own timers, and
   * one with no hero within `flareR` for `flareAfter` s flares (every hero takes YSMERET.ventBlast, like an empty vent).
   */
  private flamesClock(dt: number, reel = false): void {
    // One health: whatever either flame lost since the last tick comes off both.
    let lost = 0;
    for (const j of [this.ysF0, this.ysF1]) if (j >= 0 && this.enemies[j].alive && this.enemies[j].kind === 'ysmeret') lost += Math.max(0, this.ysPool - this.enemies[j].hp);
    this.ysPool = Math.max(1, this.ysPool - lost);
    // The flame that holds the tank (her threat target); with no tank up, the first flame.
    let tankSlot = 0;
    for (const [slot, j] of [[0, this.ysF0], [1, this.ysF1]] as const) {
      if (j < 0 || !this.enemies[j].alive || this.enemies[j].kind !== 'ysmeret') continue;
      const t = this.targetOf(j, 0);
      if (t >= 0 && this.isTank(t) && this.heroPlayer(t).hp > 0) { tankSlot = slot; break; }
    }
    if (tankSlot === 0 && !(this.ysF0 >= 0 && this.enemies[this.ysF0].alive)) tankSlot = 1;
    for (const [slot, j] of [[0, this.ysF0], [1, this.ysF1]] as const) {
      if (j < 0) continue;
      const f = this.enemies[j];
      if (!f.alive || f.kind !== 'ysmeret') continue;
      f.hp = this.ysPool;
      // Leashed: it fights from where it landed.
      const ax = slot ? this.ysAx1 : this.ysAx0, ay = slot ? this.ysAy1 : this.ysAy0;
      const dx = f.x - ax, dy = f.y - ay, dd = dhypot(dx, dy);
      if (dd > YSMERETV2.leash) { f.x = ax + (dx / dd) * YSMERETV2.leash; f.y = ay + (dy / dd) * YSMERETV2.leash; }
      let near = false;
      for (let k = 0; k < this.heroes.length; k++) {
        const q = this.heroPlayer(k);
        if (q.hp > 0 && dist2(q.x, q.y, f.x, f.y) < YSMERETV2.flareR * YSMERETV2.flareR) { near = true; break; }
      }
      let away = slot ? this.ysAway1 : this.ysAway0;
      away = near ? 0 : away + dt;
      // FORK_FURY Tine Lash (20%): a flame left alone flares sooner.
      const lash = this.furyOn(f) && this.furyStep >= 4 ? FORK_FURY.lashFlare : 1;
      if (away >= YSMERETV2.flareAfter * lash) {
        away = 0;
        this.events.push({ type: 'ysFlare', x: f.x, y: f.y });
        // Batch 16 step 5ze (5z panel, survivors fan: "Felled by a lone flame" told him nothing): the blow names the gold
        // vent nobody stood in, as her tip says ("Someone in each gold vent"). Words open to Steve's veto.
        this.eachHero(() => { if (this.player.hp > 0) this.hurtPlayer(YSMERET.ventBlast * YSMERETV2.flareMult * this.tierDamage, j, false, 'Empty Vent Flare'); }, true);
      }
      if (slot) this.ysAway1 = away; else this.ysAway0 = away;
      if (reel) continue;
      // One Bellow timer (ysBel0), run by the flame that holds the tank.
      const bellows = YSMERETV2.bellowEvery > 0 && slot === tankSlot;
      if (bellows) this.ysBel0 -= dt;
      if (f.castId || f.stunT > 0) continue;
      if (bellows && this.ysBel0 <= 0 && this.forkTurn('slam')) {
        // Bellow Slam on the tank this flame is on.
        this.ysBel0 = YSMERETV2.bellowEvery * (this.furyOn(f) ? this.furyPace() : 1);
        this.bellowTarget = this.targetOf(j, 0);
        this.startCast(j, 'bellowSlam', 'Bellow Slam', YSMERET.bellowCast, false);
        continue;
      }
      if (f.abilityT > 0 || !this.forkTurn(`scatter${slot}`)) continue;
      f.abilityT = YSMERET.scatterEvery * (this.furyOn(f) ? this.furyPace() : 1); // runAbilities counts it down
      this.startCast(j, 'scatter', 'Scatter Embers', YSMERET.scatterCast, false);
    }
  }



  /**
   * Oskel's clocks. Downstroke: one gold circle someone must stand under; everyone under it
   * is Pressed for OSKEL.pressed s, and a Pressed hero under the next one is crushed and
   * doesn't count, so the party takes turns. Rivets: a ring under every hero. Stamp: the tank hit.
   */
  private oskelClock(dt: number): void {
    for (let k = 0; k < this.heroes.length; k++) {
      const q = this.heroPlayer(k);
      if ((q.pressedT ?? 0) > 0) q.pressedT = Math.max(0, (q.pressedT ?? 0) - dt);
    }
    if (this.bossIndex < 0) return;
    const i = this.bossIndex;
    const e = this.enemies[i];
    if (!e || !e.alive || e.kind !== 'oskel') return;
    if (this.osStage > 0) this.oskelStages(dt, e);
    const late = this.time - e.spawnedAt > OSKEL.enrageAfter;
    if (late && !this.bossEnraged) {
      this.bossEnraged = true;
      this.events.push({ type: 'bossEnrage' });
    }
    // STAMP_FURY: his Crack and Fury steps every 20% of his health. While he reels his clocks wait (the belt doesn't).
    const fury = this.furyOn(e);
    if (fury && this.runStampFury(i, dt)) return;
    if (RESTLESS.moves[e.kind]) this.runRestless(i, dt);
    const pace = fury ? this.furyPace() : 1;
    this.downT -= dt;
    this.rivetT -= dt;
    this.stampT -= dt;
    const downOpen = this.telegraphs.some((t) => t.alive && t.kind === 'soak' && t.owner === -3);
    if (this.downT <= 0 && !downOpen) {
      this.downT = (late ? OSKEL.downEnraged : OSKEL.downEvery) * pace;
      // Off to one side of Oskel, away from the tank, so the press is a walk, not a step.
      const tgt = this.heroPlayer(this.targetOf(i, 0));
      const a = datan2(tgt.y - e.y, tgt.x - e.x) + Math.PI * (0.5 + 0.5 * ((this.tick >> 4) % 2));
      const c = { x: e.x + dcos(a) * OSKEL.downDist, y: e.y + dsin(a) * OSKEL.downDist };
      this.clampArena(c, OSKEL.downRadius + 10);
      // owner -3: the Downstroke (Pressed heroes don't count).
      const plate = this.addTelegraph('circle', c.x, c.y, OSKEL.downRadius, 0, 0, OSKEL.downFuse, OSKEL.downMiss, 'soak', -3);
      if (plate && DOWN_TURNS.on) {
        plate.turn = this.downstrokeTurn(plate.x, plate.y);
        // A turn handed out counts as had, taken or missed, so the next one goes round.
        if (plate.turn >= 0) {
          const q = this.heroPlayer(plate.turn);
          q.downTookAt = this.time;
          // "Final notice": a plate that is a hero's turn again after they let one go by lands harder if missed again.
          for (let n = Math.min(4, q.turnMissN ?? 0); n > 0; n--) plate.dmg *= DOWN_TURNS.owedMult;
        }
      }
      this.events.push({ type: 'castStart', index: i, id: 'downstroke', name: 'Downstroke' });
      // OSKELV2 stage 2: every Downstroke flips the belt, after a warning arrow on the floor.
      if (this.osStage === 2) this.osFlipT = OSKELV2.flipWarn;
    }
    // Phase 16 U1: from `GROUP_ECHO.below` health, every other one on this timer is his echo's (the first one is).
    // CP4 (melee answers): Rivets, Die Cut and Punch Line are his marks (owner i), so a Bulwark can parry them and a loss
    // names him; unowned, they read "red marks on the floor". finishCast never disowns them (his Stamp can't be stopped).
    let move: string = this.bossVariant;
    if (this.rivetT <= 0 && this.bossEcho && e.hp <= e.maxHp * GROUP_ECHO.below) {
      if (this.echoNext) { move = this.bossEcho; this.events.push({ type: 'echo', id: this.bossEcho }); }
      this.echoNext = !this.echoNext;
    }
    if (this.rivetT <= 0 && move === 'cut') {
      // Die Cut: half the floor, split through Oskel. Away from an open plate, so its taker is safe;
      // otherwise the side turns a quarter each time.
      this.rivetT = DIECUT.every;
      const plate = this.telegraphs.find((t) => t.alive && t.kind === 'soak' && t.owner === -3);
      const a = plate ? datan2(plate.y - e.y, plate.x - e.x) + Math.PI : (this.cutCount * Math.PI) / 2 + ((this.seed & 3) * Math.PI) / 2;
      this.cutCount++;
      this.addTelegraph('cone', e.x, e.y, ARENA * 2, a, Math.PI, DIECUT.fuse, DIECUT.damage, 'hit', i); // scaled by tier as it lands
      this.events.push({ type: 'castStart', index: i, id: 'dieCut', name: 'Die Cut' });
    } else if (this.rivetT <= 0 && move === 'punch') {
      // Punch Line: marching rows of punches out from Oskel.
      this.rivetT = PUNCH.every;
      const plate = this.telegraphs.find((t) => t.alive && t.kind === 'soak' && t.owner === -3);
      let a: number;
      // With a plate open, it sits midway between two rows, so its taker is safe.
      if (plate) a = datan2(plate.y - e.y, plate.x - e.x) + Math.PI / PUNCH.rows;
      else {
        const up: number[] = [];
        for (let k = 0; k < this.heroes.length; k++) if (this.heroPlayer(k).hp > 0) up.push(k);
        const q = this.heroPlayer(up.length ? up[this.rng.int(up.length)] : 0);
        a = datan2(q.y - e.y, q.x - e.x);
      }
      for (let row = 0; row < PUNCH.rows; row++) {
        const s = (row * 2 * Math.PI) / PUNCH.rows;
        for (let n = 0; n < PUNCH.n; n++) {
          const d = PUNCH.gap * (n + 0.5);
          const x = e.x + dcos(a + s) * d, y = e.y + dsin(a + s) * d;
          if (x * x + y * y > sq(ARENA - PUNCH.r * 0.5)) break;
          this.addTelegraph('circle', x, y, PUNCH.r + PUNCH.grow * n, 0, 0, PUNCH.first + PUNCH.step * n, PUNCH.damage, 'hit', i); // scaled by tier as it lands
        }
      }
      this.events.push({ type: 'castStart', index: i, id: 'punchLine', name: 'Punch Line' });
    } else if (this.rivetT <= 0) {
      this.rivetT = OSKEL.rivetEvery * pace;
      // STAMP_FURY Rivet Cross (60%): four more rivets round each one, in a cross; step out on a slant.
      const cross = fury && this.furyStep >= 2;
      for (let k = 0; k < this.heroes.length; k++) {
        const q = this.heroPlayer(k);
        if (q.hp <= 0) continue;
        this.addTelegraph('circle', q.x, q.y, OSKEL.rivetRadius, 0, 0, OSKEL.rivetFuse, OSKEL.rivet, 'hit', i);
        if (cross) for (let n = 0; n < 4; n++) {
          const c = { x: q.x + dcos((n * Math.PI) / 2) * STAMP_FURY.crossD, y: q.y + dsin((n * Math.PI) / 2) * STAMP_FURY.crossD };
          this.artMark('stamp', this.addTelegraph('circle', c.x, c.y, STAMP_FURY.crossR, 0, 0, OSKEL.rivetFuse, OSKEL.rivet, 'hit', i));
        }
      }
      this.events.push({ type: 'castStart', index: i, id: 'rivets', name: 'Rivets' });
    }
    if (e.castId || e.stunT > 0) return;
    if (this.stampT <= 0) {
      this.stampT = OSKEL.stampEvery * pace;
      this.stampTarget = this.targetOf(i, 0);
      this.startCast(i, 'stamp', 'Stamp', OSKEL.stampCast, false);
      // STAMP_FURY Through Stamp (40%): the blow goes on past the tank, a row of red circles out to the wall behind them.
      if (fury && this.furyStep >= 3) {
        const S = STAMP_FURY;
        const q = this.heroPlayer(this.stampTarget);
        const a = datan2(q.y - e.y, q.x - e.x);
        const d0 = dhypot(q.x - e.x, q.y - e.y) + S.throughFrom;
        for (let d = d0; d < d0 + ARENA * 2; d += S.throughStep) {
          const x = e.x + dcos(a) * d, y = e.y + dsin(a) * d;
          if (dhypot(x, y) > this.arenaR - S.throughR * 0.5) break;
          this.artMark('stamp', this.addTelegraph('circle', x, y, S.throughR, 0, 0, OSKEL.stampCast, S.throughDamage, 'hit', i));
        }
      }
    }
  }

  /**
   * STAMP_FURY (epic bosses step 5): at each of BOSS_FURY.at Cousin Stamp Cracks (reels BOSS_FURY.crack s and takes
   * double, as the Kiln Mother does) and gets furious: 5% faster, his Downstroke, Rivets and Stamp come 10% sooner, and one
   * new move of his own: Afterstroke at 80% (each Downstroke rings out round its plate as it lands), Rivet Cross at 60%
   * (each Rivet comes with four more in a cross), Through Stamp at 40% (his Stamp goes on past the tank to the wall) and
   * Platen Drop at 20% (two rows of press plates drop right across the floor, one through a hero).
   */
  private stampFuryCheck(i: number): void {
    const e = this.enemies[i];
    const F = BOSS_FURY, S = STAMP_FURY;
    while (this.furyStep < F.at.length && e.hp <= e.maxHp * F.at[this.furyStep]) {
      this.furyStep++;
      const step = this.furyStep;
      if (e.castId) this.cancelCast(i);
      this.furyCrackUntil = this.time + F.crack;
      // His Stamp doesn't land on top of him getting up.
      this.stampT = Math.max(this.stampT, F.crack + S.after + 1);
      this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'kmCrack', name: 'Cracked' });
      this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'kmFury', name: S.names[step - 1] });
      // (His Fury clock waits while he reels, so `after` counts from the end of the Crack.)
      if (step === 4) this.csClock.platen = S.after;
    }
  }

  /** STAMP_FURY, every tick of his fight: his Fury moves. True while he reels (his Downstroke, Rivets and Stamp wait). */
  private runStampFury(i: number, dt: number): boolean {
    if (this.time < this.furyCrackUntil) return true;
    const e = this.enemies[i];
    const S = STAMP_FURY;
    if (this.furyStep < 4 || e.stunT > 0) return false;
    // Platen Drop (20%): two rows of plates right across the floor, square to the line from him to a hero: one row through
    // the hero, one between them and him. Step off the rows, into the gap or past them. It runs through his casts.
    const c = this.csClock;
    c.platen -= dt;
    if (c.platen > 0) return false;
    c.platen = S.platenEvery * this.furyPace();
    const up: number[] = [];
    for (let k = 0; k < this.heroes.length; k++) if (this.heroPlayer(k).hp > 0) up.push(k);
    if (!up.length) return false;
    const q = this.heroPlayer(up[c.n++ % up.length]);
    const a = datan2(q.y - e.y, q.x - e.x);
    const ux = dcos(a), uy = dsin(a), vx = -uy, vy = ux;
    for (const back of [0, S.platenGap]) {
      const ox = q.x - ux * back, oy = q.y - uy * back;
      for (let s = -ARENA * 2; s <= ARENA * 2; s += S.platenStep) {
        const x = ox + vx * s, y = oy + vy * s;
        if (dhypot(x, y) > this.arenaR - S.platenR * 0.5) continue;
        this.artMark('stamp', this.addTelegraph('circle', x, y, S.platenR, 0, 0, S.platenShow, S.platenDamage, 'hit', i));
      }
    }
    this.events.push({ type: 'castStart', index: i, id: 'csPlaten', name: 'Platen Drop' });
    return false;
  }

  /**
   * OSKELV2 (design, oskel-v2.md): the stages, and from stage 2 the press bed. The belt carries every hero, every foe but
   * Oskel, and the Downstroke plate `belt` a second along `osDir` (`belt3` in stage 3, which stops flipping). The crush line
   * is the downstream `arc` of the arena's rim, `depth` deep: a hero on it takes `crush` of max health and is pushed `push`
   * upstream, and a normal foe on it dies.
   */
  private oskelStages(dt: number, e: Enemy): void {
    const f = e.hp / e.maxHp;
    if (this.osStage === 1 && f <= OSKELV2.stage2) {
      this.osStage = 2;
      this.bossPhase = 2;
      this.events.push({ type: 'phase', phase: 2 });
    }
    if (this.osStage === 2 && f <= OSKELV2.stage3) {
      this.osStage = 3;
      this.bossPhase = 3;
      this.osFlipT = -1; // it keeps the way it had
      this.events.push({ type: 'phase', phase: 3 });
    }
    if (this.osStage < 2) return;
    if (this.osFlipT >= 0) {
      this.osFlipT -= dt;
      if (this.osFlipT <= 0) { this.osDir = (this.osDir + Math.PI) % (2 * Math.PI); this.osFlipT = -1; }
    }
    const v = (this.osStage === 3 ? OSKELV2.belt3 : OSKELV2.belt) * dt;
    const cx = dcos(this.osDir), cy = dsin(this.osDir);
    for (let k = 0; k < this.heroes.length; k++) {
      const q = this.heroPlayer(k);
      if (q.hp <= 0 || (q.swallowT ?? 0) > 0) continue;
      q.x += cx * v; q.y += cy * v;
      this.clampArena(q, PLAYER_RADIUS);
    }
    for (const o of this.enemies) {
      if (!o.alive || o.kind === 'oskel') continue;
      o.x += cx * v; o.y += cy * v;
      this.clampArena(o, o.def.radius);
    }
    if (OSKELV2.plateRides) for (const t of this.telegraphs) if (t.alive && t.kind === 'soak' && t.owner === -3) { t.x += cx * v; t.y += cy * v; this.clampArena(t, t.r + 10); }
    // The crush line.
    const at = this.acting;
    for (let k = 0; k < this.heroes.length; k++) {
      const q = this.heroPlayer(k);
      if (q.hp <= 0 || !this.onCrushLine(q.x, q.y, PLAYER_RADIUS)) continue;
      this.use(k);
      this.hurtPlayer(q.maxHp * OSKELV2.crush, -1, true, 'the crush line');
      // Far enough upstream that the belt takes at least pushSecs to carry a hero standing still back onto the line
      // (QA, 25 Nov: in stage 3 the belt carried them back within ~1 s). Stage 2 keeps `push`, which already gives that.
      const along = q.x * cx + q.y * cy;
      const back = along - (this.arenaR - OSKELV2.depth - PLAYER_RADIUS - OSKELV2.pushSecs * (this.osStage === 3 ? OSKELV2.belt3 : OSKELV2.belt));
      const push = Math.max(OSKELV2.push, back);
      q.x -= cx * push; q.y -= cy * push;
      this.clampArena(q, PLAYER_RADIUS);
      this.events.push({ type: 'slam', x: q.x, y: q.y, r: 50, source: 'crush' });
      this.osCrushHits++;
    }
    this.use(at);
    for (let j = 0; j < this.enemies.length; j++) {
      const o = this.enemies[j];
      if (o.alive && o.def.rank === 'normal' && this.onCrushLine(o.x, o.y, o.def.radius)) { o.hp = 0; this.killEnemy(j); }
    }
  }

  /** OSKELV2: whether a body at (x, y) of radius r touches the crush line (the downstream arc of the rim). */
  onCrushLine(x: number, y: number, r: number): boolean {
    if (this.osStage < 2) return false;
    if (dhypot(x, y) + r < this.arenaR - OSKELV2.depth) return false;
    let d = datan2(y, x) - this.osDir;
    d = datan2(dsin(d), dcos(d));
    return Math.abs(d) <= OSKELV2.arc / 2;
  }

  /**
   * A Downstroke lands: who is under it, who counts, and the crush on any Pressed hero.
   * Returns the heroes who took it (stood under it without being Pressed); none means it was missed.
   */
  private resolveDownstroke(t: Telegraph): number[] {
    const at = this.acting;
    const took: number[] = [];
    // STAMP_FURY Afterstroke (80%): the plate's blow rings out round it; whoever stands under it is safe, anyone near isn't.
    const b = this.bossIndex >= 0 ? this.enemies[this.bossIndex] : undefined;
    if (b && b.alive && b.kind === 'oskel' && this.furyOn(b) && this.furyStep >= 1) {
      const S = STAMP_FURY;
      // The plate has just gone out (alive false): hold its pool slot while the rings are placed, or the first ring
      // reuses it and the plate's own miss and soak event read the ring's numbers (found in batch 6 step 5).
      t.alive = true;
      for (let n = 0; n < S.afterN; n++) {
        const a = (n * 2 * Math.PI) / S.afterN;
        this.artMark('stamp', this.addTelegraph('circle', t.x + dcos(a) * S.afterD, t.y + dsin(a) * S.afterD, S.afterR, 0, 0, S.afterShow, S.afterDamage, 'hit', this.bossIndex));
      }
      t.alive = false;
      this.events.push({ type: 'castStart', index: this.bossIndex, id: 'csAfter', name: 'Afterstroke' });
    }
    for (let k = 0; k < this.heroes.length; k++) {
      const q = this.heroPlayer(k);
      if (q.hp <= 0 || dist2(q.x, q.y, t.x, t.y) > sq(t.r + PLAYER_RADIUS)) continue;
      if ((q.pressedT ?? 0) > 0) {
        this.use(k);
        this.hurtPlayer(q.maxHp * OSKEL.crush, -1, true, 'a second Downstroke');
        this.events.push({ type: 'slam', x: q.x, y: q.y, r: 50, source: 'crush' });
      } else {
        took.push(k);
        // The Pressman's Apron (batch 7): taking a Downstroke heals its wearer.
        this.use(k);
        if (this.hasMythic('pressTurn')) this.healPlayer(q.maxHp * this.treasureNum('pressTurn'));
        q.pressedT = OSKEL.pressed;
        q.downTookAt = this.time;
        q.turnOwed = false;
        q.turnMissN = 0;
      }
    }
    // DOWN_TURNS: nobody took it, so the next plate is that hero's turn again, and harder if missed (DOWN_TURNS.owedMult).
    const turn = t.turn ?? -1;
    if (!took.length && turn >= 0 && turn < this.heroes.length) {
      const q = this.heroPlayer(turn);
      q.turnOwed = true;
      q.turnMissN = (q.turnMissN ?? 0) + 1;
    }
    this.use(at);
    return took;
  }

  /**
   * DOWN_TURNS: whose turn this Downstroke is. The hero who took one longest ago (never first, then the nearest to the
   * plate), from the heroes who aren't Pressed, leaving the tank on Oskel unless nobody else can go. A downed hero keeps
   * their turn (DOWN_TURNS.downed): bots run to pick them up, and the plate is missed if they don't make it. -1 if nobody can.
   */
  downstrokeTurn(x: number, y: number): number {
    let best = -1;
    let bt = Infinity;
    let bd = Infinity;
    for (let pass = 0; pass < 2 && best < 0; pass++) {
      for (let k = 0; k < this.heroes.length; k++) {
        const q = this.heroPlayer(k);
        if ((q.pressedT ?? 0) > 0) continue;
        if (q.hp <= 0 && (!DOWN_TURNS.downed || this.revivesLeft <= 0)) continue;
        if (pass === 0 && this.heroes.length > 1 && this.isTank(k)) continue;
        // A hero who let their last turn go by is called again first.
        const at = q.turnOwed && DOWN_TURNS.owed ? -2e9 : q.downTookAt ?? -1e9;
        const d = dist2(q.x, q.y, x, y);
        if (at < bt || (at === bt && d < bd)) { bt = at; bd = d; best = k; }
      }
    }
    return best;
  }

  /** The heroes standing in a gold circle as it lands (the Downstroke has its own rule). */
  private soakers(t: Telegraph): number[] {
    if (t.owner === -3) return this.resolveDownstroke(t);
    const out: number[] = [];
    for (let k = 0; k < this.heroes.length; k++) {
      const q = this.heroPlayer(k);
      if (q.hp > 0 && dist2(q.x, q.y, t.x, t.y) <= sq(t.r + PLAYER_RADIUS)) out.push(k);
    }
    return out;
  }

  /** FILL_LEAD: a real hero among those who filled a gold circle rallies the Fill bots. */
  private rallySoak(took: number[]): void {
    const k = took.find((h) => this.leads(h));
    if (k !== undefined) this.rally(k, 'circle');
  }

  /** Relay (verb set): a soaker with 2 pieces deals more damage for a while; with 3, so does the nearest ally. */
  private relaySoak(took: number[]): void {
    const at = this.acting;
    for (const k of took) {
      this.use(k);
      // The Vent-Keeper's Ring (batch 7): filling a gold circle shields its wearer.
      if (this.hasMythic('ventWard')) {
        const w = this.player;
        w.ward = Math.min(w.maxHp * 0.2, w.ward + w.maxHp * this.treasureNum('ventWard'));
      }
      const n = this.setCount('relay');
      if (n < 2) continue;
      const q = this.player;
      q.relayT = SET_TUNING.rlTime;
      if (n < 3) continue;
      let best = -1;
      let bd = Infinity;
      for (let j = 0; j < this.heroes.length; j++) {
        const o = this.heroPlayer(j);
        if (j === k || o.hp <= 0) continue;
        const d = dist2(o.x, o.y, q.x, q.y);
        if (d < bd) { bd = d; best = j; }
      }
      if (best >= 0) this.heroPlayer(best).relayT = SET_TUNING.rlTime;
    }
    this.use(at);
  }

  // ---------------------------------------------------------------- the raid

  /**
   * Grandmother Slag's clocks. Phase 1 The Ladle: Ladle Pour on the tank, Slagling adds.
   * Phase 2 The Pour: molten lanes and a steady party burn. Phase 3 Last Ember: soak vents
   * and Cinder Marks. Ladle Burn ticks the whole fight. Last Ember ends it at `hardEnrage`.
   */
  /** Phase 16 U1: Grandmother Slag's version in effect now: her echo while one is on, else her own. */
  private slagMove(): string {
    return this.echoLive && this.bossEcho ? this.bossEcho : this.bossVariant;
  }

  private slagClock(dt: number): void {
    if (this.bossIndex < 0) return;
    const i = this.bossIndex;
    const e = this.enemies[i];
    if (!e || !e.alive || e.kind !== 'grandmotherSlag') return;
    const frac = e.hp / e.maxHp;
    const phase = frac > SLAG.phase2 ? 1 : frac > SLAG.phase3 ? 2 : 3;
    if (phase > this.bossPhase) {
      this.bossPhase = phase;
      this.events.push({ type: 'phase', phase });
      if (phase === 2 && this.bossVariant === 'brim') {
        // The Brimming: the pit fills, and cooling islands rise, each due to sink at a different time.
        this.islands = [];
        for (let k = 0; k < BRIM.count; k++) this.islands.push(this.placeIsland(e, this.islandN++, BRIM.life * (k + 1) / BRIM.count));
        this.events.push({ type: 'castStart', index: i, id: 'brimming', name: 'The Brimming' });
      }
      if (phase === 2 && this.bossVariant === 'flow') { this.flowStage = 0; this.flowT = OVERFLOW.first; }
      if (phase === 3) { this.islands = []; if (this.flowStage) this.events.push({ type: 'overflow', stage: 'ebb' }); this.flowStage = 0; this.echoLive = false; }
    }
    // Phase 16 U1: from `RAID_ECHO.slag` health in phase 2, her echo takes her own version's place `SLAG_ECHO.on` s at a time.
    if (phase === 2 && this.bossEcho && frac <= RAID_ECHO.slag) {
      this.echoT -= dt;
      if (this.echoT <= 0) {
        this.echoLive = !this.echoLive;
        this.echoT = this.echoLive ? SLAG_ECHO.on : SLAG_ECHO.off;
        if (this.echoLive) this.events.push({ type: 'echo', id: this.bossEcho });
        // Clear what was running, then start the version that runs now.
        this.islands = [];
        if (this.flowStage) this.events.push({ type: 'overflow', stage: 'ebb' });
        this.flowStage = 0;
        const now = this.slagMove();
        if (now === 'brim') {
          for (let k = 0; k < BRIM.count; k++) this.islands.push(this.placeIsland(e, this.islandN++, BRIM.life * (k + 1) / BRIM.count));
          this.events.push({ type: 'castStart', index: i, id: 'brimming', name: 'The Brimming' });
        }
        if (now === 'flow') this.flowT = OVERFLOW.first;
      }
    }
    const move = this.slagMove();
    if (phase === 2 && move === 'flow') {
      // The Overflow: warn, rise from the rim, burn anyone far from her, ebb.
      this.flowT -= dt;
      if (this.flowT <= 0) {
        if (this.flowStage === 0) { this.flowStage = 1; this.flowT += OVERFLOW.warn; this.events.push({ type: 'overflow', stage: 'warn' }); }
        else if (this.flowStage === 1) { this.flowStage = 2; this.flowT += OVERFLOW.last; this.flowTickT = 0; this.events.push({ type: 'overflow', stage: 'rise' }); }
        else { this.flowStage = 0; this.flowT += OVERFLOW.every - OVERFLOW.warn - OVERFLOW.last; this.events.push({ type: 'overflow', stage: 'ebb' }); }
      }
      if (this.flowStage === 2) {
        this.flowTickT -= dt;
        if (this.flowTickT <= 0) {
          this.flowTickT += OVERFLOW.tick;
          const back = this.acting;
          this.eachHero(() => {
            if (dist2(this.player.x, this.player.y, e.x, e.y) > sq(OVERFLOW.safeR)) this.hurtPlayer(this.player.maxHp * OVERFLOW.burn, i, true, undefined, 'Rising slag');
          });
          this.use(back);
        }
      }
    }
    if (this.islands.length) {
      // An island that sinks is replaced by a new one elsewhere.
      for (let k = 0; k < this.islands.length; k++) {
        this.islands[k].t -= dt;
        if (this.islands[k].t <= 0) this.islands[k] = this.placeIsland(e, this.islandN++, BRIM.life);
      }
    }
    // Ladle Burn: once a second, every hero burns for their stacks.
    const at = this.acting;
    this.raidBurnT -= dt;
    if (this.raidBurnT <= 0) {
      this.raidBurnT += 1;
      for (let k = 0; k < this.heroes.length; k++) {
        this.use(k);
        const p = this.player;
        // The Ladle Rag (batch 7): Ladle Burn burns its wearer less.
        const rag = this.hasMythic('ladleCool') ? 1 - this.treasureNum('ladleCool') : 1;
        if ((p.slag ?? 0) > 0 && p.hp > 0) this.hurtPlayer(p.maxHp * SLAG.burnTick * (p.slag ?? 0) * rag, -1, true, 'Ladle Burn');
      }
      this.use(at);
    }
    for (let k = 0; k < this.heroes.length; k++) {
      const q = this.heroPlayer(k);
      if ((q.sunderT ?? 0) > 0) q.sunderT = Math.max(0, (q.sunderT ?? 0) - dt);
    }
    if (phase === 2) {
      this.heatT -= dt;
      if (this.heatT <= 0) {
        this.heatT += SLAG.heatEvery;
        // The Brimming: off an island the slag burns harder, and on one it doesn't burn at all.
        const brim = move === 'brim';
        this.eachHero(() => {
          const share = brim ? (this.onIsland(this.player.x, this.player.y) ? 0 : BRIM.heat) : move === 'flow' ? OVERFLOW.heat : SLAG.heat;
          if (share > 0) this.hurtPlayer(this.player.maxHp * share, i, true, undefined, 'Rising slag');
        });
        this.use(at);
      }
    }
    if (phase === 1) {
      this.addsT -= dt;
      if (this.addsT <= 0) {
        this.addsT = SLAG.addsEvery;
        for (let k = 0; k < SLAG.adds; k++) {
          const a = (k / SLAG.adds) * Math.PI * 2 + this.time;
          const c = { x: e.x + dcos(a) * 260, y: e.y + dsin(a) * 260 };
          this.clampArena(c, 20);
          this.spawn('slagling', c.x, c.y);
        }
      }
    }
    if (phase === 3) {
      this.raidVentT -= dt;
      this.marksT -= dt;
    }
    // Batch 17 step 3: her vents and Cinder Marks wait for any gold circle, the Full Ladle's ring (TOGETHER) too. Marks used
    // to start with the ring up, asking the party to gather and to spread at once, and felled whoever had gathered.
    const goldUp = this.telegraphs.some((t) => t.alive && t.kind === 'soak');
    if (phase === 3 && this.raidVentT <= 0 && !goldUp) {
      this.raidVentT = SLAG.ventEvery;
      const tgt = this.heroPlayer(this.targetOf(i, 0));
      const a = datan2(tgt.y - e.y, tgt.x - e.x) + Math.PI / 2;
      for (const sgn of [1, -1]) {
        const c = { x: e.x + dcos(a) * SLAG.ventDist * sgn, y: e.y + dsin(a) * SLAG.ventDist * sgn };
        this.clampArena(c, SLAG.ventRadius + 10);
        this.addTelegraph('circle', c.x, c.y, SLAG.ventRadius, 0, 0, SLAG.ventFuse, SLAG.ventBlast, 'soak', -2);
      }
      this.events.push({ type: 'castStart', index: i, id: 'crucibleVents', name: 'Crucible Vents' });
    }
    if (e.castId || e.stunT > 0) return;
    if (!this.lastEmberCast && this.time - e.spawnedAt >= SLAG.hardEnrage) {
      this.lastEmberCast = true;
      if (!this.bossEnraged) {
        this.bossEnraged = true;
        this.events.push({ type: 'bossEnrage' });
      }
      this.startCast(i, 'lastEmber', 'Last Ember', SLAG.lastEmberCast, false);
      return;
    }
    this.ladleT -= dt;
    this.pourT -= dt;
    if (this.ladleT <= 0) {
      this.ladleT = phase === 1 ? SLAG.ladleEvery : SLAG.ladleLate;
      this.ladleTarget = this.targetOf(i, 0);
      this.startCast(i, 'ladlePour', 'Ladle Pour', SLAG.ladleCast, false);
    } else if (phase === 2 && this.pourT <= 0 && (move === 'brim' || move === 'flow')) {
      // The Brimming: she churns the pit on the Pour's timer and cast, with no lanes. It keeps the Pour's
      // pause on the tank (skills' W7 trace: without it an Anvil Slagbinder tank won 4 of 32).
      this.pourT = SLAG.pourEvery;
      this.startCast(i, 'churn', 'Churn', SLAG.pourCast, false);
    } else if (phase === 2 && this.pourT <= 0) {
      this.pourT = SLAG.pourEvery;
      const tgt = this.heroPlayer(this.targetOf(i, 0));
      const base = datan2(tgt.y - e.y, tgt.x - e.x);
      this.startCast(i, 'pour', 'The Pour', SLAG.pourCast, false);
      for (let k = 0; k < SLAG.pourLanes; k++) {
        // One lane at the target, the rest spread round her, turning each pour.
        const ang = base + (k * Math.PI * 2) / SLAG.pourLanes;
        this.addTelegraph('cone', e.x, e.y, SLAG.pourRange, ang, (SLAG.pourArc * Math.PI) / 180, SLAG.pourCast, SLAG.pourDamage, 'hit', i);
      }
    } else if (phase === 3 && this.marksT <= 0 && !goldUp && this.raidVentT > YSMERET.scatterCast + 0.5) {
      this.marksT = SLAG.marksEvery;
      // Cinder Marks work as Ysmeret's Scatter Embers (finishCast 'scatter'): spread out.
      this.startCast(i, 'scatter', 'Cinder Marks', YSMERET.scatterCast, false);
    }
  }

  /**
   * The Furnace Regent's clocks (raid 4, the Flue). Phases 1 and 2: Decrees land on non-tank heroes
   * (one at a time, then two). A Decree burns its holder and anyone close; touch an ally who can
   * take it to pass it on (the passer is Spent for a while), and after `decreePasses` passes it
   * fades. Left too long, or on a fallen hero, it bursts on the whole party. Phase 2 adds Ash Fall.
   * Phase 3 (Abdication): no more Decrees, a growing party-wide burn. Last Word at `hardEnrage`.
   */
  private regentClock(dt: number): void {
    if (this.bossIndex < 0) return;
    const i = this.bossIndex;
    const e = this.enemies[i];
    if (!e || !e.alive || e.kind !== 'regent') {
      this.regentDecree = [];
      return;
    }
    const frac = e.hp / e.maxHp;
    const phase = frac > REGENT.phase2 ? 1 : frac > REGENT.phase3 ? 2 : 3;
    if (phase > this.bossPhase) {
      this.bossPhase = phase;
      this.events.push({ type: 'phase', phase });
      if (phase === 3) this.regentDecree = []; // Abdication: the Decrees lapse
    }
    const at = this.acting;
    this.tickDecrees(dt, i);
    if (phase === 3) {
      this.officeT -= dt;
      if (this.officeT <= 0) {
        this.officeT += REGENT.officeEvery;
        this.officePulses++;
        const share = REGENT.officeDamage * (1 + REGENT.officeGrow * (this.officePulses - 1));
        this.eachHero(() => this.hurtPlayer(this.player.maxHp * share, i, true, undefined, 'Abdication'));
        this.events.push({ type: 'officePulse', n: this.officePulses });
      }
    }
    this.use(at);
    if (e.castId || e.stunT > 0) return;
    if (!this.lastEmberCast && this.time - e.spawnedAt >= REGENT.hardEnrage) {
      this.lastEmberCast = true;
      if (!this.bossEnraged) {
        this.bossEnraged = true;
        this.events.push({ type: 'bossEnrage' });
      }
      this.startCast(i, 'lastWord', 'Last Word', REGENT.lastWordCast, false);
      return;
    }
    if (phase < 3) {
      this.decreeT -= dt;
      if (this.decreeT <= 0) {
        this.decreeT = REGENT.decreeEvery;
        for (let n = 0; n < (phase === 2 ? 2 : 1); n++) this.landDecree();
      }
    }
    if (this.summonsT > 0) {
      this.summonsT -= dt;
      if (this.summonsT <= 0) {
        // The Summons lands: everyone not before the throne (within SUMMONS.radius of him) is struck.
        this.summonsT = 0;
        const at = this.acting;
        this.eachHero(() => {
          if (dist2(this.player.x, this.player.y, e.x, e.y) > sq(SUMMONS.radius + PLAYER_RADIUS * 0.5)) this.hurtPlayer(SUMMONS.damage * this.tierDamage, i);
        });
        this.use(at);
        this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'summons', name: 'Summons' });
        this.events.push({ type: 'slam', x: e.x, y: e.y, r: SUMMONS.radius });
      }
    }
    if (phase === 2) {
      this.ashT -= dt;
      if (this.ashT <= 0) {
        this.ashT = REGENT.ashEvery;
        // Phase 16 U1: from `RAID_ECHO.regent` health, every other one is his echo's (the first one is).
        let move: string = this.bossVariant;
        if (this.bossEcho && e.hp <= e.maxHp * RAID_ECHO.regent) {
          if (this.echoNext) { move = this.bossEcho; this.events.push({ type: 'echo', id: this.bossEcho }); }
          this.echoNext = !this.echoNext;
        }
        if (move === 'tithe') {
          // Phase 15 Y3: he demands a Tithe instead of the ash: a gold circle away from him that needs at least TITHE.need heroes.
          const a = this.rng.next() * Math.PI * 2;
          let x = e.x + dcos(a) * TITHE.dist, y = e.y + dsin(a) * TITHE.dist;
          const lim = ARENA - TITHE.r - 20, m = dhypot(x, y);
          if (m > lim) { x *= lim / m; y *= lim / m; }
          this.addTelegraph('circle', x, y, TITHE.r, 0, 0, TITHE.fuse, 0, 'soak', -5);
          this.events.push({ type: 'castStart', index: i, id: 'tithe', name: 'Tithe' });
          return;
        }
        if (move === 'court') {
          // Phase 12 W3: as the ash falls he calls a Summons: step out of your circle, then come before him.
          this.summonsT = SUMMONS.warn;
          this.events.push({ type: 'castStart', index: i, id: 'summons', name: 'Summons' });
        }
        // Scaled by tier as it lands (it was scaled twice before; ashDamage now carries the old tier 11 factor).
        const dmg = REGENT.ashDamage;
        for (let k = 0; k < this.heroes.length; k++) {
          const q = this.heroPlayer(k);
          if (q.hp <= 0) continue;
          // Batch 16 step 5zzc: named, so the big-hit float and "Felled by" say Ash Fall (it drew with no cast, so had no name).
          const t = this.addTelegraph('circle', q.x, q.y, REGENT.ashRadius, 0, 0, REGENT.ashCast, dmg, 'hit', i);
          if (t) t.blow = 'Ash Fall';
        }
      }
    }
  }

  /**
   * True when hero `k` can be given a Decree: up, not Spent, not already holding one. The Regent
   * never lands one on a tank, but a tank can take one passed by hand (`pass`).
   */
  canHoldDecree(k: number, pass = false): boolean {
    const q = this.heroPlayer(k);
    if (q.hp <= 0 || (!pass && this.isTank(k)) || (q.spentT ?? 0) > 0) return false;
    return !this.regentDecree.some((d) => d.hero === k);
  }

  /** A Decree lands on a hero who can hold one (seeded pick), if anyone can. */
  private landDecree(): void {
    const ok: number[] = [];
    for (let k = 0; k < this.heroes.length; k++) if (this.canHoldDecree(k)) ok.push(k);
    if (ok.length === 0) return;
    const k = ok[this.rng.int(ok.length)];
    this.regentDecree.push({ hero: k, t: REGENT.decreeTime, passes: 0, held: 0 });
    this.events.push({ type: 'decree', hero: k });
  }

  /** Burns, passes and bursts for every live Decree. */
  private tickDecrees(dt: number, boss: number): void {
    for (let n = this.regentDecree.length - 1; n >= 0; n--) {
      const d = this.regentDecree[n];
      d.t -= dt;
      d.held += dt;
      const h = this.heroPlayer(d.hero);
      if (h.hp <= 0 || d.t <= 0) {
        // It bursts: on a fallen holder, or when time runs out.
        this.regentDecree.splice(n, 1);
        const share = REGENT.decreeBurst;
        this.eachHero(() => this.hurtPlayer(this.player.maxHp * share, boss, true, undefined, 'Decree'));
        this.events.push({ type: 'decreeBurst', hero: d.hero });
        continue;
      }
      // The seal burns its holder, and anyone standing close (Handover 2: less on the holder's seal).
      this.use(d.hero);
      const burn = this.setCount('handover') >= 2 ? 1 - SET_TUNING.hoCut * this.treasureNum('handover') : 1;
      for (let k = 0; k < this.heroes.length; k++) {
        const q = this.heroPlayer(k);
        if (q.hp <= 0) continue;
        const near = k !== d.hero && dist2(q.x, q.y, h.x, h.y) <= REGENT.scorchRadius * REGENT.scorchRadius;
        if (k !== d.hero && !near) continue;
        this.use(k);
        this.hurtPlayer(this.player.maxHp * (k === d.hero ? REGENT.decreeTick : REGENT.scorchTick) * burn * dt, boss, true, undefined, 'Decree');
      }
      if (d.held < REGENT.settle) continue;
      // Pass it on: touch an ally who can take it.
      let to = -1;
      let best = REGENT.passRange * REGENT.passRange;
      for (let k = 0; k < this.heroes.length; k++) {
        if (k === d.hero || !this.canHoldDecree(k, true)) continue;
        const q = this.heroPlayer(k);
        const dd = dist2(q.x, q.y, h.x, h.y);
        if (dd <= best) { best = dd; to = k; }
      }
      if (to < 0) continue;
      const from = d.hero;
      h.spentT = REGENT.spentTime;
      // The Sweep's Ring (batch 7): passing a Decree on heals its wearer.
      const was = this.acting;
      this.use(from);
      if (this.hasMythic('decreeRelief')) this.healPlayer(h.maxHp * this.treasureNum('decreeRelief'));
      this.use(was);
      d.passes++;
      // In Edict (two at once) each Decree fades after one pass, so two can keep moving among three non-tanks.
      const done = d.passes >= (this.bossPhase === 2 ? REGENT.edictPasses : REGENT.decreePasses);
      this.events.push({ type: 'decreePassed', from, hero: to, done });
      if (done) this.regentDecree.splice(n, 1);
      else { d.hero = to; d.t = REGENT.decreeTime; d.held = 0; }
    }
  }

  /**
   * The Cinder Colossus's clocks (raid 3, the Smeltery). He turns toward the hero he is
   * fighting at `turnRate`; his front is plated (`colossusSide`). Slag Sweep: a cone in front.
   * Phase 2 Wheel: he turns on the non-tank who hurt him most and sweeps there. Phase 3
   * Meltdown: the plate cracks and a growing party-wide burn pulses. Pour Out at `hardEnrage`.
   */
  private colossusClock(dt: number): void {
    if (this.bossIndex < 0) return;
    const i = this.bossIndex;
    const e = this.enemies[i];
    if (!e || !e.alive || e.kind !== 'colossus') return;
    const frac = e.hp / e.maxHp;
    const phase = frac > COLO.phase2 ? 1 : frac > COLO.phase3 ? 2 : 3;
    if (phase > this.bossPhase) {
      this.bossPhase = phase;
      this.events.push({ type: 'phase', phase });
    }
    const keep = dexp(-dt / COLO.wheelWindow);
    for (let k = 0; k < this.colDmg.length; k++) this.colDmg[k] *= keep;
    if (phase === 3) {
      this.meltT -= dt;
      if (this.meltT <= 0) {
        this.meltT += COLO.meltEvery;
        this.meltPulses++;
        const share = COLO.meltDamage * (1 + COLO.meltGrow * (this.meltPulses - 1));
        const at = this.acting;
        this.eachHero(() => this.hurtPlayer(this.player.maxHp * share, i, true, undefined, 'Meltdown'));
        this.use(at);
        this.events.push({ type: 'meltPulse', n: this.meltPulses });
      }
    }
    if (this.millT > 0) {
      // Millstone: he grinds round, and slag pours off him onto any non-tank not at his back.
      this.millT -= dt;
      this.colFacing = angleDiff(this.colFacing + this.millDir * MILL.turn * dt, 0);
      this.millTickT -= dt;
      if (this.millTickT <= 0) {
        this.millTickT += MILL.tick;
        const at = this.acting;
        for (let k = 0; k < this.heroes.length; k++) {
          const q = this.heroPlayer(k);
          if (q.hp <= 0 || this.isTank(k)) continue;
          const d = dhypot(q.x - e.x, q.y - e.y);
          if (d > e.def.radius + MILL.range + PLAYER_RADIUS) continue;
          if (Math.abs(angleDiff(datan2(q.y - e.y, q.x - e.x), this.colFacing)) > MILL.arc) continue;
          this.use(k);
          this.hurtPlayer(q.maxHp * MILL.damage, i, true, undefined, 'Millstone');
        }
        this.use(at);
      }
      if (this.millT <= 0) {
        this.millT = 0;
        this.events.push({ type: 'millstone', stage: 'end', dir: this.millDir });
      }
    }
    // He turns toward the hero he is fighting, but slowly, and not while he casts or grinds.
    if (!e.castId && this.millT <= 0) {
      const t = this.heroPlayer(this.targetOf(i, 0));
      const want = datan2(t.y - e.y, t.x - e.x);
      const diff = angleDiff(want, this.colFacing);
      const step = COLO.turnRate * dt;
      this.colFacing = angleDiff(this.colFacing + Math.max(-step, Math.min(step, diff)), 0);
    }
    if (e.castId || e.stunT > 0) return;
    if (!this.lastEmberCast && this.time - e.spawnedAt >= COLO.hardEnrage) {
      this.lastEmberCast = true;
      if (!this.bossEnraged) {
        this.bossEnraged = true;
        this.events.push({ type: 'bossEnrage' });
      }
      this.startCast(i, 'pourOut', 'Pour Out', COLO.pourOutCast, false);
      return;
    }
    if (this.millT > 0) return;
    this.sweepT -= dt;
    if (phase === 2) this.wheelT -= dt;
    if (phase === 2 && this.wheelT <= 0) {
      this.wheelT = COLO.wheelEvery;
      // Phase 16 U1: from `RAID_ECHO.colossus` health, every other one is his echo's (the first one is).
      let move: string = this.bossVariant;
      if (this.bossEcho && e.hp <= e.maxHp * RAID_ECHO.colossus) {
        if (this.echoNext) { move = this.bossEcho; this.events.push({ type: 'echo', id: this.bossEcho }); }
        this.echoNext = !this.echoNext;
      }
      if (move === 'shift') this.startCast(i, 'plateShift', 'Plate Shift', COLO.wheelCast, false);
      else if (move === 'mill') this.startCast(i, 'millstone', 'Millstone', COLO.wheelCast, false);
      else this.startCast(i, 'wheel', 'Wheel', COLO.wheelCast, false);
    } else if (phase < 3 && this.sweepT <= 0) {
      this.sweepT = COLO.sweepEvery;
      this.slagSweep(i);
    }
  }

  /** Slag Sweep: a telegraphed cone straight out of his front. */
  private slagSweep(i: number): void {
    const e = this.enemies[i];
    this.startCast(i, 'slagSweep', 'Slag Sweep', COLO.sweepCast, false);
    this.addTelegraph('cone', e.x, e.y, COLO.sweepRange, this.colFacing, (COLO.sweepArc * Math.PI) / 180, COLO.sweepCast, COLO.sweepDamage, 'hit', i);
  }

  /** The Colossus's damage taken from a hero at (x, y): plated in front, open behind. */
  /** True when (x, y) is in the Colossus's back arc, the same arc that takes COLO.backMult. Meltdown doesn't change where his back is. */
  /** Phase 16 U2: whether the Lampeye at `e` can see (x, y): no standing pillar crosses the line between them. */
  lampeyeSees(e: Enemy, x: number, y: number): boolean {
    const dx = x - e.x, dy = y - e.y, L2 = dx * dx + dy * dy || 1;
    // Too close for it to focus: a hero right under the eye is out of its gaze.
    if (L2 < sq(e.def.radius + LAMPEYE.under)) return false;
    // H3b: on a Halls map walls block its gaze, as pillars do.
    if (this.hallsOn && !clearWalk(this.halls!, e.x, e.y, x, y)) return false;
    for (const c of this.pillars) {
      if (c.cracked) continue;
      const k = Math.max(0, Math.min(1, ((c.x - e.x) * dx + (c.y - e.y) * dy) / L2));
      if (dist2(e.x + dx * k, e.y + dy * k, c.x, c.y) < c.r * c.r) return false;
    }
    return true;
  }

  /** Phase 16 U2: whether this fight has an Ashwall in it (cheap, so damage checks skip the rest otherwise). */
  ashwallUp(): boolean {
    return this.encounterDef.spawns.some((s) => s.kind === 'ashwall');
  }

  /** The foe Ashwall `i` guards: the nearest living foe that isn't an Ashwall or a boss, within `guardRange`; -1 for none. */
  ashwallWard(i: number): number {
    const a = this.enemies[i];
    let best = -1, bd = sq(ASHWALL.guardRange);
    for (let j = 0; j < this.enemies.length; j++) {
      const o = this.enemies[j];
      if (j === i || !o.alive || o.kind === 'ashwall' || o.def.rank === 'boss') continue;
      const d = dist2(a.x, a.y, o.x, o.y);
      if (d < bd) { bd = d; best = j; }
    }
    return best;
  }

  /**
   * Phase 16 U2: the damage multiplier foe `i` takes from a hero at (x, y) because of Ashwalls. An Ashwall's
   * shield faces `aux`. Hit from inside its front arc, the Ashwall takes `front`, and any foe within
   * `shelterR` behind it (inside `shelterArc` of its back) takes `sheltered`. From its side or back, nothing.
   */
  ashwallTaken(i: number, x: number, y: number): number {
    const e = this.enemies[i];
    if (e.def.rank === 'boss') return 1;
    let m = 1;
    for (let k = 0; k < this.enemies.length; k++) {
      const a = this.enemies[k];
      if (!a.alive || a.kind !== 'ashwall') continue;
      if (Math.abs(angleDiff(datan2(y - a.y, x - a.x), a.aux)) >= ASHWALL.frontArc) continue;
      if (k === i) { m = Math.min(m, ASHWALL.front); continue; }
      if (dist2(a.x, a.y, e.x, e.y) > sq(ASHWALL.shelterR)) continue;
      if (Math.abs(angleDiff(datan2(e.y - a.y, e.x - a.x), a.aux + Math.PI)) < ASHWALL.shelterArc) m = Math.min(m, ASHWALL.sheltered);
    }
    return m;
  }

  /** Backstab: turn foe `e` toward the way it moved last tick, or toward hero `p` when it stood still. */
  private turnFoe(e: Enemy, p: Player, dt: number): void {
    const mx = e.x - e.px, my = e.y - e.py;
    const want = mx * mx + my * my > 0.25 ? datan2(my, mx) : datan2(p.y - e.y, p.x - e.x);
    if (e.face === undefined) { e.face = want; return; }
    const d = angleDiff(want, e.face);
    const step = (e.def.rank === 'boss' ? BACKSTAB.bossTurn : BACKSTAB.turn) * dt;
    e.face += Math.abs(d) <= step ? d : Math.sign(d) * step;
  }

  /** Backstab: hero `p` stands behind foe `e` (outside its front arc). */
  behindFoe(e: Enemy, p: Player = this.player): boolean {
    if (e.face === undefined || e.def.stationary) return false;
    return Math.abs(angleDiff(datan2(p.y - e.y, p.x - e.x), e.face)) > BACKSTAB.front;
  }

  behindColossus(e: Enemy, x: number, y: number): boolean {
    return Math.abs(angleDiff(datan2(y - e.y, x - e.x), this.colFacing + this.colPlate)) >= COLO.backArc;
  }

  colossusSide(e: Enemy, x: number, y: number): number {
    const off = Math.abs(angleDiff(datan2(y - e.y, x - e.x), this.colFacing + this.colPlate));
    return off <= COLO.frontArc ? COLO.frontMult : off >= COLO.backArc ? COLO.backMult : 1;
  }

  /**
   * Old Vorhulm's clocks (raid 2, the Hoard). Phase 1 Gorge: an interruptible heal. Phase 2
   * Swallow: a hero goes inside and the Craw appears; break it to free them. Phase 3 Ember
   * Feast: spilled embers he eats unless the heroes grab them first. Last Meal at `hardEnrage`.
   */
  private coalClock(dt: number): void {
    if (this.bossIndex < 0) return;
    const i = this.bossIndex;
    const e = this.enemies[i];
    if (!e || !e.alive || e.kind !== 'vorhulm') {
      this.releaseSwallowed(false);
      return;
    }
    const frac = e.hp / e.maxHp;
    const phase = frac > COAL.phase2 ? 1 : frac > COAL.phase3 ? 2 : 3;
    if (phase > this.bossPhase) {
      this.bossPhase = phase;
      this.events.push({ type: 'phase', phase });
    }
    const at = this.acting;
    // The swallowed hero digests; when the time runs out they are downed.
    if (this.swallowed >= 0) {
      const q = this.heroPlayer(this.swallowed);
      q.swallowT = Math.max(0, (q.swallowT ?? 0) - dt);
      // The drain can't kill: only the clock running out Digests them, so the check is how fast the party breaks the Craw.
      q.hp = Math.max(1, q.hp - q.maxHp * COAL.swallowTick * dt);
      if (q.swallowT <= 0) this.releaseSwallowed(true);
    }
    // Spilled embers: a hero who walks over one takes it; he inhales the ones left too long.
    for (let k = this.coalEmbers.length - 1; k >= 0; k--) {
      const m = this.coalEmbers[k];
      m.t -= dt;
      let taken = false;
      for (let h = 0; h < this.heroes.length && !taken; h++) {
        const q = this.heroPlayer(h);
        if (q.hp > 0 && !((q.swallowT ?? 0) > 0) && dist2(q.x, q.y, m.x, m.y) <= COAL.emberPick * COAL.emberPick) taken = true;
      }
      if (taken) {
        this.coalEmbers.splice(k, 1);
        this.events.push({ type: 'emberTaken', x: m.x, y: m.y });
      } else if (m.t <= 0 || dist2(e.x, e.y, m.x, m.y) <= sq(e.def.radius + 10)) {
        this.coalEmbers.splice(k, 1);
        this.feedVorhulm(m.x, m.y);
      }
    }
    if (phase === 3) {
      this.spillT -= dt;
      if (this.spillT <= 0 && this.inhaleStage === 0) {
        this.spillT = COAL.spillEvery;
        // Phase 16 U1: in his last phase every other one is his echo's (the first one is).
        let move: string = this.bossVariant;
        if (this.bossEcho && e.hp <= e.maxHp * RAID_ECHO.vorhulm) {
          if (this.echoNext) { move = this.bossEcho; this.events.push({ type: 'echo', id: this.bossEcho }); }
          this.echoNext = !this.echoNext;
        }
        if (move === 'inhale') {
          // Inhale: warn, then draw everyone in; anyone at his mouth is bitten.
          this.inhaleStage = 1;
          this.inhaleT = INHALE.warn;
          this.events.push({ type: 'castStart', index: i, id: 'inhale', name: 'Inhale' });
          this.events.push({ type: 'inhale', stage: 'warn' });
        } else if (move === 'bank') {
          // Banked Coals: hot coals settle in a ring round him; a hero standing on one as it lands smothers it.
          for (let k = 0; k < BANK.count; k++) {
            const n = this.bankN++;
            const a = n * 2.39996 + (this.seed & 7) * 0.785;
            const r = n % 2 === 0 ? BANK.near : BANK.far;
            const c = { x: e.x + dcos(a) * r, y: e.y + dsin(a) * r };
            this.clampArena(c, BANK.radius + 10);
            // owner -4: a Banked Coal (no blast if missed: he eats it instead).
            this.addTelegraph('circle', c.x, c.y, BANK.radius, 0, 0, BANK.fuse, 0, 'soak', -4);
          }
          this.events.push({ type: 'castStart', index: i, id: 'bankedCoals', name: 'Banked Coals' });
        } else {
          for (let k = 0; k < COAL.spillN; k++) {
            const a = this.rng.range(0, Math.PI * 2);
            const r = this.rng.range(COAL.spillMin, COAL.spillMax);
            const c = { x: e.x + dcos(a) * r, y: e.y + dsin(a) * r };
            this.clampArena(c, 30);
            this.coalEmbers.push({ x: c.x, y: c.y, t: COAL.emberLife });
          }
          this.events.push({ type: 'castStart', index: i, id: 'emberSpill', name: 'Ember Spill' });
        }
      } else if (this.inhaleStage > 0) {
        this.inhaleT -= dt;
        if (this.inhaleT <= 0 && this.inhaleStage === 1) {
          this.inhaleStage = 2;
          this.inhaleT += INHALE.time;
          this.inhaleTickT = INHALE.tick;
          this.events.push({ type: 'inhale', stage: 'draw' });
        } else if (this.inhaleT <= 0) {
          this.inhaleStage = 0;
          this.events.push({ type: 'inhale', stage: 'end' });
        }
      }
      if (this.inhaleStage === 2) {
        const mouth = e.def.radius + INHALE.bite;
        this.inhaleTickT -= dt;
        const bite = this.inhaleTickT <= 0;
        if (bite) this.inhaleTickT += INHALE.tick;
        for (let k = 0; k < this.heroes.length; k++) {
          const q = this.heroPlayer(k);
          if (q.hp <= 0 || (q.swallowT ?? 0) > 0) continue;
          const dx = e.x - q.x, dy = e.y - q.y, d = dhypot(dx, dy) || 1;
          if (!this.anchored(q)) {
            const step = Math.min(Math.max(0, d - e.def.radius - PLAYER_RADIUS), INHALE.pull * CLASSES[this.heroes[k].cls].speed * dt);
            q.x += (dx / d) * step;
            q.y += (dy / d) * step;
          }
          if (bite && d <= mouth + PLAYER_RADIUS) {
            this.use(k);
            this.hurtPlayer(q.maxHp * INHALE.damage, i, true, undefined, 'Inhale');
            this.events.push({ type: 'slam', x: q.x, y: q.y, r: 40 });
          }
        }
        this.use(at);
      }
    }
    if (phase >= 2 && this.swallowed < 0) this.swallowT -= dt;
    this.use(at);
    // His Gorge clock keeps running through a Chomp, so the Chomps don't push his Gorges back.
    if (e.castId === 'coalChomp') this.gorgeT -= dt;
    if (e.castId || e.stunT > 0) return;
    if (!this.lastEmberCast && this.time - e.spawnedAt >= COAL.hardEnrage) {
      this.lastEmberCast = true;
      if (!this.bossEnraged) {
        this.bossEnraged = true;
        this.events.push({ type: 'bossEnrage' });
      }
      this.startCast(i, 'lastMeal', 'Last Meal', COAL.lastMealCast, false);
      return;
    }
    this.gorgeT -= dt;
    if (phase >= 2 && this.swallowT <= 0 && this.swallowed < 0) {
      this.swallowT = COAL.swallowEvery;
      this.swallow(i);
    } else if (this.gorgeT <= 0) {
      this.gorgeT = COAL.gorgeEvery;
      this.startCast(i, 'coalGorge', 'Gorge', COAL.gorgeCast, true);
    } else if ((this.chompT -= dt) <= 0 && this.inhaleStage === 0) {
      // CP4 (melee answers): his blow on the tank, warned by a cast, in place of his touch.
      this.chompT = COAL.chompEvery;
      this.chompTarget = this.targetOf(i, 0);
      this.startCast(i, 'coalChomp', 'Chomp', COAL.chompCast, false);
    }
  }

  /**
   * Swallow: he gulps down the living non-tank hero who has dealt the most damage this run, and the Craw
   * appears. (It used to be the furthest hero, which made the check how much health the ranged hero had.)
   */
  private swallow(i: number): void {
    const e = this.enemies[i];
    let pick = -1;
    let most = -1;
    for (let k = 0; k < this.heroes.length; k++) {
      const q = this.heroPlayer(k);
      if (q.hp <= 0 || this.isTank(k)) continue;
      const d = k === this.acting ? this.damageDealt : this.heroes[k].damageDealt;
      if (d > most) { most = d; pick = k; }
    }
    if (pick < 0) return;
    const q = this.heroPlayer(pick);
    q.swallowT = COAL.swallowTime;
    this.swallowed = pick;
    // The Craw bulges on his far side from the hero he is fighting.
    const tgt = this.heroPlayer(this.targetOf(i, 0));
    const a = datan2(e.y - tgt.y, e.x - tgt.x);
    const c = { x: e.x + dcos(a) * COAL.crawDist, y: e.y + dsin(a) * COAL.crawDist };
    this.clampArena(c, 30);
    this.crawIndex = this.spawn('craw', c.x, c.y);
    this.events.push({ type: 'castStart', index: i, id: 'swallow', name: 'Swallow' });
    this.events.push({ type: 'swallowed', hero: pick });
  }

  /** The Craw broke: he spits the swallowed hero out beside it, with a moment's shield. */
  private crawBroken(): void {
    // Crawsplitter (3): the hero who broke it and the hero it frees both hit harder for a while.
    if (this.swallowed >= 0 && this.setCount('crawsplitter') >= 3) {
      this.player.freedT = SET_TUNING.csTime;
      this.heroPlayer(this.swallowed).freedT = SET_TUNING.csTime;
    }
    this.crawIndex = -1;
    this.releaseSwallowed(false);
  }

  /**
   * Lets the swallowed hero out. `digested`: the time ran out, so they come out downed.
   * Any Craw still standing goes too.
   */
  private releaseSwallowed(digested: boolean): void {
    if (this.swallowed < 0) return;
    const k = this.swallowed;
    const q = this.heroPlayer(k);
    q.swallowT = 0;
    this.swallowed = -1;
    const b = this.bossIndex >= 0 ? this.enemies[this.bossIndex] : undefined;
    const craw = this.crawIndex >= 0 ? this.enemies[this.crawIndex] : undefined;
    const out = craw?.alive ? craw : b;
    if (out) {
      const a = b ? datan2(out.y - b.y, out.x - b.x) : 0;
      q.x = q.px = out.x + dcos(a) * 60;
      q.y = q.py = out.y + dsin(a) * 60;
      this.clampArena(q, PLAYER_RADIUS);
    }
    if (craw?.alive && craw.kind === 'craw') this.despawn(this.crawIndex);
    this.crawIndex = -1;
    if (digested) {
      this.noteHurt(q, Math.max(0, q.hp), ENEMIES.craw.name, '');
      q.hp = 0;
      this.events.push({ type: 'digested', hero: k });
    } else {
      q.hp = Math.max(1, q.hp);
      q.shieldT = Math.max(q.shieldT, COAL.spitShield);
      // Uncle Glut's Swallowed Ring (batch 7): spat out, its wearer heals.
      const was = this.acting;
      this.use(k);
      if (this.hasMythic('crawExit')) this.healPlayer(q.maxHp * this.treasureNum('crawExit'));
      this.use(was);
      this.events.push({ type: 'spatOut', hero: k });
    }
  }

  /** A swallowed hero stays inside the boss: pinned to his middle, doing nothing. */
  private holdSwallowed(): void {
    const b = this.bossIndex >= 0 ? this.enemies[this.bossIndex] : undefined;
    if (!b) return;
    this.player.x = this.player.px = b.x;
    this.player.y = this.player.py = b.y;
  }

  /** ONDRELV2: the stage changes, the slag's burn, and the last heat's bursts. */
  private ondrelStages(dt: number, i: number, e: Enemy): void {
    const f = e.hp / e.maxHp;
    if (this.ondrelStage === 1 && f <= ONDRELV2.stage2) {
      this.ondrelStage = 2;
      this.bossPhase = 2;
      this.events.push({ type: 'phase', phase: 2 });
    }
    if (this.ondrelStage === 2 && f <= ONDRELV2.stage3) {
      // He slams: every patch glows, then bursts and is gone. No more slag after this.
      this.ondrelStage = 3;
      this.bossPhase = 3;
      this.events.push({ type: 'phase', phase: 3 });
      for (const a of this.slagPatches) {
        a.glow = ONDRELV2.glow;
        this.addTelegraph('circle', a.x, a.y, ONDRELV2.burstR, 0, 0, ONDRELV2.glow, ONDRELV2.burst, 'hit', i); // scaled by tier as it lands
      }
    }
    const at = this.acting;
    for (const a of this.slagPatches) {
      if (a.glow === 0) {
        a.tick -= dt;
        if (a.tick <= 0) {
          a.tick += ONDRELV2.tick;
          for (let k = 0; k < this.heroes.length; k++) {
            this.use(k);
            const p = this.player;
            if (p.hp > 0 && dist2(p.x, p.y, a.x, a.y) <= sq(ONDRELV2.r + PLAYER_RADIUS * 0.5)) this.hurtPlayer(p.maxHp * ONDRELV2.burn, i, true, undefined, 'Burning slag');
          }
        }
      } else if ((a.glow -= dt) <= 0) a.glow = -1;
    }
    this.use(at);
    if (this.slagPatches.some((a) => a.glow < 0)) {
      for (const a of this.slagPatches) if (a.glow < 0) this.events.push({ type: 'slam', x: a.x, y: a.y, r: ONDRELV2.burstR, source: 'slagBurst' });
      this.slagPatches = this.slagPatches.filter((a) => a.glow >= 0);
    }
  }

  /** ONDRELV2 stage 2: a slag patch at (x, y); past the cap the oldest cools. */
  private leaveSlag(x: number, y: number): void {
    this.slagPatches.push({ x, y, tick: ONDRELV2.tick, glow: 0 });
    // IRON_FURY Slow Cooling (60%): more of it stays before the oldest cools.
    const b = this.bossIndex >= 0 ? this.enemies[this.bossIndex] : undefined;
    const cap = b && b.kind === 'ondrel' && this.furyOn(b) && this.furyStep >= 2 ? IRON_FURY.slagCap : ONDRELV2.cap;
    while (this.slagPatches.length > cap) this.slagPatches.shift();
  }

  /** ONDRELV2: is (x, y) in a burning slag patch, with `pad` to spare? */
  inSlag(x: number, y: number, pad = 0): boolean {
    for (const a of this.slagPatches) if (a.glow === 0 && dist2(x, y, a.x, a.y) <= sq(ONDRELV2.r + pad)) return true;
    return false;
  }

  /**
   * IRON_FURY (epic bosses step 5): at each of BOSS_FURY.at the Iron Uncle Cracks (reels BOSS_FURY.crack s and takes
   * double, as the Kiln Mother does) and gets furious: 5% faster, his Anvilfall, Sweep and Choir come 10% sooner, and one
   * new move of his own: Second Fall at 80% (every Anvilfall comes down again on the same spot, shown), Slow Cooling at
   * 60% (his Sweep slops slag where it lands, and more slag stays), Hammer Run at 40% (he charges the farthest hero
   * along a shown line) and Forge Fury at 20% (an anvil drops at a hero's feet every few seconds, hero by hero).
   */
  private uncleFuryCheck(i: number): void {
    const e = this.enemies[i];
    const F = BOSS_FURY, I = IRON_FURY;
    while (this.furyStep < F.at.length && e.hp <= e.maxHp * F.at[this.furyStep]) {
      this.furyStep++;
      const step = this.furyStep;
      if (e.castId) this.cancelCast(i);
      this.iuClock.runAt = 0;
      this.furyCrackUntil = this.time + F.crack;
      // An Anvilfall doesn't land on top of him getting up.
      this.anvilT = Math.max(this.anvilT, F.crack + I.after + 1);
      this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'kmCrack', name: 'Cracked' });
      this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'kmFury', name: I.names[step - 1] });
      if (step === 3) this.iuClock.run = F.crack + I.after;
      if (step === 4) this.iuClock.forge = F.crack + I.after;
    }
  }

  /** IRON_FURY, every tick of his fight: his Fury moves. True while he reels. */
  private runUncleFury(i: number, dt: number): boolean {
    const e = this.enemies[i];
    const I = IRON_FURY;
    const c = this.iuClock;
    // Slow Cooling: the Sweep's slag lands with it.
    if (c.slagAt > 0 && this.time >= c.slagAt) {
      c.slagAt = 0;
      if (this.ondrelStage === 2) this.leaveSlag(c.slagX, c.slagY);
    }
    // Hammer Run: he lands where the hero stood when he picked them.
    if (c.runAt > 0 && this.time >= c.runAt) {
      c.runAt = 0;
      // The Run's cast ends as he lands (his other telegraphs stay).
      if (e.castId === 'iuRun') { e.castId = ''; e.castName = ''; e.castT = 0; }
      e.x = e.px = c.runX;
      e.y = e.py = c.runY;
      this.events.push({ type: 'slam', x: e.x, y: e.y, r: I.runLand });
    }
    if (this.time < this.furyCrackUntil) return true;
    const step = this.furyStep;
    if (step < 1 || e.stunT > 0) return false;
    const pace = this.furyPace();
    // Forge Fury (20%): an anvil at one hero's feet every forgeEvery s, the next hero each time. It runs through his casts.
    if (step >= 4) {
      c.forge -= dt;
      if (c.forge <= 0) {
        c.forge = I.forgeEvery;
        const n = this.heroes.length;
        for (let t = 0; t < n; t++) {
          const k = (c.forgeK + t) % n;
          const q = this.heroPlayer(k);
          if (q.hp <= 0) continue;
          this.artMark('anvil', this.addTelegraph('circle', q.x, q.y, I.forgeR, 0, 0, I.forgeShow, I.forgeDamage, 'hit', i));
          c.forgeK = (k + 1) % n;
          break;
        }
      }
    }
    // Hammer Run (40%): a shown line from him to the farthest hero; he charges along it and lands where they stood.
    // Its clock runs through his casts; when it's up he waits for the cast in hand to end.
    if (step >= 3 && c.runAt === 0) {
      c.run -= dt;
      if (c.run <= 0 && !e.castId) {
        c.run = I.runEvery * pace;
        let far = -1, best = -1;
        for (let k = 0; k < this.heroes.length; k++) {
          const q = this.heroPlayer(k);
          if (q.hp <= 0) continue;
          const d = dist2(q.x, q.y, e.x, e.y);
          if (d > best) { best = d; far = k; }
        }
        if (far >= 0) {
          const q = this.heroPlayer(far);
          const d = Math.max(1, dhypot(q.x - e.x, q.y - e.y));
          const a = datan2(q.y - e.y, q.x - e.x);
          this.artMark('run', this.addTelegraph('cone', e.x, e.y, d + I.runPast, a, 2 * datan(I.runWidth / d), I.runCast, I.runDamage, 'hit', i));
          c.runAt = this.time + I.runCast;
          c.runX = q.x; c.runY = q.y;
          this.startCast(i, 'iuRun', 'Hammer Run', I.runCast, false);
          return false;
        }
      }
    }
    return false;
  }

  /** Ondrel's clocks run during casts too: Anvilfall, Choir of Iron, Slag Grip ticks, Sundered. */
  private ondrelClock(dt: number): void {
    if (this.bossIndex < 0) return;
    const i = this.bossIndex;
    const e = this.enemies[i];
    if (!e || !e.alive || e.kind !== 'ondrel') return;
    if (this.ondrelStage > 0) this.ondrelStages(dt, i, e);
    const late = this.time - e.spawnedAt > ONDREL.enrageAfter;
    if (late && !this.bossEnraged) {
      this.bossEnraged = true;
      this.events.push({ type: 'bossEnrage' });
    }
    if (this.gripT > 0) this.gripT -= dt;
    this.anvilT -= dt;
    this.choirT -= dt;
    // IRON_FURY: his Crack and Fury steps every 20% of his health. While he reels, nothing new starts.
    const fury = this.furyOn(e);
    const reel = fury && this.runUncleFury(i, dt);
    const pace = fury ? this.furyPace() : 1;
    // RESTLESS Iron Hook: the chain line lands even while he reels (it was shown before).
    if (this.iuClock.hookAt > 0 && this.time >= this.iuClock.hookAt) this.uncleHookLand(i);
    if (!reel && RESTLESS.moves[e.kind]) this.runRestless(i, dt);
    if (!reel && !e.castId && e.stunT <= 0) {
      if (this.anvilT <= 0) {
        this.anvilT = (late ? ONDREL.anvilEnraged : ONDREL.anvilEvery) * pace;
        this.anvilTarget = this.targetOf(i, 0);
        this.startCast(i, 'anvilfall', 'Anvilfall', ONDREL.anvilCast, false);
      } else if (this.choirT <= 0) {
        // ONDRELV2 stage 3: his version's move comes on the enraged timer.
        this.choirT = (late ? ONDREL.choirEvery / 2 : this.ondrelStage === 3 ? ONDREL.choirEvery * ONDRELV2.lastChoir : ONDREL.choirEvery) * pace;
        // Phase 16 U1: from `GROUP_ECHO.below` health, every other one is his echo's (the first one is).
        let move: string = this.bossVariant;
        if (this.bossEcho && e.hp <= e.maxHp * GROUP_ECHO.below) {
          if (this.echoNext) { move = this.bossEcho; this.events.push({ type: 'echo', id: this.bossEcho }); }
          this.echoNext = !this.echoNext;
        }
        if (move === 'load') this.startCast(i, 'ironload', 'Ironload', ONDREL.choirCast, false);
        else if (move === 'home') { if (this.homeStage === 0) this.startCast(i, 'homeward', 'Homeward Hammer', ONDREL.choirCast, false); }
        else this.startCast(i, 'choir', 'Choir of Iron', ONDREL.choirCast, false);
      }
    }
    // The Homeward Hammer: once it has landed, it flies straight back to his hand.
    if (this.homeStage > 0) {
      this.homeT -= dt;
      if (this.homeT <= 0 && this.homeStage === 1) {
        // It lands ringing: every hero loses a share of health, like a lighter Choir.
        const at = this.acting;
        const ring = HOMEWARD.ring + ONDREL.choirGrow * (this.choirN - 1);
        if (ring > 0) this.eachHero(() => this.hurtPlayer(this.player.maxHp * ring, i, true, undefined, 'Homeward Hammer'));
        this.use(at);
        const d = Math.max(1, dhypot(e.x - this.homeX, e.y - this.homeY));
        const ang = datan2(e.y - this.homeY, e.x - this.homeX);
        const dmg = HOMEWARD.backDamage * (1 + HOMEWARD.grow * (this.choirN - 1));
        this.addTelegraph('cone', this.homeX, this.homeY, d, ang, 2 * datan(HOMEWARD.width / d), HOMEWARD.back, dmg, 'hit', i); // scaled by tier as it lands
        this.homeStage = 2;
        this.homeT = HOMEWARD.back;
        this.events.push({ type: 'homeward', stage: 'back', x: this.homeX, y: this.homeY });
      } else if (this.homeT <= 0 && this.homeStage === 2) {
        this.homeStage = 0;
        this.homeT = 0;
      }
    }
    // Ironload: when it lands, its weight is shared by every hero standing with the marked one.
    if (this.loadHero >= 0) {
      this.loadT -= dt;
      const m = this.heroPlayer(this.loadHero);
      if (!m || m.hp <= 0) { this.loadHero = -1; this.loadT = 0; }
      else if (this.loadT <= 0) {
        const at = this.acting;
        const near: number[] = [];
        for (let k = 0; k < this.heroes.length; k++) {
          const q = this.heroPlayer(k);
          if (q.hp > 0 && dist2(q.x, q.y, m.x, m.y) <= sq(IRONLOAD.radius)) near.push(k);
        }
        const share = (IRONLOAD.share + IRONLOAD.grow * this.choirN) / Math.max(1, near.length);
        this.choirN++;
        for (const k of near) { this.use(k); this.hurtPlayer(this.player.maxHp * share, i, true, undefined, 'Ironload'); }
        this.use(at);
        this.events.push({ type: 'slam', x: m.x, y: m.y, r: IRONLOAD.radius });
        this.loadHero = -1;
        this.loadT = 0;
      }
    }
    // Slag Grip burns once a second; Sundered fades.
    const at = this.acting;
    this.slagTickT -= dt;
    const tick = this.slagTickT <= 0;
    if (tick) this.slagTickT += 1;
    for (let k = 0; k < this.heroes.length; k++) {
      this.use(k);
      const p = this.player;
      if ((p.sunderT ?? 0) > 0) p.sunderT = (p.sunderT ?? 0) - dt;
      if (tick && (p.slag ?? 0) > 0 && p.hp > 0) this.hurtPlayer(p.maxHp * ONDREL.slagTick * (p.slag ?? 0), -1, true, 'Slag Grip');
    }
    this.use(at);
  }

  // ---------------------------------------------------------------- the Drowned Foundry

  /** Glass Wardens mirror, Ember Twins snap and rekindle, Sluice Crawlers bloom. */
  private runFoundryElite(i: number, dt: number): void {
    const e = this.enemies[i];
    const p = this.player;
    if (e.aux2 > 0) e.aux2 = Math.max(0, e.aux2 - dt);
    if (e.castId) {
      e.castT += dt;
      if (e.castT >= e.castDur) this.finishCast(i);
      return;
    }
    e.abilityT -= dt;
    if (e.abilityT > 0) return;
    if (like(e.kind) === 'glassWarden') {
      e.aux++;
      if (e.aux % 2 === 1 && e.aux2 <= 0 && this.partyStops(e)) {
        e.abilityT = 4.5;
        this.startCast(i, 'mirror', 'Mirror Ward', FOUNDRY.mirrorCast, true);
      } else if (dist2(p.x, p.y, e.x, e.y) < 220 * 220) {
        e.abilityT = 3.5;
        this.startCast(i, 'slam', 'Glass Shatter', 1.1, false);
        this.addTelegraph('circle', e.x, e.y, 105, 0, 0, 1.1, 22, 'hit', i);
      } else e.abilityT = 0.5;
    } else if (like(e.kind) === 'emberTwin') {
      if (dist2(p.x, p.y, e.x, e.y) < 170 * 170) {
        e.abilityT = 3 + this.rng.next();
        const ang = datan2(p.y - e.y, p.x - e.x);
        // Batch 15 step 9a (polish.md F1): 0.8 s (was 0.7).
        this.startCast(i, 'flare', 'Twin Flare', 0.8, false);
        this.addTelegraph('cone', e.x, e.y, 110, ang, (70 * Math.PI) / 180, 0.8, 14, 'hit', i);
      } else e.abilityT = 0.5;
    } else if (like(e.kind) === 'sluiceCrawler') {
      e.abilityT = FOUNDRY.bloomEvery;
      this.addTelegraph('circle', p.x, p.y, FOUNDRY.bloomRadius, 0, 0, FOUNDRY.bloomDelay, FOUNDRY.bloomDamage, 'bloom', -1, e.def.name);
    }
  }

  /** A twin fell: a living twin tries to Rekindle it. Quench it or kill the caster. */
  private twinFell(maxHp: number, kind: EnemyKind = 'emberTwin'): void {
    for (let j = 0; j < this.enemies.length; j++) {
      const o = this.enemies[j];
      if (o.alive && o.kind === kind && !o.castId) {
        o.rekindleHp = maxHp;
        this.startCast(j, 'rekindle', 'Rekindle', FOUNDRY.rekindleCast, true);
        return;
      }
    }
  }

  private startMaelra(): void {
    this.furyStart();
    this.bfClock = { gust: 0, flare: 0, flareN: 0, flareGap: 0, inhale: 0 };
    this.bfGust.at = 0;
    this.bfDraw = { t: 0, pull: 0 };
    this.temper = 0;
    this.temperT = this.temperEvery;
    this.undertowT = 10;
    this.ventT = FOUNDRY.ventEvery;
    this.waterT = 0;
    this.vents = [Math.PI / 2, (7 * Math.PI) / 6, (11 * Math.PI) / 6].map((a) => ({
      x: dcos(a) * FOUNDRY.ventRing, y: dsin(a) * FOUNDRY.ventRing, r: FOUNDRY.ventRadius,
    }));
  }

  /** Maelra, the Drowned Bellows: Temper stacks you boil off at vents, rising water, Undertow. */
  private runMaelra(i: number, dt: number): void {
    const e = this.enemies[i];
    const p = this.player;
    if (!this.bossEnraged && this.time - e.spawnedAt > FOUNDRY.enrageAfter) {
      this.bossEnraged = true;
      this.events.push({ type: 'bossEnrage' });
    }
    // BELLOWS_FURY: her Crack and Fury steps every 20% of her health. While she reels nothing of hers moves on.
    if (this.furyOn(e)) { if (this.runBellowsFury(i, dt)) return; }
    if (RESTLESS.moves[e.kind]) this.runRestless(i, dt);
    // RESTLESS Bellows Draw: while she draws, every hero is pulled toward her (walk out of her fire cone across it).
    if (this.bfDraw.t > 0) {
      this.bfDraw.t -= dt;
      this.eachHero(() => {
        const q = this.player;
        const d = dhypot(e.x - q.x, e.y - q.y);
        if (d < e.def.radius + PLAYER_RADIUS) return;
        const pull = Math.min(d - e.def.radius - PLAYER_RADIUS, this.bfDraw.pull * this.moveScale * dt);
        q.x += ((e.x - q.x) / d) * pull;
        q.y += ((e.y - q.y) / d) * pull;
        this.clampArena(q, PLAYER_RADIUS);
      });
    }
    const frac = e.hp / e.maxHp;
    const phase = frac > 0.6 ? 1 : frac > 0.25 ? 2 : 3;
    if (phase > this.bossPhase) {
      this.bossPhase = phase;
      this.events.push({ type: 'phase', phase });
    }
    // Phase 16 U1: in her last phase her echo comes and goes, `on` s at a time.
    if (phase >= 3 && this.bossEcho) {
      this.echoT -= dt;
      if (this.echoT <= 0) {
        this.echoLive = !this.echoLive;
        this.echoT = this.echoLive ? MAELRA_ECHO.on : MAELRA_ECHO.off;
        if (this.echoLive) {
          this.events.push({ type: 'echo', id: this.bossEcho });
          if (this.bossEcho === 'tide') this.sluiceT = 0;
        } else if (this.bossEcho === 'seal') {
          // The steam lets go: every vent is open again until the next echo.
          this.openVent = -1; this.nextVent = -1;
        }
      }
    }
    const has = (v: MaelraVariant) => versionLive(this, v);
    // Batch 3 step 4: her version shows from phase 1 (STAGE1_VERSIONS), a gentler form of her phase-2 signature.
    const early = phase >= 2 || this.stage1On();
    // Temper builds over time; dragging her through a vent boils it away.
    // Y3 Sealed Vents: with one vent open, her Temper builds `temperSlow` times slower.
    this.temperT -= dt / (early && has('seal') ? MAELRA_SEAL.temperSlow : 1);
    if (this.temperT <= 0) {
      this.temperT = this.temperEvery;
      if (this.temper < FOUNDRY.temperMax) this.temper++;
    }
    // Y3 Sealed Vents: one vent open at a time, the steam moving round.
    const sealed = early && has('seal') && this.vents.length > 1;
    if (sealed) {
      if (this.openVent < 0) {
        this.openVent = this.pickVent(-1, e);
        this.sealT = MAELRA_SEAL.every;
        this.events.push({ type: 'ventShift', stage: 'open', vent: this.openVent });
      }
      this.sealT -= dt;
      if (this.nextVent < 0 && this.sealT <= MAELRA_SEAL.warn) {
        this.nextVent = this.pickVent(this.openVent, e);
        this.events.push({ type: 'ventShift', stage: 'warn', vent: this.nextVent });
      }
      if (this.sealT <= 0) {
        this.openVent = this.nextVent >= 0 ? this.nextVent : this.pickVent(this.openVent, e);
        this.nextVent = -1;
        this.sealT = MAELRA_SEAL.every;
        this.events.push({ type: 'ventShift', stage: 'open', vent: this.openVent });
      }
    }
    if (this.temper > 0) {
      for (let vi = 0; vi < this.vents.length; vi++) {
        const v = this.vents[vi];
        if (sealed && vi !== this.openVent) continue;
        if (dist2(e.x, e.y, v.x, v.y) <= sq(v.r * (sealed ? MAELRA_SEAL.wide : 1) + e.def.radius * 0.5)) {
          // Boiling her Temper away vents cool water back at the hero: a heal for playing the verb.
          const heal = this.healPlayer(p.maxHp * FOUNDRY.ventHealPerStack * (this.heat === 'thickSteam' ? HEAT_TUNING.steamHeal : 1) * (sealed ? MAELRA_SEAL.healMult : 1) * this.temper);
          if (heal > 0) {
            this.events.push({ type: 'heal', x: p.x, y: p.y, amount: heal });
          }
          this.temper = 0;
          this.temperT = this.temperEvery;
          this.events.push({ type: 'explode', x: v.x, y: v.y, r: v.r + 20 });
          break;
        }
      }
    }
    // V8 Sluicetide (some runs): instead of rising, the water runs across the room and turns now and then.
    if (early && has('tide')) {
      this.sluiceT -= dt;
      if (this.sluiceT <= 0) {
        this.sluiceT = SLUICETIDE.turnEvery;
        let h = Math.imul(this.seed ^ 0x68e31da4, 0xb5297a4d) + Math.imul(++this.tideTurns, 0x1b56c4e9) >>> 0;
        h = Math.imul(h ^ (h >>> 13), 0x27d4eb2f) >>> 0;
        // Never straight back the way it came: a quarter turn either way, or onward at a slant.
        const turns = [Math.PI / 2, -Math.PI / 2, Math.PI / 4, -Math.PI / 4];
        this.tideAngle = this.tideTurns === 1 ? ((h >>> 8) % 360) * (Math.PI / 180) : this.tideAngle + turns[h % turns.length];
        this.events.push({ type: 'tideTurn', angle: this.tideAngle });
      }
      const ux = dcos(this.tideAngle), uy = dsin(this.tideAngle);
      const drift = SLUICETIDE.drift * (phase >= 2 ? 1 : STAGE1_VERSIONS.tideDrift);
      this.eachHero(() => {
        const q = this.player;
        q.x += ux * drift * dt;
        q.y += uy * drift * dt;
        this.clampArena(q, PLAYER_RADIUS);
      });
    }
    // Phase 2: the water rises and the arena shrinks. Batch 3 step 4: a Rising run's water creeps part of the way in during phase 1.
    const creep = phase === 1 && this.bossVariant === 'water' && this.stage1On() && this.waterT < STAGE1_VERSIONS.waterShare * FOUNDRY.waterTime;
    if ((phase >= 2 || creep) && this.bossVariant !== 'tide' && this.arenaR > FOUNDRY.waterMin) {
      this.waterT = phase >= 2 ? this.waterT + dt : Math.min(STAGE1_VERSIONS.waterShare * FOUNDRY.waterTime, this.waterT + dt);
      this.arenaR = Math.max(FOUNDRY.waterMin, ARENA - (ARENA - FOUNDRY.waterMin) * Math.min(1, this.waterT / FOUNDRY.waterTime));
      this.clampArena(p, PLAYER_RADIUS);
    }
    // Phase 3: vents erupt on their own.
    if (phase >= 3) {
      this.ventT -= dt;
      if (this.ventT <= 0) {
        this.ventT = FOUNDRY.ventEvery;
        for (const v of this.vents) this.addTelegraph('circle', v.x, v.y, v.r + 10, 0, 0, FOUNDRY.ventDelay, FOUNDRY.ventDamage, 'hit', -1, 'an erupting vent');
      }
    }
    if (e.castId) {
      e.castT += dt;
      if (e.castT >= e.castDur) this.finishCast(i);
      return;
    }
    if (phase >= 2) {
      this.undertowT -= dt;
      if (this.undertowT <= 0) {
        this.undertowT = FOUNDRY.undertowEvery;
        this.startCast(i, 'undertow', 'Undertow', FOUNDRY.undertowCast, true);
        return;
      }
    }
    e.abilityT -= dt;
    if (e.abilityT > 0) return;
    const mult = this.bossEnraged ? 2 : 1;
    e.abilityT = this.bossEnraged ? 1.6 : (phase === 3 ? 2.6 : 3.2) * (this.furyOn(e) ? this.furyPace() : 1);
    if (this.rng.int(2) === 0) {
      this.addTelegraph('circle', p.x, p.y, 110, 0, 0, 1.3, MAELRA_HITS.circle * mult, 'hit', -1, e.def.name);
    } else {
      const ang = datan2(p.y - e.y, p.x - e.x);
      // CP4: the cone is hers (owner i), as the Kiln Mother's Swipe is: a Bulwark can parry it, and a loss names her.
      this.addTelegraph('cone', e.x, e.y, 300, ang, (65 * Math.PI) / 180, 1.1, MAELRA_HITS.cone * mult, 'hit', i);
    }
  }

  /**
   * BELLOWS_FURY (epic bosses step 4): at each of BOSS_FURY.at the Dowager Bellows Cracks (reels BOSS_FURY.crack s and
   * takes double, as the Kiln Mother does) and gets furious: 5% faster, her basic attacks 10% sooner, and one new move
   * of her own: Gust at 80% (a cone that blows you back), Vents Flare at 60% (flares at your feet, one after another),
   * Twin Gust at 40% (her Gust blows front and back), Inhale at 20% (she draws everyone in, then blasts round her).
   */
  private bellowsFuryCheck(i: number): void {
    const e = this.enemies[i];
    const F = BOSS_FURY, B = BELLOWS_FURY;
    while (this.furyStep < F.at.length && e.hp <= e.maxHp * F.at[this.furyStep]) {
      this.furyStep++;
      const step = this.furyStep;
      // She reels: no walk and no new attack for `crack` s (not a stun), and every hit on her counts double.
      if (e.castId) this.cancelCast(i);
      this.bfGust.at = 0;
      this.bfClock.flareN = 0;
      this.furyCrackUntil = this.time + F.crack;
      e.abilityT = Math.max(e.abilityT, F.crack);
      this.undertowT = Math.max(this.undertowT, F.crack + B.after);
      this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'kmCrack', name: 'Cracked' });
      this.events.push({ type: 'castDone', x: e.x, y: e.y, id: 'kmFury', name: B.names[step - 1] });
      // The new move comes soon after she gets back up, so it reads as the step's.
      if (step === 1) this.bfClock.gust = F.crack + B.after;
      if (step === 2) this.bfClock.flare = F.crack + B.after;
      if (step === 3) this.bfClock.gust = Math.min(this.bfClock.gust, F.crack + B.after);
      if (step === 4) this.bfClock.inhale = F.crack + B.after;
    }
  }

  /** BELLOWS_FURY, every tick of her fight: her Fury moves. True while she reels (the rest of her fight waits). */
  private runBellowsFury(i: number, dt: number): boolean {
    const e = this.enemies[i];
    const B = BELLOWS_FURY;
    const step = this.furyStep;
    // A Gust lands: whoever stands in one of its cones (and isn't mid-roll) is blown back, away from her.
    if (this.bfGust.at > 0 && this.time >= this.bfGust.at) {
      const g = this.bfGust;
      g.at = 0;
      this.eachHero(() => {
        const q = this.player;
        if ((q.rollT ?? 0) > 0) return;
        const hit = g.angs.some((a) => this.insideFor({ shape: 'cone', x: g.x, y: g.y, r: B.gustReach, angle: a, arc: B.gustArc } as Telegraph, q));
        if (!hit) return;
        const d = dhypot(q.x - g.x, q.y - g.y) || 1;
        q.x += ((q.x - g.x) / d) * B.gustPush;
        q.y += ((q.y - g.y) / d) * B.gustPush;
        this.clampArena(q, PLAYER_RADIUS);
        this.events.push({ type: 'slam', x: q.x, y: q.y, r: 50 });
      });
    }
    if (this.time < this.furyCrackUntil) return true;
    // Vents Flare (60%): flares burst up at each hero's feet, `flareN` of them `flareGap` s apart, so standing still is out.
    if (step >= 2) {
      if (this.bfClock.flareN > 0) {
        this.bfClock.flareGap -= dt;
        if (this.bfClock.flareGap <= 0) {
          this.bfClock.flareN--;
          this.bfClock.flareGap = B.flareGap;
          this.eachHero(() => this.artMark('vent', this.addTelegraph('circle', this.player.x, this.player.y, B.flareR, 0, 0, B.flareShow, B.flareDamage, 'hit', i)));
        }
      } else {
        this.bfClock.flare -= dt;
        if (this.bfClock.flare <= 0) {
          this.bfClock.flare = B.flareEvery * this.furyPace();
          this.bfClock.flareN = B.flareN;
          this.bfClock.flareGap = 0;
        }
      }
    }
    // Inhale (20%): while she breathes in, everyone is drawn toward her (walk out against it), then a blast round her.
    if (e.castId === 'bfInhale') {
      this.eachHero(() => {
        const q = this.player;
        const d = dhypot(e.x - q.x, e.y - q.y);
        if (d < e.def.radius + PLAYER_RADIUS) return;
        const pull = Math.min(d - e.def.radius - PLAYER_RADIUS, B.inhalePull * this.moveScale * dt);
        q.x += ((e.x - q.x) / d) * pull;
        q.y += ((e.y - q.y) / d) * pull;
        this.clampArena(q, PLAYER_RADIUS);
      });
    }
    if (e.castId) return false;
    const p = this.player;
    if (step >= 4) {
      this.bfClock.inhale -= dt;
      if (this.bfClock.inhale <= 0) {
        this.bfClock.inhale = B.inhaleEvery;
        this.bfClock.gust = Math.max(this.bfClock.gust, B.inhaleCast + B.after);
        this.startCast(i, 'bfInhale', 'Inhale', B.inhaleCast, false);
        this.artMark('inhale', this.addTelegraph('circle', e.x, e.y, B.inhaleR, 0, 0, B.inhaleCast, B.inhaleDamage, 'hit', i));
        return false;
      }
    }
    if (step >= 1) {
      this.bfClock.gust -= dt;
      if (this.bfClock.gust <= 0) {
        this.bfClock.gust = B.gustEvery * this.furyPace();
        const a = datan2(p.y - e.y, p.x - e.x);
        // Twin Gust (40%): front and back, so behind her is no longer the safe side (her flanks are).
        const angs = step >= 3 ? [a, a + Math.PI] : [a];
        this.startCast(i, 'bfGust', step >= 3 ? 'Twin Gust' : 'Gust', B.gustShow, false);
        for (const g of angs) this.artMark('gust', this.addTelegraph('cone', e.x, e.y, B.gustReach, g, B.gustArc, B.gustShow, B.gustDamage, 'hit', i));
        this.bfGust = { at: this.time + B.gustShow, x: e.x, y: e.y, angs };
        e.abilityT = Math.max(e.abilityT, B.gustShow + 0.4);
      }
    }
    return false;
  }

  // ---------------------------------------------------------------- omens

  hasOmen(id: OmenId): boolean {
    return this.omens.includes(id);
  }

  /** A CP5 tier rule is on for this run (sim/content/tierrules.ts). */
  hasRule(id: TierRuleId): boolean {
    return this.rules.includes(id);
  }

  /** Per-tick Omens during a fight. */
  private runOmens(dt: number): void {
    this.ranksClosed = this.hasOmen('closeRanks') && !this.stress && this.enemies.some((e) => e.alive && e.def.rank !== 'normal' && e.def.rank !== 'boss');
    if (!this.hasOmen('volatileGround') || this.victory) return;
    this.volatileT += dt;
    // Never erupt while a soak circle is up: standing still in gold must stay safe.
    if (this.volatileT >= OMEN_TUNING.volatileEvery && !this.telegraphs.some((t) => t.alive && t.kind === 'soak')) {
      this.volatileT = 0;
      const p = this.player;
      this.addTelegraph('circle', p.x, p.y, OMEN_TUNING.volatileRadius, 0, 0, OMEN_TUNING.volatileDelay, OMEN_TUNING.volatileDamage, 'hit', -1, OMENS.volatileGround.name);
    }
  }

  /**
   * Twice Fired (an Omen, CP5): a red circle a foe cast (not a soak, a bloom, an Omen's own ring or a hazard) bursts
   * again at the same spot `twiceDelay` s after it lands, at `twiceDamage` of its damage. The second one is drawn like
   * any circle, so the warning rule holds, and it never fires a third time.
   */
  private twiceFired(t: Telegraph): void {
    if (!this.hasOmen('twiceFired') || this.stress || t.echo || t.kind !== 'hit' || t.shape !== 'circle' || t.owner < 0) return;
    const owner = this.enemies[t.owner];
    if (!owner?.alive) return;
    const before = this.telegraphs.find((q) => !q.alive);
    this.addTelegraph('circle', t.x, t.y, t.r, 0, 0, OMEN_TUNING.twiceDelay, t.dmg * OMEN_TUNING.twiceDamage, 'hit', t.owner, owner.def.name, t.blow);
    if (before?.alive) before.echo = true;
  }

  /**
   * Batch 16 step 5zu (5zr panel: "Fire Circle!" for 114 in a cleared room, 786 -> 621 between rooms, 256 -> 209 after
   * a draft): a room's last kills left Kindled Dead circles that the clear's Spark draft froze and hid, so they landed
   * after the pick with no foe in sight. A cleared room is safe: its Omen fire goes out on the clear.
   * Batch 16 step 5zzv (5zzr panel, survivors fan: 133 -> 69 in a cleared room): so does every other mark. A cast that
   * ends lets go of its marks (finishCast), so Twice Fired's second Ground Pound outlived the Crock, and so did a dead
   * foe's Blooms and a Vengeful burst.
   */
  private douseMarks(): void {
    for (const t of this.telegraphs) t.alive = false;
  }

  /** Kindled Dead's hit, before tierDamage and HARDER: alone, never over OMEN_TUNING.kindledShare of the hero's health (Keys too since batch 20 step 1). */
  private kindledHit(): number {
    if (this.heroes.length > 1) return OMEN_TUNING.kindledDamage;
    return Math.min(OMEN_TUNING.kindledDamage, (this.player.maxHp * OMEN_TUNING.kindledShare) / (this.tierDamage * this.harderHit));
  }

  private omensOnKill(e: Enemy): void {
    if (e.def.rank === 'boss' || this.stress) return;
    if (this.hasOmen('kindledDead') && e.def.rank !== 'normal') {
      const t = this.addTelegraph('circle', e.x, e.y, OMEN_TUNING.kindledRadius, 0, 0, OMEN_TUNING.kindledDelay, this.kindledHit(), 'hit', -1, OMENS.kindledDead.name);
      // Batch 16 step 5zj: the hit is named for the fire ("Fire Circle!"); the cause stays the Omen for the loss lesson.
      if (t) t.blow = OMENS.kindledDead.hit;
    }
    if (this.hasOmen('sharedPain') && e.def.rank !== 'normal') {
      for (const o of this.enemies) {
        // Bosses are exempt: a boss's own adds would otherwise refill her (Hessa's Shoal Lurkers are elites).
        if (!o.alive || o === e || o.def.rank === 'normal' || o.def.rank === 'boss') continue;
        const amount = Math.min(o.maxHp - o.hp, o.maxHp * OMEN_TUNING.sharedPainHeal * this.healTakenMult(o));
        if (amount <= 0) continue;
        o.hp += amount;
        this.events.push({ type: 'heal', x: o.x, y: o.y, amount, omen: OMENS.sharedPain.name, share: amount / o.maxHp });
      }
    }
  }

  private updateTelegraphs(dt: number): void {
    const p = this.player;
    for (const t of this.telegraphs) {
      if (!t.alive) continue;
      t.t += dt;
      if (t.t < t.dur) continue;
      t.alive = false;
      if (t.kind === 'soak' && t.owner === QUEEN_FURY.ringOwner) { this.queenRing(t); continue; }
      if (t.kind === 'soak' && t.owner === TOGETHER.ringOwner) { this.togetherRing(t); continue; }
      if (t.kind === 'soak') {
        const took = this.soakers(t);
        const ok = took.length > 0;
        this.soaks++;
        if (ok) this.soaksMade++;
        this.relaySoak(took);
        this.events.push({ type: 'soak', ok, x: t.x, y: t.y, owner: t.owner });
        // Ventwalker (3): standing in the gold circle heals.
        if (ok && this.setCount('ventwalker') >= 3) this.healPlayer(p.maxHp * SET_TUNING.vwHeal * this.treasureNum('ventwalker'));
        if (!ok) {
          this.hurtPlayer(t.dmg * this.tierDamage, -1, false, this.telegraphCause(t), t.blow);
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            this.spawn('ashling', t.x + dcos(a) * 60, t.y + dsin(a) * 60);
          }
        }
        continue;
      }
      this.events.push({ type: 'slam', x: t.x, y: t.y, r: t.r });
      this.twiceFired(t);
      // Smother: a Bulwark standing in a bloom catches the burst on its shield for 25 Resolve, so it feeds no one.
      const smother = t.kind === 'bloom' && this.cls === 'bulwark' && p.heat >= this.smotherCost(this.acting)
        && dist2(p.x, p.y, t.x, t.y) <= sq(t.r + PLAYER_RADIUS);
      if (smother) {
        p.heat -= this.smotherCost(this.acting);
        this.events.push({ type: 'parry', x: p.x, y: p.y });
      }
      if (t.kind === 'bloom' && !smother) {
        // The burst feeds any enemy caught in it.
        this.forEachNear(t.x, t.y, t.r + 40, (j) => {
          const o = this.enemies[j];
          // Phase 14 X5: never a named foe (a Swift Sluice Crawler stood in its own Blooms and healed back to full).
          if (!o.alive || o.def.rank === 'normal' || o.named >= 0 || dist2(o.x, o.y, t.x, t.y) > sq(t.r + o.def.radius)) return;
          const amount = Math.min(o.maxHp - o.hp, o.maxHp * this.bloomHeal * this.healTakenMult(o));
          if (amount <= 0) return;
          o.hp += amount;
          this.events.push({ type: 'heal', x: o.x, y: o.y, amount });
        });
      }
      const inside = this.insideTelegraph(t);
      if (!inside && t.wasIn && t.kind === 'hit') this.dodged();
      if (inside && (p.rollT ?? 0) > 0 && p.shieldT > 0) p.rolled = (p.rolled ?? 0) + 1;
      if (t.kind === 'hit' && p.hp > 0) this.countTell(p, !!t.wasIn, inside);
      // A smothered bloom lands on the shield: the Bulwark takes half.
      this.tellFrom = t.owner;
      if (inside) this.hurtPlayer(t.dmg * this.tierDamage * (smother ? 0.5 : 1), -1, false, this.telegraphCause(t), t.blow);
      this.tellFrom = -1;
    }
  }

  /**
   * Co-op telegraphs: each one advances once per tick and, when it lands, hits
   * every living hero inside it. A soak is made if any hero stands in it; a
   * missed soak hurts everyone. A Bulwark inside with the Resolve smothers a bloom.
   */
  private updatePartyTelegraphs(dt: number): void {
    const n = this.heroes.length;
    for (const t of this.telegraphs) {
      if (!t.alive) continue;
      t.t += dt;
      if (t.t < t.dur) continue;
      t.alive = false;
      if (t.kind === 'soak' && t.owner === QUEEN_FURY.ringOwner) { this.queenRing(t); continue; }
      if (t.kind === 'soak' && t.owner === TOGETHER.ringOwner) { this.togetherRing(t); continue; }
      if (t.kind === 'soak') {
        const took = this.soakers(t);
        // The Regent's Tithe (owner -5) is only made with TITHE.need heroes in it: one alone gets no Relayer, no Ventwalker heal.
        const ok = took.length >= (t.owner === -5 ? TITHE.need : 1);
        this.soaks++;
        if (ok) this.soaksMade++;
        if (ok) this.relaySoak(took);
        this.events.push({ type: 'soak', ok, x: t.x, y: t.y, owner: t.owner });
        if (ok) this.rallySoak(took);
        // Ventwalker (3): every wearer standing in the gold circle heals.
        if (ok) {
          this.eachHero(() => {
            const q = this.player;
            if (this.setCount('ventwalker') >= 3 && dist2(q.x, q.y, t.x, t.y) <= sq(t.r + PLAYER_RADIUS)) this.healPlayer(q.maxHp * SET_TUNING.vwHeal * this.treasureNum('ventwalker'));
          });
        }
        if (t.owner === -5) {
          // Y3 the Regent's Tithe: enough heroes share it, or everyone pays.
          const boss = this.bossIndex;
          if (took.length >= TITHE.need) {
            const share = TITHE.cost / took.length;
            for (const k of took) { this.use(k); this.hurtPlayer(this.player.maxHp * share, boss, true, undefined, 'Tithe'); }
          } else this.eachHero(() => this.hurtPlayer(this.player.maxHp * TITHE.miss, boss, true, undefined, 'Tithe'));
          this.use(0);
          this.events.push({ type: 'tithe', ok: took.length >= TITHE.need, n: took.length });
          continue;
        }
        if (t.owner === -4) {
          // A Banked Coal: smothered, or he eats it (the same as an ember he inhales).
          if (ok) this.events.push({ type: 'emberTaken', x: t.x, y: t.y });
          else this.feedVorhulm(t.x, t.y);
          continue;
        }
        if (!ok) {
          this.eachHero(() => this.hurtPlayer(t.dmg * this.tierDamage, -1, false, this.telegraphCause(t), t.blow));
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            this.spawn('ashling', t.x + dcos(a) * 60, t.y + dsin(a) * 60);
          }
        }
        continue;
      }
      this.events.push({ type: 'slam', x: t.x, y: t.y, r: t.r });
      this.twiceFired(t);
      let smother = -1;
      if (t.kind === 'bloom') {
        for (let i = 0; i < n && smother < 0; i++) {
          const q = this.heroPlayer(i);
          if (q.hp > 0 && this.heroes[i].cls === 'bulwark' && q.heat >= this.smotherCost(i) && dist2(q.x, q.y, t.x, t.y) <= sq(t.r + PLAYER_RADIUS)) smother = i;
        }
        if (smother >= 0) {
          const q = this.heroPlayer(smother);
          q.heat -= this.smotherCost(smother);
          this.events.push({ type: 'parry', x: q.x, y: q.y });
        } else {
          this.forEachNear(t.x, t.y, t.r + 40, (j) => {
            const o = this.enemies[j];
            if (!o.alive || o.def.rank === 'normal' || o.named >= 0 || dist2(o.x, o.y, t.x, t.y) > sq(t.r + o.def.radius)) return;
            const amount = Math.min(o.maxHp - o.hp, o.maxHp * this.bloomHeal * this.healTakenMult(o));
            if (amount <= 0) return;
            o.hp += amount;
            this.events.push({ type: 'heal', x: o.x, y: o.y, amount });
          });
        }
      }
      const mask = t.inMask ?? 0;
      this.eachHero((h) => {
        const inside = this.insideTelegraph(t);
        if (!inside && t.kind === 'hit' && (mask >> h) & 1) this.dodged();
        if (inside && (this.player.rollT ?? 0) > 0 && this.player.shieldT > 0) this.player.rolled = (this.player.rolled ?? 0) + 1;
        if (t.kind === 'hit' && this.player.hp > 0) this.countTell(this.player, ((mask >> h) & 1) === 1, inside);
        // A smothered bloom lands on the shield: that Bulwark takes half.
        this.tellFrom = t.owner;
        if (inside) this.hurtPlayer(t.dmg * this.tierDamage * (h === smother ? 0.5 : 1), -1, false, this.telegraphCause(t), t.blow);
        this.tellFrom = -1;
      });
    }
  }

  // ---------------------------------------------------------------- loot

  /** One item from `source`'s loot table (LOOT), at least `min`. */
  private makeItem(source: LootSource, min: Rarity = 'common', up = 0): Item {
    return rollDrop(this.rng, `i${this.nextItemId++}`, this.itemLevel, this.luck, min, this.cls, this.tier, source, this.dungeonId, up);
  }

  /**
   * Verb sets (R4): a boss's item that lands in a set slot is often a piece of
   * this dungeon's set. It rolls on its own stream so the run's main rolls are
   * the same with or without sets. Bounties and world boss shadows never drop sets.
   */
  private withSet(item: Item): Item {
    const set = setForDungeon(this.dungeonId);
    // A place with Treasures (CP6) gives its set only as its set Treasure (treasures.md, build step 1).
    if (!set || hasTreasures(this.dungeonId) || this.bounty !== undefined || this.stress || !SET_SLOTS.includes(item.slot) || item.rarity === 'mythic') return item;
    const r = new Rng((this.seed ^ 0x5e75) + this.nextItemId);
    if (!r.chance(SET_TUNING.dropChance)) return item;
    // The last word is the thing itself ("Pot Helm" -> "Kilnstopper Helm"), for prefix names and written ones.
    const noun = item.name.split(' ').pop();
    return { ...item, set, name: `${SETS[set].name} ${noun}` };
  }

  /**
   * Fill with bots: bot fills clear faster than solo runs, so only fillLootShare(bots) of the
   * in-run drops (clear bags, elite and named drops, in-run drops) survive. Boss items don't thin.
   */
  private fillKeeps(): boolean {
    if (!this.fillBots) return true;
    this.fillRng ??= new Rng((this.seed ^ 0x66696c6c) >>> 0);
    return this.fillRng.chance(fillLootShare(this.fillBots));
  }

  private dropLoot(x: number, y: number, source: LootSource): void {
    if (!this.fillKeeps()) return;
    // The opening (opening.md rule 4): no bags from foes; the Kiln Mother's item is picked up straight away.
    if (this.firstDelve) return;
    const item = this.makeItem(source);
    const d = this.drops.find((q) => !q.alive);
    if (!d) {
      this.takeBag(item);
      return;
    }
    // M5 QA, 27 Nov: a foe that dies pressed against a Halls wall can leave its bag just past it, where a bot never
    // reaches it (Hoard t4 seed 2 stood there forever). Bags land inside the map, a hero's width from the wall.
    if (this.hallsOn) { const q = { x, y }; clampHalls(this.halls!, q, PLAYER_RADIUS); x = q.x; y = q.y; }
    Object.assign(d, { alive: true, x, y, item });
    this.events.push({ type: 'drop', x, y, rarity: item.rarity });
  }

  /**
   * Batch L step L1 (loot-chase.md 2a): a foe's bag picked up. From tier CHEST.bagEmbersFrom on, a won delve's chest is
   * the gear, so the bag pays its item's salvage value in embers (bagEmbers) instead. The bag still drops and its item
   * is still rolled, so the run plays out as before; only the in-run upgrade is gone.
   */
  private takeBag(item: Item): void {
    if (this.tier < CHEST.bagEmbersFrom) { this.pickUp(item); return; }
    this.bagEmbers += RARITY[item.rarity].salvage;
    this.events.push({ type: 'emberPick', x: this.player.x, y: this.player.y, hero: this.acting });
  }

  /**
   * Adds an item to this run's haul and wears it right away if it is an upgrade,
   * unless that would take off a piece of a set whose 2- or 3-piece bonus is active, or cost max health or damage
   * (batch 16 step 5zzzzzg: half the pieces a run put on over another in a hero's first hour did). Such a piece waits in
   * the bags, and the chest asks, saying what it gives and takes (wearMoves).
   */
  private pickUp(item: Item): void {
    // A copy of a Treasure this hero wears plays at the worn one's rank for the rest of the run (applyRun merges them).
    const same = item.treasure && this.gear.find((g) => g.treasure === item.treasure);
    if (same && (same.rank ?? 1) > 1) item = { ...item, rank: same.rank };
    this.runDrops.push(item);
    const cur = this.gear.find((g) => g.slot === item.slot);
    // Batch 16 step 5zzzu: scored for this hero, as Equip best does (crit past 100% counts for nothing).
    const me = { cls: this.cls, passives: this.passives, inventory: this.gear, equipped: Object.fromEntries(this.gear.map((g) => [g.slot, g.id])) };
    const delta = Math.round(heroScore(me, item) - (cur ? heroScore(me, cur) : 0));
    const breaksSet = !!cur?.set && cur.set !== item.set && (this.loadout.sets[cur.set] ?? 0) >= 2;
    // The slot's Key effect stays with the slot (sim/keyfx.ts); the drop itself comes home without it.
    const next = [...this.gear.filter((g) => g.slot !== item.slot), cur?.keyFx ? { ...item, keyFx: cur.keyFx } : item];
    const cost = cur ? swapCost(me, this.gear, next) : { hp: 0, dmg: 0 };
    const equipped = delta > 0 && !breaksSet && !cost.hp && !cost.dmg;
    if (equipped) {
      this.gear = next;
      this.runEquipped.push(item.id);
      const before = this.loadout.maxHpBonus;
      this.loadout = loadoutFrom(this.passives, this.gear);
      const gain = this.loadout.maxHpBonus - before;
      this.player.maxHp += gain;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.max(0, gain));
    }
    this.events.push({ type: 'loot', item, equipped, delta, hero: this.acting });
  }

  /** Batch 16 step 5zzzf: pickup range stretches BAG_REACH (it used to move only the stress test's XP gems). */
  private updateDrops(): void {
    const p = this.player;
    const r2 = sq(BAG_REACH * this.pickupRange);
    for (const d of this.drops) {
      if (!d.alive || !d.item) continue;
      if (dist2(p.x, p.y, d.x, d.y) <= r2) {
        d.alive = false;
        this.takeBag(d.item);
        d.item = null;
      }
    }
  }

  private spawnVein(): void {
    if (this.veins.filter((v) => v.alive).length >= 3) return;
    const v = this.veins.find((q) => !q.alive);
    if (!v) return;
    const a = this.rng.next() * Math.PI * 2;
    Object.assign(v, { alive: true, x: this.player.x + dcos(a) * 260, y: this.player.y + dsin(a) * 260, progress: 0 });
  }

  /** Gathering: stand on an Ember Vein for a moment. */
  private updateVeins(dt: number): void {
    const p = this.player;
    for (const v of this.veins) {
      if (!v.alive) continue;
      if (dist2(p.x, p.y, v.x, v.y) <= 40 * 40) v.progress += dt;
      else v.progress = Math.max(0, v.progress - dt);
      if (v.progress < VEIN_TIME) continue;
      v.alive = false;
      this.addHeat(30);
      p.hp = Math.min(p.maxHp, p.hp + 10);
      this.gainXp(3);
      this.events.push({ type: 'gather', x: v.x, y: v.y });
    }
  }

  /** Co-op veins: one living hero on a vein fills it (it only drains when nobody is on it); that hero gets the reward. */
  private updatePartyVeins(dt: number): void {
    for (const v of this.veins) {
      if (!v.alive) continue;
      let on = -1;
      for (let i = 0; i < this.heroes.length && on < 0; i++) { const q = this.heroPlayer(i); if (q.hp > 0 && dist2(q.x, q.y, v.x, v.y) <= 40 * 40) on = i; }
      if (on >= 0) v.progress += dt;
      else v.progress = Math.max(0, v.progress - dt);
      if (v.progress < VEIN_TIME) continue;
      v.alive = false;
      this.use(on);
      const p = this.player;
      this.addHeat(30);
      p.hp = Math.min(p.maxHp, p.hp + 10);
      this.gainXp(3);
      this.events.push({ type: 'gather', x: v.x, y: v.y });
      this.use(0);
    }
  }

  // ---------------------------------------------------------------- xp

  private dropGem(x: number, y: number, value: number): void {
    const g = this.gems.find((q) => !q.alive);
    if (g) {
      Object.assign(g, { alive: true, x, y, px: x, py: y, value, pulled: false });
      return;
    }
    // Pool full: fold the value into an existing gem so no XP is lost.
    this.gems[this.rng.int(this.gems.length)].value += value;
  }

  private updateGems(dt: number): void {
    const p = this.player;
    const pr2 = sq(this.pickupRadius);
    for (const g of this.gems) {
      if (!g.alive) continue;
      g.px = g.x;
      g.py = g.y;
      const dd = dist2(g.x, g.y, p.x, p.y);
      if (!g.pulled && dd <= pr2) g.pulled = true;
      if (g.pulled) {
        const d = Math.sqrt(dd) || 1;
        const sp = Math.max(260, this.moveSpeed * 2.2);
        g.x += ((p.x - g.x) / d) * sp * dt;
        g.y += ((p.y - g.y) / d) * sp * dt;
        if (d < 14) {
          g.alive = false;
          this.gainXp(g.value);
        }
      }
    }
    if (this.picksWaiting() && this.state === 'running' && this.phase !== 'fight') { if (this.heroes.length === 1) this.openDraft(); else this.openDraftAll(); }
  }

  /** Co-op gems: a gem flies to the first hero who pulls it, moving once per tick. */
  private updatePartyGems(dt: number): void {
    for (const g of this.gems) {
      if (!g.alive) continue;
      g.px = g.x;
      g.py = g.y;
      if (g.pulled && (g.to === undefined || this.heroPlayer(g.to).hp <= 0)) g.pulled = false;
    }
    this.eachHero((h) => {
      const p = this.player;
      const pr2 = sq(this.pickupRadius);
      const sp = Math.max(260, this.moveSpeed * 2.2);
      for (const g of this.gems) {
        if (!g.alive) continue;
        const dd = dist2(g.x, g.y, p.x, p.y);
        if (!g.pulled && dd <= pr2) { g.pulled = true; g.to = h; }
        if (!g.pulled || g.to !== h) continue;
        const d = Math.sqrt(dd) || 1;
        g.x += ((p.x - g.x) / d) * sp * dt;
        g.y += ((p.y - g.y) / d) * sp * dt;
        if (d < 14) {
          g.alive = false;
          this.gainXp(g.value);
        }
      }
    });
    if (this.state === 'running' && this.phase !== 'fight' && this.heroes.some((_, i) => this.heroPlayer(i).pendingLevels > 0 || !!this.heroPlayer(i).relicPick)) this.openDraftAll();
  }

  private gainXp(v: number): void {
    const p = this.player;
    p.xp += v * this.loadout.xpMult;
    while (p.xp >= p.xpToNext) {
      p.xp -= p.xpToNext;
      p.level++;
      p.xpToNext = xpFor(p.level);
      p.pendingLevels++;
      this.events.push({ type: 'levelUp', level: p.level, hero: this.acting });
    }
  }

  /** Opens a draft for every hero with picks waiting (solo: just the one). */
  private openDraftAll(): void {
    const at = this.acting;
    for (let i = 0; i < this.heroes.length; i++) {
      this.use(i);
      if (this.picksWaiting() && this.choices.length === 0) this.choices = this.nextCards();
    }
    this.use(at);
    this.state = 'draft';
  }

  private openDraft(): void {
    this.choices = this.nextCards();
    this.state = 'draft';
  }

  /** This class's three branches, in tree order. */
  get branches(): Branch[] {
    const out: Branch[] = [];
    for (const d of Object.values(TALENTS) as TalentDef[]) {
      if (d.cls === this.cls && !out.includes(d.branch)) out.push(d.branch);
    }
    return out;
  }

  /**
   * 1.0 CP2 Sparks (SPARKS in sim/content/emberwright.ts): offer 3 of the class's 8 Sparks (plus any Blueprints the hero holds, CP4 sparkPool), one from each branch where it
   * can. Until the hero catches a play-changing Spark, one card is always one of the three, taking turns draft by draft
   * (from a start set by the seed), so passing on one shows you the next; catching one closes the other two. A branch with nothing left gives its card to another branch, then to the
   * general fallbacks. Sparks for a slot that is locked or swapped for an ability option are never offered.
   */
  /** Whether the acting hero can be offered this card: its slot (if any) is unlocked and not swapped for an option. */
  canDraft(id: TalentId): boolean {
    const d = TALENTS[id];
    return d.ability === undefined || (!this.isAlt(d.ability) && this.unlocked(d.ability));
  }

  /**
   * A card that only raises crit chance does nothing once every hit crits (World.critChance at 100%), so the draft
   * leaves it out. Its last rank stays: reaching it adds the MAXED_SPARK damage, like any plain Spark.
   */
  private deadCrit(id: TalentId): boolean {
    return CRIT_ONLY.includes(id) && this.critChance >= 1 - 1e-9 && this.rank(id) + 1 < TALENTS[id].maxRank;
  }

  /** The Fusion whose two parts the acting hero holds and that it hasn't taken, if any. */
  private readyFusion(): TalentId | undefined {
    return FUSIONS[this.cls].find((f) => this.rank(f) === 0 && this.canDraft(f) && TALENTS[f].fusion!.every((id) => this.rank(id) > 0));
  }

  rollDraft(): DraftOption[] {
    const out: DraftOption[] = [];
    const sp = sparkPool(this.cls, this.player.blueprints);
    // No pool holds a site card since the 8 Sparks (CP2); one that joins later comes up only while its situation is ahead.
    const ok = (id: TalentId) => this.canDraft(id) && (!TALENTS[id].where || this.situationAhead(TALENTS[id].where!));
    const changed = sp.change.some((id) => this.rank(id) > 0);
    const change = changed ? [] : sp.change.filter(ok);
    // Top ten step 2 (FUSIONS): with both parts held, a Fusion takes the first card. Every Fusion has a play-changer as
    // a part, so this only happens once that card's slot is free.
    const fusion = changed ? this.readyFusion() : undefined;
    const open = sp.plain.filter((id) => ok(id) && this.rank(id) < TALENTS[id].maxRank && !this.deadCrit(id));
    // Every class has one branch with a single plain Spark, so the one-card-per-branch rule showed it in nearly every
    // draft. A plain card passed on last draft rests for this one; rested cards only fill places nothing else can.
    // The first delve (and its rematch) keeps the old draw: its lose-then-rematch beat is tuned on it.
    // Only when another plain card was taken over it: passing for a play-changer or a Fusion doesn't rest it (CI gate,
    // 11 Dec: resting Heavy Lob after the Slagbinder took a play-changer doubled her boss fights).
    const last = this.firstDelve ? [] : this.player.lastPlain ?? [];
    const tookPlain = last.some((o) => this.rank(o.id) >= o.nextRank);
    const passed = new Set(tookPlain ? last.filter((o) => this.rank(o.id) < o.nextRank).map((o) => o.id) : []);
    const plain = open.filter((id) => !passed.has(id));
    const rested = open.filter((id) => passed.has(id));
    let used: Branch | null = null;
    if (fusion) out.push({ id: fusion, nextRank: 1 });
    if (change.length) {
      // Picks made so far (ranks held) turn the wheel; the seed and hero pick where it starts.
      const picks = Object.values(this.talents).reduce((a, r) => a + (r ?? 0), 0);
      const n = change.length, id = change[((((this.seed | 0) + this.acting + picks) % n) + n) % n];
      out.push({ id, nextRank: 1 });
      used = TALENTS[id].branch;
    }
    const spare: TalentId[] = [];
    for (const b of this.branches) {
      const ids = plain.filter((id) => TALENTS[id].branch === b);
      if (b !== used && ids.length && out.length < 3) {
        const id = ids.splice(this.rng.int(ids.length), 1)[0];
        out.push({ id, nextRank: this.rank(id) + 1 });
      }
      spare.push(...ids);
    }
    while (out.length < 3 && spare.length) {
      const id = spare.splice(this.rng.int(spare.length), 1)[0];
      out.push({ id, nextRank: this.rank(id) + 1 });
    }
    while (out.length < 3 && rested.length) {
      const id = rested.splice(this.rng.int(rested.length), 1)[0];
      out.push({ id, nextRank: this.rank(id) + 1 });
    }
    this.player.lastPlain = out.filter((o) => open.includes(o.id));
    const fallbacks: TalentId[] = ['stoke', 'smallHeal'];
    for (const id of fallbacks) if (out.length < 3) out.push({ id, nextRank: this.rank(id) + 1 });
    return out.slice(0, 3);
  }

  /**
   * Batch 16 step 5zzzk: a tough foe's chest. One plain Spark the acting hero holds goes up a rank (any of them, evenly);
   * with none to raise (none held yet, or all at their last rank) it gives a new plain Spark. Never a play-changer or a
   * Fusion: those stay the hero's own pick.
   */
  private chestSpark(): void {
    const ids = sparkPool(this.cls, this.player.blueprints).plain.filter((id) => this.canDraft(id) && this.rank(id) < TALENTS[id].maxRank && !this.deadCrit(id));
    const held = ids.filter((id) => this.rank(id) > 0);
    const from = held.length ? held : ids;
    const id: TalentId = from.length ? from[this.rng.int(from.length)] : 'stoke';
    this.applyTalent(id);
    this.events.push({ type: 'sparkUp', id, rank: this.rank(id), hero: this.acting, x: this.player.x, y: this.player.y });
  }

  private applyTalent(id: TalentId): void {
    const p = this.player;
    if (id === 'smallHeal') {
      p.hp = Math.min(p.maxHp, p.hp + 40);
      return;
    }
    this.talents[id] = this.rank(id) + 1;
    if ((id === 'blazingSpeed' && this.rank(id) === 2) || id === 'shadowSlip') {
      p.blinkCharges = 1;
      p.blinkChargeT = this.abilityCooldown(1);
    }
    if (id === 'crustedHide') {
      p.maxHp += 15;
      p.hp = Math.min(p.maxHp, p.hp + 15);
    }
    if (id === 'cinderSkin') {
      p.maxHp += ONE_THING.skinHp;
      p.hp = Math.min(p.maxHp, p.hp + ONE_THING.skinHp);
    }
    if (id === 'thickHide') {
      p.maxHp += 30;
      p.hp = Math.min(p.maxHp, p.hp + 30);
    }
  }

  // ---------------------------------------------------------------- end

  private checkEnd(): void {
    if (this.state === 'ended') return;
    if (this.heroes.length === 1) {
      if (this.player.hp <= 0 && !this.revived && this.hasMythic('phoenixFeather')) {
        this.revived = true;
        this.player.hp = this.player.maxHp * this.treasureNum('phoenixFeather');
        this.events.push({ type: 'revive', hero: this.acting });
        return;
      }
      if ((this.victory && !this.shadowPending) || this.player.hp <= 0) {
        if (this.player.hp <= 0) this.player.hp = 0;
        this.state = 'ended';
        this.events.push({ type: 'end', victory: this.victory });
      }
      return;
    }
    this.eachHero(() => {
      if (this.player.hp <= 0 && !this.revived && this.hasMythic('phoenixFeather')) {
        this.revived = true;
        this.player.hp = this.player.maxHp * this.treasureNum('phoenixFeather');
        this.events.push({ type: 'revive', hero: this.acting });
      }
    }, true);
    let down = 0;
    for (let i = 0; i < this.heroes.length; i++) {
      const hp = this.heroPlayer(i);
      if (hp.hp <= 0) {
        hp.hp = 0;
        down++;
        if (this.heroes.length > 1) for (const t of this.threat) dropHero(t, this.heroes[i].id);
      }
    }
    // The run ends on a win, or when the whole party is down.
    if ((this.victory && !this.shadowPending) || down === this.heroes.length) {
      // The Hoard: a hero still inside when Old Vorhulm falls comes out with the win (coalClock never runs again).
      if (this.victory) this.releaseSwallowed(false);
      this.state = 'ended';
      this.events.push({ type: 'end', victory: this.victory });
    }
  }

  // ---------------------------------------------------------------- spatial hash

  private rebuildHash(): void {
    this.head.fill(-1);
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      const k = cellKey(Math.floor(e.x / CELL), Math.floor(e.y / CELL));
      this.next[i] = this.head[k];
      this.head[k] = i;
    }
  }

  /** Calls fn for enemies in cells overlapping the square around (x, y). */
  forEachNear(x: number, y: number, r: number, fn: (i: number) => void): void {
    const x0 = Math.floor((x - r) / CELL);
    const x1 = Math.floor((x + r) / CELL);
    const y0 = Math.floor((y - r) / CELL);
    const y1 = Math.floor((y + r) / CELL);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        for (let i = this.head[cellKey(cx, cy)]; i !== -1; i = this.next[i]) {
          if (this.enemies[i].alive) fn(i);
        }
      }
    }
  }

  private nearestEnemies(x: number, y: number, n: number, maxDist: number): number[] {
    const best: { i: number; d: number }[] = [];
    const m2 = maxDist * maxDist;
    // FILL_AIM: a Fill bot picks the player's foes last (counted botFar x as far), so they live to reach the player.
    const botFar = this.fillBotActing();
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive || (this.kmStage === 2 && e.kind === 'kilnMother')) continue;
      const d0 = dist2(x, y, e.x, e.y);
      if (d0 > m2) continue;
      // The Craw counts as much nearer, so auto-attacks break it and free the hero inside.
      // A Court Seal (SEAL_JOB) counts as nearer too, so the room's seals break first.
      const d = (e.kind === 'craw' ? d0 * 0.05 : e.kind === 'courtSeal' ? d0 * 0.3 : d0) * (botFar && e.aimReal ? FILL_AIM.botFar : 1);
      if (best.length < n) best.push({ i, d });
      else {
        let worst = 0;
        for (let k = 1; k < best.length; k++) if (best[k].d > best[worst].d) worst = k;
        if (d < best[worst].d) best[worst] = { i, d };
      }
    }
    return best.sort((a, b) => a.d - b.d).map((b) => b.i);
  }

  /** Up to `n` foes nearest to foe `t` within `near` of it that are also within `reach` of the acting hero: an attack that jumps on from `t` stays on screen. */
  private nearInReach(t: number, n: number, near: number, reach: number): number[] {
    const e = this.enemies[t], p = this.player;
    return this.nearestEnemies(e.x, e.y, this.enemies.length, near)
      .filter((j) => j !== t && dist2(p.x, p.y, this.enemies[j].x, this.enemies[j].y) <= sq(reach + this.enemies[j].def.radius))
      .slice(0, n);
  }

  private randomEnemyNear(x: number, y: number, maxDist: number): number {
    const cands: number[] = [];
    const m2 = maxDist * maxDist;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.alive && !(this.kmStage === 2 && e.kind === 'kilnMother') && dist2(x, y, e.x, e.y) <= m2) cands.push(i);
    }
    return cands.length ? cands[this.rng.int(cands.length)] : -1;
  }
}

export function xpFor(level: number): number {
  return Math.round(4 + level * 2 + dpow(level, 1.35));
}

export const VEIN_TIME = 1.2;
export const QUENCH_RANGE = 520;
/**
 * First clear of a tier (the hero's highest unlocked tier): the boss's item is at least this rarity, by tier
 * (Steve, 26 Nov: "depending on the tier it should give a guaranteed, so for tier one maybe a rare").
 * Each row is [from tier, rarity]; the steps line up with the Coldmarrow (10) and past the Wrackline (15).
 * Top ten step 11 (roadmap row 11, "the free part shows depth"): the Epic step starts at tier 3, not the Foundry's 4, so
 * the first clear of Kiln tier 3 always drops an Epic, and an Epic from the Kiln is always one of its Treasures (makeItem).
 * Only the Kiln opens at tier 3 (Quick Delve and Keys never count as a first clear), so every hero holds a Treasure by
 * the end of Kiln tier 3.
 */
export const FIRST_CLEAR_LADDER: [number, Rarity][] = [[1, 'rare'], [3, 'epic'], [10, 'legendary'], [15, 'mythic']];

/** The rarity a first clear of `tier` guarantees from the boss. */
export function firstClearRarity(tier: number): Rarity {
  let r: Rarity = FIRST_CLEAR_LADDER[0][1];
  for (const [from, rarity] of FIRST_CLEAR_LADDER) if (tier >= from) r = rarity;
  return r;
}
/**
 * Raid boss loot (design, 24 Nov): a raid boss fight runs 140-340 s against 40-90 s in a group dungeon, so with the
 * same two boss items a raid paid about half the Rare-or-better items a minute. `epic` makes every hero's boss item
 * an Epic; `extra` adds that many more Rare-or-better items each.
 */
export const RAID_LOOT = { epic: 1, extra: 1 };

/** CP4 (melee answers, docs/design/melee-answers.md): bosses that never hurt by touch; every blow of theirs is warned first. */
export const NO_TOUCH: ReadonlySet<string> = new Set(['maelra', 'lensmother', 'nhevra', 'hessa', 'ondrel', 'ysmeret', 'oskel', 'vorhulm',
  // Steve, 28 Nov (no touch damage anywhere): the Kiln Mother in every stage and the world boss's shadow. Each already
  // hurts with warned moves of its own. (The Colossus, the Furnace Regent and Grandmother Slag swing at their tank
  // instead: FOE_SWING. Slag left this set again: her Ladle Pour every 9-13 s was her only tank blow, too few hits for
  // the Bulwark's Resolve.)
  'kilnMother', 'worldShadow']);
/**
 * Steve, 28 Nov ("Touch damage probably shouldn't be a thing anywhere... Something needs to cast or attack you to hurt
 * you"): every foe outside NO_TOUCH swings instead (World.runSwing). It starts a swing with its hero within
 * `start` px past reach (its radius + the hero's + `reach`), winds up `wind` s moving at `windMove` speed, and the swing
 * hits an `arc` rad wedge for `hit` x its damage; the next swing waits `every` s. A swing cycle is wind + every = 0.6 s
 * and `hit` = 1, so a hero who stands and takes it loses what the old 0.6 s touch took; one who steps out does not.
 * (First tried 0.4 + 0.5 s at 1.5x: fewer, bigger hits filled the Bulwark's Resolve less often and its Wrackline 13
 * boss fight ran 74 -> 93 s, over the 90 s budget; at 0.6 s it is 83 s.)
 * A raid boss that swings (the Colossus, the Furnace Regent, Grandmother Slag) winds up `bossWind` s, the 0.8 s every boss cone shows
 * (melee-answers.md), and hits for `bossHit` (cycle 1.3 s). Its swing is the tank's blow: it feeds the Bulwark's
 * Resolve as their touch did (without it a Regent fight ran 294 -> 428 s and wiped, seed 6). Melee behind or beside
 * it is out of the wedge.
 */
/**
 * FOE_PACE (Steve's son's playtest, 12 Dec 2026: "very easy to dodge and avoid being hit"). Heroes walk 128-152 and Kiln
 * trash 40-60, so a hero who stepped back from every swing was hit by 4-5% of them (tools probe, Kiln t1/t3, 4 seeds x 5
 * classes). In a solo place past the opening (none in the opening, parties, group places, raids, Boss Rush; `easeIn` of
 * it in the ease-in delves) walking trash and named foes walk `walk` x faster and a landed trash swing hits `swingHit` x,
 * so more blows land without the run getting much deadlier. Bosses keep their pace (`boss`; RESTLESS/BOSS_RUSH answer
 * kiting there). Hero speed is untouched (Steve asked for faster movement, 25 Nov). FOE_SWING's longer reach and the
 * step in during the wind-up (`windMove`) apply everywhere, since the drawn arc shows the reach.
 */
/**
 * Batch 15 step 13a2 (docs/design/fight-danger.md, design call, Steve may veto): with Fill bots the bot tank held every
 * trash foe and the packs died before they reached the player (Hammerdeep t5: 16% of health over all trash, bots 0%).
 * So in a run with Fill bots and at least one real hero, part of each trash pack ignores threat and goes for the nearest
 * real hero: every foe whose title is in `titles` (the ones that reach from afar or charge) and every `every`-th other
 * walking trash foe. Bosses and their fights keep threat; human-only parties keep WoW's threat.
 */
/**
 * FILL_BOT_AIM (batch 16 step 5b, design call, Steve may veto): in a run with Fill bots the bots get hurt in the rooms, so
 * the party frames move and the healer has work. docs/design/fight-danger.md "Step 5b built".
 * - every: of the trash FILL_AIM sends at the player, every `every`-th goes for the next Fill bot that doesn't tank instead.
 * - hit: a room hit (any encounter but the boss's) lands this much harder on a Fill bot.
 * - forget: the share of the foes' marks and casts a Fill bot never notices in a room (sim/bot.ts botInput), as a player.
 * - doorHeal: the Fill bots walk into the boss fight at full health, so the boss fight is the fight it was.
 * - roomHp: room foes' health share in a Fill run (placeHp); hurt bots and a busy healer made the rooms ~4 s longer (Ashvents t9 25 -> 29-32 s).
 */
export const FILL_BOT_AIM = { every: 2, hit: 1.5, forget: 0.8, doorHeal: true, roomHp: 0.9 };
/**
 * FILL_LEASH (batch 16 step 5zb, 20 Dec panel: the co-op duo's healer found the Fill bots fighting 500-1,000 units away,
 * off screen, and took ~6 commands to catch up each time). Fill bots keep to the player (the nearest living real hero):
 * between fights a bot more than `walk` units off waits, and walks back once past `walk` x `back`, so it no longer runs
 * on and wakes the next room alone; in a room fight a bot more than `fight` units off is pulled back, harder the further
 * it is (full `pull` at `fight` + `ramp`). `fight` sits inside the Lumen's heal reach (LUMEN_RANGE 500). 0 turns a part off.
 */
/**
 * FILL_PLAYER_JOB (batch 16 step 5zm, Steve's pick 20 Dec 2026 "all three together"): seven panels said a Fill party
 * kills and tanks whatever the player does, the healer is never needed and standing at a party boss costs nothing.
 * In a run with Fill bots: the boss's spread mark on the player stays where they stood and bursts there for `plant` of
 * max health (as alone, TOGETHER.spread.planted); Fill bots deal `botDmg` of their damage everywhere, so the player's
 * damage leads; in a boss fight Fill bots take `botHurt` of each hit, so their frames move and heals matter; and every
 * foe of a Fill run carries `hp` of its health, so fights keep their length. As first measured (bots x0.8 damage, x1.6
 * hurt, foes full health) Ashvents t9 wins fell to 1-2 of 8 for every player; botHurt 1.3 + hp 0.85 keep a moving player's
 * wins (avg Ember 8/8, Bulwark 7/8, Flue Lumen 8/8) while a still one loses more on screen in the first 30 s (Ember
 * 22 -> 57%, Bulwark 16 -> 26%, Lumen 9 -> 14%). Measured with tools/bossfeel.ts STILL_BOSS=1 and roomfeel, seeds 1-8
 * (project files horders/classes/batch16-step5zm/).
 * `every` (batch 16 step 5zs, Steve's pick 20 Dec 2026 "Both"): in a Fill run every boss's party move (TOGETHER) comes
 * every 21 s; the Cousins and raid bosses were 30 s, so a 30 s window by hand met 0-1 marks (Flue t12: 0 of 8). At 21 s
 * every 10-40 s window met one (8/8 on Ash Bulwark, Ash Ember, Flue Lumen), a still Lumen lost 15 -> 25% on screen in it
 * and a moving player's wins held (avg 7/8/8 -> 7/7/8). Seeds 1-8, project files horders/classes/batch16-step5zs/.
 */
export const FILL_PLAYER_JOB = { plant: 0.28, botDmg: 0.8, botHurt: 1.3, hp: 0.85, every: 21 };
/**
 * FILL_LEAD (batch 16 step 5zzzzq, design call, Steve may veto): a Fill party fights as hard as you do. Fill runs only.
 * - A job a real hero does rallies the Fill bots: they deal `rally` of their damage for `rallyS` s. The jobs are a Quench,
 *   a blow caught on a raised shield, a gold circle filled, the boss's mark stepped off, a friend picked up, and an aimed
 *   heal on a friend under `healUnder` of their health.
 * - After `wait` s of a fight with no real hero moving, rolling, guarding or using a skill, the bots hold back to `idle`
 *   of their damage until one does. Lying down or swallowed never counts as idle.
 * Measured with tools/partyplay.ts; docs/design/party-share.md "Step 5zzzzq".
 */
export type RallyWhy = 'quench' | 'guard' | 'circle' | 'mark' | 'revive' | 'heal';
export const FILL_LEAD = { on: true, wait: 4, idle: 0.5, rally: 1.5, rallyS: 5, healUnder: 0.5 };
export const FILL_LEASH = { walk: 300, back: 1.6, fight: 380, ramp: 200, pull: 0.6 };
export const FILL_AIM = { every: 2, walk: 1.5, botFar: 4, botFarPx: 200, titles: ['Charger', 'Caster', 'Spitter', 'Bomber'] as string[] };
export const FOE_PACE = { walk: 1.25, boss: 1, windMove: 0.4, swingHit: 0.75, easeIn: 0.5, ranged: ['Caster', 'Spitter', 'Bomber', 'Mender'] };
export const FOE_SWING = { wind: 0.3, every: 0.3, reach: 14, start: 4, arc: 1.9, hit: 1, windMove: 0.25, bossWind: 0.8, bossHit: 2.2 };

/** The Glarewell's tuning, kept together so balance changes are data changes. */
export const GLARE = {
  pillarRing: 200,
  pillarRadius: 26,
  /** How far a pillar's shadow reaches past the stone, and how much it widens per unit. */
  shadowLength: 300,
  shadowWiden: 0.12,
  /** Warning before a Glare goes off: every class reaches shade on foot in this time. */
  glareWarn: 2.6,
  glareDamage: 34,
  glareEvery: 9,
  brandCast: 0.8,
  brandTime: 4,
  brandRadius: 110,
  brandDamage: 16,
  brandHeal: 0.1,
  brandEvery: 11,
  /** Seconds after a Brand bursts before a Brandkeeper can Brand again. */
  brandGap: 6,
  /** Share of damage a Shade takes while standing in shadow. */
  shadeShadowTaken: 0.3,
  lampWidth: 18,
  lampDps: 30,
  lampMaxDist: 460,
  bossGlareEvery: 12,
  bossBrandEvery: 15,
  crackEvery: 14,
  /** Seconds into phase 3 before the first pillar cracks. */
  firstCrack: 3,
  crackDelay: 2.5,
  enrageAfter: 180,
  /**
   * The Lens Sweep cone between Glares: every so many seconds, and its damage. It reaches 300 px, so it only ever
   * lands on melee: 1.0 M3 (25 Nov) cut it from every 1.7 s at 26 to every 2.4 s at 10, as at average skill it walled
   * the Bulwark and Duskblade (1-2 of 20 at t7/t8) while ranged classes won 20 of 20.
   */
  sweepEvery: 2.4,
  sweepEveryEnraged: 1,
  sweepDamage: 10,
  /** The cone: its warning (s), reach (px) and full width (degrees). */
  sweepCast: 1.1, sweepRange: 300, sweepArc: 60,
};

/** Drowned Foundry tuning. */
/** V2 (variety): arena layouts. */
export type LayoutId = 'open' | 'pillars' | 'channel' | 'vents';
/** World.floorsMet's order. */
const FLOOR_ORDER = ['pillars', 'channel', 'vents'] as const;
/** Batch 17 step 11d: the floors a `floorsMet` mask holds, each with its place (a map's room, else the route slot). */
export const floorsIn = (mask: number): { at: number; id: Exclude<LayoutId, 'open'> }[] => {
  const out: { at: number; id: Exclude<LayoutId, 'open'> }[] = [];
  for (let at = 0; at < 16; at++) { const v = (mask >>> (at * 2)) & 3; if (v) out.push({ at, id: FLOOR_ORDER[v - 1] }); }
  return out;
};
/** The layouts each dungeon's fights roll from (open is listed twice in the Kiln, so it stays the most common). */
export const LAYOUTS: Partial<Record<DungeonId, LayoutId[]>> = {
  kiln: ['open', 'open', 'pillars', 'channel', 'vents'],
  // Phase 12 W2: group dungeons get stones and vents, never lava (a party can't all cross it at once).
  hammerdeep: ['open', 'open', 'pillars', 'vents'],
  pressworks: ['open', 'open', 'pillars', 'vents'],
  // Phase 13 E2: the Ashvents' layouts, held back in W2.
  ashvents: ['open', 'open', 'pillars', 'vents'],
  // V8: the Foundry is drowned, so no lava channel: stones and steam vents.
  foundry: ['open', 'open', 'pillars', 'vents'],
  // V8: the Glarewell already has its own pillars, so only vents.
  glarewell: ['open', 'open', 'vents'],
  // V8: the Coldmarrow's fires are out, so no vents or lava: ice pillars only.
  coldmarrow: ['open', 'open', 'pillars'],
  // Phase 13 E1: raid trash gets stones and vents too (never the boss fight, see layoutRolls).
  crucible: ['open', 'open', 'pillars', 'vents'],
  hoard: ['open', 'open', 'pillars', 'vents'],
  smeltery: ['open', 'open', 'pillars', 'vents'],
  flue: ['open', 'open', 'pillars', 'vents'],
};
/** V2 tuning. Stones block movement; a lava channel burns `lavaBurn` of max health a second; vents flare every `ventEvery` s in turn. */
/**
 * Phase 15 Y1: wave shapes. A solo or group trash fight's foes come in as one arc from the far side (as before),
 * or a pincer (alternate foes from opposite sides), or a ring round the arena. `pincer` and `ring` are each fight's
 * chance of that shape. `force` (tools) forces one; `off` keeps every wave an arc. Never boss fights or raids.
 */
export type WaveShape = 'arc' | 'pincer' | 'ring' | 'reinforce';
export const WAVES = {
  pincer: 0.2,
  ring: 0.15,
  /** `reinforce`: up to half the pack (the kinds in REINFORCE_KINDS) is held back and comes in from the other side. */
  reinforce: 0.2,
  /** `ring`: how far from the hero the ring forms. */
  ringR: 460,
  /** Seconds into the fight the held pack arrives (sooner if the first half is already dead). */
  reinforceAt: 7,
  /** Seconds of warning before it arrives. */
  reinforceWarn: 2,
  force: '' as string,
  off: false,
};
/** Phase 15 Y1: the pack foes a `reinforce` wave can hold back. */
export const REINFORCE_KINDS: readonly EnemyKind[] = ['cinderhound', 'shade', 'rimehound', 'shoalLurker', 'andiron', 'clinker', 'dross', 'sootBrush'];
/** Phase 15 Y1: how many of a fight's foes a `reinforce` wave holds back: the pack foes, at most half the fight, at least one left in. */
export function reinforceCount(spawns: readonly { kind: EnemyKind; n: number }[]): number {
  const all = spawns.reduce((a, s) => a + s.n, 0);
  const pack = spawns.reduce((a, s) => a + (REINFORCE_KINDS.includes(s.kind) ? s.n : 0), 0);
  return all < 3 ? 0 : Math.min(pack, Math.floor(all / 2));
}
/** Phase 15 Y5 fix: a Rimehound pack that is 3 or more with its Hoarfrost Weavers never forms a ring (it stays an arc). */
export function ringless(spawns: readonly { kind: EnemyKind; n: number }[]): boolean {
  // Hoarfrost Weavers count too: their Frost Lace pins a hero while the hounds close (skills' Y5, the Two Weavers).
  const n = (k: EnemyKind) => spawns.filter((s) => s.kind === k).reduce((a, s) => a + s.n, 0);
  const hounds = n('rimehound');
  return hounds >= 1 && hounds + n('hoarfrostWeaver') >= 3;
}
/** Which flat spawn slots are held back: the last `m` pack foes. */
function heldMask(spawns: readonly { kind: EnemyKind; n: number }[], m: number): boolean[] {
  const flat: EnemyKind[] = [];
  for (const sp of spawns) for (let j = 0; j < sp.n; j++) flat.push(sp.kind);
  const out = flat.map(() => false);
  for (let k = flat.length - 1; k >= 0 && m > 0; k--) if (REINFORCE_KINDS.includes(flat[k])) { out[k] = true; m--; }
  return out;
}
/** Phase 15 Y4: each shape's bit in World.wavesMet. */
export const WAVE_BIT: Record<Exclude<WaveShape, 'arc'>, number> = { pincer: 1, ring: 2, reinforce: 4 };
/** The shapes a `wavesMet` mask holds. */
export function wavesIn(mask: number): Exclude<WaveShape, 'arc'>[] {
  return (Object.keys(WAVE_BIT) as Exclude<WaveShape, 'arc'>[]).filter((s) => mask & WAVE_BIT[s]);
}
export const WAVE_SHAPE_INFO: Record<Exclude<WaveShape, 'arc'>, { name: string; tip: string }> = {
  pincer: { name: 'Both Sides', tip: 'They come from both sides.' },
  ring: { name: 'Surrounded', tip: 'They come from every side.' },
  reinforce: { name: 'More Coming', tip: 'The rest of the pack is on its way from another side.' },
};

/**
 * Phase 15 Y10, the dungeon stirs (Steve, 23 Nov: "if you were doing really well they like added an extra monster").
 * A trash fight cleared taking at most `clean` of the party's health in damage, with nobody down, adds one to a hidden
 * count; one that took `rough` or more, or put a hero down, sets it back to 0. When it reaches `need`, the next trash fight
 * (never the boss) stirs: it gets one reaction and an extra loot bag. At most `max` a run. Off on the first delve, below
 * `minTier`, in raids, and in a party with fill bots. `force` (tools) stirs every trash fight after the opener with that
 * reaction (or 'any'); `off` turns it off.
 */
export type StirId = 'elite' | 'named' | 'event' | 'wave';
/**
 * Phase 15 Y10 follow-up: how much of a fight's usual cost each class takes, as a multiple of the clean and rough bars.
 * A Bulwark's kit trades hits in melee, so its bar is looser; the party's worst hero, so judged, decides.
 */
export const STIR_CLASS: Record<ClassId, number> = { emberwright: 1, duskblade: 2, bulwark: 2, lumen: 1, slagbinder: 1 };
/** `groupClean`: a party trash fight is clean only under `clean` times this (at 0.15 even half-skill bot parties stirred almost every run). `roughMax` caps a class's loosened rough bar. */
export const STIR = { clean: 0.15, rough: 0.5, roughMax: 0.8, groupClean: 0.35, need: 2, max: 2, minTier: 4, force: '' as string, off: false };
export const STIR_IDS: readonly StirId[] = ['elite', 'named', 'event', 'wave'];
export const STIR_INFO: Record<StirId, { name: string; tip: string }> = {
  elite: { name: 'Another joins', tip: 'One more joins the fight.' },
  named: { name: 'A named foe', tip: 'A named foe has come to meet you.' },
  event: { name: 'The ground answers', tip: 'The arena itself turns on you.' },
  wave: { name: 'They close in', tip: 'They come at you from more than one side.' },
};
/** Phase 15 Y10: each reaction's bit in World.stirsMet. */
export const STIR_BIT: Record<StirId, number> = { elite: 1, named: 2, event: 4, wave: 8 };
export type ArenaEventId = 'caveIn' | 'ventSurge' | 'coldSnap' | 'highWater';
/**
 * Phase 14 X3: arena events, one thing that happens partway through a solo trash fight.
 * `chance` of trash fights get one, `at` + 0..`spread` s in (a hash, so co-op agrees).
 * Cave-in: `caveCount` stones fall on a ring of `caveRing`; under one as it lands takes `caveDamage`, then it stands.
 * Vent Surge: every vent (or a ring of them on another floor) erupts at once after `surgeWarn` s.
 * Cold Snap (the Coldmarrow): after `snapWarn` s every hero's coal loses `snapCut` warmth.
 * High Water (the Wrackline): the Ebb comes at once. `force` (tools) forces one; `off` turns them off.
 * Damage numbers are before tierDamage.
 */
export const ARENA_EVENTS = {
  chance: 0.4, at: 9, spread: 5,
  caveCount: 3, caveRing: 150, caveRadius: 30, caveWarn: 2.2, caveDamage: 26,
  surgeWarn: 1.8, surgeDamage: 20,
  snapWarn: 2.5, snapCut: 0.2,
  force: '' as string, off: false,
};
/** Phase 15 Y4: a fixed order of the events, for World.arenaEventsMet's bits. Add new ids at the end. */
export const ARENA_EVENT_ORDER: ArenaEventId[] = ['caveIn', 'ventSurge', 'coldSnap', 'highWater'];
/** Phase 14 X3: each event's name and warning line, for its banner. */
export const ARENA_EVENT_INFO: Record<ArenaEventId, { name: string; tip: string }> = {
  caveIn: { name: 'Cave-in', tip: 'Rock is falling.' },
  ventSurge: { name: 'Vent Surge', tip: 'Every vent is about to blow.' },
  coldSnap: { name: 'Cold Snap', tip: 'The cold bites. Your coal will dim.' },
  highWater: { name: 'High Water', tip: 'The Ebb comes now.' },
};
/** Phase 14 X3: each solo dungeon's events. Cave-in where its floors have stones, Vent Surge where they have vents. */
export const ARENA_EVENT_POOLS: Partial<Record<DungeonId, ArenaEventId[]>> = {
  kiln: ['caveIn', 'ventSurge'],
  foundry: ['caveIn', 'ventSurge'],
  glarewell: ['ventSurge'],
  coldmarrow: ['caveIn', 'coldSnap'],
  wrackline: ['highWater'],
  // Phase 14 X3, part 2: the group dungeons' trash, which has had stones and vents since Phase 12 W2.
  hammerdeep: ['caveIn', 'ventSurge'],
  ashvents: ['caveIn', 'ventSurge'],
  pressworks: ['caveIn', 'ventSurge'],
  // Phase 15 Y2: raid trash (openers and named fights, never the boss), which has had stones and vents since Phase 13 E1.
  crucible: ['caveIn', 'ventSurge'],
  hoard: ['caveIn', 'ventSurge'],
  smeltery: ['caveIn', 'ventSurge'],
  flue: ['caveIn', 'ventSurge'],
};
/** V3: the Kiln Mother's phase-2 signature this run. */
/**
 * Phase 16 U1 echoes: from `minTier`, a boss's last phase also uses one of her other versions' moves, every other time her
 * signature comes round. `off` and `force` (a version id) are for measuring.
 */
/**
 * Phase 16 U2/U3: the new foes the Seen log and run summary track, in bit order (append only: bits are saved on heroes'
 * Seen logs as ids, but the run's World.foesMet uses the order). A dungeon lists one when a trash fight on its route spawns it.
 */
export const NEW_FOES: readonly EnemyKind[] = ['ashwall', 'ballast', 'lampeye', 'dimhorn', 'conchblower'];
export const NEW_FOE_BIT: Partial<Record<EnemyKind, number>> = Object.fromEntries(NEW_FOES.map((k, i) => [k, 1 << i]));
export const ECHO: { minTier: number; off: boolean; force: string } = { minTier: 8, off: false, force: '' };
/** BOSSV2: where the kiln's mouth is on the Kiln arena's north wall (visuals' beehive kiln, renderer buildRoom). */
export const KM_MOUTH = { x: 0, y: -522, w: 120 };

/**
 * BOSSV2 (design's /mnt/project-files/horders/design/bosses/kiln-mother-v2.md, 25 Nov): the three-stage Kiln Mother
 * and the Glutton's Gorge without an interrupt. Shown times are arena values; a Halls run shows them 1/moveScale as long.
 */
/** Steve, 26 Nov: the Kiln Mother at tier 1 has this share of her health, so the first boss a hero meets is short. */
export const KILN_T1 = { bossHp: 0.65 };
/**
 * Epic bosses, PR 1 (Steve 11 Dec 2026, design doc "Boss fights that feel epic"): Crack then Fury at each of `at`, on the
 * Kiln Mother first. `walk` is her walk speed (was 30; 75% of the slowest hero's 128), +`walkStep` a step, never past
 * `walkCap` (the slowest hero) even at Boil-over. A Crack: she reels `crack` s (no walk, no new attack; not a stun, so she still turns) and takes `crackTaken` times the damage.
 * Each Fury step cuts her basic-attack timers by `paceStep`. Step 1 brings 2 clay Hounds (`houndHp` of a normal one), step 3 pairs her Swipes, step 4 adds a lob every `lobEvery` s. `hp` pays for the Crack windows so her fights
 * stay 60-90 s (tools/kmfight.ts, 20 seeds, average skill).
 */
/** Batch 5 step 5: when a boss without Fury steps says its Fury and last lines (share of health), and the least time between two queued lines (s). */
export const COURT_SAY = { furyAt: 0.75, lastAt: 0.2, gap: 3.5 };
export const BOSS_FURY = {
  at: [0.8, 0.6, 0.4, 0.2],
  crack: 2, crackTaken: 2, crackCap: 0.1,
  walk: 96, walkStep: 0.05, walkCap: 128,
  paceStep: 0.1,
  houndRing: 120, houndHp: 1,
  pairOff: 0.9, pairLag: 0.5,
  lobEvery: 3, lobR: 100, lobShow: 1.3, lobDamage: 22,
  sayDelay: 2.5,
  names: ['Fury', 'Fury', 'Double Swipe', 'Last Firing'],
  hp: { kiln: 1.1, kilnOpen: 1.12, maelra: 1.2, lensmother: 1.2, nhevra: 1.2, hessa: 1.1, ondrel: 4, oskel: 1.8, ysmeret: 1.7 },
};
/**
 * Top ten steps 9-10 (docs/design/top-ten.md idea 2, "Together or apart"): one party-wide move per launch boss, each with
 * a solo version, on its own clock from her spawn (`first` s, then every `every` s; it waits while she reels or casts,
 * in the Kiln Mother's kiln stage, and while any gold circle is already up). Damage is a share of each hero's max health, so no one
 * of these ever takes more than `cap` (the 40% rule) before Boil-over.
 * - Stack (a gold ring, the "stand here" sign): it lands `stack.show` s after it shows, `stack.off` px from a living hero.
 *   Its `stack.share` is split among the heroes inside (`stack.solo` alone); fewer than `stack.need` inside (or nobody,
 *   alone) and every hero takes `stack.miss`.
 * - Spread (a red mark round each living hero): it bursts `spread.show` s later; each hero takes `spread.hit` (`spread.solo`
 *   alone) for every burst it stands in, capped at `cap`, and every foe but the boss caught in a burst is healed
 *   `spread.heal` of its health, so alone the answer is to step away from her adds.
 */
/** The raid bosses that also take a TOGETHER move (they have no BOSS_FURY, so furyOn doesn't let them in). */
export const RAID_TOGETHER: ReadonlySet<EnemyKind> = new Set<EnemyKind>(['grandmotherSlag', 'vorhulm', 'colossus', 'regent']);
export const TOGETHER = {
  first: 8, every: 21, cap: 0.4, ringOwner: -7,
  stack: { r: 85, off: 150, show: 4, need: 2, share: 0.6, solo: 0.1, miss: 0.3, keepClear: 0.5 },
  // planted (batch 16 step 5za, design call, Steve may veto): alone the mark stays where you stood and bursts there for
  // `planted` of max health, so a still player pays it and a moving one pays nothing (it was `solo` 0.08 that followed you).
  // Step 5zh (design call, Steve may veto): planted 0.16 -> 0.28, so a player who stands through a boss's first 30 s
  // (marks at 8 s and ~29 s) loses ~18% of health on screen (Coldmarrow t4, hero-t4; was 13%) and one who steps off pays
  // nothing. The 5zf panel's still player met one mark (7% after Ember's ward and cuts) in a 33 s fight. Marks every 15 s
  // instead of 21 was tried and dropped: stepping off more often cost the Coldmarrow t10 Ember gate cell 107 -> 133 s.
  spread: { r: 85, show: 4, hit: 0.12, solo: 0.08, planted: 0.28, heal: 0.1 },
  moves: {
    kilnMother: { kind: 'spread', name: 'Hot Mark' },
    maelra: { kind: 'stack', name: 'Heavy Draught' },
    lensmother: { kind: 'stack', name: 'Lens Focus' },
    nhevra: { kind: 'spread', name: 'Cinder Mark' },
    hessa: { kind: 'stack', name: 'Spring Tide' },
    ondrel: { kind: 'spread', name: 'Red Iron' },
    // 11 Dec 2026 (thread "Add party moves to Cousins and raid bosses"): the Cousins and the raid bosses, every 30 s (their
    // kits are busier). Grandmother Slag stacks (her Cinder Marks already spread); the rest spread. A gold ring cost wins
    // where bots are busy elsewhere: Cousin Fork (Ashvents 7, 12 seeds) 7/12 vs 12/12 on main, the Colossus (Smeltery 10)
    // rings made 8 of 23; as spreads Fork won 12/12 and the Colossus 15/36 vs 20/36 (seeds 13-36 alone 11/24 vs 12/24).
    oskel: { kind: 'spread', name: 'Hot Blanks', every: 30 },
    ysmeret: { kind: 'spread', name: 'Split Flame', every: 30 },
    grandmotherSlag: { kind: 'stack', name: 'Full Ladle', every: 30 },
    vorhulm: { kind: 'spread', name: 'Spat Coals', every: 30 },
    // The Smeltery (5.5x raid hits, 24 seeds): at 12% a burst 12/24 vs 15/24 on main, at 8% 14/24.
    colossus: { kind: 'spread', name: 'Slag Spatter', every: 30, hit: 0.08 },
    regent: { kind: 'spread', name: 'Ash Writ', every: 30 },
  } as Partial<Record<EnemyKind, { kind: 'stack' | 'spread'; name: string; /** s between moves, if not TOGETHER.every */ every?: number; /** a spread's share per burst in a party, if not spread.hit */ hit?: number }>>,
};
/**
 * Epic bosses step 4 (design doc "Boss fights that feel epic", Fury table): the Dowager Bellows' Fury moves, one per
 * BOSS_FURY step. `names` are the step banners. Gust (80%): a `gustShow` s cone toward the hero every `gustEvery` s that
 * blows whoever it catches `gustPush` px back. Vents Flare (60%): every `flareEvery` s, `flareN` flares at each hero's
 * feet `flareGap` s apart. Twin Gust (40%): the Gust also blows behind her. Inhale (20%): every `inhaleEvery` s a
 * `inhaleCast` s breath that draws heroes in at `inhalePull` px/s, then a blast `inhaleR` round her. A step's move first
 * comes `after` s past the end of its Crack. Timers shrink with BOSS_FURY.paceStep (not Inhale's). Damage is before tierDamage.
 */
/**
 * Epic bosses step 4 (design doc "Boss fights that feel epic", Fury table): the Glass Heir's Fury moves, one per
 * BOSS_FURY step. `names` are the step banners. Twin Beam (80%): every Lens Sweep fires a second cone beside the first.
 * Mirror Shards (60%): two shards `shardRing` px from the middle bounce each Sweep at the hero (a `shardArc` cone,
 * `shardReach` px). Quick Sweep (40%): the Sweep timer x`quickSweep`. Glare Lanes (20%): every `lanesEvery` s, `lanes`
 * lines of light through her (each a narrow cone both ways), shown `laneShow` s. A step's moves come `after` s past
 * the end of its Crack (a Glare `glareAfter`). Damage is before tierDamage.
 */
export const HEIR_FURY = {
  names: ['Twin Beam', 'Mirror Shards', 'Quick Sweep', 'Glare Lanes'],
  after: 1, glareAfter: 3,
  shardRing: 330, shardReach: 360, shardArc: 30, shardDamage: 10,
  quickSweep: 0.5,
  lanesEvery: 9, lanes: 3, laneArc: 9, laneReach: 700, laneShow: 1.5, laneCast: 0.6, laneDamage: 18,
};
/**
 * Epic bosses step 4 (design doc "Boss fights that feel epic", Fury table): the Banked Queen's Fury moves, one per
 * BOSS_FURY step. `names` are the step banners. Coal Brood (80%): every `broodEvery` s, `broodN` coals land `broodRing`
 * px from the hero (red, `broodShow` s) and each hatches a Snuffer (while fewer than `broodCap` are up). Cold Floor
 * (60%): every `floorEvery` s a patch at each hero's feet; caught, +`floorChill` Chill (10% slow a stack). Snuffed Out
 * (40%): every `darkEvery` s a `darkCast` s cast, then every coal is out and a gold ring (`ringR`, `ringOff` px off,
 * `ringShow` s) by each hero lights it again. All Flare (20%): every `flareEvery` s, `flareN` coals in a ring
 * `flareRing` px round each hero and one under them flare at once. A step's move first comes `after` s past the end of
 * its Crack. Timers shrink with BOSS_FURY.paceStep. Damage is before tierDamage.
 */
export const QUEEN_FURY = {
  names: ['Coal Brood', 'Cold Floor', 'Snuffed Out', 'All Flare'],
  after: 1, castShow: 0.6,
  broodEvery: 10, broodN: 2, broodRing: 200, broodR: 50, broodShow: 2, broodDamage: 12, broodCap: 4,
  floorEvery: 7, floorR: 85, floorShow: 1.3, floorDamage: 10, floorChill: 3,
  darkEvery: 16, darkCast: 1.5, ringOwner: -6, ringR: 70, ringOff: 170, ringShow: 3.5,
  flareEvery: 9, flareN: 6, flareRing: 110, flareR: 55, flareShow: 1.5, flareDamage: 20,
};
/**
 * Epic bosses step 4 (design doc "Boss fights that feel epic", Fury table): Aunt Ebb's Fury moves, one per BOSS_FURY
 * step. `names` are the step banners. Tide Lane (80%): every `laneEvery` s a lane of `laneN` circles (`laneR`,
 * `laneStep` apart, from `laneFrom` px out of her) along the line from her through the hero; the far end lands first
 * (`laneShow` s) and each nearer circle `laneRoll` s later, so the wave rolls in. Raftslip (60%): in the Ebb a hero on a
 * raft is dragged at `slip` of the pull (no burn). Crosstide (40%): each Tide Lane also sends a second lane square to
 * it through the hero's spot. Flood (20%): every `floodEvery` s the half of the room the hero is in goes under
 * (`floodShow` s), then the other half. A step's move first comes `after` s past the end of its Crack. Timers shrink with
 * BOSS_FURY.paceStep. Damage is before tierDamage.
 */
export const EBB_FURY = {
  names: ['Tide Lane', 'Raftslip', 'Crosstide', 'Flood'],
  after: 1, castShow: 0.6,
  laneEvery: 8, laneN: 7, laneR: 46, laneStep: 72, laneFrom: 50, laneShow: 1.4, laneRoll: 0.1, laneDamage: 16,
  slip: 0.35,
  floodEvery: 15, floodReach: 800, floodShow: 2.2, floodDamage: 24,
};
/**
 * Epic bosses step 5 (design doc "Boss fights that feel epic", Fury table): the Iron Uncle's Fury moves, one per
 * BOSS_FURY step. `names` are the step banners. Second Fall (80%): every Anvilfall comes down again on the same spot, a
 * red circle (`secondR`, shown `secondShow` s). Slow Cooling (60%): each Hammer Sweep leaves a slag patch `sweepSlagAt`
 * of its reach out, and up to `slagCap` patches stay (was ONDRELV2.cap). Hammer Run (40%): every `runEvery` s a line
 * `runWidth` px wide from him through the farthest hero (`runPast` px beyond), shown `runCast` s; he lands where they
 * stood. Forge Fury (20%): every `forgeEvery` s an anvil (`forgeR`, shown `forgeShow` s) at the next living hero's feet.
 * A step's move first comes `after` s past the end of its Crack. Timers but the anvil's shrink with BOSS_FURY.paceStep.
 * Damage is before tierDamage.
 */
export const IRON_FURY = {
  names: ['Second Fall', 'Slow Cooling', 'Hammer Run', 'Forge Fury'],
  after: 1,
  secondR: 90, secondShow: 1.2, secondDamage: 30,
  sweepSlagAt: 0.6, slagCap: 6,
  runEvery: 11, runWidth: 34, runPast: 60, runCast: 1.3, runDamage: 30, runLand: 80,
  forgeEvery: 4, forgeR: 75, forgeShow: 1.4, forgeDamage: 24,
};
/**
 * Epic bosses step 5 (design doc "Boss fights that feel epic", Fury table): Cousin Stamp's Fury moves, one per BOSS_FURY
 * step. `names` are the step banners. Afterstroke (80%): each Downstroke plate, as it lands, rings out `afterN` red
 * circles (`afterR`) `afterD` px round it, shown `afterShow` s; whoever stands under the plate is safe. Rivet Cross (60%):
 * each Rivet comes with four circles (`crossR`) `crossD` px out in a cross. Through Stamp (40%): his Stamp also lands a
 * row of circles (`throughR`, `throughStep` apart) from `throughFrom` px past the tank out to the wall. Platen Drop (20%):
 * every `platenEvery` s two rows of circles (`platenR`, `platenStep` apart) right across the floor, square to the line
 * from him to a hero (heroes in turn), one through the hero and one `platenGap` px nearer him, shown `platenShow` s.
 * A step's move first comes `after` s past the end of its Crack. Timers shrink with BOSS_FURY.paceStep. Damage is before
 * tierDamage.
 */
export const STAMP_FURY = {
  names: ['Afterstroke', 'Rivet Cross', 'Through Stamp', 'Platen Drop'],
  after: 1,
  afterN: 6, afterD: 125, afterR: 48, afterShow: 1.1, afterDamage: 26,
  crossD: 90, crossR: 36,
  throughFrom: 70, throughStep: 70, throughR: 40, throughDamage: 34,
  platenEvery: 9, platenStep: 70, platenR: 40, platenGap: 170, platenShow: 1.5, platenDamage: 28,
};
/**
 * Epic bosses step 5 (design doc "Boss fights that feel epic", Fury table): Cousin Fork's Fury moves, one per BOSS_FURY
 * step. `names` are the step banners. Fork Fire (80%): every `forkEvery` s two narrow cones (`tineW` px half-wide at the
 * hero) from her, `tineOff` px either side of the hero farthest from her, `tinePast` px beyond, shown `tineShow` s. Third
 * Tine (60%): a third on the hero and the outer two `thirdOff` px out. In stage 2 her flames take turns. Flame Bridge
 * (40%, stage 2): every `bridgeEvery` s a row of circles (`bridgeR`, `bridgeStep` apart) from one flame to the other.
 * Tine Lash (20%): every `lashEvery` s a circle (`lashR`) at the feet of each hero inside a flame's YSMERETV2.flareR, and
 * a lone flame flares after YSMERETV2.flareAfter x `lashFlare`. A step's move first comes `after` s past the end of its
 * Crack. Timers shrink with BOSS_FURY.paceStep. Damage is before tierDamage. `breath`: s between any two of her moves, which
 * take turns (World.forkTurn).
 */
export const FORK_FURY = {
  names: ['Fork Fire', 'Third Tine', 'Flame Bridge', 'Tine Lash'],
  after: 1, breath: 0.5,
  forkEvery: 8, tineOff: 55, thirdOff: 95, tineW: 22, tinePast: 120, tineShow: 1.4, tineDamage: 30,
  bridgeEvery: 10, bridgeR: 36, bridgeStep: 64, bridgeShow: 1.6, bridgeDamage: 34,
  lashEvery: 6, lashR: 60, lashShow: 1.2, lashDamage: 24, lashFlare: 0.5,
};
export const BELLOWS_FURY = {
  names: ['Gust', 'Vents Flare', 'Twin Gust', 'Inhale'],
  after: 1,
  gustEvery: 7, gustShow: 1.1, gustReach: 320, gustArc: (70 * Math.PI) / 180, gustDamage: 10, gustPush: 170,
  flareEvery: 6, flareN: 2, flareGap: 0.8, flareR: 80, flareShow: 1.2, flareDamage: 16,
  inhaleEvery: 11, inhaleCast: 2, inhaleR: 170, inhalePull: 70, inhaleDamage: 30,
};
/**
 * CP3 Kiln Mother remake (docs/design/kiln-mother.md): her health share by tier in the remade fight, on top of the usual
 * tier scaling, so the fight runs 60-90 s at average skill for every class at tiers 1 to 3 (with KILN_SOLO). Tiers not
 * listed get 1.
 */
export const KILN_BOSS_HP: Record<number, number> = { 1: 2.3, 2: 2.0, 3: 1.5 };
/**
 * CP4 (vision.md section 9, "every class kills the Kiln Mother in 60 to 90 s at average skill"): a class's solo damage to
 * the remade Kiln Mother at the KILN_BOSS_HP tiers, on top of SOLO_BOSS. KILN_BOSS_HP went 1.7/1.6/1.3 -> 2.3/2.0/1.5,
 * which lifts every class into 60-90 s but the Emberwright, which stayed at 39-44 s (tools/matrix.ts setup, seeds 1-20).
 * A class-wide SOLO_BOSS cut for it was tried and pushes the Glass Heir to 107 s, so the cut is hers alone.
 *
 * Variety V4 thread (12 Dec 2026): after V3 and HARDER the melee classes still beat her under 60 s at average skill
 * (tools/kmfight.ts REACT=0.3 FORGET=0.2 STEPERR=0.5, seeds 1-20, won-fight medians t1/t2/t3: Bulwark 43/48/53 s,
 * Cutwick 55/59/56 s). Bulwark 0.6 and Cutwick 0.8 bring them to 60/61/65 s and 64/66/65 s. Cutwick wins unchanged;
 * Bulwark boss kills 20/20, 16/19, 14/15 (were 20/20, 18/19, 15/15), 3-4 of 20 fights past 90 s. Her stage 2 (the
 * bellows) runs ~25-30 s whatever the damage, so the cut lands on stages 1 and 3.
 *
 * Batch 12 step 1 (17 Dec 2026, gates.md G1): the strict plant (PLANT.dmg/boss, 13-14 Dec) and SOLO_BOSS.slagbinder
 * 0.55 -> 0.85 (14 Dec) brought the ranged kills back under 60 s (tools/pt km.ts = matrix.ts playRun, average skill, seeds
 * 1-24, t1/t2/t3 boss medians: Emberwright 45/49/47, Lumen 48/46/43, Slagbinder 51/51/51; Bulwark 80/55/68 with long
 * fights lost at t2-3). Now Emberwright 0.36, Lumen 0.58/0.66/0.52 by tier (its t3 fight barely grew with a flat cut),
 * Slagbinder 0.72, Bulwark 0.6 -> 0.8, with KILN_SOLO_HIT so the longer fights don't cost the wins: 66/68/65, 71/67/67,
 * 67/65/65, 65/68/62 s; wins 22/20/19, 22/20/17, 23/20/22, 24/23/15 of 24 (main 23/23/22, 23/19/20, 23/23/22,
 * 21/15/12; Bulwark's t3 losses are rooms). A value is one share, or one per tier 1-3.
 */
/*
 * Fewer, bigger fights (Steve, 21 Dec 2026): the Kiln run is two rooms before the boss, with one Spark at the entrance, so
 * a hero reaches her at level 4, not 5. tools: horders/design/fewer-fights-21dec/kilnrun.ts (geared heroes, average skill,
 * Omens rotated): Emberwright 0.36 -> 0.45 (her fight had grown to 90-117 s), Bulwark t3 0.8 -> 0.95 (88 s, 28/36 wins
 * -> 78 s, 33/36). The other classes stayed inside 60-90 s with wins within noise of main.
 */
export const KILN_SOLO: Partial<Record<ClassId, number | readonly number[]>> = { emberwright: 0.45, lumen: [0.58, 0.66, 0.52], slagbinder: 0.72, bulwark: [0.8, 0.8, 0.95], duskblade: 0.62 };
/**
 * Batch 12 step 1: every hit on a lone hero in the remade Kiln Mother's fight (her blows, Hot Mark, Last Firing, her
 * hounds) at the KILN_BOSS_HP tiers, by class. Tuned with KILN_SOLO above: a cut alone that brought the fight to 60-90 s
 * lost late fights to Hot Mark, Last Firing and Boil-over (Emberwright 0.36 alone: 20/15/15 of 24 wins at t1/t2/t3) and
 * early ones to the Fury and Restless hounds (Lumen 0.68 alone: t3 15/24).
 */
export const KILN_SOLO_HIT: Partial<Record<ClassId, number>> = { emberwright: 0.6, lumen: 0.6, slagbinder: 0.8 };
/**
 * The ease-in delves (World.easeIn, a save's 2nd and 3rd) keep KILN_SOLO as it was before batch 12, and no KILN_SOLO_HIT.
 * Steve's 20 Dec playtest (solo Emberwright, fresh hero: "boss still easy"): on the ease-in an average Emberwright ended her
 * fight at 85-91% health and a Lumen at 85-87% (tools: horders/classes/kiln-stage-20dec/kmstage.ts, seeds 1-16, delves 2
 * and 3), while geared heroes at tiers 1-3 already end at 45-84%. Emberwright 0.6 -> 0.5 and Lumen 1 -> 0.8 (a little more
 * fighting), and KILN_EASE_IN_HIT on her hits: average Emberwright 57-72% left (wins 14-15/16), Lumen 69-75% (16/16).
 */
// Fewer, bigger fights (21 Dec 2026): with a Spark fewer at her, the ease-in Emberwright won 10 of 16 (main 14) and fell to
// 28% health in her fight; 0.5 -> 0.6 and her hits 1.3 -> 1.1 (KILN_EASE_IN_HIT): 15/16 on both ease-in delves, low 49-54%.
// EMBER_REACH (24 Dec 2026): her orbs no longer land from off screen, so 0.6 -> 0.65 and her hits 1.1 -> 1 keep delve 2 as it was
// (runsDone 1, seeds 1-128: average 125 wins, her fight 49 s, before and after; casual 100 -> 98 wins).
// LUMEN_REACH (24 Dec 2026): the same for the Lumen, 0.8 -> 0.85 and her hits 1.6 -> 1.5. Casual bot, seeds 1-192, delves 2 and 3:
// 349 of 384 wins before, 311 with the reach alone, 353 with this. The Slagbinder needed nothing (113 -> 111 of 128).
export const KILN_EASE_IN: Partial<Record<ClassId, number>> = { emberwright: 0.65, lumen: 0.85, bulwark: 0.75, duskblade: 0.8 };
/**
 * Steve's 20 Dec playtest: her hits on the ease-in, by class.
 * The class pick (23 Dec 2026): players now meet her as any class on delve 2, and a casual bot (reactBot 0.5 s, forgets
 * 90%) won 6 of 24 as the Bulwark and 14 of 24 as the Cutwick, against 21-24 for the others. Softer hits on both, and the
 * Bulwark's damage 0.6 -> 0.75: casual 20-23 of 24, average 24/24, her fight 61-74 s (the Bulwark's was 89).
 */
export const KILN_EASE_IN_HIT: Partial<Record<ClassId, number>> = { emberwright: 1, lumen: 1.5, bulwark: 0.6, duskblade: 0.55 };

/**
 * Ember Foundry boss pacing (2 Dec 2026). The Dowager Bellows (maelra) died in 41-57 s at Foundry 4 for every class
 * (Emberwright 33-41 s), under the 60-90 s boss budget (docs/design/fight-budgets.md). Her health share by tier, on top of
 * tier scaling: tapers to 1 at tier 7, where she already ran 55-74 s (a flat 1.4 there gave 90-113 s). Not in a stress run.
 */
export const FOUNDRY_BOSS_HP: Record<number, number> = { 2: 1.7, 3: 1.3, 4: 1.4, 5: 1.3, 6: 1.15 };
/** Solo hits on the Dowager Bellows at the FOUNDRY_BOSS_HP tiers, on top of SOLO_BOSS (the Emberwright ran ~10 s shorter than the rest). */
/*
 * Fewer, bigger fights (batch F step F1, 21 Dec 2026): the Foundry is two fights before the boss, with a Spark at the
 * entrance, so a hero meets her at level 4, not 5. A value is one share, or one per tier. tools: project files
 * horders/design/fewer-fights-21dec/foundry/ (geared heroes, average skill, Omens rotated, seeds 1-12, t2-6).
 */
export const MAELRA_SOLO: Partial<Record<ClassId, number | Record<number, number>>> = {
  emberwright: { 2: 1.35, 3: 1.28, 4: 1.23, 5: 1.19, 6: 0.95 },
  slagbinder: { 2: 1.5, 5: 1.45, 6: 1.15 },
  lumen: { 3: 1.3, 5: 1.1, 6: 1.2 },
  bulwark: { 3: 1.1, 4: 1.2 },
};
/**
 * CP4 pacing (design, 27 Nov 2026): a place's own health share, on top of the tier's, for every foe but its boss
 * (`foes`: trash, named and hard fights, the rare, adds) and for its boss. The Glarewell is the first place past tier 4
 * (unlock 7, a tier-6 hero), and its Shades, Lensbearers, Brandkeepers and Twin Lamps ran over the 30/45 s trash and
 * named budgets for the Emberwright and the Lumen, and the Glass Heir over 90 s for the Lumen and both melee classes.
 * The Coldmarrow (unlock 10) and the Wrackline (unlock 13) had the same gap for the same two classes, trash and named
 * only (their bosses were already inside 90 s), so they get a foes share and keep the boss at 1.
 * CP4 raid pacing (28 Nov 2026): the four raid bosses ran 230-400 s at average skill (4 heroes, unlock tier) and most
 * losses were the hard enrage at 420 s, so each raid boss gets the share that brings the fight to 60-90 s (the boss
 * budget, docs/design/fight-budgets.md). Their phases go by health share, so every phase still comes.
 * Raid trash keeps 1.
 */
/**
 * CP4 raid danger (28 Nov 2026). PLACE_HP took the raid bosses to 60-90 s (PR #928), and a four-hero average-skill
 * party then won about every run: the old losses were the 420-480 s hard enrage, not the bosses' attacks. The danger
 * comes back through the attacks, not health: every hit a hero takes in a raid's boss fight lands `hit` times as hard
 * (warned blows, lanes, adds and party burns alike; Boil-over stacks on top), and the raid bosses boil over at
 * `boilAfter` s like every other boss (fight-budgets.md, "The clock"). Their signature attacks also come about twice
 * as often (SLAG, COAL, COLO, REGENT `*Every`), since each phase is now 3-5x shorter. Target: 55-70% wins at the raid's
 * unlock tier (raid2.md, raid3.md, raid4.md). Party Bulwark + Lumen + Emberwright + Cutwick, average skill, 24 seeds:
 * about 14/24 Crucible 8, 17/24 Strongroom 9, 14/24 Smeltery 10, 17/24 Flue 11 (was 24/24 each), boss fights 45-75 s.
 * World boss credit: a raid boss's damage counts back its PLACE_HP share (see shadowDamage).
 */
export const RAID_BOSS: { boilAfter: number; hit: Partial<Record<DungeonId, number>> } = {
  boilAfter: 90,
  hit: { crucible: 1.7, hoard: 4.5, smeltery: 5.5, flue: 3.5 },
};

/**
 * Variety step 2 (12 Dec 2026, Steve's playtest: open places sooner): the Glarewell opens at tier 4 (was 7), the
 * Coldmarrow at 6 (was 10), the Wrackline at 9 (was 13). Their foes keep tier growth anchored at the old door
 * (DungeonDef.tunedTier), so at the new low tiers the boss melted in 20-35 s (average skill, gear for the tier); this
 * health share brings it back toward the 60-90 s boss budget, tapering to 1 at the old door. On top of PLACE_HP.
 * 14 Dec 2026 (unlock sooner): the doors moved again, Glarewell 3, Coldmarrow 4, Wrackline 5; the new low tiers got
 * shares from an average-skill grid (docs/design/variety.md "Built: unlock sooner"). Bosses don't scale linearly here:
 * x2.6 at Glarewell 3 took the no-gear Emberwright from 5/6 wins to 0/6, so the shares stay small.
 */
export const EARLY_BOSS_HP: Partial<Record<DungeonId, Record<number, number>>> = {
  glarewell: { 3: 1.6, 4: 2.2, 5: 1.8, 6: 1.4 },
  coldmarrow: { 4: 2.4, 5: 2.3, 6: 2.3, 7: 1.8, 8: 1.4, 9: 1.2 },
  wrackline: { 5: 2.6, 6: 2.4, 7: 2.2, 8: 1.9, 9: 1.7, 10: 1.5, 11: 1.3, 12: 1.15 },
};

/**
 * Roadmap batch 8 fix 6a (16 Dec 2026): a Quick Delve lasts 3-5 minutes. Measured on real heroes (tools/quicklength.ts,
 * average bot) its boss died in a median 0:37 against the 60-90 s boss budget: the hero came in with two levels of
 * head start (now 0, BOUNTY.headStart) and the run's drafts at one tier under their best. `bossHp` is the Quick Delve boss's
 * health share in all on top of PLACE_HP (a tier where EARLY_BOSS_HP x ENTRY_BOSS already gives as much adds nothing);
 * `bossHit` scales its hits where it adds health, so the longer fight costs about the same health. Quick Delve only.
 * Grid (90 runs each, median / wins / boss fight): 2.2 x1 1:34->2:12 78/90 0:57; 2.8 x0.65 (one trash room) 2:32 86/90
 * 1:22; two trash rooms, head start 0: 2.8 x0.65 2:38 86/90 1:16, 3.0 x0.6 2:43 86/90 1:25 (picked), 3.2 x0.55 2:51
 * 85/90 1:30. Logs: project files horders/design/batch8-fix6a/.
 */
export const QUICK_RUN = { bossHp: 3, bossHit: 0.6 };

/**
 * 24 Dec 2026: the class share of a raid boss (ENTRY_BOSS `lead`, `leadHit`) at the tiers a raid door offers under 15. Raid
 * doors open at levels 15-18, so the hero who picks a lower tier is that same hero: with heroes of the door's own level
 * an Emberwright's boss died in 24-41 s there, a Bulwark's in 36-66 s and a Cutwick's in 43-67 s, while the Lumen's and
 * the Slagbinder's ran 53-86 s. After, on fresh seeds, each class pools at 65-83 s in every raid. One share per place, since the gap was the same at every tier. Table: docs/design/balance.md
 * "Raid bosses under tier 15".
 * Later that day, for the casual player (roomfeel): the Crucible Bulwark's health 1.6 -> 1.3 (it won 74 of 112, boss 93 s),
 * the Crucible Slagbinder a softer row (5 of 16 at t8), the Strongroom's shares down about 14% (91-97 s), and the Smeltery a
 * little softer for the Bulwark and Slagbinder. Table: the same
 * section, "Casual players".
 * 25 Dec 2026 (batch 19 step 2b): the Lumen had no share, though a real one deals about twice the damage of the Bulwark or
 * Cutwick bot beside her, and her raid bosses died in 50-60 s at every tier. She has one now (tier 15 too), and so has the
 * Slagbinder in the Flue (56 s at t12-13). Table: balance.md "Party bosses, by leader".
 */
const RAID_LEAD = {
  crucible: { lead: { emberwright: 2.25, bulwark: 1.3, duskblade: 1.2, lumen: 1.25, slagbinder: 0.92 }, leadHit: { emberwright: 0.65, bulwark: 0.8, duskblade: 0.9, lumen: 0.9, slagbinder: 0.85 } },
  hoard: { lead: { emberwright: 2.5, bulwark: 1.9, duskblade: 1.38, lumen: 1.28 }, leadHit: { emberwright: 0.64, bulwark: 0.85, duskblade: 0.9, lumen: 0.9 } },
  smeltery: { lead: { emberwright: 2.4, bulwark: 1.8, duskblade: 1.5, lumen: 1.15 }, leadHit: { emberwright: 0.6, bulwark: 0.6, duskblade: 0.8, lumen: 0.8, slagbinder: 0.8 } },
  flue: { lead: { emberwright: 2.8, bulwark: 1.95, duskblade: 1.7, lumen: 1.35, slagbinder: 1.2 }, leadHit: { emberwright: 0.62, bulwark: 0.8, duskblade: 0.85, lumen: 0.8, slagbinder: 0.9 } },
} satisfies Partial<Record<DungeonId, { lead: Partial<Record<ClassId, number>>; leadHit: Partial<Record<ClassId, number>> }>>;

/**
 * Roadmap batch 4 step 2 (15 Dec 2026): boss fights 60-90 s at each solo place's entry tier and the two after it. At
 * those tiers the bosses died in 15-55 s (average skill, hero-t4/t6). `hp` is her health share on top of PLACE_HP,
 * EARLY_BOSS_HP and FOUNDRY_BOSS_HP; `hit` scales every hit in her fight, so the longer fight costs the hero about the
 * same health and the wins stay in batch 3 step 3's band. Not the opening, Boss Rush (its own bar) or a stress run.
 * Grid and reasons: docs/design/variety.md "Built: boss fights 60-90 s at the entry tiers".
 * Batch 12 step 2 (17 Dec 2026, gates.md G2): the gate's tiers for the three places whose doors moved (Glarewell 7,
 * Coldmarrow 10, Wrackline 13, their old doors) had no row, and the bosses died in 11-47 s (tools/matrix.ts, seeds 1-6,
 * average skill): Glarewell t7 Ember 20 / Cut 47 / Bul 44 / Lumen 23 / Slag 44, Coldmarrow t10 11/40/28/13/24, Wrackline t13
 * 20/29/16/43/25; the Pressworks t10 bot party 49 s, the Foundry t4 Lumen 59 s. Fight length is far from linear in
 * health (Ember at the Coldmarrow: x6 took 11 s to 154 s), so each class has its own share. `clsHit` (new) softens the
 * Emberwright's hits where her longer fight lost runs (Glarewell 2/6 -> 4/6, Wrackline 3/6 -> 4/6). After: every boss
 * cell 69-79 s in those places, Pressworks 71 s, Foundry Lumen 75 s; tools/matrix.ts now fails a boss under 60 s.
 */
/**
 * Batch 12 step 3a: `party` is a party's own share of her health for each listed class it holds (2+ heroes). The Iron Uncle
 * at t4 runs on the Emberwright: in Fill with bots' party for a Slagbinder (Bulwark, Lumen, Duskblade; no Emberwright)
 * he took 153 s (seeds 1-6), against 85 s with one; per hero the Emberwright dealt ~1300-2000 boss damage a second, the
 * Slagbinder ~400-500, the rest ~200-400. So his health is sized for a party without one and an Emberwright brings the rest.
 */
export const ENTRY_BOSS: Partial<Record<DungeonId, Record<number, { hp: number; hit: number; cls?: Partial<Record<ClassId, number>>; clsHit?: Partial<Record<ClassId, number>>; party?: Partial<Record<ClassId, number>>; lead?: Partial<Record<ClassId, number>>; leadHit?: Partial<Record<ClassId, number>> }>>> = {
  // Batch 17 step 11j (23 Dec 2026): Foundry t4 hit 0.57 -> 0.45 (t3 has 0.41); 33 of the casual's 96 losses came in her fight.
  // Lumen health 1.1 -> 1.2: softer hits cut her fight to 56 s on the gate's six seeds (65 s on 24); now 79 and 73 s.
  foundry: { 2: { hp: 2.0, hit: 0.44, cls: { emberwright: 0.71, slagbinder: 0.9 } }, 3: { hp: 2.1, hit: 0.41, cls: { emberwright: 0.8 } }, 4: { hp: 1.6, hit: 0.45, cls: { emberwright: 0.8, slagbinder: 0.8, lumen: 1.2 } } },
  // Batch 17 step 1b (22 Dec 2026): t4 hit 0.67 -> 0.45. Between t3's 0.35 and t5's 0.5 it was a spike: 35 of the casual's
  // 38 losses in 80 runs came at the Glass Heir. Table: docs/design/fight-danger.md "Batch 17 step 1b".
  // LUMEN_REACH and the cannon's 340 (24 Dec 2026): Slagbinder shares at Glarewell 7 (new, 0.95) and Coldmarrow 10 (1.13 -> 1.05), as his fights ran
  // 97 and 91 s on the gate seeds; seeds 1-24 now 67 and 72 s (68 and 79 before). Hoard 15's Emberwright lead 2.25 -> 2.4 (59 s on the gate, now 61).
  glarewell: { 3: { hp: 2.4, hit: 0.35, cls: { emberwright: 1.25 } }, 4: { hp: 1.4, hit: 0.45, cls: { emberwright: 1.15 }, clsHit: { duskblade: 0.75 } }, 5: { hp: 1.45, hit: 0.5, clsHit: { duskblade: 0.6 } }, 7: { hp: 1.45, hit: 0.6, cls: { emberwright: 1.8, lumen: 1.4, bulwark: 1.06, slagbinder: 0.95 }, clsHit: { emberwright: 0.45 } } },
  coldmarrow: { 4: { hp: 1.45, hit: 0.64, cls: { slagbinder: 1.35, lumen: 1.05 } }, 5: { hp: 1.4, hit: 0.67, cls: { slagbinder: 1.3 } }, 6: { hp: 1.25, hit: 0.77, cls: { slagbinder: 1.25, lumen: 1.2, emberwright: 1.15 } }, 10: { hp: 2.2, hit: 0.4, cls: { emberwright: 1.4, lumen: 1.1, duskblade: 0.85, slagbinder: 1.05 } } },
  // Batch F4 (21 Dec 2026): on the two-fight Wrackline map Lumen's t13 Hessa fight ran 108 s on the fast gate at 0.8 (main 73). 0.74: gate 87 s, gwrun probe seeds 1-12 65 s (main 92).
  // Batch 17 step 12b (23 Dec 2026): t13's class shares (1.5 / 1.29 / 0.88 / 0.74 / 1 before) re-fitted to a hero a player has
  // there (level 9-11; hero-t13 is level 13-19), see SOLO_TIER_SHARE. A party's health and every hit are unchanged.
  wrackline: { 5: { hp: 1.5, hit: 0.61, cls: { bulwark: 0.85, emberwright: 1.3 } }, 6: { hp: 1.45, hit: 0.64, cls: { emberwright: 1.2 } }, 7: { hp: 1.25, hit: 0.77, cls: { emberwright: 1.5 } }, 13: { hp: 2.3, hit: 0.4, cls: { emberwright: 0.68, bulwark: 0.54, duskblade: 0.7, lumen: 0.64, slagbinder: 0.68 }, clsHit: { emberwright: 0.65 } } },
  // Batch 13 step 3 (18 Dec 2026): t5-6 the same way as t4. The Slagbinder's Fill party (Bulwark, Lumen, Duskblade) ran
  // 106 s at t5 and 95-121 s at t6 (its long fights lost before; seeds 1-6); now 86 / 79 s, 6/6 wins each. The other four
  // leads all get the same party (Bulwark, Lumen, Duskblade, Emberwright): 75 / 69 s pooled (24 runs), wins 20 / 19 of 24.
  // Batch F step F5 (21 Dec 2026, two fights before the boss): t4-6 hp x0.77 (1.1/1.0/0.96 before); with fewer rooms
  // the party met him ~20 s slower to kill (84-106 s); now 66-90 s (seeds 1-6, each lead's party).
  // Group bosses 60-90 s (22 Dec 2026, thread "Fix group bosses dying too fast"): with no row at t10-15 the Iron Uncle died
  // in 30-58 s (tools/matrix.ts SWEEP=1 PLACES=hammerdeep, seeds 1-12, parties with an Emberwright). Rows there carry the
  // Emberwright share and much softer hits (0.6: at full hits the longer fight lost about half the runs): 55-93 s, wins
  // 288 -> 332 of 360.
  // Fair test heroes at t7-9 (22 Dec 2026): the sweep played hero-t6 there; with a hero a player has at each tier
  // (tools/heroes/matrix hero-t7/t8/t9) he died in 29-44 s to a party with an Emberwright, and the Slagbinder's party lost
  // 24 of 36. The t10 rows' shape, seeds 1-12: lead medians 57-81 s, wins 144 -> 175 of
  // 180. Hits 0.48, not t10's 0.6: with Fill with bots 0.6 cost the parties with an Emberwright runs (76 -> 61 of 144; 0.48: 89).
  // EMBER_REACH (24 Dec 2026): with the Emberwright's orbs held to the screen, t4 1.72 -> 1.65 (a Duskblade's party ran 90 s).
  // Every tier checked the same day: t6 2 -> 1.85, t12 1.8 -> 1.55, t15 1.8 -> 1.6. Four leads, seeds 1-18: 91 / 97 / 90 s -> 82 / 82 / 80 s,
  // wins 62 / 61 / 64 -> 62 / 69 / 70 of 72.
  // Batch 20 step 4 (25 Dec 2026): t7 1.98 -> 1.7. All four leads but the Slagbinder bring the same party, and it took 86-93 s
  // for each of them. docs/design/balance.md "The last ten boss lengths".
  // t4 slagbinder (25 Dec 2026): his party has no Emberwright and sat on the 60 s floor (62 s). balance.md "The Slagbinder's play-changers".
  hammerdeep: { 4: { hp: 0.85, hit: 0.5, party: { emberwright: 1.65, slagbinder: 1.12 } }, 5: { hp: 0.78, hit: 0.56, party: { emberwright: 1.8 } }, 6: { hp: 0.75, hit: 0.57, party: { emberwright: 1.85 } },
    7: { hp: 0.88, hit: 0.48, party: { emberwright: 1.7 } }, 8: { hp: 0.88, hit: 0.48, party: { emberwright: 1.95 } }, 9: { hp: 0.86, hit: 0.48, party: { emberwright: 2 } },
    10: { hp: 0.9, hit: 0.6, party: { emberwright: 1.7 } }, 11: { hp: 0.8, hit: 0.6, party: { emberwright: 1.55 } }, 12: { hp: 0.8, hit: 0.6, party: { emberwright: 1.55 } }, 13: { hp: 1, hit: 0.6, party: { emberwright: 1.6 } }, 14: { hp: 1, hit: 0.6, party: { emberwright: 1.6 } }, 15: { hp: 0.8, hit: 0.6, party: { emberwright: 1.6 } } },
  // Batch 5 step 1b (15 Dec 2026): the two group places at the tiers a level 9-18 hero plays them. Not entry tiers: the
  // bot party (average skill, gear for the tier) won Cousin Fork's Ashvents 8/8 at t10 and t13 and lost Cousin Stamp's
  // Pressworks 6/8 at t10 and 7/8 at t15 (every loss in his fight). Rows from t10 up; t16 reads t15's. Pressworks t15-16 are step 3's bot-fill row (0.75/0.8).
  // After (seeds 1-16, bulwark/lumen/duskblade/emberwright, tools/group.ts, hero-t10 at t10, hero-t13 at t13/t15): Ashvents
  // t10 12/16, t13 12/16; Pressworks t10 12/16, t13 12/16, t15 11/16. There are no t15 heroes, so t15 was measured two
  // tiers under-geared: a real t15 party may find it easier. Gear moves these more than the rows (Ashvents t12: 1/8 on
  // hero-t10, 8/8 on hero-t13). Logs: /mnt/project-files/horders/classes/group-bosses-1b/.
  // Batch 13 step 3 (18 Dec 2026): each lead's own Fill with bots party (tools/matrix.ts SWEEP=1 PLACES=ashvents; the
  // Ashvents opens at level 9, so hero-t10 from t7). A party with an Emberwright keeps the old health exactly (hp is the old row / party); the
  // Slagbinder's party (none) ran 106-128 s at t7-9 and is now 66-83 s at t7-13. From t10 the bot party lost half its
  // fights to Cousin Fork (wins 6/12 t11, 5/12 t13, every loss in his fight), so his hits are softer there: 11/12 each.
  // Measured t7, t9, t11, t13 (seeds 1-3 per lead); t8, t10, t12 and t14-16 sit between or repeat t13.
  // Batch F step F7 (21 Dec 2026, two fights before the boss): every row x0.85 (the `0.85 *`); with the map alone the
  // parties lost 9 of 90 runs in her fight (t7/10/13, seeds 1-6), now 3 (main 1).
  // Group bosses 60-90 s (22 Dec 2026): t10 x1.1 health, hits 0.92 -> 0.8 (Emberwright/Duskblade/Lumen leads ran 42-61 s;
  // seeds 1-12 now 56-74 s, wins 35 -> 39 of 60).
  // Batch 16 step 5zzzq (23 Dec 2026): her moves take turns (World.forkTurn), so parties live through longer fights; the
  // parties with an Emberwright ran 80-99 s at t7-9 and t11, so their health there is about 8% less. With
  // turns alone a player who stood still won 7 of 8 at t9 (main 1), so one blow at a time hits harder at t7-11 and t13.
  // Table: docs/design/first-sight.md "Batch 16 step 5zzzq".
  // Batch 20 step 4 (25 Dec 2026): t15 with a real Bulwark leading ran 96 s, the same party under the other leads 78-83 s, so he
  // brings a `lead` share there.
  ashvents: {
    7: { hp: 0.85 * 2 / 1.56, hit: 1.1, party: { emberwright: 1.42 } }, 8: { hp: 0.85 * 1.75 / 1.5, hit: 1.1, party: { emberwright: 1.36 } }, 9: { hp: 0.85 * 1.55 / 1.46, hit: 1.1, party: { emberwright: 1.34 } },
    10: { hp: 1.1 * 0.85 * 1.2 / 1.4, hit: 1.04, party: { emberwright: 1.4 } }, 11: { hp: 0.85 * 1.25 / 1.39, hit: 1.05, party: { emberwright: 1.3 } }, 12: { hp: 0.85 * 1.3 / 1.35, hit: 0.92, party: { emberwright: 1.25 } },
    13: { hp: 0.85 * 1.35 / 1.31, hit: 1.1, party: { emberwright: 1.31 } }, 14: { hp: 0.85 * 1.35 / 1.31, hit: 0.92, party: { emberwright: 1.31 } }, 15: { hp: 0.85 * 1.35 / 1.31, hit: 0.92, party: { emberwright: 1.31 }, lead: { bulwark: 0.85 } }, 16: { hp: 0.85 * 1.35 / 1.31, hit: 0.92, party: { emberwright: 1.31 } },
  },
  // Batch 13 step 3: the Slagbinder's party ran 115-117 s at t10/t12 (seeds 1-3), now 78-81 s; parties with an Emberwright
  // unchanged (hp x party). t14-15 measured 66-67 s for both parties, no change.
  // Batch 13 step 3b (18 Dec 2026): at t10-12 (hero-t10, the Pressworks opens at level 12) the parties with an Emberwright
  // lost half their runs, every loss in Cousin Stamp's fight: wins 14/24, 12/24, 17/48 (seeds 1-6, 1-12 at t12). Softer
  // hits (t12 also 10% less health): 34/48, 36/48, 40/48 on seeds 1-12, boss median 81 / 67 / 77 s; Slagbinder's party
  // 11-12 of 12, 74 / 59 / 70 s. Probe: tools/pt/gp.ts (project files horders/classes/batch13-step3b/).
  // Batch F step F6 (21 Dec 2026, fewer-fights.md "F6"): two fights before Oskel (TWO_FIGHT_TUNE.pressworks), so every
  // tier's health share x0.8 (was 1, 0.75, 0.72, 0.85 /1.3 at t10-13 and 0.75 at t14-16): at the old share the party won
  // 63/90 (main 74) on seeds 1-6 at t10/13/16; x0.9 at t13-16 39/60 there (x0.8 50/60); x0.8 everywhere 76/90.
  // Group bosses 60-90 s (22 Dec 2026): t13 x1.12 health, hits 1 -> 0.7 (Oskel ran 40-57 s; seeds 1-12 now 52-69 s, wins
  // 36 -> 44 of 60).
  // Batch 17 step 2 (22 Dec 2026): hits 0.72 / 0.75 / 0.68 -> 0.5 / 0.52 / 0.5 at t10-12 (an all-average party won 10 of 24
  // at t10, now 22), and t11 x1.1 health (its fights ran 51-52 s for two leads). fight-danger.md "Batch 17 step 2".
  // Batch 19 step 2b (25 Dec 2026): no `party` split here any more. It gave the Slagbinder's party (the one with no Emberwright)
  // 1 / 1.3 of the health, and that party killed him in 47-56 s at t10-13; the others keep the health they had. t14-15 more
  // health, softer hits (t14's 0.92 stood between 0.7 and 0.8). Table: docs/design/balance.md "Party bosses, by leader".
  pressworks: { 10: { hp: 0.8, hit: 0.5 }, 11: { hp: 1.1 * 0.6, hit: 0.52 }, 12: { hp: 0.576, hit: 0.5 }, 13: { hp: 1.12 * 0.68, hit: 0.7 }, 14: { hp: 0.72, hit: 0.6 }, 15: { hp: 0.65, hit: 0.6 }, 16: { hp: 0.6, hit: 0.8 } },
  // Batch 5 step 3 (15 Dec 2026, bots fill every raid and the Pressworks): these doors open by level (openLevel 12-18),
  // when a hero holds tier 15 (batch 4 step 6d's 5-hour run). There a bot-filled raid boss died in 16-46 s and the
  // Strongroom/Crucible won 39/40 and 31/40; the Pressworks' Cousin Stamp wiped the party (7/40 wins). Average-skill
  // lead + fillClasses bots in standInGear, hero-t13, rotating Omens, seeds 1-8 x 5 lead classes, before -> after:
  // Crucible 31 -> 23/40, Strongroom 39 -> 28/40, Smeltery 19 -> 20/40, Flue 28 -> 22/40 (bosses ~50-90 s),
  // Pressworks 7 -> 29/40 (boss 41-220 s, Downstroke turns). Probe: horders/design/batch5-raid-bots/ in project files.
  // Tiers 13-14 (15 Dec 2026, follow-up): the raid bosses still died in 13-49 s there. Same probe, seeds 1-8 x 5 leads,
  // wins /40 before -> after: Crucible t13 40 -> 31, t14 40 -> 29; Strongroom 40 -> 30, 40 -> 27; Smeltery (4 seeds
  // before: 12/20, 11/20) -> 25, 23; Flue (17/20, 14/20) -> 30, 23. Boss medians ~55-70 s. Pressworks t13-14 were
  // already 12/20 and 15/20 with step 1b's rows (boss ~50-80 s), unchanged. Bulwark/Slagbinder leads trail only because
  // their hero-t13 test files are level 13-14 (the bots take the lead's level): with level-19 bots they win 35/48.
  // Logs: /mnt/project-files/horders/classes/raid-t13-14/.
  // Batch 6 step 1 (15 Dec 2026): every tier a raid door offers (its unlockTier up to 16) and the Ashvents from 7. A
  // level 15-18 player can pick a raid from its unlock tier, and there the bosses died in 9-36 s (batch 5 panel: Crucible
  // ~18 s, Strongroom ~13 s at t12) and Cousin Fork in 34-45 s at t7-9. Same probe (avg lead + fill bots, hero-t13 for
  // raids, hero-t10 for the Ashvents), seeds 1-8 x 5 leads, boss median s / wins of 40, before -> after:
  // Crucible t8 12 s 40/40 -> 65 s 26/40, t10 20 s 40/40 -> 61 s 31/40, t12 24 s 40/40 -> 63 s 25/40, t16 30 s -> 74 s 25/40;
  // Strongroom t9 12 s -> 60 s 29/40, t10 14 s -> 61 s 29/40, t12 18 s -> 60 s 31/40, t16 23 s -> 67 s 26/40;
  // Smeltery t10 22 s -> 62 s 26/40, t12 28 s -> 64 s 26/40, t16 36 s (5/20 wins) -> 73 s 25/40;
  // Flue t11 21 s -> 67 s 31/40, t12 25 s -> 62 s 28/40, t16 32 s -> 80 s 23/40;
  // Ashvents t7 34 s 20/20 -> 78 s 28/40, t9 45 s 20/20 -> 72 s 30/40. In the median won fight Swallow comes 3x,
  // Decree 6-8x, Cousin Fork's vents (Flame Bridge, Scatter Embers) 4-5x. Tiers 9 (Crucible), 11 and Ashvents 8 sit
  // between measured rows. Logs: /mnt/project-files/horders/classes/raid-all-tiers/.
  // Batch 13 step 3b (18 Dec 2026) measured those (Fill with bots per lead, seeds 1-6): Emberwright parties 63-73 s,
  // 15-24 of 24 wins; Slagbinder parties 69-93 s. No change; table in docs/design/balance.md.
  // Batch 17 step 11m (23 Dec 2026): `lead` and `leadHit`, the share of the one real hero in a Fill with bots run, by class.
  // Players first meet the raids at tier 15 (the doors open by level), and there an Emberwright's bosses died in 33-38 s,
  // a Bulwark's in 47-52 s past the Crucible, while a Slagbinder's ran 73-89 s: one health for all can't fit. Casual
  // player, heroes of the door's own level, seeds 1-16: every lead 61-89 s now. Only tier 15, and only one real hero;
  // parties of real players keep the row. Table: docs/design/fight-danger.md "Batch 17 step 11m".
  // EMBER_REACH (24 Dec 2026): the Crucible's Emberwright lead 2.1 -> 1.95; with her shorter reach the fight ran 91 s (gate), now 86.
  crucible: { 8: { hp: 5.5, hit: 0.75, ...RAID_LEAD.crucible }, 9: { hp: 4.6, hit: 0.72, ...RAID_LEAD.crucible }, 10: { hp: 3.8, hit: 0.68, ...RAID_LEAD.crucible }, 11: { hp: 3.5, hit: 0.66, ...RAID_LEAD.crucible }, 12: { hp: 3.3, hit: 0.65, ...RAID_LEAD.crucible }, 13: { hp: 2.8, hit: 0.6, ...RAID_LEAD.crucible }, 14: { hp: 2.5, hit: 0.6, ...RAID_LEAD.crucible }, 15: { hp: 2.5, hit: 0.6, lead: { emberwright: 1.95, lumen: 1.12 }, leadHit: { emberwright: 0.65, bulwark: 0.75, lumen: 0.85 } }, 16: { hp: 2.5, hit: 0.45 } },
  hoard: { 9: { hp: 5.5, hit: 0.95, ...RAID_LEAD.hoard }, 10: { hp: 5, hit: 0.95, ...RAID_LEAD.hoard }, 11: { hp: 4.4, hit: 0.9, ...RAID_LEAD.hoard }, 12: { hp: 3.9, hit: 0.85, ...RAID_LEAD.hoard }, 13: { hp: 3.3, hit: 0.85, ...RAID_LEAD.hoard }, 14: { hp: 3.3, hit: 0.8, ...RAID_LEAD.hoard }, 15: { hp: 3, hit: 0.65, lead: { emberwright: 2.4, bulwark: 1.7, duskblade: 1.4, lumen: 1.1 }, leadHit: { emberwright: 0.64, bulwark: 0.8, duskblade: 0.85, lumen: 0.95 } }, 16: { hp: 3, hit: 0.6 } },
  smeltery: { 10: { hp: 3.2, hit: 0.37, ...RAID_LEAD.smeltery }, 11: { hp: 2.9, hit: 0.35, ...RAID_LEAD.smeltery }, 12: { hp: 2.6, hit: 0.33, ...RAID_LEAD.smeltery }, 13: { hp: 2.3, hit: 0.37, ...RAID_LEAD.smeltery }, 14: { hp: 2, hit: 0.37, ...RAID_LEAD.smeltery }, 15: { hp: 2, hit: 0.4, lead: { emberwright: 2, bulwark: 1.35, duskblade: 1.3, lumen: 1.12 }, leadHit: { emberwright: 0.58, bulwark: 0.55, duskblade: 0.75, lumen: 0.75, slagbinder: 0.8 } }, 16: { hp: 2, hit: 0.27 } },
  flue: { 11: { hp: 3.3, hit: 0.39, ...RAID_LEAD.flue }, 12: { hp: 2.8, hit: 0.39, ...RAID_LEAD.flue }, 13: { hp: 2.5, hit: 0.39, ...RAID_LEAD.flue }, 14: { hp: 2.5, hit: 0.37, ...RAID_LEAD.flue }, 15: { hp: 2.5, hit: 0.37, lead: { emberwright: 2, bulwark: 1.7, duskblade: 1.2, lumen: 1.15 }, leadHit: { emberwright: 0.62, bulwark: 0.68, duskblade: 0.85, lumen: 0.7 } }, 16: { hp: 2.5, hit: 0.28 } },
};

/**
 * Batch 13 step 2 (17 Dec 2026): bosses 60-90 s at every tier a solo door offers. The gate (tools/matrix.ts) plays one
 * tier per place, and ENTRY_BOSS has rows only near each door; at the other tiers (Kiln 4-15, Foundry 5-15, Glarewell 6
 * and 8-15, Coldmarrow 7-9 and 11-15, Wrackline 8-12 and 14-15) the bosses died in 5-55 s (tools/matrix.ts SWEEP=1, seeds
 * 1-3, average skill, nearest hero file). `hp` is her health share per tier (a tier between two listed ones reads the
 * lower one), `cls` a solo hero's class share at every tier of the curve. Her hits scale by TIER_BOSS_HIT / hp^hitK (never
 * over 1), so the longer fight costs about the same health, as ENTRY_BOSS rows do (hit x hp ~0.9 there). The Kiln
 * Mother's fight grows far slower than her health (fight time ~ hp^0.5-0.6, against ~hp^1.2-1.5 elsewhere), so her
 * hits shrink with the square root (hitK 0.5) and she needs 2.6-3.7x. Fitted in three rounds of the sweep (seeds 1-3,
 * tiers 4-15, log-log per tier, then a light smoothing across neighbouring tiers). Boss cells off the ENTRY_BOSS tiers
 * inside 60-90 s: 7 of 113 before (odd tiers), 158 of 227 after (every tier); wins on the odd tiers 296 -> 289 of 360.
 * The misses left are mostly one class at one tier on 3 seeds (noise) and hero-file steps (Foundry Emberwright slow on
 * hero-t4/t6, fast on hero-t10/t13). A tier with an ENTRY_BOSS row (or the Kiln's KILN_BOSS_HP tiers) keeps that row.
 * Batch 13 step 2b (17 Dec): `band`, a class's own share by gear band on top of `cls` (keyed by the band's first tier:
 * 4 = hero-t4 gear, 6 = hero-t6, 10 = hero-t10, 13 = hero-t13; a tier reads the band at or under it). One `cls` per class
 * could not fit both its under-geared and its geared tiers (Coldmarrow Lumen 17-49 s on hero-t6, Bulwark 89-124 s on
 * hero-t13). Fitted on seeds 1-6, one round per band (fight ~ hp^1.3, the Kiln Mother ~ hp^0.55), then backed off where
 * wins fell: boss cells inside 60-90 s 164 -> 188 of 235, wins 1155 -> 1144 of 1410. The Kiln's Emberwright keeps one
 * share: a longer fight there lost (t6-t11 wins 6 -> 3 of 6 at x1.3-1.45). The misses left are single tiers inside a band.
 * Table: docs/design/balance.md "Bosses 60-90 s at every solo tier".
 */
export const TIER_BOSS: Partial<Record<DungeonId, { hp: Record<number, number>; cls?: Partial<Record<ClassId, number>>; band?: Partial<Record<ClassId, Record<number, number>>>; hitK?: number }>> = {
  kiln: { hp: { 4: 3.21, 5: 3.47, 6: 3.65, 7: 3.74, 8: 3.41, 9: 2.77, 10: 2.62, 11: 2.82, 12: 3.25, 13: 3.55, 14: 3.28, 15: 3.14 }, cls: { emberwright: 1.9, duskblade: 0.78, slagbinder: 0.75, bulwark: 0.78, lumen: 1.0 }, band: { lumen: { 4: 1.15, 6: 1, 10: 1.12, 13: 1 }, slagbinder: { 4: 1.4, 6: 1, 10: 1.25, 13: 1.5 } }, hitK: 0.5 },
  foundry: { hp: { 5: 1.6, 6: 1.72, 7: 1.73, 8: 1.59, 9: 1.56, 10: 1.79, 11: 1.98, 12: 2.07, 13: 2.14, 14: 2.02, 15: 1.92 }, cls: { emberwright: 0.9, lumen: 1.03, slagbinder: 0.81, duskblade: 1.04, bulwark: 1.14 }, band: { emberwright: { 4: 0.9, 6: 1, 10: 1.14, 13: 1.1 }, bulwark: { 4: 0.8, 6: 1.29, 10: 0.88, 13: 1.1 }, lumen: { 4: 1, 6: 1, 10: 0.9, 13: 1 }, slagbinder: { 4: 1.17, 6: 1, 10: 1, 13: 1 } } },
  glarewell: { hp: { 6: 1.72, 8: 1.5, 9: 1.54, 10: 1.77, 11: 1.7, 12: 1.76, 13: 2.07, 14: 2.08, 15: 1.78 }, cls: { emberwright: 1.37, lumen: 1.14, duskblade: 0.93, bulwark: 0.82, slagbinder: 0.86 }, band: { emberwright: { 6: 1, 10: 1, 13: 1.1 }, slagbinder: { 6: 1, 10: 1.13, 13: 1 } } },
  coldmarrow: { hp: { 7: 1.48, 8: 1.47, 9: 1.42, 11: 1.97, 12: 2.1, 13: 2.41, 14: 2.39, 15: 2.1 }, cls: { emberwright: 1.09, bulwark: 0.99, slagbinder: 1.01, duskblade: 0.79, lumen: 0.78 }, band: { emberwright: { 6: 1, 10: 1, 13: 1.05 }, duskblade: { 6: 1, 10: 1, 13: 1.14 }, bulwark: { 6: 1.23, 10: 1, 13: 0.74 }, lumen: { 6: 1.79, 10: 1.3, 13: 1.27 }, slagbinder: { 6: 1, 10: 1.12, 13: 1.11 } } },
  wrackline: { hp: { 8: 1.45, 9: 1.42, 10: 1.63, 11: 1.76, 12: 1.54, 14: 2.01, 15: 1.85 }, cls: { emberwright: 1.3, lumen: 0.8, bulwark: 0.96, duskblade: 0.8, slagbinder: 0.85 }, band: { emberwright: { 6: 0.84, 10: 1, 13: 1.27 }, duskblade: { 6: 0.89, 10: 1.11, 13: 1 }, lumen: { 6: 0.8, 10: 1, 13: 1 }, slagbinder: { 6: 1, 10: 1.1, 13: 1 } } },
};
export const TIER_BOSS_HIT = 0.9;

/**
 * Batch 15 step 7 (19 Dec 2026): bosses 60-90 s at every solo tier, one tier at a time. The batch 13 bands left single
 * tiers off (and the doors moved since, so the sweep now starts at each place's unlock tier: 325 cells). A class's share
 * of her health at one tier, for a solo hero (not a Key run), on top of the ENTRY_BOSS or TIER_BOSS row (or alone where a
 * tier has no row, the Kiln's 2-3). Fitted only where BOTH seed halves (1-6 and 7-12) of tools/matrix.ts SWEEP=1 agree the
 * fight is off (their geometric mean outside 62-88 s, or both out on the same side): one 6-seed median swings 30%+ (Foundry
 * Lumen t7: 57 s on seeds 1-6, 96 s on 7-12), so a single half is not fitted. Fight ~ hp^1.3 (the Kiln Mother ~ hp^0.55).
 * A longer fight (share over 1) hits softer by the square root (soloTierHit), so the extra time costs about the same health.
 * Table: docs/design/balance.md "Bosses 60-90 s at every solo tier, tier by tier".
 * Batch 16 step 3: tiers 2-3 re-fitted for a hero a player has there (tools/heroes/matrix hero-t2/hero-t3, not gearless):
 * docs/design/balance.md "A hero a player has at tiers 2-3".
 * Batch 13 fix step 4a (22 Dec 2026): 75 cells re-fitted after "fewer, bigger fights" (batch F, 21 Dec). A solo hero now
 * meets the Kiln Mother and the Dowager Bellows a level lower, and only Kiln t1-3 and Foundry t2-6 were re-fitted then.
 * Tiers 7-9 are fitted to the hero-t7/8/9 files (they played hero-t6, up to three tiers behind on gear, and the bosses
 * fell in 17-55 s to the new ones), so the Emberwright's shares there go past 2.
 * Table: docs/design/balance.md "Solo bosses after two fights before the boss".
 * Batch 17 step 11g (23 Dec 2026): Foundry Emberwright t4 1 -> 1.1. Named Hunt now keeps its promise, so the hero comes to her
 * with one more rare drop and she fell in 54 s on seeds 1-24 (62 before).
 * Batch 17 step 12b (23 Dec 2026): Wrackline t11-14 re-fitted to a hero a player has there (tools/heroes/matrix climb-t11 to
 * climb-t14, level 7-10). They were fitted on hero-t10/t13 (the Emberwright's t13 file is level 19), so in hour two Aunt Ebb ran
 * 100-190 s and Spring Tide, a share of health every 21 s, felled the hero. Table: docs/design/loot-chase.md section 36.
 * Batch 17 step 12d (23 Dec 2026): tiers 11-14 of the other four places the same way, on the climb files. The Emberwright's
 * sit low in the 60-90 s, because on played saves her fights run 10-30 s longer than here. Tier 15 stays on hero-t13: a hero
 * passes 11-14 once but plays 15 for good. Table: docs/design/loot-chase.md section 38.
 * 24 Dec 2026: the Slagbinder's cannon now stops at the screen's edge (SLAG_KIT.cannonRange 460 -> 340), and his Kiln Mother fights
 * grew. Kiln t3 1.6 -> 1.4, t4 1 -> 0.9, t5 1 -> 0.85. Before the shorter cannon / with it / now, average bot: boss 91 / 100 / 86 s and
 * wins 21 / 18 / 21 of 24 at t5, boss 82 / 90 / 80 s at t4; no gear at t3 38 / 27 / 38 of 64 wins
 * (fresh seeds 33 before, 30 now). Tiers 1, 2 and 6 had not moved.
 * Then every solo tier for the three classes whose reach was cut (seeds 1-36): seven more ran 91-101 s and are now 66-86 s. Table:
 * docs/design/balance.md "Bosses after the shorter reach".
 * 25 Dec 2026: the Emberwright with LONG_POKER.big: Glarewell t3 0.74 -> 0.8; Foundry t2-6 0.97, 0.92, 1.1, 1, 0.81 -> 1.3, 1.27, 1.35, 1.25, 0.95. Table: docs/design/balance.md "The Long Poker on bosses".
 * 25 Dec 2026: Glarewell Cutwick t8 1 -> 1.25 (boss 53 -> 69 s), and t7 Bulwark 1.12, Slagbinder 1.06 (55 and 59 s on the gate's seeds). Table: docs/design/balance.md "Glarewell's ring rooms were all shadow".
 * 25 Dec 2026: Kiln Cutwick t2 1.26 -> 0.9 (102 s for the average player on hero-t2) and t3 1.38 -> 1.3, Bulwark t3 2 -> 1.7. Table: docs/design/balance.md "Staying at the Kiln".
 * 25 Dec 2026 (batch 19 step 2a): 10 cells off 60-90 s on every set of seeds re-fitted, 8 of them up. The three old tier 15 shares stay on
 * Delver's Keys (KEYS.bossOwn), and FIRST_TOP keeps a first visit's boss as it was (Coldmarrow Bulwark: a little shorter). Table: docs/design/balance.md "Solo bosses off their length".
 * 25 Dec 2026 (batch 19 step 2e): Emberwright, after her play-changers were evened: Foundry t4 1.35 -> 1.52, t8 2.2 -> 2.4, Coldmarrow t5 1.25, Wrackline t13 1.22. Table: docs/design/balance.md "The Emberwright's play-changers".
 * 25 Dec 2026 (batch 20 step 4): Foundry t10 Emberwright 0.86 -> 1.22, Glarewell t4 Lumen 1.16, Coldmarrow t4 Lumen 1.22 -> 1.38 and t14 Cutwick 0.83 -> 0.69,
 * Wrackline t12 Lumen 1.13. And the Emberwright's cells that #1746 moved: Foundry t3, t5-7 and t9 up 14-20%, t12-14 up 11-26%, Wrackline t15 0.8 -> 0.92
 * (KEYS.bossOwn and FIRST_TOP keep Keys and first visits as they were), Kiln t10 0.96 -> 0.7. Table: docs/design/balance.md "The last ten boss lengths".
 */
export const SOLO_TIER_SHARE: Partial<Record<DungeonId, Partial<Record<ClassId, Record<number, number>>>>> = {
  kiln: { emberwright: { 2: 1.25, 3: 1.32, 4: 0.65, 5: 0.57, 6: 0.52, 7: 0.72, 10: 0.7, 11: 0.52, 12: 0.5, 13: 0.5, 14: 0.5, 15: 0.6 }, duskblade: { 2: 0.9, 3: 1.3, 10: 1.47, 13: 0.74 }, bulwark: { 2: 1.21, 3: 1.7, 10: 1.51, 11: 0.79, 12: 0.65, 13: 0.5, 14: 0.51 }, lumen: { 2: 1.4, 3: 1.19, 5: 0.81, 6: 0.78, 10: 0.93, 11: 0.9, 12: 0.62, 13: 0.66, 14: 0.65 }, slagbinder: { 2: 1.18, 3: 1.4, 4: 0.9, 5: 0.85, 11: 0.66, 12: 0.6, 13: 0.5, 14: 0.5, 15: 0.72 } },
  foundry: { emberwright: { 2: 1.3, 3: 1.45, 4: 1.52, 5: 1.5, 6: 1.08, 7: 1.95, 8: 2.4, 9: 2.55, 10: 1.22, 11: 0.77, 12: 0.8, 13: 0.86, 14: 0.96, 15: 1 }, duskblade: { 2: 0.89, 3: 1.07, 8: 1.19, 9: 1.19, 10: 1.17, 12: 0.96, 14: 0.92, 15: 1.2 }, bulwark: { 2: 0.68, 6: 0.74, 7: 0.75, 8: 0.86, 9: 0.73, 11: 0.85, 12: 0.84, 13: 0.58, 14: 0.63, 15: 0.73 }, lumen: { 2: 0.73, 3: 1.11, 4: 0.88, 7: 1.24, 8: 1.47, 9: 1.3, 10: 1.15, 12: 1.11, 14: 0.9, 15: 0.83 }, slagbinder: { 2: 0.76, 3: 0.64, 10: 0.97, 11: 0.85, 12: 0.72, 13: 0.7, 14: 0.79, 15: 0.84 } },
  glarewell: { emberwright: { 3: 0.8, 4: 1.18, 5: 1.1, 7: 1.35, 8: 2, 9: 2.15, 10: 1.26, 11: 0.9, 12: 0.84, 13: 0.66, 14: 0.63, 15: 1.01 }, duskblade: { 3: 0.96, 7: 1.21, 8: 1.25, 9: 1.17, 10: 1.17, 14: 0.93, 15: 1.24 }, bulwark: { 3: 0.69, 4: 0.86, 5: 0.82, 7: 1.12, 8: 1.41, 9: 1.29, 10: 1.36, 12: 0.9, 13: 0.82, 14: 0.82 }, lumen: { 3: 1.01, 4: 1.16, 7: 1.28, 8: 1.4, 9: 1.59, 10: 1.23, 11: 1.12, 12: 1.13, 13: 0.99 }, slagbinder: { 3: 0.75, 5: 0.84, 7: 1.18, 8: 1.15, 11: 0.77, 12: 0.72, 13: 0.73, 14: 0.69 } },
  coldmarrow: { emberwright: { 4: 1.45, 5: 1.25, 6: 0.94, 7: 1.72, 8: 2.2, 9: 2.5, 10: 0.78, 11: 0.99, 12: 0.85, 13: 0.67, 14: 0.72 }, duskblade: { 8: 1.23, 9: 1.4, 13: 0.82, 14: 0.69 }, bulwark: { 8: 1.09, 11: 0.88, 12: 0.85, 13: 0.96, 15: 1.07 }, lumen: { 4: 1.38, 5: 1.36, 7: 1.02, 8: 1.22, 9: 1.17, 10: 0.94, 11: 1.12, 12: 0.92, 13: 0.97, 14: 0.92 }, slagbinder: { 7: 1.21, 8: 1.34, 9: 1.28, 12: 0.94, 13: 0.8, 14: 0.76, 15: 0.93 } },
  wrackline: { emberwright: { 7: 1.48, 8: 2.2, 9: 2.26, 10: 1.19, 11: 0.75, 12: 0.93, 13: 1.22, 14: 0.5, 15: 0.92 }, duskblade: { 8: 1.36, 9: 1.38, 11: 0.92, 14: 0.95, 15: 1.29 }, bulwark: { 6: 0.82, 8: 0.93, 9: 0.89, 10: 0.85, 11: 0.62, 12: 0.63, 14: 0.52, 15: 0.68 }, lumen: { 6: 0.92, 7: 1.19, 8: 1.65, 9: 1.53, 12: 1.13, 14: 0.8 }, slagbinder: { 7: 1.18, 8: 1.24, 11: 0.85, 14: 0.8, 15: 1.21 } },
};
/**
 * Batch 17 step 12f (23 Dec 2026): a first visit to tier 15. SOLO_TIER_SHARE's tier 15 is sized for the hero who plays it for
 * good (hero-t13, level 13-19); a hero climbing up to it is level 10-12, and her fight ran 90-131 s for them. Until they have
 * won tier 15 in a place (World.firstClear), a lone hero up to `level` meets a boss with this share of her health there, and
 * the softer hits of tier 14 (HARDER.early). Stronger heroes, wins after the first, Keys and parties are unchanged.
 * Fitted on tools/heroes/matrix climb-t15 (FIRST=1 SWEEP=1 npx tsx tools/matrix.ts). Table: docs/design/loot-chase.md section 41.
 */
export const FIRST_TOP: { level: number; boss: Partial<Record<DungeonId, Partial<Record<ClassId, number>>>> } = {
  level: 12,
  boss: {
    kiln: { emberwright: 0.73, duskblade: 0.69, bulwark: 0.85, lumen: 0.69, slagbinder: 0.72 },
    foundry: { emberwright: 0.74, duskblade: 0.69 },
    glarewell: { emberwright: 0.78, duskblade: 0.7, bulwark: 0.87, slagbinder: 0.81 },
    coldmarrow: { emberwright: 0.82, duskblade: 0.69, slagbinder: 0.95 },
    wrackline: { emberwright: 0.52, duskblade: 0.71, bulwark: 0.88, slagbinder: 0.95 },
  },
};
/**
 * 25 Dec 2026: a lone hero's share of a boss's hits at one tier, on top of the row and soloTierHit (not on a Key run). The
 * Glass Heir's hits on the Emberwright jumped about 2.5 times from tier 7 (whose ENTRY_BOSS row has clsHit 0.45) to tier 8
 * (TIER_BOSS has no such share) while her fight stayed as long: a casual won 12 of 32 at tier 8 and 14 of 32 at tier 9, all but
 * one loss at the boss. Table: docs/design/balance.md "The Glarewell for casual players".
 */
export const SOLO_TIER_HIT: Partial<Record<DungeonId, Partial<Record<ClassId, Record<number, number>>>>> = {
  // Batch 20 step 4 (25 Dec 2026): her Foundry fights got longer at t6-9 (SOLO_TIER_SHARE); without this a casual lost more of them.
  foundry: { emberwright: { 6: 0.8, 7: 0.8, 8: 0.8, 9: 0.8 } },
  glarewell: { emberwright: { 8: 0.5, 9: 0.5 } },
};
/** A longer solo fight's hits (share over 1) soften by the square root; a shorter one keeps its hits. */
export const soloTierHit = (share: number): number => (share > 1 ? 1 / Math.sqrt(share) : 1);

/** TIER_BOSS's row for this place and tier, as an ENTRY_BOSS row (undefined off the curve). */
export function tierBoss(place: DungeonId, tier: number): { hp: number; hit: number; cls?: Partial<Record<ClassId, number>>; clsHit?: Partial<Record<ClassId, number>>; party?: Partial<Record<ClassId, number>>; lead?: Partial<Record<ClassId, number>>; leadHit?: Partial<Record<ClassId, number>> } | undefined {
  const t = TIER_BOSS[place];
  if (!t) return undefined;
  const at = Object.keys(t.hp).map(Number).filter((k) => k <= tier).sort((a, b) => b - a)[0];
  if (at === undefined) return undefined;
  const hp = t.hp[at];
  // Batch 13 step 2b: a class's own share by gear band (`band`, keyed by the band's first tier) on top of `cls`.
  let cls = t.cls;
  if (t.band) {
    cls = { ...t.cls };
    for (const [c, b] of Object.entries(t.band) as [ClassId, Record<number, number>][]) {
      const k = Object.keys(b).map(Number).filter((x) => x <= tier).sort((x, y) => y - x)[0];
      if (k !== undefined) cls[c] = (cls[c] ?? 1) * b[k];
    }
  }
  return { hp, hit: Math.min(1, TIER_BOSS_HIT / dpow(hp, t.hitK ?? 1)), cls };
}

export const PLACE_HP: Partial<Record<DungeonId, { foes: number; boss: number; cls?: Partial<Record<ClassId, number>>; kinds?: Partial<Record<EnemyKind, number>> }>> = {
  // 29 Nov (CP5 Glarewell roster, docs/design/glarewell-foes.md): foes 0.6 -> 0.55, boss 0.85 -> 0.8. Its own packs lost the
  // quick borrowed ones (the Wall Crack, Spouts, Kettles): Emberwright trash read 33 s and Lumen's Glass Heir 97 s on the
  // gate seeds 1-6; now 29 s and 78 s.
  // 11 Dec 2026 (every room is a fight, PR #1033): a pack now wakes as you step into its room, not at its ring, so the
  // Emberwright starts each fight from the doorway with the grates at its back. Its trash fights on the gate seeds 1-6
  // read 35 s Foundry (was 31), 32 s Glarewell (28), 32 s Coldmarrow (29); the other classes moved under 2 s. Foe health
  // pays for it here (foundry 1 -> 0.88, glarewell 0.55 -> 0.48, coldmarrow 0.75 -> 0.7); bosses unchanged.
  // Batch 16 step 5zzzr (23 Dec 2026): two deals of Sparks before the boss, not three, so a hero sees three cards fewer and
  // these two bosses ran 9-12% longer (seeds 1-32, five classes); boss 1 -> 0.9 here and 0.92 at the Coldmarrow.
  foundry: { foes: 0.88, boss: 0.9 },
  glarewell: { foes: 0.48, boss: 0.8 },
  coldmarrow: { foes: 0.7, boss: 0.92 },
  // 28 Nov (no touch damage, PR #925): 0.65 -> 0.55. Lumen's Wrackline 13 named fights sat on the 45 s ceiling and went
  // to 46-49 s with the swing; at 0.55 the median is 41 s.
  // 29 Nov (12 Relics, PR #934): boss 1 -> 0.92. With 4 Relics the bot took Loose Lid in about half its runs; with 12 it
  // seldom does, and Aunt Ebb's Bulwark fight, 88 s with no Relic on the gate seeds 1-6, read 93 s.
  // Batch 12 step 3 (17 Dec): the Emberwright's Wrackline 13 trash rooms ran 43 s (seeds 1-20, the 6-seed gate read 36 s;
  // the other classes 12-24 s), so its foes there carry 0.7 of their health (`cls`, solo only): 27 s, wins 17 -> 18/20.
  wrackline: { foes: 0.55, boss: 0.92, cls: { emberwright: 0.7 } },
  // Batch 10 step 6 follow-up (17 Dec): Crucible t12 named packs sat on the 45 s ceiling (lumen lead + fill bots, hero-t13,
  // seeds 1-20: named median 45 s on main, 47 s once Conflagration's bot won one more run), so the 6-seed gate flipped
  // 37 -> 52 s. Foes 1 -> 0.9: seeds 1-20 trash 18, named 42, boss 62, wins 18/20 (was 17/20); seeds 1-6 named 32.
  crucible: { foes: 0.9, boss: 0.2 },
  // Batch 12 step 3 (17 Dec): the bot-party places' named rooms ran 55-64 s (the two-elite room C ran 60-110 s), whatever
  // the lead's class (seeds 1-6, each of the five as lead: named 52-73 s everywhere), so it is the place, not the Lumen.
  // Foe health (trash and named, not the boss) cut until named sat under the 45 s ceiling on seeds 1-6 and 1-20
  // (lumen lead + fill bots, hero-t10 / hero-t13). Named before -> after, seeds 1-20: Pressworks 10 56 -> 42 s,
  // Strongroom 12 58 -> 38, Smeltery 12 58 -> 40, Flue 12 57 -> 41; trash 28-30 -> 18-23 s; wins 10 -> 11/20, 20/20,
  // 17 -> 16/20, 19 -> 18/20. Bosses keep ENTRY_BOSS (boss share unchanged).
  // 25 Dec 2026 (fight-danger.md "The Pressworks' Hand Press"): five of its six named foes are the Hand Press, the heaviest
  // foe there, and the party leaves it at full health until the rest are dead. Its own share, as the Ashvents' Firebox.
  pressworks: { foes: 0.8, boss: 1, kinds: { handPress: 0.75 } },
  // 25 Dec 2026 (fight-danger.md "The Hammerdeep's Anvil Guard"): the same shape, milder, from tier 6 up.
  hammerdeep: { foes: 1, boss: 1, kinds: { anvilGuard: 0.85 } },
  // Batch 16 step 5j (docs/design/fight-danger.md "Step 5j"): one foe kind's own share (`kinds`, on top of `foes`). The
  // Ashvents' Firebox and Chimney Pot fight as the Cinder Brute and Ember Spitter with their stats (variety.test), so the
  // place takes the cut, not the foe list. With the panel's saves (casual-bulwark-l10, kid-ember-l9, Fill t9, seeds 1-10,
  // tools/roomfeel.ts) Two Fireboxes ran 32-41 s median and up to 66 s, and the Chimney Pot rooms (they keep their
  // distance) 25-42 s median and up to 52 s: the casual tester's 1:08 Firebox room "with no risk". After: Two Fireboxes
  // 25-31 s, Chimney Pot trash 23-25 s, every room kind's median inside 15-30 s; the hand-played hero loses about what it
  // lost (rooms cost the same per second, they end sooner).
  ashvents: { foes: 1, boss: 1, kinds: { firebox: 0.83, chimneyPot: 0.71 } },
  hoard: { foes: 0.6, boss: 0.2 },
  smeltery: { foes: 0.65, boss: 0.3 },
  flue: { foes: 0.65, boss: 0.3 },
};

export const KILN_V2 = {
  /** Stage 2 at this share of her health. */
  stage2At: 0.6,
  swipeEvery: 6, swipeArc: (120 * Math.PI) / 180, swipeReach: 220, swipeShow: 1.2, swipeDamage: 24,
  eggFirst: 8, eggEvery: 14, eggN: 2, eggMin: 150, eggMax: 250, eggHatch: 6, eggR: 30, eggAshlings: 3,
  /** Eggs land within this spread (radians) of the far side from the nearest hero. Engineering's pick. */
  eggSpread: (90 * Math.PI) / 180,
  /** Her walk to the kiln is this many times her speed (engineering's pick: at 30/s the walk would take up to 16 s). */
  walkIn: 4,
  /** She stands this far inside the north wall (y = -480 in the 560 arena). */
  mouthIn: 80,
  /** heatWarn 2.5 -> 3.5 (full-build playtest 13 Dec): a melee hero at her kiln needs the time to reach the green quarter. */
  heatEvery: 9, heatWarn: 3.5, heatTick: 0.5, heatShare: 0.04,
  /** CP3 remake: bellowsN bellows, one at each of the first bellowsN heat steps, in the quarter that just turned cool.
   * Steve's 20 Dec playtest ("the green/red stand-on takes way too long; boss still easy"): the kiln stage, where she
   * can't be hit, ran ~25 s of a ~43 s fight and her 8 s fall-out stun ate most of stage 3. Now 2 bellows (was 3), a
   * bellows still standing at a heat step moves to the new cool quarter (no melee hero stuck to the cap), kilnMax 40 -> 25
   * and stun 8 -> 6: kiln stage ~15 s. */
  bellowsRing: 380, bellowsN: 2,
  kilnMax: 25, stun: 6, stunTaken: 2,
  /** Fallen out, she lands this far in front of her kiln spot. Engineering's pick. */
  fallOut: 90,
  /** Stage 3: her first signature and first Kiln Brand come this many s in. Engineering's picks. */
  sigFirst: 4, brandFirst: 3,
  /** CP3 remake: her taunts wait this many s after a stage starts, so the stage banner is read first. */
  sayDelay: 2.5,
  /** CP3 remake, stage 3: she Swipes a hero this close to her middle (melee range); anyone farther gets a Lob. */
  swipeNear: 150,
  /** CP3 remake, stage 3: s between her basic attacks above and below 30% health (were 3.2 and 2.4), the Lob's damage
   * (was 35) and an empty Kiln Brand's (was 40). */
  stage3Pace: [4, 3.2], lobDamage: 26, brandMiss: 30,
  /** CP3 remake: Kiln Brand's gold circle lands this far from her middle (her radius 42 + 70 circle - a little), at her side. */
  brandOff: 100,
  ringN: 2, ringEvery: 1, ringWarn: 1, ringSpeed: 140, ringW: 24, ringGap: (60 * Math.PI) / 180, ringDamage: 30,
  gorgeQuiet: 3, gorgeHeal: 0.08,
};

/**
 * Interruptible casts whose only answer is stopping them (no floor telegraph to step out of). When nobody in the party
 * can stop the caster (World.partyStops: no unlocked F, or a boss in a party with no interrupter) the foe doesn't use
 * them and goes on with its other skills (Steve, 26 Nov: "if you don't have an interrupt, they shouldn't use that skill").
 * Casts with a telegraph (Ground Pound, Frost Lace, Haul, Sink, a Lensbearer's Glare) stay: they are dodged instead.
 */
export const STOP_ONLY = new Set(['cataclysm', 'gorge', 'coalGorge', 'snuff', 'conchCall', 'mirror', 'rekindle', 'undertow']);

export type KilnVariant = 'cataclysm' | 'draw' | 'turning';
export const KILN_VARIANTS: KilnVariant[] = ['cataclysm', 'draw', 'turning'];
/**
 * V3 (variety, 12 Dec 2026): the remade Kiln Mother's version shows from the start of her fight, not only in stage 3.
 * Her room: Brooding (Fire Rings) open, Breathing (Kiln Draw) standing stones, Turning (Turning Fire) flaring vents.
 */
export const KM_ARENA: Record<KilnVariant, LayoutId> = { cataclysm: 'open', draw: 'pillars', turning: 'vents' };
/**
 * V3: her stage 1 move in place of the eggs, every `every` s (the first at `first` s). Breathing: a Short Draw, a
 * `cast` s inhale pulling at `pull` px/s, then fire out of her front half `reach` long (get behind her). Turning: a
 * Half Turn, `cones` cones of KILN_TURN.arc, `reach` long, the first at `first` s and each next `step` s later.
 */
export const KM_OPENERS = {
  first: 5, every: 9,
  draw: { cast: 1.8, pull: 55, reach: 280, arc: Math.PI, damage: 30 },
  turning: { cones: 2, first: 1.8, step: 0.7, reach: 320, damage: 30 },
};
/**
 * Phase 15 Y3 Turning Fire: from phase 2, in place of Molten Cataclysm, she pours `cones` cones of fire around herself,
 * each `arc` wide, the first on the hero, each next one a turn further on and landing `step` s after the last (the first
 * at `first` s). Not interruptible: follow the fire round her, into the ground the last cone already burned.
 */
export const KILN_TURN = { cones: 4, arc: (70 * Math.PI) / 180, first: 2.2, step: 0.7, reach: 900, damage: 40 };
/**
 * V3 Kiln Draw: a `cast` s inhale, not interruptible, pulling heroes within `reach` toward her at `pull` px/s; then fire lands
 * in a `radius` circle on her (old fight), or (CP3 remake) a `frontArc` cone `frontReach` long out of her mouth, so behind her is safe.
 */
export const KILN_DRAW = { cast: 2.2, pull: 80, reach: 900, radius: 150, damage: 45, frontReach: 330, frontArc: Math.PI };

/** V8: Nhevra's phase-2 signature this run: Thin Ice (as before) or Emberdrift. */
export type NhevraVariant = 'ice' | 'drift' | 'rime';
export const NHEVRA_VARIANTS: NhevraVariant[] = ['ice', 'drift', 'rime'];
/** Phase 16 U1: Nhevra has two phases, so her echo starts at `below` health, then runs `on` s on and `off` s off. */
export const NHEVRA_ECHO = { below: 0.25, on: 12, off: 10 };
/**
 * Skills' U4 check (23 Nov): Creeping Rime with a Thin Ice echo boxes a melee hero in between the cracks, the rime
 * and her body (Duskblade 41 -> 26 of 65 Rime runs, Coldmarrow t10), so a Rime Nhevra only ever echoes the Emberdrift.
 */
export const NHEVRA_RIME_ECHOES: NhevraVariant[] = ['drift'];
/**
 * Phase 15 Y3 Creeping Rime: from phase 2 a patch of rime `r` px across rises under Nhevra and creeps after the nearest hero
 * at `speed` px/s. Inside it a coal loses `drain`/s and Chill builds `chill` stacks/s. No Thin Ice in this version.
 */
export const CREEPING_RIME = { r: 85, speed: 48, drain: 0.05, chill: 1.5, hold: 85, orbit: 1 };
/** V8 Emberdrift: from phase 2 coals drain `drainMult` times faster; every `every` s, `n` embers fall on a `ring` px ring, each refilling `refill` of a coal when touched (within `pickR`). */
export const EMBERDRIFT = { every: 12, n: 3, ring: 280, pickR: 34, refill: 0.45, drainMult: 2.5 };

/** V8: the Lensmother's phase-2 signature this run: Twin Brand (as before) or Glintfall. */
export type LensVariant = 'brand' | 'glint' | 'walk';
export const LENS_VARIANTS: LensVariant[] = ['brand', 'glint', 'walk'];
/** V8 Glintfall: on the Twin Brand timer, a `cast` s warning, then a `radius` circle of falling light on every standing pillar. */
export const GLINTFALL = { cast: 1.8, radius: 80, damage: 24 };
/**
 * Phase 15 Y3 Carried Light: from phase 2 the light comes from her, not the centre lens.
 * Each Glare moves it to where she stands as the warning starts (so shadows swing then, `glareWarn` s before the burn),
 * and she has no Twin Brand. A pillar closer than `minD` to the light casts no shadow.
 */
export const CARRIED_LIGHT = { minD: 40 };

/**
 * Batch 3 step 4 (variety, 14 Dec 2026): the Dowager Bellows' and the Glass Heir's versions show from the start of the
 * fight, not only from phase 2, as the Kiln Mother's do (V3). Dowager: Rising (the water already creeps `waterShare` of
 * its phase-2 rise in), Flowing (the Sluicetide pushes at `tideDrift` of its phase-2 push), Sealed (one vent steams from
 * the start). Glass Heir: Branding (one Brand on her brand timer, Twin Brand from phase 2), Glinting (Glintfall), Carrying
 * (she carries the light). Not in stress runs. `off` is for measuring.
 */
export const STAGE1_VERSIONS = {
  waterShare: 0.25, tideDrift: 0.4,
  /**
   * Batch 4 step 3 (design, 15 Dec 2026): the Banked Queen's and Aunt Ebb's versions show from phase 1 too. Banked Queen:
   * Cracking (Thin Ice: `crackLanes` strip of open water, the first `firstCrack` s in, then on her crack timer), Drifting
   * (Emberdrift: embers fall, coals drain `driftDrain` times as fast, not 2.5), Creeping (the rime creeps at `rimeSpeed`
   * of its pace). Aunt Ebb: Racing (Riptide: rafts and pull `riptide` of the way to their phase-2 speed), Surging (every
   * Ebb is an Outsurge, its rim burning `hessaShare` as hard), Whirling (every Ebb a Whirl, carrying you round at
   * `hessaShare` of the spin). The Iron Uncle needs no change: his version's move is his first Choir, about 9 s in
   * (moving it to 4 s made his Hammerdeep t4 fights 8-10 s longer and failed the fight-budget gate).
   */
  crackLanes: 1, firstCrack: 8, driftDrain: 1.5, rimeSpeed: 0.6, riptide: 0.4, hessaShare: 0.5,
  off: false,
};
/** V8: Maelra's phase-2 signature this run: Rising Water (the arena shrinks) or the Sluicetide. */
export type MaelraVariant = 'water' | 'tide' | 'seal';
export const MAELRA_VARIANTS: MaelraVariant[] = ['water', 'tide', 'seal'];
/** V8 Sluicetide: from phase 2 the water pushes every hero `drift` px/s one way, and turns every `turnEvery` s. The arena keeps its size. */
export const SLUICETIDE = { drift: 45, turnEvery: 8 };
/** Phase 16 U1: Maelra's echo windows in her last phase: the first `first` s in, then `on` s on and `off` s off. */
/**
 * Maelra's hits between casts: a circle under the hero and a 300 px cone. The cone only ever lands on melee, so 1.0 M3
 * (25 Nov) cut it 28 -> 10, as at average skill she walled the Bulwark and Duskblade at t6 (7 and 3 of 20) while ranged
 * classes won 16-18 of 20. Same fix as the Lensmother's Lens Sweep (GLARE.sweepDamage).
 * 1.0 M3 (26 Nov): the circle under the hero then made every Duskblade loss at t6 (average skill, 6 of 6 killing
 * blows), so it went 32 -> 22: t6 seeds 21-60 Duskblade 21 -> 30, Emberwright 23 -> 33 of 40; t9 stays hard (1-15 of 20).
 */
export const MAELRA_HITS = { circle: 22, cone: 10 };
export const MAELRA_ECHO = { first: 2, on: 12, off: 10 };
/** Maelra's versions that can echo: rising water is in every version but the Sluicetide already. */
export const MAELRA_ECHOES: MaelraVariant[] = ['tide', 'seal'];
/** Phase 16 U1: is this version in effect now, rolled or as a live echo? (For bosses whose echo runs in windows.) */
export const versionLive = (w: { bossVariant: string; bossEcho: string; echoLive: boolean }, v: string): boolean =>
  w.bossVariant === v || (w.echoLive && w.bossEcho === v);
/**
 * Phase 15 Y3 Sealed Vents: from phase 2 only one vent is open; only it boils off her Temper.
 * Every `every` s the steam moves to another vent, shown `warn` s ahead. The open vent heals `healMult` times as much.
 * Skills' Y5 fix (the Bulwark fell to 49 of 160 at t6): the open vent boils her from `wide` times its radius, the steam moves
 * to the free vent nearest her when `near` is 1, and her Temper builds `temperSlow` times slower. The clock runs in runMaelra,
 * so it pauses while she casts.
 */
export const MAELRA_SEAL = { every: 16, warn: 2.5, healMult: 1.5, wide: 1.6, near: 1, temperSlow: 1.5 };

export const LAYOUT = {
  stoneCount: 5, stoneRing: 230, stoneRadius: 34,
  lavaWidth: 70, lavaBurn: 0.08,
  ventCount: 4, ventRing: 260, ventRadius: 75, ventCast: 1.2, ventEvery: 3.5, ventFirst: 4, ventDamage: 20,
};

/** V1 (variety, docs/design/variety.md): the Kiln's new foes. */
/** Site cards (Phase 11 variety talents). Per-rank numbers unless noted. */
export const SITE_CARDS = {
  /** Measuring only (TUNE=SITE_CARDS.off=1): never offer site cards, as before this pass. */
  off: 0,
  /** Vent-Fed: flare reach (px), Heat per rank; the next volley deals double. */
  ventRange: 260,
  ventHeat: 25,
  /** Read the Lane: Sidestep seconds back per rank, swings that get the bonus, bonus per rank. */
  laneRefund: 3,
  laneSwings: 3,
  laneDmg: 0.35,
  /** Back to Stone: reach past the stone's edge (px), damage cut per rank (lower in the Glarewell, whose pillars stand in every fight), Rim Smash stun per rank. */
  stoneRange: 50,
  stoneDr: 0.07,
  glareStoneDr: 0.04,
  stoneStun: 0.3,
  /** Reaching Light: Spitter reach = base + per rank (px), 340 (LUMEN_REACH) at rank 2; Hush seconds back per rank on a Spitter. */
  reachBase: 280,
  reachPerRank: 30,
  hushRefund: 2.5,
  /** Slag Wade: lava burn cut per rank (rank 2 is lava-proof), damage per rank while in lava. */
  wadeBurn: 0.5,
  wadeDmg: 0.1,
};

export const VARIETY = {
  /** Ember Spitter: backs off inside `spitterNear`, circles out to `spitterFar`; Ember Lob every `lobEvery` s within `lobRange`, a `lobRadius` circle that lands after `lobLand` s. */
  spitterNear: 190, spitterFar: 290, lobRange: 440, lobEvery: 3.2, lobCast: 0.8, lobLand: 1.6, lobRadius: 70, lobDamage: 18,
  /** Ashbuck: from `chargeMin` to `chargeLen` away it shows a lane (`chargeArc` wide cone) for `chargeCast` s, then runs it at `chargeSpeed`. */
  chargeMin: 110, chargeLen: 360, chargeArc: 0.24, chargeCast: 1.0, chargeEvery: 5, chargeSpeed: 720, chargeDamage: 22,
  /** Hollow Rift in a dungeon fight: Ashlings out at once. */
  riftCap: 8,
};

/**
 * Smarter foes (Steve, 26 Nov: "They just walk towards you. They should be smarter and move a little bit more
 * sporadically or maybe charge sometimes"). A chaser aims `lead` s ahead of a running hero (at most `leadMax` px; hero
 * speed counted up to `heroTop`), pulls `flank` to its own side and sways `weave` at `weaveHz`, both fading from `far`
 * px down to none at `close`. Lungers (FOE_AI_LUNGERS) also lunge (see World.runLunge): the first one `lungeFirst` s to
 * `lungeFirst + lungeSpread` s after it wakes, then about every `lungeEvery` s. `lungeWind` 0.8 s (batch 15 step 9a,
 * polish.md F1; was 0.6).
 */
export const FOE_AI = {
  lead: 0.7, leadMax: 150, heroTop: 220, flank: 0.5, weave: 0.35, weaveHz: 0.45, close: 80, far: 300,
  lungeMin: 70, lungeMax: 200, lungeLen: 170, lungeArc: 0.32, lungeWind: 0.8, lungeSpeed: 560, lungeHit: 1.5,
  lungeEvery: 7, lungeFirst: 1, lungeSpread: 4, lungeCap: 2,
};
/**
 * Batch 16 step 5zzzzzc (5zzzzy panel, both small phones: "my own hero gets buried under the boss"): a solo boss used to
 * walk until she stood on your very spot, so on a small phone her body lay over more than half of yours for about three
 * quarters of a fight. She now stops `gap` short of touching you, inside her swing's reach (14), and when she is below you
 * by more than `below` (1 = straight down) she walks round to your side at `round` of her walk. The foes
 * she calls do the same (five Snuffers piled on one spot); since step 5zzzzzn the Snuffers stop `snuffGap` off, still in
 * their swing's reach, at your sides. Party fights are left alone: tanks and healers there stand close.
 */
export const BOSS_ROOM = { gap: 2, snuffGap: 11, below: 0.3, round: 1 };

/**
 * Combat pass step 2 (Steve, 5 Dec: the full combat pass; "I just ran in circles around the first boss"): every walking
 * solo and group boss answers a hero who keeps out of her reach with a rush (World.runBossRush). `far` px from her middle
 * (`farOpen` for the opening's Kiln Mother, whose Swipe reaches 340) for `farFor` s starts one, at most every `every` s.
 * `wind` s of red lane (Halls-scaled like her Swipe), aimed `lead` of the hero's run ahead; she rushes at `speed` to
 * `over` px past the aim (lane at most `maxLen`), the lane `width` px wider than her on each side at the aim. It hits
 * `hit` x her base damage (the opening: her Swipe's). Raid bosses keep their tanks' rules; Aunt Ebb doesn't walk.
 */
export const BOSS_RUSH = {
  far: 300, farOpen: 340, farFor: 3, every: 8, wind: 1.2, lead: 0.8, speed: 900, over: 90, maxLen: 760, width: 30, hit: 1.5,
  names: {
    kilnMother: 'Kiln Rush', maelra: 'Bellows Rush', lensmother: 'Glass Rush', nhevra: 'Bank Rush',
    ondrel: 'Iron Rush', oskel: 'Press Rush', ysmeret: 'Tine Rush',
  } as Partial<Record<EnemyKind, string>>,
};
/**
 * RESTLESS (Steve, 11 Dec 2026: "if you don't get hit on a boss for like X seconds it needs to like charge you or do
 * something different or unique... maybe summon some enemies"; he picked "tutorial boss first, then the rest"). A boss
 * that has gone `after` s without landing a hit on any hero shows `warn` s of warning (her move's name), then does her
 * move; each one before her next hit is bigger, and she walks `speed` x faster until she lands one (World.runRestless).
 * `moves`: the bosses that have one, and its name. The Kiln Mother (the opening and the Kiln): `hounds.first` clay
 * Hounds, one more each time to `cap`, at `hp` of a Hound's health (`hpOpen` in the opening), out of the clay `gap` px from her edge on her far side, `spread` rad apart; their first lunge waits `lungeWait` s.
 * A hero who stands and fights kills them where they come; one who keeps circling drags them along.
 */
export const RESTLESS = {
  after: 10, warn: 1.5, speed: 1.5, pace: 1.6,
  hounds: { first: 2, cap: 4, alive: 6, speed: 1.8, hp: 0.5, hpOpen: 0.35, gap: 30, spread: 0.7, lungeWait: 3 },
  /**
   * The Dowager Bellows (Foundry): Bellows Draw. A fire cone `reach` px, `arc` wide, at the hero lands after `time` s;
   * meanwhile her bellows pull every hero toward her at `pull` px/s (a run is ~130-150), so a hero far off is drawn into
   * reach and has to walk out across the cone. Each repeat before she lands a hit pulls and burns `grow` more, `cap` times.
   */
  draw: { time: 1.6, pull: 90, reach: 280, arc: (60 * Math.PI) / 180, damage: 20, grow: 0.25, cap: 3 },
  /**
   * The Glass Heir (Glarewell): Glass Doubles. `first` Doubles (+1 a repeat, `cap` a call, `alive` up at once) stand up
   * `ahead` px along the hero's run (away from her if they run slower than `still` px/s), `gap` px apart across it. Each
   * beams at the hero: a `reach` px, `arc` deg cone, red `show` s, `damage` (x1 + `grow` a repeat, `growCap` times),
   * first after `firstBeam` s (+`stagger` per Double), then every `every` s. One hit breaks a Double; it shatters by
   * itself after `life` s. A beam waits while a Glare or gold circle is up, or a Glare would go off within `show` + `glareGap` s.
   */
  glass: {
    first: 2, cap: 4, alive: 4, ahead: 160, gap: 120, still: 30,
    reach: 340, arc: 14, show: 1.3, damage: 16, grow: 0.25, growCap: 3,
    firstBeam: 0.8, stagger: 0.4, every: 2.6, life: 9, glareGap: 0.5,
  },
  /**
   * The Banked Queen (Coldmarrow): Snuffer Hunt. `first` Snuffers (+1 a repeat, `cap` a call, `alive` called up at once)
   * rise out of the ice `ring` px round the hero, the first one ahead on their run (away from her if they stand still),
   * the rest spread evenly round them. They walk `speed` x a Snuffer's pace, at `hp` of its health, and their first
   * lunge waits `lungeWait` s. A hero who stands and kills them is done in seconds; one who keeps circling drags them on.
   * One answer on screen at a time (#1086): the move waits while a gold ring is up or her Snuffed Out is coming.
   */
  snuffers: { first: 3, cap: 5, alive: 6, ring: 170, speed: 2.2, hp: 0.5, lungeWait: 2 },
  /**
   * Aunt Ebb (the Wrackline): Flood Tide. She never walks, so the floor floods in from the walls: rings of tide circles
   * (`r` px) round her, `gap` px apart along a ring, from `dry` + `r` px out to `edge` x `r` short of the wall (on a Halls
   * map past the farthest hero, `hallsMin` to `hallsMax`), no more than `step` px between rings. The outer ring lands after
   * `show` s and each ring further in `roll` s later; only `dry` px round her stays clear. `damage` a circle (circles
   * overlap, so a hero often takes two), x1 + `grow` a repeat, `cap` times. Damage is before tierDamage. Waits while the
   * Ebb warns or pulls, a gold ring or together mark is up, or any mark of hers is (World.ebbFloodHeld).
   */
  /**
   * The Iron Uncle (Hammerdeep): Iron Hook. A chain line `width` px either side from him to the farthest living hero (and
   * `past` px beyond), shown `show` s; a hero still on it when it lands takes `damage` (x1 + `grow` a repeat, `cap` times,
   * before tierDamage) and is dragged in to `near` px off his edge, into his Slag Grip. Rolling or a raised shield slips it.
   * Waits while he casts, his Run/Homeward Hammer/Ironload/Red Iron is out or a gold ring is up (World.uncleHookHeld).
   */
  hook: { show: 1.2, width: 30, past: 50, near: 10, damage: 14, grow: 0.25, cap: 3 },
  /**
   * Cousin Stamp (the Pressworks): Stamp Row. `first` stamps (+1 a repeat, `cap`), `r` px, down the farthest living hero's
   * run (from their own spot, away from him, if they run slower than `still` px/s): the first `ahead` px on, the rest
   * `step` px apart; the first lands after `show` s and each next one `roll` s later, so a hero who keeps running the same
   * way (~140 px/s) meets each one. `damage` a stamp (x1 + `grow` a repeat, `growCap` times, before tierDamage). Waits
   * while he casts, the belt is about to flip, or a gold ring, Hot Blanks or a mark of his own is up (World.stampRowHeld).
   */
  /**
   * Cousin Fork (Ashvents): Fork Leap. She leaps at the farthest living hero and comes down `show` s later in a ring `r` px
   * on their spot, led `lead` s along their run (at most `leadMax` px; none if they run slower than `still` px/s), and
   * slams: `damage` to everyone in it (x1 + `grow` a repeat, `growCap` times, before tierDamage). Stage 1 only (her
   * flames stay on their spots). Waits while she casts, her vents are open or rolling, or a gold ring, together mark or a
   * mark of her own is up (World.forkLeapHeld).
   */
  leap: { show: 1.2, r: 90, lead: 0.6, leadMax: 110, still: 30, damage: 30, grow: 0.25, growCap: 3 },
  stamps: { first: 3, cap: 5, ahead: 140, step: 110, still: 30, r: 55, show: 1.0, roll: 0.8, damage: 24, grow: 0.25, growCap: 3 },
  flood: { dry: 170, r: 140, gap: 175, step: 180, edge: 0.7, hallsMin: 420, hallsMax: 600, show: 2.2, roll: 0.8, damage: 12, grow: 0.25, cap: 3 },
  moves: { kilnMother: 'Wake the Clay', maelra: 'Bellows Draw', lensmother: 'Glass Doubles', nhevra: 'Snuffer Hunt', hessa: 'Flood Tide', ondrel: 'Iron Hook', oskel: 'Stamp Row', ysmeret: 'Fork Leap' } as Partial<Record<EnemyKind, string>>,
};
/** Foes that keep their own way of moving (they hang back, guard, plant or charge), so FOE_AI leaves their walk alone. */
/**
 * A room's last big foe (World.lastFoeTick; `big` is its health in ENEMIES, so a lone Hound doesn't count): alone for `after` s with at least `from` of its health left, it cracks. It
 * takes `taken` times the damage (`named` for the delve's named foe, which has twice the health), and its swings and moves come round `pace` times as fast (their warnings are as long
 * as ever), so the fight ends in about half the time with about as many blows in it.
 */
export const LAST_FOE = { after: 2, from: 0.25, big: 300, taken: 2, named: 3, pace: 1.5 };
/**
 * The door guard's Lob (World.guardLobTick): thrown after `quiet` s in which its room took no health off the hero, never
 * at a hero under `spare` of its health, up to tier `top`. TWO_FIGHT_TUNE.guardLob is what one takes, as a share of max health.
 */
export const GUARD_LOB = { quiet: 2.5, spare: 0.7, top: 7 };
/** Foes that lob like the Kiln's Spout (the Wrackline's Bilge Pot, CP5 docs/design/wrackline-foes.md). */
export const SPITTERS: ReadonlySet<EnemyKind> = new Set<EnemyKind>(['emberSpitter', 'bilgePot', 'chimneyPot', 'tapPot']);
export const FOE_AI_OWN_MOVE: ReadonlySet<EnemyKind> = new Set<EnemyKind>(['emberSpitter', 'bilgePot', 'ashwall', 'dimhorn', 'lampeye', 'ballast', 'ashbuck', 'kilnMother', 'sluiceCrawler', 'chimneyPot', 'smoker', 'mallet', 'skimPot', 'tapPot', 'billet']);
/** The fast pack chasers with no charge of their own: these lunge. */
/** The opening's R1 hound (FIRST_DELVE.hound): a Cinderhound, bigger and slower. */
const OPENING_HOUND: EnemyDef = {
  ...ENEMIES.cinderhound,
  speed: ENEMIES.cinderhound.speed * FIRST_DELVE.hound.speed,
  radius: Math.round(ENEMIES.cinderhound.radius * FIRST_DELVE.hound.size),
  size: FIRST_DELVE.hound.size,
};
export const FOE_AI_LUNGERS: ReadonlySet<EnemyKind> = new Set<EnemyKind>(['cinderhound', 'ashling', 'slagling', 'shade', 'rimehound', 'snuffer', 'shoalLurker', 'andiron', 'filings', 'clinker', 'blank', 'dross', 'drip', 'swarf', 'sootBrush']);
/** A steady 0..1 number per foe slot and salt (no draw from the run's Rng, so nothing else shifts). */
function foeHash(i: number, salt: number): number {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}

/**
 * Phase 16 U2: the Ashwall (the Kiln). Its shield turns toward its hero at `turn` rad/s. Hit inside `frontArc`
 * (half-angle) of it, the Ashwall takes `front`, and a foe within `shelterR` behind it (inside `shelterArc` of its
 * back) takes `sheltered`. It plants itself `guardGap` in front of the nearest foe within `guardRange`.
 * Shield Bash: a `bashArc` cone off its front, every `bashEvery` s while the hero is close.
 */
/**
 * Phase 16 U2: the Conchblower (the Wrackline). Every `every` s (first after `first`) it casts Conch Call for `cast` s,
 * Quenchable. A blast that lands brings the next Ebb `hasten` s sooner, but never to under `floor` s away; during an
 * Ebb it holds the water `hold` s longer. It swims the Ebb like a Shoal Lurker rather than drifting.
 */
export const CONCH = { first: 4, every: 8, cast: 1.8, hasten: 6, floor: 1, hold: 1.5 };

/**
 * Phase 16 U2: the Dimhorn (the Coldmarrow). It hangs `hang` px outside its hero's coal light (circling in a `band`
 * px wide ring). `Enemy.aux` counts its seconds out of every coal's light, draining `drain` times as fast inside one.
 * At `callAt` it casts Dark Call for `callCast` s, not interruptible: `calls` Rimehounds come in from the arena edge
 * behind it, unless it is inside a coal's light when the cast ends. After `maxCalls` calls (`Enemy.aux2` counts them) its
 * horn is spent. Uncapped, a ranged hero who never brought the light over it faced 10 to 26 calls and died every time.
 */
export const DIMHORN = { hang: 40, band: 70, drain: 2, callAt: 7, callCast: 2, calls: 3, maxCalls: 2 };

/**
 * Phase 16 U2: the Lampeye (the Glarewell). Its gaze (`Enemy.aux`, seconds) builds while it can see its hero and
 * fades `fade` times as fast behind a pillar. At `full` it casts Searing Look for `lookCast` s: every hero it can
 * still see takes `lookDamage`. It backs off inside `keep` px. A hero within `under` px of its edge is too close for it
 * to focus on, so out of its gaze: melee heroes beat it by getting right under it.
 */
export const LAMPEYE = { full: 6, fade: 2, lookCast: 1.0, lookDamage: 34, keep: 220, under: 70 };

/**
 * Phase 16 U2: the Ballast (the Foundry). With its hero within `reach` (past its own radius) for `plantDelay` s it
 * drops anchor: it stops, takes `planted` damage, and Anchor Slams a `slamR` ring every `slamEvery` s (the first
 * `slamFirst` s after planting). `unplant` s after its hero leaves its reach it weighs anchor and walks again.
 */
export const BALLAST = {
  reach: 90, plantDelay: 0.8, unplant: 0.6, planted: 0.3,
  slamFirst: 1.0, slamEvery: 2.6, slamCast: 0.9, slamR: 95, slamDamage: 16,
};

export const ASHWALL = {
  turn: 0.5, frontArc: Math.PI / 3, front: 0.5, shelterR: 150, shelterArc: 0.9, sheltered: 0.35,
  guardGap: 55, guardRange: 320,
  bashRange: 80, bashArc: 1.4, bashCast: 0.8, bashEvery: 5, bashDamage: 14,
};

export const FOUNDRY = {
  mirrorCast: 2,
  mirrorTime: 3,
  mirrorReflect: 0.12,
  /**
   * How much of HARDER's hit share (World.harderHit) a Mirror Ward reflection keeps: reflection x harderHit ^ this.
   * 18 Dec 2026 (batch 14 step 3 finding): at Foundry t3 the Slagbinder's reflection carried HARDER.hit 1.8 x early 1.3
   * = 2.34, and the Ward was the lowest point of 13 of 16 runs (average bot, hero-t4, seeds 1-16: 13/16 wins, lowest
   * health median 33%, band 30-70%). At 0 (none of it): t2 77%, t3 70% (too easy). At 0.5: t2 65%, t3 51%, 15/16 wins.
   */
  mirrorHarder: 0.5,
  /**
   * The most of a hero's max health one Mirror Ward sends back in all, however hard it is hit. Batch 17 step 12a (23 Dec
   * 2026, design call): your own damage grows with gear and your health barely does, so at Foundry Keys +58 to +68 an
   * hour-20 Emberwright's hits came back at about 2% each and one Ward added up to 15-21% (one in ten: 67-74%).
   * docs/design/loot-chase.md section 36.
   */
  mirrorCap: 0.2,
  /** Share of max health healed per Temper stack boiled off in a vent. */
  ventHealPerStack: 0.04,
  rekindleCast: 6,
  bloomEvery: 9,
  bloomRadius: 90,
  bloomDelay: 2.5,
  bloomDamage: 18,
  bloomHeal: 0.25,
  /**
   * On a Halls map a sealed room keeps a Crawler close to the hero it follows, so it walks back over its own Blooms
   * (half of the bursts fed a Crawler, against a third in the arena). Ranged heroes and healers lost those fights to
   * Burnout (Foundry t4 full: Slagbinder 35 -> 24, Lumen 33 -> 25 of 40). 0.15 brings them back (31, 34). Design, 25 Nov.
   */
  hallsBloomHeal: 0.15,
  temperEvery: 6,
  temperMax: 5,
  temperCut: 0.15,
  ventRing: 250,
  ventRadius: 55,
  ventEvery: 7,
  ventDelay: 1.5,
  ventDamage: 30,
  waterMin: 360,
  waterTime: 20,
  undertowEvery: 12,
  undertowCast: 2.5,
  undertowPull: 0.6,
  undertowDamage: 12,
  enrageAfter: 180,
};

/**
 * Ondrel of the Hammerdeep: a group boss whose mechanics each ask one role for one thing.
 * See docs/design/group-dungeons.md. Damage numbers are before tierDamage.
 */
/** The Coldmarrow (C1): the Hearthcoal, Chill, its foes and Nhevra. */
export const COLD = {
  /** Hearthcoal: warmth lost per second in a fight, and gained per frost-touched kill. Light radius from minR (out) to maxR (full). */
  drain: 0.01, feed: 0.07, minR: 70, maxR: 170,
  /** Phase 14 X5: coal fed to a hero for each tenth of a named foe's health they take. */
  namedFeed: 0.07,
  /** A Snuffer's touch takes this much warmth; killing one takes it back (it carries stolen light). */
  snufferDim: 0.15, snufferFeed: 0.15,
  /** Chill: a stack every `chillEvery` s while the coal is out, `chillDecay` stacks/s lost while it burns. Each stack slows `chillSlow`. Frozen at `frozenAt`: `frozenBurn` of max health per second. */
  chillEvery: 1.5, chillDecay: 2, chillSlow: 0.1, frozenAt: 5, frozenBurn: 0.04,
  /** Frost Warden: damage taken outside any coal's light, and inside it. */
  wardenCold: 0.4, wardenWarm: 1.4,
  /** Hoarfrost Weaver: Frost Lace (Quenchable), Chill stacks and damage on whoever is in it. */
  laceEvery: 7, laceCast: 1.4, laceR: 75, laceChill: 2, laceDamage: 10,
  /** Nhevra: Snuff (Quenchable) dims every coal; Snuffer Tide; Long Night hits for nightMax × (1 − warmth). */
  snuffEvery: 11, snuffCast: 2.2, snuffCut: 0.2, firstSnuff: 6,
  tideEvery: 24, tideN: 2, firstTide: 12,
  nightEvery: 30, nightCast: 3, nightMax: 0.6, firstNight: 20,
  /** Co-op huddle: the Long Night hits `huddleCut` less for each other living hero within `huddleR` (up to `huddleMax`). */
  huddleR: 110, huddleCut: 0.15, huddleMax: 3,
  /** Soft enrage: the Long Night comes twice as often. */
  enrageAfter: 200,
  /**
   * Phase 2, Thin Ice (from `phase2` of her health): every `crackEvery` s the river cracks into
   * `crackLanes` parallel strips (the first `firstCrack` s after the phase starts) of open water, `crackGap` apart and centred on Nhevra, at a random
   * angle. `crackWarn` s of warning, then open for `crackOpen` s. Open water: coal drains `waterDrain`/s,
   * Chill builds `waterChill` stacks/s, and it burns `waterBurn` of max health a second.
   */
  phase2: 0.5, crackEvery: 22, firstCrack: 4, crackLanes: 2, crackGap: 260, crackHalfW: 34, crackWarn: 2.5, crackOpen: 9,
  waterDrain: 0.05, waterChill: 2, waterBurn: 0.06,
  /** In phase 2 the Long Night comes every `nightEvery2` s instead (Thin Ice takes over as the pressure). */
  nightEvery2: 40,
  /** While any crack is open, Nhevra takes this much more damage. */
  thinIceExposed: 0.25,
};
/**
 * The Wrackline (fifth solo dungeon): rafts drift round the arena; the Ebb drags
 * anyone off a raft toward the drain at the centre, where Hessa waits.
 * Spec and tuning: docs/design/wrackline.md.
 */
export const WRACK = {
  /** Rafts: radius, the radius of each one's drift circle, and drift speed (world units/s along the circle). */
  raftR: 78, raftRings: [300, 125, 410], drift: 38,
  /** The Ebb: every `tideEvery` s in trash fights (`tideBoss` with Hessa up), `tideWarn` s of warning, then `tideOpen` s of pull. */
  tideEvery: 18, tideBoss: 14, tideLate: 7, firstTide: 8, tideWarn: 3, tideOpen: 4,
  /** Off a raft in the Ebb: dragged toward the centre at `drag` of your class speed (the Bulwark 64 u/s, the Duskblade 76), burned `tideBurn` of max health/s, plus `drainBurn` inside `drainR`. */
  drag: 0.5, tideBurn: 0.04, drainR: 90, drainBurn: 0.1,
  /** Foes drift at `foeDrag` units a second (75 × 0.8 before the pull became a share of hero speed), and the drain takes `foeDrain` of their max health a second. Shoal Lurkers swim faster in it instead. */
  foeDrag: 60, foeDrain: 0.06, lurkerSurge: 1.3,
  /** Barge Hauler: Haul (Quenchable) yanks its target up to `haul` units toward it. */
  haulEvery: 8, haulCast: 1.6, haul: 160, haulRange: 520, haulDamage: 8,
  /** Hessa: Sink (Quenchable) sinks the raft nearest her target for `sinkTime` s; Call the Shoal brings Lurkers. */
  sinkEvery: 9, sinkCast: 2.2, sinkTime: 12, firstSink: 7,
  /** Call the Shoal: `shoalN` Lurkers every `shoalEvery` s (2 until 25 Nov, when the solo Bulwark lost 3 of 5 Hessa fights to them on the map). */
  shoalEvery: 28, shoalN: 1, firstShoal: 14,
  /** Phase 2, Riptide (from `phase2` of her health): rafts drift faster and the pull is stronger. */
  phase2: 0.5, riptideDrift: 1.6, riptideDrag: 1.25,
  /** Soft enrage: the Ebb every `tideLate` s. */
  enrageAfter: 240,
};
/** Phase 12 W1: the Wrackline's raft currents: each raft's drift direction (1 or -1), inner ring in the middle. The first is the original. */
/** H3d: on a Halls map a raft's far edge stays this far inside its quay room's wall (clear of every doorway). */
export const HALLS_WRACK = { clear: 100 };
export const CURRENTS: number[][] = [[1, -1, 1], [1, 1, 1], [-1, 1, -1], [-1, -1, 1]];
/**
 * Phase 12 W3: the Furnace Regent's two versions (his phase 2). `ash`: Ash Fall, a circle under every hero (step out).
 * `court`: Summons, on Ash Fall's timer: after `warn` s, every hero farther than `radius` from him takes `damage`
 * (scaled by tier). The party has to gather on him, where a Decree's scorch (REGENT.scorchRadius) catches anyone close
 * to its holder, so holders stand at the edge and passes happen in the crowd.
 */
export type RegentVariant = 'ash' | 'court' | 'tithe';
export const REGENT_VARIANTS: RegentVariant[] = ['ash', 'court', 'tithe'];
/**
 * Phase 15 Y3 Tithe (his phase 2 in the `tithe` version, on Ash Fall's timer, in place of the ash): a gold circle of `r` lands
 * `dist` px from him (a random side) after `fuse` s. If at least `need` heroes stand in it, they share the tithe: each takes
 * `cost` of max health split between them. If fewer do, every hero pays `miss` of max health. Decrees still scorch anyone close
 * to their holder, so a holder who joins the tithe burns the others.
 */
export const TITHE = { dist: 240, r: 80, fuse: 4, need: 2, cost: 0.65, miss: 0.35 };
export const SUMMONS = { warn: 2.5, radius: 130, damage: 70 };
/**
 * Phase 12 W3: the Cinder Colossus's two versions (his phase 2). `wheel`: he turns on the hero who hurt him most and sweeps.
 * `shift`: Plate Shift, on the Wheel's timer and cast: his plate slides round to face that hero instead, and stays
 * there (World.colPlate) while he keeps facing the tank, so his open back moves and the damage dealers have to find it again.
 */
export type ColossusVariant = 'wheel' | 'shift' | 'mill';
export const COLOSSUS_VARIANTS: ColossusVariant[] = ['wheel', 'shift', 'mill'];
/**
 * Phase 15 Y3 Millstone (his phase 2 in the `mill` version, on the Wheel's timer and cast): he grinds round on the spot for `time` s,
 * turning `turn` radians a second one way (chosen at random), ignoring the tank. Slag pours off him all round: every `tick` s a non-tank
 * hero within `range` px of his edge and within `arc` radians of his facing (all but his open back) takes `damage` of max health. His open
 * back turns with him, so the damage dealers have to walk round with it. No Slag Sweep while he grinds. (A front-only burn, arc pi/3,
 * hit almost nobody: the bots already stood at his back.)
 */
export const MILL = { time: 6, turn: 0.9, arc: 2.1, range: 200, tick: 0.5, damage: 0.08 };
/** Phase 12 W3 and Phase 15 Y3: Old Vorhulm's versions. `spill`: Ember Feast scatters embers to grab. `bank`: Banked Coals, gold circles to stand on as they land. `inhale`: he draws the raid in to bite. */
export type VorhulmVariant = 'spill' | 'bank' | 'inhale';
export const VORHULM_VARIANTS: VorhulmVariant[] = ['spill', 'bank', 'inhale'];
/**
 * Phase 15 Y3 Inhale (his phase 3 in the `inhale` version, on Ember Spill's timer, in place of the embers): after a `warn` s
 * warning he breathes in for `time` s, drawing every hero toward him at `pull` of their class speed (Anvil Skin holds a Bulwark).
 * Anyone within `bite` px of his edge is bitten every `tick` s for `damage` of max health. (A bite that also healed him
 * made it a damage race weaker parties lost: half-skill bots won 20 of 80 with it, 38 without.)
 */
export const INHALE = { warn: 1.5, time: 3, pull: 0.3, bite: 40, tick: 0.5, damage: 0.08 };
/**
 * Banked Coals (his phase 3 in the `bank` version, on Ember Spill's timer, in place of the embers): `count` gold circles of
 * `radius`, `near` or `far` from him in turn, landing after `fuse` s. A hero standing in one smothers it; an empty one he eats
 * (COAL.emberHeal and COAL.emberDamage, as for an ember). No blast and no adds.
 */
export const BANK = { count: 2, radius: 50, fuse: 4, near: 120, far: 170 };
/** Phase 12 W3 and Phase 15 Y3: Grandmother Slag's versions. `pour`: phase 2 is the Pour's molten lanes. `brim`: the Brimming, cooling islands that sink. `flow`: the Overflow, the pit floods in from the rim. */
export type SlagVariant = 'pour' | 'brim' | 'flow';
export const SLAG_VARIANTS: SlagVariant[] = ['pour', 'brim', 'flow'];
/**
 * Phase 15 Y3 the Overflow (her phase 2 in the `flow` version, in place of the Pour's lanes): every `every` s (first after
 * `first`) the pit overflows from the rim. After a `warn` s warning, for `last` s every hero farther than `safeR` from her
 * burns `burn` of max health each `tick` s, so the raid gathers at her feet. The party heat burns `heat` (the Pour's is SLAG.heat) as before.
 */
export const OVERFLOW = { every: 14, first: 4, warn: 2.5, last: 4, safeR: 190, burn: 0.03, tick: 0.5, heat: 0.035 };
/**
 * The Brimming (her phase 2 in the `brim` version, in place of the Pour's lanes): `count` cooling islands of `radius`,
 * `near` or `far` from her. Each lasts `life` s (dimming for its last `warn`), then sinks and a new one rises elsewhere.
 * The rising slag burns a hero off an island `heat` of max health every SLAG.heatEvery s, and one on an island nothing.
 */
export const BRIM = { count: 3, radius: 80, life: 12, warn: 3, near: 170, far: 260, heat: 0.06 };
/** Phase 12 W2 and Phase 15 Y3: Oskel's versions. `rivets`: a ring under every hero. `cut`: Die Cut, half the floor at once. `punch`: Punch Line, three rows marching out from him. */
export type OskelVariant = 'rivets' | 'cut' | 'punch';
export const OSKEL_VARIANTS: OskelVariant[] = ['rivets', 'cut', 'punch'];
/**
 * Phase 15 Y3 Punch Line, on the Rivets timer: `rows` rows of punches run out from Oskel's feet, evenly spaced round him, one through a
 * hero (or, while a Downstroke plate is open, with the plate midway between two rows, so its taker is safe). Each row is `n` circles of `r`, `gap` apart;
 * the nearest lands after `first` s and each one further out `step` s later, so the punches march out across the floor. The nth punch out
 * has radius `r` + `grow` x n (55 at his feet to 85 at the far end), so melee under him lose less uptime than heroes standing off.
 */
export const PUNCH = { every: 7, rows: 3, n: 6, r: 55, grow: 6, gap: 90, first: 1.4, step: 0.25, damage: 35 };
/** True for a Punch Line punch's radius (PUNCH.r + PUNCH.grow * n, for n below PUNCH.n): its sound keys on the slam's size. */
export const isPunchR = (r: number): boolean => {
  for (let n = 0; n < PUNCH.n; n++) if (r === PUNCH.r + PUNCH.grow * n) return true;
  return false;
};
/** Die Cut: on the Rivets timer, a half-floor cut through Oskel with a `fuse` s warning; everyone in it takes `damage` (scaled by tier as it lands). */
export const DIECUT = { every: 9, fuse: 2.4, damage: 45 };
/** Phase 12 W2 and Phase 15 Y3: Ysmeret's versions. `still`: the Twin Vents stay where they open. `wander`: they circle her while they fuse. `roll`: Rolling Vents, one at a time round her. */
export type YsmeretVariant = 'still' | 'wander' | 'roll';
export const YSMERET_VARIANTS: YsmeretVariant[] = ['still', 'wander', 'roll'];
/**
 * Phase 15 Y3 Rolling Vents: one vent at a time, `count` in a row. The first opens where Twin Vents would (on its usual fuse);
 * each next one opens `step` degrees further round her as the last one closes, on a shorter `fuse`. The way round flips every cast.
 */
export const ROLLING = { count: 3, step: 120, fuse: 3.4, };
/** Wandering Vents: each circle moves `speed` px/s around Ysmeret (heroes run 128 to 152), about 70 degrees over a 4 s fuse. */
export const WANDER = { speed: 70 };
/** Phase 12 W2 and Phase 15 Y3: Ondrel's versions. `choir`: Choir of Iron hurts every hero. `load`: Ironload marks one, and the party shares it. `home`: the Homeward Hammer, thrown out and flying back. */
export type OndrelVariant = 'choir' | 'load' | 'home';
export const ONDREL_VARIANTS: OndrelVariant[] = ['choir', 'load', 'home'];
/** Phase 16 U1: the group bosses have one phase, so their echo starts at `below` health: every other signature is the echo's, the first one first. */
export const GROUP_ECHO = { below: 0.25 };
/**
 * Phase 16 U1: the raid bosses' signatures run in one phase, so each echo starts at that boss's health share here
 * and alternates with the boss's own signature on the same timer, echo first.
 */
export const RAID_ECHO = { regent: 0.4, colossus: 0.45, vorhulm: 1, slag: 0.5 };
/** Phase 16 U1: Grandmother Slag's echo windows in phase 2: `on` s on (one Overflow cycle), `off` s off. */
export const SLAG_ECHO = { on: 14, off: 10 };
/**
 * Phase 15 Y3 the Homeward Hammer, on the Choir's timer: he throws his hammer at the hero farthest from him. It lands
 * in a circle (`radius`, after `fall` s), then flies straight back to his hand along a line `width` px either side
 * (after `back` s). As it lands it rings through the floor: every hero loses `ring` of max health (growing like the Choir).
 * Each throw hits `grow` harder. While it is out he has no Hammer Sweep.
 */
export const HOMEWARD = { fall: 1.8, radius: 75, damage: 70, back: 1.2, width: 40, backDamage: 60, grow: 0.08, ring: 0.05 };
/**
 * Ironload, on the Choir's timer: marks a hero (not the one Ondrel is on) for `time` s. It lands for
 * `share` (+`grow` each time) of max health, split evenly among the living heroes within `radius` of the mark.
 * Four together take about what one Choir costs each; alone it is half a hero's health.
 */
export const IRONLOAD = { time: 5, radius: 110, share: 0.5, grow: 0.08 };
/** Phase 12 W1: Hessa's two versions. `riptide`: phase 2 speeds the rafts and the pull. `outsurge`: phase 2 turns the Ebb around. */
export type HessaVariant = 'riptide' | 'outsurge' | 'whirl';
export const HESSA_VARIANTS: HessaVariant[] = ['riptide', 'outsurge', 'whirl'];
/**
 * Phase 15 Y3 the Whirl: from phase 2 the Ebb swirls round the drain instead of only pulling in. Off a raft, a hero is carried
 * round at `spin` of their class speed and drawn in at `inward` of the usual pull; the way it turns flips every Ebb (World.whirlDir).
 */
export const WHIRL = { spin: 0.6, inward: 0.5 };
/**
 * Phase 16 U1: Hessa has two phases, so from `below` health every other Ebb runs her echo's way instead of hers.
 * 0.5 (was 0.25, QA's expert report): all of phase 2, so a run sees it about twice, not once at the very end.
 */
export const HESSA_ECHO = { below: 0.5 };
/** The Outsurge: the water pushes out to the rim instead of the drain, and burns `rimBurn` of max health a second within `rimR` of the edge (the drain's 0.1 at the centre). */
export const OUTSURGE = { rimR: 90, rimBurn: 0.1 };
/** How many phases each boss has, for the target frame ("Phase 2 of 3"). Unlisted bosses have 3; 1 means none to show. */
export const BOSS_PHASES: Partial<Record<EnemyKind, number>> = { nhevra: 2, ondrel: 1, ysmeret: 1, hessa: 2, oskel: 1 };

/** Kinds whose kill feeds the Hearthcoal. */
export const COLD_FED_BY: EnemyKind[] = ['rimehound', 'snuffer', 'frostWarden', 'hoarfrostWeaver'];

/** The Ashvents' group boss (G3; docs/design/group-dungeons.md). */
/**
 * C3, the raid: Grandmother Slag in the Crucible. Three phases by health, each
 * built on a verb the party already knows from the group dungeons.
 * Spec and tuning: docs/design/raid.md.
 */
export const SLAG = {
  /** Phases start at these shares of her health: 2 The Pour, 3 Last Ember. */
  phase2: 0.66, phase3: 0.33,
  /**
   * Ladle Pour: the tank hit, through dodges and shields, on the hero picked at wind-up.
   * It leaves `ladleStacks` of Ladle Burn (Slag Grip stacks: any ally's heal clears them),
   * and each stack still on the target makes the next pour hit `ladleStackMult` harder.
   */
  ladle: 60, ladleStacks: 2, ladleStackMult: 0.3, ladleEvery: 6, ladleLate: 9, ladleCast: 2, firstLadle: 6,
  /**
   * Seared (on `Player.sunderT`, like Hammerdeep's Sundered): a pour on a hero still Seared
   * hits `searMult` harder. It outlasts the gap between pours (6 s, then 9 s) but not two
   * gaps, so two tanks trading the boss after each pour never take a Seared pour.
   */
  searTime: 10, searMult: 0.4,
  /** Ladle Burn: share of max health per second per stack, up to `slagMax` stacks. */
  burnTick: 0.01, slagMax: 6,
  /** Phase 1: Slaglings pour out of the channels. */
  addsEvery: 10, adds: 5, firstAdds: 6,
  /** Phase 2, The Pour: molten lanes from her feet (narrow cones), one aimed at a hero. */
  pourEvery: 4, pourCast: 1.6, pourLanes: 3, pourRange: 620, pourArc: 18, pourDamage: 45,
  /** Phase 2: the rising slag burns every hero this share of max health every `heatEvery` s. */
  heat: 0.03, heatEvery: 3,
  /** Phase 3, Last Ember: Ysmeret's two checks together (soak vents, then Cinder Marks). */
  ventEvery: 9, ventFuse: 4, ventDist: 220, ventRadius: 55, ventBlast: 70,
  marksEvery: 8,
  /** Cinder Marks' burst on its own hero (Scatter Embers' 10% from before #424 raised Ysmeret's). */
  marksSelf: 0.1,
  /** Hard enrage: this long after she appears, she casts Last Ember, which wipes the party. */
  hardEnrage: 420, lastEmberCast: 5,
};

/** Raid 3's tuning: the Cinder Colossus in the Smeltery (docs/design/raid3.md). */
/** Raid 4 (the Flue): the Furnace Regent. */
export const REGENT = {
  phase2: 0.6, phase3: 0.25,
  /** Decree: every `decreeEvery` s (two at once in phase 2), on a non-tank. It burns its holder `decreeTick` of max health a second and anyone within `scorchRadius` `scorchTick`; after `decreeTime` s it bursts for `decreeBurst` of every hero's max health. */
  decreeEvery: 10, firstDecree: 6, decreeTime: 8, decreeTick: 0.01, scorchRadius: 70, scorchTick: 0.02, decreeBurst: 0.5,
  /** Passing: touch (within `passRange`) a hero who can hold it, after it has `settle` s on you. The passer is Spent for `spentTime` s; after `decreePasses` passes it fades (`edictPasses` in phase 2). A tank can take one by hand. */
  passRange: 50, settle: 1, spentTime: 6, decreePasses: 2, edictPasses: 1,
  /**
   * Ash Fall (phase 2): a circle under every hero. Until 22 Nov 2026 its 70 was scaled by tier twice (once when
   * cast, again when it lands); the Flue was tuned that way at its tier 11, so ashDamage keeps that hit there
   * (70 x 1.12^10, about 217 before tier) and now scales once, like every other telegraph, at other tiers.
   * 24 Nov 2026: halved to 35 x 1.12^10 (about 109). At 217 one circle landed for 145-180% of max health at t11, so a
   * single forgotten circle killed any hero, tank included; with average mistakes Ash Fall and Summons won 31 and 17
   * of 80 against Tithe's 80. At 109 a hit is 73-90% of max health and they win 58 and 48 (skills; docs/design/variety.md).
   */
  ashEvery: 6, ashCast: 1.5, ashRadius: 70, ashDamage: 35 * dpow(1.12, 10),
  /** Abdication (phase 3): a party-wide burn every `officeEvery` s, growing `officeGrow` a pulse. */
  officeEvery: 3, officeDamage: 0.025, officeGrow: 0.12,
  hardEnrage: 480, lastWordCast: 5,
};

export const COLO = {
  phase2: 0.6, phase3: 0.3,
  /** Front and back: within `frontArc` of his facing is plated, past `backArc` is his open back. */
  frontMult: 0.5, backMult: 1.5, frontArc: Math.PI / 2, backArc: (2 * Math.PI) / 3,
  /** How fast he turns toward his target, radians a second. */
  turnRate: 1.6,
  sweepEvery: 6, firstSweep: 5, sweepCast: 1.5, sweepRange: 200, sweepArc: 90, sweepDamage: 40,
  wheelEvery: 9, firstWheel: 3, wheelCast: 2, wheelWindow: 8,
  meltEvery: 3, meltDamage: 0.03, meltGrow: 0.3,
  hardEnrage: 480, pourOutCast: 5,
};

export const COAL = {
  /** Phases start at these shares of his health: 2 Swallow, 3 Ember Feast. */
  phase2: 0.6, phase3: 0.25,
  /** Gorge: an interruptible channel; if it finishes he heals `gorgeHeal` of max health. */
  gorgeEvery: 8, gorgeCast: 3, gorgeHeal: 0.08, firstGorge: 6,
  /**
   * Swallow (phase 2 on): the non-tank hero who has dealt the most damage goes inside for `swallowTime` s,
   * losing `swallowTick` of max health a second (never below 1). Break the Craw at his side to get them out;
   * otherwise they are Digested (downed) when the time runs out. `crawDist` is how far from his middle the Craw sits.
   */
  swallowEvery: 10, firstSwallow: 4, swallowTime: 8, swallowTick: 0.06, crawDist: 90, spitShield: 1.5,
  /** Ember Feast (phase 3): `spillN` embers scatter `spillMin`..`spillMax` from him; he inhales any left after `emberLife` s. */
  spillEvery: 7.5, firstSpill: 3, spillN: 6, spillMin: 140, spillMax: 320, emberLife: 7, emberPick: 34,
  /** Each ember he eats heals him this share and makes his blows this much harder for the rest of the fight. */
  emberHeal: 0.02, emberDamage: 0.05,
  /**
   * CP4 (melee answers): Chomp, his blow on the tank in place of his touch (18 every 0.6 s whoever stood in reach).
   * A `chompCast` s cast, then `chompEvery` s before the next; it lands on the hero picked at wind-up.
   */
  chomp: 12, chompCast: 1, chompEvery: 2, firstChomp: 3,
  /** The hard enrage, the same as the Crucible's (Burnout reads SLAG's numbers for any raid). */
  hardEnrage: 420, lastMealCast: 5,
};

export const YSMERET = {
  /** Twin Vents: two soak circles this far either side of Ysmeret; an empty one blasts every hero. */
  ventEvery: 16, ventEnraged: 8, ventFuse: 4, ventDist: 220, ventRadius: 55, ventBlast: 70, firstVents: 8,
  /** Scatter Embers: each hero's burst costs them `scatterSelf` of max health and each other hero inside `scatterOther`. */
  /** Phase 12 healer check: scatterSelf 0.1 -> 0.12, so a party with no healer wins under 25% at tier 6 (was 39%). */
  scatterEvery: 14, scatterCast: 2.5, scatterRadius: 80, scatterSelf: 0.12, scatterOther: 0.35, firstScatter: 4,
  /** Bellow Slam: the tank hit, through dodges and shields. Lighter than Anvilfall: the tank also runs to vents. */
  bellow: 90, bellowEvery: 9, bellowCast: 1.5, firstBellow: 5,
  /** Soft enrage: vents open twice as often. */
  enrageAfter: 270,
};

/**
 * YSMERETV2 (design 25 Nov, ysmeret-v2.md): starting values. Stage 1 is today's fight, but Bellow Slam waits while her vents
 * are open (`bellowWaits`). At `split` of her health she splits into two flames `apart` px apart (inside a Lumen's heal reach,
 * 500) that share one health (what she had left x `hpMult`). Each stays within `leash` of where it landed (neither hurts by touch,
 * NO_TOUCH) and casts Scatter Embers on its own timer (offset by half); only the flame on the tank Bellows
 * (`bellowEvery`). A flame with no hero within `flareR` for `flareAfter` s flares and hits every hero for YSMERET.ventBlast.
 * `split: 0` keeps stage 1 only. Tuned 25 Nov (h4b-ashvents-grid.md): hpMult 1.6, bellowEvery 12.
 */
export const YSMERETV2 = {
  bellowWaits: 1, split: 0.5, apart: 420, firstScatter: 3,
  hpMult: 1.6, leash: 40, flareR: 150, flareAfter: 3,
  /** A flare hits for YSMERET.ventBlast x this. */
  flareMult: 1,
  /** Stage 2: the flame holding the tank (her threat target; the first flame with no tank up) Bellow Slams every this many s (0 = none). */
  bellowEvery: 12,
};

/**
 * OSKELV2 (design 25 Nov, oskel-v2.md): starting values. Stage 2 from `stage2` of his health: the press bed carries
 * everyone `belt` a second and flips at each Downstroke (`flipWarn` s of warning first); the downstream `arc` (radians)
 * of the rim, `depth` deep, is the crush line (`crush` of max health, pushed `push` upstream, or further if the belt would carry a hero standing still back onto it in under `pushSecs`). Stage 3 from `stage3`:
 * `belt3`, no more flips. `hpMult`: his health under v2. Belt 30 and hp x0.9 are design's two levers, measured 25 Nov (see the PR).
 */
export const OSKELV2 = {
  stage2: 0.55, stage3: 0.2, belt: 30, belt3: 70, flipWarn: 1.5,
  arc: Math.PI / 2, depth: 30, crush: 0.35, push: 120, pushSecs: 2, hpMult: 0.9,
  /** 1: the Downstroke plate rides the belt (design's rule); 0 for measuring only. */
  plateRides: 1,
};

export const OSKEL = {
  /**
   * Downstroke: one soak circle `downDist` from Oskel. Everyone under it who wasn't Pressed
   * becomes Pressed for `pressed` s; a Pressed hero under it takes `crush` of max health and
   * doesn't count. `pressed` is longer than `downEvery`, so nobody takes two in a row.
   * A missed one hits every hero for `downMiss` (and spawns adds, like any missed soak). 24 Nov 2026: 70 -> 50. With average
   * mistakes a party missed a quarter of its Downstrokes (one forgotten taker is a miss), at about 40% of everyone's health
   * each, and the base party won 41 / 20 of 80 at t10 / t11 against 80 / 77 at full skill (skills; docs/design/variety.md).
   */
  downEvery: 13, downEnraged: 8, downFuse: 4, downDist: 200, downRadius: 60, downMiss: 50, firstDown: 7,
  pressed: 20, crush: 0.5,
  /** Rivets: a ring under every hero; step out. */
  rivetEvery: 9, rivetFuse: 1.6, rivetRadius: 60, rivet: 30, firstRivets: 4,
  /** Stamp: the tank hit, through dodges and shields. */
  stamp: 75, stampEvery: 10, stampCast: 2, firstStamp: 5,
  /** Soft enrage: Downstrokes come faster than Pressed wears off for a duo. */
  enrageAfter: 270,
};

/**
 * ONDRELV2 (design 25 Nov, ondrel-v2.md): starting values for the grid. Stage 2 from `stage2` of his health: each
 * Anvilfall leaves a flat patch of burning slag (radius `r`, at most `cap`; no block, walking and shots pass) that burns
 * `burn` of max health every `tick` s while a hero stands in it, until stage 3. Stage 3 from `stage3`: every patch
 * glows `glow` s, then bursts (`burstR`, `burst` scaled by tier). Anvils as blocks (the first spec) cost average
 * parties 4-16 of 80 (engineering/h4a-hammerdeep-grid.md), so design dropped them.
 */
export const ONDRELV2 = {
  stage2: 0.6, stage3: 0.15, // stage 3 from 15% (design 25 Nov: 25% -> 15%, a little more slag at no cost: 4 cells 71/45/77/80 of 80)
  r: 80, cap: 4, burn: 0.03, tick: 0.5,
  glow: 2.5, burstR: 110, burst: 45,
  /** Stage 3: his version's move comes every choirEvery x this (design 25 Nov: 1, the normal timer; 0.5 measured too hard). */
  lastChoir: 1,
  /** His health under ONDRELV2 only, x this (design 25 Nov: the stage costs a number; -15% is the smaller cut that passed all 4 cells). */
  hpMult: 0.85,
};

export const ONDREL = {
  /** Anvilfall: the tank-buster on the threat target, through dodges and shields. */
  anvil: 160, anvilEvery: 12, anvilCast: 2.5, firstAnvil: 6,
  /**
   * Sundered: the next Anvilfall within this long hits harder. Shorter than
   * `anvilEvery`, so it only bites once the boss enrages (Anvilfall every
   * `anvilEnraged` s): then the tank needs a cooldown or a taunt swap.
   */
  sunderTime: 8, sunderMult: 1.5, anvilEnraged: 7,
  /**
   * Hammer Sweep: a frontal cone at the target between Anvilfalls. Telegraphs scale by tier as they land. Before Phase 12 the 14 here was scaled twice
   * (once when made), so 25 keeps tier 6 where it was (14 x 1.12^5 = 24.7).
   */
  sweepEvery: 5, sweepCast: 1.1, sweepRange: 230, sweepArc: 70, sweepDamage: 25,
  /** Choir of Iron: every hero loses this share of max health, growing each time. */
  choir: 0.12, choirGrow: 0.02, choirEvery: 10, choirCast: 1.5, firstChoir: 9,
  /** Slag Grip: a melee hit that stacks a burn (share of max health per second per stack). */
  gripEvery: 2.5, gripReach: 30, slagTick: 0.01, slagMax: 5,
  /** Batch 15 step 9b: Slag Grip's wind-up (a boss swing: FOE_SWING.bossWind, the 0.8 s every boss tell shows). Its wedge reaches `gripReach` past his edge, not FOE_SWING.reach. */
  gripWind: 0.8,
  /** Soft enrage: the Choir comes twice as often. */
  enrageAfter: 240,
};

const ACOLYTE_RING = 190;
/**
 * Acolytes channel Kindle into their ward: `heal` of its health per second,
 * until they die. Three interactive versions were tried and dropped, because
 * each cost the Duskblade Kiln wins at tier 6 (see docs/design/balance.md):
 * a Quenchable Kindle cast, a cast that heavy hits break, and a channel that
 * heavy hits stagger.
 */
export const ACOLYTE = { heal: 0.008 };

function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function cellKey(cx: number, cy: number): number {
  return (Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663)) & (HASH_SIZE - 1);
}

function dist2(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function segDist2(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const len2 = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / len2));
  return dist2(px, py, x1 + vx * t, y1 + vy * t);
}
export { HEAT_TUNING }; // tools' TUNE=HEAT_TUNING.x=y reaches the Heat numbers
export { NAMED }; // tools' TUNE=NAMED.x=y reaches the named-foe numbers
