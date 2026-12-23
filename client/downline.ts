import type { Player, World } from '../sim/world';
import { blowLine } from '../sim/mastery';

/** A fill bot's name without "(bot)" (as client/icons.ts botName; kept here so tests can load this without the DOM). */
export const shown = (name: string): string => name.replace(/ \(bot\)$/, '');

/**
 * Batch 6 step 5: the Pressworks' Downstroke line in the HUD, by whose turn the plate is (Telegraph.turn). Bots never
 * take another hero's turn, so "your turn" is a call to go.
 */
export function downstrokeLine(w: World, turn: number): string {
  if ((w.player.pressedT ?? 0) > 0) return 'Downstroke: you are Pressed, stay out!';
  if (turn === w.acting) return 'Downstroke: your turn, stand under it!';
  if (turn >= 0 && turn < w.heroes.length) return `Downstroke: ${shown(w.heroes[turn].name)}'s turn, stay out`;
  return 'Downstroke: one un-Pressed hero under it!';
}

/**
 * Batch 16 step 5zzq: what a spread mark (Cinder Mark, Split Flame) asks, in the warning line and in the chip after it.
 * The warning said "keep adds out of it" and the chip then said "step off the red mark!" (5zzl panel, kid): one order now.
 * Planted: the mark stays on the floor where you stood (World.tgPlanted).
 */
export function spreadLine(planted: boolean, party: boolean): string {
  if (planted) return party ? 'Step off your red mark, away from allies' : 'Step off the red mark';
  return party ? 'Spread out, away from allies and adds' : 'Step away from the adds';
}

/**
 * Batch 16 step 5c: the down banner's title, by what felled you ("Felled by Ground Pound (Morrowfang)"), the same words
 * the end screen uses (sim/mastery.ts blowLine). "You're down" when no blow was recorded.
 */
export function downTitle(p: Pick<Player, 'lastHurtBy' | 'lastBlow'>): string {
  return p.lastHurtBy ? blowLine(p.lastHurtBy, p.lastBlow) : "You're down";
}

export const lowerFirst = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);

/**
 * Batch 16 step 5zzzx (5zzzt panel, casual: lying down, the banner still said "Step off your red mark, away from
 * allies"): the hero this screen plays is down in a party, so nothing on the screen may tell them what to do.
 */
export const heroDown = (w: Pick<World, 'heroes' | 'player'> | undefined): boolean => !!w && w.heroes.length > 1 && w.player.hp <= 0;

/** A boss's next phase is news to a downed player; what to do about it is not. */
export const phaseTitle = (title: string): boolean => /^(Phase|Stage) \d/.test(title);

/** Down with pick-ups left and no bot on its way: the bar's words for why (sim/bot.ts noRescueWhy). `more` is dropped at 340 px and under. */
export const NO_RESCUE: Record<'mark' | 'busy', { text: string; more: string }> = {
  mark: { text: 'red mark', more: ' on you' },
  busy: { text: "you're next", more: '' },
};
