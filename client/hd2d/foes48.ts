// style: palette-only
// @ts-nocheck
/**
 * Kiln foes as pixel art (HD-2D step 4, 30 Nov; docs/art/hd2d-direction.md). The heroes moved to code-drawn pixel art
 * on the HERO48 grid (art.ts); the foes were still the smooth 2x canvas drawings of client/textures.ts, so one screen
 * held two art styles. These sets put the Kiln's foes on the same texel (FOE_PX, world units a pixel, = HERO48.px),
 * shaded with the same ball/post/pipe volumes from a top-left light and outlined by finalize().
 *
 * Material rule (style.ts): the Court's creatures are fired clay. Every colour here comes from style.ts (MASTER and
 * the Kiln's two ACCENTS), so this file is palette-only. Each foe keeps its old size in the world, its job's
 * silhouette and its glowing eyes; the frames are walk 0-3 (the sheet's four), `wind` (the wind-up the renderer shows
 * while a swing is coming) and `atk` (the blow).
 *
 * Done: every Kiln foe. Hound (charger), Urn Warden (brute), Spout (spitter) (#980); Crock (caster), Censer (mender),
 * Wall Crack (twist, stationary: its frames breathe instead of walk) and Sherds (swarm) (part 2).
 */
import { MASTER, ACCENTS } from '../style';
import { Pix, finalize, ball, post, pipe, px1, tone } from './art';

/** World units per foe texel: the 48 px heroes' texel, so heroes and foes share one pixel grid. */
export const FOE_PX = 0.024;

const { soot: SO, clay: CL, fire: FI, hearth: HE } = MASTER;
const [ASHGREY, EMBERGLAZE] = ACCENTS.kiln;
/** Terracotta, shadow to biscuit. */
const CLAY = [SO[2], SO[3], CL[0], CL[1], CL[2], CL[3]];
/** Ash-grey stoneware (the Urn Warden). */
const ASH = [SO[1], SO[2], SO[3], SO[4], ASHGREY];
/** The banked-ember glaze: soot-black where thick, ember where it thins. */
const GLAZE = [SO[0], SO[1], FI[0], EMBERGLAZE];
const BONE = HE[1];

/** A glowing pixel (the glow mask lights it, so it blooms like the heroes' slag). */
const hot = (P, x, y, c = FI[3]) => px1(P, x, y, c, 1);

