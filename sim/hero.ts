import { HEAT_TUNING } from './content/heat';
import type { OmenId } from './content/omens';
import { dpow } from './dmath';
import { SEASON, SeasonReward, SeasonState, runMarks, seasonDef, seasonLevel, seasonRewards, seasonState } from './content/season';
import { ACHIEVEMENTS, Achievement, AchievementView, Deeds, addDeeds } from './content/achievements';
import { COLLECTION_REWARDS, CollectionReward, EntryKey, entriesOf, rewardProgress } from './content/collections';
import { DUNGEONS, SOLO_DUNGEON_IDS, type DungeonId } from './content/dungeon';
/**
 * The persistent hero: levels, permanent talent points, inventory and gear.
 * Everything here is pure functions over plain data so it can run on the
 * server later (loot must be rolled server-side once cloud saves exist).
 */
import { KEYS, keyEmbers, keyIlvl, keyPar, keyPieceShare, keyStep, keyTier } from './content/keys';
import { CACHE, CacheRewardKind, CacheState, cacheEmbers, cacheOpened, cachePlace, cacheRng, cacheState } from './content/cache';
import { Rng } from './rng';
import { RIVAL, addRival, breakDead, findTrick, rivalDue } from './rival';
import type { TrickId } from './content/tricks';
import type { ChestTrickId } from './content/chesttricks';
import { fxHeld, homeFx, offerKeyFx, withSlotFx, type FxId, type KeyFxSteer } from './keyfx';
import { effectsLost } from './content/words5n';
import { asWorn, carryForge, keyForgeLead, pastCaps } from './forge';
import { GRIT, MAX_TIER } from './content/scaling';
import { bountyEmbers } from './content/bounty';
import { BLUEPRINTS, ClassId, TALENTS, TalentId } from './content/emberwright';
import { ALT_OPTIONS, AltId, CLASSES, cleanAlts } from './content/classes';
import { TREE, TREE_NODES, TreeNodeId, canTakeNode, isTreeNode } from './content/trees';
import type { SetId } from './content/sets';
import { RunSummary } from './world';
import { BlueprintId, RELIC, RELICS, RELIC_BLUEPRINTS, isRelicBlueprint } from './content/relics';
import { SEALED_JAR } from './content/sealedjar';
import { CHEST, CHESTS, CHEST_KINDS, ChestKind, chestOdds, chestPieces } from './content/chests';
import { sealed } from './content/freepart';
import { CRAFT, hasCraft } from './content/craft';
import {
  Item, MythicId, mythicPool, WeaponFxId, WEAPON_FX, weaponFxFor, TreasureDef, TreasureId, TREASURES, TREASURE_MAX_RANK, TREASURE_ROLL, DROP_SLOTS, RING, RING_FX, RING_FX_IDS, RingFxId, ringFxValue, keyFxValue, AmuletBuff, amuletBuff, amuletFrom, AMULET, hasTreasures, treasurePool, treasuresMissing, treasureFoundKeys, hoardPool, GROUP_HOARD, treasureValue, ruleId, RARITIES, RARITY, Rarity, LOOT, LootSource, rarityOdds, fixRarity, SLOTS, SLOT_MAIN, STATS, Slot, Stat, itemName,
} from './content/items';

export type PassiveId = 'might' | 'fortitude' | 'insight' | 'alacrity';
/** A permanent point: an old stat point or a character tree node (content/trees.ts). */
export type PointId = PassiveId | TreeNodeId;

/**
 * Hero talents: permanent points bought with hero levels. `text` is the short label,
 * `tip` the long-press tooltip (what it does, per point, and at max).
 */
export const PASSIVES: Record<PassiveId, { name: string; text: string; tip: string; max: number }> = {
  might: { name: 'Might', text: '+3% damage per point', tip: 'Hit harder with everything. +3% damage per point, +30% at 10 points.', max: 10 },
  fortitude: { name: 'Fortitude', text: '+8 health per point', tip: 'More health. +8 max health per point, +80 at 10 points.', max: 10 },
  insight: {
    name: 'Insight', text: '+4% experience per point',
    tip: 'Level up faster during a delve, so you catch Sparks sooner. +4% experience per point, +20% at 5 points.', max: 5,
  },
  alacrity: {
    name: 'Alacrity', text: '+2% attack speed per point',
    tip: 'Your basic attack fires faster. +2% attack speed per point, +20% at 10 points.', max: 10,
  },
};

/** Runs without an Epic or better before the end chest's last item is one (26 Nov: 10 -> 30, Epics are meant to be rare). */
export const PITY_LIMIT = 30;
/** Mythics (build-changing items) only drop from this tier up, so the first ones are a milestone. */
export const MYTHIC_FROM_TIER = LOOT.mythicFromTier;

export interface HeroProfile {
  version: 1;
  level: number;
  xp: number;
  passives: Partial<Record<PointId, number>>;
  embers: number;
  inventory: Item[];
  equipped: Partial<Record<Slot, string>>;
  pity: number;
  runs: number;
  wins: number;
  bestTime: number;
  nextItemId: number;
  /** Highest difficulty tier unlocked (win a tier to unlock the next). */
  maxTier: number;
  /** The tier this character last delved (or was moved up to by a win). The hub opens on it (see startTier). */
  lastTier?: number;
  /** Class picked on the title screen (older saves have none: Emberwright). */
  cls?: ClassId;
  /** Forge actions taken; seeds temper rolls so they can be re-checked. */
  forged?: number;
  /** Losses in a row on one dungeon and tier, which grant Grit there. */
  grit?: { key: string; stacks: number };
  /** Day of the last daily bounty that paid out. */
  bountyDay?: number;
  /** Playtest fix (29 Nov panel): your fastest Quick Delve win today, in whole seconds, for the end screen and the board. */
  bountyBest?: { day: number; seconds: number };
  /**
   * The classes not being played right now, each with its own progress. The
   * top-level fields are always the selected class's character. Saves from
   * before this field have none: their progress belongs to the selected class.
   */
  roster?: Partial<Record<ClassId, Character>>;
  /** P1: this week's quests (shared by every class, like the daily bounty). */
  weekly?: unknown;
  /** 1.0 CP6: the Weekly Cache (shared by every class), filled by wins (docs/design/weekly-cache.md). */
  cache?: CacheState;
  /** Titles earned (deeds, collection rewards, seasons; the old weekly quests gave one for all three). */
  titles?: string[];
  /** P3: Delver's Key level per solo dungeon, and the best key level beaten in each (for leaderboards). */
  keys?: Partial<Record<DungeonId, number>>;
  keyBest?: Partial<Record<DungeonId, number>>;
  /** Batch 16 step 5zzb: the lower Key picked per solo place (pickKey); none = the hero's own Key there. */
  keyPick?: Partial<Record<DungeonId, number>>;
  /** Batch 16 step 5zzzzl: won Keys spent on each effect's next rank (sim/keyfx.ts). */
  fxWork?: Partial<Record<FxId, number>>;
  /** Batch 16 step 5zzzzx: the skill tricks won Keys taught this character, and the one worn (content/tricks.ts). */
  tricks?: { known: TrickId[]; on: TrickId };
  /** Batch 20 step 2: won chests in a row that taught no trick (sim/rival.ts), and the last trade a chest offered (its slot and Treasure). */
  trickDry?: number;
  rivalWas?: string;
  /** Batch 6 fix step 6c: per solo place, this character's `runs` count at its last win there that took the fire (grownPlace). */
  fireTaken?: Partial<Record<DungeonId, number>>;
  /** Batch 7 fix step 5c: per group place or raid, this character's `runs` count at the last sure Treasure from there (SURE_TREASURE). */
  treasureAt?: Partial<Record<DungeonId, number>>;
  /** 1.0 CP2 mastery card: this character's fastest win, in seconds, per `dungeon:tier` (bestKey). */
  bestClear?: Record<string, number>;
  /** Batch 4 step 6b: this character's closest lost try per unbeaten `dungeon:tier` (bestKey); cleared by a win there. */
  bestTry?: Record<string, TryMark>;
  /**
   * Batch 8 fix 9b: what the past-the-caps end line last told this character (sim/progressline.ts): the Forge raise it
   * called ready (`itemId:ilvl:cost`, said once until a Refire or a new cost) and the gear score it last showed.
   */
  pastSeen?: { forge?: string; gear?: number };
  /** Top ten step 14: this character's fastest finished Boss Rush, in seconds, per Rush length (content/bossrush.ts rushKey). */
  rushBest?: Record<string, number>;
  /** Slagbinder stance (Anvil tanks, Bellows fills a damage slot); kept per character. Default Bellows. */
  stance?: 'anvil' | 'bellows';
  /** Old saves: the level-8 ability option was on. Read as `alts` holding that option. */
  alt?: boolean;
  /** Ability options (ALT_OPTIONS ids) picked for this character, one per slot; each applies from its level. */
  alts?: AltId[];
  /** P4: every collection book entry the account has held (shared by every class), and the rewards already paid. */
  collection?: EntryKey[];
  collectionPaid?: string[];
  /** P2: this season's track (shared by every class), the glows earned in any season, and what the hero wears. */
  season?: SeasonState;
  glows?: string[];
  /** P2: each season trail earned, by id, at its highest stage (1 to 3). */
  trails?: Record<string, number>;
  wear?: { title?: string; glow?: string; trail?: string };
  /** P6: what the account has done (shared by every class), and the achievements already paid. */
  deeds?: Deeds;
  achieved?: string[];
  /** Phase 15 Y4: the Seen log (sim/seen.ts), `dungeon:kind:id` keys, shared by every class. */
  seen?: string[];
  /** Halls (keep it simple, 25 Nov): encounters whose fight tip this account has already been shown on a Halls map. */
  tipsSeen?: string[];
  /** 1.0 CP4 Blueprints (docs/design/blueprints.md), shared by every class: the ones held (BLUEPRINTS ids, each a Spark
   * added to its class's draft pool), and the bosses (by dungeon) whose first-kill Blueprint has been paid. */
  blueprints?: BlueprintId[];
  bpBosses?: string[];
  /** 1.0 CP4 step 2: held Blueprints already picked in a draft (or, for a Relic, the Relic pick) at least once (the draft marks the rest "Blueprint"). */
  bpPicked?: BlueprintId[];
  /**
   * Epic bosses step 2 (docs/design/opening.md, "Lose, get stronger, rematch"): the opening's one Forge upgrade is lit
   * (Combustion opens before level 3, FIRST_DELVE.upgrade), and how many of the opening's boss fights were lost before
   * a win (the next opening run is rematch number openingLosses).
   */
  openingFire?: boolean;
  openingLosses?: number;
  /** Top ten step 13: the Omens this account dares on its solo delves (sim/content/dares.ts), shared by every class. */
  dares?: OmenId[];
  /** World bosses (server ids) whose Epic this account has had, for its own share or for the boss falling: one a boss. */
  bossPaid?: number[];
  /** How many times this save was reset (resetCharacter / resetProgress). The higher count wins in newerHero, so an old cloud or local copy never brings back progress the player chose to erase. */
  resets?: number;
  /** Batch 7 step 6: the save epoch (sim/savewipe.ts; none = 0). A newer epoch always wins in newerHero; the launch build wipes older saves once. */
  epoch?: number;
  /**
   * Batch 10 step 2 (docs/design/free-part.md): the Court's First Seal is broken (the one purchase). An account field like
   * the link code, not in CHARACTER_KEYS: every class shares it. Kept by save.ts, resetProgress and the launch save wipe.
   * Read only through sealed() (sim/content/freepart.ts), which ignores it while the Seal doesn't stand.
   */
  sealBroken?: boolean;
  /**
   * Batch L step L6 (loot-chase.md 2g): Delver's Craft ranks bought (0-5, sim/content/craft.ts). An account field like the
   * ember purse, shared by every class; it changes chests only, never a fight.
   */
  craft?: number;
  /** Batch L step L6: won delves in a row whose chest was not a Hoard (any class), for Hoard Promise. */
  hoardDry?: number;
}

/** What belongs to one class's character. The rest (class choice, item ids, Forge seed, daily bounty) is shared. */
/** The options this character picked (old saves' `alt` reads as the level-8 option), whether or not unlocked yet. */
export function altsPicked(cls: ClassId, h: Pick<HeroProfile, 'alt' | 'alts'>): AltId[] {
  return cleanAlts(cls, h.alts ?? (h.alt ? [ALT_OPTIONS[cls][0].id] : []));
}

/** The ability options this character takes into the next run: picked, and at or past each one's level. */
export function altsOn(cls: ClassId, h: Pick<HeroProfile, 'alt' | 'alts' | 'level'>): AltId[] {
  return altsPicked(cls, h).filter((id) => (ALT_OPTIONS[cls].find((o) => o.id === id)?.level ?? 99) <= h.level);
}

/** P5: embers are not here. One purse is shared by every class (see shareEmbers and economy.md). */
export const CHARACTER_KEYS = ['level', 'xp', 'passives', 'inventory', 'equipped', 'pity', 'runs', 'wins', 'bestTime', 'maxTier', 'lastTier', 'grit', 'keys', 'keyBest', 'keyPick', 'fxWork', 'tricks', 'trickDry', 'rivalWas', 'fireTaken', 'treasureAt', 'bestClear', 'bestTry', 'pastSeen', 'rushBest', 'stance', 'alt', 'alts'] as const;
export type Character = Pick<HeroProfile, (typeof CHARACTER_KEYS)[number]>;

function freshCharacter(): Character {
  const n = newHero();
  return { level: n.level, xp: n.xp, passives: {}, inventory: [], equipped: {}, pity: n.pity, runs: 0, wins: 0, bestTime: 0, maxTier: n.maxTier };
}

function takeCharacter(h: HeroProfile): Character {
  const c = {} as Record<string, unknown>;
  for (const k of CHARACTER_KEYS) if (h[k] !== undefined) c[k] = h[k];
  return c as unknown as Character;
}

/**
 * P5: one ember purse for the whole account. Saves from before this kept a
 * purse per class in the roster; fold those into the shared one so nobody
 * loses embers. Safe to run on every load (it does nothing once merged).
 */
export function shareEmbers(h: HeroProfile): HeroProfile {
  if (!h.roster) return h;
  for (const c of Object.values(h.roster) as (Character & { embers?: unknown })[]) {
    if (!c || !('embers' in c)) continue;
    const e = typeof c.embers === 'number' && Number.isFinite(c.embers) ? Math.max(0, Math.floor(c.embers)) : 0;
    h.embers = (h.embers ?? 0) + e;
    delete c.embers;
  }
  return h;
}

/** Switches the played class: the current character goes to the roster, and the new class's own character (or a fresh one) comes out. */
export function switchClass(h: HeroProfile, cls: ClassId): void {
  const cur = h.cls ?? 'emberwright';
  if (cur === cls) return;
  const roster = { ...(h.roster ?? {}) };
  roster[cur] = takeCharacter(h);
  const next = roster[cls] ?? freshCharacter();
  delete roster[cls];
  for (const k of CHARACTER_KEYS) delete h[k];
  Object.assign(h, freshCharacter(), next);
  h.roster = roster;
  h.cls = cls;
}

/**
 * Start one class over: its level, talents, gear, bags, keys and records go back to a fresh level 1.
 * Everything account-wide stays (the shared ember purse, collection, titles, deeds, season, the other classes).
 */
export function resetCharacter(h: HeroProfile, cls: ClassId): void {
  if ((h.cls ?? 'emberwright') === cls) {
    for (const k of CHARACTER_KEYS) delete h[k];
    Object.assign(h, freshCharacter());
  } else if (h.roster?.[cls]) {
    const roster = { ...h.roster };
    delete roster[cls];
    h.roster = roster;
  }
  h.resets = (h.resets ?? 0) + 1;
}

/** Start the whole account over: a brand new hero, keeping only the reset count (see newerHero). */
export function resetProgress(h: HeroProfile): HeroProfile {
  const fresh: HeroProfile = { ...newHero(), resets: (h.resets ?? 0) + 1 };
  if (h.bossPaid) fresh.bossPaid = h.bossPaid; // the server still holds this account's damage, so a paid boss stays paid
  if (h.epoch) fresh.epoch = h.epoch; // keep the save epoch, so the launch wipe (sim/savewipe.ts) never runs on it again
  if (h.sealBroken) fresh.sealBroken = true; // the purchase is not progress: starting over never re-seals (free-part.md)
  return fresh;
}

/** Every class that has a character, the one being played first: for the Settings "Start over" list. */
export function charactersMade(h: HeroProfile): { cls: ClassId; level: number; runs: number }[] {
  const cur = h.cls ?? 'emberwright';
  const out = [{ cls: cur, level: h.level, runs: h.runs ?? 0 }];
  for (const [cls, c] of Object.entries(h.roster ?? {}) as [ClassId, Character][]) {
    if (c && cls !== cur) out.push({ cls, level: c.level ?? 1, runs: c.runs ?? 0 });
  }
  return out;
}

/** The character for `cls`, whether it is being played or waiting in the roster. */
export function characterOf(h: HeroProfile, cls: ClassId): Character | undefined {
  return (h.cls ?? 'emberwright') === cls ? takeCharacter(h) : h.roster?.[cls];
}

/** Delves played across every class on this save (CP3 opening: a save with none opens on the title, docs/design/opening.md). */
export function savedRuns(h: HeroProfile): number {
  return totals(h).runs;
}

/**
 * The played class's place in the ease-in (WorldOptions.runsDone, World.easeIn): 0 on a save that has never delved, then
 * its own delves plus one, so every class's first two Kiln tier 1 delves are eased (Steve 23 Dec 2026). The Emberwright's
 * opening is its first delve, so its own count already fits. Counting the save's delves left a class first picked at delve
 * 4 with none: casual bots won 0 of 16 (Bulwark) and 3 of 16 (Cutwick) there.
 */
export function easeRuns(h: HeroProfile): number {
  if (savedRuns(h) === 0) return 0;
  return (h.cls ?? 'emberwright') === 'emberwright' && h.runs > 0 ? h.runs : h.runs + 1;
}

/** Delves and levels across every class, for picking the newer of two saves. */
function totals(h: HeroProfile): { runs: number; levels: number; xp: number } {
  const all = [takeCharacter(h), ...Object.values(h.roster ?? {})] as Character[];
  return {
    runs: all.reduce((a, c) => a + (c.runs ?? 0), 0),
    levels: all.reduce((a, c) => a + (c.level ?? 1), 0),
    xp: all.reduce((a, c) => a + (c.xp ?? 0), 0),
  };
}

export function newHero(): HeroProfile {
  return {
    version: 1, level: 1, xp: 0, passives: {}, embers: 0, inventory: [], equipped: {},
    pity: 0, runs: 0, wins: 0, bestTime: 0, nextItemId: 1, maxTier: 1,
  };
}

export function heroXpToNext(level: number): number {
  return Math.round(120 + level * 60 + dpow(level, 2) * 8);
}

export function heroMaxLevel(): number {
  return 20; // alpha cap
}

export function pointsAvailable(h: HeroProfile): number {
  const spent = Object.values(h.passives).reduce((a, b) => a + (b ?? 0), 0);
  return h.level - 1 - spent;
}

/** Hero XP from a run: survives and kills both count, a loss still pays. */
export function heroXpForRun(s: RunSummary): number {
  const tier = s.tier ?? 1;
  return Math.round((s.kills * 0.06 + s.time * 0.5 + (s.victory ? 120 : 0)) * (1 + 0.1 * (tier - 1)));
}

/** Loadout: everything the hero brings into a run, as multipliers the sim reads. */
export interface Loadout {
  dmgMult: number;
  maxHpBonus: number;
  hasteMult: number;
  critBonus: number;
  speedMult: number;
  pickupMult: number;
  xpMult: number;
  mythics: MythicId[];
  /** Set pieces worn, by set. */
  sets: Partial<Record<SetId, number>>;
  /** Class weapon effects from the equipped weapon. */
  weaponFx: WeaponFxId[];
  /** CP6: the rank of each worn Treasure's rule, by rule id (a rule worn without a Treasure counts as rank 1). */
  ranks?: Partial<Record<string, number>>;
  /** Batch L step L3: the worn ring's named effect and its number (RING_FX, ringFxValue). */
  ringFx?: Partial<Record<RingFxId, number>>;
  /** Batch L step L4: the worn amulet's skill buff (amuletBuff), if it has one. */
  amulet?: AmuletBuff;
}

export const EMPTY_LOADOUT: Loadout = {
  dmgMult: 1, maxHpBonus: 0, hasteMult: 1, critBonus: 0, speedMult: 1, pickupMult: 1, xpMult: 1, mythics: [], sets: {}, weaponFx: [],
};

/** A worn item's set pieces: one for a plain piece; a set Treasure counts as 2 at rank 1 and 3 from rank 2 (rule 4). */
export function setPieces(it: Item): number {
  if (!it.set) return 0;
  return it.treasure ? ((it.rank ?? 1) >= 2 ? 3 : 2) : 1;
}

/** The rank of each worn Treasure's rule, by rule id (the highest, if two are worn). */
export function treasureRanks(items: Item[]): Partial<Record<string, number>> {
  const out: Partial<Record<string, number>> = {};
  for (const it of items) {
    if (!it.treasure || !TREASURES[it.treasure]) continue;
    const id = ruleId(TREASURES[it.treasure].rule);
    out[id] = Math.max(out[id] ?? 0, it.rank ?? 1);
  }
  return out;
}

export function equippedItems(h: HeroProfile): Item[] {
  return SLOTS.map((s) => h.inventory.find((i) => i.id === h.equipped[s])).filter((i): i is Item => !!i);
}

export function statTotals(h: HeroProfile): Record<Stat, number> {
  const t: Record<Stat, number> = { power: 0, vitality: 0, haste: 0, crit: 0, swiftness: 0, reach: 0 };
  for (const it of equippedItems(h)) for (const s of it.stats) t[s.stat] += s.value;
  return t;
}

