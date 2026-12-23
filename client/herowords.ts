/**
 * Batch 17 step 11e (panel, 23 Dec 2026): "Tanks: Anvil Skin or Cooling Shell now. Healers: heal them" went to every
 * class. A call in a party fight now speaks to the hero you play: is the blow on you, and what can you do about it with
 * the skills you brought, right now? No DOM here, so tests can read it. Words open to Steve's veto
 * (docs/design/first-sight.md "Batch 17 step 11e").
 */
import type { World } from '../sim/world';
import { ENCOUNTERS, roleOf, type EncounterId } from '../sim/content/dungeon';
import { SHORT_TIP } from './shorttips';

/** A fill bot's name without "(bot)" (as client/icons.ts botName; kept here so tests can load this without the DOM). */
const shown = (name: string): string => name.replace(/ \(bot\)$/, '');
const roleAt = (w: World, i: number) => roleOf(w.heroes[i].cls, w.heroData(i).player.stance);
/** The role of the hero this screen plays. */
export const myRole = (w: World) => roleAt(w, w.acting);

/** Skills that make a tank blow land softer on yourself (hurtPlayer: these cut an unblockable hit too; shields and dodges don't). */
const GUARDS_ME = ['Anvil Skin', 'Cooling Shell', 'Muster', 'Canopy', 'Gather'];
/**
 * Batch 16 step 5zzzv: the skill on this hero's bar to keep for a boss's big blow, ready or not (undefined: none). Muster
 * cuts nothing for a hero alone.
 */
export const myGuard = (w: World): string | undefined => GUARDS_ME.find((n) => {
  const slot = w.abilities.findIndex((a) => a.name === n);
  return slot >= 0 && w.unlocked(slot) && (n !== 'Muster' || w.heroes.length > 1);
});
/** ...and those that cover a friend close to you. */
const GUARDS_FRIEND = ['Cooling Shell', 'Muster', 'Canopy'];
/** The first of `names` on this hero's bar that can be used right now. */
const lit = (w: World, names: string[]): string | undefined => names.find((n) => {
  const slot = w.abilities.findIndex((a) => a.name === n);
  return slot >= 0 && w.canCast(slot);
});
/** The guard this hero can raise right now. */
export const guardLit = (w: World): string | undefined => lit(w, GUARDS_ME.filter((n) => n !== 'Muster' || w.heroes.length > 1));
const healerBeside = (w: World): boolean => w.heroes.some((_, i) => i !== w.acting && w.heroData(i).player.hp > 0 && roleAt(w, i) === 'healer');
/** Whether a friend in this party heals, up or down (the loss screen: everyone is down). */
export const hasHealer = (w: World): boolean => w.heroes.some((_, i) => i !== w.acting && roleAt(w, i) === 'healer');

/** A boss winds up a huge blow on one hero (sim/mastery.ts TANK_HITS): what you do about it. Batch 16 step 5zzzv (5zzzt
 *  casual, felled by Bellow Slam: only ever told "stay near your healer"): a guard that isn't ready is worth keeping for the next one. */
export function tankHitLine(w: World, target: number, boss: 'him' | 'her', burn = false): string {
  if (target === w.acting) {
    const guard = guardLit(w);
    if (guard) return `It's on you: ${guard} now`;
    const keep = myGuard(w), heal = healerBeside(w) ? 'stay near your healer' : '';
    if (keep) return heal ? `It's on you: ${heal}. Save ${keep} for these` : `It's on you: save ${keep} for these`;
    return `It's on you: ${heal || "can't dodge it, so heal up"}`;
  }
  const who = w.heroes[target] ? shown(w.heroes[target].name) : 'your tank';
  if (myRole(w) === 'healer') return burn ? `It's on ${who}: heal the burn off them` : `It's on ${who}: heal them`;
  // The boss is on someone else and this tank can take it back (World.tauntCue).
  // Step 5zzzv: "take her back" named no button, and the casual found none that says so.
  if (w.tauntCue) return `It's on ${who}: ${w.abilities[w.canCast(3) ? 3 : 1].name} takes ${boss} back`;
  const cover = lit(w, GUARDS_FRIEND);
  return cover ? `It's on ${who}: ${cover} beside them` : `It's on ${who}: keep hitting ${boss}`;
}

/** The Choir of Iron takes a share of every hero's health. */
export function partyHitLine(w: World): string {
  if (myRole(w) === 'healer') return 'It hits everyone: heal the party';
  return healerBeside(w) ? 'It hits everyone: stay near your healer' : 'It hits everyone';
}

/** One-line boss briefs that a tank or a healer can't follow as written: theirs instead (the rest read SHORT_TIP). */
export const ROLE_BRIEF: Record<string, Partial<Record<'tank' | 'healer' | 'damage', string>>> = {
  ondrel: { tank: 'Turn him away from your party.' },
  // Batch 17 step 11n: her red lanes come only in phase 2 of one version; her Slaglings come from the start.
  grandmotherSlag: { tank: 'Hold her and her Slaglings.', damage: 'Slaglings first, then her.' },
  colossus: { tank: 'Keep his plated front on you.' },
};

/** Uncle Glut's briefs (tools/tauntfit.cjs fits each). */
const gorgeLine = (skill: string) => `${skill} his Gorge, or he heals.`;
const GLUT_HEALER = 'Heal your tank: he bites hard.', GLUT_DAMAGE = 'Hit him, and step off red marks.';
export const GLUT_LINES = [gorgeLine('Shield Toss'), GLUT_HEALER, GLUT_DAMAGE];

/** Uncle Glut's brief: only a hero whose skill stops a boss in a party (World.canStop) is told to stop his Gorge. */
export function glutBrief(w: World): string {
  if (w.unlocked(3) && (w.classDef.kick || w.heroes.length === 1)) return gorgeLine(w.abilities[3].name);
  return myRole(w) === 'healer' ? GLUT_HEALER : GLUT_DAMAGE;
}

/**
 * The one line a boss's arrival shows this hero (batch 17 step 11n): their role's own where the shared line isn't for
 * them. A version with its own opening line (SHORT_TIP) keeps it.
 */
export function bossBrief(w: World, id: EncounterId, tip: string): string | undefined {
  if (id === 'vorhulm') return glutBrief(w);
  const shared = SHORT_TIP[tip] === SHORT_TIP[ENCOUNTERS[id].tip];
  return (shared ? ROLE_BRIEF[id]?.[myRole(w)] : undefined) ?? SHORT_TIP[tip];
}

/** The Colossus winds up his Wheel: he picks whoever hurt him most, never a tank, then turns back to his target. */
export function wheelLine(w: World): string {
  if (myRole(w) !== 'tank') return 'He may turn on you: step out of the red';
  return w.bossTarget === w.acting ? 'He turns on a friend, then back to you' : 'He turns on a friend, not on you';
}
/** The banner of the phase that starts his Wheels (a small phone shows only the first sentence). */
export function wheelPhaseLine(w: World): string {
  return myRole(w) === 'tank' ? 'He turns on whoever hurts him most, never on you. Hold him: he turns back' : 'If he turns on you, step out of the red. He picks whoever hurts him most';
}

/** The big word when a cast is stopped: "Quenched!" is yours; a friend's names them (batch 17 step 11n). */
export function quenchedWord(w: World, by: number): string {
  return by === w.acting ? 'Quenched!' : `${shown(w.heroes[by].name)} Quenched!`;
}
