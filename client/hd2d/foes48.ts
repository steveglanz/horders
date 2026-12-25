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
 * Wall Crack (twist, stationary: its frames breathe instead of walk) and Sherds (swarm) (part 2). The Foundry, part 1
 * (step 4c): Kettle (charger), Twin Jugs (twist, both glazes) and Glass Warden (caster); part 2: Sluice Crawler (bomber),
 * Ballast (brute) and Platter (shielder), bodies only where the 3D view draws the prop (anchor, platter). The Glarewell (step 4d):
 * Inkpot (swarm), Lensbearer (caster), Brandkeeper (bomber) and Twin Lamp (twist); its Lampeye is a 3D eye, no sprite.
 * The Wrackline (step 4f): Shoal Lurker (charger), Barge Hauler (caster), Bilge Pot (spitter), Bollard (brute) and
 * Conchblower (twist; body only, 3D carries its conch).
 */
import { kitAll, KIT_FOE_K, KIT_NO_RIM } from './kit';
import { HOUND_KIT, SPOUT_KIT } from './kitkiln';
// Step 5 of the 11 Dec art direction: the Crock is the toothed clay jar (MCF 2 Mimic), not the mushroom (tools/kit/kitshapes.py).
import { CROCK_JAR_KIT, URN_GOLEM_KIT, CENSER_POT_KIT, SHERD_CRAB_KIT } from './kitshapes';
import { CLINKER_KIT, SMOKER_KIT } from './kitashvents';
import { CHIMNEY_POT_KIT, FIRE_SCREEN_KIT, FIREBOX_KIT, SPLIT_POT_KIT, SPLIT_POT_B_KIT } from './ashventsdrawn';
import { BILLET_KIT, TAP_POT_KIT, PLATEHAND_KIT, FLYWHEEL_KIT, SWARF_KIT, SOOT_BRUSH_KIT, CRIER_KIT, BEADLE_KIT, DAMPER_KIT, DAMPER_B_KIT } from './raidsdrawn';
import { DROSS_KIT, DRIP_KIT, SCUTTLE_KIT, TITHE_KIT, TITHEB_KIT } from './kitraids';
import { KETTLE_CLAY_KIT, BALLAST_CLAY_KIT, INKPOT_CLAY_KIT } from './beastsdrawn';
import { PLATTER_KIT, GWARD_KIT, CRAWL_KIT, JUGA_KIT, JUGB_KIT, LENSB_KIT, BRANDK_KIT, LURK_KIT, HAUL_KIT, BILGE_KIT, BOLL_KIT, CONCH_KIT } from './kitsprites';
import { MASTER, ACCENTS } from '../style';
import { Pix, finalize, lazy, ball, post, pipe, px1, tone } from './art';
// Top ten step 11 part 2: the Break-the-seals room's Court Seal has its own file.
import { sealSet } from './seal48';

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
  // Batch 16 step 5zzzzzp (a veteran took it for "a flat brick box"): a broken piece of wall, not a tidy slab. Its top steps
  // down from the crack brick by brick, higher on the left; its sides are toothed where bricks came away; it spreads at the foot.
  const top = (x) => [23, 23, 23, 17, 17, 12, 12, 7, 7, 3, 3, 8, 8, 14, 14, 14, 20, 20, 26, 26, 26][Math.floor(x / 2)] ?? 30;
  const inset = (y, right) => { const r = Math.floor((y - 4) / 4); return (r % 2 ? 2 : 0) + (r < 7 ? (right ? 3 : 2) : 0); };
  for (let y = 4; y <= 38; y++) {
    const row = Math.floor((y - 4) / 4), off = row % 2 ? 2 : 0;
    for (let x = 3; x <= 38; x++) {
      if (y < top(x) || x < 3 + inset(y, 0) || x > 38 - inset(y, 1)) continue;
      const bx = (x + off) % 6, by = (y - 4) % 4;
      let c = by === 3 || bx === 0 ? SO[2] : by === 0 ? CL[2] : bx === 5 ? CLAY[2] : CL[1];
      if (y - top(x) < 2 && by !== 3) c = CL[3]; // fresh clay along the break
      if (x < 6 + inset(y, 0) || x > 35 - inset(y, 1)) c = by === 3 || bx === 0 ? SO[1] : CLAY[2]; // the slab's sides fall into shadow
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
  if (o.eye !== false) { P.r(18 - w, ey - 1, 7 + w * 2, 4, SO[0]); P.r(19 - w, ey - 2, 5 + w * 2, 1, SO[0]); P.r(19 - w, ey + 3, 5 + w * 2, 1, SO[0]); ball(P, 21.5, ey + 1, 2.4, 1.8, FI, 3); hot(P, 20, ey, FI[4]); hot(P, 23, ey + 1, FI[4]); P.r(21, ey, 2, 3, SO[0]); }
  // Embers rising out of the top of the crack.
  [[22, 3], [20, 1], [23, 0], [19, 2]].forEach(([x, y], i) => { const yy = y + ((pulse + i) % 4) - 1; if (yy >= 0 && yy < 5 && (i + pulse) % 2 === 0) hot(P, x, yy, FI[i % 2 ? 2 : 3]); });
  // Rubble and spilled sherds at its foot.
  ball(P, 7, 39, 5, 3, CLAY, 0); ball(P, 34, 39, 6, 3, CLAY, 0); ball(P, 13, 41, 4, 1.8, CLAY, 1); ball(P, 26, 41, 5, 1.8, CLAY, 1);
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

/* ======================= the Drowned Foundry (HD-2D step 4c) ======================= */
// docs/design/foundry-foes.md and world.md: Court clay under the Foundry's rust glaze, with verdigris copper fittings
// (ACCENTS.foundry). The glaze stays warm: the Foundry floor is green-grey stone and an all-verdigris body sinks into it.
const [VERDIGRIS, FDRUST] = ACCENTS.foundry;
/** The Foundry's rust glaze, shadow to the thin bright run. */
const RUST = [SO[1], SO[2], CL[0], FDRUST, EMBERGLAZE];
/** Verdigris copper: hoops, collars, knobs. */
const VERD = [SO[1], ACCENTS.wrackline[0], VERDIGRIS, ACCENTS.coldmarrow[0]];
/** Furnace glass (the Glass Warden): slate where thick, frost and bone where it catches the light. */
const GLASS = [SO[1], ACCENTS.wrackline[0], ACCENTS.hammerdeep[0], VERDIGRIS, ACCENTS.coldmarrow[0], BONE];
/** A cold flame (the second Twin Jug, whose Rekindle is blue): verdigris to frost to bone, never the Interrupt blue. */
const COLD = [SO[2], ACCENTS.wrackline[0], VERDIGRIS, ACCENTS.coldmarrow[0], BONE];
/** Steam: pale, unlit. */
const STEAM = [SO[4], ASHGREY];

/** A filled polygon on the pixel grid (pixel centres inside), no smoothing. `col` is a colour or (x, y) => colour. */
export function poly(P, pts, col, g) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
    const X = x + 0.5, Y = y + 0.5;
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > Y) !== (yj > Y) && X < (xj - xi) * (Y - yi) / (yj - yi) + xi) inside = !inside;
    }
    if (inside) px1(P, x, y, typeof col === 'function' ? col(x, y) : col, g);
  }
}
/** A one-pixel line (Bresenham). */
export function line(P, x0, y0, x1, y1, c, g) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy;
  for (;;) { px1(P, x0, y0, c, g); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}
/** A puff of steam: a few pale pixels round x, y, size 0-2. */
function steam(P, x, y, s = 1) {
  const pts = s > 1 ? [[0, 0], [1, 0], [-1, 0], [0, -1], [1, -1], [-1, 1], [2, 1], [0, 1], [1, 1], [-2, 0], [0, -2]] : s > 0 ? [[0, 0], [1, 0], [0, -1], [-1, 0], [1, 1]] : [[0, 0], [1, -1]];
  pts.forEach(([dx, dy], i) => px1(P, Math.round(x + dx), Math.round(y + dy), i === 0 ? HE[1] : STEAM[i < 4 ? 1 : 0]));
}
/** Glaze over the top of an ellipse (cx, cy, rx, ry) down to `depth` rows, with drips. */
export function glazeTop(P, cx, cy, rx, ry, depth, ramp, seed = 7) {
  for (let x = Math.ceil(cx - rx); x < cx + rx; x++) {
    const u = (x + 0.5 - cx) / rx;
    if (Math.abs(u) >= 1) continue;
    const top = Math.round(cy - ry * Math.sqrt(1 - u * u));
    const run = depth + Math.round(1.2 * Math.sin(x * 0.9 + seed)) + ((x * seed) % 9 === 0 ? 2 : 0);
    for (let y = top; y < top + run; y++) {
      const v = (y + 0.5 - cy) / ry, nz = Math.sqrt(Math.max(0, 1 - u * u - v * v));
      px1(P, x, y, tone(ramp, u, v, nz));
    }
  }
}

/* ---------- Kettle: a waterlogged clay kettle galloping on four stubby legs, its spout a horn along its lane ---------- */
const KETTLE = { W: 44, H: 34 };
/** o: legs [front, back] stride, by (bob), lid (0-3 rattle), aim (spout 0 raised, 1 level: lowered to charge), lean, jet (steam 0-2), trail. */
function kettle(P, o = {}) {
  const [fs, bs] = o.legs ?? [0, 0], by = o.by ?? 0, lid = o.lid ?? 0, aim = o.aim ?? 0, lx = o.lean ?? 0, jet = o.jet ?? 1;
  const leg = (x, s, t) => { post(P, x + s, 24 + by, x + 2 + s, 30, CLAY, t); P.r(x + s - 1, 30, 4, 1, CLAY[1 + t]); px1(P, x + s + 3, 30, BONE); };
  leg(9 + lx, -bs, -2); leg(24 + lx, -fs, -2);
  // Steam trailing off its back while it runs.
  const tr = o.trail ?? 0;
  if (tr > 0) { steam(P, 5 + lx - tr, 14 + by, 1); steam(P, 2 + lx - tr, 18 + by, tr > 1 ? 2 : 0); }
  // The handle: a thick clay arch over its back, three clay spines along it.
  for (let a = 0; a <= 16; a++) { const t = Math.PI * (0.5 + a / 16 * 0.6); const x = Math.round(14 + lx + Math.cos(t) * 7), y = Math.round(17 + by - Math.sin(t) * 7.5); P.r(x, y, 2, 2, CLAY[a < 8 ? 4 : 3]); px1(P, x + 1, y + 1, CLAY[2]); }
  [[11, 10], [8, 13]].forEach(([x, y]) => { px1(P, x + lx - 1, y + by - 1, CLAY[4]); px1(P, x + lx - 2, y + by - 1, CLAY[3]); });
  // The spout: thick at the belly, tapering forward; raised at rest, lowered level like a horn to charge.
  const ex = 39 + lx, ey = Math.round(11 + aim * 6 + by);
  for (let i = 0; i <= 10; i++) { const x = 27 + lx + (ex - 27 - lx) * i / 10, y = 21 + by + (ey - 21 - by) * i / 10; ball(P, x, y, 1.3, 2.6 - i * 0.14, RUST, 1); }
  ball(P, ex + 1, ey, 1.2, 2, VERD, 1);
  hot(P, ex + 2, ey, jet > 1 ? FI[4] : FI[3]); hot(P, ex + 2, ey + 1, FI[2]);
  if (jet > 0) { steam(P, ex + 3 + (aim > 0.5 ? 1 : 0), ey - 2 - (aim > 0.5 ? 0 : 1), jet); if (jet > 1) steam(P, ex + 5, ey - 4 + (aim > 0.5 ? 3 : 0), 1); }
  // The belly: one clay ball, rust glaze running down its top half.
  ball(P, 19 + lx, 20 + by, 11, 8.5, CLAY);
  glazeTop(P, 19 + lx, 20 + by, 11, 8.5, 6, RUST, 5);
  // The verdigris hoop, riveted.
  for (let x = 9; x <= 29; x++) { const u = (x + 0.5 - 19) / 11, y = Math.round(24 + by + (1 - u * u) * 1.2); px1(P, x + lx, y, VERD[x < 13 ? 1 : 2]); px1(P, x + lx, y + 1, VERD[1]); if (x % 5 === 2) px1(P, x + lx, y, BONE); }
  // Cracks lit from the fire inside.
  [[12, 21], [13, 22], [14, 23], [18, 27], [19, 28]].forEach(([x, y]) => hot(P, x + lx, y + by, FI[2]));
  // The lid, rattling up on a slit of fire.
  if (lid > 0) for (let x = 14; x <= 24; x++) hot(P, x + lx, 12 + by, lid > 1 && x % 2 ? FI[4] : FI[3]);
  ball(P, 19 + lx, 11.5 + by - lid, 6, 1.8, RUST, 1);
  ball(P, 19 + lx, 9 + by - lid, 1.6, 1.3, VERD, 1);
  if (lid > 1) steam(P, 15 + lx, 7 + by - lid, 1);
  // Face, right above the spout: a sloped brow, slit eyes, a fanged crescent grin.
  P.r(22 + lx, 15 + by, 8, 1, RUST[1]); px1(P, 29 + lx, 16 + by, RUST[1]);
  hot(P, 23 + lx, 16 + by, FI[4]); hot(P, 24 + lx, 16 + by, FI[3]); hot(P, 27 + lx, 17 + by, FI[4]); hot(P, 28 + lx, 17 + by, FI[3]);
  const wide = o.bite ? 1 : 0;
  P.r(22 + lx, 20 + by, 8, 2 + wide, SO[0]); P.r(23 + lx, 22 + by + wide, 5, 1, SO[0]);
  hot(P, 25 + lx, 21 + by, FI[2]); if (wide) hot(P, 25 + lx, 22 + by, FI[3]);
  [[22, 20], [24, 20], [26, 20], [28, 20]].forEach(([x, y]) => px1(P, x + lx, y + by, BONE));
  [[23, 22], [27, 22]].forEach(([x, y]) => px1(P, x + lx, y + by + wide, BONE));
  leg(13 + lx, bs, 0); leg(28 + lx, fs, 0);
}

