import type { World } from '../sim/world';
import { clearY, overlaps, type Box } from './besidehero';
import { shown } from './downline';

/**
 * Batch 17 step 11c (23 Dec 2026, two Pressworks testers): "Stand here 3.0" on Cousin Stamp's plate read the same on your
 * turn and a friend's, and the line that says whose it is gives way to "Cracked!" and stage banners. The plate says it
 * itself now, for its whole count. Drawing only. No Phaser, so tests can read it. Words open to Steve's veto.
 */
export interface PlateWord { text: string; mine: boolean }

/** A friend's name longer than this is cut, so the words fit a small phone. */
const NAME_LEN = 12;

/** What the plate says: `turn` is Telegraph.turn (-1: nobody could be called), `left` the seconds until it lands. */
export function plateWord(w: Pick<World, 'acting' | 'heroes' | 'player'>, turn: number, left: number): PlateWord {
  const s = Math.max(0, left).toFixed(1);
  const pressed = (w.player.pressedT ?? 0) > 0;
  if (turn === w.acting && !pressed) return { text: `Your turn! ${s}`, mine: true };
  if (turn !== w.acting && turn >= 0 && turn < w.heroes.length) {
    const n = shown(w.heroes[turn].name);
    return { text: `${n.length > NAME_LEN ? `${n.slice(0, NAME_LEN - 1)}…` : n}'s turn ${s}`, mine: false };
  }
  return pressed ? { text: `Stay out ${s}`, mine: false } : { text: `One hero here ${s}`, mine: false };
}

/** What covers the view, in px from its top left: `top` is the bottom edge of the top panels, `boxes`
 *  the rest; `thin` is the party list while it is faded: the plate shows through it, but words don't print on it. */
export interface PlateHud { W: number; H: number; top: number; boxes: readonly Box[]; banner?: Box; thin?: Box }
/** The words' middle, and an arrow (its middle and heading) when the plate itself is out of sight. */
export interface PlateSpot { x: number; y: number; arrow?: { x: number; y: number; a: number } }

const EDGE = 4;
/** The arrow's disc, half its width with a little air. */
export const PLATE_ARROW = 22;
/** The badge over the circle (a tick, a cross or "!") ends this far above its rim. */
const BADGE = 28;

const clamp = (v: number, lo: number, hi: number): number => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));

/**
 * Where the plate's words go: under its rim, or over its badge where a panel, a banner or the screen's edge is in the way.
 * When the plate's middle is off screen or behind a panel, an arrow stands at the nearest clear spot, pointing at it, with
 * the words beside it. `p`: the plate's middle on screen; `r`: its half height there; `hw`, `h`: the words' half width and height.
 */
export function platePlace(p: { x: number; y: number }, r: number, hw: number, h: number, hud: PlateHud): PlateSpot {
  const { W, H, top, boxes, banner, thin } = hud;
  const all = [...boxes, banner, thin].filter((q) => !!q);
  const at = (x: number, y: number): Box => ({ l: x - hw, r: x + hw, t: y - h / 2, b: y + h / 2 });
  const free = (b: Box, not: readonly Box[]): boolean => b.t >= top && b.b <= H && !not.some((q) => overlaps(b, q));
  const words = (x: number, ys: readonly number[], not: readonly Box[]): { x: number; y: number } => {
    const wx = clamp(x, hw + EDGE, W - hw - EDGE);
    for (const y of ys) {
      if (free(at(wx, y), not)) return { x: wx, y };
      // A step aside, no more than half their width, before they leave the plate.
      for (const q of not) for (const sx of [q.l - hw - 1, q.r + hw + 1]) {
        if (Math.abs(sx - wx) <= hw && sx - hw >= 0 && sx + hw <= W && free(at(sx, y), not)) return { x: sx, y };
      }
    }
    const y0 = clamp(ys[0], top + h / 2 + EDGE, H - h / 2 - EDGE);
    const near = clearY(at(wx, y0), not, top, H, EDGE);
    if (near !== undefined) return { x: wx, y: near };
    // The column is full (the party list over the buttons, on a small phone): beside what is in the way.
    for (const q of not) for (const sx of [q.r + hw + EDGE, q.l - hw - EDGE]) {
      if (sx - hw >= 0 && sx + hw <= W && free(at(sx, y0), not)) return { x: sx, y: y0 };
    }
    return { x: wx, y: y0 };
  };
  const inset = 12;
  const seen = p.x > inset && p.x < W - inset && p.y > top + inset && p.y < H - inset
    && !boxes.some((q) => p.x > q.l && p.x < q.r && p.y > q.t && p.y < q.b);
  if (seen) return words(p.x, [p.y + r + EDGE + h / 2, p.y - r - BADGE - h / 2], all);
  const R = PLATE_ARROW;
  const ok = (x: number, y: number): boolean => x >= R && x <= W - R && y >= top + R && y <= H - R
    && !all.some((q) => overlaps({ l: x - R, r: x + R, t: y - R, b: y + R }, q));
  const cx = clamp(p.x, R, W - R), cy = clamp(p.y, top + R, H - R);
  // The nearest clear spot to the plate: at the edge itself, or just past a side of what is in the way there.
  const spots = [{ x: cx, y: cy }];
  for (const q of all) spots.push({ x: q.r + R, y: cy }, { x: q.l - R, y: cy }, { x: cx, y: q.t - R }, { x: cx, y: q.b + R });
  const e = spots.filter((q) => ok(q.x, q.y)).sort((m, n) => Math.hypot(m.x - p.x, m.y - p.y) - Math.hypot(n.x - p.x, n.y - p.y))[0] ?? spots[0];
  const disc: Box = { l: e.x - R, r: e.x + R, t: e.y - R, b: e.y + R };
  return { ...words(e.x, [disc.b + h / 2 + 1, disc.t - h / 2 - 1], [...all, disc]), arrow: { ...e, a: Math.atan2(p.y - e.y, p.x - e.x) } };
}
