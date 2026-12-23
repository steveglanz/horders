/**
 * Fill with bots: a solo hero can take bot allies into a group dungeon. The
 * guardrails keep it a way to play, not a way to farm. Spec and measurements:
 * docs/design/botfill.md.
 */
import { DUNGEONS, DungeonId, roleOf } from './dungeon';
import type { ClassId } from './emberwright';
import type { Item } from './items';

export const BOT_FILL = {
  /** A bot's stand-in gear carries this share of the player's item stats. */
  gearScale: 0.8,
  /** Bots fill the party up to this many heroes. */
  partySize: 4,
  /**
   * The share of in-run drops a bot-filled run keeps. Bot fills clear faster than any solo
   * run, so without this they paid the most loot per minute (docs/design/botfill.md).
   */
  lootShare: 0.4,
  /**
   * The raids bots may fill: every raid (batch 5 step 3, docs/design/roadmap.md; the Strongroom alone from top ten
   * step 12), so a solo hero can walk through every door that opens. A bot-filled raid keeps the same guardrails and
   * never counts triple toward the world boss (raidCountsTriple).
   */
  raids: ['crucible', 'hoard', 'smeltery', 'flue'] as DungeonId[],
};

/**
 * A bot ally's gear: the player's own equipped items at BOT_FILL.gearScale of their
 * stats, with the specials taken off (no Mythic, no class weapon effect, no set piece).
 * A bot is always weaker geared than the hero it fights beside.
 */
export function standInGear(items: Item[], scale = BOT_FILL.gearScale): Item[] {
  return items.map((it) => ({
    id: `bot-${it.id}`, slot: it.slot, rarity: it.rarity, ilvl: it.ilvl, name: it.name,
    stats: it.stats.map((s) => ({ stat: s.stat, value: Math.round(s.value * scale * 10) / 10 })),
  }));
}

/**
 * The share of in-run drops a run keeps with `bots` fill bots. lootShare was tuned for one hero
 * and 3 bots; a party that is mostly real players keeps more (design, V7): 3 bots 40%, 2 bots
 * 60%, 1 bot 80%, no bots everything.
 */
export function fillLootShare(bots: number): number {
  const b = Math.max(0, Math.min(BOT_FILL.partySize - 1, bots));
  return 1 - (1 - BOT_FILL.lootShare) * (b / (BOT_FILL.partySize - 1));
}

/**
 * The Wick folk who fill a party (docs/design/world.md "People of Wick"), two to a trade: the same class is always the
 * same person, and the second name is for a party that needs two of one. Batch 18 step 6; open to Steve's veto.
 */
export const BOT_NAMES: Record<ClassId, readonly [string, string]> = {
  emberwright: ['Tam', 'Ruth'],
  bulwark: ['Brenna', 'Abe'],
  lumen: ['Edda', 'Wyn'],
  duskblade: ['Pell', 'Nell'],
  slagbinder: ['Ossie', 'Mags'],
};

/** Names for a party's bots, in order. "(bot)" stays in the name so nobody takes one for a person; the client swaps it for the bot mark (client/icons.ts botName). */
export function botNames(classes: readonly ClassId[]): string[] {
  return classes.map((cls, i) => `${BOT_NAMES[cls][classes.slice(0, i).filter((c) => c === cls).length % 2]} (bot)`);
}

/** Why bots can't fill this dungeon, or '' if they can. */
export function botFillBlocker(d: DungeonId): string {
  const def = DUNGEONS[d];
  if (def.style !== 'group') return 'Solo dungeon: no bots needed';
  if (def.raid && !BOT_FILL.raids.includes(d)) return 'This raid needs four real heroes';
  // The Pressworks takes bots too (batch 5 step 3): its door opens at level 12, and a solo hero must be able to walk
  // through it. Bots never miss a Downstroke turn, so the loot guardrails (lootShare, no group item) carry it.
  return '';
}

/**
 * The classes the bots bring, filling the party to BOT_FILL.partySize: a tank and a
 * healer first if the party lacks them, then damage classes the party doesn't have yet.
 */
export function fillClasses(party: { cls: string; stance?: string }[]): ClassId[] {
  const have = party.map((p) => p.cls);
  const out: ClassId[] = [];
  const all = (): string[] => [...have, ...out];
  const roles = party.map((p) => roleOf(p.cls, p.stance));
  if (!roles.includes('tank')) out.push('bulwark');
  if (!roles.includes('healer')) out.push('lumen');
  // Damage: the measured bot classes the party lacks first, then repeats.
  const damage: ClassId[] = ['duskblade', 'emberwright'];
  const order = [...damage.filter((c) => !have.includes(c)), ...damage];
  for (const c of order) if (all().length < BOT_FILL.partySize) out.push(c);
  return out;
}

/**
 * Batch 14 fix 7d (18 Dec panel, co-op duo): the Long Hall's Group tab said nothing about bots, so a host alone pressed
 * Delve in a solo place and got a solo run with no word. One line there says where bots fill seats and whether they
 * will this time. `free`: seats nobody holds yet; `bots`: the bots that would fill them now (Hub.fillParty);
 * `offered`: whether Fill with bots is offered here at all (Hub.canFill). '' when the party is full.
 */
export function coopBotLine(o: { place: string; blocker: string; free: number; bots: number; offered: boolean }): string {
  if (o.free <= 0) return '';
  if (o.blocker) return `Bots fill empty seats only in group delves and raids. ${o.place} is solo: only heroes who join come along.`;
  if (!o.offered) return `Bots can't fill seats in ${o.place} yet.`;
  if (!o.bots) return 'Fill with bots is off (Delve sheet): empty seats stay empty.';
  const many = o.bots > 1;
  return `Delve now and ${o.bots} bot${many ? 's' : ''} fill${many ? '' : 's'} the empty seat${many ? 's' : ''} in ${o.place}.`;
}