/* ---------- Hound: a low terracotta dog, glazed black down the back, a glowing crack along its flank ---------- */
const HOUND = { W: 30, H: 21 };
/** o: legs [front, back] stride in pixels, by (body drop), hy (head drop), jaw (0 shut, 1 open, 2 wide), lean (body x). */
function hound(P, o = {}) {
  const [fs, bs] = o.legs ?? [0, 0], by = o.by ?? 0, hy = (o.hy ?? 0) + by + 1, jaw = o.jaw ?? 1, lx = o.lean ?? 0;
  // Far legs first (a step darker), then the body, then the near legs.
  const leg = (x, s, lift) => { post(P, x + s, 12 + by, x + 1 + s, 18, CLAY, lift); P.r(x + s, 18, 3, 1, CLAY[1 + lift]); };
  leg(7 + lx, -bs, -2); leg(18 + lx, -fs, -2);
  // Tail: a stub curling up off the rump, its tip still glowing.
  px1(P, 4 + lx, 9 + by, CLAY[2]); px1(P, 3 + lx, 9 + by, CLAY[2]); hot(P, 2 + lx, 8 + by, FI[2]);
  // Body and chest: two clay volumes, the chest deeper.
  ball(P, 11 + lx, 11 + by, 7, 3.6, CLAY, -1);
  ball(P, 17 + lx, 10.5 + by, 4.2, 4.2, CLAY);
  // The glaze saddle down the back, with a ridge of three sherd spines.
  for (let x = 6; x <= 19; x++) P.r(x + lx, 7 + by + (x < 9 ? 1 : 0), 1, x < 8 || x > 17 ? 1 : 2, GLAZE[1]);
  [[9, 6], [12, 6], [15, 6]].forEach(([x, y]) => { px1(P, x + lx, y + by, GLAZE[3]); px1(P, x + lx + 1, y + by - 1, GLAZE[2]); });
  // The fired crack along the flank, glowing through.
  [[8, 11], [9, 11], [10, 12], [11, 12], [12, 11], [13, 12], [14, 12]].forEach(([x, y]) => hot(P, x + lx, y + by, x === 11 ? FI[4] : FI[2]));
  // Head: a blocky clay skull with a long snout, pricked ears, a glowing eye.
  const hx = 21 + lx;
  ball(P, hx, 7 + hy, 3.6, 3.1, CLAY, 1);
  P.r(hx - 2, 4 + hy, 2, 1, CLAY[2]); px1(P, hx - 3, 3 + hy, CLAY[3]); px1(P, hx - 4, 3 + hy, CLAY[2]); // ears laid back
  P.r(hx + 2, 6 + hy, 4, 2, CLAY[3]); P.r(hx + 2, 8 + hy, 4, 1, CLAY[2]); px1(P, hx + 2, 6 + hy, CLAY[4]); // upper snout
  px1(P, hx + 5, 6 + hy, SO[1]); // nose
  hot(P, hx + 1, 6 + hy, FI[4]); px1(P, hx, 6 + hy, SO[1]); // eye under a dark brow
  px1(P, hx + 1, 5 + hy, SO[3]);
  // Jaw: shut, open or wide, with bone teeth.
  const jy = 9 + hy + jaw;
  P.r(hx + 1, jy, 4, 1, CLAY[2]);
  if (jaw > 0) {
    P.r(hx + 2, 9 + hy, 3, jaw, FI[0]); // the hot mouth
    px1(P, hx + 3, 9 + hy, BONE); px1(P, hx + 5, 9 + hy, BONE); px1(P, hx + 4, jy - 1, BONE);
    if (jaw > 1) hot(P, hx + 3, 10 + hy, FI[2]);
  } else { px1(P, hx + 3, jy - 1, BONE); }
  leg(9 + lx, bs, 0); leg(16 + lx, fs, 0);
  // A dark collar ring where the head meets the chest.
  px1(P, hx - 2, 9 + hy, GLAZE[1]); px1(P, hx - 2, 10 + hy, GLAZE[2]);
}

