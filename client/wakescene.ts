/**
 * The title's picture: Wick before you, painted by the town's own painter (client/townscene.ts). No window is lit, nobody
 * is out, and the Hearthkeeper sits up with the last coal. Her two lines come from her (the bubble's --kx and --ky).
 *
 * The 3D view warms up behind the title (client/prewarm3d.ts) and a tap must land at once, so a slow phone gets fewer
 * frames, and a player who asked for less motion gets one.
 */
import type { TownState } from './town';
import { SCENE_FPS, SCENE_H, SCENE_W, TownPainter, WAKE_SPOT } from './townscene';

const DARK: TownState = { lit: { forge: false, trade: false, long: false, board: false, journal: false }, heat: 0 };

/** Where the scene goes on a screen: art pixels to CSS pixels, the fire's place, and the night past the scene's edges. */
export function wakeLayout(w: number, h: number, dpr: number): { s: number; x: number; y: number; padX: number; padTop: number } {
  const side = w > h && h < 600, wide = w > h && !side;
  // About 130 art pixels across a phone held upright, 150 up a phone on its side, 230 up a desk's screen; whole screen pixels only.
  const s = Math.max(1, Math.round((side ? h / 150 : wide ? h / 230 : Math.max(w / 130, h / 330)) * dpr) / dpr);
  const { x: fx, y: fy } = WAKE_SPOT.fire;
  // The fire stands low; the ground must reach the screen's foot.
  const fireY = Math.max(h - (SCENE_H - fy) * s, h * 0.72), fireX = side ? w * 0.62 : w / 2;
  const x = Math.round((fireX - fx * s) * dpr) / dpr, y = Math.round((fireY - fy * s) * dpr) / dpr;
  return { s, x, y, padX: Math.max(0, Math.ceil(Math.max(x, w - x - SCENE_W * s) / s)), padTop: Math.max(0, Math.ceil(y / s)) };
}

/** Paints the scene into #wake's canvas until the returned function is called. */
export function paintWake(root: HTMLElement): () => void {
  const cv = root.querySelector<HTMLCanvasElement>('.wake-town'), g = cv?.getContext('2d');
  if (!cv || !g) return () => {};
  let painter: TownPainter, image: ImageData, frame = 0, timer = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const paint = (): number => {
    const t = performance.now();
    painter.frame(DARK, frame);
    g.putImageData(image, 0, 0);
    return performance.now() - t;
  };
  const fit = (): void => {
    const { s, x, y, padX, padTop } = wakeLayout(root.clientWidth, root.clientHeight, devicePixelRatio || 1);
    painter = new TownPainter(padX, padTop);
    image = new ImageData(painter.rgba, painter.w, painter.h);
    cv.width = painter.w; cv.height = painter.h;
    cv.style.cssText = `left:${x - padX * s}px;top:${y - padTop * s}px;width:${painter.w * s}px;height:${painter.h * s}px`;
    root.style.setProperty('--kx', `${Math.round(x + WAKE_SPOT.keeper.x * s)}px`);
    root.style.setProperty('--ky', `${Math.round(y + WAKE_SPOT.keeper.y * s)}px`);
    paint();
  };
  const next = (): void => {
    let ms = 0;
    if (!document.hidden) { frame++; ms = paint(); }
    // A frame never takes more than an eighth of the time.
    timer = window.setTimeout(next, Math.max(1000 / SCENE_FPS, ms * 8));
  };
  fit();
  if (!still) timer = window.setTimeout(next, 1000 / SCENE_FPS);
  window.addEventListener('resize', fit);
  return () => { clearTimeout(timer); window.removeEventListener('resize', fit); };
}
