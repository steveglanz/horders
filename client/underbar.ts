/**
 * Batch 17 step 7 (5zzt's leftover): foes hidden behind a phone's action bar. The bar covers the bottom right corner of the
 * view, and a foe there got no edge arrow, because it is not off screen. It gets the same red mark, at the bar's edge
 * nearest to it, pointing in at it. No Phaser, so tests can read it. Any unit: page px in 3D, world units in 2D.
 */
export interface UnderBar { x: number; y: number; big: boolean }
export interface BarMark { x: number; y: number; a: number; n: number; big: boolean }

/** Whether a spot is behind the bar, which runs from (left, top) to the view's bottom right corner. */
export const isUnderBar = (x: number, y: number, bar: { left: number; top: number } | undefined): boolean => !!bar && x > bar.left && y > bar.top;

/** One mark for the foes nearer the bar's left edge and one for those nearer its top edge, `pad` outside it. */
export function barMarks(foes: readonly UnderBar[], bar: { left: number; top: number }, bottom: number, pad: number): BarMark[] {
  const out: BarMark[] = [];
  for (const left of [true, false]) {
    const l = foes.filter((f) => (f.x - bar.left <= f.y - bar.top) === left);
    if (!l.length) continue;
    const mx = l.reduce((s, f) => s + f.x, 0) / l.length, my = l.reduce((s, f) => s + f.y, 0) / l.length;
    out.push({
      x: left ? bar.left - pad : mx,
      y: left ? Math.min(my, bottom - pad) : bar.top - pad,
      a: left ? 0 : Math.PI / 2,
      n: l.length,
      big: l.some((f) => f.big),
    });
  }
  return out;
}
