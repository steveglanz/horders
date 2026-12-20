/**
 * Batch 16 step 5x (5t panel, 20 Dec 2026: "a tap that can't fire says nothing"): Combustion at low Heat (veteran), a
 * skill on cooldown (new player, co-op duo) and Quench with nothing to stop (kid) all did nothing a player could see.
 * A tap that can't fire now floats a short word over its button (UI.abNote). Words open to Steve's veto
 * (docs/design/first-sight.md "Batch 16 step 5x").
 */
import type { World } from '../sim/world';

/** How long a queued press waits for its button (GameScene.cast keeps it 350 ms): a wait shorter than this fires. */
export const AB_NOTE_WAIT = 0.35;

export const AB_NOTES = {
  cooldown: (s: number) => `Ready in ${s} s`,
  resource: (n: number, res: string) => `Needs ${n} ${res}`,
  /** Quench (or Kick, Shield Toss...) fired with no foe's cast in reach: half its cooldown comes back (World.quench). */
  noCast: 'No cast to stop',
};

/**
 * The word for a press of `slot` that won't fire within the queue's wait, or '' when it will (or when only the short
 * global cooldown holds it, which passes inside the wait).
 */
export function deniedNote(w: World, slot: number): string {
  const p = w.player;
  const a = w.abilities[slot];
  if (!a || !w.unlocked(slot)) return '';
  const cd = slot === 1 && p.blinkCharges > 0 ? 0 : p.cds[slot] ?? 0;
  if (cd > AB_NOTE_WAIT) return AB_NOTES.cooldown(Math.ceil(cd));
  const cost = w.abilityCost(slot);
  if (p.heat < cost) return AB_NOTES.resource(cost, w.classDef.resource);
  return '';
}

/**
 * True when this tick's press of the Quench slot found no cast to stop (it only threw its small bolt and kept half its
 * cooldown). In a party the Lumen, Bulwark and Slagbinder use the slot for a group tool then, so it is never "nothing".
 */
export function quenchMissed(w: World, events: readonly { type: string }[]): boolean {
  if (w.heroes.length > 1 && (w.cls === 'lumen' || w.cls === 'bulwark' || w.cls === 'slagbinder')) return false;
  return !events.some((e) => e.type === 'interrupt');
}