export function loadoutFor(h: HeroProfile): Loadout {
  return loadoutFrom(h.passives, equippedItems(h));
}

/** Loadout from permanent passives plus a set of equipped items (used mid-run when gear changes). */
export function loadoutFrom(passives: Partial<Record<PointId, number>>, items: Item[]): Loadout {
  const t: Record<Stat, number> = { power: 0, vitality: 0, haste: 0, crit: 0, swiftness: 0, reach: 0 };
  for (const it of items) for (const s of it.stats) t[s.stat] += s.value;
  const p = (id: PassiveId) => passives[id] ?? 0;
  let treePts = 0;
  for (const [id, n] of Object.entries(passives)) if (isTreeNode(id)) treePts += n ?? 0;
  const ranks = treasureRanks(items);
  // The ring's effect and those won Keys put on other pieces (sim/keyfx.ts): the same one twice counts once, at its best.
  const ringFx: Partial<Record<RingFxId, number>> = {};
  const addFx = (id: RingFxId, v: number) => { ringFx[id] = Math.max(ringFx[id] ?? 0, v); };
  for (const i of items) {
    if (i.ringFx && RING_FX[i.ringFx]) addFx(i.ringFx, ringFxValue(i.ringFx, i.rarity));
    if (i.keyFx && RING_FX[i.keyFx.id]) addFx(i.keyFx.id, keyFxValue(i.keyFx));
  }
  const amulet = items.map(amuletBuff).find((b) => !!b);
  return {
    dmgMult: (1 + t.power / 100) * (1 + 0.03 * p('might')),
    maxHpBonus: Math.round(t.vitality + 8 * p('fortitude') + TREE.bulkHp * (passives.bulk ?? 0) + TREE.hardyHp * (passives.hardy ?? 0) + TREE.warmthHp * (passives.warmth ?? 0) + TREE.sturdyHp * (passives.sturdy ?? 0) + TREE.heftHp * (passives.heft ?? 0) + TREE.pointHp * treePts),
    hasteMult: (1 + t.haste / 100) * (1 + 0.02 * p('alacrity')),
    critBonus: t.crit / 100,
    speedMult: (1 + t.swiftness / 100) * (1 + TREE.strideSpeed * (passives.stride ?? 0)),
    pickupMult: 1 + t.reach / 100,
    xpMult: 1 + 0.04 * p('insight') + (items.some((i) => i.mythic === 'gluttonsGem') ? treasureValue('gluttonsGem', ranks.gluttonsGem) : 0),
    mythics: items.map((i) => i.mythic).filter((m): m is MythicId => !!m),
    sets: items.reduce<Partial<Record<SetId, number>>>((a, i) => (i.set ? { ...a, [i.set]: (a[i.set] ?? 0) + setPieces(i) } : a), {}),
    weaponFx: items.map((i) => i.weaponFx).filter((f): f is WeaponFxId => !!f),
    ...(Object.keys(ranks).length ? { ranks } : {}),
    ...(Object.keys(ringFx).length ? { ringFx } : {}),
    ...(amulet ? { amulet } : {}),
  };
}

/**
 * Average item level of the gear you wear. Empty slots are left out: counting them as 0 showed "Gear score 0" with a
 * Rare worn after the opening delve (one ilvl 1 piece over 6 slots rounds to 0), and an Upgrade on it didn't move the
 * number. 0 only when nothing is worn.
 */
export function gearScore(h: HeroProfile): number {
  const items = equippedItems(h);
  return items.length ? Math.round((items.reduce((a, i) => a + i.ilvl, 0) / items.length) * 10) / 10 : 0;
}

/**
 * Gear score as the player reads it: one decimal (batch 5 step 6, Track F3 strict). With six slots a Forge Upgrade
 * (+1 item level on one worn piece) moves the average by about 0.2, which a whole number hid 19 times in 25.
 */
export function gearText(score: number): string {
  return score ? score.toFixed(1) : '0';
}

/** A gear score change as the flourish shows it ("+0.2", "-1.5"); '' when it rounds to nothing. */
export function gearDelta(before: number, after: number): string {
  const d = Math.round((after - before) * 10) / 10;
  return d ? `${d > 0 ? '+' : ''}${d.toFixed(1)}` : '';
}

// ------------------------------------------------------------------ loot

/** What a won Key's effects read of a run. */
export type RunSummaryKey = Pick<RunSummary, 'victory' | 'keyLevel'>;

export interface RunRewards {
  /** Batch 16 step 5zzzzl: the effects this won Key offered, and the one it went to (sim/keyfx.ts). */
  keySteer?: KeyFxSteer;
  /** Batch 20 step 2: the skill trick this chest taught (content/chesttricks.ts); it is known, not worn. */
  trick?: ChestTrickId;
  heroXp: number;
  /** Batch L step L1: the chest a won delve opened (loot-chase.md section 6); its items are also in `items`. */
  chest?: RunChest;
  /** Batch L step L1: embers foe bags paid in place of gear (tier CHEST.bagEmbersFrom and up); also in embersGained. */
  bagEmbers?: number;
  items: Item[];
  /**
   * Batch 16 step 5zzn (5zzl panel: the win screen called a ring already on you "in your Bags"): pieces the run itself put
   * on that are still worn, with the item level each replaced (none: the slot was empty).
   */
  wornInRun?: { id: string; from?: number }[];
  /** Batch 16 step 5zzn: gear and tree health (Loadout.maxHpBonus, over the class's classHp) before and after the pieces the run put on, only when it fell; `by`: the id of the worn piece that cost most. */
  wornHp?: { from: number; to: number; by: string };
  /** Batch 19 step 6: past the caps, the id of the piece the chest made as a real question for a worn one (sim/rival.ts). */
  rival?: string;
  /** Batch 19 step 6: finds weaker than what is worn, broken down on the spot; their embers are in embersGained. */
  broke?: { pieces: number; embers: number };
  levelsGained: number;
  /** Every ember this run put in the purse, from all sources (the opening's end card: "You carried home N embers."). */
  embersGained?: number;
  /** 1.0 CP3: embers carried up from the fights this run cleared, kept in full on a loss (runEmbers). */
  carriedEmbers?: number;
  /** Embers paid by the daily bounty (0 if not a bounty, a loss, or already paid today). */
  bountyEmbers?: number;
  /** A won Quick Delve's time in whole seconds, and your best earlier today (none before the first win of the day). */
  bountyTime?: number;
  bountyBestBefore?: number;
  /** 1.0 CP6: Weekly Cache picks this run opened, and the week's wins after it (weekly-cache.md). */
  cacheOpened?: number;
  cacheWins?: number;
  /** P3: a key run's key level before and after, and the embers it paid. */
  keyFrom?: number;
  keyTo?: number;
  /**
   * Batch 16 step 5zzd (5zza panel: "Key -1 to +64" but the next Key was still +65): the Key the next delve here is
   * really played at (keyLevelOf), and the best Key won anywhere when the floor (KEYS.floorGap) lifted it over keyTo.
   */
  keyNext?: number;
  keyFloorBest?: number;
  /** Batch 16 step 5zzb: the hero's own Key here, when the run was played on a lower picked one (it does not move). */
  keyOwn?: number;
  keyEmbers?: number;
  /** Batch 6 fix step 6c: embers this win took from built-up fire (grownPlace), on top of the run's own. */
  fireEmbers?: number;
  /** Batch 9 fix 2b: past the caps, embers a plain win paid toward the Forge (plainForgeEmbers). */
  forgeEmbers?: number;
  /** Batch 16 step 5zzzzzp: this run's Treasures the Journal already listed as found, so no screen calls them new. */
  foundBefore?: TreasureId[];
  /** Batch 7 fix step 5c: the sure Treasure a win in a group place or raid brought (SURE_TREASURE). */
  sureTreasure?: TreasureId;
  /** Batch 6 fix step 6a: item levels this key win added to the Forge cap (a new best Key across every place). */
  keyCapUp?: number;
  /** Batch 8 step 4: this key win beat the best Key ever won in its place (the end screen's progress line). */
  keyNewBest?: boolean;
  /** Batch 10 step 3: this win reached the Court's First Seal (tier 7 sealed): the end screen says "Tier 7 is sealed." */
  sealReached?: boolean;
  /** Batch 8 fix 9b: the past-the-caps progress line, set by the client right after applyRun (sim/progressline.ts noteProgress). */
  progress?: string;
  /** CP6: Treasure copies this run found, each raising the held one's rank or (at rank 3) paying embers. */
  treasures?: TreasureNote[];
  /** P4: book entries this run added for the first time, and the collection rewards it completed. */
  collectionNew?: EntryKey[];
  collectionRewards?: CollectionReward[];
  /** P2: season marks this run earned (first win of the day included), the level before and after, and rewards reached. */
  seasonMarks?: number;
  seasonFrom?: number;
  seasonTo?: number;
  seasonRewards?: SeasonReward[];
  seasonFirstWin?: boolean;
  /** P2: the win was in the season's own dungeon and paid SEASON.featured extra marks. */
  seasonFeatured?: boolean;
  /** P6: achievements this run completed (each pays its title and embers once). */
  achievements?: Achievement[];
  /** Phase 15 Y4: Seen log keys this run met for the first time (set by the client from sim/seen.ts). */
  seenNew?: string[];
  /** 1.0 CP2 mastery card: this win set a new best time (bestClear); `bestBefore` is the old one, if any. */
  newBest?: boolean;
  bestBefore?: number;
  /** 1.0 CP4: the Blueprint this run found (a Spark or, from step 4, a Relic now in the pool), and whether it was the boss's first-kill one. */
  blueprint?: BlueprintId;
  blueprintFirst?: boolean;
  /** Batch 4 step 6b: a loss on an unbeaten tier: how close it came, the closest try before it, and whether it beat it. */
  tryNow?: TryMark;
  tryBefore?: TryMark;
  newTry?: boolean;
}

/**
 * Batch 4 step 6b (roadmap "A top-tier loss still shows progress"; hours 1-5 run, 15 Dec: losses at the wall paid 3-5
 * embers and nothing visible, 8 stretches of 3 delves with no upgrade). How close a lost run came: `p` 0-1 (fights
 * cleared, plus the boss's health taken, over the run's fights), the fight it fell in (1-based) of how many, and the
 * boss's health left in whole percent when it fell to the boss. The loss screen shows it against the closest try before.
 */
export interface TryMark {
  p: number;
  fight: number;
  of: number;
  boss?: number;
}

/** A new best try must come this much closer (a hundredth of the delve), so a hair's difference isn't news. */
export const BEST_TRY = { step: 0.01 };

/** How close a lost run came (see TryMark), or undefined for a win or a run with no fights. */
export function tryMark(s: Pick<RunSummary, 'victory' | 'fightsCleared' | 'fights' | 'bossLeft' | 'fightsMet'>): TryMark | undefined {
  const of = s.fights ?? 0;
  if (s.victory || of <= 0) return undefined;
  // Step 5zx: fightsMet counts the fights as the player does (a two-fight map is 3), fightsCleared route slots (5).
  const cleared = Math.max(0, Math.min(of, s.fightsMet ?? s.fightsCleared ?? 0));
  const boss = s.bossLeft !== undefined ? Math.max(0, Math.min(1, s.bossLeft)) : undefined;
  const p = (cleared + (boss !== undefined && cleared >= of - 1 ? 1 - boss : 0)) / of;
  return { p: Math.round(p * 1000) / 1000, fight: Math.min(of, cleared + 1), of, ...(boss !== undefined && cleared >= of - 1 ? { boss: Math.round(boss * 100) } : {}) };
}

/**
 * 1.0 CP4 Blueprints (docs/design/blueprints.md). The first kill of each boss (one per dungeon, account-wide) always
 * pays one; after that a run that cleared the fork's hard door pays one at `hardDoor` (win or loss), a won run at `boss`,
 * and a run that felled a named elite at `elite`. At most one a run.
 * It is the next one in the played class's BLUEPRINTS order, or (step 4) the account's next RELIC_BLUEPRINTS Relic:
 * they take turns, a Spark first. An account that holds all of this class's Sparks and all eight Relics gets none (and
 * the boss's first-kill one stays unpaid for another class). The daily bounty pays none. Seeded, like rollLoot.
 */
/**
 * 1.0 CP4: the end-screen line for a Blueprint this run found, or ''. Until the account holds two, it reads as a new
 * Spark only; from the second on it names the Blueprint (unlock-curve.md, "Blueprints (the word and the pool view)").
 */
export function blueprintLine(rewards: Pick<RunRewards, 'blueprint'>, hero?: Pick<HeroProfile, 'blueprints'>): string {
  const id = rewards.blueprint;
  const relic = !!id && isRelicBlueprint(id);
  const name = !id ? undefined : relic ? RELICS[id as keyof typeof RELICS].name : TALENTS[id as TalentId]?.name;
  if (!name) return '';
  // Playtest 12 Dec (casual): "New Spark unlocked: Cinder Tide" didn't say what it does. The card's own text says it.
  const does = (relic ? RELICS[id as keyof typeof RELICS].text : TALENTS[id as TalentId]?.text) ?? '';
  // Playtest 11 Dec (new player): "a new Spark for your pool" left them asking what a pool is. Say what it does.
  const where = relic ? 'It can now be offered when a door guard falls.' : 'It can now show up when you level up.';
  return (hero?.blueprints?.length ?? 1) >= 2 ? `Blueprint found: ${name}, a new ${relic ? 'Relic' : 'Spark'}. ${does ? `${does} ` : ''}${where}` : `New ${relic ? 'Relic' : 'Spark'} unlocked: ${name}. ${does ? `${does} ` : ''}${where}`;
}

/**
 * The short "New Spark: X" / "New Relic: X" line (Home card, short end screen). Batch 15 step 13e (kid: "Relic: Kiln
 * Wash" was never explained): a Relic says where it comes from, as a Spark's word is the draft's own title.
 */
export function newBlueprintHead(name: string, relic: boolean): string {
  return relic ? `New door guard Relic: ${name}` : `New Spark: ${name}`;
}

/**
 * Batch 8 step 5 (kid words, panel 16 Dec): the first win's Home card ran blueprintLine to 4 lines on a phone and the kid
 * skipped it. That card says one short line ("New Spark: Cinder Tide") and keeps what it does behind "More".
 */
export function blueprintShort(rewards: Pick<RunRewards, 'blueprint'>): { head: string; more: string } | null {
  const id = rewards.blueprint;
  const relic = !!id && isRelicBlueprint(id);
  const name = !id ? undefined : relic ? RELICS[id as keyof typeof RELICS].name : TALENTS[id as TalentId]?.name;
  if (!name) return null;
  const does = (relic ? RELICS[id as keyof typeof RELICS].text : TALENTS[id as TalentId]?.text) ?? '';
  const where = relic ? 'It can now be offered when a door guard falls.' : 'It can now show up when you level up.';
  return { head: newBlueprintHead(name, relic), more: `${does ? `${does} ` : ''}${where}` };
}

/** 1.0 CP4 step 2: the Forge's Blueprints list shows once the account holds two (unlock-curve.md, "the pool view"). */
export const BLUEPRINT_VIEW_AT = 2;

/** The Forge's pool view: per class, its BLUEPRINTS in order, each with whether this account holds it. */
export function blueprintBook(hero: Pick<HeroProfile, 'blueprints'>): { cls: ClassId; cards: { id: TalentId; held: boolean; change: boolean }[] }[] {
  const held = new Set(hero.blueprints ?? []);
  return (Object.keys(BLUEPRINTS) as ClassId[]).map((cls) => ({
    cls, cards: BLUEPRINTS[cls].map((b) => ({ id: b.id, held: held.has(b.id), change: !!b.change })),
  }));
}

/** Step 4: the Forge's Relic row, RELIC_BLUEPRINTS in order, each with whether this account holds it. */
export function relicBook(hero: Pick<HeroProfile, 'blueprints'>): { id: (typeof RELIC_BLUEPRINTS)[number]; held: boolean }[] {
  const held = new Set<string>(hero.blueprints ?? []);
  return RELIC_BLUEPRINTS.map((id) => ({ id, held: held.has(id) }));
}

/**
 * The draft's mark on a held Blueprint's card until it has been picked once: "Blueprint", or "New" while the account
 * holds just one (the word arrives with the second, unlock-curve.md). '' for any other card.
 */
export function blueprintMark(hero: Pick<HeroProfile, 'blueprints' | 'bpPicked'>, id: string): string {
  if (!hero.blueprints?.includes(id as BlueprintId) || hero.bpPicked?.includes(id as BlueprintId)) return '';
  return hero.blueprints.length >= BLUEPRINT_VIEW_AT ? 'Blueprint' : 'New';
}

/**
 * The Blueprint this account would find next while playing `hero.cls`, or undefined when none is left: the class's
 * next BLUEPRINTS Spark or the account's next RELIC_BLUEPRINTS Relic. Step 4: they take turns, a Spark first: the next
 * is a Relic while the account holds fewer Relic Blueprints than this class holds Sparks (or this class has all six).
 */
export function nextBlueprint(hero: Pick<HeroProfile, 'cls' | 'blueprints'>): BlueprintId | undefined {
  const held = hero.blueprints ?? [];
  const own = BLUEPRINTS[hero.cls ?? 'emberwright'];
  const spark = own.find((b) => !held.includes(b.id))?.id;
  const relic = RELIC_BLUEPRINTS.find((id) => !held.includes(id));
  const sparks = own.filter((b) => held.includes(b.id)).length;
  const relics = held.filter(isRelicBlueprint).length;
  return relic && (!spark || relics < sparks) ? relic : spark;
}

/** `hardDoor`: a run that cleared the Kiln fork's hard door (RunSummary.forkHard), win or loss (blueprints.md step 3). */
export const BLUEPRINT_DROP = { boss: 0.2, elite: 0.1, hardDoor: 0.5 };

export function rollBlueprint(
  seed: number, s: Pick<RunSummary, 'victory' | 'dungeon' | 'bounty' | 'forkHard'>, hero: Pick<HeroProfile, 'cls' | 'blueprints' | 'bpBosses'>, eliteKilled: boolean,
): { id: BlueprintId; first: boolean } | undefined {
  if (s.bounty !== undefined) return undefined;
  const next = nextBlueprint(hero);
  if (!next) return undefined;
  const boss = s.dungeon ?? 'kiln';
  if (s.victory && !(hero.bpBosses ?? []).includes(boss)) return { id: next, first: true };
  const rng = new Rng(seed ^ 0x5bd1e995);
  const p = s.forkHard ? BLUEPRINT_DROP.hardDoor : s.victory ? BLUEPRINT_DROP.boss : eliteKilled ? BLUEPRINT_DROP.elite : 0;
  return p > 0 && rng.chance(p) ? { id: next, first: false } : undefined;
}

/**
 * 1.0 CP2 mastery card: the best-time slot a run counts for, `dungeon:tier`, or '' when it sets none. Only a solo
 * delve on the tier ladder counts: the daily bounty, Delver's Key runs, Boss Rush legs, party runs and the tutorial first delve don't.
 */
export function bestKey(s: Pick<RunSummary, 'dungeon' | 'tier' | 'bounty' | 'keyLevel' | 'realHeroes' | 'firstDelve'> & { rush?: unknown }): string {
  // A Boss Rush leg: the Rush keeps its own best (HeroProfile.rushBest).
  if (s.bounty !== undefined || s.keyLevel || s.realHeroes !== undefined || s.firstDelve || s.rush) return '';
  return `${s.dungeon ?? 'kiln'}:${s.tier ?? 1}`;
}

/** One random item for a drop from `source` (its loot table), at least `minRarity`. */
export function rollDrop(
  rng: Rng, id: string, ilvl: number, luck: number, minRarity: Rarity = 'common', cls?: ClassId, tier = MYTHIC_FROM_TIER,
  source: LootSource = 'trash', place?: DungeonId, up = 0,
): Item {
  let rarity = rollRarity(rng, luck, tier, source);
  if (RARITIES.indexOf(rarity) < RARITIES.indexOf(minRarity)) rarity = minRarity;
  // Top ten step 5: a cracked Sealed Jar's boss item rolls `up` rarities higher (no extra roll, capped at Mythic).
  if (up > 0) rarity = RARITIES[Math.min(RARITIES.length - 1, RARITIES.indexOf(rarity) + up)];
  const slot = noBigRing(SLOTS[rng.int(SLOTS.length)], rarity, id);
  return makeItem(rng, id, slot, rarity, Math.max(1, ilvl + rng.int(3) - 1), cls, place);
}

function rollRarity(rng: Rng, luck: number, tier: number, source: LootSource): Rarity {
  const odds = rarityOdds(source, tier, luck);
  let x = rng.next();
  for (let i = 0; i < RARITIES.length; i++) {
    x -= odds[i];
    if (x <= 0 && odds[i] > 0) return RARITIES[i];
  }
  return 'common';
}

/**
 * Batch L step L3 (loot-chase.md section 10): a plain Epic-or-better ring comes only as a chest's own ring
 * (CHESTS[...].ring), so any other drop that rolls one goes to another slot, picked from its id (no random call, so the
 * run's rolls stay the same); it may still turn out a ring Treasure (pickTreasure). Common to Rare rings still drop as
 * before: without them the bot wore no ring for its first 40 delves and won 60 of delves 11-30 against 74.
 */
export function noBigRing(slot: Slot, rarity: Rarity, id: string): Slot {
  if (slot !== 'ring' || RARITIES.indexOf(rarity) < RARITIES.indexOf('epic')) return slot;
  return DROP_SLOTS[(Number(id.replace(/\D/g, '')) || 0) % DROP_SLOTS.length];
}

/**
 * `cls` names the weapon for the class that found it, and picks a Mythic from that class's pool.
 * Other slots and every stat roll are the same for all classes.
 */
