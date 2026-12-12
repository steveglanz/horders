// style: palette-only
// @ts-nocheck
/**
 * The Court Seal as pixel art (top ten step 11 part 2, "Break the seals"; sim/content/enemies.ts courtSeal, SEAL_JOB in
 * sim/world.ts). On the foes' texel (foes48.ts FOE_PX), shaded with art.ts's ball/post from a top-left light and outlined
 * by finalize(), like the Wall Crack it stands in for: a stationary job foe whose frames breathe instead of walk.
 *
 * The look ("fired clay, one hand", 11 Dec): a great disc of the Court's terracotta stood on edge in a squat clay
 * plinth, like a seal pressed into wax. Its face carries the Court's stamped mark (a three-pronged crown in a ring of
 * brass dots). The Ward it casts is the one cold thing in the Kiln: a muted frost blue (ACCENTS.coldmarrow and
 * Hammerdeep's blued steel, never the Interrupt signal's blue, because nothing stops this cast) that fills the mark's
 * grooves and leaks up off the disc as wisps. Frames: 0-3 the mark breathing; `wind` (shown the whole cast, the renderer
 * holds it) the grooves lit and wisps rising; `atk` the Ward going off, the disc's rim flaring.
 */
import { MASTER, ACCENTS } from '../style';
import { Pix, finalize, lazy, ball, post, px1 } from './art';

const { soot: SO, clay: CL, hearth: HE, iron: IR } = MASTER;
const FROST = ACCENTS.coldmarrow[0], STEEL = ACCENTS.hammerdeep[0];
/** Court terracotta, shadow to biscuit (the Kiln foes' ramp). */
const CLAY = [SO[2], SO[3], CL[0], CL[1], CL[2], CL[3]];
/** The Ward's cold light, dim to white: blued steel, frost, bone. */
const WARD = [SO[3], STEEL, FROST, HE[1]];
/** A glowing pixel (on the glow mask, so it blooms). */
const cold = (P, x, y, lvl) => px1(P, x, y, WARD[Math.max(0, Math.min(3, lvl))], lvl >= 1);

/** Sheet size in texels (the Wall Crack's 42 x 44 is radius 22; the seal is radius 20). */
export const SEAL48 = { W: 38, H: 42 };

/** The Court's crown mark on the disc's face, centred on (cx, cy): [dx, dy] grooves. */
const MARK = [
  // Three prongs.
  [-5, -4], [-5, -3], [-5, -2], [0, -6], [0, -5], [0, -4], [0, -3], [0, -2], [5, -4], [5, -3], [5, -2],
  [-6, -5], [6, -5], [-1, -7], [1, -7],
  // The band they stand on.
  [-5, -1], [-4, -1], [-3, -1], [-2, -1], [-1, -1], [0, -1], [1, -1], [2, -1], [3, -1], [4, -1], [5, -1],
  [-5, 0], [5, 0], [-5, 1], [-4, 1], [-3, 1], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1],
  // A keyhole below: the seal's lock.
  [0, 3], [-1, 4], [0, 4], [1, 4], [0, 5], [0, 6],
];

/**
 * o: pulse 0-3 (how bright the grooves breathe), lit 0-2 (0 idle, 1 casting, 2 the Ward going off), wisp (wisp phase).
 */
