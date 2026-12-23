/**
 * Batch 16 step 5zzv (5zzr panel, 22 Dec 2026): keeping your own hero and what is on top of it readable. Drawing only:
 * nothing here moves a foe in the sim. No Phaser, so tests can read it.
 */
export interface Box { l: number; r: number; t: number; b: number }

export const BESIDE = {
  /** A foe is drawn at least this share of "just touching" away from your hero, so about half its body or more shows. */
  apart: 0.65,
  /** The most a foe is drawn off its own spot, world units. */
  most: 28,
  /** How far past your hero's middle a foe must be to change the side it steps to. */
  flip: 8,
  /** Seconds the step aside takes to ease in and out (it never jumps when you walk through a foe). */
  ease: 0.14,
};

/**
 * Kid: "The monster hides under my guy. The Crock was under me". How far to draw a foe to the side of its spot. Sideways
 * only: pushed up or down, its health bar lands on your hero. `dx`, `dy`: the foe from the hero; `rx`, `ry`: half the two
 * bodies' widths and heights together; `side`: 1 right of your hero, -1 left (sideOf).
 */
export function stepAside(dx: number, dy: number, rx: number, ry: number, side: number): number {
  const room = BESIDE.apart * BESIDE.apart - (dy / ry) * (dy / ry);
  if (room <= 0) return 0;
  const x = side * rx * Math.sqrt(room) - dx;
  return x * side <= 0 ? 0 : side * Math.min(BESIDE.most, x * side);
}

/** The side a foe steps to: the one it stands on, changed only once it is clearly on the other, so it doesn't flip about. */
export function sideOf(dx: number, was: number): number {
  return Math.abs(dx) > BESIDE.flip ? Math.sign(dx) : was || (dx < 0 ? -1 : 1);
}

/**
 * Three testers: damage numbers over your own hero hide it. The x for the middle of a number `half` wide that would land
 * on the hero's box: beside it, on the side the number is already on. Its own x when it is clear.
 */
export function besideHero(x: number, half: number, t: number, b: number, hero: Box, gap: number): number {
  if (x + half <= hero.l || x - half >= hero.r || b <= hero.t || t >= hero.b) return x;
  return x < (hero.l + hero.r) / 2 ? hero.l - half - gap : hero.r + half + gap;
}

export function overlaps(a: Box, b: Box): boolean {
  return a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
}

/**
 * Batch 16 step 5zzz: the middle height for a word that must not print on any of `taken`: its own when it is clear, else the
 * nearest clear spot above or below one of them, between `top` and `bottom`. Undefined when there is no such spot.
 */
export function clearY(m: Box, taken: readonly Box[], top: number, bottom: number, gap: number): number | undefined {
  const y0 = (m.t + m.b) / 2, hh = (m.b - m.t) / 2;
  const near = taken.filter((q) => m.l < q.r && m.r > q.l);
  const clear = (y: number) => near.every((q) => y + hh <= q.t || y - hh >= q.b);
  if (clear(y0)) return y0;
  let best: number | undefined, far = Infinity;
  for (const q of near) for (const y of [q.t - hh - gap, q.b + hh + gap]) {
    const d = Math.abs(y - y0);
    if (d < far && y - hh >= top && y + hh <= bottom && clear(y)) { far = d; best = y; }
  }
  return best;
}

/**
 * Batch 17 step 11f: the middle of a word (`hw`, `hh`: half its size) that would print under the buttons in the corner: slid to
 * their left when it fits there (its left edge at `left` or more) without landing on any of `taken`, else just above them.
 * Its own spot when it is clear of them.
 */
export function offButtons(m: { x: number; y: number; hw: number; hh: number }, bar: Box, left: number, gap: number, taken: readonly Box[]): { x: number; y: number } {
  const at = (x: number, y: number): Box => ({ l: x - m.hw, r: x + m.hw, t: y - m.hh, b: y + m.hh });
  if (!overlaps(at(m.x, m.y), bar)) return { x: m.x, y: m.y };
  const x = bar.l - gap - m.hw;
  if (x - m.hw >= left && !taken.some((q) => overlaps(at(x, m.y), q))) return { x, y: m.y };
  return { x: m.x, y: bar.t - gap - m.hh };
}
