/**
 * Batch 5 step 1 (docs/design/ashvents-foes.md, pressworks-foes.md): the Ashvents' and the Pressworks' own foes wear the
 * body of the foe they fight as (LIKE in sim/content/enemies.ts), re-glazed in their place's colour until visuals draws
 * them their own (batch 5 step 4). The glaze changes hue and saturation part way and keeps each pixel's brightness and
 * alpha, so outlines, glow marks and the foe contrast rule survive. Shared by the 2D sheets and the 3D pixel sets.
 */
import type { EnemyKind } from '../sim/content/enemies';

/** Ashvents: sulphur from the vents. Pressworks: the Court's seal-wax red. */
export const GLAZE = { ashvents: '#b0a040', pressworks: '#a0394a' } as const;

/** New kind -> the texture key it re-glazes and its glaze. `splitPotB` is the second Split Pot (as emberTwinB). */
export const REGLAZE: Record<string, { from: string; glaze: string }> = {
  clinker: { from: 'cinderhound', glaze: GLAZE.ashvents },
  chimneyPot: { from: 'emberSpitter', glaze: GLAZE.ashvents },
  fireScreen: { from: 'glassWarden', glaze: GLAZE.ashvents },
  firebox: { from: 'cinderBrute', glaze: GLAZE.ashvents },
  smoker: { from: 'sluiceCrawler', glaze: GLAZE.ashvents },
  splitPot: { from: 'emberTwin', glaze: GLAZE.ashvents },
  splitPotB: { from: 'emberTwinB', glaze: GLAZE.ashvents },
  mallet: { from: 'ashbuck', glaze: GLAZE.pressworks },
  handPress: { from: 'cinderBrute', glaze: GLAZE.pressworks },
  greasePot: { from: 'acolyte', glaze: GLAZE.pressworks },
  pressWeight: { from: 'husk', glaze: GLAZE.pressworks },
  mould: { from: 'rift', glaze: GLAZE.pressworks },
  blank: { from: 'ashling', glaze: GLAZE.pressworks },
} satisfies Record<string, { from: string; glaze: string }> & Partial<Record<EnemyKind, unknown>>;

/** How much of the glaze's colour each pixel takes (1 = all of it, as the old wrackGlaze). */
export const GLAZE_MIX = 0.75;

/** A re-glazed copy of `src` (same size). */
export function glazeCanvas(src: HTMLCanvasElement, colour: string, mix = GLAZE_MIX): HTMLCanvasElement {
  const w = src.width, h = src.height;
  const tint = document.createElement('canvas');
  tint.width = w; tint.height = h;
  const t = tint.getContext('2d')!;
  t.drawImage(src, 0, 0);
  t.globalCompositeOperation = 'color';
  t.fillStyle = colour;
  t.fillRect(0, 0, w, h);
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const o = out.getContext('2d')!;
  o.drawImage(src, 0, 0);
  o.globalAlpha = mix;
  o.drawImage(tint, 0, 0);
  o.globalAlpha = 1;
  o.globalCompositeOperation = 'destination-in';
  o.drawImage(src, 0, 0);
  return out;
}
