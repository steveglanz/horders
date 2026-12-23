import type { World } from '../sim/world';

/**
 * Batch 17 step 11l (Strongroom tester, 23 Dec 2026: "Hold on: your party is breaking the Craw" and "Swallowed! Break the
 * Craw" at once, over lit buttons that did nothing). Inside Uncle Glut a hero can only wait (World gives them an idle
 * input), so the screen says that once and nothing else: no other order, no button that looks ready. Outside, the order
 * is still to break the Craw. Words open to Steve's veto.
 */
export const inside = (w: World): boolean => (w.player.swallowT ?? 0) > 0;

/** The banner as it happens: inside, and outside. Its titles are how Hud.endSwallow knows it. */
export const SWALLOW_BANNER = {
  inside: { title: 'Swallowed!', sub: 'Wait: your party is breaking you out' },
  outside: { title: 'Swallow!', sub: 'Break the Craw on his side to get them out' },
};

/** The chip under your health once the banner has gone. */
export const insideChip = (left: number): string => `Swallowed ${Math.ceil(left)}s: wait for your party`;
/** Over a skill button pressed while inside. */
export const INSIDE_NOTE = 'Swallowed: wait';