/* ---------- Urn Warden: a squat ash-grey urn on clay legs, a lid for a head, two heavy clay fists ---------- */
const URN = { W: 40, H: 38 };
/** o: legs [left, right] lift, by (bob), arms: 'down' | 'up' | 'slam'. */
function urn(P, o = {}) {
  const [ll, rl] = o.legs ?? [0, 0], by = o.by ?? 0, arms = o.arms ?? 'down';
  const leg = (x, lift, tone) => { post(P, x, 29 + by, x + 4, 34 - lift, CLAY, tone); P.r(x - 1, 34 - lift, 7, 2, CLAY[1 + tone]); };
  leg(12, ll, -1); leg(22, rl, 0);
  // Far arm (behind the urn).
  const arm = (sx, sy, ex, ey, fist, tone) => {
    for (let i = 0; i <= 6; i++) { const x = Math.round(sx + (ex - sx) * i / 6), y = Math.round(sy + (ey - sy) * i / 6); ball(P, x, y, 1.8, 1.8, CLAY, tone); }
    ball(P, ex, ey, fist, fist, CLAY, tone + 1);
    px1(P, Math.round(ex - fist / 2), Math.round(ey - fist / 2), CLAY[5]);
  };
  const A = arms === 'up' ? [[9, 17, 8, 5], [29, 17, 30, 4]] : arms === 'slam' ? [[9, 19, 12, 31], [29, 19, 33, 31]] : [[9, 18, 5, 27], [29, 18, 34, 26]];
  arm(A[0][0], A[0][1] + by, A[0][2], A[0][3] + by, 3.2, -1);
  // The urn body: a fat stoneware ball, its foot ring and shoulder.
  ball(P, 19, 21 + by, 11, 9.5, ASH);
  pipe(P, 13, 25, 30 + by, 1.4, ASH, -1);
  // The ember glaze band round the belly, dripping.
  for (let x = 9; x <= 29; x++) { const d = (x * 5) % 7 === 0 ? 2 : (x * 3) % 5 === 0 ? 1 : 0; const e = Math.abs(x - 19) > 8 ? 1 : 0; P.r(x, 18 + by + e, 1, 2 + d, GLAZE[x < 13 ? 2 : 3]); }
  // The seam: a crack down the front, glowing.
  [[22, 12], [23, 13], [22, 14], [23, 15], [24, 16], [23, 17], [24, 21], [23, 22], [24, 23], [25, 24]].forEach(([x, y]) => hot(P, x, y + by, y > 20 ? FI[2] : FI[3]));
  // Neck and the lid head: a shallow dome with a knob, two slit eyes under its rim.
  post(P, 14, 9 + by, 24, 12 + by, ASH, 1);
  ball(P, 19, 8 + by, 8, 3, ASH, 1);
  pipe(P, 11, 27, 10 + by, 1.2, GLAZE, 0);
  ball(P, 19, 4 + by, 2, 1.6, ASH, 1); px1(P, 18, 3 + by, ASH[4]);
  P.r(19, 12 + by, 7, 2, SO[0]); // the dark gap under the lid
  hot(P, 20, 12 + by, FI[3]); hot(P, 21, 12 + by, FI[4]); hot(P, 24, 12 + by, FI[4]); hot(P, 25, 12 + by, FI[3]);
  // Lug handles on the shoulders, like stubby horns.
  P.r(8, 13 + by, 2, 3, ASH[2]); px1(P, 8, 13 + by, ASH[4]);
  P.r(29, 13 + by, 2, 3, ASH[1]);
  // Near arm (in front).
  arm(A[1][0], A[1][1] + by, A[1][2], A[1][3] + by, 3.8, 0);
  if (arms === 'slam') { // dust and sherds kicked up where the fists hit
    [[6, 34], [9, 35], [36, 34], [38, 35], [35, 33], [14, 35]].forEach(([x, y], i) => px1(P, x, y, i % 2 ? CLAY[3] : ASHGREY));
  }
}

/* ---------- Spout: a squat clay teapot on four stubby legs, its spout a snout that lobs fire ---------- */
const SPOUT = { W: 36, H: 27 };
/** o: legs [front, back] stride, by (bob), up (spout raised 0-2), heat 0-2, fx 'lob' (a fire blob at the spout). */
function spout(P, o = {}) {
  const [fs, bs] = o.legs ?? [0, 0], by = o.by ?? 0, up = o.up ?? 0, heat = o.heat ?? 1;
  const leg = (x, s, tone) => { post(P, x + s, 18 + by, x + 2 + s, 23, CLAY, tone); P.r(x + s - 1, 23, 5, 1, CLAY[1 + tone]); };
  leg(9, -bs, -2); leg(20, -fs, -2);
  // Handle: a clay loop on its back.
  for (let a = 0; a < 12; a++) { const t = Math.PI * (0.5 + a / 11); px1(P, Math.round(7 + Math.cos(t) * 4), Math.round(13 + by - Math.sin(t) * 5), CLAY[a < 6 ? 3 : 2]); }
  // Spout: a tapering pipe out of the belly, raised when it winds up.
  for (let i = 0; i <= 9; i++) {
    const x = 24 + i, y = Math.round(15 + by - i * (0.4 + up * 0.35)), r = 2.4 - i * 0.12;
    ball(P, x, y, 1.2, r, CLAY, 1);
  }
  const tx = 33, ty = Math.round(15 + by - 9 * (0.4 + up * 0.35));
  hot(P, tx + 1, ty, heat > 1 ? FI[4] : FI[3]); hot(P, tx + 1, ty + 1, FI[2]);
  // The pot: a fat clay ball, glazed black on top, its belly crazed with glowing cracks.
  ball(P, 16, 14 + by, 10, 7.5, CLAY);
  for (let x = 7; x <= 25; x++) { const top = Math.round(14 + by - 7.5 * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - 16) / 10) ** 2))); P.r(x, top, 1, 3 + ((x * 7) % 3 === 0 ? 1 : 0), GLAZE[(x % 6 === 0) ? 3 : 1]); }
  const crack = heat > 1 ? FI[4] : FI[2];
  [[12, 16], [13, 17], [14, 17], [15, 16], [16, 17], [17, 18], [18, 17], [20, 16], [21, 17]].forEach(([x, y]) => hot(P, x, y + by, crack));
  [[14, 15], [19, 18]].forEach(([x, y]) => hot(P, x, y + by, FI[1]));
  // Lid: a little cap with a knob, embers leaking from under it.
  pipe(P, 11, 21, 7 + by, 1, GLAZE, 1);
  ball(P, 16, 5 + by, 4, 1.8, CLAY, 1); P.r(15, 2 + by, 2, 2, CLAY[4]);
  hot(P, 12, 8 + by, FI[2]); hot(P, 20, 8 + by, FI[3]);
  // Eyes: two glowing pinpricks under the lid rim, looking down the spout.
  hot(P, 21, 10 + by, FI[4]); hot(P, 23, 10 + by, FI[4]); px1(P, 22, 10 + by, SO[1]);
  leg(12, bs, 0); leg(22, fs, 0);
  if (heat > 1) { hot(P, 15, 0 + by, FI[2]); hot(P, 18, 1 + by, FI[1]); }
  if (o.fx === 'lob') { ball(P, tx + 2, ty - 1, 1.6, 1.6, [FI[1], FI[2], FI[3], FI[4]], 0); hot(P, tx + 2, ty - 2, FI[4]); }
}

