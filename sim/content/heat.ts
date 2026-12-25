/**
 * V4 variety (docs/design/variety.md): the Day's Heat, one gentle twist on a solo dungeon,
 * the same for everyone that day. V4 gave it to the Kiln at tiers 1 and 2; Phase 14 X1 gives
 * it to every solo dungeon at every tier, each from its own pool (HEAT_POOLS).
 * Pure: the client passes the day, the sim never reads the clock.
 */
import type { DungeonId } from './dungeon';

export type HeatId = 'stoneFloor' | 'ventFloor' | 'quickStudy' | 'richHaul' | 'thickSteam' | 'highSun' | 'brightCoal' | 'slackWater';

export interface HeatDef {
  id: HeatId;
  name: string;
  /** What it does, shown in the hub and the first fight's banner. */
  text: string;
  /** A few plain words for a short phone's one-line banner (13 Dec); `text` stays in the pause menu. */
  short: string;
}

export const HEATS: Record<HeatId, HeatDef> = {
  stoneFloor: { id: 'stoneFloor', name: 'Stone Floor', text: 'Every fight but the boss has stones that block the way.', short: 'Stones block the way.' },
  ventFloor: { id: 'ventFloor', name: 'Vent Floor', text: 'Every fight but the boss has vents that flare in turn.', short: 'Vents flare.' },
  quickStudy: { id: 'quickStudy', name: 'Quick Study', text: 'Your hero gains 25% more experience.', short: '+25% hero experience.' },
  richHaul: { id: 'richHaul', name: 'Rich Haul', text: 'Better odds of good loot (+20% luck).', short: 'Better loot.' },
  // Phase 14 X1: one Heat of each later solo dungeon's own, a give and a take on its signature mechanic.
  thickSteam: { id: 'thickSteam', name: 'Thick Steam', text: 'The Dowager\'s armor builds faster, and her steam vents heal you twice as much.', short: 'Faster armor, stronger vents.' },
  highSun: { id: 'highSun', name: 'High Sun', text: 'The Glare comes more often, and shadows reach farther.', short: 'More Glare, longer shade.' },
  brightCoal: { id: 'brightCoal', name: 'Bright Coal', text: 'Your coal shines wider, and burns down faster.', short: 'Wider light, faster burn.' },
  slackWater: { id: 'slackWater', name: 'Slack Water', text: 'Rafts drift slower, so they are easier to stay on.', short: 'Rafts drift slower.' },
};

export const HEAT_IDS = Object.keys(HEATS) as HeatId[];
/** The V4 Heats, shared by any dungeon whose floors fit them. */
export const SHARED_HEATS: HeatId[] = ['stoneFloor', 'ventFloor', 'quickStudy', 'richHaul'];

/** Heat tuning, kept here so balance changes are data changes. */
export const HEAT_TUNING = {
  /** Quick Study: hero experience at the end of the delve (applyRun). */
  quickStudyXp: 1.25,
  richHaulLuck: 1.2,
  /** Thick Steam (Foundry): Temper's timer and the vent heal per stack. */
  steamTemper: 0.75, steamHeal: 2,
  /** High Sun (Glarewell): the Glare's timers (trash and boss) and pillar shadow length. */
  sunGlare: 0.8, sunShadow: 1.25,
  /** Bright Coal (Coldmarrow): the coal's full light radius and its drain. */
  coalRadius: 1.25, coalDrain: 1.15,
  /** Slack Water (Wrackline): raft drift and the trash Ebb's timer (1: unchanged; 0.78 with the slower drift cost 15 of 160 at tier 13). */
  slackDrift: 0.6, slackTide: 1,
};

/**
 * Phase 14 X1: each solo dungeon's Heats. A floor Heat only goes where that floor is one of
 * the dungeon's layouts (LAYOUTS in sim/world.ts): the Glarewell has no stones, the Coldmarrow
 * no vents, and the Wrackline's rafts have no layouts at all. Group dungeons and raids have none.
 * The Kiln's pool is HEAT_IDS in its V4 order, so the Kiln's Heat on any day is unchanged.
 */
export const HEAT_POOLS: Partial<Record<DungeonId, HeatId[]>> = {
  kiln: ['stoneFloor', 'ventFloor', 'quickStudy', 'richHaul'],
  foundry: ['stoneFloor', 'ventFloor', 'quickStudy', 'richHaul', 'thickSteam'],
  glarewell: ['ventFloor', 'quickStudy', 'richHaul', 'highSun'],
  coldmarrow: ['stoneFloor', 'quickStudy', 'richHaul', 'brightCoal'],
  wrackline: ['quickStudy', 'richHaul', 'slackWater'],
};

/** Where the Day's Heat applies: every solo dungeon with a pool, at every tier (`tier` is kept for callers). */
export function heatApplies(dungeon: DungeonId, _tier?: number): boolean {
  return !!HEAT_POOLS[dungeon]?.length;
}

/** The old daily pick (V4 as first built, 22 Nov): a fixed pick from the day number (dayOf in bounty.ts). The game now rolls per delve (heatForRun); kept for tools and tests. */
export function heatFor(day: number, dungeon: DungeonId = 'kiln'): HeatId {
  const pool = HEAT_POOLS[dungeon] ?? SHARED_HEATS;
  let h = Math.imul((day | 0) ^ 0x3c6ef372, 0x9e3779b1) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  return pool[((h ^ (h >>> 13)) >>> 0) % pool.length];
}

/**
 * Variety V4 (12 Dec 2026, "Tonight in the Kiln"): the Heat rolls per delve, not per day. `runs` is the hero's delves so
 * far (Hero.runs), so the hub can show the next delve's Heat before it starts and co-op guests take the host's. The pool
 * is dealt like a shuffled deck, a new shuffle each time round, so two delves in a row in one place never share a Heat
 * and every Heat comes up once per round. Pure: no clock, no run rng.
 */
export function heatForRun(runs: number, dungeon: DungeonId = 'kiln'): HeatId {
  const pool = HEAT_POOLS[dungeon] ?? SHARED_HEATS;
  const n = pool.length, r = Math.max(0, runs | 0), round = Math.floor(r / n);
  const deck = heatDeck(pool, round, dungeon);
  // Each round's first card never repeats the last round's last card (pools hold 3 or more, so the last card stays put).
  if (round > 0 && deck[0] === heatDeck(pool, round - 1, dungeon)[n - 1]) [deck[0], deck[1]] = [deck[1], deck[0]];
  return deck[r % n];
}

/** One round of `pool`, shuffled by a hash of the round and the place (Fisher-Yates on an integer hash). */
function heatDeck(pool: HeatId[], round: number, dungeon: DungeonId): HeatId[] {
  const deck = [...pool];
  let h = 0x811c9dc5;
  for (let i = 0; i < dungeon.length; i++) h = Math.imul(h ^ dungeon.charCodeAt(i), 0x01000193) >>> 0;
  h = Math.imul(h ^ round ^ 0x5bd1e995, 0x9e3779b1) >>> 0;
  for (let i = deck.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
    const j = ((h ^ (h >>> 15)) >>> 0) % (i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/** Whether `heat` can be today's Heat in `dungeon` (the sim drops one that can't, such as Stone Floor in the Glarewell). */
export function heatFits(dungeon: DungeonId, heat: HeatId): boolean {
  return !!HEAT_POOLS[dungeon]?.includes(heat);
}
