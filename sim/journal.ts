/**
 * 1.0 CP6, the Journal (docs/design/journal.md): the one book that holds what the account has met, found and done.
 * It merges three older books: the Seen log (sim/seen.ts), the Collection (sim/content/collections.ts) and the
 * Achievements (sim/content/achievements.ts). Their data and rewards are unchanged; only where the player reads them moves.
 *
 * Unlock curve (docs/design/unlock-curve.md): the Journal lights on the first kill of a second boss, so a new player
 * meets it in hour 2 (most often the Foundry's boss). Until then none of its three books is shown anywhere on the hub.
 * Pure: reads the save, never writes it.
 */
import { DUNGEONS, type DungeonId } from './content/dungeon';
import { GROUP_HOARD, TREASURES, TREASURE_IDS, treasureFoundKeys, treasuresMissing, type Item, type TreasureDef } from './content/items';
import type { ClassId } from './content/emberwright';
import { placeOpen, type HeroProfile } from './hero';
import { sealed } from './content/freepart';

/** Bosses (one per place) that must have fallen before the Journal lights. */
export const JOURNAL_BOSSES = 2;

/** The Journal's three pages, in the order its tabs show them. */
export const JOURNAL_PAGES = ['places', 'treasures', 'deeds'] as const;
export type JournalPage = (typeof JOURNAL_PAGES)[number];
export const JOURNAL_PAGE_NAME: Record<JournalPage, string> = { places: 'Places', treasures: 'Treasures', deeds: 'Deeds' };

/** The Hearthkeeper's line at the top of the Journal the first time it opens (world.md voice: 15 words or fewer). */
export const JOURNAL_FIRST_LINE = 'I wrote down what you brought back. Read it when you like.';

/** The places whose boss this account has beaten, from the deeds and the first-kill list (the opening's Kiln Mother counts). */
export function bossesFelled(hero: Pick<HeroProfile, 'deeds' | 'bpBosses'>): DungeonId[] {
  const out = new Set<DungeonId>();
  for (const [d, n] of Object.entries(hero.deeds?.bosses ?? {})) if ((n ?? 0) > 0 && d in DUNGEONS) out.add(d as DungeonId);
  for (const d of hero.bpBosses ?? []) if (d in DUNGEONS) out.add(d as DungeonId);
  return [...out];
}

/** Whether the Journal is lit for this account (shared by every class, like what it holds). */
export function journalOpen(hero: Pick<HeroProfile, 'deeds' | 'bpBosses'>): boolean {
  return bossesFelled(hero).length >= JOURNAL_BOSSES;
}

/**
 * The places the Places page lists: every place where the account has met something or beaten the boss, in the game's
 * place order. The boss half matters for old saves whose kill was backfilled into the deeds without a Seen entry: that
 * kill lights the Journal, so its place must be on the page too (29 Nov panel, wow-veteran B1).
 * A place never entered is not drawn at all (unlock-curve.md: nothing locked on the hub).
 */
export function journalPlaces(hero: Pick<HeroProfile, 'seen' | 'deeds' | 'bpBosses'>): DungeonId[] {
  const met = new Set<string>([...(hero.seen ?? []).map((k) => k.split(':')[0]), ...bossesFelled(hero)]);
  return (Object.keys(DUNGEONS) as DungeonId[]).filter((d) => met.has(d));
}

/**
 * Batch 6 step 2 (15 Dec 2026, roadmap "Every door found"): the open places to announce as new, oldest first. A place is
 * new when the hero can enter it, the account has never been in it (journalPlaces) and the town has not said so yet
 * (`told`, kept per browser by the hub). The Kiln is never new; a place with a showTier (none now; it was the Hammerdeep) waits for it, as
 * the picker does. The hub preselects the last one once on the Delve button and marks them all told.
 */
export function placesToTell(hero: Pick<HeroProfile, 'maxTier' | 'level' | 'seen' | 'deeds' | 'bpBosses'>, told: readonly DungeonId[]): DungeonId[] {
  const been = new Set(journalPlaces(hero));
  return (Object.keys(DUNGEONS) as DungeonId[]).filter((d) => d !== 'kiln' && placeOpen(hero, d) && !been.has(d) && !told.includes(d)
    && hero.maxTier >= (DUNGEONS[d].showTier ?? 0));
}

/**
 * Batch 6 step 2: what a locked door waits for, in the picker's words: "Tier 8" before its tier, then "Level 15".
 */
export function placeLock(hero: Pick<HeroProfile, 'maxTier' | 'level' | 'sealBroken'>, d: DungeonId): string {
  const def = DUNGEONS[d];
  if (hero.maxTier < def.unlockTier) return `Tier ${def.unlockTier}`;
  if (hero.level < (def.openLevel ?? 0)) return `Level ${def.openLevel}`;
  // Batch 10 step 2: a door the hero has otherwise reached, behind the First Seal (free-part.md; its screens are step 3).
  return sealed(hero, { place: d }) ? 'Sealed' : '';
}