export function makeItem(rng: Rng, id: string, slot: Slot, rarity: Rarity, ilvl: number, cls?: ClassId, place?: DungeonId, force?: TreasureDef, plain = false): Item {
  // CP6 Treasures (treasures.md rule 1): an Epic-or-better drop from a place with Treasures is one of that place's
  // Treasures this class can find, picked from the slot roll and the item's id, so no new random call is made. The item
  // takes the Treasure's slot and its stats roll for that slot (every slot makes the same number of rolls).
  // Batch 7 fix step 5c: `force` names the Treasure (a sure Treasure, sureTreasure below); the rolls are the same.
  // Batch L step L2: `plain` keeps an aimed chest piece in its slot as a plain piece (no Treasure), see rollLoot.
  // Batch L step L3: an Epic+ ring asked for (only ever a chest's own ring, noBigRing) is a ring Treasure of the place
  // half the time (by its id, no random call), else a plain ring with a named effect (RING_FX); either way it rolls
  // RING.stats times the stats. A Treasure that lands in the ring slot from another slot's roll stays as before.
  const epicUp = RARITIES.indexOf(rarity) >= RARITIES.indexOf('epic');
  const n = Number(id.replace(/\D/g, '')) || 0;
  const bigRing = slot === 'ring' && epicUp;
  const fxRing = bigRing && (Math.imul(n, 0x9e3779b1) >>> 31) === 1;
  const treasure = force ?? (!plain && !fxRing && epicUp && place && hasTreasures(place) ? pickTreasure(place, cls, slot, id) : undefined);
  if (treasure) slot = treasure.slot;
  const main = SLOT_MAIN[slot];
  // A flat base keeps early drops meaningful; item level still scales them. A ring rolls RING.stats times as much (L3).
  const lvl = ilvl + 5;
  const big = bigRing && slot === 'ring' ? RING.stats : 1;
  const stats: { stat: Stat; value: number }[] = [{ stat: main, value: round1(STATS[main].perLevel * lvl * 1.6 * big) }];
  const pool = (Object.keys(STATS) as Stat[]).filter((s) => s !== main);
  for (let k = 0; k < RARITY[rarity].bonusStats && pool.length; k++) {
    const stat = pool.splice(rng.int(pool.length), 1)[0];
    stats.push({ stat, value: round1(STATS[stat].perLevel * lvl * rng.range(0.7, 1.2) * big) });
  }
  // Two name rolls for every item (4 choices each), so a place's written names keep the run's rolls the same.
  const a = rng.int(4);
  const b = rng.int(4);
  // An effect ring (L3) takes a place's plain ring name: the Kiln's Epic stand-in ring name is its Treasure's.
  const named = bigRing && place ? 'rare' : rarity;
  const item: Item = { id, slot, rarity, ilvl, name: treasure ? treasure.name : itemName(slot, named, a, b, cls, place), stats };
  if (rarity === 'mythic') {
    // Class Mythics drop only for their own class; with no class, only the shared ones. A Treasure still makes this
    // roll (and ignores it), so the run's random stream stays the same.
    const ids = mythicPool(cls);
    const m = ids[rng.int(ids.length)];
    if (!treasure) item.mythic = m;
  }
  if (big !== 1) item.strong = true;
  // Batch L step L4: a Rare-or-better amulet (the trinket slot) buffs one skill slot, picked from its id.
  const amulet = slot === 'trinket' ? amuletFrom(n, rarity) : undefined;
  if (amulet) item.amulet = amulet;
  if (treasure) return { ...item, ...treasure.rule, treasure: treasure.id, rank: 1 };
  if (bigRing) item.ringFx = RING_FX_IDS[(n >>> 1) % RING_FX_IDS.length];
  // Class weapon effect on an Epic or better weapon found by a class.
  if (slot === 'weapon' && cls && RARITIES.indexOf(rarity) >= RARITIES.indexOf('epic')) item.weaponFx = weaponFxFor(cls, id);
  return item;
}

/** Which of `place`'s Treasures an Epic-or-better drop is: from its slot roll and its id, no random call. */
export function pickTreasure(place: DungeonId, cls: ClassId | undefined, slot: Slot, id: string): TreasureDef | undefined {
  const n = Number(id.replace(/\D/g, '')) || 0;
  // Batch L step L3: a chest's own ring (the only Epic+ ring roll, noBigRing) finds only ring Treasures. Any other slot
  // can still find one, as before: the Kiln's Taster's Ring (+25% experience) from an early boss is the climb's.
  const fit = (pool: TreasureDef[]) => (slot === 'ring' ? pool.filter((t) => t.slot === 'ring') : pool);
  // A group place: an even id is its own Treasure, an odd one comes from the solo places' (GROUP_HOARD).
  if (GROUP_HOARD.includes(place) && n % 2 === 1) {
    const hoard = fit(hoardPool(cls));
    if (hoard.length) return hoard[(SLOTS.indexOf(slot) + (n >> 1)) % hoard.length];
  }
  const pool = fit(treasurePool(place, cls));
  if (!pool.length) return undefined;
  return pool[(SLOTS.indexOf(slot) + n) % pool.length];
}

/**
 * The hero's next free item id once a run's drops are banked. The World numbers every item it rolls from the run's
 * start id, a bag left on the floor too, so a run's drops can skip ids ("i100" left behind, "i101" picked up). Counting
 * only how many came home gave the end chest "i101" again: the min-maxer's 20-hour save held 25 such pairs, and a worn
 * piece's id then found the wrong item (batch 15 step 13f: "6 equipped" over 8 worn tiles, a ring in the head slot).
 */
export function nextIdAfter(hero: HeroProfile, drops: readonly Item[]): number {
  let next = hero.nextItemId + drops.length;
  for (const it of drops) {
    const m = /^i(\d+)$/.exec(it.id);
    if (m) next = Math.max(next, Number(m[1]) + 1);
  }
  return next;
}

/**
 * Batch 15 step 13f: a save from before nextIdAfter can hold two items under one id. The one a slot wears keeps the id
 * (the one whose slot is that slot, as the wearing was done by slot); every other copy gets a new id at the end. Also
 * moves nextItemId past every id held. Returns how many items it renumbered (0: the save was already clean).
 */
export function repairItemIds(hero: HeroProfile): number {
  const byId = new Map<string, Item[]>();
  for (const it of hero.inventory) byId.set(it.id, [...(byId.get(it.id) ?? []), it]);
  let next = hero.nextItemId;
  for (const it of hero.inventory) { const m = /^i(\d+)$/.exec(it.id); if (m) next = Math.max(next, Number(m[1]) + 1); }
  let fixed = 0;
  for (const [id, same] of byId) {
    if (same.length < 2) continue;
    const slot = (Object.keys(hero.equipped) as Slot[]).find((sl) => hero.equipped[sl] === id);
    const keep = (slot && same.find((it) => it.slot === slot)) || same[0];
    for (const it of same) {
      if (it === keep) continue;
      it.id = `i${next++}`;
      fixed++;
    }
  }
  hero.nextItemId = next;
  // A slot that names an item of another slot (or none at all) is empty, as equip() could never have put it there.
  for (const sl of Object.keys(hero.equipped) as Slot[]) {
    const it = hero.inventory.find((i) => i.id === hero.equipped[sl]);
    if (!it || it.slot !== sl) { delete hero.equipped[sl]; fixed++; }
  }
  return fixed;
}

/**
 * Batch L step L7g (loot-chase.md section 18): `copies` with every Treasure copy that would do nothing but break down for
 * embers made over as a plain piece of the same slot, rarity and item level (a ring keeps its strong roll and gets a ring
 * effect, an amulet its skill buff, a weapon its class effect). A copy is dead when the hero holds that Treasure at top
 * rank (counting the copies in `ahead` and earlier in `copies`, which rank it up first) and the copy is neither rarer nor
 * higher (takeCopy) nor a better roll (betterRoll). L7d save: every Key win's chest headline was such a copy ("Cork Ring,
 * already rank 3: 35 embers", four wins running), and a Deeper Door win's one item was one about half the time, so the
 * room promising "a Rare or better item" showed "No item this time". The remake rolls on its own stream (from the
 * item's id), so every other roll of the chest is the same. Design call, open to Steve's veto.
 */
export function liveCopies(hero: Pick<HeroProfile, 'inventory'> & Partial<Wearer>, copies: readonly Item[], cls: ClassId | undefined, place: DungeonId | undefined, ahead: readonly Item[] = []): Item[] {
  const held = new Map<TreasureId, Item>();
  for (const it of hero.inventory) if (it.treasure && !held.has(it.treasure)) held.set(it.treasure, it);
  const rank = new Map<TreasureId, number>();
  for (const [t, h] of held) rank.set(t, h.rank ?? 1);
  const count = (it: Item) => { if (it.treasure && held.has(it.treasure)) rank.set(it.treasure, Math.min(TREASURE_MAX_RANK, rank.get(it.treasure)! + 1)); };
  ahead.forEach(count);
  return copies.map((it) => {
    const h = it.treasure ? held.get(it.treasure) : undefined;
    if (!h) {
      // A Treasure new to the hero: later copies of it in this batch rank this one up.
      if (it.treasure) { held.set(it.treasure, it); rank.set(it.treasure, 1); }
      return it;
    }
    const top = rank.get(h.treasure!)! >= TREASURE_MAX_RANK;
    count(it);
    if (!top || betterCopy(it, h) || betterRoll(it, h, hero)) return it;
    const n = Number(it.id.replace(/\D/g, '')) || 0;
    return makeItem(new Rng((Math.imul(n, 0x9e3779b1) ^ 0x1767) >>> 0), it.id, it.slot, it.rarity, it.ilvl, cls, place, undefined, true);
  });
}

/** Batch L step L3: true when `hero` holds, at top rank, every ring Treasure a chest in `place` could give it. */
export function ringTreasuresDone(hero: HeroProfile, place: DungeonId | undefined, cls: ClassId): boolean {
  if (!place || !hasTreasures(place)) return false;
  const pool = [...treasurePool(place, cls), ...(GROUP_HOARD.includes(place) ? hoardPool(cls) : [])].filter((t) => t.slot === 'ring');
  return pool.every((t) => hero.inventory.some((i) => i.treasure === t.id && (i.rank ?? 1) >= TREASURE_MAX_RANK));
}

/** Batch L step L1: the chest a won delve opens (loot-chase.md 2a and 6; the loot win screen draws it). */
export interface RunChest {
  kind: ChestKind;
  /**
   * The pieces in it (a Hoard chest's ring last), the same Item objects as in RunRewards.items. A Treasure copy that
   * ranked up (or broke down) the held one is listed here but not in the bags; RunRewards.treasures says what it did.
   */
  items: Item[];
  /** Why it went up from its rolled kind ("Hard door", "Key +12", "Sealed Jar", "Long wait"), joined with ", ". */
  bumped?: string;
}

/**
 * Rolls a run's loot. Deterministic for a given seed, so the server can roll
 * (or re-check) the same result. Mutates nothing; returns the items, the
 * new pity counter and, for a won delve, the chest they came in.
 */
export function rollLoot(
  seed: number, s: RunSummary, hero: HeroProfile, eliteKilled: boolean, runDrops: Item[] = [],
): { items: Item[]; pity: number; chest?: RunChest } {
  // A run that cleared no fight earns no end chest and moves no pity, so quitting
  // a delve straight away can't be farmed for items or a pity Epic.
  if (!s.victory && s.fightsCleared === 0) return { items: [], pity: hero.pity };
  const rng = new Rng(seed ^ 0x9e3779b9);
  const tier = s.tier ?? 1;
  const baseIlvl = hero.level + (s.victory ? 2 : 0) + (tier - 1) + keyIlvl(s.keyLevel ?? 0);
  const epicUp = (r: Rarity) => RARITIES.indexOf(r) >= RARITIES.indexOf('epic');
  let gotEpic = runDrops.some((i) => epicUp(i.rarity));
  const cls = hero.cls ?? 'emberwright';
  const firstId = nextIdAfter(hero, runDrops);
  // Batch L step L1: a won delve opens one chest (the opening's win gives her item only, opening.md beat 3:50).
  if (s.victory) {
    if (s.firstDelve) return { items: [], pity: gotEpic ? 0 : hero.pity + 1 };
    const roll = rollChest(rng, s, !gotEpic && hero.pity + 1 >= PITY_LIMIT, hero);
    const def = CHESTS[roll.kind];
    const items: Item[] = [];
    const piece = (slot: Slot, rarity: Rarity = pickWeighted(rng, def.rarity), plain = false) => {
      const ilvl = Math.max(1, baseIlvl + rng.int(3) - 1);
      items.push(makeItem(rng, `i${firstId + items.length}`, slot, rarity, ilvl, cls, s.dungeon, undefined, plain));
    };
    // Batch L step L2 (loot-chase.md 2b): the first piece's rarity is rolled first; CHEST.aim of the time it then goes
    // to a slot where that rarity beats what the hero wears (or an empty slot). An Epic+ piece from a place with
    // Treasures becomes a Treasure of its own slot (makeItem), so the aim first looks for a slot the piece will END in.
    // Design call (open to Steve's veto): when no Treasure of this place can land in a beaten slot (a Kiln Emberwright's
    // Treasures are only a ring, hands and a weapon, so a head, chest or trinket could never take an Epic there), the
    // aimed piece is a plain piece of a beaten slot instead. Without it the bot's Kiln climb past the caps found no
    // upgrade in 25 delves running (loot-chase.md section 8).
    const aimedPiece = () => {
      const rarity = pickWeighted(rng, def.rarity);
      const aimed = rng.next() < (hasCraft(hero, 'aim') ? CRAFT.aim : CHEST.aim);
      const id = `i${firstId + items.length}`;
      const r = RARITIES.indexOf(rarity);
      const beats = (out: Slot) => {
        const worn = hero.equipped[out] ? hero.inventory.find((i) => i.id === hero.equipped[out]) : undefined;
        return !worn || RARITIES.indexOf(worn.rarity) < r;
      };
      const endSlot = (sl: Slot) => (r >= RARITIES.indexOf('epic') && s.dungeon && hasTreasures(s.dungeon) ? pickTreasure(s.dungeon, cls, sl, id)?.slot : undefined) ?? sl;
      const slots = r >= RARITIES.indexOf('epic') ? DROP_SLOTS : SLOTS;
      const good = aimed ? slots.filter((sl) => beats(endSlot(sl))) : [];
      const bare = aimed && !good.length ? slots.filter(beats) : [];
      if (good.length) piece(good[rng.int(good.length)], rarity);
      else if (bare.length) piece(bare[rng.int(bare.length)], rarity, true);
      else piece(noBigRing(SLOTS[rng.int(SLOTS.length)], rarity, id), rarity);
    };
    // Batch L step L7b (loot-chase.md section 16): past the caps a Refire lifts worn pieces over every drop (hour-15 save:
    // worn iLvl 76-77, Key +43 drops 54-56, every Key win "none better"), and an item level more alone never beat a worn
    // Treasure (its named effect outscores ten levels of stats). So a won Key run's first piece is made for what the hero
    // wears: a Mythic for the slot with the lowest worn item level (random among ties), KEYS.lootOver levels over the
    // piece worn there; a copy of that piece's Treasure when it is one (takeCopy then raises the worn one), else a plain
    // piece of the slot that competes on its roll, ring effect or amulet buff. Same rng calls as aimedPiece up to the slot.
    // Design call, open to Steve's veto.
    // Batch L step L7e (loot-chase.md section 19): the lowest worn slot is not always one a piece can beat. On the L7d
    // hour-15 save it was a strong ring (Hot Rim) every time, a fresh plain ring lost to its roll and nothing else raised
    // it, so every Key win read "none better" (keyups: 1%). So each slot is tried from the lowest worn item level up (the
    // lowest ties in random order, as before, then the rest in SLOTS order) and the piece goes to the first slot where it
    // would be an upgrade: a copy of the worn Treasure there that is higher (takeCopy raises it), a plain piece that
    // scores more than the worn one as it would be worn (Forge levels carried, asWorn), or an empty slot. A trial is made
    // on a copy of the random stream, so the piece kept is the same as one made straight for that slot. When no slot can
    // be beaten, it goes to the lowest slot as in L7b. Design call, open to Steve's veto.
    const keyPiece = () => {
      pickWeighted(rng, def.rarity);
      const wornIn = (sl: Slot) => (hero.equipped[sl] ? hero.inventory.find((i) => i.id === hero.equipped[sl]) : undefined);
      const lv = (sl: Slot) => wornIn(sl)?.ilvl ?? 0;
      const low = Math.min(...SLOTS.map(lv));
      const pool = SLOTS.filter((sl) => lv(sl) === low);
      const first = pool[rng.int(pool.length)];
      const id = `i${firstId + items.length}`;
      const make = (r: Rng, slot: Slot) => {
        const w = wornIn(slot);
        const force = w?.treasure ? TREASURES[w.treasure] : undefined;
        const ilvl = Math.max(1, baseIlvl + r.int(3) - 1, (w?.ilvl ?? 0) + KEYS.lootOver);
        const it = makeItem(r, id, slot, 'mythic', ilvl, cls, s.dungeon, force, !force);
        // A Treasure worn out of its own slot (a Cork Ring worn as the amulet) keeps that slot: the copy takes the worn
        // slot too, so takeCopy raises it where it is instead of moving it (and keeps the better roll of the two).
        if (force) it.slot = slot;
        return it;
      };
      // The trial runs the run end's own Treasure steps on a copy of the bags: a copy raises (or rerolls) the held
      // Treasure, and a plain piece loses a Mythic power that a held Treasure already carries (convertBag).
      // It is judged against the same bags run through the same steps with no new piece (an old unconverted bag scores
      // the same either side).
      const bags = (extra: Item[]): HeroProfile => {
        const trial: HeroProfile = { ...hero, inventory: [...hero.inventory.map(cloneItem), ...extra], equipped: { ...hero.equipped } };
        rankUpTreasures(trial, extra);
        convertBag(trial);
        return trial;
      };
      const wornScore = (b: HeroProfile, slot: Slot) => {
        const now = b.inventory.find((i) => i.id === b.equipped[slot]);
        // Batch 16 step 5zzzo: counted for this hero, as takeCopy picks between the two rolls.
        return now ? heroScore(b, now) : 0;
      };
      let base: HeroProfile | undefined;
      const beats = (slot: Slot) => {
        if (!wornIn(slot)) return true;
        const it = make(new Rng(rng.state), slot);
        const trial = bags([it]);
        const loose = trial.inventory.includes(it);
        base ??= bags([]);
        if (wornScore(trial, slot) > wornScore(base, slot)) return true;
        const cur = base.inventory.find((i) => i.id === base!.equipped[slot]);
        const was = cur ? heroScore(base, cur) : 0;
        // Batch 16 step 5zzy: a new ring has to beat the worn one's effect as well, or Equip best would leave it in the bags.
        // Batch 16 step 5zzzu: and by the hero's own score, the one Equip best uses.
        return loose && heroScore(trial, asWorn(trial, it)) > was && !losesEffect(trial, asWorn(trial, it));
      };
      const order = [first, ...[...SLOTS].filter((sl) => sl !== first).sort((a, b) => lv(a) - lv(b))];
      items.push(make(rng, order.find(beats) ?? first));
    };
    // Batch 16 step 5zzb: a lower picked Key gives that piece in only a share of its wins (keyPieceShare). Rolled on its
    // own stream, so every other roll, and every run at the hero's own Key, is the same as before.
    const share = s.keyLevel ? keyPieceShare(s.keyLevel, keyLevelOf(hero, s.dungeon ?? 'kiln')) : 0;
    const keyMade = !!s.keyLevel && KEYS.lootOver >= 0 && pastCaps(hero) && (share >= 1 || new Rng(seed ^ 0x5b2e6d17).next() < share);
    for (let k = 0; k < chestPieces(roll.kind, tier); k++) {
      if (k === 0) (keyMade ? keyPiece : aimedPiece)();
      else {
        const slot = SLOTS[rng.int(SLOTS.length)];
        const rarity = pickWeighted(rng, def.rarity);
        piece(noBigRing(slot, rarity, `i${firstId + items.length}`), rarity);
      }
    }
    // Batch L step L3: the only Epic+ rings in the game: a Hoard's always, a Gilded's RING.gilded of the time. Once the
    // hero holds every ring Treasure this place can give at top rank, the ring is always an effect ring: a new ring rather
    // than one more copy.
    if (def.ring && (def.ring >= 1 || rng.next() < def.ring)) piece('ring', undefined, ringTreasuresDone(hero, s.dungeon, cls));
    // Batch L step L6, Twin Find: a one-piece Iron chest sometimes holds a second piece (rolled last, so every roll
    // before it is the same as without the rank).
    if (roll.kind === 'iron' && chestPieces('iron', tier) < 2 && hasCraft(hero, 'twin') && rng.next() < CRAFT.twin) {
      const slot = SLOTS[rng.int(SLOTS.length)];
      const rarity = pickWeighted(rng, def.rarity);
      piece(noBigRing(slot, rarity, `i${firstId + items.length}`), rarity);
    }
    // Batch L step L7g: a chest never holds a copy that would only break down for embers (liveCopies).
    items.splice(0, items.length, ...liveCopies(hero, items, cls, s.dungeon, runDrops));
    if (items.some((i) => epicUp(i.rarity))) gotEpic = true;
    return { items, pity: gotEpic ? 0 : hero.pity + 1, chest: { kind: roll.kind, items: [...items], ...(roll.bumped.length ? { bumped: roll.bumped.join(', ') } : {}) } };
  }
  // A lost run (no in-run drops, as in some tools) still gets the old small top-up on the trash table.
  const count = s.firstDelve || runDrops.length ? 0 : Math.min(7, 1 + Math.floor(s.time / 150) + (eliteKilled ? 1 : 0));
  const items: Item[] = [];
  let pity = hero.pity;
  for (let k = 0; k < count; k++) {
    let rarity = rollRarity(rng, 1, tier, 'trash');
    // Bad-luck protection: after enough dry runs the last drop is upgraded.
    if (k === count - 1 && !gotEpic && pity + 1 >= PITY_LIMIT && !epicUp(rarity)) rarity = 'epic';
    if (epicUp(rarity)) gotEpic = true;
    const slot = noBigRing(SLOTS[rng.int(SLOTS.length)], rarity, `i${firstId + k}`);
    const ilvl = Math.max(1, baseIlvl + rng.int(3) - 1);
    items.push(makeItem(rng, `i${firstId + k}`, slot, rarity, ilvl, cls, s.dungeon));
  }
  pity = gotEpic ? 0 : pity + 1;
  return { items, pity };
}

