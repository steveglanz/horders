/**
 * Batch 16 step 5ze (5z panel, small things): two pure layout rules the 2D (and 3D, for signs) view uses.
 *
 * - heroBehindBoss: your hero in a boss's body, with your feet above hers on screen, sorts behind her (as the 3D view's
 *   depth does), and she fades to BEHIND_BOSS_ALPHA so you still see yourself.
 * - placeBeside: the fork's two door signs, each slid in from the screen edge it would run off, could land on the same
 *   edge and print over each other ("Easy doorard door", min-maxer, mm-015-d3-doors.png). The second sign moves beside
 *   the first, or above it when the screen has no room for both side by side.
 */

/** How see-through a boss is drawn while your hero stands behind her. */
export const BEHIND_BOSS_ALPHA = 0.55;

/** Batch 16 step 5zk: behind a boss, a pale copy of your hero draws over her at this alpha, so you never lose yourself. */
export const BEHIND_GHOST_ALPHA = 0.6;
export const BEHIND_GHOST_TINT = 0xfff0c8;

/**
 * True when the hero (sprite centre hx, hy; feet 22 below) stands inside the boss's drawn body (centre bx, by; size
 * bw x bh; feet at by + 0.85 r, where her shadow sits) and behind her (feet above hers).
 */
export function heroBehindBoss(hx: number, hy: number, bx: number, by: number, bw: number, bh: number, r: number): boolean {
  if (Math.abs(hx - bx) > bw * 0.4 || Math.abs(hy - by) > bh * 0.45) return false;
  return hy + 22 < by + r * 0.85;
}

/** A sign's box: centre x, bottom y (signs hang from their bottom edge), half width, height. */
export interface SignBox { x: number; y: number; half: number; h: number }

/**
 * Where sign b goes so it does not print over sign a, kept inside [lo, hi] across. Unchanged when they don't touch.
 * Beside a on b's own side first, then on the other side, else stacked above a.
 */
export function placeBeside(a: SignBox, b: SignBox, lo: number, hi: number, gap: number): { x: number; y: number } {
  const touch = Math.abs(a.x - b.x) < a.half + b.half + gap && Math.abs(a.y - b.y) < Math.max(a.h, b.h) + gap;
  if (!touch) return { x: b.x, y: b.y };
  const d = a.half + b.half + gap;
  const fits = (x: number) => x - b.half >= lo && x + b.half <= hi;
  const first = b.x >= a.x ? 1 : -1;
  for (const side of [first, -first]) {
    const x = a.x + side * d;
    if (fits(x)) return { x, y: b.y };
  }
  return { x: a.x, y: a.y - a.h - gap };
}
