/**
 * Relics (1.0 CP2; docs/design/checkpoint-2-grey-box.md item 7, roadmap "Potions, in-run quests: cut; one Relic per
 * run"). After the door guard falls, each hero picks 1 of 2 Relics: one thing of the Court's, carried for the rest of
 * the delve (world.md, "Relics"). Each bends one rule and has a cost, never a plain stat. They replace the potions and
 * the in-run quests, which are gone. The first delve has none (unlock-curve.md: Relics from the second delve).
 *
 * Names: plain kiln and pottery words in the world's voice (world.md). Searched 27 Nov 2026 against World of Warcraft
 * and Azeroth Survivors with no match for the exact names; "firebricks" is a generic material in other games. They
 * are Steve's to veto (design brief, 1.0 queue).
 *
 * CP4 (vision.md section 9, "about 12 at launch"; pillar: replay value, the run gets a theme): eight more. The pick comes
 * after the door guard, so a Relic only plays in the boss fight (and Deep Pocket on the way home): each one changes how
 * that fight is fought, never just a number. Names searched 29 Nov 2026 exact-phrase on warcraft.wiki.gg and wowpedia
 * (no match; "Hot Spot" was dropped: a WoW quest object), against the Slay the Spire relic list and wowsurvivors.com.
 */
import type { TalentId } from './emberwright';

export type RelicId =
  | 'spareWick' | 'looseLid' | 'fireBrick' | 'slipGlaze'
  | 'warmingPan' | 'deepPocket' | 'wetRag' | 'sandGlass' | 'thinWall' | 'wetClay' | 'kilnWash' | 'crackleJar';

export interface RelicDef {
  id: RelicId;
  name: string;
  /** One line on the card: the rule it bends, then its cost. */
  text: string;
  /** Offered only in solo-style dungeons (in a group dungeon the party picks you up instead). */
  soloOnly?: boolean;
  /** Offered only where the boss has a Boil-over clock (World.boilAfter); a raid boss ends on its hard enrage instead. */
  needsBoil?: boolean;
}

export const RELICS: Record<RelicId, RelicDef> = {
  spareWick: { id: 'spareWick', name: 'Spare Wick', text: 'The first blow that would fell you leaves you at a quarter of your health. Your health is 15% lower.', soloOnly: true },
  looseLid: { id: 'looseLid', name: 'Loose Lid', text: 'The boss comes in with 20% less health, but starts hitting harder 30 s sooner.', needsBoil: true },
  fireBrick: { id: 'fireBrick', name: 'Fire Brick', text: 'Standing still, you take 30% less damage. Moving, you take 15% more.' },
  slipGlaze: { id: 'slipGlaze', name: 'Slip Glaze', text: 'Your dodge roll comes back twice as fast, but each roll costs 4% of your health.' },
  warmingPan: { id: 'warmingPan', name: 'Warming Pan', text: 'Your hits mend you for 4% of the damage they deal. All other healing on you is halved.' },
  deepPocket: { id: 'deepPocket', name: 'Deep Pocket', text: 'Win, and your fights pay 50% more embers. Fall, and they pay none.' },
  wetRag: { id: 'wetRag', name: 'Wet Rag', text: 'Your blue skill, the one that stops casts, comes back twice as fast. Your other skills come back 15% slower.' },
  sandGlass: { id: 'sandGlass', name: 'Sand Glass', text: 'The boss starts hitting harder 30 s later, but its hits on you are 15% stronger until then.', needsBoil: true },
  thinWall: { id: 'thinWall', name: 'Thin Wall', text: 'Below half health, you hit 30% harder. Above half, you hit 10% softer.' },
  wetClay: { id: 'wetClay', name: 'Wet Clay', text: 'Your hits slow foes for 2 s. You move 10% slower.' },
  kilnWash: { id: 'kilnWash', name: 'Kiln Wash', text: 'Every 8 s, a coat of wash turns one blow aside. Your health is 20% lower.' },
  crackleJar: { id: 'crackleJar', name: 'Crackle Jar', text: 'Your critical hits come half as often, but hit three times as hard.' },
};

export const RELIC_IDS = Object.keys(RELICS) as RelicId[];

/**
 * CP4 Blueprints step 4 (docs/design/blueprints.md): every hero starts with these four in the pick pool. The other
 * eight come only from Blueprints, in RELIC_BLUEPRINTS order, held by the account (HeroProfile.blueprints), so every
 * class offers them once found. The order puts the plainest first: one blow turned aside, then bigger crits, then the
 * rules that change how you fight, and last the two that only bend a boss clock or the trip home.
 */
export const STARTER_RELICS: RelicId[] = ['spareWick', 'looseLid', 'fireBrick', 'slipGlaze'];
export const RELIC_BLUEPRINTS: RelicId[] = ['kilnWash', 'crackleJar', 'warmingPan', 'wetRag', 'thinWall', 'wetClay', 'deepPocket', 'sandGlass'];

/** A Blueprint held by the account: a Spark (its class's draft) or a Relic (every class's Relic pick). */
export type BlueprintId = TalentId | RelicId;

export function isRelicBlueprint(id: string): id is RelicId {
  return (RELIC_BLUEPRINTS as string[]).includes(id);
}

/** The Relics a hero can be offered: the starting four plus the Relic Blueprints held (RELIC_IDS order). */
export function relicPool(held: readonly string[] = []): RelicId[] {
  return RELIC_IDS.filter((id) => STARTER_RELICS.includes(id) || held.includes(id));
}

/** Tuning (design, 27 Nov; measured in teams/design.md "Relics"). */
export const RELIC = {
  wickHp: 0.25,
  wickShield: 2,
  wickMaxHp: 0.85,
  lidHp: 0.8,
  lidSooner: 30,
  brickStill: 0.7,
  brickMoving: 1.15,
  /** World units a hero may drift in a tick and still count as standing still. */
  brickDrift: 0.5,
  glazeCd: 0.5,
  glazeCost: 0.04,
  /** Warming Pan: share of each hit's damage that mends the carrier; every other heal on them. */
  panLeech: 0.04,
  panHeal: 0.5,
  /** Deep Pocket: run embers on a win; a loss carries none. */
  pocketWin: 1.5,
  /** Wet Rag: the F slot's cooldown, and every other slot's. */
  ragF: 0.5,
  ragOther: 1.15,
  /** Sand Glass: seconds later the boss boils over; its hits on the carrier until then. */
  sandLater: 30,
  sandHit: 1.15,
  /** Thin Wall: the carrier's hits below / at or above half health. */
  wallLow: 1.3,
  wallHigh: 0.9,
  /** Wet Clay: the slow on a foe hit (bosses, elites and named foes take at most ALT_KIT.slowBig), its seconds, the carrier's speed. */
  claySlow: 0.25,
  clayTime: 2,
  claySpeed: 0.9,
  /** Kiln Wash: seconds between blows turned aside; the carrier's health. */
  washEvery: 8,
  washMaxHp: 0.8,
  /** Crackle Jar: crit chance, and what's added to the crit multiplier (2x becomes 3x). */
  jarChance: 0.5,
  jarMult: 1,
};

/** How many Relics a pick offers. */
export const RELIC_OFFER = 2;