/**
 * Batch L step L1: a won delve's chest kind. Rolled on the tier's odds (chestOdds), then raised one step each by the
 * Kiln fork's hard door, a cracked Sealed Jar and a won Key run (plus one more every CHEST.keyPer Key levels), up to a
 * Hoard. When the Epic pity is due (PITY_LIMIT dry runs) the chest is at least Gilded, whose pieces are all Epic or
 * better. Design calls (open to Steve's veto): the "no-fall win" bump in loot-chase.md 2a is left out, because a solo
 * win never has a fall, so it would raise every solo chest; pity raises the chest instead of one piece.
 */
export function rollChest(
  rng: Rng, s: Pick<RunSummary, 'tier' | 'forkHard' | 'jar' | 'keyLevel' | 'victory'>, pityDue = false,
  craft: Pick<HeroProfile, 'craft' | 'hoardDry'> = {},
): { kind: ChestKind; bumped: string[] } {
  const odds = chestOdds(s.tier ?? 1);
  // Batch L step L6, Chest Luck: CRAFT.luck of every chest moves from Wooden to Iron (same one rng call below).
  if (hasCraft(craft, 'luck')) { const m = Math.min(CRAFT.luck, odds.wooden); odds.wooden -= m; odds.iron += m; }
  let at = CHEST_KINDS.indexOf(pickWeighted(rng, odds));
  const bumped: string[] = [];
  const up = (n: number, why: string) => { if (at < CHEST_KINDS.length - 1) { at = Math.min(CHEST_KINDS.length - 1, at + n); bumped.push(why); } };
  if (s.forkHard) up(1, 'Hard door');
  if (s.jar === 'cracked') up(1, 'Sealed Jar');
  if (s.victory && s.keyLevel) up(1 + Math.floor(s.keyLevel / CHEST.keyPer), `Key +${s.keyLevel}`);
  const gilded = CHEST_KINDS.indexOf('gilded');
  if (pityDue && at < gilded) { at = gilded; bumped.push('Long wait'); }
  // Batch L step L6, Hoard Promise: the CRAFT.promise-th won delve in a row with no Hoard opens one.
  const hoard = CHEST_KINDS.length - 1;
  if (at < hoard && hasCraft(craft, 'promise') && (craft.hoardDry ?? 0) + 1 >= CRAFT.promise) { at = hoard; bumped.push('Hoard Promise'); }
  return { kind: CHEST_KINDS[at], bumped };
}

/**
 * Batch L step L6, Door Peek: the chest this delve is playing for, as the boss comes up. It is rollLoot's own first roll
 * (same seed, same tier, the bumps already earned), so a win opens this chest or better: the Epic pity's "Long wait" is
 * left out here (a boss item can still cancel it) and only ever raises the chest. Undefined without the rank.
 */
export function peekChest(seed: number, s: Pick<RunSummary, 'tier' | 'forkHard' | 'jar' | 'keyLevel'>, hero: Pick<HeroProfile, 'craft' | 'hoardDry'>): ChestKind | undefined {
  if (!hasCraft(hero, 'peek')) return undefined;
  return rollChest(new Rng(seed ^ 0x9e3779b9), { ...s, victory: true }, false, hero).kind;
}

/** One key of `w` by its weight (one rng call; keys in the object's order). */
function pickWeighted<K extends string>(rng: Rng, w: Partial<Record<K, number>>): K {
  const keys = Object.keys(w) as K[];
  const total = keys.reduce((a, k) => a + (w[k] ?? 0), 0);
  let r = rng.next() * total;
  for (const k of keys) { r -= w[k] ?? 0; if (r < 0) return k; }
  return keys[keys.length - 1];
}

/**
 * 1.0 CP3 (vision.md section 9 and decision "What a loss pays": keep your embers). Every fight a run clears sends embers
 * home, win or lose: `perFight` plus `perTier` a tier (rounded), and the boss counts as `boss` fights. A loss keeps every
 * ember it carried; it only misses the fights it never cleared. A run quit before clearing a fight carries nothing, like
 * the end chest (rollLoot), so quitting at once can't be farmed. Kept small next to salvage (economy.md, "Run embers").
 * First hour (batch 3 step 8, 14 Dec 2026): a hero who FELL before clearing a fight still brings `fellEarly` fights' worth
 * home (tools/firsthour.cjs: a fight-1 fall at tier 9 sent the hero home with nothing). A quit still carries nothing.
 */
export const RUN_EMBERS = { perFight: 1, perTier: 0.25, boss: 2, fellEarly: 1 };

/** Embers a finished run carried home (0 for a run quit before it cleared a fight). */
export function runEmbers(s: Pick<RunSummary, 'victory' | 'fell' | 'fightsCleared' | 'tier' | 'relic' | 'jar'>): number {
  const cleared = Math.max(0, s.fightsCleared ?? 0);
  // Deep Pocket (a Relic, CP4): a win carries half again as many home, a loss carries none.
  if (!s.victory && s.relic === 'deepPocket') return 0;
  const per = Math.round(RUN_EMBERS.perFight + RUN_EMBERS.perTier * (s.tier ?? 1));
  if (!s.victory && cleared === 0) return s.fell ? per * RUN_EMBERS.fellEarly : 0;
  const n = per * (cleared + (s.victory ? RUN_EMBERS.boss : 0));
  const kept = s.victory && s.relic === 'deepPocket' ? Math.round(n * RELIC.pocketWin) : n;
  // Top ten step 5: a Sealed Jar that broke into embers doubles what the run carries home, win or loss.
  return s.jar === 'embers' ? kept * SEALED_JAR.embers : kept;
}

/**
 * Top ten step 6, the Deeper Door (docs/design/top-ten.md idea 7; the room itself is World.goDeeper, DEEPER in
 * world.ts). The run's own rewards are already banked when the door opens. Going in puts `lose` of the embers it carried
 * home at stake, paid at once (so closing the page in the room is a fall): a fall keeps the rest and every item; a win
 * pays the stake back and the carried embers once more (`win` times in all), and keeps the room's finds.
 */
export const DEEPER_EMBERS = { win: 2, lose: 0.5 };

/** Embers the Deeper Door puts at stake for a run that carried `carried` home. */
export function deeperStake(carried: number): number {
  return Math.floor(Math.max(0, carried) * DEEPER_EMBERS.lose);
}

/** Going through the Deeper Door: the stake leaves the purse at once. Returns what was taken. */
export function payDeeperStake(hero: HeroProfile, carried: number): number {
  const stake = Math.min(hero.embers, deeperStake(carried));
  hero.embers -= stake;
  return stake;
}

export interface DeeperResult {
  won: boolean;
  /** Embers this room paid (0 on a fall: its stake was paid going in). */
  embers: number;
  /** Embers lost to the stake on a fall (0 on a win). */
  lost: number;
  items: Item[];
  treasures?: TreasureNote[];
}

/**
 * The Deeper Door's room is over. A win pays the stake back plus the run's carried embers again, and banks the room's
 * finds (`drops`, the World's runDrops after deeperFrom; given this hero's next item ids here, after the run's chest).
 */
export function applyDeeper(hero: HeroProfile, won: boolean, carried: number, stake: number, drops: Item[], place?: DungeonId): DeeperResult {
  if (!won) return { won, embers: 0, lost: stake, items: [] };
  // Batch L step L7g: the door promised "a Rare or better item"; a copy of a top-rank Treasure would break down and the
  // room showed "No item this time", so such a copy comes home as a plain piece instead (liveCopies).
  drops = liveCopies(hero, drops, hero.cls, place);
  const embers = stake + Math.max(0, carried) * (DEEPER_EMBERS.win - 1);
  hero.embers += embers;
  const { drops: items } = rekeyDrops(hero, drops, []);
  hero.inventory.push(...items);
  hero.nextItemId += items.length;
  const treasures = rankUpTreasures(hero, items);
  convertBag(hero);
  return { won, embers, lost: 0, items: items.filter((it) => hero.inventory.includes(it)), ...(treasures.length ? { treasures } : {}) };
}

/**
 * Batch 16 step 5zzn: puts on the pieces the run wore (`ids`, in the order it wore them) and says what changed: the last
 * piece worn in each slot with the item level it replaced, and max health if the lot of them lowered it.
 */
function wearFromRun(hero: HeroProfile, ids: string[]): { worn: { id: string; slot: Slot; from?: number }[]; hp?: { from: number; to: number; by: string } } {
  const health = () => loadoutFor(hero).maxHpBonus;
  const before = { ...hero.equipped };
  const ilvl = (id: string | undefined) => (id ? hero.inventory.find((i) => i.id === id)?.ilvl : undefined);
  const start = health();
  let last = start;
  const cost = new Map<Slot, number>();
  const worn = new Map<Slot, { id: string; slot: Slot; from?: number }>();
  for (const id of ids) {
    equip(hero, id);
    const it = hero.inventory.find((i) => i.id === id);
    if (!it) continue;
    worn.set(it.slot, { id, slot: it.slot, from: ilvl(before[it.slot]) });
    const now = health();
    cost.set(it.slot, (cost.get(it.slot) ?? 0) + last - now);
    last = now;
  }
  const all = [...worn.values()];
  if (last >= start) return { worn: all };
  const most = all.reduce((a, b) => (cost.get(b.slot)! > cost.get(a.slot)! ? b : a));
  return { worn: all, hp: { from: start, to: last, by: most.id } };
}

/**
 * Applies a finished run to the hero and returns what was earned.
 * `runDrops` are items picked up during the run (ids from `runItemIds`);
 * `runEquipped` are the ids the run auto-equipped as upgrades.
 */
/**
 * Co-op guest: a run's drops carry the host's item ids. Gives them this hero's
 * next ids (the numbering applyRun expects) and maps what was equipped.
 */
export function rekeyDrops(hero: HeroProfile, drops: Item[], equipped: string[]): { drops: Item[]; equipped: string[] } {
  const map = new Map<string, string>();
  const out = drops.map((it, k) => {
    const id = `i${hero.nextItemId + k}`;
    map.set(it.id, id);
    return { ...it, id };
  });
  return { drops: out, equipped: equipped.map((id) => map.get(id)).filter((id): id is string => !!id) };
}

export function applyRun(
  hero: HeroProfile, seed: number, s: RunSummary, eliteKilled: boolean,
  runDrops: Item[] = [], runEquipped: string[] = [],
): RunRewards {
  const xpMult = loadoutFor(hero).xpMult;
  // Batch 19 step 5: Quick Study raised only the run experience of the old open map, which no delve has given since the Halls.
  let heroXp = Math.round(heroXpForRun(s) * xpMult * (s.heat === 'quickStudy' ? HEAT_TUNING.quickStudyXp : 1));
  // QA M5, 27 Nov: a tutorial win ended 2-11 XP short of level 2. The first win always reaches it.
  if (s.victory && hero.wins === 0 && hero.level === 1) heroXp = Math.max(heroXp, heroXpToNext(1) - hero.xp);
  const loot = rollLoot(seed, s, hero, eliteKilled, runDrops);
  const known = collectionOf(hero);
  const embersBefore = hero.embers;
  // P6: a save from before achievements starts from what it records, read before this run counts.
  const deedsBefore = hero.deeds ?? backfillDeeds(hero);
  const fxBefore = fxHeld(hero);
  hero.inventory.push(...runDrops);
  const put = wearFromRun(hero, runEquipped);
  hero.nextItemId = nextIdAfter(hero, runDrops);
  const runsBefore = savedRuns(hero);
  // Batch 6 fix step 6c: read before this run moves the tier, the Key or the place's own mark.
  const fire = fireFor(hero, s);
  const forgePay = fire.embers ? 0 : plainForgeEmbers(hero, s);
  hero.runs++;
  const carried = runEmbers(s);
  hero.embers += carried;
  // Batch L step L1: foe bags from tier CHEST.bagEmbersFrom on paid embers, kept win or lose like the items they replace.
  const bagEmbers = Math.max(0, Math.round(s.bagEmbers ?? 0));
  hero.embers += bagEmbers;
  let bountyEmbersPaid = 0;
  let bounty: Pick<RunRewards, 'bountyTime' | 'bountyBestBefore'> = {};
  let key: Pick<RunRewards, 'keyFrom' | 'keyTo' | 'keyNext' | 'keyFloorBest' | 'keyOwn' | 'keyEmbers' | 'keyCapUp' | 'keyNewBest'> = {};
  let ownKey = 0;
  let tries: Pick<RunRewards, 'tryNow' | 'tryBefore' | 'newTry'> = {};
  if (s.keyLevel) {
    // A key run is a side run like the bounty: it never moves the tier ladder or Grit.
    if (s.victory) hero.wins++;
    tries = keyTry(hero, s);
    ownKey = keyLevelOf(hero, s.dungeon ?? 'kiln');
    key = applyKey(hero, s);
  } else if (s.bounty !== undefined) {
    // A bounty is a side run: it never moves the tier ladder or Grit, and pays once a day.
    if (s.victory) {
      hero.wins++;
      if (hero.bountyDay !== s.bounty) {
        hero.bountyDay = s.bounty;
        bountyEmbersPaid = bountyEmbers(s.tier ?? 1);
        hero.embers += bountyEmbersPaid;
      }
      // Whole seconds, cut down like the end screen's Time tile, and the same number cloud.submitBounty posts.
      const t = Math.floor(s.time);
      const before = hero.bountyBest?.day === s.bounty ? hero.bountyBest.seconds : undefined;
      bounty = { bountyTime: t, ...(before !== undefined ? { bountyBestBefore: before } : {}) };
      if (before === undefined || t < before) hero.bountyBest = { day: s.bounty, seconds: t };
    }
  } else {
    const key = gritKey(s.dungeon ?? 'kiln', s.tier ?? 1);
    // Grit is for a real attempt: a run quit before clearing a fight or lasting
    // GRIT.minTime seconds leaves it as it was. Batch 6 fix step 6b: a hero who fell played the run out, so a fall counts
    // however short (a first-fight death at the wall was the commonest loss that showed only embers).
    const attempt = s.victory || !!s.fell || (s.fightsCleared ?? 1) > 0 || s.time >= GRIT.minTime;
    if (s.victory) hero.grit = undefined;
    else if (attempt) hero.grit = { key, stacks: Math.min(GRIT.maxStacks, (hero.grit?.key === key ? hero.grit.stacks : 0) + 1) };
    // Batch 4 step 6b: a real attempt on a tier this character hasn't beaten keeps its closest try; a win there clears it.
    const bk = bestKey(s);
    if (bk && s.victory && hero.bestTry?.[bk]) {
      const { [bk]: _, ...rest } = hero.bestTry;
      hero.bestTry = Object.keys(rest).length ? rest : undefined;
    } else if (bk && attempt && hero.bestClear?.[bk] === undefined) {
      const now = tryMark(s);
      if (now) {
        const before = hero.bestTry?.[bk];
        const better = !before || now.p >= before.p + BEST_TRY.step;
        tries = { tryNow: now, ...(before ? { tryBefore: before } : {}), ...(better ? { newTry: true } : {}) };
        if (better) hero.bestTry = { ...(hero.bestTry ?? {}), [bk]: now };
      }
    }
    if (s.victory) {
      hero.wins++;
      if ((s.tier ?? 1) >= hero.maxTier) hero.maxTier = Math.min(MAX_TIER + 1, (s.tier ?? 1) + 1);
    }
  }
  if (fire.takes) hero.fireTaken = { ...(hero.fireTaken ?? {}), [s.dungeon!]: hero.runs };
  if (fire.embers) hero.embers += fire.embers;
  if (forgePay) hero.embers += forgePay;
  const cache = s.week !== undefined ? applyCache(hero, s, runsBefore) : undefined;
  hero.bestTime = Math.max(hero.bestTime, s.time);
  const bk = bestKey(s);
  const bestBefore = bk ? hero.bestClear?.[bk] : undefined;
  const newBest = !!bk && s.victory && (bestBefore === undefined || s.time < bestBefore);
  if (newBest) hero.bestClear = { ...(hero.bestClear ?? {}), [bk]: Math.round(s.time * 10) / 10 };
  hero.pity = loot.pity;
  // Batch L step L6: Hoard Promise counts every chest, rank held or not.
  if (loot.chest) hero.hoardDry = loot.chest.kind === 'hoard' ? 0 : (hero.hoardDry ?? 0) + 1;
  hero.nextItemId += loot.items.length;
  hero.inventory.push(...loot.items);
  // Batch 7 fix step 5c: a won run in a group place or raid whose door says "N Treasures left" brings one of those
  // Treasures (at most one per place every SURE_TREASURE.after delves), if the run didn't find one of them already.
  const sure = sureTreasure(hero, seed, s, known, [...runDrops, ...loot.items]);
  if (sure) {
    hero.nextItemId++;
    hero.inventory.push(sure);
    loot.items.push(sure);
  }
  let levels = 0;
  hero.xp += heroXp;
  while (hero.level < heroMaxLevel() && hero.xp >= heroXpToNext(hero.level)) {
    hero.xp -= heroXpToNext(hero.level);
    hero.level++;
    levels++;
  }
  if (hero.level >= heroMaxLevel()) hero.xp = Math.min(hero.xp, heroXpToNext(hero.level));
  // Auto-equip into empty slots so new players see gear working right away.
  for (const it of loot.items) if (!hero.equipped[it.slot]) hero.equipped[it.slot] = it.id;
  const foundBefore = [...new Set([...runDrops, ...loot.items].flatMap((it) => (it.treasure && treasureFoundKeys(TREASURES[it.treasure]).every((k) => known.has(k)) ? [it.treasure] : [])))];
  // CP6 Treasures (treasures.md rule 3): a second copy raises the held one's rank, or breaks down at rank 3.
  const fresh = [...runDrops, ...loot.items];
  const treasures = rankUpTreasures(hero, fresh);
  convertBag(hero);
  homeFx(hero, fxBefore);
  // Batch 19 step 6: past the caps the chest brings one piece that is a real question, and what is weaker breaks down.
  const due = rivalDue(hero, seed, s, loot.chest, ownKey);
  // Batch 20 step 2: a skill trick this hero doesn't know comes before a trade.
  const trick = due ? findTrick(hero, seed) : undefined;
  const rival = due && !trick ? addRival(hero, seed, s, loot.chest!) : undefined;
  if (rival) {
    if (!fresh.includes(rival)) { fresh.push(rival); loot.chest!.items.push(rival); }
    if (rival.treasure && !foundBefore.includes(rival.treasure)) foundBefore.push(rival.treasure);
  }
  const broke = RIVAL.on && s.victory && s.bounty === undefined && pastCaps(hero) ? breakDead(hero, fresh, rival) : undefined;
  const keySteer = offerKeyFx(hero, seed, s, ownKey);
  const stillOn = put.worn.filter((w) => hero.equipped[w.slot] === w.id).map(({ id, from }) => ({ id, ...(from !== undefined ? { from } : {}) }));
  const collection = applyCollection(hero, known);
  // Seasons are off at launch (roadmap "Next batch" step 5, decided 27 Nov): no marks, levels or season rewards.
  // applySeason stays for Season 1, which calls it here again.
  const achievements = applyAchievements(hero, s, deedsBefore);
  // 1.0 CP4 step 2: a held Blueprint picked in this run's draft loses its "Blueprint" mark (before this run's find).
  const picked = (hero.blueprints ?? []).filter((id) => ((s.talents?.[id as TalentId] ?? 0) > 0 || s.relic === id) && !hero.bpPicked?.includes(id));
  if (picked.length) hero.bpPicked = [...(hero.bpPicked ?? []), ...picked];
  const bp = rollBlueprint(seed, s, hero, eliteKilled);
  if (bp) {
    hero.blueprints = [...(hero.blueprints ?? []), bp.id];
    if (bp.first) hero.bpBosses = [...(hero.bpBosses ?? []), s.dungeon ?? 'kiln'];
  }
  // The chest lists everything that came out of it, even a Treasure copy that ranked up the held one (then in `treasures`, not in the bags).
  const chest = loot.chest;
  return { ...(bp ? { blueprint: bp.id, blueprintFirst: bp.first } : {}), ...(chest ? { chest } : {}), ...(bagEmbers ? { bagEmbers } : {}), heroXp, items: fresh.filter((it) => hero.inventory.includes(it)), ...(treasures.length ? { treasures } : {}), ...(rival ? { rival: rival.id } : {}), ...(trick ? { trick } : {}), ...(broke ? { broke } : {}), ...(keySteer ? { keySteer } : {}), ...(stillOn.length ? { wornInRun: stillOn } : {}), ...(put.hp ? { wornHp: put.hp } : {}), levelsGained: levels, embersGained: hero.embers - embersBefore, carriedEmbers: carried, bountyEmbers: bountyEmbersPaid, ...bounty, ...(newBest ? { newBest } : {}), ...(bestBefore !== undefined ? { bestBefore } : {}), ...cache, ...key, ...(fire.embers ? { fireEmbers: fire.embers } : {}), ...(forgePay ? { forgeEmbers: forgePay } : {}), ...(sure ? { sureTreasure: sure.treasure } : {}), ...(foundBefore.length ? { foundBefore } : {}), ...tries, ...collection, ...achievements };
}

