/**
 * The door on the First Seal's sheet (batch 18 step 5, part 3): Court stone round two iron-strapped clay leaves, a chain
 * across them and the Court's wax on the chain; or, once broken, the leaves swung back, the wax in halves on the step and
 * firelight coming out. Painted a pixel at a time into rows of townicons.ts palette letters, so it comes out as crisp SVG
 * like every other picture in the menus. The wall and the floor on either side are CSS (sealhand.css), as wide as the sheet.
 */
import { pixSvg } from './townicons';

export const SEAL_DOOR_W = 64, SEAL_DOOR_H = 46;
/** Half the doorway, the row its arch springs from, how thick the stones are, the row the floor starts. */
const HALF = 17, SPRING = 23, STONE = 7, FLOOR = 42;

/** The Court's crown, as it is pressed into the wax. */
const CROWN = ['#..#..#', '##.#.##', '#######', '#######'];
/** Half the wax a row, from its top: not a true circle, it ran a little before it set. */
const WAX = [3, 5, 6, 7, 7, 8, 8, 8, 7, 7, 6, 5, 3];

export function sealDoorRows(broken = false): string[] {
  const g = Array.from({ length: SEAL_DOOR_H }, () => Array<string>(SEAL_DOOR_W).fill('.'));
  const put = (x: number, y: number, c: string) => { if (g[y]?.[x] !== undefined) g[y][x] = c; };
  const mid = (SEAL_DOOR_W - 1) / 2;
  for (let y = 0; y < FLOOR; y++) {
    for (let x = 0; x < SEAL_DOOR_W; x++) {
      const dx = x - mid, side = Math.abs(dx), up = Math.max(0, SPRING - y), d = up ? Math.hypot(dx, up) : side;
      if (d > HALF + STONE) continue;
      if (d > HALF) {
        // The arch: nine stones round the top, then blocks down each side. Lit from the top left.
        const turn = (Math.atan2(up, dx) / Math.PI) * 9, along = up ? turn - Math.floor(turn) : ((y - SPRING) % 6) / 6;
        const seam = up ? along * d * (Math.PI / 9) < 1 : (y - SPRING) % 6 === 5;
        const edge = d > HALF + STONE - 1 || d < HALF + 1;
        const n = up ? Math.floor(turn) : 20 + Math.floor((y - SPRING) / 6) + (dx > 0 ? 5 : 0);
        const lit = d > HALF + STONE - 2 && dx < 6;
        put(x, y, edge || seam ? 'k' : lit ? 's' : n % 3 === 1 ? 'a' : 'A');
        continue;
      }
      if (broken) {
        // Firelight in rounds, brightest at the sill; the leaves stand edge on at the sides.
        const heat = 1.06 - Math.hypot(side * 1.5, FLOOR - y) / 34 + ((x + y) % 2 ? 0.04 : -0.04);
        put(x, y, side > HALF - 5 ? (side > HALF - 1.6 ? 'k' : side < HALF - 4 ? 'D' : (y % 9) === 3 ? 'N' : 'c') : heat > 0.72 ? 'Y' : heat > 0.5 ? 'y' : heat > 0.28 ? 'o' : heat > 0.08 ? 'R' : heat > -0.2 ? 'r' : 'k');
        continue;
      }
      // The two leaves: clay slabs, a seam down the middle, three iron straps with nails.
      const strap = [13, 26, 37].some((s) => y === s || y === s + 1 || y === s + 2), top = [13, 26, 37].includes(y);
      const plank = (Math.floor(side) % 6) === 5;
      put(x, y, side < 1 ? 'k' : strap ? (Math.floor(side) % 5 === 3 && !top && [14, 27, 38].includes(y) ? 'M' : top ? 'N' : 'n') : plank ? 'k' : (x % 6 === 1 || d > HALF - 1.5) ? 'C' : 'c');
    }
  }
  // The keystone stands proud of the ring.
  for (let y = 0; y < 8; y++) for (let x = 28; x < 36; x++) put(x, y, y === 0 || y === 7 || x === 28 || x === 35 ? 'k' : y === 1 ? 'S' : x === 29 ? 's' : 'A');
  // The step.
  for (let y = FLOOR; y < SEAL_DOOR_H; y++) for (let x = 4; x < SEAL_DOOR_W - 4; x++) put(x, y, y === SEAL_DOOR_H - 1 || x === 4 || x === SEAL_DOOR_W - 5 ? 'k' : y === FLOOR ? (broken && Math.abs(x - mid) < 14 ? 'G' : 's') : 'a');
  if (broken) {
    // The wax, in two halves on the step.
    for (const [ox, cut] of [[10, 1], [46, -1]] as const) for (let y = 0; y < 5; y++) for (let x = 0; x < 9; x++) {
      const half = [3, 6, 8, 8, 8][y]; const at = cut > 0 ? x : 8 - x;
      if (at <= half) put(ox + x, FLOOR - 3 + y, at === half || y === 0 || y === 4 ? 'k' : y === 1 ? 'R' : 'r');
    }
    return g.map((r) => r.join(''));
  }
  // A chain from ring to ring, sagging, and the wax holding its two ends.
  for (let x = 13; x < SEAL_DOOR_W - 13; x++) {
    const y = 18 + Math.round(3 * (1 - ((x - mid) / 18) ** 2)), l = (x - 13) % 4;
    if (l < 3) { put(x, y - 1, 'k'); put(x, y, l === 1 ? 'k' : 'M'); put(x, y + 1, l === 1 ? 'M' : 'N'); put(x, y + 2, 'k'); } else { put(x, y, 'M'); put(x, y + 1, 'k'); }
  }
  WAX.forEach((half, i) => {
    for (let s = -half; s < half; s++) {
      const x = 32 + s, y = 16 + i, rim = s === -half || s === half - 1 || i === 0 || i === WAX.length - 1;
      const face = Math.hypot(s + 0.5, i - 6) < 5.2;
      put(x, y, rim ? 'k' : face ? 'r' : s + i < 5 ? 'o' : 'R');
    }
  });
  // It ran down past its edge before it set.
  for (const [x, n] of [[27, 3], [35, 2]]) for (let k = 0; k < n; k++) { put(x, 27 + k, 'R'); put(x + 1, 27 + k, 'r'); put(x - 1, 27 + k, 'k'); put(x + 2, 27 + k, 'k'); put(x, 28 + k, 'k'); put(x + 1, 28 + k, 'k'); }
  CROWN.forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') put(28 + i, 20 + j, 'Y'); }));
  return g.map((r) => r.join(''));
}

export const sealDoorSvg = (broken = false): string => pixSvg(sealDoorRows(broken), 3, broken ? 'open' : 'shut');
