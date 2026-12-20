/**
 * Batch L step L1 (docs/design/loot-chase.md 2a; Steve picked "one chest per won delve", 20 Dec 2026 18:18Z).
 * A won delve ends with one chest. Its kind is rolled on the delve's tier; the kind sets how many pieces it holds and
 * their rarity. The roll itself is rollChest in sim/hero.ts (seeded like rollLoot, so the server can roll it again).
 */
import { dpow } from '../dmath';
import { RING, type Rarity } from './items';

export type ChestKind = 'wooden' | 'iron' | 'gilded' | 'hoard';
export const CHEST_KINDS: ChestKind[] = ['wooden', 'iron', 'gilded', 'hoard'];
/** Batch L step L6: each kind's name with its article, for lines such as Door Peek's ("playing for an Iron chest"). */
export const CHEST_A: Record<ChestKind, string> = { wooden: 'a Wooden chest', iron: 'an Iron chest', gilded: 'a Gilded chest', hoard: 'a Hoard chest' };

export interface ChestDef {
  /** Pieces it holds (tiers up to CHEST.twoPiecesTo hold at least 2). */
  pieces: number;
  /**
   * The chance (0-1) it also holds a ring, on top of its pieces: a Hoard always, a Gilded RING.gilded (batch L step L3).
   * Rings come from nowhere else.
   */
  ring?: number;
  /** Weight at tier 1 (the four add up to 100). */
  weight: number;
  /** Rarity of each piece: weights that add up to 1. */
  rarity: Partial<Record<Rarity, number>>;
}

export const CHESTS: Record<ChestKind, ChestDef> = {
  wooden: { pieces: 1, weight: 70, rarity: { uncommon: 0.6, rare: 0.4 } },
  iron: { pieces: 1, weight: 25, rarity: { rare: 0.7, epic: 0.3 } },
  gilded: { pieces: 2, ring: RING.gilded, weight: 4.5, rarity: { epic: 0.75, legendary: 0.25 } },
  hoard: { pieces: 2, ring: 1, weight: 0.5, rarity: { legendary: 0.7, mythic: 0.3 } },
};

export const CHEST = {
  /** Each tier above 1 multiplies a chest's weight by `step` once for each step it sits above Wooden. */
  step: 1.06,
  /** Tiers 1 to this hold 2 pieces in every chest (the model left the climb under-geared with 1; loot-chase.md 3). */
  twoPiecesTo: 5,
  /** From this tier on, foe bags pay embers (their item's salvage value) instead of gear; boss items stay gear. */
  bagEmbersFrom: 6,
  /** A won Key run raises the chest one step, and one more for every `keyPer` Key levels. */
  keyPer: 10,
  /**
   * Batch L step L2 (loot-chase.md 2b): the first piece goes this often to a slot where its rarity beats what you wear
   * there (or an empty slot), otherwise to any slot. Makes "likely an upgrade" true without making it certain.
   */
  aim: 0.6,
};

/** Each kind's chance (0-1) on a tier, in CHEST_KINDS order. */
export function chestOdds(tier: number): Record<ChestKind, number> {
  const t = Math.max(1, Math.floor(tier));
  const w = CHEST_KINDS.map((k, i) => CHESTS[k].weight * dpow(CHEST.step, i * (t - 1)));
  const sum = w.reduce((a, b) => a + b, 0);
  return Object.fromEntries(CHEST_KINDS.map((k, i) => [k, w[i] / sum])) as Record<ChestKind, number>;
}

/** How many gear pieces a chest of `kind` holds on `tier`, its ring left out. */
export function chestPieces(kind: ChestKind, tier: number): number {
  return Math.max(CHESTS[kind].pieces, tier <= CHEST.twoPiecesTo ? 2 : 1);
}
