/**
 * Variety V4 (12 Dec 2026, "Tonight in the Kiln"): each Heat (the Court's Mood, sim/content/heat.ts) gives the delve's
 * floors its own look, so two delves in a row look different before a foe wakes. Floor only, in the floor's own textures
 * (3D: halls3d.ts paints it into the tile canvases; 2D: hallsview.ts adds it to the floor it draws once), so no draw
 * call is added. Pixel art in the "fired clay, one hand" ramps (client/propart.ts); red means bad and green good, so no
 * Heat paints either.
 *
 * - Stone Floor: loose pebbles. Vent Floor: soot rings round tiny vent mouths. Quick Study: chalk tally marks.
 * - Rich Haul: dropped coins. Thick Steam: damp patches and droplets. High Sun: slanted bars of sunlight.
 * - Bright Coal: coal lumps with a lit heart. Slack Water: long, still sheen lines.
 */
import type { HeatId } from '../sim/content/heat';

/** tools/kit/glaze.py ramps (as client/propart.ts), darkest first. */
const ASH = ['#2c2427', '#4a4044', '#6f6467', '#9b8f8c', '#c9bcb2', '#efe5d6'];
const GOLD = ['#3d2a10', '#6e4c1a', '#a8792c', '#ddb255', '#f6e19a'];
const EMBER = ['#5c1010', '#a3221b', '#e0502a', '#ff9440', '#ffd870'];
const FROST = ['#1c2830', '#33495a', '#577587', '#7f9fb2', '#a9c8d8', '#dcebf2'];
const INK = '#140f12';
/** Quick Study's chalk tallies (fix 5b): worn chalk, not white. */
const CHALK = ASH[3], CHALK_A = 0.45;

/**
 * Kid playtest 13 Dec: Vent Floor's soot rings (and Bright Coal's lumps) read as traps, and a 12-year-old walked round
 * them. The Heat's banner adds this line, and the vent marks lost their orange mouth (orange reads as hot).
 */
export const HEAT_FLOOR_NOTE: Partial<Record<HeatId, string>> = {
  ventFloor: 'The soot rings on the floor are only marks: they never hurt.',
  brightCoal: 'The coal lumps on the floor are only marks: they never hurt.',
};

/** HEAT_FLOOR_NOTE in a few words, for a short phone's one-line banner. */
export const HEAT_FLOOR_SHORT: Partial<Record<HeatId, string>> = {
  ventFloor: 'Rings are safe.',
  brightCoal: 'Lumps are safe.',
};

/** A small seeded rng (one per Heat, so a Heat's floor is the same every time). */
function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) >>> 0; s = Math.imul(s ^ (s >>> 12), 0x297a2d39) >>> 0; return ((s ^ (s >>> 15)) >>> 0) / 4294967296; };
}

const SEED: Record<HeatId, number> = { stoneFloor: 11, ventFloor: 23, quickStudy: 37, richHaul: 41, thickSteam: 53, highSun: 67, brightCoal: 71, slackWater: 89 };

/**
 * Paints `heat`'s look over a tiling floor canvas, in place, and returns it. Every mark wraps round the edges so the
 * tile still tiles. Marks are whole pixels, so a nearest-filtered pixel floor stays crisp.
 */
