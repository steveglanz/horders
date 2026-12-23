/**
 * Keep the mystery, drop the clutter (Steve, 23 Dec 2026: "Some things need to remain a mystery. Don't give instructions
 * for things after 'tutorial mode' is done", and explainers "get annoying to have to see for someone who has played it
 * more than a few hours"). Two rules, and every screen asks one of them (docs/design/mystery.md):
 *
 *  1. Outside the opening the game names a move, never its answer. The marks on the floor and the cast bar show the rest.
 *  2. A line that explains the game itself (what a tier is, what Heat is for) goes after a hero's first few delves.
 */
import type { World } from '../sim/world';

/** Delves (the opening's own counted) after which a hero gets no explainer lines. */
export const PAST_RUNS = 5;

/** The opening is being played: the only fights that say what to do. */
export const teaching = (w: Pick<World, 'firstDelve'> | undefined): boolean => !!w?.firstDelve;

/** A hero still in their first few delves. */
export const newcomer = (runs: number): boolean => runs < PAST_RUNS;
