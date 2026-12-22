/**
 * Batch 16 step 5zzp (Steve's pick, 22 Dec 2026: "Effects to collect"): a won Delver's Key past the caps sometimes adds a
 * named effect to a worn piece. The effects are the strong rings' (RING_FX), at a ring's Epic, Legendary and Mythic number
 * for rank 1, 2 and 3. A hero has each effect once and a piece holds one, never a ring (it rolls its own). Effects don't
 * stack: the best number a hero wears counts (loadoutFrom), so one the ring already gives at full is not found.
 * An effect belongs to its slot: put another piece on and it moves over (homeFx), so it never makes new loot worse and
 * item scores leave it out. See docs/design/loot-chase.md section 28.
 */
import { Rng } from './rng';
import { equippedItems, keyLevelOf, type HeroProfile, type RunSummaryKey } from './hero';
import { refireOpen } from './forge';
import { KEYS, keyPieceShare } from './content/keys';
import { KEY_FX_RANKS, RING_FX_IDS, SLOTS, keyFxValue, ringFxValue, type Item, type KeyFx, type RingFxId, type Slot } from './content/items';

/** Slots an effect can sit in, in the order they fill. */
export const KEY_FX_SLOTS: Slot[] = SLOTS.filter((s) => s !== 'ring');

/** What a won Key did: the effect, its new rank, and the slot it sits in. */
export interface KeyFxFind extends KeyFx { slot: Slot }

/** The effects a win could add or raise for this hero: each would do more than it does now, and has a piece to sit in. */
export function keyFxOpen(h: HeroProfile): KeyFxFind[] {
  const worn = equippedItems(h);
  const free = KEY_FX_SLOTS.find((s) => worn.some((i) => i.slot === s && !i.keyFx));
  const out: KeyFxFind[] = [];
  for (const id of RING_FX_IDS) {
    const on = worn.find((i) => i.keyFx?.id === id);
    const slot = on?.slot ?? free;
    if (!slot) continue;
    const now = Math.max(0, ...worn.filter((i) => i.ringFx === id).map((i) => ringFxValue(id, i.rarity)), on?.keyFx ? keyFxValue(on.keyFx) : 0);
    // A ring may already give this effect's low ranks: start at the first rank that adds something.
    for (let rank = (on?.keyFx?.rank ?? 0) + 1; rank <= KEY_FX_RANKS; rank++) {
      if (keyFxValue({ id, rank }) > now) { out.push({ id, rank, slot }); break; }
    }
  }
  return out;
}

/** Of 100 wins at Key `level` in `place`, how many bring an effect (0 below the caps, or with every effect full). */
export function keyFxOdds(h: HeroProfile, place: Parameters<typeof keyLevelOf>[1], level: number): number {
  if (!refireOpen(h) || !(KEYS.fxShare > 0) || !keyFxOpen(h).length) return 0;
  return Math.max(1, Math.round(100 * KEYS.fxShare * keyPieceShare(level, keyLevelOf(h, place))));
}

/** Rolls a won Key's effect onto a worn piece. Its own stream, so every other roll is as before. `own`: the hero's own Key before the run moved it. */
export function applyKeyFx(h: HeroProfile, seed: number, s: RunSummaryKey, own: number): KeyFxFind | undefined {
  if (!s.victory || !s.keyLevel || !refireOpen(h)) return undefined;
  const rng = new Rng(seed ^ 0x3c6ef372);
  if (rng.next() >= KEYS.fxShare * keyPieceShare(s.keyLevel, own)) return undefined;
  const open = keyFxOpen(h);
  if (!open.length) return undefined;
  const find = open[rng.int(open.length)];
  const it = equippedItems(h).find((i) => i.slot === find.slot)!;
  it.keyFx = { id: find.id, rank: find.rank };
  return find;
}

/** The effects in a hero's bags, worn pieces' first, with the slot each sits in. */
export function fxHeld(h: Pick<HeroProfile, 'inventory' | 'equipped'>): KeyFxFind[] {
  const on = (i: Item) => h.equipped[i.slot] === i.id;
  return [...h.inventory.filter(on), ...h.inventory.filter((i) => !on(i))].flatMap((i) => (i.keyFx ? [{ ...i.keyFx, slot: i.slot }] : []));
}

/**
 * Keeps every effect on a worn piece: the one worn in its slot now, or the first worn piece without one when that slot is
 * empty or taken. Called after anything that changes what is worn. `before` (fxHeld from before the change) brings back
 * an effect whose piece is gone, as a worn Treasure copy is when it ranks the held one up.
 */
export function homeFx(h: Pick<HeroProfile, 'inventory' | 'equipped'>, before: KeyFxFind[] = []): void {
  const all = new Map<RingFxId, KeyFxFind>();
  for (const f of [...fxHeld(h), ...before]) {
    const had = all.get(f.id);
    if (!had) all.set(f.id, { ...f });
    else if (f.rank > had.rank) had.rank = f.rank;
  }
  if (!all.size) return;
  const worn = new Map<Slot, Item>();
  for (const it of h.inventory) if (h.equipped[it.slot] === it.id) worn.set(it.slot, it);
  if (!KEY_FX_SLOTS.some((s) => worn.has(s))) return;
  for (const it of h.inventory) delete it.keyFx;
  const put = (slot: Slot | undefined, f: KeyFxFind) => { if (slot) worn.get(slot)!.keyFx = { id: f.id, rank: f.rank }; };
  const open = (s: Slot) => s !== 'ring' && worn.has(s) && !worn.get(s)!.keyFx;
  const moved: KeyFxFind[] = [];
  for (const f of all.values()) if (open(f.slot)) put(f.slot, f); else moved.push(f);
  for (const f of moved) put(KEY_FX_SLOTS.find(open), f);
}

/** `it` as it would be worn, with the effect of the piece it replaces (a copy; `it` itself when there is none). */
export function withSlotFx(h: Pick<HeroProfile, 'inventory' | 'equipped'>, it: Item): Item {
  const on = h.inventory.find((i) => i.id === h.equipped[it.slot]);
  return on?.keyFx && on.id !== it.id && !it.keyFx ? { ...it, keyFx: on.keyFx } : it;
}

/** The effects a hero holds, for the Key sheet. */
export function heldFx(h: HeroProfile): { id: RingFxId; rank: number }[] {
  return equippedItems(h).flatMap((i) => (i.keyFx ? [i.keyFx] : []));
}