/* ---------- Twin Jug: a small clay jug hopping on stubby feet, a fire out of its neck swept back like a mane ---------- */
const JUG = { W: 32, H: 31 };
/** o: hop, flame (0-3 height), fire ramp, glaze ramp, lean, jaw (0-1), feet (tuck). */
function twinJug(P, o = {}) {
  const hp = -(o.hop ?? 0), fl = o.flame ?? 1, F = o.fire, G = o.glaze, lx = o.lean ?? 0, jaw = o.jaw ?? 0;
  const fire = (x, y, lvl) => hot(P, x, y, F[Math.max(1, Math.min(F.length - 1, lvl))]);
  // Three stubby feet.
  [11, 16, 21].forEach((x, i) => { post(P, x + lx, 25 + hp, x + 2 + lx, 28 + Math.round(hp * 0.4), CLAY, i === 1 ? -1 : 0); });
  // The loop handle on its back.
  for (let a = 0; a <= 12; a++) { const t = Math.PI * (0.35 + a / 12 * 1.05); P.r(Math.round(10 + lx + Math.cos(t) * 4.5), Math.round(15 + hp - Math.sin(t) * 4.5), 2, 1, CLAY[a < 6 ? 3 : 2]); }
  // The broken stub where it was fired to its twin, the break still glowing.
  ball(P, 6 + lx, 20 + hp, 3, 2.2, CLAY, -1);
  [[3, 18], [4, 19], [3, 20], [4, 21], [3, 22]].forEach(([x, y]) => fire(x + lx, y + hp, 3));
  // Neck and belly.
  post(P, 13 + lx, 9 + hp, 19 + lx, 14 + hp, CLAY, 0);
  ball(P, 16 + lx, 20 + hp, 8.5, 6.8, CLAY);
  glazeTop(P, 16 + lx, 20 + hp, 8.5, 6.8, 4, G, 3);
  post(P, 13 + lx, 9 + hp, 19 + lx, 11 + hp, G, 1);
  // The fire out of its neck: tongues that sweep back like a mane, brightest at the lip.
  // Each tongue: [base x, tip x, tip y]; the mane leans back further the further back it sits.
  const T = [[18, 18, 3], [16, 14, 1], [14, 10, 2], [13, 6, 5], [13, 3, 8]];
  T.forEach(([bx, tx, ty], i) => {
    const top = ty - fl + (i > 2 ? Math.round(fl / 2) : 0), tx2 = tx - (i > 0 ? fl : 0);
    poly(P, [[bx - 1.5 + lx, 10 + hp], [bx + 2 + lx, 10 + hp], [tx2 + 0.5 + lx, top + hp]], (x, y) => F[Math.max(1, Math.min(F.length - 1, Math.round(1 + 3 * (y - top - hp) / Math.max(1, 10 - top)) + (i < 2 ? 1 : 0)))], 1);
  });
  for (let x = 13; x <= 19; x++) fire(x + lx, 8 + hp, 4);
  // Lip.
  pipe(P, 12 + lx, 20 + lx, 9.5 + hp, 1, G, 1); for (let x = 14; x <= 18; x++) fire(x + lx, 9 + hp, 4);
  // The face on the belly: a glazed brow, slit eyes, a fanged grin lit by the same fire.
  P.r(17 + lx, 16 + hp, 7, 1, G[1]);
  fire(18 + lx, 17 + hp, 4); fire(19 + lx, 17 + hp, 3); fire(21 + lx, 17 + hp, 4); fire(22 + lx, 17 + hp, 3);
  P.r(17 + lx, 20 + hp, 7, 2 + jaw, SO[0]);
  fire(20 + lx, 21 + hp, 2 + jaw); if (jaw) fire(19 + lx, 22 + hp, 2);
  [[17, 20], [19, 20], [21, 20], [23, 20]].forEach(([x, y]) => px1(P, x + lx, y + hp, BONE));
  [[18, 21], [22, 21]].forEach(([x, y]) => px1(P, x + lx, y + hp + jaw, BONE));
}

/* ---------- Glass Warden: a hunched golem of cracked furnace glass round a banked ember, bristling with shards ---------- */
const WARDEN = { W: 48, H: 42 };
/** o: by (bob), sw (stride), shield 'low' | 'up' (Mirror Ward) | 'thrust', core 0-2, lean. */
function glassWarden(P, o = {}) {
  const by = o.by ?? 0, sw = o.sw ?? 0, sh = o.shield ?? 'low', core = o.core ?? 1, lx = o.lean ?? 0;
  const glassIn = (cx, cy, rx, ry, lift = 0) => (x, y) => { const u = Math.max(-0.95, Math.min(0.95, (x + 0.5 - cx) / rx)), v = Math.max(-0.95, Math.min(0.95, (y + 0.5 - cy) / ry)); return tone(GLASS, u, v, Math.sqrt(Math.max(0.05, 1 - u * u - v * v)), lift); };
  const S = (pts, dy = by, dx = lx) => pts.map(([x, y]) => [x + dx, y + dy]);
  // Feet: jagged glass hooves.
  poly(P, S([[12 - sw, 40], [14 - sw, 36], [19 - sw, 35.5], [21 - sw, 40]], 0), GLASS[1]);
  poly(P, S([[24 + sw, 40], [26 + sw, 36], [31 + sw, 35.5], [33 + sw, 40]], 0), GLASS[2]);
  // Back arm: a long broken shard, sharp at the end.
  poly(P, S([[8, 17], [13, 16], [12, 28 - sw], [7, 36 - sw], [5, 28 - sw]]), glassIn(9, 22, 6, 12, -1));
  // Shard spikes off the back and shoulders.
  poly(P, S([[13, 16], [7, 5], [18, 12]]), glassIn(11, 9, 6, 7, 1));
  poly(P, S([[17, 12], [15, 1], [22, 10]]), glassIn(17, 5, 5, 7, 1));
  poly(P, S([[28, 12], [34, 4], [31, 15]]), glassIn(31, 8, 4, 6, 0));
  // Torso: faceted panes, hunched forward, the ember core seen through the glass.
  const torso = S([[11, 15], [21, 10], [32, 13], [35, 26], [28, 36], [17, 36], [10, 27]]);
  poly(P, torso, glassIn(21, 21, 14, 15));
  const cx = 22 + lx, cy = 25 + by;
  ball(P, cx, cy, 5.5, 5.5, [FI[0], FI[1], FI[1], FI[2]], 0); // the ember's glow in the glass
  for (let y = cy - 6; y <= cy + 6; y++) for (let x = cx - 6; x <= cx + 6; x++) { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d < 2.6 + core * 0.6) hot(P, x, y, d < 1.4 + core * 0.4 ? FI[4] : FI[3]); else if (d < 4.2 && (x + y) % 2 === 0) hot(P, x, y, FI[2]); }
  // Facet lines and cracks: bone-white where they catch the light.
  line(P, 21 + lx, 10 + by, 22 + lx, 18 + by, GLASS[4]); line(P, 22 + lx, 18 + by, 11 + lx, 15 + by, GLASS[4]); line(P, 22 + lx, 18 + by, 32 + lx, 13 + by, GLASS[3]);
  line(P, 10 + lx, 27 + by, 17 + lx, 31 + by, GLASS[3]); line(P, 17 + lx, 31 + by, 27 + lx, 31 + by, GLASS[2]); line(P, 27 + lx, 31 + by, 35 + lx, 26 + by, GLASS[2]);
  [[14, 18], [16, 21], [15, 23], [17, 26], [30, 18], [28, 21], [29, 23]].forEach(([x, y]) => px1(P, x + lx, y + by, BONE));
  // Head: a low wedge thrust forward, a heavy brow over a slanted eye slit, shard tusks below.
  poly(P, S([[24, 14], [25, 18], [27, 14]]), GLASS[4]); poly(P, S([[29, 13], [30, 17], [31, 13]]), GLASS[4]);
  poly(P, S([[19, 9], [24, 5], [33, 7], [35, 11], [29, 14], [21, 13]]), glassIn(25, 8, 9, 5, 1));
  poly(P, S([[23, 8.5], [34, 9.5], [33, 11.5], [25, 11]]), SO[0]);
  hot(P, 27 + lx, 9 + by, FI[4]); hot(P, 28 + lx, 10 + by, FI[3]); hot(P, 31 + lx, 10 + by, FI[4]); hot(P, 32 + lx, 10 + by, FI[3]);
  // Front arm: a mirror shield, its edge broken into a saw of shards. Raised before its face for Mirror Ward.
  const sy = sh === 'up' ? -9 : 0, sx = sh === 'thrust' ? 4 : sh === 'up' ? 1 : 0;
  const shield = S([[31, 17], [37, 19], [39, 23], [41, 24], [39, 27], [41, 30], [39, 32], [33, 34 + (sh === 'low' ? sw : 0)]], by + sy, lx + sx);
  poly(P, shield, glassIn(36 + lx + sx, 22 + by + sy, 6, 10, 1));
  line(P, 33 + lx + sx, 20 + by + sy, 34 + lx + sx, 28 + by + sy, BONE); px1(P, 35 + lx + sx, 20 + by + sy, BONE);
  if (sh === 'up') { [[43, 14], [44, 18], [42, 22], [43, 10]].forEach(([x, y], i) => px1(P, x + lx, y + by, i % 2 ? GLASS[4] : BONE)); }
  if (sh === 'thrust') { [[44, 24], [45, 28], [43, 31], [45, 20], [42, 35]].forEach(([x, y], i) => px1(P, x + lx, y + by, i % 2 ? GLASS[4] : BONE)); }
}

/** A shaded, tilted disc (an ellipse turned by `ang` radians): a plate seen edge-on. */
function disc(P, cx, cy, rx, ry, ang, ramp, lift = 0) {
  const c = Math.cos(ang), s = Math.sin(ang), R = Math.max(rx, ry) + 1;
  for (let y = Math.floor(cy - R); y <= Math.ceil(cy + R); y++) for (let x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) {
    const X = x + 0.5 - cx, Y = y + 0.5 - cy, u = (X * c + Y * s) / rx, v = (-X * s + Y * c) / ry, d2 = u * u + v * v;
    if (d2 > 1) continue;
    px1(P, x, y, tone(ramp, u * 0.6, v, Math.sqrt(1 - d2), lift));
  }
}