/**
 * Batch 7 fix step 5c (16 Dec 2026). The 14-hour run went back to a group place or raid every hour from hour 8 (the
 * "N Treasures left" door chip) and still found 0-1 Treasures an hour: only Epic-or-better drops are Treasures, and in a
 * group place half of those are solo places' Treasures (GROUP_HOARD). So a won run in a group place or raid (a Quick
 * Delve never counts) while its door shows the chip brings one of the Treasures the chip counts, at SURE_TREASURE's
 * rarity and the run's chest item level, unless the run already found one of them. One per place every `after` delves
 * (about an hour of play), so the last ones are a reason to come back later, not two wins in a row. Counted in delves,
 * not calendar days, so a long sitting gets them too. Design call, open to Steve's veto. Returns the item (not yet in
 * the bags) and marks the place.
 */
export const SURE_TREASURE: { rarity: Rarity; after: number } = { rarity: 'epic', after: 15 };

function sureTreasure(hero: HeroProfile, seed: number, s: RunSummary, known: ReadonlySet<string>, fresh: Item[]): Item | undefined {
  const d = s.dungeon;
  if (!s.victory || s.bounty !== undefined || !d || !GROUP_HOARD.includes(d)) return undefined;
  const at = hero.treasureAt?.[d];
  if (at !== undefined && hero.runs - at < SURE_TREASURE.after) return undefined;
  const cls = hero.cls ?? 'emberwright';
  const ids = new Set(fresh.map((it) => it.id));
  const bags = [...hero.inventory.filter((it) => !ids.has(it.id)), ...Object.values(hero.roster ?? {}).flatMap((c) => c?.inventory ?? [])];
  const missing = treasuresMissing(bags, known, d, cls);
  if (!missing.length) return undefined;
  hero.treasureAt = { ...(hero.treasureAt ?? {}), [d]: hero.runs };
  if (fresh.some((it) => missing.some((t) => t.id === it.treasure))) return undefined;
  const def = missing[0];
  const ilvl = hero.level + 2 + ((s.tier ?? 1) - 1) + keyIlvl(s.keyLevel ?? 0);
  return makeItem(new Rng(seed ^ 0x5e7a2e5), `i${hero.nextItemId}`, def.slot, SURE_TREASURE.rarity, ilvl, cls, d, def);
}

/**
 * P4: the collection book as it stands. The stored list plus anything held
 * by any class right now, so saves from before collections count what they
 * still own.
 */
export function collectionOf(hero: HeroProfile): Set<EntryKey> {
  const have = new Set<EntryKey>(hero.collection ?? []);
  const bags = [hero.inventory, ...Object.values(hero.roster ?? {}).map((c) => c?.inventory ?? [])];
  for (const bag of bags) for (const it of bag) for (const e of entriesOf(it)) have.add(e);
  return have;
}

/**
 * P2: adds this run's season marks and grants every reward the track passed. Not called at launch (seasons off,
 * roadmap "Next batch" step 5); Season 1 calls it from applyRun again, after the Weekly Cache (weeklyDone = cacheOpened).
 */
export function applySeason(hero: HeroProfile, s: RunSummary, weeklyDone: number): Pick<RunRewards, 'seasonMarks' | 'seasonFrom' | 'seasonTo' | 'seasonRewards' | 'seasonFirstWin' | 'seasonFeatured'> {
  const st = { ...seasonState(hero.season, s.week ?? 0) };
  const firstWin = s.victory && s.day !== undefined && st.firstWinDay !== s.day;
  if (firstWin) st.firstWinDay = s.day;
  const featured = s.victory && s.dungeon !== undefined && s.dungeon === seasonDef(st.id).dungeon;
  const marks = runMarks(s.victory, s.fightsCleared ?? 0, weeklyDone, firstWin, featured);
  const from = seasonLevel(st.marks);
  st.marks = Math.min(SEASON.levels * SEASON.marksPerLevel, st.marks + marks);
  hero.season = st;
  const to = seasonLevel(st.marks);
  const got = seasonRewards(st.id).filter((r) => r.level > from && r.level <= to);
  for (const r of got) {
    if (r.kind === 'glow') hero.glows = [...new Set([...(hero.glows ?? []), r.glow.id])];
    else if (r.kind === 'trail') hero.trails = { ...(hero.trails ?? {}), [r.trail.id]: Math.max(hero.trails?.[r.trail.id] ?? 0, r.stage) };
    else hero.titles = [...new Set([...(hero.titles ?? []), r.title])];
  }
  // Trails came mid-season: a hero already past a trail level gets it on their next run.
  for (const r of seasonRewards(st.id)) {
    if (r.kind === 'trail' && r.level <= to && (hero.trails?.[r.trail.id] ?? 0) < r.stage) hero.trails = { ...(hero.trails ?? {}), [r.trail.id]: r.stage };
  }
  return { seasonMarks: marks, seasonFrom: from, seasonTo: to, ...(got.length ? { seasonRewards: got } : {}), ...(firstWin ? { seasonFirstWin: true } : {}), ...(featured ? { seasonFeatured: true } : {}) };
}

/** P6: adds the run to the account's deeds and pays every achievement it completes, once each. */
function applyAchievements(hero: HeroProfile, s: RunSummary, before: Deeds): Pick<RunRewards, 'achievements'> {
  hero.deeds = addDeeds(before, s, hero.cls ?? 'emberwright');
  const done = new Set(hero.achieved ?? []);
  const got: Achievement[] = [];
  const view = achievementView(hero);
  for (const a of ACHIEVEMENTS) {
    if (done.has(a.id) || a.have(view) < a.need) continue;
    done.add(a.id);
    hero.embers += a.embers;
    hero.titles = [...new Set([...(hero.titles ?? []), a.title])];
    got.push(a);
  }
  hero.achieved = [...done];
  return got.length ? { achievements: got } : {};
}

/**
 * P6: deeds for a save from before achievements, from what it already records: every
 * class with a win, and the Kiln (a first win is always there, the only tier 1 dungeon).
 */
export function backfillDeeds(hero: HeroProfile): Deeds {
  const classes: ClassId[] = [];
  if (hero.wins > 0) classes.push(hero.cls ?? 'emberwright');
  for (const [c, ch] of Object.entries(hero.roster ?? {})) if ((ch?.wins ?? 0) > 0 && !classes.includes(c as ClassId)) classes.push(c as ClassId);
  return classes.length ? { classes, bosses: { kiln: 1 } } : {};
}

/** P6: what the achievements read. Key bests from every class count. */
export function achievementView(hero: HeroProfile): AchievementView {
  const keyBest: Partial<Record<DungeonId, number>> = { ...(hero.keyBest ?? {}) };
  for (const c of Object.values(hero.roster ?? {})) {
    for (const [d, n] of Object.entries(c?.keyBest ?? {})) keyBest[d as DungeonId] = Math.max(keyBest[d as DungeonId] ?? 0, n ?? 0);
  }
  return { deeds: hero.deeds ?? {}, keyBest };
}

/** P2: wear an earned title, glow or trail (undefined takes it off). Returns false if the hero hasn't earned it. */
export function wearCosmetic(hero: HeroProfile, kind: 'title' | 'glow' | 'trail', id: string | undefined): boolean {
  const earned = kind === 'title' ? hero.titles ?? [] : kind === 'glow' ? hero.glows ?? [] : Object.keys(hero.trails ?? {});
  if (id !== undefined && !earned.includes(id)) return false;
  hero.wear = { ...(hero.wear ?? {}), [kind]: id };
  if (id === undefined) delete hero.wear[kind];
  return true;
}

/** P4: records the book and pays every reward it now completes, once each. `known` is the book before this run. */
function applyCollection(hero: HeroProfile, known: Set<EntryKey>): Pick<RunRewards, 'collectionNew' | 'collectionRewards'> {
  const have = collectionOf(hero);
  hero.collection = [...have].sort();
  const fresh = hero.collection.filter((e) => !known.has(e));
  const paid = new Set(hero.collectionPaid ?? []);
  const done: CollectionReward[] = [];
  for (const r of COLLECTION_REWARDS) {
    if (paid.has(r.id) || rewardProgress(r, have) < r.need) continue;
    paid.add(r.id);
    hero.embers += r.embers;
    if (r.title) hero.titles = [...new Set([...(hero.titles ?? []), r.title])];
    done.push(r);
  }
  hero.collectionPaid = [...paid];
  return { ...(fresh.length ? { collectionNew: fresh } : {}), ...(done.length ? { collectionRewards: done } : {}) };
}

/**
 * The hero's key level in a dungeon (keys start at 1 once unlocked). Batch 7 fix step 5d: never more than
 * KEYS.floorGap under the best Key won in any place.
 */
export function keyLevelOf(hero: HeroProfile, d: DungeonId): number {
  const own = hero.keys?.[d] ?? 1;
  if (!(KEYS.floorGap > 0)) return own;
  return Math.max(own, Math.min(KEYS.maxLevel, topKeyWon(hero) - KEYS.floorGap));
}

/**
 * Batch 16 step 5zzb (Steve's pick, 22 Dec 2026): the Key the next Key run here is played at: the lower one picked on
 * the Key sheet, else the hero's own (keyLevelOf). The floor keeps a place's own Key within KEYS.floorGap of the best
 * one, so a hand player who loses there had no way down. Bots and the balance tools never pick, so they play keyLevelOf.
 */
export function keyPlayed(hero: HeroProfile, d: DungeonId): number {
  const own = keyLevelOf(hero, d);
  const pick = hero.keyPick?.[d];
  return pick === undefined ? own : Math.max(1, Math.min(own, Math.floor(pick)));
}

/** Batch 16 step 5zzb: picks the Key for a place, from +1 to the hero's own. Its own Key (or over) clears the pick. */
export function pickKey(hero: HeroProfile, d: DungeonId, level: number): void {
  const { [d]: _old, ...rest } = hero.keyPick ?? {};
  const next = level < keyLevelOf(hero, d) ? { ...rest, [d]: Math.max(1, Math.floor(level)) } : rest;
  if (Object.keys(next).length) hero.keyPick = next;
  else delete hero.keyPick;
}

/** Whether this hero can run Delver's Keys yet. */
export function keysOpen(hero: HeroProfile): boolean {
  return hero.maxTier >= KEYS.unlockTier && hero.level >= KEYS.openLevel && !sealed(hero, 'keys');
}

/**
 * Whether this hero can enter a place: its unlock tier, and its hero level if it has one (batch 4 fix step 6c), and
 * (batch 10 step 2) not behind the First Seal. Joining a friend's party there doesn't ask this (sealed `join`).
 */
export function placeOpen(hero: Pick<HeroProfile, 'maxTier' | 'level' | 'sealBroken'>, d: DungeonId): boolean {
  const def = DUNGEONS[d];
  return hero.maxTier >= def.unlockTier && hero.level >= (def.openLevel ?? 0) && !sealed(hero, { place: d });
}

/**
 * Batch 4 fix step 6c (15 Dec 2026): every solo place pays its own first win. Before, only the hero's unbeaten top tier
 * did, so once one place beat it the older places at that tier paid like any run, and the newest place was always the
 * only "next". Now a solo place not yet won at the hero's best beaten tier (one below the top, or tier 15 once it is
 * beaten) still pays the first-clear item there (FIRST_CLEAR_LADDER: a sure Legendary from tier 10, Mythic at 15).
 * Two tiers at most per place at a time, so a hero can't walk tier 1 to 15 in every place for one each. From tier
 * FIRST_WIN_FROM only (the Legendary rung, about an hour in): hour one has enough new things.
 */
export const FIRST_WIN_FROM = 10;
export function firstClearHere(hero: Pick<HeroProfile, 'maxTier' | 'bestClear'>, d: DungeonId, tier: number): boolean {
  if (tier >= hero.maxTier) return true;
  return DUNGEONS[d].style === 'solo' && tier === hero.maxTier - 1 && tier >= FIRST_WIN_FROM && hero.bestClear?.[`${d}:${tier}`] === undefined;
}

/** The solo places (open) that still pay a first win at the hero's best beaten tier, oldest first. */
export function firstWinPlaces(hero: Pick<HeroProfile, 'maxTier' | 'level' | 'bestClear'>): { tier: number; places: DungeonId[] } {
  const tier = hero.maxTier - 1;
  const places = tier < FIRST_WIN_FROM ? [] : SOLO_DUNGEON_IDS.filter((d) => placeOpen(hero, d) && firstClearHere(hero, d, tier));
  return { tier, places };
}

/**
 * Batch 6 fix step 6c (15 Dec 2026): a reason to go back to the other places. The 10-hour run (hours-5-10) delved only
 * the Wrackline from hour 7: every older place had paid its first win and nothing named one worth a visit. Now the
 * fire builds up again in a solo place you leave alone. Once tier 15 is beaten and no first win is left to take, the
 * open solo place won longest ago (at least GROWN.after delves back) is named on the Delve sheet ("Fire built up" on its
 * door, one hint line). A win there at the best beaten tier, or with a Delver's Key there, takes the fire: it pays
 * GROWN.share of a win at your best Key (keyEmbers, at least GROWN.minEmbers) on top of the run's own embers. Past the caps embers
 * are what the Forge needs (6a raised its cap with the Key ladder), so the pointer pays in the thing that turns into a
 * visible upgrade. One place at a time; it moves on as soon as that place is won, so it never asks for more than one
 * detour. Design call, open to Steve's veto.
 */
export const GROWN = { after: 12, minEmbers: 50, share: 0.5 };

/** The best Delver's Key this character has won in any place (0 if none). */
export function topKeyWon(hero: Pick<HeroProfile, 'keyBest'>): number {
  return Math.max(0, ...Object.values(hero.keyBest ?? {}).map((n) => n ?? 0));
}

/** The one solo place whose fire has built up, if any (see GROWN). */
export function grownPlace(hero: Pick<HeroProfile, 'maxTier' | 'level' | 'bestClear' | 'runs' | 'fireTaken'>): DungeonId | undefined {
  if (hero.maxTier <= MAX_TIER || firstWinPlaces(hero).places.length) return undefined;
  let pick: DungeonId | undefined;
  let gap = GROWN.after - 1;
  for (const d of SOLO_DUNGEON_IDS) {
    if (!placeOpen(hero, d)) continue;
    const g = hero.runs - (hero.fireTaken?.[d] ?? 0);
    if (g > gap) { pick = d; gap = g; }
  }
  return pick;
}

/**
 * What built-up fire pays for a win there: GROWN.share of what a win at the best Key pays, at least GROWN.minEmbers.
 * Batch L step L7a (21 Dec 2026): was the whole Key win every 6 delves. The 20-hour check with chests (L7) took the
 * fire on 54% of delves past delve 150 (a Key run in the named place takes it too, on top of the Key's own embers) and
 * it paid 38k embers on seed 7 (17 Dec: 10.6k), all turned into Refires, so Key wins in hours 14-20 rose to 81-86%
 * (band 55-75). Now the fire builds up over 12 delves and pays half.
 */
export function grownEmbers(hero: Pick<HeroProfile, 'keyBest'>): number {
  return Math.max(GROWN.minEmbers, Math.floor(GROWN.share * keyEmbers(topKeyWon(hero), true)));
}

/**
 * Whether this run takes a solo place's fire (a win there at the best beaten tier or a Key run there; a Quick Delve or
 * Boss Rush never does), and what it pays if the place's fire had built up. Read before applyRun changes the hero.
 */
function fireFor(hero: HeroProfile, s: RunSummary): { takes: boolean; embers: number } {
  const d = s.dungeon;
  const takes = !!d && s.victory && DUNGEONS[d]?.style === 'solo' && s.bounty === undefined && !s.rush
    && (!!s.keyLevel || (s.tier ?? 1) >= keyTier(hero.maxTier));
  return { takes, embers: takes && grownPlace(hero) === d ? grownEmbers(hero) : 0 };
}

/**
 * Batch 9 fix 2b (17 Dec 2026): past the caps a plain win (no Key, no Quick Delve, Boss Rush or bounty) at the best
 * beaten tier in a solo place pays KEYS.plainShare of a Key win at that place's Key level, toward the Forge. A win that
 * took the built-up fire is paid by the fire instead (applyRun never pays both). Read before applyRun changes the hero.
 */
export function plainForgeEmbers(hero: HeroProfile, s: RunSummary): number {
  const d = s.dungeon;
  if (!(KEYS.plainShare > 0) || !d || !s.victory || s.keyLevel || s.bounty !== undefined || s.rush) return 0;
  if (DUNGEONS[d]?.style !== 'solo' || !pastCaps(hero) || (s.tier ?? 1) < keyTier(hero.maxTier)) return 0;
  return Math.floor(keyEmbers(keyLevelOf(hero, d), true) * KEYS.plainShare);
}

/** Batch 7 fix step 5e: the closest-try mark of a Key level in a place (hero.bestTry), e.g. `coldmarrow:k17`. */
export function keyTryKey(d: DungeonId, level: number): string {
  return `${d}:k${level}`;
}

/**
 * Batch 7 fix step 5e: a lost Key keeps its closest try at that Key level, as a loss on an unbeaten tier does (batch 4
 * step 6b), so the end screen says "Your closest try here yet" when it got further than before. Past the caps a Key loss
 * showed nothing (the 20-hour re-run: 33 of 34 lost Keys in hours 14-20). A Key win at a level clears the tries at that
 * level and below in that place, so the save keeps only the levels still ahead.
 */
function keyTry(hero: HeroProfile, s: RunSummary): Pick<RunRewards, 'tryNow' | 'tryBefore' | 'newTry'> {
  const d = s.dungeon ?? 'kiln';
  const level = s.keyLevel ?? 0;
  if (!level) return {};
  if (s.victory) {
    const keep = Object.entries(hero.bestTry ?? {}).filter(([k]) => {
      const m = /^(.+):k(\d+)$/.exec(k);
      return !(m && m[1] === d && Number(m[2]) <= level);
    });
    if (hero.bestTry && keep.length !== Object.keys(hero.bestTry).length) hero.bestTry = keep.length ? Object.fromEntries(keep) : undefined;
    return {};
  }
  const now = tryMark(s);
  if (!now) return {};
  const k = keyTryKey(d, level);
  const before = hero.bestTry?.[k];
  const better = !before || now.p >= before.p + BEST_TRY.step;
  if (better) hero.bestTry = { ...(hero.bestTry ?? {}), [k]: now };
  return { tryNow: now, ...(before ? { tryBefore: before } : {}), ...(better ? { newTry: true } : {}) };
}

/** P3: moves the key for a key run's dungeon and pays a win (and, batch 7 fix step 5e, a share on a loss). */
function applyKey(hero: HeroProfile, s: RunSummary): Pick<RunRewards, 'keyFrom' | 'keyTo' | 'keyNext' | 'keyFloorBest' | 'keyOwn' | 'keyEmbers' | 'keyCapUp' | 'keyNewBest'> {
  const d = s.dungeon ?? 'kiln';
  const from = s.keyLevel ?? 1;
  const to = Math.max(1, Math.min(KEYS.maxLevel, from + keyStep(s.victory, s.time, from, hero.keyBest?.[d], keyPar(d))));
  // Batch 16 step 5zzb: a run on a lower picked Key moves the pick (up on a win, down on a loss), never the own Key, so
  // stepping down costs no ground.
  const own = keyLevelOf(hero, d);
  const lower = from < own;
  if (!lower) hero.keys = { ...(hero.keys ?? {}), [d]: to };
  // Batch 6 fix steps 6a/6e: each place's best Key won sets the Forge cap's Key lead (keyForgeLead in sim/forge.ts).
  const capBefore = keyForgeLead(hero);
  const newBest = s.victory && from > (hero.keyBest?.[d] ?? 0);
  if (s.victory) hero.keyBest = { ...(hero.keyBest ?? {}), [d]: Math.max(hero.keyBest?.[d] ?? 0, from) };
  const capUp = keyForgeLead(hero) - capBefore;
  const embers = keyEmbers(from, s.victory);
  hero.embers += embers;
  if (lower) pickKey(hero, d, to);
  const next = keyLevelOf(hero, d);
  const floor = lower ? { keyOwn: own } : next > to ? { keyNext: next, keyFloorBest: topKeyWon(hero) } : {};
  return { keyFrom: from, keyTo: to, ...floor, keyEmbers: embers, ...(capUp > 0 ? { keyCapUp: capUp } : {}), ...(newBest ? { keyNewBest: true } : {}) };
}

/**
 * 1.0 CP6: a win counts toward the Weekly Cache once the Notice Board is lit (CACHE.boardRuns finished delves before
 * this one). The 1st, 3rd and 6th win of a week each open one pick (pending until taken in the hub, pickCache).
 */
function applyCache(hero: HeroProfile, s: RunSummary, runsBefore: number): Pick<RunRewards, 'cacheOpened' | 'cacheWins'> {
  if (!s.victory || runsBefore < CACHE.boardRuns) return {};
  const st = cacheState(hero.cache, s.week ?? 0);
  const last = CACHE.opens[CACHE.opens.length - 1];
  if (st.wins >= last) {
    hero.cache = st;
    return {};
  }
  const before = cacheOpened(st.wins);
  const wins = st.wins + 1;
  const opened = cacheOpened(wins) - before;
  hero.cache = { ...st, wins, pending: Math.min(CACHE.maxPending, st.pending + opened) };
  return { cacheWins: wins, ...(opened ? { cacheOpened: opened } : {}) };
}

/** One reward a Cache pick offers. */
/** `treasure` (on a taken item only): the copy raised a held Treasure's rank, or broke down at rank 3 (rankUpTreasures). */
export type CacheReward = { kind: 'embers'; embers: number } | { kind: 'blueprint'; id: BlueprintId } | { kind: 'item'; item: Item; treasure?: TreasureNote };

/**
 * The rewards the next Cache pick offers this hero (the class being played): embers, the next Blueprint (left out
 * when none is left), and one Rare-or-better item from the deepest solo place open, rolled on the boss table at the
 * hero's best tier. Seeded by the picks taken so far, so it shows the same item until it is taken. Mutates nothing.
 */
