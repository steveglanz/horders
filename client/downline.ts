import type { World } from '../sim/world';

/** A fill bot's name without "(bot)" (as client/icons.ts botName; kept here so tests can load this without the DOM). */
const shown = (name: string): string => name.replace(/ \(bot\)$/, '');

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
