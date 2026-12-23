/**
 * Batch 16 step 5zzp (Steve's pick, 22 Dec 2026: "Effects to collect"): won Delver's Keys past the caps add
 * named effects to worn pieces. Step 5zzzzl (his pick, 23 Dec: "Steer the effects"): each win offers two of them, the
 * player picks which one it goes to, and KEYS.fxWins wins add it or raise it a rank. The effects are the strong rings' (RING_FX), at a ring's Epic, Legendary and Mythic number
 * for rank 1, 2 and 3. A hero has each effect once and a piece holds one, never a ring (it rolls its own). Effects don't
 * stack: the best number a hero wears counts (loadoutFrom), so one the ring already gives at full is not found.
 * An effect belongs to its slot: put another piece on and it moves over (homeFx), so it never makes new loot worse and
 * item scores leave it out. See docs/design/loot-chase.md sections 29 and 39.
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

/** Of 100 wins at Key `level` in `place`, how many offer effects to work on (0 below the caps, or with every effect full). */
export function keyFxOdds(h: HeroProfile, place: Parameters<typeof keyLevelOf>[1], level: number): number {
  if (!refireOpen(h) || !(KEYS.fxWins > 0) || !keyFxOpen(h).length) return 0;
  return Math.max(1, Math.round(100 * keyPieceShare(level, keyLevelOf(h, place))));
}

/** One effect a won Key offers: what it would become (`rank`, in `slot`), and where it stood before this win. */
export interface KeyFxCard extends KeyFxFind {
  /** Wins already spent on this rank. */
  had: number;
  /** The rank a won Key had put on a piece (0 = none yet). */
  was: number;
  /** The effect's number for the hero now, the ring's included (0 = none). */
  now: number;
}

/** What a won Key offered, and the one this win went to. */
export interface KeyFxSteer { cards: KeyFxCard[]; picked: RingFxId }

/** Whether this win finishes the card's rank. */
export const cardDone = (c: KeyFxCard): boolean => c.had + 1 >= KEYS.fxWins;

/** The card this win went to. */
export const steered = (st: KeyFxSteer): KeyFxCard => st.cards.find((c) => c.id === st.picked)!;

function setWork(h: HeroProfile, id: RingFxId, wins: number): void {
  const { [id]: _old, ...rest } = h.fxWork ?? {};
  const next = wins > 0 ? { ...rest, [id]: wins } : rest;
  if (Object.keys(next).length) h.fxWork = next;
  else delete h.fxWork;
}

function putStep(h: HeroProfile, c: KeyFxCard): void {
  if (!cardDone(c)) return setWork(h, c.id, c.had + 1);
  const worn = equippedItems(h);
  const it = worn.find((i) => i.keyFx?.id === c.id) ?? worn.find((i) => i.slot === KEY_FX_SLOTS.find((s) => worn.some((w) => w.slot === s && !w.keyFx)));
  if (!it) return;
  setWork(h, c.id, 0);
  it.keyFx = { id: c.id, rank: c.rank };
  c.slot = it.slot;
}

function takeStep(h: HeroProfile, c: KeyFxCard): void {
  setWork(h, c.id, c.had);
  const it = cardDone(c) ? h.inventory.find((i) => i.keyFx?.id === c.id) : undefined;
  if (it && c.was) it.keyFx = { id: c.id, rank: c.was };
  else if (it) delete it.keyFx;
}

/**
 * A won Key's offer: up to two of the open effects, drawn on its own stream, so every other roll is as before. The win
 * goes to the one nearest its next rank straight away (that card is marked), so leaving without a tap loses nothing;
 * steerKeyFx moves it. `own`: the hero's own Key before the run moved it.
 */
export function offerKeyFx(h: HeroProfile, seed: number, s: RunSummaryKey, own: number): KeyFxSteer | undefined {
  if (!s.victory || !s.keyLevel || !refireOpen(h) || !(KEYS.fxWins > 0)) return undefined;
  const rng = new Rng(seed ^ 0x3c6ef372);
  if (rng.next() >= keyPieceShare(s.keyLevel, own)) return undefined;
  const open = keyFxOpen(h);
  while (open.length > 2) open.splice(rng.int(open.length), 1);
  if (!open.length) return undefined;
  const worn = equippedItems(h);
  const cards = open.map((f): KeyFxCard => {
    const was = worn.find((i) => i.keyFx?.id === f.id)?.keyFx?.rank ?? 0;
    const now = Math.max(was ? keyFxValue({ id: f.id, rank: was }) : 0, ...worn.filter((i) => i.ringFx === f.id).map((i) => ringFxValue(f.id, i.rarity)));
    return { ...f, had: Math.min(KEYS.fxWins - 1, h.fxWork?.[f.id] ?? 0), was, now };
  });
  const mark = cards.reduce((a, c) => (c.had > a.had ? c : a));
  putStep(h, mark);
  return { cards, picked: mark.id };
}

/** Moves this win from the marked effect to `id`, another one it offered. False when there is nothing to move. */
export function steerKeyFx(h: HeroProfile, st: KeyFxSteer, id: RingFxId): boolean {
  const to = st.cards.find((c) => c.id === id);
  if (!to || id === st.picked) return false;
  takeStep(h, steered(st));
  putStep(h, to);
  st.picked = id;
  return true;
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
