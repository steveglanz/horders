/**
 * Batch 8 step 2a (cold start, docs/design/roadmap.md): the coming delve's 3D view, drawn once out of sight while the
 * title or the hub waits, so its shader programs are compiled before Delve (client/hd2d/api.ts prewarmHd2d).
 *
 * The stand-in is a fresh World on the options the next delve will use (for a fresh save the opening: the Kiln,
 * tier 1, the Emberwright's teaching route on its small map), so the room, the map, the lights and the hero are the
 * ones the run draws and every program it needs is built. Its own seed: only the program keys need to match.
 */
import type Phaser from 'phaser';
import { World, type WorldOptions } from '../sim/world';
import { prewarmHd2d } from './hd2d/api';
import { FRAMES, SPRITE_RES } from './textures';
import { display } from './settings';
import { lightNow } from './gfxauto';

/** World units per texture pixel, as GameScene's BASE. */
const BASE = 1.15 / SPRITE_RES;

export function prewarm3d(game: Phaser.Game, opts: () => WorldOptions | null): void {
  prewarmHd2d(() => {
    const o = opts();
    const parent = game.canvas?.parentElement;
    if (!o || !parent) return null;
    const w = new World({ ...o, seed: 1 });
    const tex = game.textures;
    // The 2D sheets the 3D view borrows for foes that have no pixel art yet (GameScene.frameCanvas, without its cache).
    const frame = (key: string, n: number): HTMLCanvasElement | null => {
      if (!tex.exists(key)) return null;
      const f = tex.getFrame(key, String(n)) ?? tex.getFrame(key);
      const src = f?.source.image as CanvasImageSource | undefined;
      if (!f || !src) return null;
      const c = document.createElement('canvas');
      c.width = f.cutWidth; c.height = f.cutHeight;
      c.getContext('2d')!.drawImage(src, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, f.cutWidth, f.cutHeight);
      return c;
    };
    // The floor bridge's material (GameScene's 2D floor layer): a blank canvas builds the same program.
    const floorCv = document.createElement('canvas');
    floorCv.width = floorCv.height = 4;
    return {
      parent,
      place: w.dungeonId,
      saver: lightNow(display.graphics),
      adapter: {
        world: () => w,
        alpha: () => 1,
        enemyTex: (i) => w.enemies[i]?.kind ?? '',
        frame,
        frames: (key) => FRAMES[key] ?? 1,
        texScale: BASE,
        heroName: (i) => w.heroes[i]?.name ?? '',
        kindTex: (kind) => kind,
        floor: () => ({ canvas: floorCv, span: 10, stamp: 0 }),
      },
      // Fix 3e: the wake screen's step (title, 0, 1) while it shows, so the warm-up's long blocks fall as a line comes up.
      step: () => {
        const wake = document.getElementById('wake');
        return wake && !wake.hidden ? wake.dataset.step ?? '' : null;
      },
    };
  });
}