/* ---------- Sluice Crawler: a brass-plated crab hauling foundry water in its shell, one serrated great claw ---------- */
const CRAWLER = { W: 42, H: 30 };
/** Brass plate: soot in the creases, the Foundry's brass, a biscuit-pale catch-light. */
const FBRASS = [SO[2], SO[4], HE[0], CL[2], CL[3]];
/** o: legs (phase -2..2), by (bob), claw (raise in px), snap (0 shut .. 2 wide), tank (0-2 glow), vent (steam 0-2), slam. */
function crawler(P, o = {}) {
  const ph = o.legs ?? 0, by = o.by ?? 0, cl = o.claw ?? 0, snap = o.snap ?? 0, tank = o.tank ?? 1, vent = o.vent ?? 0;
  // Legs: three a side, bent at the knee and ending in points; far legs a shade darker, near legs over the shell's rim.
  const leg = (bx, dir, k, c0, c1, p) => {
    const kx = bx + dir * (4 + k) + p, ky = 18 + by + 1, fx = bx + dir * (5 + k * 1.3) + p * 1.5, fy = 27;
    line(P, bx, 19 + by, kx, ky - 2, c0); line(P, bx, 20 + by, kx, ky - 1, c0);
    line(P, kx, ky - 1, fx, fy, c1); px1(P, fx, fy, SO[1]);
  };
  for (let k = 0; k < 3; k++) { const p = (k % 2 ? ph : -ph); leg(9 + k * 3, -1, k, SO[3], SO[3], p); leg(22 + k * 3, 1, k, SO[3], SO[3], -p); }
  // The valve stack on its back, venting steam.
  post(P, 13, 7 + by, 14, 11 + by, IRONR, 0); ball(P, 13.5, 6.5 + by, 2, 1, VERD, 1);
  if (vent > 0) { steam(P, 13, 4 + by, vent); if (vent > 1) steam(P, 11, 1 + by, 1); }
  // Shell: a low brass dome, flat underneath, a saw-tooth ridge of spikes along its top.
  ball(P, 17, 18 + by, 13, 8, FBRASS, -1, (x, y) => y > 21 + by);
  [[8, 12, 10, 6, 12, 11], [12, 10, 15, 4, 17, 9], [17, 9, 20, 4, 22, 9], [22, 10, 25, 5, 26, 11]].forEach(([a, b, c, d, e, f], i) => poly(P, [[a, b + by], [c, d + by], [e, f + by]], (x, y) => y < d + by + 2 ? FBRASS[3] : FBRASS[i % 2 ? 2 : 1]));
  P.r(5, 21 + by, 25, 1, FBRASS[1]); P.r(7, 22 + by, 21, 1, SO[2]); // the rim and its shadow
  // Plate seams and rivets.
  line(P, 11, 12 + by, 10, 21 + by, FBRASS[1]); line(P, 24, 12 + by, 25, 21 + by, FBRASS[1]);
  [[7, 18], [27, 18], [12, 20], [23, 20]].forEach(([x, y]) => px1(P, x, y + by, BONE));
  // The water tank window: a sunken slit of foundry water, sloshing, glowing cold when the ring is coming.
  const W = tank > 1 ? [COLD[2], COLD[3], COLD[4]] : tank > 0 ? [COLD[1], COLD[2], COLD[3]] : [SO[2], COLD[1], COLD[2]];
  poly(P, [[12, 15 + by], [23, 14.5 + by], [22, 18 + by], [13, 18 + by]], SO[0]);
  for (let x = 13; x <= 21; x++) { const s = (x + (o.slosh ?? 0)) % 4 === 0 ? 0 : 1; px1(P, x, 16 + by + s, W[2], tank > 1 ? 1 : 0); px1(P, x, 17 + by, W[1], tank > 1 ? 1 : 0); if (!s) px1(P, x, 16 + by + 1, W[1]); }
  // Eye stalks, cold slit eyes.
  line(P, 25, 12 + by, 25, 6 + by, FBRASS[2]); line(P, 27, 12 + by, 28, 7 + by, FBRASS[2]);
  [[25, 5], [28, 6]].forEach(([x, y]) => { P.r(x - 1, y - 1 + by, 3, 2, SO[0]); px1(P, x, y - 1 + by, COLD[4], 1); px1(P, x + 1, y - 1 + by, COLD[3], 1); });
  // Mandibles under the front of the shell.
  line(P, 29, 20 + by, 31, 22 + by + (snap > 1 ? 1 : 0), SO[3]); line(P, 28, 21 + by, 29, 23 + by, SO[2]); px1(P, 31, 21 + by, BONE);
  // The great claw: a jointed brass arm raised off the front, a serrated pincer at its end.
  const hx = 31 + (o.slam ? 3 : 0), hy = 12 + by - cl + (o.slam ? 8 : 0);
  ball(P, 28, 17 + by, 2, 2, FBRASS, 0);
  for (let i = 0; i <= 5; i++) ball(P, 28 + (hx - 28) * i / 5, 17 + by + (hy - 17 - by) * i / 5, 2, 2, FBRASS, i > 3 ? 1 : 0);
  // Upper jaw (fixed) and lower jaw (opens by `snap`), with teeth along their inner edges.
  ball(P, hx, hy, 2.8, 2.6, FBRASS, 1); // the claw's palm
  const lj = snap * 1.5;
  poly(P, [[hx - 1, hy - 1], [hx + 2, hy - 6], [hx + 8, hy - 5], [hx + 7, hy - 3], [hx + 2, hy - 0.5]], (x, y) => y < hy - 4 ? FBRASS[4] : FBRASS[3]);
  poly(P, [[hx, hy + 1], [hx + 7, hy + 0.5 + lj * 0.6], [hx + 6, hy + 3 + lj], [hx + 1, hy + 3.5 + lj * 0.5]], (x, y) => y > hy + 2 + lj * 0.5 ? FBRASS[1] : FBRASS[2]);
  // The gape between the fingers, dark, notched where the serrations meet.
  if (snap > 0) for (let x = hx + 2; x <= hx + 6; x++) { const a = Math.round(hy - 2 + (x - hx) * 0.1), b = Math.round(hy + 1 + (x - hx) * lj * 0.09); for (let y = a; y < b; y++) px1(P, x, y, SO[0]); }
  if (o.slam) [[hx + 5, hy + 4], [hx + 7, hy + 3], [hx + 3, hy + 5], [hx, hy + 6], [hx + 6, hy + 5]].forEach(([x, y], i) => px1(P, x, Math.min(CRAWLER.H - 1, y), COLD[i % 2 ? 3 : 4], 1)); // spray where it slams
}

/* ---------- Ballast: a drowned clay ballast-jar bound in stolen iron, a diving helm for a head, a chain on its shoulder ---------- */
const BALLAST = { W: 44, H: 44 };
/** Stolen iron (helm, hoops, boots, sleeves), from MASTER.iron. */
const IRONR = [SO[1], ...MASTER.iron];
/** o: feet [left, right] lift, by (bob), arms 'down' | 'up' (heaving, the slam's cast) | 'slam', visor 0-2 glow. */
function ballast(P, o = {}) {
  const [lf, rf] = o.feet ?? [0, 0], by = o.by ?? 0, arms = o.arms ?? 'down', vz = o.visor ?? 1;
  // Lead boots.
  ball(P, 15, 39 - lf, 5.5, 3, IRONR, -1); ball(P, 28, 39 - rf, 5.5, 3, IRONR, 0);
  post(P, 13, 33 + by, 17, 37 - lf, IRONR, -1); post(P, 26, 33 + by, 30, 37 - rf, IRONR, 0);
  // Far arm: a thick iron sleeve, a clay fist.
  const arm = (sx, sy, ex, ey, t) => {
    for (let i = 0; i <= 6; i++) ball(P, sx + (ex - sx) * i / 6, sy + (ey - sy) * i / 6, 2.6, 2.6, IRONR, t);
    ball(P, ex, ey, 3.4, 3.2, CLAY, t + 1); px1(P, Math.round(ex - 1), Math.round(ey - 2), CLAY[5]);
  };
  const A = arms === 'up' ? [[10, 20, 9, 6], [34, 20, 35, 5]] : arms === 'slam' ? [[10, 22, 6, 38], [34, 22, 39, 38]] : [[10, 21, 6, 31], [34, 21, 38, 31]];
  arm(A[0][0], A[0][1] + by, A[0][2], A[0][3] + by, -1);
  // The jar: a fat waterlogged clay belly, rust glaze running off its shoulder, verdigris creeping up from the foot.
  ball(P, 22, 25 + by, 13, 11.5, CLAY);
  glazeTop(P, 22, 25 + by, 13, 11.5, 5, RUST, 4);
  for (let x = 11; x <= 33; x++) { const h = 2 + Math.round(1.5 + 1.5 * Math.sin(x * 1.3)); for (let y = 0; y < h; y++) { const yy = 34 + by - y; if (yy > 25 + by) px1(P, x, yy, y === h - 1 ? VERD[2] : VERD[1]); } }
  // Two riveted iron hoops round it.
  [21, 29].forEach((hy, j) => {
    for (let x = 10; x <= 34; x++) { const u = (x + 0.5 - 22) / 13; if (Math.abs(u) >= 1) continue; const y = Math.round(hy + by + (1 - u * u) * 1.5); px1(P, x, y, IRONR[x < 16 ? 3 : 2]); px1(P, x, y + 1, IRONR[1]); if (x % 4 === j * 2) px1(P, x, y, BONE); }
  });
  // A crack through the clay, lit from inside.
  [[16, 24], [17, 25], [17, 26], [18, 27]].forEach(([x, y]) => hot(P, x, y + by, FI[2]));
  // The diving helm: an iron dome with three spikes, a burning visor slit and a grille of iron teeth.
  ball(P, 24, 11 + by, 7.5, 7, IRONR, 1);
  [[19, 5, 3], [23, 4, 4.5], [27, 5, 3.5]].forEach(([x, y, h]) => poly(P, [[x - 1.5, y + by + 1], [x + 0.5, y + by - h], [x + 2, y + by + 1]], (xx, yy) => yy < y + by - h / 2 ? IRONR[4] : IRONR[2]));
  P.r(23, 10 + by, 9, 3, SO[0]);
  for (let x = 24; x <= 30; x++) hot(P, x, 11 + by, x > 28 ? FI[3] : vz > 1 ? FI[4] : FI[3]);
  if (vz > 0) { hot(P, 26, 10 + by, FI[2]); hot(P, 29, 10 + by, FI[2]); }
  P.r(24, 14 + by, 7, 2, SO[0]); [24, 26, 28, 30].forEach((x) => { px1(P, x, 14 + by, IRONR[4]); px1(P, x, 15 + by, IRONR[3]); });
  ball(P, 18, 15 + by, 3, 1.2, IRONR, 0); // the collar where helm meets jar
  // A loop of chain over the near shoulder.
  for (let k = 0; k < 6; k++) { const x = 33 + Math.round(k * 0.4), y = 14 + by + k * 3; px1(P, x, y, IRONR[4]); px1(P, x + 1, y + 1, IRONR[3]); px1(P, x, y + 2, IRONR[2]); px1(P, x - 1, y + 1, IRONR[2]); }
  arm(A[1][0], A[1][1] + by, A[1][2], A[1][3] + by, 0);
  if (arms === 'slam') [[3, 41], [7, 42], [11, 42], [35, 42], [40, 41], [42, 42], [38, 43]].forEach(([x, y], i) => px1(P, x, y, i % 2 ? VERD[2] : STEAM[1])); // silt and spray thrown up
}

/* ---------- Platter: a broad clay carrier hunched behind its great platter (3D draws the platter), spare plates on its back ---------- */
const PLATTER = { W: 44, H: 38 };
/** o: feet [left, right] lift, by (bob), lean, pose 'walk' | 'brace' (Shield Bash wind-up) | 'bash', eyes 0-2. */
function platter(P, o = {}) {
  const [lf, rf] = o.feet ?? [0, 0], by = o.by ?? 0, lx = o.lean ?? 0, pose = o.pose ?? 'walk', ey = o.eyes ?? 1;
  // Stumpy legs with bone toe claws.
  const leg = (x, lift, t) => { ball(P, x, 33 - lift, 4.5, 3.5, CLAY, t); px1(P, x + 2, 36 - lift, BONE); px1(P, x + 4, 36 - lift, BONE); };
  leg(14, lf, -1);
  // Back arm, braced forward too.
  const arm = (sx, sy, ex, ey2, fist, t) => { for (let i = 0; i <= 6; i++) ball(P, sx + (ex - sx) * i / 6, sy + (ey2 - sy) * i / 6, 2.6, 2.6, CLAY, t); ball(P, ex, ey2, fist, fist * 0.9, CLAY, t + 1); };
  const reach = pose === 'bash' ? 2 : pose === 'brace' ? -3 : 0;
  arm(12 + lx, 19 + by, 19 + lx + reach, 28 + by, 3, -1);
  // The stack of spare plates slung on its back, edge-on, a verdigris rope round them.
  [[0, RUST, 0], [-3, CLAY, 1], [-6, RUST, 1]].forEach(([dy, R, t]) => {
    disc(P, 10 + lx, 14 + by + dy, 7, 2, -0.5, R, t);
    for (let k = -3; k <= 3; k++) px1(P, Math.round(10 + lx + k), Math.round(14 + by + dy - k * 0.55 + 1), k === 0 ? VERD[3] : VERD[1]);
  });
  // The body: a broad hump, rust glaze over the shoulders, verdigris weathering at the foot.
  const bx = 22 + lx, bcy = 21 + by;
  ball(P, bx, bcy, 14, 12, CLAY, 0, (x, y) => y > 32 + by);
  glazeTop(P, bx, bcy, 14, 12, 7, RUST, 3);
  for (let x = bx - 13; x <= bx - 1; x++) { const h = 1 + Math.round(1.2 + Math.sin(x * 1.7)); for (let y = 0; y < h; y++) px1(P, x, 32 + by - y, y === h - 1 ? VERD[2] : VERD[1]); }
  [[bx - 7, 24], [bx - 6, 25], [bx - 6, 26], [bx - 7, 27], [bx + 2, 25], [bx + 3, 26], [bx + 3, 27]].forEach(([x, y]) => hot(P, x, y + by, FI[2]));
  P.r(bx - 13, 32 + by, 26, 1, CLAY[1]); // its heavy underside
  leg(28, rf, 0);
  // The sunken head, low between the shoulders: a lump of clay with a jutting jaw.
  const hx = 32 + lx + (pose === 'bash' ? 1 : 0), hy = 16 + by + (pose === 'brace' ? 1 : 0);
  ball(P, hx, hy, 6, 5, CLAY, 0);
  // The wide grin, lit from inside, tusks up from the jaw and a row of fangs.
  const open = pose === 'bash' ? 1 : 0;
  P.r(hx - 4, hy + 2, 11, 2 + open, SO[0]); P.r(hx - 3, hy + 4 + open, 8, 1, SO[0]);
  hot(P, hx + 1, hy + 3, open ? FI[3] : FI[2]); hot(P, hx + 2, hy + 3, FI[2]); if (open) hot(P, hx + 1, hy + 4, FI[3]);
  [hx - 2, hx + 1, hx + 4].forEach((x) => px1(P, x, hy + 2, BONE));
  px1(P, hx - 3, hy + 4 + open, BONE); px1(P, hx - 3, hy + 3 + open, BONE); px1(P, hx + 5, hy + 4 + open, BONE); px1(P, hx + 5, hy + 3 + open, BONE); // tusks up from the jaw
  // The brow: a chipped plate rim, thick and low, sloping down to the front, over two slit eyes.
  poly(P, [[hx - 6, hy - 3], [hx + 6, hy - 2.5], [hx + 6, hy - 0.5], [hx + 4, hy - 1], [hx + 3, hy], [hx - 5, hy - 1]], (x, y) => y < hy - 2 ? RUST[3] : RUST[2]);
  const E = ey > 1 ? [FI[4], FI[4]] : [FI[4], FI[3]];
  hot(P, hx - 1, hy - 0, E[0]); hot(P, hx, hy, E[1]); hot(P, hx + 3, hy + 0, E[0]); hot(P, hx + 4, hy, E[1]);
  // Front arm braced forward: a broad clay fist with a verdigris band.
  const fx = Math.min(40, 39 + lx + reach), fy = 28 + by + (pose === 'brace' ? -2 : 0);
  arm(30 + lx, 25 + by, fx, fy, 3.6, 0);
  { const wx = Math.round(30 + lx + (fx - 30 - lx) * 0.6), wy = Math.round(25 + by + (fy - 25 - by) * 0.6); for (let d = -2; d <= 2; d++) { px1(P, wx, wy + d, d < 0 ? VERD[3] : VERD[2]); px1(P, wx + 1, wy + d, VERD[1]); } }
  hot(P, fx + 1, fy, FI[2]);
}