/** A molten ball: the fire ramp shaded like clay, every pixel on the glow mask (the Crock's fists, hot spills). */
function hotBall(P, cx, cy, rx, ry, lift = 0) {
  const R = [FI[1], FI[2], FI[3], FI[4]];
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d2 = dx * dx + dy * dy;
    if (d2 > 1) continue;
    hot(P, x, y, tone(R, dx, dy, Math.sqrt(1 - d2), lift));
  }
}

/* ---------- Crock: a hulking stoneware crock on stubby legs, its open mouth full of fire, two molten fists ---------- */
const CROCK = { W: 48, H: 46 };
/** o: legs [left, right] lift, by (bob), arms 'down' | 'up' (casting Ground Pound) | 'slam', flare 0-2 (fire in the mouth). */
function crock(P, o = {}) {
  const [ll, rl] = o.legs ?? [0, 0], by = o.by ?? 0, arms = o.arms ?? 'down', flare = o.flare ?? 0;
  const leg = (x, lift, t) => { post(P, x, 35 + by, x + 5, 41 - lift, CLAY, t); P.r(x - 1, 41 - lift, 8, 2, CLAY[1 + t]); };
  leg(15, ll, -1); leg(27, rl, 0);
  const arm = (sx, sy, ex, ey, fist, t) => {
    for (let i = 0; i <= 7; i++) { const x = Math.round(sx + (ex - sx) * i / 7), y = Math.round(sy + (ey - sy) * i / 7); ball(P, x, y, 2.4, 2.4, CLAY, t); }
    hotBall(P, ex, ey, fist, fist, arms === 'up' ? 1 : 0);
  };
  const A = arms === 'up' ? [[11, 20, 11, 6], [37, 20, 37, 5]] : arms === 'slam' ? [[11, 22, 9, 40], [37, 22, 40, 40]] : [[11, 21, 6, 32], [37, 21, 42, 31]];
  arm(A[0][0], A[0][1] + by, A[0][2], A[0][3] + by, 3.6, -1);
  // The crock: a fat stoneware belly, glazed soot-black over the shoulder where the glaze ran thick.
  ball(P, 24, 25 + by, 14, 12, CLAY);
  pipe(P, 15, 33, 36 + by, 1.5, CLAY, -1);
  for (let x = 11; x <= 37; x++) {
    const top = Math.round(25 + by - 12 * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - 24) / 14) ** 2)));
    const run = 4 + Math.round(1.5 * Math.sin(x * 0.9)) + ((x * 7) % 9 === 0 ? 3 : 0);
    P.r(x, top, 1, run, GLAZE[1]); px1(P, x, top, GLAZE[0]);
    if ((x * 7) % 9 === 0) px1(P, x, top + run - 1, GLAZE[2]); // a drip's ember-thin tip
  }
  // Glowing cracks down the belly.
  [[16, 22], [17, 23], [17, 24], [16, 25], [17, 26], [18, 27], [21, 28], [22, 29], [22, 30], [23, 31], [33, 25], [32, 26], [33, 27], [34, 28]].forEach(([x, y]) => hot(P, x, y + by, y > 27 ? FI[2] : FI[3]));
  // The rim: a thick lip round the open mouth, and the fire inside it.
  ball(P, 24, 13 + by, 10, 3, CLAY, 1);
  ball(P, 24, 12.5 + by, 7.5, 1.8, [FI[0], FI[1], FI[2], FI[3]], flare);
  for (let x = 18; x <= 30; x++) if ((x * 5) % 3 === 0) hot(P, x, 12 + by, flare > 0 ? FI[4] : FI[3]);
  if (flare > 0) { // the fire stands up out of the mouth while it casts
    [[22, 10], [24, 9], [26, 10], [23, 8], [25, 7], [24, 6]].forEach(([x, y], i) => { if (i < 3 + flare * 2) hot(P, x, y + by, i > 3 ? FI[4] : FI[3]); });
  }
  // Bone-white lug handles curling up off the shoulders like horns.
  [[11, 16], [10, 15], [9, 14], [9, 13], [9, 12], [10, 11]].forEach(([x, y], i) => px1(P, x, y + by, i < 2 ? HE[0] : BONE));
  [[37, 16], [38, 15], [39, 14], [39, 13], [40, 12], [40, 11]].forEach(([x, y], i) => px1(P, x, y + by, i < 2 ? HE[0] : BONE));
  // Face on the belly, looking right: a heavy brow, two slit eyes, a cracked grin.
  P.r(26, 19 + by, 10, 1, SO[0]);
  P.r(27, 20 + by, 3, 2, SO[0]); P.r(31, 20 + by, 3, 2, SO[0]);
  hot(P, 28, 20 + by, FI[4]); hot(P, 32, 20 + by, FI[4]); hot(P, 28, 21 + by, FI[3]); hot(P, 32, 21 + by, FI[3]);
  P.r(27, 25 + by, 8, 2, SO[0]);
  [[28, 25], [30, 26], [32, 25], [34, 26]].forEach(([x, y]) => hot(P, x, y + by, arms === 'up' ? FI[4] : FI[2]));
  arm(A[1][0], A[1][1] + by, A[1][2], A[1][3] + by, 4.4, 0);
  if (arms === 'slam') [[5, 42], [8, 43], [12, 43], [36, 43], [43, 42], [41, 43], [45, 41]].forEach(([x, y], i) => px1(P, x, y, i % 2 ? CLAY[3] : ASHGREY));
}