export function cacheChoices(hero: HeroProfile): CacheReward[] {
  const out: CacheReward[] = [{ kind: 'embers', embers: cacheEmbers(hero.maxTier) }];
  const bp = nextBlueprint(hero);
  if (bp) out.push({ kind: 'blueprint', id: bp });
  const tier = Math.max(1, Math.min(MAX_TIER, hero.maxTier));
  const ilvl = hero.level + 2 + (tier - 1);
  const rng = cacheRng(hero.cache?.taken ?? 0);
  out.push({ kind: 'item', item: rollDrop(rng, `i${hero.nextItemId}`, ilvl, 1, 'rare', hero.cls ?? 'emberwright', tier, 'boss', cachePlace(hero.maxTier)) });
  return out;
}

/**
 * Takes the waiting pick's reward of `kind` (cacheChoices). An item goes to the bags (and into an empty slot), and a
 * copy of a held Treasure ranks it up like a run's drop. Returns what was given, or undefined with nothing waiting.
 */
export function pickCache(hero: HeroProfile, kind: CacheRewardKind): CacheReward | undefined {
  const st = hero.cache;
  if (!st || st.pending <= 0) return undefined;
  const r = cacheChoices(hero).find((c) => c.kind === kind);
  if (!r) return undefined;
  if (r.kind === 'embers') hero.embers += r.embers;
  else if (r.kind === 'blueprint') hero.blueprints = [...(hero.blueprints ?? []), r.id];
  else {
    const fxBefore = fxHeld(hero);
    hero.nextItemId++;
    hero.inventory.push(r.item);
    if (!hero.equipped[r.item.slot]) hero.equipped[r.item.slot] = r.item.id;
    const [note] = rankUpTreasures(hero, [r.item]);
    convertBag(hero);
    homeFx(hero, fxBefore);
    hero.cache = { ...st, pending: st.pending - 1, taken: st.taken + 1 };
    return note ? { ...r, treasure: note } : r;
  }
  hero.cache = { ...st, pending: st.pending - 1, taken: st.taken + 1 };
  return r;
}

function gritKey(dungeon: string, tier: number): string {
  return `${dungeon}:${tier}`;
}

/** Grit stacks the hero brings into a delve of this dungeon and tier. */
export function gritFor(hero: HeroProfile, dungeon: string, tier: number): number {
  return hero.grit?.key === gritKey(dungeon, tier) ? hero.grit.stacks : 0;
}

export function equip(hero: HeroProfile, itemId: string): void {
  const it = hero.inventory.find((i) => i.id === itemId);
  if (!it) return;
  // Batch L step L2: the new piece takes over the Forge levels of the one it replaces (forgeCarry), before it goes on.
  carryForge(hero, it);
  hero.equipped[it.slot] = it.id;
  homeFx(hero);
}

/**
 * Batch L step L2: the hero with each of `items` shown as it would be worn (asWorn: the slot's Forge levels carried
 * over), for scoring upgrades. Pieces already worn, and pieces with nothing to carry, are the same objects.
 */
export function wornPreview(hero: HeroProfile, items: readonly Item[]): HeroProfile {
  const ids = new Set(items.map((i) => i.id));
  return { ...hero, inventory: hero.inventory.map((i) => (ids.has(i.id) ? asWorn(hero, i) : i)) };
}

/**
 * Batch 16 step 5zzzc: `it` and the hero as equip would leave them (the slot's Forge levels carried over), nothing
 * changed. What an item card compares: read raw, a new piece showed -21.9% damage where putting it on gave +7.8%.
 */
export function equipPreview(hero: HeroProfile, it: Item): { hero: HeroProfile; item: Item } {
  const worn = wornPreview(hero, [it]);
  // The slot's Key effect moves over too (sim/keyfx.ts).
  const inventory = worn.inventory.map((i) => (i.id === it.id ? withSlotFx(hero, i) : i));
  const after = { ...worn, inventory, equipped: { ...hero.equipped, [it.slot]: it.id } };
  return { hero: after, item: inventory.find((i) => i.id === it.id) ?? it };
}

export function salvage(hero: HeroProfile, itemId: string): number {
  const idx = hero.inventory.findIndex((i) => i.id === itemId);
  if (idx < 0) return 0;
  const it = hero.inventory[idx];
  if (hero.equipped[it.slot] === it.id) return 0;
  hero.inventory.splice(idx, 1);
  const gain = RARITY[it.rarity].salvage;
  hero.embers += gain;
  return gain;
}

/**
 * Salvage all: the spare items it breaks down, and what it keeps. It never takes what you wear, a Treasure, a set piece, a
 * weapon with a class effect, a piece that is better at no cost, or one for a slot you have empty.
 *
 * After batch 19 step 6 (25 Dec 2026): it kept every Epic, Legendary and Mythic, and every trade, so a hero at hour 17 held
 * about 300 pieces weaker than the worn ones that only went one at a time. Those go too now, but for the best of them
 * (bestSpares). Design call, open to Steve's veto. docs/design/loot-chase.md section 52.
 */
export function salvageAllPlan(hero: HeroProfile): { items: Item[]; embers: number; kept: number } {
  const worn = new Set(Object.values(hero.equipped));
  const cur = new Map(equippedItems(hero).map((it) => [it.slot, { raw: itemScore(it), own: heroScore(hero, it) }]));
  const items: Item[] = [], strong: Item[] = [];
  let kept = 0;
  for (const it of hero.inventory) {
    if (worn.has(it.id)) continue;
    const c = cur.get(it.slot);
    if (it.set || it.treasure || it.mythic || it.weaponFx || !c) kept++;
    // Batch 16 step 5zzzu: scored as Equip best would (crit past 100% left out, the Forge levels carried over) as well as raw.
    else if (RARITIES.indexOf(it.rarity) >= RARITIES.indexOf('epic') || itemScore(it) > c.raw || heroScore(hero, asWorn(hero, it)) > c.own) strong.push(it);
    else items.push(it);
  }
  const best = bestSpares(hero, strong);
  kept += best.size;
  items.push(...strong.filter((it) => !best.has(it)));
  return { items, embers: items.reduce((a, it) => a + RARITY[it.rarity].salvage, 0), kept };
}

/**
 * Of `spares`, the ones a player could still want, each judged as it would be worn: in every slot the strongest, and the one
 * that adds the most health, damage and move speed over the worn piece; the best ring of each effect and the best amulet of
 * each skill buff, where the worn one doesn't do as much; and every piece that is stronger and takes nothing.
 */
function bestSpares(hero: HeroProfile, spares: readonly Item[]): Set<Item> {
  const best = new Map<string, { it: Item; v: number }>();
  const out = new Set<Item>();
  const top = (key: string, it: Item, v: number, over = 0): void => {
    if (v > Math.max(over, best.get(key)?.v ?? -Infinity)) best.set(key, { it, v });
  };
  const worn = equippedItems(hero);
  const speed = (items: Item[]) => loadoutFrom(hero.passives, items).speedMult;
  const now = { ...gearPower(hero, worn), speed: speed(worn) };
  const EPS = 1e-6;
  for (const it of spares) {
    const { hero: after, item: as } = equipPreview(hero, it);
    const items = equippedItems(after), cur = worn.find((i) => i.slot === it.slot)!;
    const g = gearPower(hero, items);
    const hp = g.hp - now.hp, dmg = g.dmg - now.dmg, spd = speed(items) - now.speed, score = heroScore(hero, as);
    top(`${it.slot} score`, it, score, -Infinity);
    top(`${it.slot} hp`, it, hp, EPS);
    top(`${it.slot} dmg`, it, dmg, EPS);
    top(`${it.slot} speed`, it, spd, EPS);
    if (score > heroScore(hero, cur) && Math.min(hp, dmg, spd) > -EPS && !losesEffect(hero, as)) out.add(it);
    // The score, far below one step of either number, picks between two equal effects.
    if (it.ringFx) top(it.ringFx, it, ringFxValue(it.ringFx, it.rarity) + score * EPS, cur.ringFx === it.ringFx ? ringFxValue(cur.ringFx, cur.rarity) + score * EPS : 0);
    const buff = amuletBuff(it), has = amuletBuff(cur);
    if (buff) top(`amulet ${buff.slot} ${buff.kind}`, it, buff.pct + score * EPS, has?.slot === buff.slot && has.kind === buff.kind ? has.pct + score * EPS : 0);
  }
  for (const { it } of best.values()) out.add(it);
  return out;
}

/**
 * The end screen's "Equip upgrade" (design, 23 Nov: players who never open Bags left the run's chest item unworn and
 * lost more delves at tiers 3 and 4). Of `items` (a run's loot), the best one per slot that beats what you wear there,
 * or fills a slot you have empty. Items already worn are skipped, and so is a piece that would cost you a ring effect
 * worth more to this hero (losesEffect).
 *
 * Batch 16 step 5zzzu: scored for this hero (heroScore), so crit past 100% counts for nothing, as when a chest judges a
 * Treasure's roll. Crit is shared by every slot, so the pieces are picked one at a time, biggest gain first, each judged
 * beside the ones already picked: two pieces are never both taken for the same missing crit, nor both for shedding the
 * same spare crit. Every pick raises the whole set's score, so it ends, at a set no single swap betters.
 */
export function lootUpgrades(hero: HeroProfile, items: Item[]): { item: Item; gain: number }[] {
  return bestSet(hero, items);
}

/**
 * Batch 16 step 5zzzzzs (5zzzzzq panel: "Equip best: +11.0% move speed, -36 health, -2.0% damage"): the pieces of `items` a
 * one-tap button may put on. As lootUpgrades, but it leaves out every trade (wearMoves): no step takes health, damage, move
 * speed or an effect, alone or beside the others, and nor do all of them together. A trade is put on by hand, from its card.
 */
export function freeUpgrades(hero: HeroProfile, items: Item[]): { item: Item; gain: number }[] {
  return bestSet(hero, items, true);
}

/** lootUpgrades' pick, or with `free` freeUpgrades'. */
function bestSet(hero: HeroProfile, items: Item[], free = false): { item: Item; gain: number }[] {
  const ids = new Set(items.map((i) => i.id));
  // Batch L step L2: scored as it would be worn, with the slot's Forge levels carried over.
  const trial: HeroProfile = { ...wornPreview(hero, items), equipped: { ...hero.equipped } };
  // What you wear now stays in the running, so a slot can go back to it.
  const worn = new Set(Object.values(hero.equipped));
  const pool = trial.inventory.filter((i) => ids.has(i.id) || worn.has(i.id))
    .map((it) => ({ it, base: itemScore(it) + weaponEdge(hero, it) }));
  const gains = new Map<Slot, number>();
  const own = (id: string) => hero.inventory.find((i) => i.id === id)!;
  /** With `free`: putting this on takes nothing, from the set picked so far or from what the hero wears now. */
  const takesNothing = (it: Item): boolean => {
    const picked = SLOTS.map((s) => (s === it.slot ? it.id : trial.equipped[s])).filter((id): id is string => !!id && !worn.has(id)).map(own);
    return !wearMoves(hero, [own(it.id)]).trade && !wearMoves(trial, [it]).trade && !wearMoves(hero, picked).trade;
  };
  for (;;) {
    const now = new Map<Slot, { room: number; score: number }>();
    for (const slot of SLOTS) {
      const cur = trial.inventory.find((i) => i.id === trial.equipped[slot]);
      const room = critRoomIn(trial, slot);
      now.set(slot, { room, score: cur ? itemScore(cur) + weaponEdge(hero, cur) - wastedScore(cur.stats, room) : 0 });
    }
    let best: { it: Item; gain: number } | undefined;
    for (const { it, base } of pool) {
      if (trial.equipped[it.slot] === it.id) continue;
      const { room, score } = now.get(it.slot)!;
      const gain = base - wastedScore(it.stats, room) - score;
      // The margin keeps rounding from swapping two equal pieces for ever.
      if (gain > Math.max(1e-6, best?.gain ?? 0) && !losesEffect(trial, it) && (!free || takesNothing(it))) best = { it, gain };
    }
    if (!best) break;
    trial.equipped[best.it.slot] = best.it.id;
    gains.set(best.it.slot, (gains.get(best.it.slot) ?? 0) + best.gain);
  }
  return [...gains].filter(([slot]) => trial.equipped[slot] !== hero.equipped[slot])
    .map(([slot, gain]) => ({ item: hero.inventory.find((i) => i.id === trial.equipped[slot])!, gain }));
}

/**
 * The end screen's "Equip upgrade" and its lines (batch 14 fix 7a, 18 Dec 2026). The button prints the gear-score change
 * (fix 5d), and gear score is the average item level of worn pieces, while lootUpgrades picks by heroScore: a lower-level
 * piece with better stats, or one that fills an empty slot below the average, made a win show "Equip upgrade: gear -0.3".
 * This keeps only the pieces of lootUpgrades that raise gear score as well: swaps to a higher item level first (biggest
 * rise first), then empty-slot fills above the average they would join. So the button, the "Equip: gear A to B" line and
 * the folded loot's "N better than yours" all name an upgrade by both numbers. The rest still show in Bags by heroScore.
 */
export function gearUpgrades(hero: HeroProfile, items: Item[]): { item: Item; gain: number }[] {
  return raisesGear(hero, items, lootUpgrades(hero, items));
}

/**
 * Batch 16 step 5zzzzzs: what the chest, the end screens and the town call better, and all their one-tap buttons wear:
 * freeUpgrades that raise gear score as well, so no such button ever lowers a number.
 */
export function betterGear(hero: HeroProfile, items: Item[]): { item: Item; gain: number }[] {
  return raisesGear(hero, items, freeUpgrades(hero, items), true);
}

/** Of `items`, the trades for a worn piece, as their rows in the Bags say (wearVerdict). No button puts one on unasked. */
export function tradesFor(hero: HeroProfile, items: Item[]): Item[] {
  const worn = new Set(Object.values(hero.equipped));
  return items.filter((it) => !worn.has(it.id) && wearVerdict(hero, it).kind === 'trade');
}

function raisesGear(hero: HeroProfile, items: Item[], ups: { item: Item; gain: number }[], free = false): { item: Item; gain: number }[] {
  const wornIlvl = (u: { item: Item }): number | undefined => {
    const id = hero.equipped[u.item.slot];
    return id ? hero.inventory.find((i) => i.id === id)?.ilvl : undefined;
  };
  // Batch L step L2: a piece's item level as it would be worn (the slot's Forge levels carried over).
  const ilvlOf = (u: { item: Item }) => asWorn(hero, u.item).ilvl;
  const swaps = ups.filter((u) => wornIlvl(u) !== undefined).sort((a, b) => (ilvlOf(b) - wornIlvl(b)!) - (ilvlOf(a) - wornIlvl(a)!));
  const fills = ups.filter((u) => wornIlvl(u) === undefined).sort((a, b) => ilvlOf(b) - ilvlOf(a));
  const kept: { item: Item; gain: number }[] = [];
  const trial = { ...wornPreview(hero, items), equipped: { ...hero.equipped } };
  let score = gearScore(trial);
  for (const u of [...swaps, ...fills]) {
    const was = trial.equipped[u.item.slot];
    // Batch 16 step 5zzzu: with a lower-level piece of lootUpgrades left out, one picked beside it may no longer be better.
    const cur = trial.inventory.find((i) => i.id === was);
    const as = trial.inventory.find((i) => i.id === u.item.id)!;
    if (cur && heroScore(trial, as) <= heroScore(trial, cur)) continue;
    // The same with one of freeUpgrades left out: a piece that took nothing beside it may take something now.
    if (free && wearMoves(hero, [...kept, u].map((k) => k.item)).trade) continue;
    trial.equipped[u.item.slot] = u.item.id;
    const next = gearScore(trial);
    if (next > score) {
      kept.push(u);
      score = next;
    } else if (was) trial.equipped[u.item.slot] = was;
    else delete trial.equipped[u.item.slot];
  }
  return kept;
}

/**
 * Batch 16 step 5zz part 2 (5zv panel: the chest said "The ring you wear is better" while the compare card showed +14.3%
 * damage and the hub said "Better gear to wear"). One gear verdict, used by the chest, the end screen and the hub:
 * - "better" (gearUpgrades): stronger by the hero's own score AND it raises gear score. Only these are called better or upgrades,
 *   get the Equip upgrade / Wear it buttons and the hub's "Better gear to wear".
 * - "stronger stats" (this): stronger by the hero's own score as worn (heroScore, what Equip best uses), but a lower item level,
 *   so wearing it lowers gear score. Never called better and never "the one you wear is better": the words say both
 *   halves ("Stronger than your ring, but 2 iLvl lower").
 * - anything else: the worn piece is better.
 */
export function statUpgrades(hero: HeroProfile, items: Item[]): { item: Item; gain: number }[] {
  const better = new Set(gearUpgrades(hero, items).map((u) => u.item.id));
  return lootUpgrades(hero, items).filter((u) => !better.has(u.item.id) && !!hero.equipped[u.item.slot]);
}

/**
 * Batch 16 step 5zzzs (5zzzm casual: "none better" on the end screen, then "Gear score +0.4" on the same piece in Bags):
 * what a piece above the worn one's item level, as it would be worn, is short of when it isn't stronger. Undefined for any other piece.
 */
export function higherButWeaker(hero: HeroProfile, it: Item): string | undefined {
  const cur = equippedItems(hero).find((i) => i.slot === it.slot);
  if (!cur || cur.id === it.id) return undefined;
  const as = asWorn(hero, it);
  if (as.ilvl <= cur.ilvl) return undefined;
  if (heroScore(hero, as) <= heroScore(hero, cur) && !effectLed(hero, cur, as)) return 'Higher iLvl, weaker stats';
  return effectLed(hero, cur, as) || losesEffect(hero, as) ? `Higher iLvl, but it loses ${effectsLost(as, cur, true).join(' and ') || 'an effect'}` : undefined;
}

/** Whether `a` is ahead of `b` (heroScore) only by what its weapon effect does for this hero, not by its stats (batch 16 step 5zzzw). */
export function effectLed(hero: HeroProfile, a: Item, b: Item): boolean {
  const lead = heroScore(hero, a) - heroScore(hero, b);
  return lead > 0 && lead - weaponEdge(hero, a) + weaponEdge(hero, b) <= 0;
}

/**
 * Bags' "Equip best" (Steve, 25 Nov: "an auto equip or equip best button that puts on your highest gear score"): in
 * every slot, wears the bag's strongest piece for this hero that takes nothing for it (freeUpgrades) when it beats what is
 * worn there or the slot is empty. It doesn't weigh set bonuses. Returns the pieces put on and the score gained.
 */
export function equipBest(hero: HeroProfile): { items: Item[]; gain: number } {
  const ups = freeUpgrades(hero, hero.inventory);
  for (const u of ups) equip(hero, u.item.id);
  return { items: ups.map((u) => u.item), gain: ups.reduce((a, u) => a + u.gain, 0) };
}

/** Breaks down everything salvageAllPlan picks. Returns the items broken down and the embers gained. */
export function salvageAll(hero: HeroProfile): { count: number; embers: number } {
  const plan = salvageAllPlan(hero);
  let embers = 0;
  for (const it of plan.items) embers += salvage(hero, it.id);
  return { count: plan.items.length, embers };
}

export function spendPoint(hero: HeroProfile, id: PointId): boolean {
  if (pointsAvailable(hero) <= 0) return false;
  // Level points go on the character's tree; the old stat points can't be bought any more.
  if (!isTreeNode(id) || !canTakeNode(hero.passives, hero.cls ?? 'emberwright', id)) return false;
  hero.passives[id] = (hero.passives[id] ?? 0) + 1;
  return true;
}

/** Free respec: every point the character put in its tree comes back. */
export function resetTree(hero: HeroProfile): void {
  for (const id of Object.keys(hero.passives)) if (isTreeNode(id)) delete hero.passives[id];
}

/**
 * Moving a character onto the tree: its old stat points (Might, Fortitude, Insight, Alacrity) come back to spend there.
 */
export function refundStatPoints(hero: Pick<HeroProfile, 'passives'>): void {
  for (const id of Object.keys(hero.passives ?? {})) if (!isTreeNode(id)) delete hero.passives[id as PassiveId];
}

/**
 * Trees for everyone (25 Nov): every character on a save, played or in the roster, gets its old stat points back to
 * spend on its tree. Safe to run on every load (it does nothing once moved).
 */
export function toTree(h: HeroProfile): HeroProfile {
  refundStatPoints(h);
  for (const c of Object.values(h.roster ?? {})) if (c?.passives) refundStatPoints(c);
  renameRarities(h);
  toTreasures(h);
  renameTitles(h);
  renameItemWords(h);
  return h;
}

/** Earned titles that were renamed (old -> new), so a save that holds the old one shows the new. */
export const TITLE_RENAMES: Record<string, string> = {
  // CP6 (docs/design/quick-delve.md): "-sworn" is banned (world.md), and the bounty is now Quick Delve on the Notice Board.
  Bountysworn: 'Board Regular',
  // Playtest follow-up (29 Nov panel): the Every weapon effect title, same "-sworn" ban. Searched clean 30 Nov.
  Weaponsworn: 'the Edgekeeper',
  // 30 Nov: the Kiln set's title, banned "-breaker". The set is now Kilnstopper (an interrupt stops the cast).
  'the Kilnbreaker': 'the Kilnstopper',
  // 30 Nov: deed titles with banned "-breaker" / "-bane" (world.md). Searched clean on both WoW wikis and wowsurvivors.com.
  'Kiln-Breaker': 'Kiln-Opener',
  Anvilbreaker: 'Slightly Dented',
  Pressbreaker: 'Unstamped',
  Sealbreaker: 'Flue-Sweep',
  Platebreaker: 'Rivet-Picker',
  Crawbreaker: 'Spat Out',
  Slagbane: 'Slag-Skimmer',
  Namebreaker: 'Name-Taker',
  Lockbreaker: 'the Lock-Turner',
  // Batch 18 step 6 (23 Dec): six boss deeds were one "-proof" formula. Entries don't chain, so the older names above go straight to these.
  'the Lightproof': 'Seldom Seen',
  'the Winterproof': 'Still Warm',
  'the Ebbproof': 'High and Dry',
  'the Hammerproof': 'Slightly Dented',
  'the Pressproof': 'Unstamped',
  'the Crawproof': 'Spat Out',
};