/* ======================= the Glarewell (HD-2D step 4d) ======================= */
// docs/design/glarewell-foes.md and world.md: the Glass Heir's lens-tower. Court clay again, under black glaze with a
// lens-violet sheen, fitted with polished brass (ACCENTS.glarewell); the light they carry is white-gold. The floor is
// cool lilac slate, so warm clay and brass stand off it and the black Inkpot keeps a violet edge.
const [GLBRASS, VIOLET] = ACCENTS.glarewell;
/** Black glaze with a lens-violet sheen where it catches the light (the Inkpot, the Lensbearer's cowl). */
const INKG = [SO[0], SO[1], SO[2], ACCENTS.hammerdeep[0], VIOLET];
/** Wet ink: black, a violet glint at most. */
const INK = [SO[0], SO[1], SO[2]];
/** Polished brass, shadow to the bone-white glint. */
const BRASS = [SO[2], HE[0], GLBRASS, CL[3], BONE];
/** Lens glass: violet where thick, frost, bone where the light sits in it. */
const LENS = [SO[1], VIOLET, ACCENTS.coldmarrow[0], BONE];
/** Cold eyes (the Inkpot): frost round a bone pinprick, never the Interrupt blue. */
const FROST = ACCENTS.coldmarrow[0];
/** White-gold light (the Glare, the lamp flames): fire's hottest steps and bone. */
const GLARE = [FI[2], FI[3], FI[4], BONE];

/* ---------- Inkpot: a small black-glazed pot running on legs of its own ink, its lip brimming over ---------- */
const INKPOT = { W: 28, H: 24 };
/** o: legs (stride phase -1..1), by (bob), lean, claws ('rest' | 'back' | 'reach'), jaw (0-2), well (ink bulge 0-2). */
function inkpot(P, o = {}) {
  const s = o.legs ?? 0, by = o.by ?? 0, lx = o.lean ?? 0, claws = o.claws ?? 'rest', jaw = o.jaw ?? 0, well = o.well ?? 1;
  // Ink streamers trailing behind it.
  [[10, 3, 0], [13, 4, 1], [16, 3, 2]].forEach(([y, len, k]) => { for (let i = 0; i < len + Math.abs(s); i++) px1(P, 6 + lx - i, y + by + ((i + k + (s > 0 ? 1 : 0)) % 3 === 0 ? 1 : 0), i > len - 1 ? INK[1] : INK[2]); });
  // Legs of ink: four splayed tendrils, thinning to a splash on the floor; near and far pairs swing opposite.
  const leg = (x, d, ph, c) => { const fx = x + d + Math.round(ph * 2); line(P, x + lx, 17 + by, fx + lx, 21, c); px1(P, fx + lx - 1, 22, INK[1]); px1(P, fx + lx, 22, INK[1]); px1(P, fx + lx + 1, 22, INK[0]); };
  leg(9, -3, s, INK[1]); leg(17, 1, s, INK[1]); // far
  // The pot: a round black-glazed belly under a short neck.
  ball(P, 14 + lx, 13 + by, 8, 6.5, INKG);
  post(P, 11 + lx, 5 + by, 17 + lx, 7 + by, INKG, 0);
  ball(P, 14 + lx, 5.5 + by, 5.5, 1.5, INKG, 1);
  // Ink brimming up over the lip, and dripping down the sides.
  ball(P, 14 + lx, 4.5 + by - (well > 1 ? 1 : 0), 3.6, 1.2 + well * 0.5, INK, 0);
  px1(P, 13 + lx, 3 + by - well, VIOLET);
  [[9, 7, 3], [19, 7, 4], [12, 8, 2]].forEach(([x, y, l]) => { for (let i = 0; i < l; i++) px1(P, x + lx, y + by + i, i === l - 1 ? INK[2] : INK[0]); });
  // The glaze's bright streak, top left.
  [[9, 11], [9, 10], [10, 9]].forEach(([x, y]) => px1(P, x + lx, y + by, BONE));
  // Slanted cold eyes and a torn maw of needle teeth on its front.
  const glint = (x, y) => { hot(P, x, y, BONE); hot(P, x + 1, y, FROST); };
  glint(16 + lx, 11 + by); glint(19 + lx, 11 + by); px1(P, 15 + lx, 10 + by, SO[0]); px1(P, 21 + lx, 10 + by, SO[0]);
  P.r(16 + lx, 15 + by, 6, 1 + jaw, SO[0]); P.r(17 + lx, 16 + by + jaw, 4, 1, SO[0]);
  [[16, 15], [18, 15], [20, 15]].forEach(([x, y]) => px1(P, x + lx, y + by, BONE));
  if (jaw) [[17, 16], [19, 16]].forEach(([x, y]) => px1(P, x + lx, y + by + jaw, BONE));
  // Ink claws: at rest, pulled back for the lunge, or reaching out along it.
  const cx = claws === 'reach' ? 27 : claws === 'back' ? 22 : 25, cy = claws === 'back' ? 12 : 16;
  [-1, 0, 1].forEach((d) => { line(P, 21 + lx, 15 + by, cx + lx - (d === 0 ? 0 : 1), cy + by + d * 2, INK[1]); px1(P, cx + lx - (d === 0 ? 0 : 1), cy + by + d * 2, VIOLET); });
  leg(12, -1, -s, INK[2]); leg(20, 3, -s, INK[2]); // near
}

/* ---------- Lensbearer: a tall clay jar under a black-glazed cowl, holding up the Glass Heir's brass lens ---------- */
const LENSB = { W: 42, H: 46 };
/** o: legs [l, r] lift, by (bob), staff ('rest' | 'up' (Glare) | 'aim'), heat 0-2 (the lens's light), sway. */
function lensbearer(P, o = {}) {
  const [ll, rl] = o.legs ?? [0, 0], by = o.by ?? 0, st = o.staff ?? 'rest', heat = o.heat ?? 0, sw = o.sway ?? 0;
  const foot = (x, lift, t) => { post(P, x, 39 + by, x + 3, 43 - lift, CLAY, t); P.r(x - 1, 43 - lift, 6, 2, CLAY[1 + t]); };
  foot(12, ll, -1); foot(20, rl, 0);
  // The staff: brass, held in the near hand; lens ring on top. Positions: hand (hx, hy), top (tx, ty).
  const S = st === 'up' ? { hx: 28, hy: 19, tx: 29, ty: 2 } : st === 'aim' ? { hx: 30, hy: 22, tx: 37, ty: 10 } : { hx: 28, hy: 25, tx: 31 + sw, ty: 7 };
  const bx = S.hx + (S.hx - S.tx) * 0.6, byy = S.hy + (S.hy - S.ty) * 0.6;
  line(P, bx, byy + by, S.tx, S.ty + 3 + by, BRASS[1]); line(P, bx + 1, byy + by, S.tx + 1, S.ty + 3 + by, BRASS[2]);
  // The body: a tall clay jar, terracotta below, the black-violet glaze running down from the cowl like a robe.
  ball(P, 17, 30 + by, 10, 11, CLAY);
  glazeTop(P, 17, 30 + by, 10, 11, 12, INKG, 4);
  // Glaze hem: ragged drips over the bare clay.
  for (let x = 8; x <= 26; x++) if ((x * 5) % 4 === 0) { const y = 31 + by + ((x * 3) % 5); P.r(x, y - 2, 1, 3, INKG[1]); px1(P, x, y + 1, INKG[0]); }
  // A brass band round the belly with the Heir's lens-mark.
  for (let x = 8; x <= 26; x++) { const u = (x + 0.5 - 17) / 10, y = Math.round(36 + by + (1 - u * u) * 1); px1(P, x, y, BRASS[x < 12 ? 1 : x < 22 ? 2 : 1]); }
  px1(P, 21, 37 + by, BRASS[4]);
  // The far arm: a thin clay arm hanging, bone talons.
  line(P, 10, 25 + by, 7, 34 + by, CLAY[2]); line(P, 9, 25 + by, 6, 34 + by, CLAY[1]); [[5, 35], [7, 36], [6, 36]].forEach(([x, y]) => px1(P, x, y + by, BONE));
  // The cowl: the jar's neck tipped forward into a pointed hood, a dark hollow under it.
  poly(P, [[9, 22 + by], [10, 12 + by], [14, 6 + by], [19, 5 + by], [25, 9 + by], [28, 14 + by], [27, 20 + by], [20, 23 + by]], (x, y) => { const u = (x + 0.5 - 17) / 11, v = (y + 0.5 - 13 - by) / 10; return tone(INKG, u, v, Math.sqrt(Math.max(0.05, 1 - u * u - v * v)), 1); });
  poly(P, [[18, 12 + by], [25, 12 + by], [27, 18 + by], [22, 20 + by], [18, 18 + by]], SO[0]);
  // Two glints in the hollow and a row of needle teeth.
  hot(P, 21, 14 + by, heat > 1 ? BONE : FI[4]); hot(P, 24, 14 + by, heat > 1 ? BONE : FI[4]); hot(P, 21, 15 + by, FI[3]); hot(P, 24, 15 + by, FI[3]);
  [[21, 17], [23, 17], [25, 17]].forEach(([x, y]) => px1(P, x, y + by, BONE));
  // A clay spine pressing through the glaze of the hunched back.
  [[10, 14], [9, 18], [8, 22]].forEach(([x, y]) => { px1(P, x, y + by, CLAY[3]); px1(P, x + 1, y + by - 1, CLAY[4]); });
  // The near arm: a sleeve of glaze, a clay hand round the staff, bone talons over it.
  line(P, 24, 24 + by, S.hx - 1, S.hy + by, INKG[2]); line(P, 24, 25 + by, S.hx - 1, S.hy + 1 + by, INKG[1]);
  ball(P, S.hx, S.hy + by, 1.8, 1.8, CLAY, 1); px1(P, S.hx + 1, S.hy - 1 + by, BONE); px1(P, S.hx + 2, S.hy + by, BONE);
  // The lens: a brass ring with three thorns curling round it, glass glowing more as the Glare builds.
  const lx = S.tx, ly = S.ty + by;
  ball(P, lx, ly, 4.2, 4.2, BRASS, 0);
  for (let y = Math.floor(ly - 3); y <= Math.ceil(ly + 3); y++) for (let x = Math.floor(lx - 3); x <= Math.ceil(lx + 3); x++) {
    const d = Math.hypot(x + 0.5 - lx, y + 0.5 - ly);
    if (d > 2.9) continue;
    if (heat > 0) hot(P, x, y, d < 1.2 ? BONE : d < 2.2 ? GLARE[heat > 1 ? 2 : 1] : GLARE[heat > 1 ? 1 : 0]);
    else px1(P, x, y, d < 1.2 ? LENS[3] : (x + y) % 3 === 0 ? LENS[2] : LENS[1]);
  }
  [[-4, -4], [4, -4], [0, -5]].forEach(([dx, dy]) => { px1(P, lx + dx, ly + dy, BRASS[3]); px1(P, lx + dx + Math.sign(dx), ly + dy - 1, BRASS[2]); });
  if (heat > 1) [[-6, 0], [6, 0], [0, -7], [-5, -5], [5, -5], [5, 5], [-5, 5]].forEach(([dx, dy], i) => hot(P, lx + dx, ly + dy, i % 2 ? GLARE[1] : GLARE[2]));
  if (st === 'aim') for (let i = 1; i <= 3; i++) { hot(P, lx + 4 + i, ly + i, GLARE[3 - Math.min(2, i - 1)]); hot(P, lx + 5 + i, ly - 1 + i * 2, GLARE[2]); hot(P, lx + 3 + i, ly + 2 + i * 2, GLARE[1]); }
}

