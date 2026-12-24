/**
 * Batch L step L5 (docs/design/loot-chase.md 2c; roadmap row L5): the best piece a hero can get in each slot at its
 * level and tier, where it drops, and whether the worn piece already is it.
 *
 * What "best" means here, read off the drop tables (sim/content/chests.ts, sim/hero.ts rollLoot, sim/content/items.ts):
 * - Rarity: Mythic. Only a Hoard chest's pieces roll Mythic (CHESTS.hoard), plus a boss drop's tiny Mythic share from
 *   LOOT.mythicFromTier. A Mythic ring comes only as a Hoard chest's own ring (noBigRing moves every other Epic+ ring roll
 *   to another slot), and it is a strong ring (RING.stats).
 * - Item level: a won delve's chest at the hero's top tier, hero level + 2 + (tier - 1), give or take 1 (the roll's
 *   middle is shown), or in a solo place a won run at the Key the hero plays there next (keyLevelOf, keyIlvl) if that is
 *   higher; the highest of the open places. The Forge can lift a worn piece past this; that still counts as best.
 * - Which piece: in a place with Treasures every Epic+ piece is one of them (makeItem), so the slot's Treasure for this
 *   class is named, at rank 3, from a place that drops that item level (the one picked on the Delve tab first).
 * - Amulet: a Mythic amulet's skill buff is 12-15% (AMULET.pct); best wants one.
 * Past the caps the item level stops moving, so best in slot is rarity and rolls, as the doc says.
 */
import { forgeCarry } from './forge';
import { HeroProfile, equippedItems, keyLevelOf, keysOpen, placeOpen } from './hero';
import { DUNGEONS, DUNGEON_IDS, type DungeonId } from './content/dungeon';
import { MAX_TIER } from './content/scaling';
import { keyIlvl, keyTier } from './content/keys';
import {
  AMULET, LOOT, RARITY, TREASURE_IDS, TREASURES, TREASURE_MAX_RANK, amuletBuff, type Item, type Rarity, type Slot, type TreasureDef,
} from './content/items';

export interface BestInSlot {
  slot: Slot;
  rarity: Rarity;
  /** Middle of the drop's item level roll (the roll is this, one less or one more), with the slot's Forge levels it would take on (`forge`). */
  ilvl: number;
  /** Batch 16 step 5zzzzv: the Forge levels the slot's worn piece would pass to it (forge.ts forgeCarry), in `ilvl` already. */
  forge?: number;
  /** The Key level whose win drops it, when a Key run drops higher than a plain delve. */
  key?: number;
  /** The place it drops in (the picked place when that drops as high as any). */
  place: DungeonId;
  /** The Treasure the best piece is in that place, if one fits the slot and class. */
  treasure?: TreasureDef;
  /** Where it drops, in words: "Hoard chests in The Kiln Depths, tier 15". */
  where: string;
  /** What else best asks for: a strong ring, an amulet's skill buff, a Treasure's top rank. */
  needs?: string;
  /** The worn piece in this slot, if any. */
  worn?: Item;
  /** True when the worn piece is as good as best (rarity, item level, rank, ring strength, amulet buff). */
  met: boolean;
}

export const BIS_RARITY: Rarity = 'mythic';

/** The highest tier the hero can play now (1 to MAX_TIER). */
export function topTier(h: Pick<HeroProfile, 'maxTier'>): number {
  return Math.max(1, Math.min(MAX_TIER, h.maxTier));
}

/**
 * The middle item level of a won chest in `d` now: a plain delve at the hero's top tier, or in a solo place with Keys
 * open, the Key the hero plays there next (keyLevelOf) if that drops higher.
 */
export function ilvlAt(h: HeroProfile, d: DungeonId): { ilvl: number; key?: number } {
  const plain = h.level + 2 + (topTier(h) - 1);
  if (!keysOpen(h) || DUNGEONS[d].style !== 'solo') return { ilvl: plain };
  const lv = keyLevelOf(h, d);
  const key = h.level + 2 + (keyTier(h.maxTier) - 1) + keyIlvl(lv);
  return key > plain ? { ilvl: key, key: lv } : { ilvl: plain };
}

/** The open places, the one picked on the Delve tab first. */
function openPlaces(h: HeroProfile, place?: DungeonId): DungeonId[] {
  const open = DUNGEON_IDS.filter((d) => placeOpen(h, d));
  return place && open.includes(place) ? [place, ...open.filter((d) => d !== place)] : open;
}

/** The best item level any open place drops now, and the first place (picked one first) that drops it. */
export function bisIlvl(h: HeroProfile, place?: DungeonId): { ilvl: number; key?: number; place: DungeonId } {
  let best: { ilvl: number; key?: number; place: DungeonId } = { ...ilvlAt(h, 'kiln'), place: 'kiln' };
  let first = true;
  for (const d of openPlaces(h, place)) {
    const at = ilvlAt(h, d);
    if (first || at.ilvl > best.ilvl) best = { ...at, place: d };
    first = false;
  }
  return best;
}