/* ---------- Censer: a perforated clay censer that walks on its foot, embers glowing through its holes ---------- */
const CENSER = { W: 28, H: 34 };
/** o: by (bob), sway (top lean in px), puff 0-3 (smoke phase), glow 0-2. */
function censer(P, o = {}) {
  const by = o.by ?? 0, sw = o.sway ?? 0, puff = o.puff ?? 0, glow = o.glow ?? 1;
  // Foot and stem.
  P.r(9, 30, 10, 2, CLAY[1]); P.r(10, 29, 8, 1, CLAY[2]);
  post(P, 12, 26 + by, 15, 29, CLAY, -1);
  // Arms: thin clay arms held out, palms up, as if offering the smoke.
  const hand = (sx, ex, ey, t) => { for (let i = 0; i <= 4; i++) ball(P, Math.round(sx + (ex - sx) * i / 4), Math.round(20 + by + (ey - 20) * i / 4), 1, 1, CLAY, t); ball(P, ex, ey + by, 1.6, 1.2, CLAY, t + 1); };
  hand(8, 3, 13, -1);
  // The bowl: a round clay belly with a glaze band, and a bell-shaped lid.
  ball(P, 14, 21 + by, 8, 6, CLAY);
  pipe(P, 6, 22, 17 + by, 1, GLAZE, 0);
  ball(P, 14 + sw * 0.5, 12 + by, 6, 5, CLAY, 1);
  pipe(P, 8, 20, 16 + by, 1, CLAY, 1);
  // The holes: rows of embers glowing through the clay (they flicker frame to frame).
  const H = glow > 1 ? [FI[4], FI[3]] : glow > 0 ? [FI[3], FI[2]] : [FI[2], FI[1]];
  [[9, 21], [12, 22], [15, 22], [18, 21], [11, 24], [14, 25], [17, 24]].forEach(([x, y], i) => hot(P, x, y + by, H[(i + puff) % 2]));
  [[11, 11], [16, 11], [13, 13]].forEach(([x, y], i) => hot(P, Math.round(x + sw * 0.5), y + by, H[(i + puff + 1) % 2]));
  // Eyes: two slots under the lid's brow, looking right.
  const ex = Math.round(15 + sw * 0.5);
  P.r(ex, 13 + by, 6, 2, SO[0]);
  hot(P, ex + 1, 13 + by, FI[4]); hot(P, ex + 4, 13 + by, FI[4]); hot(P, ex + 1, 14 + by, FI[3]); hot(P, ex + 4, 14 + by, FI[3]);
  // The knob, and the smoke it gives off: ash curls rising, an ember or two in them.
  const kx = Math.round(14 + sw);
  P.r(kx - 1, 6 + by, 3, 2, CLAY[3]); px1(P, kx - 1, 6 + by, CLAY[5] ?? CL[3]);
  const curl = [[0, 4], [1, 3], [1, 2], [0, 1], [-1, 0], [-1, -1], [0, -2], [1, -3]];
  for (let k = 0; k < 6; k++) {
    const [dx] = curl[(k + puff) % curl.length];
    const y = 5 + by - k - 1, x = kx + dx;
    if (y < 0) continue;
    px1(P, x, y, k < 2 ? ASH[3] : k < 4 ? ASH[2] : ASH[1]);
  }
  hot(P, kx + (puff % 2 ? 1 : -1), Math.max(0, 2 + by - (puff % 3)), FI[3]);
  hand(20, 25, 13, 0);
  if (glow > 1) { hot(P, 2, 11 + by, FI[3]); hot(P, 25, 11 + by, FI[3]); } // the offered embers flare
}