/* ---------- Brandkeeper: a tall clay keeper in a brass-rimmed mantle of sherd spikes, a bone mask, a burning brand ---------- */
const BRANDK = { W: 42, H: 46 };
/** o: legs [l, r] lift, by (bob), arm ('rest' | 'up' (Brand) | 'throw'), pulse 0-2 (the brand's glow). */
function brandkeeper(P, o = {}) {
  const [ll, rl] = o.legs ?? [0, 0], by = o.by ?? 0, arm = o.arm ?? 'rest', pulse = o.pulse ?? 0;
  const foot = (x, lift, t) => { post(P, x, 38 + by, x + 3, 43 - lift, CLAY, t); P.r(x - 1, 43 - lift, 6, 2, CLAY[1 + t]); };
  foot(13, ll, -1); foot(21, rl, 0);
  // The far arm: long and thin, talons hooked low.
  line(P, 12, 23 + by, 7, 33 + by, CLAY[1]); line(P, 13, 23 + by, 8, 33 + by, CLAY[2]);
  [[6, 34], [7, 35], [9, 35]].forEach(([x, y]) => px1(P, x, y + by, BONE));
  // The body: a tall clay jar under a soot glaze, torn into a ragged hem.
  ball(P, 19, 30 + by, 9.5, 11, CLAY);
  glazeTop(P, 19, 30 + by, 9.5, 11, 15, [SO[0], SO[1], SO[2], SO[3], CL[0]], 6);
  // The brand on its chest: a burning sun-eye that pulses.
  const cx = 21, cy = 30 + by, r = 2.2 + pulse * 0.5;
  for (let y = Math.floor(cy - r - 2); y <= Math.ceil(cy + r + 2); y++) for (let x = Math.floor(cx - r - 2); x <= Math.ceil(cx + r + 2); x++) {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    if (d < 1) hot(P, x, y, SO[0]);
    else if (d < r) hot(P, x, y, d < r - 0.8 ? FI[4] : FI[3]);
    else if (d < r + 1.6 && (x + y + pulse) % 2 === 0) hot(P, x, y, FI[2]);
  }
  hot(P, cx, cy, SO[0]);
  // The mantle: a brass-rimmed collar of clay sherd spikes over the shoulders.
  const M = [[10, 23], [9, 16], [13, 20], [14, 14], [17, 19], [21, 17], [25, 19], [27, 14], [28, 20], [31, 17], [30, 23], [26, 25]];
  poly(P, [...M.map(([x, y]) => [x, y + by]), [20, 22 + by], [14, 25 + by]], (x, y) => tone(CLAY, (x + 0.5 - 18) / 12, (y + 0.5 - 19 - by) / 6, 0.7, 0));
  for (let x = 13; x <= 27; x++) { const u = (x + 0.5 - 20) / 7.5, y = Math.round(23 + by - (1 - u * u) * 2); px1(P, x, y, BRASS[x < 17 ? 3 : 2]); px1(P, x, y + 1, BRASS[1]); }
  [[9, 16], [14, 14], [27, 14], [31, 17]].forEach(([x, y]) => px1(P, x, y + by, CL[3]));
  // Horns sweeping back off the mask.
  poly(P, [[18, 9 + by], [14, 8 + by], [10, 9 + by], [7, 7.5 + by], [10, 5 + by], [15, 5 + by], [20, 7 + by]], (x, y) => tone(CLAY, -0.4, (y + 0.5 - 7 - by) / 4, 0.6, -1));
  poly(P, [[21, 6 + by], [17, 3 + by], [13, 3.5 + by], [11, 2 + by], [15, 0.5 + by], [20, 1.5 + by], [24, 5 + by]], (x, y) => tone(CLAY, -0.2, (y + 0.5 - 3 - by) / 4, 0.7, 0));
  px1(P, 7, 8 + by, BONE); px1(P, 11, 2 + by, BONE); // horn tips worn to bone
  // The mask: long bone-white glaze, a pointed chin, burning slits, a slot of fangs.
  poly(P, [[17, 8 + by], [22, 5 + by], [27, 7 + by], [29, 12 + by], [25, 19 + by], [20, 16 + by], [17, 12 + by]], (x, y) => { const u = (x + 0.5 - 22) / 7, v = (y + 0.5 - 11 - by) / 8; return tone([SO[3], CL[2], CL[3], BONE], u, v, Math.sqrt(Math.max(0.05, 1 - u * u - v * v)), 1); });
  poly(P, [[20, 10 + by], [29, 10.5 + by], [28.5, 12.5 + by], [20.5, 12 + by]], SO[0]);
  hot(P, 23, 11 + by, FI[4]); hot(P, 24, 11 + by, FI[3]); hot(P, 26, 11 + by, FI[4]); hot(P, 27, 11 + by, FI[3]);
  P.r(22, 14 + by, 5, 2, SO[0]); [[22, 14], [24, 14], [26, 14]].forEach(([x, y]) => px1(P, x, y + by, BONE));
  // The near arm: up with the brand spark held high (Brand), thrown forward, or at rest by its side.
  const A = arm === 'up' ? { ex: 31, ey: 5 } : arm === 'throw' ? { ex: 37, ey: 18 } : { ex: 33, ey: 20 };
  line(P, 27, 23 + by, A.ex, A.ey + by, CLAY[3]); line(P, 27, 24 + by, A.ex, A.ey + 1 + by, CLAY[2]);
  [[1, -2], [2, 0], [0, -2]].forEach(([dx, dy]) => px1(P, A.ex + dx, A.ey + dy + by, BONE));
  // The spark of the brand caught in the talons; bigger as it winds up, bursting as it throws.
  const sr = arm === 'up' ? 2.6 : arm === 'throw' ? 2 : 1.3, sx = A.ex + 1, sy = A.ey - 3 + by;
  ball(P, sx, sy, sr + 1, sr + 1, [FI[1], FI[2], FI[3], FI[4]], 1);
  for (let y = Math.floor(sy - sr - 1); y <= Math.ceil(sy + sr + 1); y++) for (let x = Math.floor(sx - sr - 1); x <= Math.ceil(sx + sr + 1); x++) { const d = Math.hypot(x + 0.5 - sx, y + 0.5 - sy); if (d < sr + 1) hot(P, x, y, d < sr * 0.6 ? FI[4] : d < sr ? FI[3] : FI[2]); }
  if (arm !== 'rest') [[-4, -2], [4, -3], [0, -5], [3, 3], [-3, 3], [5, 1]].forEach(([dx, dy], i) => { if (arm === 'throw' || i < 3) hot(P, sx + dx * (arm === 'throw' ? 1.3 : 1), sy + dy, i % 2 ? FI[3] : FI[4]); });
}

/* ---------- Twin Lamp: a floating brass lantern with a clay cap and foot, white-gold flame behind its panes ---------- */
const TLAMP = { W: 32, H: 40 };
/** o: hover (lift in px), flame (0-3), flare (rays out of the panes), sway. */
function twinLamp(P, o = {}) {
  const hv = -(o.hover ?? 0), fl = o.flame ?? 1, flare = o.flare ?? 0, sw = o.sway ?? 0;
  const y0 = 2 + hv;
  // A ring and a short chain stub on top.
  for (let a = 0; a < 10; a++) { const t = a / 10 * Math.PI * 2; px1(P, Math.round(16 + sw + Math.cos(t) * 2), Math.round(y0 + 2 + Math.sin(t) * 2), BRASS[a < 5 ? 1 : 3]); }
  P.r(16, y0 + 4, 1, 3, BRASS[2]);
  // The clay cap: a pot lid, two slits of the flame's light glaring out under its brim like eyes.
  ball(P, 16, y0 + 9, 8.5, 2.6, CLAY, 1);
  ball(P, 16, y0 + 7.5, 4, 1.8, CLAY, 1);
  // The cage: four brass bars round glass panes, tapering down; the flame behind.
  const top = y0 + 11, bot = y0 + 26;
  for (let y = top; y <= bot; y++) {
    const k = (y - top) / (bot - top), hw = Math.round(7 - k * 1.5);
    for (let x = 16 - hw; x <= 16 + hw - 1; x++) {
      const edge = x === 16 - hw || x === 16 + hw - 1, bar = x === 16 - 1 || x === 16 - Math.round(hw / 2) - 1 || x === 16 + Math.round(hw / 2);
      if (edge) px1(P, x, y, BRASS[x < 16 ? 3 : 1]);
      else if (bar) px1(P, x, y, BRASS[x < 16 ? 2 : 1]);
      else hot(P, x, y, flare ? (y < top + 4 ? FI[4] : FI[3]) : (y < top + 3 ? FI[3] : y > bot - 3 ? FI[1] : FI[2]));
    }
  }
  // The flame inside: a teardrop over the panes, taller as it flares.
  const fy = top + 11, h = 5 + fl * 1.5;
  for (let y = Math.floor(fy - h); y <= fy + 2; y++) { const k = (fy + 2 - y) / (h + 2), w = Math.max(0, Math.round(2.5 * Math.sin(Math.PI * Math.min(1, k * 1.1)))); for (let x = 16 - w; x < 16 + w + (w ? 0 : 1); x++) if (y > top - 1) hot(P, x + (k > 0.7 ? sw : 0), y, k > 0.55 ? FI[4] : BONE); }
  hot(P, 16, fy, BONE); hot(P, 15, fy + 1, BONE);
  // Slit eyes under the brim, glaring; a dark brow above them.
  P.r(16, y0 + 8, 8, 2, SO[0]);
  hot(P, 17, y0 + 8, flare ? BONE : FI[4]); hot(P, 18, y0 + 9, FI[3]); hot(P, 21, y0 + 8, flare ? BONE : FI[4]); hot(P, 22, y0 + 9, FI[3]);
  // The clay foot it floats on, a drip of brass under it.
  ball(P, 16, bot + 2, 6, 2, CLAY, -1);
  pipe(P, 11, 21, bot + 1, 0.8, BRASS, 0);
  ball(P, 16, bot + 4.5, 2.5, 1.2, CLAY, -1); px1(P, 16, bot + 6, BRASS[2]);
  // Motes drifting off the flame; rays out of the panes when it flares.
  [[25, 6], [6, 13], [27, 16]].forEach(([x, y], i) => { const yy = y + hv - fl + i; if (yy >= 0) hot(P, x + (i === 1 ? -sw : sw), yy, i % 2 ? GLARE[2] : GLARE[3]); });
  if (flare) [[3, 19], [1, 22], [29, 19], [31, 22], [4, 25], [28, 25], [2, 16], [30, 16]].forEach(([x, y], i) => { if (i < 4 + flare * 2) hot(P, x, y + hv, i % 2 ? GLARE[2] : GLARE[3]); });
}

/* ======================= the Wrackline (HD-2D step 4f) ======================= */
// docs/design/wrackline-foes.md and world.md: Aunt Ebb's quay crew. Court clay, the top dipped in sea-slate glaze
// that runs down in drips (ACCENTS.wrackline), barge rope, barnacles and lantern-amber eyes and cracks. The floor is
// grey-green harbour water, so the glaze stays on the top and the warm clay below keeps them off it.
const [SLATE, AMBER] = ACCENTS.wrackline;
/** Sea-slate glaze: soot where thick, slate, blued, a verdigris sheen, a frost catch-light. */
const SEA = [SO[1], SLATE, ACCENTS.hammerdeep[0], VERDIGRIS, FROST];
/** Barge rope: brass-brown, biscuit where the twist catches the light. */
const ROPE = [SO[3], HE[0], CL[3]];
/** The Barge Hauler's sou'wester: an amber-glazed oilskin cap. */
const HAT = [SO[3], CL[0], HE[0], AMBER, FI[4]];
/** The Conchblower's crest fin: a warm coral glaze. */
const CREST = [SO[3], ACCENTS.coldmarrow[1], CL[2], CL[3]];
/** A lantern-amber glowing pixel (eyes, the light in their cracks, the bilge). */
const lamp = (P, x, y, c = AMBER) => hot(P, Math.round(x), Math.round(y), c);
const dot = (P, x, y, c) => px1(P, Math.round(x), Math.round(y), c);
/** Barnacles: a pale ring round a dark mouth. */
const barn = (P, pts) => pts.forEach(([x, y]) => { dot(P, x, y, SO[2]); dot(P, x - 1, y, BONE); dot(P, x + 1, y, SO[4]); dot(P, x, y - 1, BONE); });
/** A shaded band of rope along points (x, y), the twist picked out every other pixel. */
function rope(P, pts) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let k = 0; k <= n; k++) { const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n); px1(P, x, y, (x + y) % 2 ? ROPE[2] : ROPE[1]); px1(P, x, y + 1, ROPE[0]); }
  }
}
/** Glaze over a box's top: columns x0..x1 from y0 down `depth` rows (with drips), shaded across x like post(). */
function glazeBox(P, x0, x1, y0, depth, ramp, seed = 5) {
  const cx = (x0 + x1 + 1) / 2, hw = (x1 - x0 + 1) / 2;
  for (let x = x0; x <= x1; x++) {
    const nx = Math.max(-0.95, Math.min(0.95, (x + 0.5 - cx) / hw));
    const run = depth + Math.round(1.3 * Math.sin(x * 0.8 + seed)) + ((x * seed) % 7 === 0 ? 3 : 0);
    for (let y = y0; y < y0 + run; y++) px1(P, x, y, tone(ramp, nx, -0.15, Math.sqrt(1 - nx * nx)));
  }
}

