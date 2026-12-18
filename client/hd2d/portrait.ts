/**
 * Batch 13 step 6c: the hub's world boss portrait from the 3D look's own pixel art. The card drew the boss with
 * client/textures.ts drawWorldBossPortrait (the 2D look's smooth sheet), the last textures.ts picture the 3D look still
 * showed. With the 3D look on, the hub now asks the loaded renderer for the boss's standing frame instead; the 2D look
 * (and a failed 3D load) keeps the old portrait, unchanged, until Steve answers the sprite card (docs/design/sprites-2d.md).
 */
import { slagSets } from './slag48';
import { colossusSets } from './colossus48';
import { glutSets } from './glut48';
import { regentSets } from './regent48';

type Frame = { m: HTMLCanvasElement; w: number; h: number };
type Sets = Record<string, Record<string | number, Frame>>;

/** Server name -> the pixel set the raid fight draws him with. Old Ashmaw is Old Vorhulm's name until migration 0007 runs. */
const BOSS: Record<string, [() => Sets, string]> = {
  'Grandmother Slag': [slagSets as () => Sets, 'slagCroneRaid'],
  'The Cinder Colossus': [colossusSets as () => Sets, 'colossusRaid'],
  'Old Vorhulm': [glutSets as () => Sets, 'vorhulm'],
  'Old Ashmaw': [glutSets as () => Sets, 'vorhulm'],
  'The Furnace Regent': [regentSets as () => Sets, 'regentRaid'],
};

/** The opaque box of a frame (its sets carry padding round the figure). */
function box(c: HTMLCanvasElement): { x: number; y: number; w: number; h: number } {
  const d = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    if (d[(y * c.width + x) * 4 + 3] < 40) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < 0 ? { x: 0, y: 0, w: c.width, h: c.height } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/**
 * Draws the boss's first standing frame, its whole figure fitted into a `px` square (feet on the bottom edge, centred).
 * Whole-number scales stay crisp; a figure bigger than the square is shrunk smoothly, like any picture.
 */
export function drawBossPortrait(ctx: CanvasRenderingContext2D, px: number, name: string): boolean {
  const b = BOSS[name];
  if (!b) return false;
  const set = b[0]()[b[1]];
  const f = set && (set[0] ?? set.idle0);
  if (!f) return false;
  const src = f.m, r = box(src);
  let k = Math.min(px / r.w, px / r.h);
  if (k >= 1) k = Math.floor(k);
  const w = Math.round(r.w * k), h = Math.round(r.h * k);
  ctx.save();
  ctx.clearRect(0, 0, px, px);
  ctx.imageSmoothingEnabled = k < 1;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, r.x, r.y, r.w, r.h, Math.round((px - w) / 2), px - h, w, h);
  ctx.restore();
  return true;
}