/**
 * The slot's Treasure for this class from a place that drops the best item level: the picked place first, else the
 * first open place in table order.
 */
export function bisTreasure(h: HeroProfile, slot: Slot, place?: DungeonId): TreasureDef | undefined {
  const cls = h.cls ?? 'emberwright';
  const top = bisIlvl(h, place).ilvl;
  const fits = TREASURE_IDS.map((id) => TREASURES[id]).filter((t) => t.slot === slot && (!t.cls || t.cls === cls));
  for (const d of openPlaces(h, place)) {
    if (ilvlAt(h, d).ilvl < top) continue;
    const t = fits.find((x) => x.place === d);
    if (t) return t;
  }
  return undefined;
}

/** Whether a worn piece is as good as best in its slot. */
export function bisMet(it: Item | undefined, ilvl: number): boolean {
  if (!it || it.rarity !== BIS_RARITY || it.ilvl < ilvl) return false;
  if (it.treasure && (it.rank ?? 1) < TREASURE_MAX_RANK) return false;
  if (it.slot === 'ring' && !it.treasure && !it.strong) return false;
  if (it.slot === 'trinket' && !amuletBuff(it)) return false;
  return true;
}

/** Best in slot for one slot. `place` is the place picked on the Delve tab. */
export function bestInSlot(h: HeroProfile, slot: Slot, place?: DungeonId): BestInSlot {
  const top = bisIlvl(h, place);
  const tier = topTier(h);
  // A ring Treasure comes only half of a Hoard's rings (the other half are effect rings), so a ring names none.
  const treasure = slot === 'ring' ? undefined : bisTreasure(h, slot, place);
  const from = treasure ? { place: treasure.place, ...ilvlAt(h, treasure.place) } : top;
  const when = from.key ? `, Key +${from.key}` : `, tier ${tier}`;
  // Boss drops roll Mythic from LOOT.mythicFromTier, very rarely; a Mythic ring comes from a Hoard chest only.
  const bossTier = from.key ? keyTier(h.maxTier) : tier;
  const boss = slot !== 'ring' && bossTier >= LOOT.mythicFromTier ? ', or very rarely a boss' : '';
  const where = `Hoard chests in ${DUNGEONS[from.place].name}${when}${boss}`;
  const needs = slot === 'ring' ? 'A Hoard chest\'s own ring: 1.6x stats'
    : slot === 'trinket' ? `A skill buff of ${AMULET.pct.mythic![0]}-${AMULET.pct.mythic![1]}%`
    : treasure ? `Treasure rank ${TREASURE_MAX_RANK}` : undefined;
  const worn = equippedItems(h).find((i) => i.slot === slot);
  // ("Best for you: a Mythic weapon, iLvl 47" beside a worn 54: the drop is 47, but on you it takes on the Forge levels.)
  const forge = forgeCarry(h, { id: 'bis', name: '', slot, rarity: BIS_RARITY, ilvl: top.ilvl, stats: [] });
  const ilvl = top.ilvl + forge;
  return { slot, rarity: BIS_RARITY, ilvl, ...(forge ? { forge } : {}), ...(from.key ? { key: from.key } : {}), place: from.place, ...(treasure ? { treasure } : {}), where, ...(needs ? { needs } : {}), ...(worn ? { worn } : {}), met: bisMet(worn, top.ilvl) };
}

/** Whether to say the best piece's item level: not when what you wear is above it already (a lower number read as a step down). */
export function bisLevelTold(b: BestInSlot): boolean {
  return !b.worn || b.worn.ilvl <= b.ilvl;
}

/** The best-in-slot line in words: "Best for you: The Kiln Mother's Mitts, Mythic, iLvl 37." / "...: a Mythic head, iLvl 43." */
export function bisLine(b: BestInSlot, slotWord: string): string {
  const r = RARITY[b.rarity].name, at = bisLevelTold(b) ? `, iLvl ${b.ilvl}${b.forge ? ' with your Forge levels' : ''}` : '';
  return b.treasure ? `Best for you: ${b.treasure.name}, ${r}${at}.` : `Best for you: a ${r} ${slotWord.toLowerCase()}${at}.`;
}

/** What the worn piece still lacks to be best, in short words ("Mythic", "iLvl 37", "Treasure rank 3"); empty when met. */
export function bisGaps(b: BestInSlot): string[] {
  const it = b.worn;
  if (!it) return ['a piece'];
  const out: string[] = [];
  if (it.rarity !== b.rarity) out.push(RARITY[b.rarity].name);
  if (it.ilvl < b.ilvl) out.push(`iLvl ${b.ilvl}`);
  if (it.treasure && (it.rank ?? 1) < TREASURE_MAX_RANK) out.push(`Treasure rank ${TREASURE_MAX_RANK}`);
  if (it.slot === 'ring' && !it.treasure && !it.strong) out.push('a strong ring');
  if (it.slot === 'trinket' && !amuletBuff(it)) out.push('a skill buff');
  return out;
}