/* ---------- Shoal Lurker: a lean clay shark-fish, slate-glazed down the back, swimming with its belly in the water ---------- */
const LURK = { W: 32, H: 22 };
/** o: sw (tail sway -2..2), by (bob), lean (body x), gape (0-2), coil (the lunge's wind-up: arched, tail cocked), splash. */
function lurker(P, o = {}) {
  const sw = o.sw ?? 0, by = o.by ?? 0, lx = o.lean ?? 0, gape = o.gape ?? 0, coil = o.coil ?? 0;
  const X = (x) => x + lx, Y = (y) => y + by;
  // Forked tail fluke, sweeping; cocked high for the lunge.
  poly(P, [[X(8), Y(12)], [X(1), Y(5 + sw - coil * 2)], [X(4), Y(12)], [X(1), Y(17 + sw * 0.4 - coil)]], (x, y) => y < Y(10) ? SEA[3] : SEA[2]);
  // The spined dorsal fin, ragged between the spines.
  poly(P, [[X(10), Y(9)], [X(12), Y(3 - coil)], [X(14), Y(7)], [X(16), Y(2 - coil)], [X(18), Y(6)], [X(20), Y(3 - coil)], [X(21), Y(7)], [X(23), Y(6)], [X(23), Y(9)]], (x, y) => y < Y(5) ? SEA[3] : SEA[1]);
  [[12, 3], [16, 2], [20, 3]].forEach(([x, y]) => dot(P, X(x), Y(y - coil), BONE));
  // The body: a lean clay torpedo, a heavy snout; slate glaze over the back, running down in drips.
  ball(P, X(15), Y(13 - coil * 0.5), 10, 4.5, CLAY);
  ball(P, X(24), Y(12.5 - coil * 0.5), 5.5, 3.4, CLAY, 1);
  glazeTop(P, X(15), Y(13 - coil * 0.5), 10, 4.5, 3, SEA, 3);
  glazeTop(P, X(24), Y(12.5 - coil * 0.5), 5.5, 3.4, 2, SEA, 6);
  // The pale belly line, scars and barnacles, and a crack lit lantern-amber along the flank.
  for (let x = 9; x <= 25; x++) dot(P, X(x), Y(16 + (x > 20 ? -1 : 0) - coil * 0.5), CL[3]);
  [[11, 13], [12, 14], [13, 14], [14, 13]].forEach(([x, y]) => lamp(P, X(x), Y(y - coil * 0.5), x === 12 ? FI[4] : AMBER));
  barn(P, [[18, 11 - coil * 0.5]]);
  // Gill slits.
  [21, 22].forEach((x) => { dot(P, X(x), Y(12 - coil * 0.5), SO[1]); dot(P, X(x), Y(13 - coil * 0.5), SO[1]); dot(P, X(x - 0.5), Y(14 - coil * 0.5), SO[2]); });
  // The open maw: a dark wedge at the snout with bone needle teeth, gaping wider for the bite.
  const my = Y(13 - coil * 0.5);
  poly(P, [[X(31), my - 1], [X(24), my], [X(30), my + 2 + gape]], SO[0]);
  [[25, 0], [27, 0], [29, -1]].forEach(([x, d]) => dot(P, X(x), my + d, BONE));
  [[26, 1], [28, 1 + gape * 0.5]].forEach(([x, d]) => dot(P, X(x), my + d + (gape > 1 ? 1 : 0), BONE));
  if (gape) lamp(P, X(27), my + 1, FI[2]);
  // A heavy brow over one cold amber slit eye.
  const ey = Y(11 - coil * 0.5);
  dot(P, X(24), ey - 1, SO[2]); dot(P, X(25), ey - 1, SO[2]); dot(P, X(26), ey - 1, SEA[1]);
  lamp(P, X(25), ey); lamp(P, X(26), ey, FI[4]);
  // Pectoral fin.
  poly(P, [[X(17), Y(15 - coil * 0.5)], [X(21), Y(15 - coil * 0.5)], [X(17), Y(19)]], (x, y) => y > Y(17) ? SEA[1] : SEA[2]);
  // The waterline: foam where it cuts the swell, more when it lunges.
  for (let x = 5; x <= 28; x++) if ((x + sw * 2 + 40) % 3 !== 0) dot(P, X(x), 19 + ((x + sw) % 4 === 0 ? 1 : 0), (x + sw) % 5 === 0 ? BONE : FROST);
  if (o.splash) [[30, 15], [31, 17], [29, 18], [31, 19], [28, 20], [30, 21]].forEach(([x, y], i) => dot(P, Math.min(LURK.W - 1, X(x)), y, i % 2 ? FROST : BONE));
}

/* ---------- Barge Hauler: a broad clay docker under a slate-glazed oilskin, sou'wester, rope coil and iron hook ---------- */
const HAUL = { W: 42, H: 46 };
/** o: feet [l, r] lift, by (bob), arm 'rest' | 'throw' (Haul's cast: hook whirled overhead) | 'yank' (hook flung out), eyes 0-2. */
function hauler(P, o = {}) {
  const [lf, rf] = o.feet ?? [0, 0], by = o.by ?? 0, arm = o.arm ?? 'rest', ey = o.eyes ?? 1;
  const BOOT = [SO[1], SO[2], SO[3], SO[4]];
  // Boots.
  ball(P, 15, 42 - lf, 5, 2.8, BOOT, -1); ball(P, 28, 42 - rf, 5, 2.8, BOOT, 0);
  // The rope coil slung over the back shoulder: three loops.
  for (let k = 0; k < 3; k++) for (let a = 0; a < 40; a++) {
    const t = (a / 40) * Math.PI * 2, rx = 5.5 - k * 1.1, ry = 7.5 - k * 1.3;
    const x = Math.round(9 + Math.cos(t) * rx * 0.95 - Math.sin(t) * ry * 0.25), y = Math.round(23 + by + Math.sin(t) * ry);
    px1(P, x, y, (a + k) % 3 ? ROPE[1] : ROPE[2]);
  }
  // Far arm, hanging behind the coat, clay fist round the rope's end.
  line(P, 13, 18 + by, 9, 31 + by, CLAY[1]); line(P, 12, 18 + by, 8, 31 + by, CLAY[0]); ball(P, 8.5, 32 + by, 2.4, 2.2, CLAY, 0);
  // The coat: a heavy flared bell of clay, the slate glaze running down it like oilskin, the hem bare clay.
  poly(P, [[13, 14 + by], [31, 14 + by], [35, 41 + by * 0.5], [9, 41 + by * 0.5]], (x, y) => { const u = (x + 0.5 - 22) / 13; return tone(CLAY, u, 0.2, Math.sqrt(Math.max(0.05, 1 - u * u))); });
  for (let x = 9; x <= 35; x++) {
    const u = (x + 0.5 - 22) / 13;
    const run = 22 + Math.round(1.5 * Math.sin(x * 1.1 + 2)) + (x % 5 === 0 ? 3 : 0);
    for (let y = 14 + by; y < 14 + by + run; y++) {
      const t = (y - 14 - by) / 27, xl = 13 - 4 * t, xr = 31 + 4 * t;
      if (x < xl || x > xr) continue;
      px1(P, x, y, tone(SEA, Math.max(-0.95, Math.min(0.95, u)), 0.1, Math.sqrt(Math.max(0.05, 1 - u * u))));
    }
  }
  // A wet sheen down the left, toggle buttons, cracks lit amber in the bare hem, barnacles.
  for (let y = 17; y < 34; y++) dot(P, 15 - (y - 17) * 0.18, y + by, SEA[4]);
  [21, 26, 31].forEach((y) => { dot(P, 24, y + by, BONE); dot(P, 25, y + by, ROPE[1]); });
  [[14, 38], [15, 39], [15, 40], [29, 38], [30, 39]].forEach(([x, y]) => lamp(P, x, y + by * 0.5));
  barn(P, [[19, 39 + by * 0.5], [33, 37 + by * 0.5]]);
  // Shoulders and a thick neck.
  ball(P, 22, 15 + by, 10.5, 3.6, SEA, 0);
  // The drowned face: grey-wet clay, sunken, a jaw of broken teeth.
  ball(P, 24, 10 + by, 5, 4.4, CLAY, 0);
  P.r(23, 11 + by, 6, 3, SO[0]);
  [23, 25, 27].forEach((x) => dot(P, x, 11 + by, BONE)); dot(P, 26, 13 + by, BONE);
  // The sou'wester: an amber-glazed dome and a broad brim, deep shadow under it, eyes glinting out of the dark.
  ball(P, 23, 5 + by, 7, 4.5, HAT, 0, (x, y) => y > 6 + by);
  pipe(P, 14, 33, 7.5 + by, 1.2, HAT, 0);
  P.r(18, 8 + by, 12, 2, SO[0]);
  const E = ey > 1 ? [FI[4], FI[4]] : [AMBER, FI[4]];
  lamp(P, 24, 9 + by, E[0]); lamp(P, 25, 9 + by, E[1]); lamp(P, 28, 9 + by, E[0]); lamp(P, 29, 9 + by, E[1]);
  // The hook arm: clay sleeve of glaze, a fist and an iron hook. Rest: forward and down. Throw: whirled overhead with
  // a loop of rope trailing (Haul's cast). Yank: flung out level, the rope taut off the edge.
  const H = arm === 'throw' ? { hx: 33, hy: 2, kx: 1, ky: -1 } : arm === 'yank' ? { hx: 38, hy: 18, kx: 1, ky: 0 } : { hx: 36, hy: 27, kx: 0, ky: 1 };
  for (let i = 0; i <= 6; i++) ball(P, 30 + (H.hx - 30) * i / 6, 17 + by + (H.hy - 17) * i / 6, 2.4, 2.4, SEA, i > 4 ? 1 : 0);
  ball(P, H.hx, H.hy + by, 2.6, 2.4, CLAY, 1);
  const hk = (dx, dy) => dot(P, H.hx + dx, H.hy + by + dy, IRONR[3]);
  if (H.ky > 0) { [[1, 2], [1, 3], [1, 4], [1, 5], [0, 6], [-1, 6], [-2, 5]].forEach(([dx, dy]) => hk(dx, dy)); dot(P, H.hx - 2, H.hy + by + 4, IRONR[4]); }
  else if (H.ky < 0) { [[1, -2], [2, -3], [3, -4], [4, -4], [5, -3], [5, -2], [4, -1]].forEach(([dx, dy]) => hk(dx, dy)); dot(P, H.hx + 4, H.hy + by - 0, IRONR[4]);
    rope(P, [[H.hx + 1, H.hy + by + 1], [H.hx - 4, H.hy + by + 6], [H.hx - 10, H.hy + by + 4]]); }
  else { [[2, 0], [3, 0], [4, 0], [5, 0], [6, 1], [6, 2], [5, 3]].forEach(([dx, dy]) => hk(dx, dy)); dot(P, H.hx + 4, H.hy + by + 2, IRONR[4]);
    rope(P, [[H.hx + 1, H.hy + by + 1], [41, H.hy + by + 3]]); }
}

/* ---------- Conchblower: a clay fish-man glazed in slate scales, a coral crest, a net sash (3D carries its conch) ---------- */
const CONCH = { W: 36, H: 42 };
/** o: feet step (-1.5..1.5), by (bob), call 0-2 (Conch Call: head thrown back, crest up, mouth open), arm forward. */
function conchblower(P, o = {}) {
  const st = o.step ?? 0, by = o.by ?? 0, call = o.call ?? 0;
  const hb = call ? -1 : 0, cr = call ? 2 : 0;
  // Webbed feet.
  ball(P, 13 - st, 39, 4.5, 2, SEA, -1); ball(P, 24 + st, 39, 4.5, 2, SEA, 0);
  post(P, 12 - st, 33 + by, 15 - st, 37, CLAY, -1); post(P, 22 + st, 33 + by, 25 + st, 37, CLAY, 0);
  // Tail fin behind.
  poly(P, [[11, 30 + by], [3, 26 + by], [5, 35 + by]], (x, y) => y < 29 + by ? SEA[3] : SEA[2]);
  // Back arm.
  line(P, 13, 20 + by, 9, 30 + by, CLAY[1]); line(P, 12, 20 + by, 8, 30 + by, CLAY[0]); ball(P, 8.5, 31 + by, 2, 1.8, CLAY, -1);
  // The body: a rounded clay torso arched back for the call, slate glaze over the shoulders worked into scales.
  const bx = 19 - call * 0.5;
  ball(P, bx, 25 + by, 8.5, 9.5, CLAY);
  glazeTop(P, bx, 25 + by, 8.5, 9.5, 10, SEA, 2);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) dot(P, bx - 5 + c * 3 + (r % 2), 19 + r * 3 + by, SEA[r % 2 ? 4 : 3]);
  // Pale clay belly.
  ball(P, bx + 3, 28 + by, 3.5, 5, CLAY, 1);
  // The net sash, shoulder to hip, knotted.
  rope(P, [[12, 18 + by], [26, 31 + by]]); dot(P, 19, 24 + by, BONE);
  // The head: a wide fish face, thrown back for the call.
  const hx = 21, hy = 11 + by + hb;
  ball(P, hx, hy, 6.5, 5, CLAY, 0);
  glazeTop(P, hx, hy, 6.5, 5, 3, SEA, 4);
  // The crest fin: coral spines, raised up for the call.
  poly(P, [[hx - 5, hy - 2], [hx - 4, hy - 8 - cr], [hx - 2, hy - 4], [hx, hy - 10 - cr], [hx + 2, hy - 4], [hx + 4, hy - 9 - cr], [hx + 5, hy - 2]], (x, y) => tone(CREST, (x - hx) / 6, (y - hy + 5) / 6, 0.6));
  // A cold slit eye under a hard brow, gill slits, a wide mouth of needle teeth (gaping for the call).
  dot(P, hx + 2, hy - 2, SO[2]); dot(P, hx + 3, hy - 2, SO[2]); dot(P, hx + 4, hy - 1, SO[2]);
  lamp(P, hx + 3, hy - 1); lamp(P, hx + 4, hy, FI[4]);
  const mo = call;
  P.r(hx + 1, hy + 2, 6, 1 + mo, SO[0]); P.r(hx + 2, hy + 3 + mo, 4, 1, SO[0]);
  [hx + 1, hx + 3, hx + 5].forEach((x) => dot(P, x, hy + 2, BONE)); [hx + 2, hx + 4].forEach((x) => dot(P, x, hy + 3 + mo, BONE));
  if (mo > 1) lamp(P, hx + 3, hy + 3, FI[2]);
  [hx - 3, hx - 1].forEach((x) => { dot(P, x, hy + 1, SO[1]); dot(P, x, hy + 2, SO[1]); });
  // The near arm, the webbed hand low at the hip where the conch hangs (lifted toward the mouth through the call).
  const ax = call ? 30 : 29 + st * 0.3, ay = call ? 17 + by : 27 + by;
  for (let i = 0; i <= 5; i++) ball(P, 25 + (ax - 25) * i / 5, 20 + by + (ay - 20 - by) * i / 5, 2, 2, CLAY, i > 3 ? 1 : 0);
  ball(P, ax + 1, ay, 2.4, 2, SEA, 1); dot(P, ax + 3, ay - 1, SEA[4]); dot(P, ax + 3, ay + 1, SEA[3]);
  if (call > 1) [[33, 6], [34, 9], [32, 3], [35, 12]].forEach(([x, y], i) => dot(P, x, y + by, i % 2 ? FROST : BONE)); // its breath, spray off the crest
}

