/**
 * Plain-language help for the long-press tooltips (phone) and hover titles (desktop).
 * Facts here are checked against the code they describe; keep them in step.
 */
import { TREE_KEYSTONE_POINTS } from './trees';

/**
 * Batch 14 fix 7f (all-8 panel, 18 Dec): one plain line the first time a hub or end-screen word shows (the fight's own
 * words are the coach's WORD_LINES in client/coach.ts). Words open to Steve's veto: docs/design/first-sight.md.
 */
export const FIRST_SIGHT = {
  /** Over the first loot rows a hero sees on an end screen. */
  // Batch 17 step 11f: it said "the higher, the stronger" over a worn Rare iLvl 4 that beat an Uncommon iLvl 6 (itemScore adds up the stats).
  ilvl: 'iLvl is item level: higher means bigger stats. A rarer piece has more stats, so it can beat a higher iLvl. Your gear score is the average iLvl of what you wear.',
  /** Lit under the first item a hero opens in the Bags (its Upgrade and Temper buttons). */
  forge: 'The numbers on the buttons are embers. Upgrade raises the item\'s iLvl. Temper swaps its weakest bonus stat for a random other one.',
  /** Batch 16 step 5zzzs: the same on a Rare or better amulet, whose Temper is its skill buff (the line above it says so), not a stat. */
  forgeAmulet: 'The numbers on the buttons are embers. Upgrade raises the item\'s iLvl.',
  /** Batch 15 step 13e: lit under the Bags' Equipped row the first time a hero opens the Bags (phones), until it closes. */
  bags: 'Gear score is the average iLvl of what you wear: the higher, the stronger.',
  /** Added to `bags` when a tile carries a set mark (the small icon in its bottom corner). */
  bagsSet: 'The small mark in a tile\'s corner is a set: wear 2 or 3 pieces of one set for its bonus. A set Treasure alone counts as 2, or 3 from rank 2.',
  /** On the Delve sheet's Difficulty row (no first-time gate: it is the row's own line). */
  tier: 'Tier is how hard a place is: higher tiers, tougher foes and better loot.',
  /**
   * Batch 16 step 5zk (veteran, min-maxer, 5zf panel: "Win at Key +22 here" with no Key explained): under the end
   * screen's Key chase line, the first time a hero sees it.
   */
  key: "A Key is a Delver's Key: a harder run of this place, from the Key chip under Difficulty. A win inside its par time raises it.",
};

/**
 * Batch 15 step 13e (panel 19 Dec, W2): the foe frame's job word ("CHARGER", "CASTER", "BRUTE") meant nothing to the
 * new player or the kid. The frame says what the foe does and the answer instead, from the per-place foe tables
 * (docs/design/kiln-foes.md and the others). The job stays the foe's `title` in the sim (tests and docs key on it).
 * Words open to Steve's veto: docs/design/first-sight.md.
 */
export const JOB_LINE: Record<string, string> = {
  Charger: 'Charges: step aside',
  Brute: 'Big hits: keep clear',
  Caster: 'Casts: Quench it mid-cast', // batch 16 step 5q (kid: "which blue bar?" when none was up)
  Spitter: 'Hits from afar: keep moving',
  Mender: 'Heals foes: break it first',
  Swarm: 'Comes in numbers',
  Bomber: 'Bursts: lead it away',
  Shielder: 'Shield in front: go round',
};
/** Batch 16 step 5q: the F button's tag. One verb for stopping a cast, the one every room banner uses ("Quench its
 *  Ground Pound"); the Emberwright's button is already named Quench, so its tag says what that does. */
export const quenchTag = (name: string): string => (name === 'Quench' ? 'Stops cast' : 'Quench');
/** A foe's frame line: its job's plain line, or its own title when that already says what to do ("Break it first"). */
export const jobLine = (title: string | undefined): string | undefined => (title ? JOB_LINE[title] ?? title : undefined);

export const HELP = {
  /** The hub's hero talents (PASSIVES in sim/hero.ts; points from pointsAvailable). */
  heroTalents:
    `Your talent tree is permanent. You get 1 point for each hero level after the first. Each branch's last talent opens at ${TREE_KEYSTONE_POINTS} points in that branch. Resetting is free.`,
  /** The level-up cards during a run (TALENTS in sim/content/emberwright.ts; World.rollDraft). */
  runTalents:
    'When you level up in a delve, catch 1 of 3 Sparks. Each draft offers one that changes how you play, until you take one. Sparks fade when the delve ends.',
  /** The run HUD's level badge (batch 14 fix 7b): the run's own level, not the hero's Lv, not a run count and not a floor;
   *  since batch 16 step 5a it says "Run Lv" over the number and fills with XP, and a tap shows this.
   *  Batch 16 step 5n (20 Dec panel): 4 lines on a phone was long (kid), and "each new level brings a Spark" read as
   *  "no Spark at level 2" when that level came mid-fight (co-op duo, veteran): the draft opens once the fight ends.
   *  Batch 16 step 5zx (5zv panel, 5 testers): "Starts at 1" was untrue once the entrance Sparks (KILN_RUN.startSparks,
   *  TWO_FIGHT_TUNE sparks) put a hero at Run Lv 2-3 before the first fight; "starts over" is true either way (and the
   *  draft's reset note says the same words, RUN_LEVEL_RESET). Under 140 characters (5n). */
  runLevel:
    'Run level: your level for this run only, not your hero\'s. Each level brings a Spark once the fight ends. Starts over each delve.',
  /** Under talent-card tooltips: damage figures are base numbers. */
  cardNumbers: 'Damage numbers on Sparks are before your damage bonuses from gear, Might and level.',
  /** Draft tip on the pick that reaches a plain Spark's last rank (MAXED_SPARK). */
  maxed: 'Last rank: this Spark is Maxed, and every Maxed Spark adds +5% damage for the rest of the delve.',
  /** One line that tells the two kinds apart, for the first time a player sees either. */
  bothKinds:
    'Hero talents stay with your hero for good. Sparks you catch in a delve last until the delve ends.',
};
