/**
 * Batch 16 step 5x (5t panel, 20 Dec 2026: "a tap that can't fire says nothing"): Combustion at low Heat (veteran), a
 * skill on cooldown (new player, co-op duo) and Quench with nothing to stop (kid) all did nothing a player could see.
 * A tap that can't fire now floats a short word over its button (UI.abNote). Words open to Steve's veto
 * (docs/design/first-sight.md "Batch 16 step 5x").
 */
import { TIER_RULE_TUNING } from '../sim/content/tierrules';
import { TICK, type World } from '../sim/world';
import { INTERRUPT_SLOT } from './icons';

/** How long a queued press waits for its button (GameScene.cast keeps it 350 ms): a wait shorter than this fires. */
export const AB_NOTE_WAIT = 0.35;

export const AB_NOTES = {
  cooldown: (s: number) => `Ready in ${s} s`,
  resource: (n: number, res: string) => `Needs ${n} ${res}`,
  /** Quench (or Kick, Shield Toss...) fired with no foe's cast in reach: a 1 s lockout (QUENCH_MISS_CD, World.quench). */
  noCast: 'No cast to stop',
  /** Batch 16 step 5zzzl: the same, with a cast in reach still in its first half second (Hard Casts, tier 10 up). */
  tooSoon: 'Too soon: wait for blue',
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
 * True when this tick's press of the Quench slot found no cast to stop (it only took the short
 * QUENCH_MISS_CD lockout). In a party the Lumen, Bulwark and Slagbinder use the slot for a group tool then, so it is never "nothing".
 */
export function quenchMissed(w: World, events: readonly { type: string }[]): boolean {
  if (w.heroes.length > 1 && (w.cls === 'lumen' || w.cls === 'bulwark' || w.cls === 'slagbinder')) return false;
  return !events.some((e) => e.type === 'interrupt');
}

/**
 * Batch 16 step 5zzzl (5zzzb veteran: "No cast to stop" with Ground Pound on screen): the word for a Quench that found
 * nothing. Too soon when a foe in reach is still in the first half second of a cast that Quench can stop after it
 * (Hard Casts). Asked right after the step, so the lock gets that one tick more.
 */
export function missNote(w: World): string {
  const p = w.player;
  const early = w.hasRule('hardCasts') && w.enemies.some((e) => e.alive && !!e.castId
    && (e.castT ?? 0) < TIER_RULE_TUNING.hardCastLock + TICK
    && w.canStop({ interruptible: e.interruptible, def: e.def, castT: Infinity })
    && Math.hypot(e.x - p.x, e.y - p.y) <= w.classDef.interruptRange + e.def.radius);
  return early ? AB_NOTES.tooSoon : AB_NOTES.noCast;
}

/** A press of Quench would fire now. */
export function quenchReady(w: World): boolean {
  return (w.player.cds[INTERRUPT_SLOT] ?? 0) <= AB_NOTE_WAIT && w.player.heat >= w.abilityCost(INTERRUPT_SLOT);
}

/**
 * Batch 16 step 5zzzs (5zzzm casual: "tap Shield Toss!" with 10 s left on it): the foe frame's cast line for a cast your
 * Quench can stop. It asks for the button only when a press would fire; else it says what the button waits on.
 */
export function castLine(w: World, castName: string, touch: boolean): string {
  const a = w.abilities[INTERRUPT_SLOT], cd = w.player.cds[INTERRUPT_SLOT] ?? 0, cost = w.abilityCost(INTERRUPT_SLOT);
  if (quenchReady(w)) return `${castName} · ${touch ? `tap ${a.name}!` : `press F to ${a.name}!`}`;
  if (cd > AB_NOTE_WAIT) return `${castName} · ${a.name} in ${Math.ceil(cd)} s`;
  return `${castName} · ${a.name} needs ${cost} ${w.classDef.resource}`;
}

/**
 * Batch 16 step 5zzzzs (veteran, 5zzzzm panel: "Casts: Quench it mid-cast" beside a gold bar, and Quench answered "Too soon:
 * wait for blue"): a caster's job line while a cast is up that Quench can't stop now. Undefined: the usual line is true.
 */
export function castJob(w: World, e: World['enemies'][number]): string | undefined {
  if (!e.castId || e.def.title !== 'Caster' || !w.unlocked(INTERRUPT_SLOT) || w.canStop(e)) return undefined;
  return w.canStop({ interruptible: e.interruptible, def: e.def, castT: Infinity }) ? 'Casts: Quench once blue' : 'This cast can\'t be stopped';
}
