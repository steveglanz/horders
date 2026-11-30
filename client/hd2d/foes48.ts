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
 * Done: Hound (charger), Urn Warden (brute), Spout (spitter), the three Kiln openers' foes. Still on their old
 * sheets: Crock, Censer, Wall Crack and Sherds (next PR).
 */
import { MASTER, ACCENTS } from '../style';
import { Pix, finalize, ball, post, pipe, px1 } from './art';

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
  _sets = { cinderhound: hd, husk: ur, emberSpitter: sp };
  return _sets;
}
/** How many walk frames each pixel set has. */
export const FOE_WALK = 4;