/* ---------- Wall Crack: a slab of the Kiln's brick wall, split by a burning crack with an eye in it ---------- */
const CRACK = { W: 42, H: 44 };
/** Crack path: [x, y, half-width] from top to bottom. */
const CRACK_PATH = [[21, 5, 0], [22, 7, 0], [21, 9, 1], [20, 11, 1], [21, 13, 1], [22, 15, 2], [22, 17, 2], [21, 19, 2], [21, 21, 2], [20, 23, 1], [21, 25, 1], [22, 27, 1], [21, 29, 1], [20, 31, 1], [21, 33, 0], [22, 35, 0], [21, 37, 0]];
/** o: pulse 0-3, open 0-2 (crack widened, as it spills Sherds), eye (eye open). */
function wallCrack(P, o = {}) {
  const pulse = o.pulse ?? 0, open = o.open ?? 0;
  // Ragged top edge: a broken course of bricks.
  const top = (x) => 4 + [3, 1, 0, 2, 2, 0, 1, 3, 4, 2][Math.floor(x / 4) % 10] + (x < 6 || x > 35 ? 3 : 0);
  for (let y = 4; y <= 38; y++) {
    const row = Math.floor((y - 4) / 4), off = row % 2 ? 2 : 0;
    for (let x = 3; x <= 38; x++) {
      if (y < top(x)) continue;
      const bx = (x + off) % 6, by = (y - 4) % 4;
      let c = by === 3 || bx === 0 ? SO[2] : by === 0 ? CL[2] : bx === 5 ? CLAY[2] : CL[1];
      if (x < 6 || x > 35) c = by === 3 || bx === 0 ? SO[1] : CLAY[2]; // the slab's sides fall into shadow
      px1(P, x, y, c);
    }
  }
  // Fire light spilling onto the bricks either side of the crack.
  const w = open;
  CRACK_PATH.forEach(([x, y, hw]) => {
    for (let d = 1; d <= 3; d++) { px1(P, x - hw - w - d, y, d === 1 ? FI[1] : FI[0]); px1(P, x + hw + w + d, y, d === 1 ? FI[1] : FI[0]); }
  });
  // The crack itself: white-hot at its widest, ember at its ends, its brightness breathing frame to frame.
  const breathe = [0, 1, 2, 1][pulse] + (open ? 1 : 0);
  CRACK_PATH.forEach(([x, y, hw], i) => {
    const mid = 1 - Math.abs(i - 8) / 8;
    for (let dy = 0; dy < 2; dy++) for (let dx = -hw - w; dx <= hw + w; dx++) {
      const core = Math.abs(dx) <= Math.max(0, hw + w - 1);
      const lvl = Math.min(4, Math.round(mid * 2 + (core ? 1 : 0) + breathe * 0.5));
      hot(P, x + dx, y + dy, FI[Math.max(1, lvl)]);
    }
  });
  // An eye peering out of the widest part of the crack.
  const ey = 19;
  if (o.eye !== false) { P.r(21 - w, ey, 2 + w * 2, 2, SO[0]); hot(P, 22, ey, FI[4]); px1(P, 22, ey + 1, SO[1]); }
  // Embers rising out of the top of the crack.
  [[22, 3], [20, 1], [23, 0], [19, 2]].forEach(([x, y], i) => { const yy = y + ((pulse + i) % 4) - 1; if (yy >= 0 && yy < 5 && (i + pulse) % 2 === 0) hot(P, x, yy, FI[i % 2 ? 2 : 3]); });
  // Rubble and spilled sherds at its foot.
  ball(P, 9, 40, 4, 2, CLAY, -1); ball(P, 33, 40, 5, 2, CLAY, -1); ball(P, 21, 41, 6, 1.6, CLAY, 0);
  [[14, 41], [27, 42], [5, 41], [37, 42]].forEach(([x, y], i) => { px1(P, x, y, CL[3]); px1(P, x + 1, y, i % 2 ? GLAZE[1] : CL[2]); });
  if (open > 1) { hot(P, 17, 41, FI[3]); hot(P, 25, 40, FI[3]); hot(P, 21, 39, FI[4]); }
}

