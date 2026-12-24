import type { Player, World } from '../sim/world';
import { blowLine } from '../sim/mastery';

/** A fill bot's name without "(bot)" (as client/icons.ts botName; kept here so tests can load this without the DOM). */
export const shown = (name: string): string => name.replace(/ \(bot\)$/, '');

/**
 * Batch 6 step 5: the Pressworks' Downstroke line in the HUD, by whose turn the plate is (Telegraph.turn). Bots never
 * take another hero's turn, so "your turn" is a call to go.
 */
export function downstrokeLine(w: World, turn: number): string {
  if ((w.player.pressedT ?? 0) > 0) return 'Downstroke: you are Pressed';
  if (turn === w.acting) return 'Downstroke: your turn';
  if (turn >= 0 && turn < w.heroes.length) return `Downstroke: ${shown(w.heroes[turn].name)}'s turn`;
  return 'Downstroke';
}

/**
 * Batch 16 step 5c: the down banner's title, by what felled you ("Felled by Ground Pound (Morrowfang)"), the same words
 * the end screen uses (sim/mastery.ts blowLine). "You're down" when no blow was recorded.
 */
export function downTitle(p: Pick<Player, 'lastHurtBy' | 'lastBlow'>): string {
  return p.lastHurtBy ? blowLine(p.lastHurtBy, p.lastBlow) : "You're down";
}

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

/**
 * Batch 16 step 5zzzzzb (5zzzzy panel, both casuals: "Edda is on the way", then YOU FELL with no word of the others): the
 * loss screen's title and its "in fight 2 of 3" line. A party's run is lost only when every hero is down (World.checkEnd),
 * so a party's words count everyone. Words open to Steve's veto.
 */
export function lossTitle(heroes: number, tide: boolean): string {
  const all = heroes < 2 ? '' : heroes === 2 ? ' both' : ' all';
  return tide ? `The Tide took you${all}` : `You${all} fell`;
}
export const lossFight = (heroes: number, now: number, of: number): string => `${lossTitle(heroes, false)} in fight ${now} of ${of}.`;
