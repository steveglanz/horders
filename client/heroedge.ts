/**
 * Batch 16 step 5zzf (5zze panel: 5 of 8 testers lost sight of their own hero under foes): your hero always draws on top,
 * and while other bodies fill enough of the space it is drawn in, a green line runs round it. Alone it has no line, so
 * an open fight shows nothing extra. The 2D view (GameScene.ts) and the 3D view (hd2d/renderer.ts) share this rule.
 */
export const HERO_EDGE = {
  /** The line comes on when bodies cover this share of your figure's box, and goes off below `off` (no flicker at the edge). */
  on: 0.3, off: 0.15,
  /** Seconds the line takes to fade in or out. */
  fade: 0.12,
  /** The share of a sprite's frame its body fills (the rest is empty margin), across and up. */
  bodyW: 0.7, bodyH: 0.85,
  /** The line's thickness in the 2D view, world units. */
  px2d: 2.6,
};

/** A drawn body on screen: centre x, middle y, full width and height (any one unit). */
export interface BodyBox { x: number; y: number; w: number; h: number }

/** The share (0..1) of box `a` that box `b` covers. */
export function coverOf(a: BodyBox, b: BodyBox): number {
  const w = Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2);
  const h = Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2);
  return w > 0 && h > 0 ? (w * h) / (a.w * a.h) : 0;
}

/** One view's line: feed it the summed cover each frame; `k` (0..1) is how strongly to draw it. */
export class HeroEdge {
  k = 0;
  private on = false;
  step(cover: number, dt: number): number {
    this.on = cover >= (this.on ? HERO_EDGE.off : HERO_EDGE.on);
    const d = dt / HERO_EDGE.fade;
    this.k = this.on ? Math.min(1, this.k + d) : Math.max(0, this.k - d);
    return this.k;
  }
}