/* ---------- Sherds: a broken shard of pot scuttling on four thin legs, its broken edge a row of teeth ---------- */
const SHERD = { W: 20, H: 16 };
/** o: hop (body lift), legs (stride), jaw (0 shut, 1 open). */
function sherd(P, o = {}) {
  const hop = o.hop ?? 0, s = o.legs ?? 0, jaw = o.jaw ?? 0, by = -hop;
  const leg = (x, d, c) => { px1(P, x, 10 + by, c); px1(P, x + d, 11 + by, c); px1(P, x + d, 12, c); px1(P, x + d * 2, 13, c); };
  leg(5, -1, SO[3]); leg(11, 1, SO[3]); // far legs
  // The shard: a curved fragment of a pot's shoulder, glazed black outside, raw clay on the broken edges.
  ball(P, 9, 8 + by, 6.5, 4.5, CLAY, 0, (x, y) => y > 9 + by);
  for (let x = 4; x <= 14; x++) { const t = Math.round(8 + by - 4.5 * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - 9) / 6.5) ** 2))); P.r(x, t, 1, 2, GLAZE[x % 4 === 0 ? 2 : 1]); }
  P.r(3, 9 + by, 13, 1, CLAY[3]); // the raw underside edge
  // A glowing crack across its back.
  [[6, 7], [7, 8], [8, 7], [9, 8], [10, 8]].forEach(([x, y]) => hot(P, x, y + by, FI[2]));
  // The broken front edge is its mouth: bone teeth, a hot throat when it opens.
  P.r(15, 6 + by, 2, 4, CLAY[3]);
  if (jaw) { P.r(16, 7 + by, 2, 2, FI[0]); hot(P, 16, 8 + by, FI[2]); }
  [[17, 6], [18, 7], [17, 9], [18, 10]].forEach(([x, y]) => px1(P, x, y + by + (jaw && y > 8 ? 1 : 0), BONE));
  hot(P, 14, 6 + by, FI[4]); // the eye
  leg(7, -1 - s, SO[4]); leg(13, 1 + s, SO[4]); // near legs
}

