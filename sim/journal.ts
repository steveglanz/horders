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
import type { HeroProfile } from './hero';

/** Bosses (one per place) that must have fallen before the Journal lights. */
export const JOURNAL_BOSSES = 2;

/** The Journal's three pages, in the order its tabs show them. */
export const JOURNAL_PAGES = ['places', 'finds', 'deeds'] as const;
export type JournalPage = (typeof JOURNAL_PAGES)[number];
export const JOURNAL_PAGE_NAME: Record<JournalPage, string> = { places: 'Places', finds: 'Finds', deeds: 'Deeds' };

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
 * The places the Places page lists: every place where the account has met something, in the game's place order.
 * A place never entered is not drawn at all (unlock-curve.md: nothing locked on the hub).
 */
export function journalPlaces(hero: Pick<HeroProfile, 'seen'>): DungeonId[] {
  const met = new Set((hero.seen ?? []).map((k) => k.split(':')[0]));
  return (Object.keys(DUNGEONS) as DungeonId[]).filter((d) => met.has(d));
}