export function heatFloorCanvas(c: HTMLCanvasElement, heat: HeatId | '' | undefined): HTMLCanvasElement {
  if (!heat || !(heat in SEED)) return c;
  const k = c.getContext('2d');
  if (!k) return c;
  const W = c.width, H = c.height;
  const r = rng(SEED[heat]);
  // One mark pixel is U floor texels (3 on the 208 px pixel floors), so a coin or a pebble reads at phone size in the 3D
  // look; marks snap to that grid, so they stay crisp pixel art. Positions are in mark pixels: the tile is W / U of them.
  const U = Math.max(1, Math.round((3 * W) / 208));
  const px = (x: number, y: number, col: string, a = 1, w = 1, h = 1) => {
    k.globalAlpha = a; k.fillStyle = col;
    x = Math.round(x) * U; y = Math.round(y) * U;
    for (const dx of [0, -W, W]) for (const dy of [0, -H, H]) k.fillRect(x + dx, y + dy, w * U, h * U);
  };
  /** A dithered patch: every other pixel inside an ellipse, all of them in its middle half. */
  const patch = (cx: number, cy: number, rx: number, ry: number, col: string, a: number) => {
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
      const d = (x * x) / (rx * rx) + (y * y) / (ry * ry);
      if (d > 1) continue;
      if (d > 0.35 && ((x + y) & 1)) continue;
      px(cx + x, cy + y, col, a);
    }
  };
  const M = W / U, N = H / U;
  const n = (base: number) => base;
  switch (heat) {
    case 'stoneFloor':
      for (let i = 0; i < n(10); i++) {
        const x = r() * M, y = r() * N, w = 2 + Math.floor(r() * 2), h = 3;
        px(x + 1, y + 1, INK, 0.6, w, h);
        px(x, y, ASH[3], 1, w, h);
        px(x, y, ASH[5], 1, 1, 1);
        if (w > 2) px(x + w - 1, y + h - 1, ASH[1], 1);
      }
      break;
    case 'ventFloor':
      for (let i = 0; i < n(3); i++) {
        const x = r() * M, y = r() * N, R = 4 + Math.floor(r() * 2);
        for (let t = 0; t < 28; t++) { const a = (t / 28) * Math.PI * 2; px(x + Math.cos(a) * R, y + Math.sin(a) * R, INK, 0.7, 1, 2); }
        patch(x, y, 2, 3, INK, 0.9);
        px(x - 1, y, ASH[1], 1, 2, 1);
        px(x, y, ASH[2], 1);
      }
      break;
    case 'quickStudy':
      // Batch 14 fix 5b (18 Dec): in near-white (ASH[5] at 0.7) the tallies read as stray white "THH" letters on the
      // Kiln floor in the phone sweep. Worn chalk now: a mid ash at 0.45, a mark you notice, not a glyph.
      for (let i = 0; i < n(4); i++) {
        const x = r() * M, y = r() * N, tall = 4 + Math.floor(r() * 2);
        for (let j = 0; j < 4; j++) for (let t = 0; t < tall; t++) px(x + j * 2, y + t, CHALK, CHALK_A);
        for (let t = 0; t < 8; t++) px(x - 1 + t, y + tall - 1 - Math.round((t * (tall - 1)) / 7), CHALK, CHALK_A);
      }
      break;
    case 'richHaul':
      for (let i = 0; i < n(5); i++) {
        const x0 = r() * M, y0 = r() * N, pile = 1 + Math.floor(r() * 3);
        for (let j = 0; j < pile; j++) {
          const x = x0 + j * 3 + Math.floor(r() * 2), y = y0 + Math.floor(r() * 3);
          px(x + 1, y + 1, INK, 0.5, 3, 3);
          px(x, y, GOLD[3], 1, 3, 3);
          px(x, y + 2, GOLD[1], 1, 3, 1);
          px(x, y, GOLD[4], 1);
        }
      }
      break;
    case 'thickSteam':
      for (let i = 0; i < n(4); i++) patch(r() * M, r() * N, 6 + Math.floor(r() * 4), 3 + Math.floor(r() * 2), '#0a1418', 0.25);
      for (let i = 0; i < n(14); i++) { const x = r() * M, y = r() * N; px(x, y, FROST[5], 0.7); px(x, y + 1, FROST[2], 0.5); }
      break;
    case 'highSun':
      for (let i = 0; i < n(3); i++) {
        const x0 = r() * M, y0 = r() * N, len = 12 + Math.floor(r() * 7), thick = 3 + Math.floor(r() * 2);
        for (let t = 0; t < len; t++) for (let u = 0; u < thick; u++) if (((t + u) & 1) === 0 || (u > 1 && u < thick - 2)) px(x0 + t + u, y0 + t * 0.5 - u, '#fff2c8', 0.2);
      }
      break;
    case 'brightCoal':
      for (let i = 0; i < n(7); i++) {
        const x = r() * M, y = r() * N, w = 2 + Math.floor(r() * 2);
        px(x + 1, y + 1, INK, 0.5, w, 3);
        px(x, y, ASH[0], 1, w, 3);
        px(x, y - 1, ASH[1], 1, w - 1, 1);
        px(x + 1, y + 1, EMBER[3], 1);
      }
      break;
    case 'slackWater':
      for (let i = 0; i < n(6); i++) {
        const x = r() * M, y = r() * N, len = 6 + Math.floor(r() * 6);
        px(x, y, FROST[5], 0.32, len, 1);
        px(x + 2, y + 2, FROST[4], 0.2, Math.max(3, len - 4), 1);
      }
      break;
  }
  k.globalAlpha = 1;
  return c;
}