/* ---------- Bilge Pot: a squat bailing pot on four crab legs, its top dipped in slate glaze, brim-full of lit bilge ---------- */
const BILGE = { W: 38, H: 30 };
/** o: legs (stride -1..1), by (bob), heave 0-2 (the bilge welling up, lit), lob (the gob leaving it), jaw 0-1. */
function bilgePot(P, o = {}) {
  const s = o.legs ?? 0, by = o.by ?? 0, hv = o.heave ?? 0, jaw = o.jaw ?? 0;
  // Four stubby legs, splayed like a crab's, bone toe claws; far pair first.
  const leg = (x, d, ph, t) => { const fx = x + d + Math.round(ph * 1.5); line(P, x, 22 + by, fx, 27, CLAY[1 + t]); line(P, x + 1, 22 + by, fx + 1, 27, CLAY[t + 2]); dot(P, fx + (d > 0 ? 2 : -1), 28, BONE); dot(P, fx + (d > 0 ? 1 : 0), 28, BONE); };
  leg(9, -2, s, -1); leg(24, 2, -s, -1);
  // A broken lug handle on its back gone to jagged fins.
  poly(P, [[7, 15 + by], [2, 6 + by], [9, 11 + by], [8, 4 + by], [13, 11 + by]], (x, y) => y < 9 + by ? SEA[3] : SEA[1]);
  // The short neck and the lip of its mouth on top.
  post(P, 14, 6 + by, 23, 10 + by, SEA, 0);
  ball(P, 18.5, 6 + by, 6, 1.8, CLAY, 1);
  P.r(14, 6 + by, 10, 1, SO[0]);
  // The bilge: a scummy lit surface just under the lip, bubbling; it wells up for the lob.
  for (let x = 15; x <= 22; x++) lamp(P, x, 6 + by - (hv > 1 && x > 16 && x < 21 ? 1 : 0), (x + hv) % 3 === 0 ? FI[4] : AMBER);
  if (hv > 0) [[17, 4], [20, 3], [18, 2 - hv]].forEach(([x, y], i) => { if (i < hv + 1) lamp(P, x, y + by, i === 2 ? FI[4] : AMBER); });
  if (hv > 1) { dot(P, 24, 7 + by, SEA[3]); dot(P, 24, 8 + by, SEA[2]); } // slopping over the side
  // The pot: a wide clay belly, the body and the face in one; slate glaze over the top half, dripping.
  ball(P, 19, 17 + by, 14, 8, CLAY);
  glazeTop(P, 19, 17 + by, 14, 8, 6, SEA, 4);
  for (let y = 12; y < 18; y++) dot(P, 8 + (y - 12) * 0.2, y + by, SEA[4]); // a wet sheen
  // Cracks with lantern light in them, barnacles on the belly.
  [[11, 19], [12, 20], [12, 21], [17, 21], [18, 22]].forEach(([x, y]) => lamp(P, x, y + by));
  barn(P, [[8, 20 + by], [15, 23 + by], [22, 23 + by]]);
  // The rope lashed round its neck, one end hanging down its side.
  rope(P, [[13, 10 + by], [18, 11 + by], [24, 10 + by]]); rope(P, [[14, 11 + by], [12, 14 + by], [12 - s, 16 + by]]);
  // The face on its front: a heavy bare-clay brow, amber slit eyes, a wide fanged mouth lit from inside, drooling.
  poly(P, [[25, 13 + by], [30, 12 + by], [34, 13 + by], [34, 14.5 + by], [25, 14.5 + by]], (x, y) => y < 13.5 + by ? CL[2] : CL[1]);
  lamp(P, 27, 15 + by); lamp(P, 28, 15 + by, FI[4]); lamp(P, 31, 15 + by); lamp(P, 32, 15 + by, FI[4]);
  P.r(25, 18 + by, 10, 2 + jaw, SO[0]); P.r(26, 20 + by + jaw, 8, 1, SO[0]);
  lamp(P, 29, 19 + by, hv > 1 ? FI[4] : FI[2]); lamp(P, 30, 19 + by, FI[2]);
  [25, 27, 29, 31, 33].forEach((x) => dot(P, x, 18 + by, BONE)); [26, 28, 32].forEach((x) => dot(P, x, 20 + by + jaw, BONE));
  dot(P, 28, 21 + by + jaw, SEA[3]); dot(P, 28, 22 + by + jaw + (hv ? 1 : 0), SEA[2]); // bilge drool
  leg(13, -2, -s, 0); leg(28, 2, s, 0);
  if (o.lob) { ball(P, 19, 2, 2.4, 2, [SLATE, VERDIGRIS, AMBER, FI[4]], 1); lamp(P, 19, 1, FI[4]); lamp(P, 18, 2); dot(P, 21, 4, SEA[3]); dot(P, 16, 4, SEA[3]); }
}