/**
 * Words in item names that were renamed (old -> new), for names already in a save (30 Nov, world.md banned words:
 * -breaker, -sworn, titan, -heart, -forged). New drops already roll the new words (RARITY_PREFIX, SETS).
 */
export const ITEM_WORD_RENAMES: Record<string, string> = {
  Kilnbreaker: 'Kilnstopper',
  Titanheart: 'Crackleglazed',
  'Furnace-Sworn': 'Furnace-Kept',
  Tidebreaker: 'Tidewashed',
  Hoardsworn: 'Hoardgilt',
  Cinderforged: 'Cinderbaked',
};

/** Renames an old first word in every item name on the save, played character and roster. Safe on every load. */
export function renameItemWords(h: HeroProfile): void {
  const bags = [h.inventory, ...Object.values(h.roster ?? {}).map((c) => c?.inventory)];
  for (const bag of bags) for (const it of bag ?? []) {
    const sp = it.name.indexOf(' ');
    const first = sp < 0 ? it.name : it.name.slice(0, sp);
    if (first in ITEM_WORD_RENAMES) it.name = ITEM_WORD_RENAMES[first] + (sp < 0 ? '' : it.name.slice(sp));
  }
}

/** Renames old titles in the earned list and the worn one. Safe to run on every load. */
function renameTitles(h: HeroProfile): void {
  if (h.titles?.some((t) => t in TITLE_RENAMES)) h.titles = [...new Set(h.titles.map((t) => TITLE_RENAMES[t] ?? t))];
  const worn = h.wear?.title;
  if (worn && worn in TITLE_RENAMES) h.wear!.title = TITLE_RENAMES[worn];
}

// ------------------------------------------------------------------ Treasures (CP6, docs/design/treasures.md)

/** One end-screen line's worth: a Treasure copy found, and the held one's rank after it (or the embers it paid at rank 3). */
export interface TreasureNote {
  treasure: TreasureId;
  rank: number;
  embers?: number;
  /**
   * Batch 14 fix 7c: the held one's item level before and after, when this copy was better and raised it (takeCopy).
   * Past the caps this is how a drop beats worn gear (a Treasure copy over the worn one's iLvl), so it gets its own line.
   */
  ilvl?: [number, number];
  /** Batch 16 step 5zzzzzg: the held one's rarity before and after, when a rarer copy raised it. */
  rarity?: [Rarity, Rarity];
  /**
   * Batch L step L2b: the held one took this copy's better roll (betterRoll): how much its stats' item score rose, in
   * whole percent. A copy of a rank-3 one that gives a better roll pays no embers.
   */
  roll?: number;
  /** Batch 16 step 5zzzo: what that better roll (or, step 5zzzzj, that higher copy) changed for this hero, stat by stat (rollMoves). */
  moves?: StatMove[];
}

/** How much one stat of a piece moved, in the stat's own points. */
export interface StatMove { stat: Stat; by: number }

/**
 * Batch 16 step 5zzzo (5zzzm veteran: "better roll: stats +11%" on a weapon that lowered health, attack speed and pickup
 * range): what a better roll changed, in the item card's words. All of it ("+12.5% move speed, -13 health, -48.9% pickup
 * range"), or with `short` (the chest, a line or two on a phone) every fall and the biggest rises.
 *
 * Batch 16 step 5zzzze (veteran: the chest said "+11.0% move speed, -6.1% attack speed" and left -48.9% pickup range to
 * "More"): what a roll takes is never left out, only what else it gives.
 *
 * Batch 16 step 5zzzzr: the short line names one more rise than falls, so it never lists more losses than gains for a
 * roll that has more gains.
 */
export function rollWords(n: Pick<TreasureNote, 'roll' | 'moves'>, short = false): string {
  const said = saidMoves(n.moves);
  const ups = said.filter((m) => m.by > 0), falls = said.filter((m) => m.by < 0);
  const shown = short ? [...ups.slice(0, falls.length + 1), ...falls] : said;
  return shown.length ? shown.map(moveWord).join(', ') : `stats +${n.roll ?? 0}%`;
}

/** One stat's change in the item card's words: "+12.5% move speed", "-13 health". */
function moveWord(m: StatMove): string {
  return m.by > 0 ? STATS[m.stat].format(m.by) : STATS[m.stat].format(-m.by).replace('+', '-');
}

/** The changes that are more than nothing in words ("+0 health" is not said). */
function saidMoves(moves: readonly StatMove[] = []): StatMove[] {
  return moves.filter((m) => !/^[+-]0(\.0)?%? /.test(moveWord(m)));
}

/**
 * Batch 16 step 5zzzzzg (veteran: the weapon "goes up: iLvl 54 to 55" with -9.4% attack speed and -33 health): whether a
 * roll raises something and lowers nothing this hero uses, as its line will say. Nobody is asked before a copy changes a
 * worn piece, so its own roll is taken only when it does. Step 5zzzzr took one that raised more stats than it lowered;
 * the ones turned down here won no more delves either (docs/design/loot-chase.md section 47).
 */
export function onlyRises(moves: readonly StatMove[]): boolean {
  const said = saidMoves(moves);
  return said.length > 0 && said.every((m) => m.by > 0);
}

/**
 * Batch 16 step 5zzzzj (veteran: "took a better copy: iLvl 53 to 54" while crit went from 127.9% to 111.0%): a higher copy
 * can bring its own roll (takeCopy), so when a stat this hero uses fell, the iLvl line ends in " (what rose, what fell)".
 * '' when nothing fell: then the item level says it all. `short` as in rollWords.
 */
export function copyWords(n: Pick<TreasureNote, 'moves'>, short = false): string {
  const words = rollWords(n, short);
  return /(^|, )-/.test(words) ? ` (${words})` : '';
}

/** Two better rolls of one Treasure in one run, as one change. */
export function addMoves(a: readonly StatMove[] = [], b: readonly StatMove[] = []): StatMove[] {
  const by = new Map<Stat, number>();
  for (const m of [...a, ...b]) by.set(m.stat, round1((by.get(m.stat) ?? 0) + m.by));
  return sortMoves([...by].map(([stat, v]) => ({ stat, by: v })));
}

/** Rises first, then falls, each by how much it is worth (STAT_SCORE). */
function sortMoves(moves: StatMove[]): StatMove[] {
  const worth = (m: StatMove) => Math.abs(m.by) * STAT_SCORE[m.stat];
  return moves.filter((m) => m.by !== 0).sort((x, y) => Number(y.by > 0) - Number(x.by > 0) || worth(y) - worth(x));
}

/** "Epic to Legendary". */
export function rarityWords([from, to]: [Rarity, Rarity]): string {
  return `${RARITY[from].name} to ${RARITY[to].name}`;
}

/** The end-screen line for a copy (rule 3): "A second Taster's Ring: yours is now rank 2." */
export function treasureLine(n: TreasureNote, bag?: Bag): string {
  // Batch 16 step 5zzd (5zza panel: "Your Taster's Ring took a better copy: iLvl 44 to 69" about a ring in the Bags while
  // the worn rings were 99): a held Treasure that isn't worn is the spare one, as the chest line says since 5zz part 2.
  const held = bag?.inventory.find((i) => i.treasure === n.treasure);
  const spare = !!held && !Object.values(bag?.equipped ?? {}).includes(held.id);
  const name = (TREASURES[n.treasure]?.name ?? '').replace(/^The /, '');
  const sp = spare ? 'spare ' : '';
  if (n.roll) return `Your ${sp}${name} took a better roll: ${rollWords(n)}${n.embers !== undefined || n.rank >= TREASURE_MAX_RANK ? '' : `, rank ${n.rank}`}.`;
  if (n.ilvl) return `Your ${sp}${name} took a better copy: iLvl ${n.ilvl[0]} to ${n.ilvl[1]}${copyWords(n)}${n.embers !== undefined ? `, +${n.embers} embers` : `, rank ${n.rank}`}.`;
  if (n.rarity) return `Your ${sp}${name} took a rarer copy: ${rarityWords(n.rarity)}${n.embers !== undefined ? `, +${n.embers} embers` : `, rank ${n.rank}`}.`;
  if (n.embers !== undefined) return `Your ${name} is at its best. ${n.embers} embers instead.`;
  return `A ${n.rank === 2 ? 'second' : 'third'} ${name}: yours is now rank ${n.rank}.`;
}

/**
 * The end screen's Treasure lines for a run (rule 3), one per copy, except that copies of a Treasure already at its best
 * merge (batch 10 fix 9e, 17 Dec panel: "Your Taster's Ring is at its best. 20 embers instead." twice read as a repeat):
 * "Your Taster's Ring is at its best. 2 copies: 40 embers instead." Rank-ups stay one line each, in the order found.
 */
export function treasureLines(notes: readonly TreasureNote[], bag?: Bag): string[] {
  const out: string[] = [];
  const maxed = new Map<TreasureId, { at: number; n: number; embers: number }>();
  const spent = new Map<TreasureId, number[]>();
  for (const n of notes) {
    if (n.embers === undefined || n.ilvl || n.rarity || n.roll) { out.push(treasureLine(n, bag)); continue; }
    // Batch 16 step 5zzzn (veteran: "Your Stoker's Last Tongs is at its best" one line over "took a better copy: iLvl 54 to
    // 55"): a Treasure this run also raised says what its other copies paid, after the raise.
    if (notes.some((x) => x.treasure === n.treasure && (x.ilvl || x.rarity || x.roll))) { spent.set(n.treasure, [...(spent.get(n.treasure) ?? []), n.embers]); continue; }
    const g = maxed.get(n.treasure);
    if (g) { g.n++; g.embers += n.embers; continue; }
    maxed.set(n.treasure, { at: out.length, n: 1, embers: n.embers });
    out.push('');
  }
  for (const [t, g] of maxed) {
    const name = (TREASURES[t]?.name ?? '').replace(/^The /, '');
    out[g.at] = g.n === 1 ? treasureLine({ treasure: t, rank: 3, embers: g.embers }) : `Your ${name} is at its best. ${g.n} copies: ${g.embers} embers instead.`;
  }
  for (const [t, paid] of spent) {
    const name = (TREASURES[t]?.name ?? '').replace(/^The /, '');
    out.push(`${paid.length === 1 ? 'Another copy' : `${paid.length} more copies`} of your ${name}: ${paid.reduce((a, b) => a + b, 0)} embers instead.`);
  }
  return out;
}

type Bag = Pick<HeroProfile, 'inventory' | 'equipped'>;

/** Whether `it` carries `rule`. */
function carries(it: Item, rule: TreasureDef['rule']): boolean {
  return 'mythic' in rule ? it.mythic === rule.mythic : 'weaponFx' in rule ? it.weaponFx === rule.weaponFx : it.set === rule.set;
}

/** A copy is better if it is rarer, or as rare with a higher item level. */
function betterCopy(a: Item, b: Item): boolean {
  const ra = RARITIES.indexOf(a.rarity);
  const rb = RARITIES.indexOf(b.rarity);
  return ra > rb || (ra === rb && a.ilvl > b.ilvl);
}

/** Wears the best bag piece for `slot` (by the hero's own score) when nothing is worn there. */
function fillSlot(bag: Bag & Partial<Wearer>, slot: Slot): void {
  if (bag.equipped[slot]) return;
  const worn = new Set(Object.values(bag.equipped));
  const best = bag.inventory.filter((i) => i.slot === slot && !worn.has(i.id)).sort((x, y) => heroScore(bag, y) - heroScore(bag, x))[0];
  if (best) bag.equipped[slot] = best.id;
}

/**
 * Batch L step L2b (loot-chase.md section 9): the copy's stats set to `held`'s item level (main stat by the level's
 * formula, the rest scaled as an Upgrade scales them), when they beat `held`'s by TREASURE_ROLL.min or more and the copy
 * is as rare (as many bonus stats); otherwise undefined. Past the caps every slot is Epic or better and each place has
 * 2-3 Treasures a class, so copies of rank-3 Treasures are most of what a chest holds: a better roll keeps them worth
 * finding (best in slot is the best roll, not only the rarest piece).
 *
 * Batch 16 step 5zzzo: judged for the hero who holds it: crit past 100% counts for nothing on either side (critRoom).
 * Counted in full, 42-49% of the copies it took were weaker for two of the Key saves (tools/rollworth.ts,
 * docs/design/loot-chase.md section 32).
 *
 * Batch 16 step 5zzzzzg: and only when it lowers nothing (mergedStats, onlyRises).
 */
export function betterRoll(copy: Item, held: Item, hero: Partial<Wearer>): { stats: Item['stats']; gain: number; moves: StatMove[] } | undefined {
  if (RARITY[copy.rarity].bonusStats < RARITY[held.rarity].bonusStats || copy.slot !== held.slot) return undefined;
  const room = critRoom(hero, held);
  const stats = mergedStats(held, copy, held.ilvl, room);
  const before = statScore(held.stats, room);
  const after = statScore(stats, room);
  if (before <= 0 || after < before * (1 + TREASURE_ROLL.min)) return undefined;
  const moves = rollMoves(held.stats, stats, room);
  return onlyRises(moves) ? { stats, gain: Math.round((after / before - 1) * 100), moves } : undefined;
}

/** `it`'s stats at another item level: the main stat by the level's formula, the rest scaled as an Upgrade scales them. */
export function statsAt(it: Item, ilvl: number): Item['stats'] {
  const ratio = (ilvl + 5) / (it.ilvl + 5);
  const main = SLOT_MAIN[it.slot];
  return it.stats.map((s, k) => ({
    stat: s.stat,
    // Batch L step L3: a strong ring copy (a chest's ring) keeps its RING.stats share on the main stat too.
    value: k === 0 && s.stat === main ? round1(STATS[main].perLevel * (ilvl + 5) * 1.6 * (it.strong ? RING.stats : 1)) : round1(s.value * ratio),
  }));
}

/**
 * Batch 16 step 5zzzzzg: a held Treasure's stats once a copy is put into it, at item level `ilvl` (never under the held
 * one's). The copy's own roll when it scores higher and lowers nothing `held` gave (or `free`: the run already wore the
 * copy). Otherwise the held roll at that level, with the bonus stats a rarer copy brings on top, and a strong ring's
 * share when the copy is one. So a copy never lowers a stat of the piece it raises.
 */
function mergedStats(held: Item, copy: Item, ilvl: number, room: number, free = false): Item['stats'] {
  const stronger = !!copy.strong && !held.strong;
  const own = statsAt(held, ilvl).map((s) => ({ stat: s.stat, value: stronger ? round1(s.value * RING.stats) : s.value }));
  const theirs = statsAt(copy, ilvl);
  const extra = Math.max(0, RARITY[copy.rarity].bonusStats - RARITY[held.rarity].bonusStats);
  own.push(...theirs.filter((s) => !own.some((o) => o.stat === s.stat)).slice(0, extra));
  if (copy.slot !== held.slot || (held.strong && !copy.strong)) return own;
  return statScore(theirs, room) > statScore(own, room) && (free || onlyRises(rollMoves(held.stats, theirs, room))) ? theirs : own;
}

/** What critRoom reads of a hero. */
type Wearer = Pick<HeroProfile, 'cls' | 'passives' | 'inventory' | 'equipped'>;

/** How many points of crit `it` can add for this hero before every hit crits: 100% less what everything else gives. */
export function critRoom(hero: Partial<Wearer>, it: Item): number {
  return critRoomIn(hero, it.slot, it.id);
}

/** critRoom for any piece in `slot` (`id`: a piece left out of the count wherever it is worn). */
function critRoomIn(hero: Partial<Wearer>, slot: Slot, id?: string): number {
  let have = 100 * (BASE_CRIT + treeCritOf(hero.cls ?? 'emberwright', hero.passives ?? {}));
  for (const [sl, wornId] of Object.entries(hero.equipped ?? {})) {
    if (sl === slot || wornId === id) continue;
    for (const s of hero.inventory?.find((i) => i.id === wornId)?.stats ?? []) if (s.stat === 'crit') have += s.value;
  }
  return Math.max(0, 100 - have);
}

/** The points of crit in `stats` past `room`, which do nothing. */
function wastedCrit(stats: Item['stats'], room: number): number {
  return Math.max(0, stats.reduce((a, s) => a + (s.stat === 'crit' ? s.value : 0), 0) - room);
}

/** Item score of the crit in `stats` past `room`. */
function wastedScore(stats: Item['stats'], room: number): number {
  return wastedCrit(stats, room) * STAT_SCORE.crit;
}

/**
 * itemScore for the hero who wears `it`: crit past 100% counts for nothing. What every "is it better" is judged by: Equip
 * best, the end screen, the chest, the run's own pick-ups, and whether a worn Treasure went up.
 */
export function heroScore(hero: Partial<Wearer>, it: Item): number {
  return itemScore(it) + weaponEdge(hero, it) - wastedScore(it.stats, critRoom(hero, it));
}

/**
 * Batch 16 step 5zzzw (Equip best took off a rank 3 Stoker's Last Tongs for a rank 1 Burning Glass, which won 55 delves
 * to its 72): what a weapon's effect is worth to this hero past what itemScore counts for it. Measured with
 * tools/weaponworth.ts (docs/design/loot-chase.md section 34): Banked Flame scores as the Power, and Warding Sweep as
 * the Vitality, that does as much. The other eight did too little to tell from no effect, so they keep itemScore's
 * number. Never below 0. Read off the hero's other gear, so two weapons are always judged for the same hero.
 */
function weaponEdge(hero: Partial<Wearer>, it: Item): number {
  if (it.weaponFx !== 'bankedFlame' && it.weaponFx !== 'wardingSweep') return 0;
  const cls: ClassId = hero.cls ?? 'emberwright';
  if (WEAPON_FX[it.weaponFx].cls !== cls) return 0;
  const rest = Object.entries(hero.equipped ?? {}).filter(([slot]) => slot !== it.slot)
    .map(([, id]) => hero.inventory?.find((i) => i.id === id)).filter((i): i is Item => !!i);
  const lo = loadoutFrom(hero.passives ?? {}, rest);
  const v = treasureValue(it.weaponFx, it.treasure ? it.rank : 1);
  const worth = it.weaponFx === 'bankedFlame'
    ? FX_WORTH.bankedShare * (v - 1) * lo.dmgMult * 100 * STAT_SCORE.power
    : FX_WORTH.wardHp * v * (CLASSES[cls].baseHp + lo.maxHpBonus) * STAT_SCORE.vitality;
  return Math.max(0, worth - (it.treasure ? treasureScore(it) : 0));
}

/**
 * weaponEdge's measured rates (tools/weaponworth.ts). bankedShare: the damage Banked Flame adds, per 1.0 of its number
 * past x1 (x2.5 about 14%, x3.75 about 26%). wardHp: the max health Warding Sweep is worth, per 1.0 of its number (a
 * 1.5% shield about 60%).
 */
const FX_WORTH = { bankedShare: 0.094, wardHp: 40 };

/** Item score of the stats alone, with crit past `room` left out. */
function statScore(stats: Item['stats'], room: number): number {
  return stats.reduce((a, s) => a + s.value * STAT_SCORE[s.stat], 0) - wastedScore(stats, room);
}

/** What changes between two rolls for a hero with `room` for crit (crit that does nothing is not a change). */
function rollMoves(from: Item['stats'], to: Item['stats'], room: number): StatMove[] {
  const of = (stats: Item['stats'], stat: Stat) => {
    const v = stats.reduce((a, s) => a + (s.stat === stat ? s.value : 0), 0);
    return stat === 'crit' ? Math.min(v, room) : v;
  };
  return sortMoves((Object.keys(STATS) as Stat[]).map((stat) => ({ stat, by: round1(of(to, stat) - of(from, stat)) })));
}

/** A copy of an item with its own stats list, for trials that must not touch the hero's bags. */
function cloneItem(it: Item): Item {
  return { ...it, stats: it.stats.map((x) => ({ ...x })) };
}

/**
 * The held Treasure takes a better copy's rarity and item level, and its stats as mergedStats has them: nothing it gave
 * goes down (batch 16 step 5zzzzzg). Until then a rarer copy brought its own stats and item level whatever they lowered,
 * and could move the worn piece to another slot, over what was worn there. `copyWorn`: the run wore the copy.
 */
function takeCopy(bag: Bag & Partial<Wearer>, held: Item, copy: Item, copyWorn: boolean): void {
  const worn = bag.equipped[held.slot] === held.id;
  if (!worn && copy.slot !== held.slot) {
    // A spare one has nothing to lose: it becomes the copy, slot and all.
    held.stats = copy.stats.map((x) => ({ ...x }));
    held.ilvl = copy.ilvl;
    held.slot = copy.slot;
  } else {
    const ilvl = Math.max(held.ilvl, copy.ilvl);
    held.stats = mergedStats(held, copy, ilvl, critRoom(bag, held), copyWorn);
    held.ilvl = ilvl;
  }
  held.rarity = copy.rarity;
  // Batch L step L3: a strong ring copy makes the held one strong (the Forge then keeps the share).
  if (copy.strong) held.strong = true;
}

/**
 * Rule 3, at the end of a run: a Treasure copy in `fresh` (this run's new items, already in the bags) whose Treasure the
 * hero already holds never stays in the bags. The held one goes up a rank (up to 3); a copy of a rank-3 one breaks down
 * for its rarity's salvage embers instead. Either way, a better copy gives the held one its rarity, item level and stats,
 * so a rarer drop is never wasted. A copy the run wore is swapped for the held one.
 */
