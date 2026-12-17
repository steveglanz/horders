/**
 * Batch 10 step 2 (docs/design/free-part.md, "Checkpoint 7 build" item 1): the Court's First Seal in the game rules.
 *
 * The free part is tiers 1-6 in the five solo places, the Emberwright and the Cutwick, Quick Delve, Boss Rush, the Board,
 * the Weekly Cache, the Journal and the Forge, and joining a friend's party anywhere the host has open. Behind the Seal:
 * tier 7 and up, the party places and raids (hosting them, bots filling them), the other three classes, Delver's Keys
 * and Dares. Nothing a hero already has is ever taken: the Seal only says what can be started next.
 *
 * Every check goes through one function, `sealed(hero, thing)`, so no tier, place or class check grows its own rule.
 *
 * No feature switch (Steve's 25 Nov rule). Whether the Seal stands at all is one input, set by the client: true only
 * once the store answers with the `horders.seal` product (step 4), or with a QA tool (`?seal=1` in the client,
 * `SEAL=1` in tools). Until then `sealed()` is false for everything and the game plays exactly as before. The web build
 * never sets it (free-part.md "The web build": Steve's call).
 *
 * `hero.sealBroken` (sim/hero.ts) is an account field like the link code, not one of the per-class CHARACTER_KEYS: a
 * Seal broken on one class is broken for every class, kept by save.ts, a reset and the launch save wipe.
 */
import type { ClassId } from './emberwright';
import type { DungeonId } from './dungeon';

export const FREE_PART = {
  /** The last tier a free hero can start. A tier 6 win still opens tier 7 on the ladder (maxTier 7): it is sealed, not hidden. */
  lastTier: 6,
  /** The free classes (vision.md "Which melee class is free"): the Emberwright and the Cutwick (id duskblade). */
  classes: ['emberwright', 'duskblade'] as readonly ClassId[],
  /** The free places: the five solo places. No party place is free, so bots fill nothing for a free hero (botfill.ts). */
  places: ['kiln', 'foundry', 'glarewell', 'coldmarrow', 'wrackline'] as readonly DungeonId[],
} as const;

/** The product id on both stores (one non-consumable). The client sets the Seal up only once the store returns it. */
export const SEAL_PRODUCT = 'horders.seal';

/**
 * What a check asks about. `tier`: starting a delve at that tier. `place`: entering (or hosting) that place, alone or
 * with bots. `cls`: playing that class. `keys` / `dares`: starting a Delver's Key run / picking a Dare. `join`: joining
 * a real friend's party in that place, which the Seal never stops (the host's door decides). `botFill`: filling a
 * party with bots there.
 */
export type SealThing =
  | { tier: number }
  | { place: DungeonId }
  | { cls: ClassId }
  | { join: DungeonId }
  | { botFill: DungeonId }
  | 'keys'
  | 'dares';

/** The one hero field the Seal reads. */
export interface SealHolder {
  sealBroken?: boolean;
}

let stands = false;

/**
 * Whether the Seal stands in this build at all. The client calls this once the store returns `horders.seal` (or a QA
 * tool asks for it); nothing else does. Off by default, so tests, tools and the web build play with no Seal.
 */
export function setSealStands(on: boolean): void {
  stands = on;
}

/** Whether the Seal stands in this build (see setSealStands). */
export function sealStands(): boolean {
  return stands;
}

/** Whether `thing` is behind the Seal for this hero: the Seal stands, isn't broken, and the thing isn't in the free part. */
export function sealed(hero: SealHolder, thing: SealThing): boolean {
  if (!stands || hero.sealBroken) return false;
  if (thing === 'keys' || thing === 'dares') return true;
  if ('tier' in thing) return thing.tier > FREE_PART.lastTier;
  if ('place' in thing) return !FREE_PART.places.includes(thing.place);
  if ('botFill' in thing) return !FREE_PART.places.includes(thing.botFill);
  if ('cls' in thing) return !FREE_PART.classes.includes(thing.cls);
  return false; // join: a free hero may join a friend's party anywhere the host has open
}

/**
 * The highest tier this hero may start: `top` (the ladder's, topTier(maxTier)) held at FREE_PART.lastTier while tier
 * lastTier + 1 is sealed. The ladder itself (maxTier) is never lowered.
 */
export function sealTop(hero: SealHolder, top: number): number {
  return sealed(hero, { tier: FREE_PART.lastTier + 1 }) ? Math.min(top, FREE_PART.lastTier) : top;
}

/**
 * Whether this hero stands at the Seal: it stands, it isn't broken, and the hero has won tier 6 (the ladder says 7),
 * so the next tier up is the sealed one. tools/firsthour.cjs marks "reached the Seal" from this.
 */
export function atSeal(hero: SealHolder & { maxTier: number }): boolean {
  return hero.maxTier > FREE_PART.lastTier && sealed(hero, { tier: FREE_PART.lastTier + 1 });
}