/* ---------- Bollard: a squat clay mooring post that walks, a slate cap for a brow, rope round its waist ---------- */
const BOLL = { W: 40, H: 42 };
/** o: feet [l, r] lift, by (bob), arms 'down' | 'up' (the slam's wind-up, fists over the cap) | 'slam', eyes 0-2. */
function bollard(P, o = {}) {
  const [lf, rf] = o.feet ?? [0, 0], by = o.by ?? 0, arms = o.arms ?? 'down', ey = o.eyes ?? 1;
  const claws = (x, y) => [-2, 0, 2].forEach((d) => { dot(P, x + d, y, BONE); dot(P, x + d + 1, y + 1, BONE); });
  // Two stumpy legs, bone claws.
  ball(P, 14, 38 - lf, 4.5, 3, CLAY, -1); claws(16, 40 - lf);
  // Arms: clay, a rope-wrapped fist. Positions by pose: [shoulder x, y, fist x, y].
  const A = arms === 'up' ? [[10, 18, 5, 4], [31, 18, 35, 3]] : arms === 'slam' ? [[10, 21, 5, 36], [31, 22, 35, 36]] : [[10, 20, 6, 31], [31, 24, 35, 32]];
  const arm = ([sx, sy, ex, ey2], fist, t, wrap) => {
    for (let i = 0; i <= 6; i++) ball(P, sx + (ex - sx) * i / 6, sy + by + (ey2 - sy) * i / 6, 2.7, 2.7, CLAY, t);
    ball(P, ex, ey2 + by, fist, fist * 0.9, CLAY, t + 1);
    if (wrap) for (let d = -2; d <= 2; d++) { dot(P, ex - 1, ey2 + by + d, d % 2 ? ROPE[1] : ROPE[2]); dot(P, ex, ey2 + by + d, ROPE[0]); }
    claws(ex + 1, ey2 + by + fist - 1);
  };
  arm(A[0], 3.2, -1, false);
  // The post: a thick clay drum, wider at the foot.
  post(P, 10, 12 + by, 30, 36 + by, CLAY);
  ball(P, 20, 35 + by, 11, 2.6, CLAY, 0);
  // Slate glaze over the top, running down in drips.
  glazeBox(P, 10, 30, 12 + by, 8, SEA, 3);
  dot(P, 13, 18 + by, SEA[4]); dot(P, 13, 19 + by, SEA[4]); dot(P, 13, 21 + by, SEA[3]); // a wet sheen
  // The cap's shadow over the face.
  P.r(17, 13 + by, 14, 2, SO[1]);
  // The barge rope, coiled twice round its waist, the frayed end trailing behind.
  rope(P, [[10, 26 + by], [20, 28 + by], [30, 26 + by]]); rope(P, [[10, 29 + by], [20, 31 + by], [30, 29 + by]]);
  rope(P, [[10, 27 + by], [7, 31 + by], [5 - lf, 36 + by]]); dot(P, 4 - lf, 38 + by, ROPE[2]); dot(P, 6 - lf, 38 + by, ROPE[1]);
  // Cracks lit amber and barnacles round the foot.
  [[18, 32], [19, 33], [18, 34]].forEach(([x, y]) => lamp(P, x, y + by));
  barn(P, [[12, 34 + by], [16, 36 + by], [24, 36 + by], [28, 34 + by], [13, 23 + by]]);
  // The maw: a jagged split across the post's face, fangs top and bottom, lit from inside.
  poly(P, [[19, 18.5 + by], [23, 18 + by], [25, 19 + by], [31, 17.5 + by], [31, 23.5 + by], [26, 24 + by], [20, 23 + by]], SO[0]);
  lamp(P, 25, 21 + by, FI[4]); lamp(P, 26, 21 + by); lamp(P, 24, 21 + by, FI[2]); lamp(P, 27, 22 + by, FI[2]);
  [20, 22, 24, 26, 28, 30].forEach((x) => dot(P, x, 19 + by - (x > 24 ? 1 : 0), BONE));
  [21, 23, 27, 29].forEach((x) => dot(P, x, 22 + by + (x < 25 ? 0 : 0), BONE));
  // The cap: a broad slate mushroom overhanging the face as a brow, weed hanging off its rim, barnacles on top.
  ball(P, 20, 9 + by, 15.5, 5.5, SEA, 0, (x, y) => y > 12 + by);
  P.r(6, 12 + by, 29, 1, SEA[1]); P.r(8, 13 + by, 25, 1, SO[1]);
  barn(P, [[25, 6 + by], [29, 8 + by]]);
  [[6, 4, 1], [9, 5, -1], [33, 5, 1], [35, 3, -1]].forEach(([x, len, k]) => { for (let i = 0; i < len; i++) dot(P, x + (i > 1 ? k : 0), 13 + by + i, i === len - 1 ? SEA[2] : SEA[3]); });
  // Lantern eyes glaring out of the shadow under the rim.
  const E = ey > 1 ? [FI[4], FI[4]] : [AMBER, FI[4]];
  lamp(P, 22, 14 + by, E[0]); lamp(P, 23, 14 + by, E[1]); lamp(P, 27, 14 + by, E[0]); lamp(P, 28, 14 + by, E[1]);
  ball(P, 26, 38 - rf, 4.5, 3, CLAY, 0); claws(28, 40 - rf);
  arm(A[1], 3.8, 0, true);
  if (arms === 'slam') [[2, 40], [5, 41], [9, 41], [32, 41], [36, 40], [38, 41], [34, 39]].forEach(([x, y], i) => dot(P, x, y, i % 2 ? FROST : SEA[3])); // silt and spray thrown up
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
  const make = (S, draw, o) => lazy(() => { const P = new Pix(S.W, S.H, 0, 0); draw(P, o); return finalize(P, false); });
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
  // The Foundry (step 4c). Kettle: a gallop with the lid rattling; Charge winds up crouched, spout lowered level like a
  // horn and steam jetting, then runs it. Twin Jugs: a hop, the fire mane flaring for the wind-up, a lunge with the
  // jaw open; the second jug (emberTwinB) burns cold under verdigris. Glass Warden: a stomp; `wind` (Mirror Ward is a
  // cast) raises the mirror shield before its face, `atk` drives it forward.
  const kt = {}, ja = {}, jb = {}, gw = {};
  const JA = { fire: FI, glaze: RUST }, JB = { fire: COLD, glaze: VERD };
  TROT.forEach((legs, n) => {
    kt[n] = make(KETTLE, kettle, { legs: [legs[0] * 1.5, legs[1] * 1.5], by: TROT_BOB[n], lid: [0, 2, 1, 2][n], jet: 1, trail: 0 });
    ja[n] = make(JUG, twinJug, { ...JA, hop: [0, 1, 2, 1][n], flame: [1, 2, 1, 0][n] });
    jb[n] = make(JUG, twinJug, { ...JB, hop: [0, 1, 2, 1][n], flame: [1, 2, 1, 0][n] });
    gw[n] = make(WARDEN, glassWarden, { sw: [1, 0, -1, 0][n], by: TROT_BOB[n], core: n === 1 ? 2 : 1 });
  });
  kt.wind = make(KETTLE, kettle, { legs: [-1, 2], by: 1, lid: 3, aim: 1, jet: 2, lean: -1 });
  kt.atk = make(KETTLE, kettle, { legs: [3, -3], lid: 1, aim: 1, jet: 1, lean: 2, trail: 2, bite: 1 });
  ja.wind = make(JUG, twinJug, { ...JA, hop: 0, flame: 3 }); ja.atk = make(JUG, twinJug, { ...JA, hop: 2, flame: 2, lean: 2, jaw: 1 });
  jb.wind = make(JUG, twinJug, { ...JB, hop: 0, flame: 3 }); jb.atk = make(JUG, twinJug, { ...JB, hop: 2, flame: 2, lean: 2, jaw: 1 });
  gw.wind = make(WARDEN, glassWarden, { shield: 'up', core: 2, by: -1 });
  gw.atk = make(WARDEN, glassWarden, { shield: 'thrust', core: 1, lean: 1, by: 1 });
  // Foundry part 2. Sluice Crawler: a scuttle with the claw bobbing; `wind` (the ring's cast) raises the claw wide open
  // while its tank glows cold and the valve vents, `atk` slams it down shut in a spray. Ballast: a heavy stomp; `wind`
  // heaves both fists overhead (the slam's cast), `atk` brings them down into the floor. Platter: a waddle; `wind`
  // (Shield Bash) hunches back behind the platter with its fists drawn in, `atk` lunges, jaw open. The 3D view draws
  // the Ballast's anchor and the Platter's platter itself, so these are bodies only.
  const sc = {}, bl = {}, pl = {};
  TROT.forEach((legs, n) => {
    sc[n] = make(CRAWLER, crawler, { legs: [2, 0.7, -2, -0.7][n], by: TROT_BOB[n], claw: [0, 1, 0, 1][n], snap: n % 2, slosh: n, vent: n === 1 ? 1 : 0 });
    bl[n] = make(BALLAST, ballast, { feet: n === 0 ? [2, 0] : n === 2 ? [0, 2] : [0, 0], by: TROT_BOB[n], visor: n === 1 ? 2 : 1 });
    pl[n] = make(PLATTER, platter, { feet: n === 0 ? [2, 0] : n === 2 ? [0, 2] : [0, 0], by: TROT_BOB[n] });
  });
  sc.wind = make(CRAWLER, crawler, { claw: 4, snap: 2, tank: 2, vent: 2, by: 1, slosh: 2 });
  sc.atk = make(CRAWLER, crawler, { slam: true, snap: 0, tank: 0, by: 0 });
  bl.wind = make(BALLAST, ballast, { arms: 'up', visor: 2, by: -1 });
  bl.atk = make(BALLAST, ballast, { arms: 'slam', visor: 1, by: 1 });
  pl.wind = make(PLATTER, platter, { pose: 'brace', lean: -2, eyes: 2, by: 1 });
  pl.atk = make(PLATTER, platter, { pose: 'bash', lean: 1, eyes: 2, feet: [0, 2] });
  // The Glarewell (step 4d). Inkpot: an ink-legged scuttle; the lunge winds up crouched with its claws drawn back
  // and the ink welling, then reaches out along the lane with its maw wide. Lensbearer: a hunched shuffle; Glare is a
  // cast, so `wind` raises the lens high, white-hot, and `atk` aims it with rays. Brandkeeper: `wind` lifts the brand
  // spark overhead, `atk` throws it. Twin Lamp: hovers; its flame flares for the wind-up and blazes for the blow.
  const ip = {}, lb = {}, bk = {}, tl = {};
  TROT.forEach((_, n) => {
    ip[n] = make(INKPOT, inkpot, { legs: [1, 0, -1, 0][n], by: TROT_BOB[n], well: n % 2 ? 2 : 1, jaw: n === 2 ? 1 : 0 });
    lb[n] = make(LENSB, lensbearer, { legs: n === 0 ? [2, 0] : n === 2 ? [0, 2] : [0, 0], by: TROT_BOB[n], sway: [0, 1, 0, -1][n] });
    bk[n] = make(BRANDK, brandkeeper, { legs: n === 0 ? [2, 0] : n === 2 ? [0, 2] : [0, 0], by: TROT_BOB[n], pulse: [0, 1, 2, 1][n] });
    tl[n] = make(TLAMP, twinLamp, { hover: [0, 1, 2, 1][n], flame: [1, 2, 1, 3][n] % 3, sway: [0, 1, 0, -1][n] });
  });
  ip.wind = make(INKPOT, inkpot, { by: 1, lean: -1, claws: 'back', well: 2, jaw: 0 });
  ip.atk = make(INKPOT, inkpot, { lean: 1, legs: 1, claws: 'reach', jaw: 2, well: 1 });
  lb.wind = make(LENSB, lensbearer, { staff: 'up', heat: 2, by: -1 });
  lb.atk = make(LENSB, lensbearer, { staff: 'aim', heat: 1, by: 1 });
  bk.wind = make(BRANDK, brandkeeper, { arm: 'up', pulse: 2, by: -1 });
  bk.atk = make(BRANDK, brandkeeper, { arm: 'throw', pulse: 1, by: 1 });
  tl.wind = make(TLAMP, twinLamp, { hover: 2, flame: 3, flare: 1 });
  tl.atk = make(TLAMP, twinLamp, { hover: 1, flame: 3, flare: 2 });
  // The Wrackline (step 4f). Shoal Lurker: swims, tail sweeping; the lunge winds up arched with its tail cocked, then
  // drives in with the maw wide and a splash. Barge Hauler: a heavy tread; Haul is a cast, so `wind` whirls the hook
  // overhead on its rope and `atk` flings it out level. Conchblower: a waddle; `wind` (Conch Call) throws its head back,
  // crest up and mouth open while 3D lifts the conch, `atk` blasts. Bilge Pot: a scuttle; `wind` (the lob) wells the
  // lit bilge up out of its mouth, `atk` spits the gob. Bollard: a stomp; `wind` raises both fists over its cap, `atk` slams.
  const lu = {}, bh = {}, cb = {}, bp = {}, bo = {};
  TROT.forEach((legs, n) => {
    lu[n] = make(LURK, lurker, { sw: [2, 1, -2, -1][n], by: TROT_BOB[n], gape: n % 2 });
    bh[n] = make(HAUL, hauler, { feet: n === 0 ? [2, 0] : n === 2 ? [0, 2] : [0, 0], by: TROT_BOB[n] });
    cb[n] = make(CONCH, conchblower, { step: [1.5, 0, -1.5, 0][n], by: TROT_BOB[n] });
    bp[n] = make(BILGE, bilgePot, { legs: [1, 0, -1, 0][n], by: TROT_BOB[n], heave: n === 1 ? 1 : 0 });
    bo[n] = make(BOLL, bollard, { feet: n === 0 ? [2, 0] : n === 2 ? [0, 2] : [0, 0], by: TROT_BOB[n] });
  });
  lu.wind = make(LURK, lurker, { coil: 2, lean: -2, by: 1, sw: 0 });
  lu.atk = make(LURK, lurker, { lean: 1, gape: 2, sw: -1, splash: true });
  bh.wind = make(HAUL, hauler, { arm: 'throw', eyes: 2, by: -1 });
  bh.atk = make(HAUL, hauler, { arm: 'yank', eyes: 2, by: 1, feet: [0, 1] });
  cb.wind = make(CONCH, conchblower, { call: 1, by: -1 });
  cb.atk = make(CONCH, conchblower, { call: 2 });
  bp.wind = make(BILGE, bilgePot, { heave: 2, by: 1, jaw: 1 });
  bp.atk = make(BILGE, bilgePot, { heave: 0, lob: true, jaw: 1 });
  bo.wind = make(BOLL, bollard, { arms: 'up', eyes: 2, by: -1 });
  bo.atk = make(BOLL, bollard, { arms: 'slam', eyes: 1, by: 1 });
  kitAll(hd, HOUND_KIT, KIT_FOE_K); kitAll(ur, URN_GOLEM_KIT, KIT_FOE_K); kitAll(cr, CROCK_JAR_KIT, KIT_FOE_K);
  kitAll(sp, SPOUT_KIT, KIT_FOE_K); kitAll(ce, CENSER_POT_KIT, KIT_FOE_K); kitAll(sh, SHERD_CRAB_KIT, KIT_FOE_K);
  // The Foundry and the Glarewell use free sprites too (01 Dec). Twin Lamp keeps its drawn set (no free floating lamp
  // found) and the Lampeye is a 3D eye.
  // Batch 14 fix 6a: the Kettle (was a werewolf) and the Ballast (was a minotaur) are drawn in code as a clay kettle and a
  // clay hulk in an iron diving shell (tools/kit/beastsdrawn.py, docs/art/clay-beasts).
  kitAll(kt, KETTLE_CLAY_KIT, KIT_FOE_K); kitAll(bl, BALLAST_CLAY_KIT, KIT_FOE_K); kitAll(pl, PLATTER_KIT, KIT_FOE_K);
  kitAll(gw, GWARD_KIT, KIT_FOE_K); kitAll(sc, CRAWL_KIT, KIT_FOE_K); kitAll(ja, JUGA_KIT, KIT_FOE_K); kitAll(jb, JUGB_KIT, KIT_FOE_K);
  // Inkpot: was a blue rat (kit); now a black-glazed pot on legs of its own ink (beastsdrawn.py, docs/art/clay-beasts).
  kitAll(ip, INKPOT_CLAY_KIT, KIT_FOE_K); kitAll(lb, LENSB_KIT, KIT_FOE_K); kitAll(bk, BRANDK_KIT, KIT_FOE_K);
  // The Wrackline too (01 Dec): CraftPix's free sea packs (the Conchblower's conch is still drawn by the 3D view).
  kitAll(lu, LURK_KIT, KIT_FOE_K); kitAll(bh, HAUL_KIT, KIT_FOE_K); kitAll(bp, BILGE_KIT, KIT_FOE_K);
  kitAll(bo, BOLL_KIT, KIT_FOE_K); kitAll(cb, CONCH_KIT, KIT_FOE_K);
  // The Ashvents' own clay shapes (teams/visuals.md item 25): kitashvents.ts. They are only sources: reglaze48.ts glazes
  // them sulphur under the foe's own key (REGLAZE `pix`), as the place's other foes.
  const ck = kitAll({}, CLINKER_KIT, KIT_FOE_K), sm = kitAll({}, SMOKER_KIT, KIT_FOE_K);
  // The other four had no free sprite that fits, so they are drawn in code (tools/kit/ashventsdrawn.py) to the same rules.
  const cpot = kitAll({}, CHIMNEY_POT_KIT, KIT_FOE_K), fscr = kitAll({}, FIRE_SCREEN_KIT, KIT_FOE_K), fbox = kitAll({}, FIREBOX_KIT, KIT_FOE_K);
  const spa = kitAll({}, SPLIT_POT_KIT, KIT_FOE_K), spb = kitAll({}, SPLIT_POT_B_KIT, KIT_FOE_K);
  // The Smeltery's and the Flue's own foes, drawn in code the same way (tools/kit/raidsdrawn.py), their place's colours baked in.
  const RAIDS = { billetClay: BILLET_KIT, tapPotClay: TAP_POT_KIT, platehandClay: PLATEHAND_KIT, flywheelClay: FLYWHEEL_KIT, swarfClay: SWARF_KIT,
    sootBrushClay: SOOT_BRUSH_KIT, crierClay: CRIER_KIT, beadleClay: BEADLE_KIT, damperClay: DAMPER_KIT, damperClayB: DAMPER_B_KIT };
  const raids = Object.fromEntries(Object.entries(RAIDS).map(([k, kit]) => [k, kitAll({}, kit, KIT_FOE_K)]));
  for (const k of Object.keys(RAIDS)) KIT_NO_RIM.add(k); // ink-outlined like the other kit art (reglaze48 passes it on to the foe's key)
  // The Crucible's and the Strongroom's own clay shapes (kitraids.ts), glazed rose copper / ember gold the same way.
  const dr = kitAll({}, DROSS_KIT, KIT_FOE_K), dp = kitAll({}, DRIP_KIT, KIT_FOE_K), cs = kitAll({}, SCUTTLE_KIT, KIT_FOE_K);
  const tp = kitAll({}, TITHE_KIT, KIT_FOE_K), tq = kitAll({}, TITHEB_KIT, KIT_FOE_K);
  _sets = { ...raids, drossClay: dr, dripClay: dp, scuttleClay: cs, titheClay: tp, titheClayB: tq, clinkerClay: ck, smokerClay: sm, chimneyClay: cpot, screenClay: fscr, fireboxClay: fbox, splitClay: spa, splitClayB: spb, shoalLurker: lu, bargeHauler: bh, conchblower: cb, bilgePot: bp, bollard: bo, shade: ip, lensbearer: lb, brandkeeper: bk, twinLamp: tl, cinderhound: hd, husk: ur, emberSpitter: sp, cinderBrute: cr, acolyte: ce, rift: wc, ashling: sh, ashbuck: kt, emberTwin: ja, emberTwinB: jb, glassWarden: gw, sluiceCrawler: sc, ballast: bl, ashwall: pl, courtSeal: sealSet() };
  return _sets;
}
/** How many walk frames each pixel set has. */
export const FOE_WALK = 4;
