/**
 * Batch 16 step 5zzzq (5zzzm panel, casual at Ashvents t9: no idea what answers Fork Leap, Fork Fire or Bellow Slam, and a
 * line of advice up over everything): each of Cousin Fork's moves says its answer once a fight. After that her cast bar
 * and the marks speak for themselves, unless the move has just taken a big hit out of you, which says it again next time.
 * No DOM here, so tests can read it. Words open to Steve's veto (docs/design/first-sight.md "Batch 16 step 5zzzq").
 */
import { heroDown } from './downline';
import type { World } from '../sim/world';
import { guardLit, tankHitLine } from './herowords';

export const FORK_LINES: Record<string, string> = {
  'Twin Vents': 'Split up: someone in each gold vent',
  'Wandering Vents': 'Split up: walk with a gold vent each',
  'Rolling Vents': 'Someone in the gold vent, then the next',
  'Scatter Embers': 'Spread out: keep your ring off everyone else',
  'Split Flame': '', // The line every boss's spread mark has (client/downline.ts spreadLine): the caller passes it.
  'Fork Fire': 'Stand in the gap between the lines',
  'Third Tine': 'Step into a gap between the lines',
  'Flame Bridge': "Don't stand between her two flames",
  'Tine Lash': 'Step off the red mark, but stay near her flame',
  'Fork Leap': 'She jumps: get out of the red ring',
  'Bellow Slam': '',
};

/** One fight's memory of what has been said. */
export class ForkWords {
  private said = new Set<string>();

  /** What her move asks, the first time; '' once said; undefined when this isn't one of her moves. */
  line(w: World, move: string, given = ''): string | undefined {
    if (heroDown(w) && move in FORK_LINES) return ''; // down: nothing is shown, so it isn't used up (step 5zzzx)
    if (!(move in FORK_LINES)) return undefined;
    // Batch 16 step 5zzzv: Bellow Slam on you with your guard ready is a button to press now, so it says so each time.
    if (this.said.has(move) && !(move === 'Bellow Slam' && w.bellowSlamTarget === w.acting && guardLit(w))) return '';
    this.said.add(move);
    return given || FORK_LINES[move] || tankHitLine(w, w.bellowSlamTarget, 'her');
  }

  /**
   * A big hit landed on you under this name ("Third Tine!", "Fork Fire ×2!"): its answer is worth saying again. Not
   * Bellow Slam: it always lands on its tank.
   */
  hit(name: string): void {
    const move = name.replace(/( ×\d+)?!$/, '');
    if (move !== 'Bellow Slam') this.said.delete(move);
  }
}
