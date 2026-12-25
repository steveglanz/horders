/**
 * Batch 16 step 5zzzzzr (5zzzzzq panel, 25 Dec 2026: over eight panels 19 of 48 testers lost most Clarity to things drawn over
 * their hero): one rule for who may draw where your hero stands. Your hero's space is the figure and a little air round it.
 *
 *   1. your hero           nothing is painted on the figure, the red ring at your feet and foes' red edges included
 *   2. the danger          the marks on the floor and the red ring, under the figure
 *   3. one word            what hit you, over your head; one at a time (GameScene.nearWords)
 *   4. everything else     stays out of the space: a foe's name goes, its bar and any other word step out, foes are drawn beside
 *                          you (besidehero.ts), and what still stands behind you is dimmed there (HERO_SPACE.dim)
 *
 * Damage numbers wait their turn as well: of all that would land in the space, one is drawn, just outside it, the biggest.
 * Drawing only. No Phaser and no DOM, so tests can read it. Design calls, open to Steve's veto.
 */
import { overlaps, type Box } from './besidehero';

export const HERO_SPACE = {
  /** The air round the figure, in heights of it: to the sides, over the head and under the feet. */
  side: 0.3, over: 0.2, under: 0.15,
  /** How much of its own light a foe's body keeps right behind you, once bodies crowd you (heroedge.ts). */
  dim: 0.4,
  /** A screen-wide wash of light (the Glare, a boss kill) is clear this far from the figure's middle, in heights of it, and full at twice that. */
  wash: 0.65,
};

/** Your hero's space, from the figure's box. */
export function heroSpace(me: Box): Box {
  const h = me.b - me.t;
  return { l: me.l - HERO_SPACE.side * h, r: me.r + HERO_SPACE.side * h, t: me.t - HERO_SPACE.over * h, b: me.b + HERO_SPACE.under * h };
}

/** Who gets the one spot beside you, among the damage numbers that would land in your space this frame. */
export class OneNumber {
  private taken = false;
  /** Call once a frame, before the first number. Offer the biggest first. */
  begin(): void { this.taken = false; }
  /** `at`: where the number would print. True: draw it (outside the space, when it was in it). False: it is left off. */
  offer(at: Box, space: Box | undefined): boolean {
    if (!space || !overlaps(at, space)) return true;
    if (this.taken) return false;
    return this.taken = true;
  }
}
