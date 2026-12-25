import { SIZE } from './style';

/**
 * The camera rule (vision v2, Checkpoint 2, pillar 4 "big in the hand"): your hero stands SIZE.heroPx (56 to 64 px since 20 Dec 2026; 70 to 80 before)
 * tall on a 390x844 phone. That band in client/style.ts is the one hero-height number (polish.md F5). Before this, a Halls room zoomed out until the whole room fit, which shrank the hero to about 39 px
 * (tools/heroheight.cjs, 27 Nov). Now a room may zoom out only while the hero stays at least HERO_MIN_PX tall; foes
 * left outside the view get edge arrows instead (GameScene.foeEdgeMarks3d).
 * 11 Dec 2026 (Steve: the hero looked small and thin beside the Kiln foes): heroes draw on the foes' pixel grid at their
 * packs' own size, heroPx measures the figure itself (not its canvas), and the floor rose from 70 to 85 px.
 * 18 Dec 2026 (batch 15 step 8): 85 px was the 430x932 reading (81-85 px there); at 390x844 the hero measures
 * 73.7 px in a room and 77.2 px in a corridor, inside the band. The floor is now the band's top, 80 px: the room fit
 * pulls back only on screens where the hero already stands taller than the band, so on a 390x844 phone (and smaller)
 * it never zooms out and the hero keeps its full size.
 */
export const HERO_MIN_PX = SIZE.heroPx[1];

/** The room fit's ceiling: how far the camera may pull back given the hero's height (CSS px) at zoom 1. */
export function zoomCap(heroPxAtOne: number): number {
  if (!(heroPxAtOne > 0)) return 1;
  return Math.max(1, heroPxAtOne / HERO_MIN_PX);
}

/** The Halls room fit (client/hallsview.ts): zoom out to show the room, up to 2x and never past the cap. */
export function roomZoom(roomR: number, view: number, cap: number): number {
  return Math.max(1, Math.min(2, cap, (2 * (roomR + 40)) / view));
}

/**
 * Batch 16 step 5zzzzzn (5zzzzzl panel, 25 Dec 2026: "half the screen is black" when you fight at a room's edge): in a
 * fight the camera leans toward the room. `gain` is how much of the way it goes to the middle of the floor in view
 * (1 = that middle sits mid-screen); your hero never comes nearer to a side than `side` of the picture's width; `ease` is
 * how fast it follows (1/s), slower than bossInView, so stepping along a wall doesn't swing the picture; `keep` is the room (world units) a foe or mark near you keeps from the edge.
 * `wall` and `arenaWall`: how far behind a room's far edge, and a boss arena's, its standing wall fills the 3D picture.
 */
export const LEAN = { gain: 1.4, side: 0.2, ease: 2.2, keep: 45, wall: 200, arenaWall: 300, cols: 13, rows: 21 };

/** What the camera sees round your hero, in world units: to either side, up and down. */
export interface LeanView { side: number; up: number; down: number }

/**
 * `onFloor`, and the far wall standing `deep` behind it (3D): what is not dark in the picture. Counting the floor alone, the
 * camera left the far wall of a raid's arena for the dark below its near edge (group places and raids, 25 Dec 2026).
 */
export function withWall(onFloor: (x: number, y: number) => boolean, deep: number): (x: number, y: number) => boolean {
  return (x, y) => onFloor(x, y) || onFloor(x, y + deep / 2) || onFloor(x, y + deep);
}

/** Where the camera leans (world units) for a hero at (px, py): toward the middle of the floor in view. 0, 0 in mid-room. */
export function roomLean(onFloor: (x: number, y: number) => boolean, px: number, py: number, v: LeanView): { x: number; y: number } {
  let n = 0, sx = 0, sy = 0;
  for (let j = 0; j < LEAN.rows; j++) for (let i = 0; i < LEAN.cols; i++) {
    const dx = ((i + 0.5) / LEAN.cols * 2 - 1) * v.side, dy = -v.up + ((j + 0.5) / LEAN.rows) * (v.up + v.down);
    if (onFloor(px + dx, py + dy)) { n++; sx += dx; sy += dy; }
  }
  if (!n) return { x: 0, y: 0 };
  const most = v.side * (1 - 2 * LEAN.side), mid = (v.down - v.up) / 2;
  return { x: Math.max(-most, Math.min(most, (sx / n) * LEAN.gain)), y: (sy / n - mid) * LEAN.gain };
}

/** The lean `to`, held back so that no spot of `near` (world units from your hero) that shows without it leaves the picture, LEAN.keep to spare. */
export function leanKeeping(near: { x: number; y: number }[], to: { x: number; y: number }, v: LeanView): { x: number; y: number } {
  let { x, y } = to;
  for (const q of near) {
    if (x > 0) x = Math.min(x, Math.max(0, q.x + v.side - LEAN.keep)); else x = Math.max(x, Math.min(0, q.x - v.side + LEAN.keep));
    if (y > 0) y = Math.min(y, Math.max(0, q.y + v.up - LEAN.keep)); else y = Math.max(y, Math.min(0, q.y - v.down + LEAN.keep));
  }
  return { x, y };
}
