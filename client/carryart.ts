/**
 * Batch 16 step 5zzzzzi: the ember a hero holds up over their head (Carry the ember, EMBER_JOB). A tester's attack stopped
 * and nothing on the hero said why; now both hands are plainly full. One picture for every class, so no hero's own sprite
 * changes: a burning coal the size of the hero's head, in two gauntlets that reach up from the shoulders.
 *
 * Plain canvases with no Phaser in it, so the 3D bundle (client/hd2d/renderer.ts) and the 2D scene draw the same art.
 */
export const CARRY = {
  w: 38, h: 41, frames: 3, fps: 8,
  /** Rows of the picture (the arms) that lie over the hero, below the top of their head. */
  sink: 13,
};

const INK = '#140f12';
/** The ember ramp of client/propart.ts (R.ember), with one more red in it so it keeps its colour on a pale hero. */
const FIRE = ['#5c1010', '#a3221b', '#e0502a', '#ff7a2c', '#ffa040', '#ffd870'];
/** The coal's cold crust: shade, body, light. */
const CRUST = ['#2a1416', '#4a2020', '#7a3426'];
/** Leather gauntlets: shade, body, light. */
const GLOVE = ['#4f2a17', '#9a5f34', '#d79a5c'];
/** Each frame's flame tongues: [middle, how high, half its width at the root]. */
const TONGUES = [
  [[10, 7, 2], [15, 13, 3], [21, 10, 3], [26, 15, 2], [29, 6, 1]],
  [[9, 9, 1], [14, 10, 2], [19, 15, 3], [25, 11, 3], [29, 8, 1]],
  [[10, 6, 2], [13, 14, 2], [19, 11, 3], [24, 13, 3], [28, 9, 2]],
] as const;
/** Crust over the coal, in broken slabs down one side so it never reads as a face: [middle x, y, half width, half height]. */
const PLATES = [[11, 19, 4.5, 3.4], [13, 25, 3.5, 2.6], [20, 29, 5, 2.2], [27, 26, 3, 2.4]] as const;

function paint(k: CanvasRenderingContext2D, f: number): void {
  const { w: W, h: H } = CARRY, c: (string | null)[] = new Array(W * H).fill(null);
  const set = (x: number, y: number, col: string) => { if (x >= 0 && y >= 0 && x < W && y < H) c[y * W + x] = col; };
  // The flames: tongues that narrow to a point, yellow at the heart and red at the edge.
  for (const [tx, up, half] of TONGUES[f]) for (let r = -5; r < up; r++) {
    const t = Math.max(0, r / up), wide = half * (1 - t * t) + 0.4;
    for (let x = Math.ceil(tx - wide); x <= tx + wide; x++) { const e = Math.abs(x - tx) / wide + t * 0.7; set(x, 16 - r, FIRE[e < 0.5 ? 5 : e < 0.95 ? 4 : 2]); }
  }
  // The coal: a round lump, orange inside, dark plates of crust over it.
  for (let y = 12; y <= 32; y++) for (let x = 6; x <= 32; x++) {
    const u = (x - 19) / 11.4, v = (y - 22.5) / 8.4, d = u * u + v * v;
    if (d > 1) continue;
    const plate = PLATES.find(([px, py, pw, ph]) => ((x - px) / pw) ** 2 + ((y - py) / ph) ** 2 <= 1);
    set(x, y, plate ? CRUST[y < plate[1] ? 2 : y > plate[1] + 0.5 ? 0 : 1] : FIRE[d < 0.35 ? 4 : d < 0.72 ? 3 : v > 0.3 ? 1 : 2]);
  }
  // The hands: fingers curled up round the coal's sides, and the arms coming in from there to the shoulders.
  for (const s of [0, 1]) for (let y = 21; y < H - 1; y++) {
    const arm = y > 30, x0 = arm ? 5 + Math.floor((y - 30) * 0.6) : y < 23 ? 4 : 3, x1 = arm ? x0 + 5 : y < 25 ? 7 : y < 28 ? 9 : 12;
    for (let x = x0; x <= x1; x++) {
      const l = s ? x1 - x : x - x0, col = y === 31 || y === 32 ? 0 : !arm && (y === 24 || y === 27) && x > 5 ? 0 : l < 2 ? 2 : l > x1 - x0 - 1 ? 0 : 1;
      set(s ? W - 1 - x : x, y, GLOVE[col]);
    }
  }
  // One ink line round it all, so it reads on a fire-lit floor.
  const edge = c.map((q, i) => !q && [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => { const x = (i % W) + dx, y = Math.floor(i / W) + dy; return x >= 0 && x < W && y >= 0 && y < H && !!c[y * W + x]; }));
  // Straight into the pixels (cold start, batch 19 step 1a).
  const img = k.createImageData(W, H);
  c.forEach((q, i) => { const col = edge[i] ? INK : q; if (col) { const v = parseInt(col.slice(1), 16); img.data.set([v >> 16, (v >> 8) & 255, v & 255, 255], i * 4); } });
  k.putImageData(img, 0, 0);
}

/** The burning frames, one canvas each. */
export function carryFrames(): HTMLCanvasElement[] {
  return Array.from({ length: CARRY.frames }, (_, f) => {
    const c = document.createElement('canvas'); c.width = CARRY.w; c.height = CARRY.h;
    paint(c.getContext('2d')!, f);
    return c;
  });
}