function seal(P, o = {}) {
  const pulse = o.pulse ?? 0, lit = o.lit ?? 0, wisp = o.wisp ?? 0;
  const cx = 19, cy = 17;
  // The plinth: a squat stepped block of clay, its front face in shadow, a lit top edge.
  post(P, 6, 33, 31, 39, CLAY, -1);
  post(P, 9, 30, 28, 33, CLAY, 0);
  for (let x = 9; x <= 28; x++) px1(P, x, 30, CL[x < 16 ? 3 : 2]);
  for (let x = 6; x <= 31; x++) px1(P, x, 33, CL[x < 14 ? 2 : 1]);
  // Chips out of the plinth's corners and a crack up its front.
  [[6, 39], [31, 39], [6, 33], [31, 34]].forEach(([x, y]) => px1(P, x, y, SO[2]));
  [[22, 39], [22, 38], [23, 37], [23, 36], [22, 35]].forEach(([x, y]) => px1(P, x, y, SO[1]));
  // The disc, stood on edge in the plinth's slot: a raised rim, a sunken face.
  ball(P, cx, cy, 14, 14.5, CLAY, 0, (_x, y) => y > 31);
  ball(P, cx, cy, 11, 11.5, CLAY, -1);
  // The rim's stamp marks: a ring of brass dots (the Court's), dull iron where the brass rubbed off.
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const x = Math.round(cx + Math.cos(a) * 12.6), y = Math.round(cy + Math.sin(a) * 13);
    if (y > 30) continue;
    px1(P, x, y, k % 5 === 2 ? IR[2] : a > Math.PI * 0.9 && a < Math.PI * 1.6 ? HE[1] : HE[0]);
  }
  // The crown mark pressed into the face: dark grooves, lit cold from inside while the seal casts.
  MARK.forEach(([dx, dy], i) => {
    const x = cx + dx, y = cy + dy;
    if (!lit) { px1(P, x, y, SO[1]); return; }
    const lvl = (lit > 1 ? 3 : 1 + ((pulse + i) % 4 === 0 ? 1 : 0) + (pulse === 2 ? 1 : 0));
    cold(P, x, y, lvl);
  });
  // The groove's lower lip catches light (the face is sunken).
  MARK.forEach(([dx, dy]) => { if (!MARK.some(([ex, ey]) => ex === dx && ey === dy + 1)) px1(P, cx + dx, cy + dy + 1, CL[lit ? 1 : 2]); });
  // Firing cracks across the face (it is old Court clay), one leaking cold light when lit.
  [[8, 13], [9, 14], [10, 14], [11, 15]].forEach(([x, y]) => px1(P, x, y, SO[2]));
  [[27, 20], [28, 21], [28, 22], [29, 23]].forEach(([x, y], i) => (lit && i % 2 ? cold(P, x, y, 1) : px1(P, x, y, SO[2])));
  // A worn-smooth glint on the lit upper-left of the rim.
  [[9, 7], [10, 6], [11, 5], [12, 5]].forEach(([x, y]) => px1(P, x, y, CL[3]));
  if (!lit) return;
  // Wisps of the Ward rising off the disc, drifting by phase.
  const W = [[13, 2], [25, 1], [19, 0], [31, 6], [7, 6]];
  W.forEach(([x, y], i) => {
    const yy = y + ((wisp + i * 2) % 5) - 1, xx = x + (((wisp + i) % 3) - 1);
    if (yy < 0 || (wisp + i) % 2) return;
    cold(P, xx, yy, lit > 1 ? 3 : 2);
    if (yy + 1 < SEAL48.H) cold(P, xx, yy + 1, 1);
  });
  // The Ward going off: the rim flares cold all the way round.
  if (lit > 1) for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2;
    const x = Math.round(cx + Math.cos(a) * 14.4), y = Math.round(cy + Math.sin(a) * 14.9);
    if (y <= 30 && k % 2 === 0) cold(P, x, y, 2 + (k % 4 === 0 ? 1 : 0));
  }
}

let _seal = null;
/** The Court Seal's pixel set, frames like foes48.ts's: 0-3 breathing, `wind` (casting), `atk` (the Ward lands). */
export function sealSet() {
  if (_seal) return _seal;
  const make = (o) => lazy(() => { const P = new Pix(SEAL48.W, SEAL48.H, 0, 0); seal(P, o); return finalize(P, false); });
  const s = {};
  [0, 1, 2, 3].forEach((n) => { s[n] = make({ pulse: n, lit: 1, wisp: n }); });
  s.wind = make({ pulse: 2, lit: 1, wisp: 1 });
  s.atk = make({ pulse: 2, lit: 2, wisp: 3 });
  _seal = s;
  return _seal;
}

/** One frame's colour canvas (for the 2D sheet in client/textures.ts): 0-3 breathing, 4 the Ward going off. */
export function sealCanvas(f) {
  const s = sealSet();
  return (f >= 4 ? s.atk : s[f]).m;
}