/** The 2D floor's version (client/hallsview.ts): a few of the same marks per room, as plain shapes. */
export interface HeatMarks2d {
  fillStyle(color: number, alpha?: number): HeatMarks2d;
  fillRect(x: number, y: number, w: number, h: number): HeatMarks2d;
  fillCircle(x: number, y: number, r: number): HeatMarks2d;
  lineStyle(width: number, color: number, alpha?: number): HeatMarks2d;
  strokeCircle(x: number, y: number, r: number): HeatMarks2d;
  lineBetween(x1: number, y1: number, x2: number, y2: number): HeatMarks2d;
}

const hex = (s: string) => parseInt(s.slice(1), 16);

/** Draws `heat`'s marks in a room of radius `rad` at (cx, cy); `inside` keeps them on the room's floor. */
export function heatMarks2d(g: HeatMarks2d, heat: HeatId | '' | undefined, cx: number, cy: number, rad: number, room: number, inside: (x: number, y: number) => boolean): void {
  if (!heat || !(heat in SEED)) return;
  const r = rng(SEED[heat] * 977 + room * 131 + 7);
  const spots = (count: number, f: (x: number, y: number) => void) => {
    for (let i = 0, tries = 0; i < count && tries < count * 6; tries++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad * 0.82, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      if (!inside(x, y)) continue;
      f(x, y); i++;
    }
  };
  switch (heat) {
    case 'stoneFloor': spots(14, (x, y) => { const s = 5 + r() * 5; g.fillStyle(hex(INK), 0.5).fillCircle(x + 2, y + 2, s); g.fillStyle(hex(ASH[2]), 1).fillCircle(x, y, s); g.fillStyle(hex(ASH[4]), 1).fillCircle(x - s * 0.35, y - s * 0.35, s * 0.3); }); break;
    case 'ventFloor': spots(4, (x, y) => { g.lineStyle(5, hex(INK), 0.45).strokeCircle(x, y, 26); g.fillStyle(hex(INK), 0.8).fillCircle(x, y, 9); g.fillStyle(hex(ASH[2]), 1).fillCircle(x, y, 3); }); break;
    case 'quickStudy': spots(5, (x, y) => { g.lineStyle(2, hex(CHALK), CHALK_A); for (let j = 0; j < 4; j++) g.lineBetween(x + j * 7, y, x + j * 7, y + 20); g.lineBetween(x - 3, y + 18, x + 25, y + 2); }); break;
    case 'richHaul': spots(9, (x, y) => { for (let j = 0; j < 3; j++) { g.fillStyle(hex(GOLD[1]), 1).fillCircle(x + j * 7, y + 2 + (j % 2) * 3, 4.5); g.fillStyle(hex(GOLD[3]), 1).fillCircle(x + j * 7, y + (j % 2) * 3, 4.5); g.fillStyle(hex(GOLD[4]), 1).fillCircle(x + j * 7 - 1.5, y - 1.5 + (j % 2) * 3, 1.5); } }); break;
    case 'thickSteam': spots(5, (x, y) => { g.fillStyle(0x0a1418, 0.22).fillCircle(x, y, 36 + r() * 20); }); spots(24, (x, y) => { g.fillStyle(hex(FROST[5]), 0.6).fillCircle(x, y, 2); }); break;
    case 'highSun': spots(3, (x, y) => { g.lineStyle(26, 0xfff2c8, 0.12).lineBetween(x - 60, y - 30, x + 60, y + 30); }); break;
    case 'brightCoal': spots(12, (x, y) => { g.fillStyle(hex(ASH[0]), 1).fillCircle(x, y, 6); g.fillStyle(hex(EMBER[3]), 1).fillCircle(x + 1, y + 1, 2); }); break;
    case 'slackWater': spots(10, (x, y) => { g.lineStyle(2, hex(FROST[5]), 0.3).lineBetween(x - 30, y, x + 30, y); }); break;
  }
}