/** Leg strides for a four-step trot: [front, back] in pixels (front and back legs swing opposite). */
const TROT = [[2, -2], [0, 0], [-2, 2], [0, 0]];
const TROT_BOB = [0, 1, 0, 1];

let _sets = null;
/**
 * Pixel sets by 2D texture key (GameScene.enemyTex): each frame { m, e, w, h } like the heroes'. Keys without a set
 * keep the 2D sheet in the 3D view.
 */
export function foeSets() {
  if (_sets) return _sets;
  const make = (S, draw, o) => { const P = new Pix(S.W, S.H, 0, 0); draw(P, o); return finalize(P, false); };
  const hd = {}, ur = {}, sp = {};
  TROT.forEach((legs, n) => {
    hd[n] = make(HOUND, hound, { legs: [legs[0] * 1.5, legs[1] * 1.5], by: TROT_BOB[n], jaw: n % 2 });
    ur[n] = make(URN, urn, { legs: n === 0 ? [2, 0] : n === 2 ? [0, 2] : [0, 0], by: TROT_BOB[n] });
    sp[n] = make(SPOUT, spout, { legs, by: TROT_BOB[n], heat: n === 1 ? 2 : 1 });
  });
  // The Hound's Snap: crouched with its head low, then the bite with the jaw wide, lunging.
  hd.wind = make(HOUND, hound, { by: 1, hy: 1, jaw: 0, lean: -1, legs: [-1, 1] });
  hd.atk = make(HOUND, hound, { hy: -1, jaw: 2, lean: 1, legs: [3, -3] });
  // The Urn Warden's Slam: fists up over the lid, then down into the floor.
  ur.wind = make(URN, urn, { arms: 'up', by: -1 });
  ur.atk = make(URN, urn, { arms: 'slam', by: 1 });
  // The Spout's Lob: spout up and white-hot, then the fire leaves it.
  sp.wind = make(SPOUT, spout, { up: 2, heat: 2, by: 1 });
  sp.atk = make(SPOUT, spout, { up: 1, heat: 1, fx: 'lob' });
  // Crock: a heavy waddle; Ground Pound is a cast, so `wind` (shown through the cast bar) raises both fists over the
  // mouth while the fire stands up out of it, and `atk` brings them down into the floor.
  const cr = {}, ce = {}, wc = {}, sh = {};
  TROT.forEach((_, n) => {
    cr[n] = make(CROCK, crock, { legs: n === 0 ? [2, 0] : n === 2 ? [0, 2] : [0, 0], by: TROT_BOB[n] });
    // The Censer stands still and circles its ward: it sways, its smoke curls and its holes flicker.
    ce[n] = make(CENSER, censer, { sway: [0, 1, 0, -1][n], by: n % 2, puff: n, glow: n === 1 ? 2 : 1 });
    // The Wall Crack never moves: its crack breathes and its embers rise.
    wc[n] = make(CRACK, wallCrack, { pulse: n });
    sh[n] = make(SHERD, sherd, { hop: [0, 1, 2, 1][n], legs: [1, 0, -1, 0][n], jaw: n === 2 ? 1 : 0 });
  });
  cr.wind = make(CROCK, crock, { arms: 'up', flare: 2, by: -1 });
  cr.atk = make(CROCK, crock, { arms: 'slam', flare: 1, by: 1 });
  ce.wind = make(CENSER, censer, { sway: -1, glow: 2, puff: 1 });
  ce.atk = make(CENSER, censer, { sway: 1, glow: 2, puff: 2, by: 1 });
  wc.wind = make(CRACK, wallCrack, { pulse: 2, open: 1 });
  wc.atk = make(CRACK, wallCrack, { pulse: 2, open: 2 });
  sh.wind = make(SHERD, sherd, { hop: 0, legs: 1, jaw: 0 });
  sh.atk = make(SHERD, sherd, { hop: 2, legs: -1, jaw: 1 });
  _sets = { cinderhound: hd, husk: ur, emberSpitter: sp, cinderBrute: cr, acolyte: ce, rift: wc, ashling: sh };
  return _sets;
}
/** How many walk frames each pixel set has. */
export const FOE_WALK = 4;
