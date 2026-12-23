/**
 * Batch 17 step 11e (panel, 23 Dec 2026): "Tanks: Anvil Skin or Cooling Shell now. Healers: heal them" went to every
 * class. What a call in a party fight needs to know of the hero you play. (Since 23 Dec 2026 a call says only whom a blow
 * is on, client/fightcalls.ts; the advice waits in the lesson behind the end screen's More.) No DOM here, so tests can read it. Words open to Steve's veto
 * (docs/design/first-sight.md "Batch 17 step 11e").
 */
import type { World } from '../sim/world';
import { roleOf } from '../sim/content/dungeon';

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
/** Whether a friend in this party heals, up or down (the loss screen: everyone is down). */
export const hasHealer = (w: World): boolean => w.heroes.some((_, i) => i !== w.acting && roleAt(w, i) === 'healer');

/** The big word when a cast is stopped: "Quenched!" is yours; a friend's names them (batch 17 step 11n). */
export function quenchedWord(w: World, by: number): string {
  return by === w.acting ? 'Quenched!' : `${shown(w.heroes[by].name)} Quenched!`;
}