/**
 * Batch 14 fix 7g (panel: the co-op duo tapped a locked Ashvents and got no answer): what a locked door says when tapped,
 * one sentence on what opens it. '' when the door is open. A sealed door opens the Seal's sheet instead (client/hub.ts).
 */
export function placeLockWhy(hero: Pick<HeroProfile, 'maxTier' | 'level' | 'sealBroken'>, d: DungeonId): string {
  const def = DUNGEONS[d];
  const tier = hero.maxTier < def.unlockTier, lvl = hero.level < (def.openLevel ?? 0);
  if (tier && lvl) return `Opens at tier ${def.unlockTier} and hero level ${def.openLevel}. Win tier ${def.unlockTier - 1} to open tier ${def.unlockTier}.`;
  if (tier) return `Opens at tier ${def.unlockTier}. Win tier ${def.unlockTier - 1} to open it.`;
  if (lvl) return `Opens when your hero reaches level ${def.openLevel} (now ${hero.level}).`;
  return sealed(hero, { place: d }) ? 'Behind the First Seal.' : '';
}

// ------------------------------------------------------------------ The Treasures page (treasures.md step 4 hand-off)

/** One Treasure on the Treasures page: whether the account has found it, and the best rank any class holds (0: none held). */
export interface JournalTreasure {
  def: TreasureDef;
  found: boolean;
  rank: number;
}

/** One place's block on the Treasures page. `hoard`: a group place, which also holds the solo places' Treasures. */
export interface JournalTreasurePlace {
  place: DungeonId;
  hoard: boolean;
  treasures: JournalTreasure[];
}

/** The book entries that mean a Treasure was found: its rule's Collection entry (a set: its whole page). */
const foundKeys = treasureFoundKeys;

/**
 * The Treasures page: every place with Treasures that the account has reached (met something in, beaten, or found one
 * from), in place order, each Treasure with found and rank. `have` is the Collection (collectionOf in sim/hero.ts).
 * Places not reached yet are not drawn (unlock-curve.md); `unseen` counts the Treasures they hold.
 */
export function journalTreasures(
  hero: Pick<HeroProfile, 'seen' | 'deeds' | 'bpBosses' | 'roster'> & { inventory?: Item[] },
  have: ReadonlySet<string>,
): { places: JournalTreasurePlace[]; found: number; total: number; unseen: number } {
  const bags: Item[] = [...(hero.inventory ?? []), ...Object.values(hero.roster ?? {}).flatMap((c) => c?.inventory ?? [])];
  const best = new Map<string, number>();
  for (const it of bags) if (it.treasure) best.set(it.treasure, Math.max(best.get(it.treasure) ?? 0, it.rank ?? 1));
  const reached = new Set<DungeonId>(journalPlaces(hero));
  const rows = TREASURE_IDS.map((id): JournalTreasure => {
    const def = TREASURES[id];
    const rank = best.get(id) ?? 0;
    return { def, rank, found: rank > 0 || foundKeys(def).every((k) => have.has(k)) };
  });
  for (const r of rows) if (r.found) reached.add(r.def.place);
  const order = Object.keys(DUNGEONS) as DungeonId[];
  const places = order.filter((d) => reached.has(d) && rows.some((r) => r.def.place === d))
    .map((place) => ({ place, hoard: GROUP_HOARD.includes(place), treasures: rows.filter((r) => r.def.place === place) }));
  const shown = new Set(places.map((p) => p.place));
  return { places, found: rows.filter((r) => r.found).length, total: rows.length, unseen: rows.filter((r) => !shown.has(r.def.place)).length };
}

/**
 * Batch 7 fix step 5c (hours 10-20 run, 16 Dec 2026: no Treasure after hour 8, because nothing sent a player back to a
 * group place or raid after the first try): how many of `place`'s own Treasures the `cls` hero can find there and the
 * account has not found yet (the Treasures page's "found"). Shown on the door as "N Treasures left" once the place has
 * been entered (a never-entered door says "New"). A group place's share of the solo places' Treasures is not counted.
 */
export function treasuresLeft(
  hero: Pick<HeroProfile, 'seen' | 'deeds' | 'bpBosses' | 'roster'> & { inventory?: Item[] },
  have: ReadonlySet<string>,
  place: DungeonId,
  cls?: ClassId,
): number {
  const bags: Item[] = [...(hero.inventory ?? []), ...Object.values(hero.roster ?? {}).flatMap((c) => c?.inventory ?? [])];
  return treasuresMissing(bags, have, place, cls).length;
}
