import type { TalentId } from './emberwright';
import type { HeroProfile } from '../hero';
import type { World, WorldOptions } from '../world';
import { DUNGEONS, type DungeonId } from './dungeon';

/**
 * Top ten step 14, Boss Rush (docs/design/top-ten.md idea 10, docs/design/boss-rush.md): the launch places' bosses back
 * to back, each at its place's unlock tier, a Spark pick and a heal between. A run is a chain of short Worlds, one per
 * boss ("legs"), each starting at the boss door (World.rush, like the opening's rematch). What a leg hands the next one
 * (Sparks taken, health, level) is a RushCarry. The sim never chains legs itself: the client (main.ts) and the tools do.
 */
export const RUSH_RUN = {
  /** In the order they come, the order the places open. The Hammerdeep's Iron Uncle is a party boss: see the doc. */
  places: ['kiln', 'foundry', 'glarewell', 'coldmarrow', 'wrackline'] as DungeonId[],
  /** It opens at the Court's First Seal (unlock-curve.md): Kiln tier 3 won, which opens tier 4. */
  openTier: 4,
  /** Sparks to pick at the first door (a normal delve reaches its boss at about this level). */
  doorLevels: 3,
  /** Sparks to pick between bosses. */
  legLevels: 1,
  /** Health back between bosses, as a share of max health (capped at full). */
  heal: 0.3,
  /** Each boss's health share in a Rush, on top of its place's (PLACE_HP): no Omens, and Sparks carried from boss to boss. */
  bossHp: 1,
  /** Embers paid per boss felled (a delve's boss pays 2 run embers, run-embers rule). */
  embersPerBoss: 2,
};

/** What one leg hands the next. */
export interface RushCarry {
  /** Sparks taken so far, by rank. */
  talents: Partial<Record<TalentId, number>>;
  /** Health at the end of the last leg, as a share of max health (before the heal). */
  hp: number;
  /** In-run level reached (one per Spark). */
  level: number;
  /** Seconds played so far, every leg added up. */
  time: number;
}

/** WorldOptions.rush: this leg's place in the chain and what it brings. */
export interface RushLeg {
  /** 0 for the first boss. */
  leg: number;
  /** Bosses in this Rush. */
  of: number;
  /** Absent on the first leg. */
  carry?: RushCarry;
}

/** Whether a hero with this highest unlocked tier may run the Rush. */
export function rushOpen(maxTier: number): boolean {
  return maxTier >= RUSH_RUN.openTier;
}

/** The places in a Rush for this hero: every launch place whose door is open (its unlock tier reached). */
export function rushPlaces(maxTier: number): DungeonId[] {
  return RUSH_RUN.places.filter((d) => DUNGEONS[d].unlockTier <= maxTier);
}

/**
 * Every leg's tier: the unlock tier of the Rush's last place (the Foundry's 4 at the First Seal, the Wrackline's 13 once
 * it opens). Each boss at its own unlock tier melted with the gear a hero has by then (Kiln Mother 11-41 s, Glass Heir
 * 14-21 s with Wrackline gear), so every boss meets you at the tier your gear is for.
 */
export function rushTier(places: DungeonId[]): number {
  return Math.max(1, ...places.map((d) => DUNGEONS[d].unlockTier));
}

/** The best-time slot for a Rush of `n` bosses (HeroProfile.rushBest). */
export function rushKey(n: number): string {
  return String(n);
}

/** A finished Rush, won or lost, as the client banks it. */
export interface RushDone {
  felled: number;
  of: number;
  /** Seconds, every leg added up. */
  time: number;
  /** Seconds per boss felled. */
  legs: number[];
}

/** What banking a Rush gave: embers, and the best time for a Rush this long (only a finished Rush sets one). */
export interface RushRewards {
  embers: number;
  best?: number;
  newBest: boolean;
}

/**
 * Banks a Rush: RUSH_RUN.embersPerBoss for each boss felled, and the best time per Rush length (whole tenths, a finished
 * Rush only). It moves no tier, Grit, win count or loot: a Rush is a side run, like a key run, and pays no items.
 */
export function applyRush(hero: HeroProfile, r: RushDone): RushRewards {
  const embers = RUSH_RUN.embersPerBoss * r.felled;
  hero.embers += embers;
  const k = rushKey(r.of);
  const before = hero.rushBest?.[k];
  const done = r.felled === r.of && r.of > 0;
  const newBest = done && (before === undefined || r.time < before);
  if (newBest) hero.rushBest = { ...(hero.rushBest ?? {}), [k]: Math.round(r.time * 10) / 10 };
  return { embers, ...(before !== undefined || newBest ? { best: hero.rushBest?.[k] } : {}), newBest };
}

/** The hero's side of a leg's options (gear, class, Blueprints, ...): main.ts and tools/bossrush.ts fill it. */
export type RushBase = Omit<WorldOptions, 'dungeon' | 'tier' | 'rush' | 'omens' | 'rules' | 'heat' | 'bossOmen' | 'worldBoss' | 'bounty' | 'keyLevel' | 'party' | 'partySize' | 'fillBots' | 'firstDelve' | 'rematch' | 'runsDone' | 'firstClear' | 'dares'>;

/**
 * One leg's options. Every leg at the Rush's tier (rushTier), on the map (the leg starts at its boss door), no Omens,
 * Heat, world boss or Grit; the tier's own rules stay (they are part of the tier). Each leg plays its own seed off the
 * Rush's, so the bosses' versions differ.
 */
export function rushOptions(base: RushBase, places: DungeonId[], leg: number, carry?: RushCarry): WorldOptions {
  return {
    ...base,
    seed: (base.seed + leg * 0x9e3779b1) >>> 0,
    dungeon: places[leg], tier: rushTier(places), halls: true, omens: [], grit: 0,
    rush: { leg, of: places.length, ...(carry ? { carry } : {}) },
  };
}

/** What a finished leg hands the next one: its Sparks, health share, level and the Rush's time so far. */
export function carryOf(w: World, before?: RushCarry): RushCarry {
  const p = w.player;
  return { talents: { ...w.summary().talents }, hp: p.maxHp > 0 ? Math.max(0, p.hp) / p.maxHp : 0, level: p.level, time: (before?.time ?? 0) + w.time };
}
