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