export function rankUpTreasures(hero: HeroProfile, fresh: Item[]): TreasureNote[] {
  const freshIds = new Set(fresh.map((i) => i.id));
  const held = new Map<TreasureId, Item>();
  for (const it of hero.inventory) if (it.treasure && !freshIds.has(it.id) && !held.has(it.treasure)) held.set(it.treasure, it);
  const notes: TreasureNote[] = [];
  for (const copy of fresh) {
    if (!copy.treasure || !hero.inventory.includes(copy)) continue;
    const h = held.get(copy.treasure);
    if (!h) {
      held.set(copy.treasure, copy);
      continue;
    }
    const worn = hero.equipped[copy.slot] === copy.id;
    hero.inventory.splice(hero.inventory.indexOf(copy), 1);
    if (worn) delete hero.equipped[copy.slot];
    let note: TreasureNote;
    // Batch L step L2b: a copy no rarer and no higher than the held one can still give it a better roll (betterRoll).
    const roll = betterCopy(copy, h) ? undefined : betterRoll(copy, h, hero);
    if ((h.rank ?? 1) >= TREASURE_MAX_RANK) {
      note = { treasure: copy.treasure, rank: TREASURE_MAX_RANK };
      if (!roll) {
        const embers = RARITY[copy.rarity].salvage;
        hero.embers += embers;
        note.embers = embers;
      }
    } else {
      h.rank = (h.rank ?? 1) + 1;
      note = { treasure: copy.treasure, rank: h.rank };
    }
    notes.push(note);
    if (roll) {
      h.stats = roll.stats;
      if (copy.strong) h.strong = true;
      note.roll = roll.gain;
      note.moves = roll.moves;
    } else if (betterCopy(copy, h)) {
      const from = h.ilvl, stats = h.stats, rarity = h.rarity;
      const room = critRoom(hero, h);
      takeCopy(hero, h, copy, worn);
      if (h.ilvl > from) note.ilvl = [from, h.ilvl];
      if (h.rarity !== rarity) note.rarity = [rarity, h.rarity];
      if (h.ilvl >= from) note.moves = rollMoves(stats, h.stats, room);
    }
    if (worn) {
      // The held one goes on in the copy's place, but never over another slot's piece (a spare one worn in another slot).
      if (h.slot === copy.slot) hero.equipped[h.slot] = h.id;
      else fillSlot(hero, copy.slot);
    }
  }
  return notes;
}

/**
 * The converter (treasures.md "Old saves"), for every rule whose place has Treasures. Safe on every load: it only
 * touches items that carry such a rule without being its Treasure. With no Treasure held yet, the best carrier (worn
 * first, then rarity, then item level) becomes the Treasure, keeping its id, slot, rarity, item level and stats, at
 * rank = copies (a set: pieces - 1, at least 1), up to 3. Any other carrier loses that rule and stays a plain item
 * with the same stats (a held Treasure goes up a rank for each). Plain Epic+ pieces with no rule are left alone.
 */
export function convertBag(bag: Bag): void {
  const worn = new Set(Object.values(bag.equipped));
  for (const t of Object.values(TREASURES)) {
    const found = bag.inventory.filter((it) => !it.treasure && carries(it, t.rule));
    if (!found.length) continue;
    let held = bag.inventory.find((it) => it.treasure === t.id);
    let rest = found;
    if (held) held.rank = Math.min(TREASURE_MAX_RANK, (held.rank ?? 1) + found.length);
    else {
      found.sort((a, b) => Number(worn.has(b.id)) - Number(worn.has(a.id)) || RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity) || b.ilvl - a.ilvl);
      held = found[0];
      rest = found.slice(1);
      const n = 'set' in t.rule ? Math.max(1, found.length - 1) : found.length;
      held.treasure = t.id;
      held.rank = Math.min(TREASURE_MAX_RANK, n);
      held.name = t.name;
    }
    for (const it of rest) {
      if ('mythic' in t.rule) delete it.mythic;
      else if ('weaponFx' in t.rule) delete it.weaponFx;
      else delete it.set;
    }
  }
}

/** Converts the playing character's bags and every roster character's (safe on every load). */
export function toTreasures(h: HeroProfile): HeroProfile {
  if (Array.isArray(h.inventory)) convertBag({ inventory: h.inventory, equipped: h.equipped ?? (h.equipped = {}) });
  for (const c of Object.values(h.roster ?? {})) if (c && Array.isArray(c.inventory)) convertBag({ inventory: c.inventory, equipped: c.equipped ?? (c.equipped = {}) });
  return h;
}

/** 26 Nov: "Fine" items became Uncommon. Renames them in the save and every roster character's bags (safe on every load). */
export function renameRarities(h: HeroProfile): void {
  const bags = [h.inventory, ...Object.values(h.roster ?? {}).map((c) => c?.inventory)];
  for (const bag of bags) for (const it of bag ?? []) it.rarity = fixRarity(it.rarity);
}

/**
 * Item score a point of each stat adds. Measured with tools/statworth.ts (batch 16 step 5zzze): a point of move speed
 * wins about as many delves as two did at its old 1.4, and pickup range wins no delves (it only brings loot bags
 * in from farther off, step 5zzzf), so it scores 0. docs/design/loot-chase.md sections 27 and 28.
 */
export const STAT_SCORE: Record<Stat, number> = { power: 1.6, vitality: 0.35, haste: 2.2, crit: 2.4, swiftness: 2.8, reach: 0 };

/** Gear score an item's effect adds: a Mythic's, and a Treasure's at rank 1. */
export const EFFECT_SCORE = 25;

/**
 * A rough single-number strength used to compare items. Ruling (30 Nov, playtest panel: a rank 2 Legendary Treasure
 * showed -7 against an old Mythic): every Treasure scores its effect like a Mythic, EFFECT_SCORE at rank 1, and its
 * ranks raise that like they raise the main number (x1.25, x1.5). A Mythic Treasure at rank 1 scores what it did.
 */
export function itemScore(it: Item): number {
  const w = STAT_SCORE;
  // Batch L step L3: a ring's named effect scores like a Mythic's (a Mythic ring carries both). What it is
  // worth to one hero is effectScore (batch 16 step 5zzy).
  const effect = (it.treasure ? treasureScore(it) : it.mythic ? EFFECT_SCORE : 0) + (it.ringFx ? EFFECT_SCORE : 0);
  // Batch L step L4: an amulet's skill buff scores by its percent, so a better buff (a Temper reroll) reads as an upgrade.
  const buff = (amuletBuff(it)?.pct ?? 0) * AMULET.scorePerPct;
  return it.stats.reduce((a, s) => a + s.value * w[s.stat], 0) + effect + buff;
}

/** What itemScore counts for a Treasure's effect at its rank. */
function treasureScore(it: Item): number {
  return EFFECT_SCORE * (1 + 0.25 * (Math.max(1, Math.min(TREASURE_MAX_RANK, it.rank ?? 1)) - 1));
}

/** Crit chance every hero starts with (sim/world.ts critChance). */
export const BASE_CRIT = 0.05;
/** A crit's multiplier with no keystone (sim/world.ts damageEnemy). */
const CRIT_MULT = 2;
/** Crit chance per point, by node (sim/world.ts critChance). */
const CRIT_NODES: { id: TreeNodeId; step: number }[] = [
  { id: 'whet', step: TREE.whetCrit },
  { id: 'spark', step: TREE.sparkCrit },
  { id: 'dazzle', step: TREE.dazzleCrit },
];
/** Keystones that raise a crit's multiplier (sim/world.ts damageEnemy). */
const CRIT_KEYS: { id: TreeNodeId; step: number }[] = [
  { id: 'glint', step: TREE.glintCrit },
  { id: 'noonday', step: TREE.noondayCrit },
];

/** Crit chance a class's tree points give (a share, 0.1 = 10%). */
export function treeCritOf(cls: ClassId, passives: HeroProfile['passives']): number {
  return CRIT_NODES.reduce((a, n) => a + (TREE_NODES[n.id]?.cls === cls ? n.step * (passives[n.id] ?? 0) : 0), 0);
}

/** The crit multiplier this hero's tree gives (2, or 2.2 with Glint or Noonday). */
export function critMult(h: Pick<HeroProfile, 'passives'>): number {
  return CRIT_MULT + CRIT_KEYS.reduce((a, k) => a + k.step * (h.passives[k.id] ?? 0), 0);
}

/** Max health from gear and talents, and damage (power, attack speed and crit up to 100% together), wearing `items`. */
export function gearPower(h: Pick<HeroProfile, 'cls' | 'passives'>, items: Item[]): { hp: number; dmg: number } {
  const l = loadoutFrom(h.passives, items);
  const crit = Math.min(1, BASE_CRIT + treeCritOf(h.cls ?? 'emberwright', h.passives) + l.critBonus);
  return { hp: l.maxHpBonus, dmg: l.dmgMult * l.hasteMult * (1 + crit * (critMult(h) - 1)) };
}

/** Batch 16 step 5zzzzzg: what going from `before` to `after` costs: whole points of max health and percent of damage (0 when it costs none). */
export function swapCost(h: Pick<HeroProfile, 'cls' | 'passives'>, before: Item[], after: Item[]): { hp: number; dmg: number } {
  const a = gearPower(h, before), b = gearPower(h, after);
  return { hp: Math.max(0, Math.round(a.hp - b.hp)), dmg: Math.max(0, round1((1 - b.dmg / a.dmg) * 100)) };
}

/** The words for what wearing something changes: what goes up, then what goes down, each "+9 health" or "-6.1% firepower". */
export interface WearMoves { up: string[]; down: string[]; trade: boolean; /** All it takes is an effect, for another. */ swapOnly?: boolean }

/** How wearMoves starts the words for an effect that comes off: "loses Splitting Cinders". */
export const LOSES = 'loses ';

/** What wearMoves says when a piece brings an effect, beside a fall, an effect it takes off, or no number at all. */
const NEW_EFFECT = 'a new effect';
/**
 * Batch 20 step 3 (veteran: "-3.6% damage" over a ring whose card has more damage than the worn one): the word for power,
 * attack speed and crit together. "Damage" is one stat, how hard each hit lands (STATS.power), and nothing else.
 */
export const ALL_DAMAGE = 'firepower';
/** ALL_DAMAGE on a tap, where there is room for it. */
export const ALL_DAMAGE_TIP = 'Firepower: your damage per hit, attack speed and crits, together.';

/**
 * Batch 16 step 5zzzzzm (5zzzzzl panel: "Better than your worn ring: iLvl 5 to 9, but -17 health" named the cost and never
 * the gain, and the bag gave another damage number for the same helm): what putting `items` on, all together, changes for
 * this hero. The one answer for the chest, the item card, Equip best and the end screens: whole points of max health,
 * percent of firepower (gearPower: power, attack speed and crit together) and points of move speed. An effect is said
 * when it is what the hero gets for a fall, or for no number at all; one that comes off is named (step 3 of batch 20).
 * `trade`: it takes health, damage, move speed or an effect for what it gives, so it is never called better. Any fall it
 * says makes it one, however small (step 5zzzzzs: "Better than yours: ... -1.0% firepower").
 */
export function wearMoves(hero: HeroProfile, items: readonly Item[]): WearMoves {
  const before = equippedItems(hero);
  const worn = items.reduce((h, it) => equipPreview(h, it).hero, hero);
  const after = equippedItems(worn);
  const a = gearPower(hero, before), b = gearPower(hero, after);
  const hp = Math.round(b.hp - a.hp), dmg = round1((b.dmg / a.dmg - 1) * 100);
  const speed = round1((loadoutFrom(hero.passives, after).speedMult - loadoutFrom(hero.passives, before).speedMult) * 100);
  const swaps = items.map((it) => ({ on: after.find((i) => i.id === it.id), off: before.find((i) => i.slot === it.slot) }));
  const gets = swaps.some(({ on, off }) => on && effectsLost(off ?? { ...on, ringFx: undefined, weaponFx: undefined, mythic: undefined, treasure: undefined }, on).length > 0);
  const lost = swaps.flatMap(({ on, off }) => (on && off ? effectsLost(on, off, true) : []));
  const loses = lost.length > 0;
  const said = [{ v: hp, text: `${Math.abs(hp)} health` }, { v: dmg, text: `${Math.abs(dmg).toFixed(1)}% ${ALL_DAMAGE}` }, { v: speed, text: `${Math.abs(speed).toFixed(1)}% move speed` }];
  const up = said.filter((m) => m.v > 0).map((m) => `+${m.text}`), down = said.filter((m) => m.v < 0).map((m) => `-${m.text}`);
  const led = swaps.some(({ on, off }) => on && off && effectLed(hero, on, off));
  const numbersFall = down.length > 0;
  if (gets && loses) up.push(led ? 'a stronger effect' : NEW_EFFECT);
  else if (gets && (numbersFall || !up.length)) up.push(NEW_EFFECT);
  else if (!up.length && lootGain(hero, items) > 0) up.push('a stronger effect');
  if (loses) down.push(`${LOSES}${lost.join(' and ')}`);
  return { up, down, trade: loses || numbersFall, ...(gets && loses && !numbersFall ? { swapOnly: true } : {}) };
}

/** wearMoves as one line, gains first: "+9 health, +4.6% move speed, -6.1% firepower". */
export function wearWords(hero: HeroProfile, items: readonly Item[]): string {
  const m = wearMoves(hero, items);
  return [...m.up, ...m.down].join(', ');
}

/** One piece's answer in the Bags: `kind` colours it, `word` leads it, `parts` are the numbers after it. */
export interface WearVerdict { kind: 'better' | 'trade' | 'worse' | 'same'; word: string; parts: string[] }

/**
 * Batch 16 step 5zzzzzo (5zzzzzl panel: bag pieces were pictures without names or a verdict): what a piece in the bag is to
 * this hero, in one line, the same on its row and on its card. Better: Equip best would put it on alone (freeUpgrades). A
 * trade: as strong a pick (lootUpgrades), but it takes something, so only its own card puts it on. Weaker or a poor trade:
 * neither. Numbers are wearMoves'.
 */
export function wearVerdict(hero: HeroProfile, it: Item): WearVerdict {
  const m = wearMoves(hero, [it]);
  const say = (kind: WearVerdict['kind'], word: string, parts: string[]): WearVerdict => ({ kind, word, parts });
  if (!equippedItems(hero).some((i) => i.slot === it.slot)) return say('better', 'Fills an empty slot', m.up);
  if (lootUpgrades(hero, [it]).length) return m.trade ? say('trade', 'A trade', [...m.up, ...m.down]) : say('better', 'Better', [...m.up, ...m.down]);
  // Batch 19 step 6: a piece made to match the worn one, and as strong within RIVAL.near, is a choice between two good ones.
  if (it.rival && m.trade && m.up.length && matches(hero, it)) return say('trade', 'A trade', [...m.up, ...m.down]);
  // Nothing falls but the piece isn't an upgrade: the effect it takes off is worth more to this hero than the one it brings.
  if (m.swapOnly && !m.up.includes(NEW_EFFECT)) return say('same', 'No better than yours', [...m.up, ...m.down]);
  if (m.swapOnly) return say('worse', 'A poor trade', [...m.up.filter((t) => t !== NEW_EFFECT), 'a weaker effect', ...m.down]);
  if (!m.down.length) return say('same', 'No better than yours', m.up);
  return m.up.length ? say('worse', 'A poor trade', [...m.up, ...m.down]) : say('worse', 'Weaker', m.down);
}

/** Whether `it`, as worn, scores within RIVAL.near of the piece worn in its slot and costs no ring effect worth more. */
export function matches(hero: HeroProfile, it: Item): boolean {
  const cur = equippedItems(hero).find((i) => i.slot === it.slot), as = asWorn(hero, it);
  return !!cur && heroScore(hero, as) >= heroScore(hero, cur) * (1 - RIVAL.near) && !losesEffect(hero, as);
}

/** How much more `items` score than what they replace, as worn (heroScore). */
function lootGain(hero: HeroProfile, items: readonly Item[]): number {
  return items.reduce((n, it) => {
    const cur = equippedItems(hero).find((i) => i.slot === it.slot);
    return n + heroScore(hero, asWorn(hero, it)) - (cur ? heroScore(hero, cur) : 0);
  }, 0);
}

/**
 * Batch 16 step 5zzy (5zzw panel: Equip best took Hot Rim off a hero who always crits, for a ring whose effect does
 * far less): what a ring's effect is worth to this hero, in item score. Damage effects score as the Power that
 * would add the same damage, the two that keep you alive as the Vitality that would add the same health, so a Hot Rim
 * is worth little to a hero who seldom crits and a lot to one who always does. Counts `it` as worn. Backstab's sure
 * crits and burns that can't crit are left out.
 */
export function effectScore(hero: HeroProfile, it: Item): number {
  if (!it.ringFx) return 0;
  const cls: ClassId = hero.cls ?? 'emberwright';
  const lo = loadoutFrom(hero.passives, [...equippedItems(hero).filter((i) => i.slot !== it.slot), it]);
  const v = ringFxValue(it.ringFx, it.rarity);
  const hp = CLASSES[cls].baseHp + lo.maxHpBonus;
  const damage = (share: number) => share * lo.dmgMult * 100 * STAT_SCORE.power;
  switch (it.ringFx) {
    case 'hotRim': {
      const crit = Math.min(1, BASE_CRIT + lo.critBonus + treeCritOf(cls, hero.passives));
      return damage((crit * v) / (1 + crit * (critMult(hero) - 1)));
    }
    case 'firstScore': return damage(RING.freshShare * v);
    case 'thickGlaze': return RING.lowAt * hp * (1 / (1 - v) - 1) * STAT_SCORE.vitality;
    case 'secondFiring': return RING.mendKills * v * hp * STAT_SCORE.vitality;
  }
}

/**
 * Whether wearing `it` would cost this hero a ring effect worth more than what it brings: it only scores higher
 * (heroScore) because every effect counts as the same EFFECT_SCORE there, and with each counted by what it does for this
 * hero (effectScore) the worn ring is ahead. Such a piece is never an upgrade: not for Equip best, the end screen, the
 * chest's verdict or a Key's aimed piece. The player can still put it on by hand; the compare line names the loss.
 *
 * It only holds a ring back, it never ranks rings by effectScore: tried first, that put on Hot Rim rings with no move
 * speed, which itemScore counts for too little, and the average bot won fewer Keys (docs/design/loot-chase.md section 24).
 */
export function losesEffect(hero: HeroProfile, it: Item): boolean {
  const cur = equippedItems(hero).find((i) => i.slot === it.slot);
  if (!cur?.ringFx || cur.id === it.id) return false;
  const byUse = (x: Item) => heroScore(hero, x) + (x.ringFx ? effectScore(hero, x) - EFFECT_SCORE : 0);
  return byUse(it) <= byUse(cur);
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

export interface BossReward {
  item: Item;
  embers: number;
}

/**
 * Reward for helping fell a world boss: one Epic (or better) item a little
 * above the hero's level, plus embers that grow with the damage dealt.
 * Deterministic for a boss id and hero state, so it can be re-checked.
 */
/**
 * One hero's share of a world boss (23 Dec 2026): deal this much and its Epic is yours, whoever else is playing, so the
 * boss is worth fighting with one player or thousands. The server sizes a boss at the same 250,000 a fighter
 * (spawn_world_boss). An early delve deals about 25,000 with its boss hits tripled, so about ten.
 */
export const BOSS_SHARE = 250_000;

/** Where a hero stands on the living world boss: still working on the share, ready to claim it, or paid. */
export function bossShare(hero: Pick<HeroProfile, 'bossPaid'>, boss: { id: number; my_damage: number }): 'open' | 'ready' | 'paid' {
  if (hero.bossPaid?.includes(boss.id)) return 'paid';
  return boss.my_damage >= BOSS_SHARE ? 'ready' : 'open';
}

/** The world boss rewards waiting on this hero: fallen bosses not paid yet, and the living one's when the share is done. */
export function bossRewards<T extends { boss_id: number }>(hero: Pick<HeroProfile, 'bossPaid'>, boss: { id: number; my_damage: number; unclaimed: T[] } | null | undefined): { fallen: T[]; share: boolean } {
  if (!boss) return { fallen: [], share: false };
  return { fallen: boss.unclaimed.filter((u) => !hero.bossPaid?.includes(u.boss_id)), share: bossShare(hero, boss) === 'ready' };
}

export function grantBossReward(hero: HeroProfile, bossId: number, damage: number): BossReward {
  const rng = new Rng((bossId * 2654435761) ^ hero.nextItemId);
  const item = rollDrop(rng, `i${hero.nextItemId}`, hero.level + 3, 2, 'epic', hero.cls ?? 'emberwright', MYTHIC_FROM_TIER, 'boss');
  hero.nextItemId++;
  hero.inventory.push(item);
  const embers = 50 + Math.floor(Math.max(0, damage) / 1000);
  if (!hero.bossPaid?.includes(bossId)) hero.bossPaid = [...(hero.bossPaid ?? []), bossId];
  hero.embers += embers;
  return { item, embers };
}

/** Which of two saves of the same hero has made more progress. */
export function newerHero(a: HeroProfile, b: HeroProfile): HeroProfile {
  // Batch 7 step 6: a save from a later epoch (wiped for launch) wins over any copy from before it.
  if ((a.epoch ?? 0) !== (b.epoch ?? 0)) return (a.epoch ?? 0) > (b.epoch ?? 0) ? a : b;
  // A reset is the player's choice: the copy made after more resets wins, whatever its progress.
  if ((a.resets ?? 0) !== (b.resets ?? 0)) return (a.resets ?? 0) > (b.resets ?? 0) ? a : b;
  const ta = totals(a);
  const tb = totals(b);
  if (ta.runs !== tb.runs) return ta.runs > tb.runs ? a : b;
  if (ta.levels !== tb.levels) return ta.levels > tb.levels ? a : b;
  if (ta.xp !== tb.xp) return ta.xp > tb.xp ? a : b;
  return a.nextItemId >= b.nextItemId ? a : b;
}

