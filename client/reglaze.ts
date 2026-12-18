/**
 * Batch 5 step 1 (docs/design/ashvents-foes.md, pressworks-foes.md): the Ashvents' and the Pressworks' own foes wear the
 * body of the foe they fight as (LIKE in sim/content/enemies.ts), re-glazed in their place's colour until visuals draws
 * them their own (batch 5 step 4). The glaze changes hue and saturation part way and keeps each pixel's brightness and
 * alpha, so outlines, glow marks and the foe contrast rule survive. Shared by the 2D sheets and the 3D pixel sets.
 */
import type { EnemyKind } from '../sim/content/enemies';

/** Ashvents: sulphur from the vents. Pressworks: the Court's seal-wax red. */
export const GLAZE = { ashvents: '#b0a040', pressworks: '#a0394a', crucible: '#c87a5a', hoard: '#d8b040', smeltery: '#6a7a8c', flue: '#5a4a6a' } as const;
// Batch 5 step 2 (raid-foes.md): Crucible rose copper, Strongroom ember gold, Smeltery cooled-iron blue grey, Flue soot violet.

/**
 * New kind -> the texture key it re-glazes and its glaze. `splitPotB` is the second Split Pot (as emberTwinB). `pix`, when
 * set, is the 3D pixel set to glaze instead of `from`'s: the foe's own clay shape (client/hd2d/kitashvents.ts, ashventsdrawn.ts and kitraids.ts, teams/visuals.md
 * item 25), glazed in its place's colour like the rest of its place. The 2D view still re-glazes `from`. `mix` (default
 * GLAZE_MIX) is how much of the glaze the 3D set takes; 0 for the Smeltery's and the Flue's drawn sets
 * (client/hd2d/raidsdrawn.ts), which have their place's colours drawn in.
 */
export const REGLAZE: Record<string, { from: string; glaze: string; pix?: string; mix?: number }> = {
  clinker: { from: 'cinderhound', glaze: GLAZE.ashvents, pix: 'clinkerClay' },
  chimneyPot: { from: 'emberSpitter', glaze: GLAZE.ashvents, pix: 'chimneyClay' },
  fireScreen: { from: 'glassWarden', glaze: GLAZE.ashvents, pix: 'screenClay' },
  firebox: { from: 'cinderBrute', glaze: GLAZE.ashvents, pix: 'fireboxClay' },
  smoker: { from: 'sluiceCrawler', glaze: GLAZE.ashvents, pix: 'smokerClay' },
  splitPot: { from: 'emberTwin', glaze: GLAZE.ashvents, pix: 'splitClay' },
  splitPotB: { from: 'emberTwinB', glaze: GLAZE.ashvents, pix: 'splitClayB' },
  mallet: { from: 'ashbuck', glaze: GLAZE.pressworks },
  handPress: { from: 'cinderBrute', glaze: GLAZE.pressworks },
  greasePot: { from: 'acolyte', glaze: GLAZE.pressworks },
  pressWeight: { from: 'husk', glaze: GLAZE.pressworks },
  mould: { from: 'rift', glaze: GLAZE.pressworks },
  blank: { from: 'ashling', glaze: GLAZE.pressworks },
  // Batch 5 step 2: the four raids.
  dross: { from: 'cinderhound', glaze: GLAZE.crucible, pix: 'drossClay' },
  skimPot: { from: 'sluiceCrawler', glaze: GLAZE.crucible },
  stirrer: { from: 'cinderBrute', glaze: GLAZE.crucible },
  spillPan: { from: 'rift', glaze: GLAZE.crucible },
  drip: { from: 'ashling', glaze: GLAZE.crucible, pix: 'dripClay' },
  coalScuttle: { from: 'husk', glaze: GLAZE.hoard, pix: 'scuttleClay' },
  tallyJar: { from: 'acolyte', glaze: GLAZE.hoard },
  strongJar: { from: 'cinderBrute', glaze: GLAZE.hoard },
  tithePot: { from: 'emberTwin', glaze: GLAZE.hoard, pix: 'titheClay' },
  tithePotB: { from: 'emberTwinB', glaze: GLAZE.hoard, pix: 'titheClayB' },
  billet: { from: 'ashbuck', glaze: GLAZE.smeltery, pix: 'billetClay', mix: 0 },
  tapPot: { from: 'emberSpitter', glaze: GLAZE.smeltery, pix: 'tapPotClay', mix: 0 },
  platehand: { from: 'cinderBrute', glaze: GLAZE.smeltery, pix: 'platehandClay', mix: 0 },
  flywheel: { from: 'rift', glaze: GLAZE.smeltery, pix: 'flywheelClay', mix: 0 },
  swarf: { from: 'ashling', glaze: GLAZE.smeltery, pix: 'swarfClay', mix: 0 },
  sootBrush: { from: 'cinderhound', glaze: GLAZE.flue, pix: 'sootBrushClay', mix: 0 },
  crier: { from: 'glassWarden', glaze: GLAZE.flue, pix: 'crierClay', mix: 0 },
  beadle: { from: 'cinderBrute', glaze: GLAZE.flue, pix: 'beadleClay', mix: 0 },
  damper: { from: 'emberTwin', glaze: GLAZE.flue, pix: 'damperClay', mix: 0 },
  damperB: { from: 'emberTwinB', glaze: GLAZE.flue, pix: 'damperClayB', mix: 0 },
} satisfies Record<string, { from: string; glaze: string; pix?: string; mix?: number }> & Partial<Record<EnemyKind, unknown>>;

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
  const o = out.getContext('2d', { willReadFrequently: true })!; // CPU canvas: framefill.ts may read it back mid-run (see kit.ts frameOf)
  o.drawImage(src, 0, 0);
  o.globalAlpha = mix;
  o.drawImage(tint, 0, 0);
  o.globalAlpha = 1;
  o.globalCompositeOperation = 'destination-in';
  o.drawImage(src, 0, 0);
  return out;
}
