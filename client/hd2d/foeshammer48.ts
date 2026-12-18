// style: palette-only
// @ts-nocheck
/**
 * Hammerdeep's foes as pixel art (HD-2D step 4f, 30 Nov; docs/art/hd2d-direction.md), on the same texel as the heroes
 * and the other places' foes (foes48.ts FOE_PX), shaded with art.ts's ball/post/pipe from a top-left light and outlined
 * by finalize(). Kept in its own file like foescold48.ts; the renderer merges hammerSets() into the foe sets.
 *
 * world.md / docs/design (CP5 Hammerdeep roster, #950): Court clay that has looted the town's armoury. Each one is the
 * warm terracotta of the Kiln's foes (MASTER.clay) wearing stolen Wick iron (MASTER.iron) and Hammerdeep's blued
 * armoury steel (ACCENTS.hammerdeep[0]); the fire in the clay still shows through every crack. The Hammerdeep floor is
 * cold grey-violet stone, so the clay stays the big warm shape and the iron is the trim: an all-iron body sinks into it.
 * They fight as Kiln foes (sim like()), so each keeps its Kiln twin's pixel size and poses:
 *   Andiron = Hound, Anvil Guard = Crock, Solder Pot = Censer, Banded Jar = Urn Warden, Scrap Bin = Wall Crack,
 *   Filings = Sherds.
 * Frames: walk 0-3, `wind` (shown while a swing or cast winds up) and `atk` (the blow), like foes48.ts's.
 */
import { MASTER, ACCENTS } from '../style';
import { Pix, finalize, lazy, ball, post, pipe, px1, tone } from './art';
import { line } from './foes48';
import { kitAll, KIT_FOE_K } from './kit';
import { ANDIRON_KIT, SOLDER_KIT, BJAR_KIT, FILINGS_KIT } from './kitsprites';
import { ANVIL_GUARD_CLAY_KIT } from './beastsdrawn';

const { soot: SO, clay: CL, fire: FI, hearth: HE, iron: IR } = MASTER;
const [STEEL, WHET] = ACCENTS.hammerdeep;
const BONE = HE[1], BRASS = HE[0];
/** Court terracotta, shadow to biscuit (the same ramp as the Kiln's foes). */
const CLAY = [SO[2], SO[3], CL[0], CL[1], CL[2], CL[3]];
/** Stolen Wick iron: soot-dark to polished. */
const IRON = [SO[1], IR[0], IR[1], IR[2], IR[3]];
/** Blued armoury steel (helms, hoops): Hammerdeep's own accent, polished to iron on top. */
const BLUED = [SO[1], IR[0], STEEL, IR[2], IR[3]];
/** Molten solder: silver going white-hot (all glowing). */
const MELT = [IR[2], IR[3], BONE, FI[4]];

/** A glowing pixel (on the glow mask, so it blooms). */
const hot = (P, x, y, c = FI[3]) => px1(P, x, y, c, 1);
/** A rivet head: a dark dot with a pale glint above it. */
const rivet = (P, x, y) => { px1(P, x, y, IR[0]); px1(P, x, y - 1, IR[3]); };
/** A molten ball, every pixel glowing (solder in the pot and ladle). */
function meltBall(P, cx, cy, rx, ry, lift = 0) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d2 = dx * dx + dy * dy;
    if (d2 > 1) continue;
    hot(P, x, y, tone(MELT, dx, dy, Math.sqrt(1 - d2), lift));
  }
}
/** An iron band clipped to an ellipse's width at rows y..y+h-1 (hoops round a jar or pot), riveted. */
function hoop(P, cx, cy, rx, ry, y, h, ramp, rivets = []) {
  for (let yy = y; yy < y + h; yy++) {
    const t = (yy + 0.5 - cy) / ry, hw = rx * Math.sqrt(Math.max(0, 1 - t * t));
    const x0 = Math.ceil(cx - hw), x1 = Math.floor(cx + hw - 0.01);
    for (let x = x0; x <= x1; x++) {
      const nx = Math.max(-0.95, Math.min(0.95, (x + 0.5 - cx) / Math.max(1, hw)));
      px1(P, x, yy, tone(ramp, nx, yy === y ? -0.7 : 0.2, Math.sqrt(1 - nx * nx), 0));
    }
  }
  rivets.forEach((x) => rivet(P, x, y + h - 1));
}

/* ---------- Andiron: a fireplace dog come alive: clay hound, wrought-iron legs, a log bar and post on its back ---------- */
const AND = { W: 30, H: 24 };
/** o: legs [front, back] stride, by (body drop), hy (head drop), jaw 0-2, lean (body x), fire (throat glow 0-2). */
function andiron(P, o = {}) {
  const [fs, bs] = o.legs ?? [0, 0], by = (o.by ?? 0) + 3, hy = (o.hy ?? 0) + by + 1, jaw = o.jaw ?? 1, lx = o.lean ?? 0;
  // Wrought-iron legs, thin, ending in curled scroll feet.
  const leg = (x, s, t) => {
    const fx = x + s;
    for (let y = 12 + by; y <= 19; y++) px1(P, Math.round(x + (fx - x) * (y - 12 - by) / Math.max(1, 19 - 12 - by)), y, IRON[2 + t]);
    px1(P, fx + 1, 20, IRON[2 + t]); px1(P, fx + 2, 20, IRON[3 + t]); px1(P, fx + 2, 19, IRON[1 + t]); // the scroll
  };
  leg(8 + lx, -bs, -1); leg(18 + lx, -fs, -1);
  // Tail: a stub of iron bar, an ember caught on its end.
  P.r(3 + lx, 9 + by, 3, 1, IRON[2]); hot(P, 2 + lx, 9 + by, FI[2]);
  // Body and chest: lean fired clay, the chest deeper.
  ball(P, 11 + lx, 11 + by, 7, 3.4, CLAY, -1);
  ball(P, 17 + lx, 10.5 + by, 4.2, 4.2, CLAY);
  // Ember seams along the flank.
  [[8, 12], [9, 12], [10, 13], [11, 12], [13, 13], [14, 12]].forEach(([x, y]) => hot(P, x + lx, y + by, x === 10 ? FI[3] : FI[2]));
  // The log bar riveted down its spine.
  pipe(P, 5 + lx, 18 + lx, 7.5 + by, 1, IRON, 1);
  [7, 11, 15].forEach((x) => rivet(P, x + lx, 8 + by));
  // The andiron's post standing up off the shoulders, capped with a brass knob.
  post(P, 16 + lx, 1 + by, 17 + lx, 7 + by, IRON, 1);
  ball(P, 16.9 + lx, 0.6 + by, 1.6, 1.4, [SO[2], BRASS, BRASS, HE[1]], 0);
  // Head held low: a clay skull, an iron collar and an iron jaw plate for a snout.
  const hx = 21 + lx;
  ball(P, hx, 7 + hy, 3.4, 3, CLAY, 1);
  px1(P, hx - 3, 4 + hy, CLAY[2]); px1(P, hx - 4, 4 + hy, CLAY[3]); // ear pinned back
  P.r(hx + 1, 6 + hy, 5, 2, IR[2]); P.r(hx + 1, 6 + hy, 5, 1, IR[3]); px1(P, hx + 5, 7 + hy, IR[1]); // iron snout plate
  rivet(P, hx + 3, 7 + hy);
  P.r(hx - 1, 5 + hy, 3, 1, IR[1]); // the iron brow
  hot(P, hx, 6 + hy, FI[4]); hot(P, hx + 1, 6 + hy, FI[3]); // a slit of fire for an eye
  // Jaw: an iron plate under the snout; the fire in the throat shows when it opens.
  const jy = 8 + hy + jaw;
  P.r(hx + 1, jy, 5, 1, IR[1]);
  if (jaw > 0) {
    P.r(hx + 1, 8 + hy, 4, jaw, FI[1]); hot(P, hx + 1, 8 + hy, (o.fire ?? 1) > 1 ? FI[4] : FI[3]);
    px1(P, hx + 3, 8 + hy, BONE); px1(P, hx + 5, 8 + hy, BONE); px1(P, hx + 4, jy - 1, BONE);
  }
  // The iron collar where the head meets the chest.
  [[hx - 3, 8], [hx - 3, 9], [hx - 2, 10]].forEach(([x, y]) => px1(P, x, y + hy - 1, IR[2]));
  rivet(P, hx - 3, 10 + hy - 1);
  leg(10 + lx, bs, 0); leg(16 + lx, fs, 0);
  if (o.sparks) [[27, 3], [28, 5], [26, 1]].forEach(([x, y], i) => hot(P, x, y + by - 3, i ? FI[3] : FI[4]));
}

/* ---------- Anvil Guard: a big clay brute in Wick armour a size too big, its front fist a whole anvil ---------- */
const GUARD = { W: 48, H: 46 };
/** o: legs [left, right] lift, by (bob), arms 'down' | 'up' (Ground Pound cast) | 'slam', glow 0-2 (eye slit). */
function anvilGuard(P, o = {}) {
  const [ll, rl] = o.legs ?? [0, 0], by = o.by ?? 0, arms = o.arms ?? 'down', glow = o.glow ?? 1;
  // Legs: clay, in iron sabatons.
  const leg = (x, lift, t) => { post(P, x, 34 + by, x + 5, 40 - lift, CLAY, t); P.r(x - 1, 40 - lift, 8, 2, IRON[2 + t]); P.r(x - 1, 40 - lift, 8, 1, IRON[3 + t]); };
  leg(15, ll, -1); leg(27, rl, 0);
  // Back arm: clay to an iron cuff, a clay fist.
  const armLine = (sx, sy, ex, ey, t) => { for (let i = 0; i <= 7; i++) ball(P, Math.round(sx + (ex - sx) * i / 7), Math.round(sy + (ey - sy) * i / 7), 2.3, 2.3, CLAY, t); };
  const B = arms === 'up' ? [11, 20, 12, 7] : arms === 'slam' ? [11, 22, 9, 38] : [11, 21, 7, 31];
  armLine(B[0], B[1] + by, B[2], B[3] + by, -1);
  pipe(P, B[2] - 2, B[2] + 2, (B[1] + B[3]) / 2 + by + 3, 1.2, IRON, -1);
  ball(P, B[2], B[3] + by, 3.2, 3.2, CLAY, 0);
  // Torso: broad fired-clay shoulders over the waist, glowing cracks.
  ball(P, 24, 25 + by, 13, 11, CLAY);
  [[17, 27], [18, 28], [18, 29], [19, 30], [31, 26], [32, 27], [31, 28]].forEach(([x, y]) => hot(P, x, y + by, FI[2]));
  // A breastplate strap across the chest and a wide iron belt.
  for (let i = 0; i < 16; i++) px1(P, 15 + i, 17 + by + Math.round(i * 0.75), IRON[i < 6 ? 3 : 2]);
  pipe(P, 13, 35, 31 + by, 1.6, IRON, 0);
  [16, 21, 26, 31].forEach((x) => rivet(P, x, 32 + by));
  P.r(23, 30 + by, 3, 3, BRASS); px1(P, 23, 30 + by, HE[1]); // the buckle
  // The stolen pauldron on the back shoulder: three steel lames and a spike.
  [[13, 14, 7], [12, 17, 7], [12, 20, 6]].forEach(([x, y, w], i) => { P.r(x, y + by, w, 2, BLUED[2 + (i === 0 ? 1 : 0)]); P.r(x, y + by, w, 1, BLUED[3 + (i === 0 ? 1 : 0)]); });
  px1(P, 14, 13 + by, IR[3]); px1(P, 14, 12 + by, IR[3]); px1(P, 13, 11 + by, BONE);
  // The fanged clay jaw jutting out under the helm.
  ball(P, 30, 19 + by, 6, 2.6, CLAY, 1);
  [26, 29, 32, 34].forEach((x, i) => { px1(P, x, 16 + by, BONE); if (i % 2) px1(P, x, 15 + by, BONE); });
  // The bucket helm, too big: blued steel, sitting low and tipped forward, dented, a glowing slit and a crest blade.
  post(P, 21, 6 + by, 34, 15 + by, BLUED, 0);
  P.r(21, 5 + by, 14, 1, BLUED[3]); P.r(22, 4 + by, 12, 1, BLUED[4]);
  P.r(21, 15 + by, 14, 1, IR[0]); // the rim's shadow
  px1(P, 25, 9 + by, IR[0]); px1(P, 26, 10 + by, BLUED[1]); // a dent
  [23, 33].forEach((x) => rivet(P, x, 14 + by));
  // The eye slit: fire behind the steel.
  P.r(27, 10 + by, 7, 2, SO[0]);
  for (let x = 28; x <= 33; x++) hot(P, x, 10 + by, glow > 1 ? FI[4] : (x % 2 ? FI[3] : FI[2]));
  if (glow > 1) for (let x = 28; x <= 33; x += 2) hot(P, x, 11 + by, FI[3]);
  // The crest blade along the top.
  for (let x = 23; x <= 32; x++) px1(P, x, 3 + by - (x > 25 && x < 30 ? 1 : 0), x % 3 ? IR[3] : IR[2]);
  // Front arm: clay to an iron cuff, then the anvil, horn forward.
  const A = arms === 'up' ? [36, 20, 33, 4] : arms === 'slam' ? [36, 22, 37, 38] : [36, 21, 39, 26];
  armLine(A[0], A[1] + by, A[2], A[3] + by, 0);
  const ax = A[2], ay = A[3] + by;
  // The anvil: a dark iron block with a polished face, a horn pointing forward and a stepped waist.
  P.r(ax - 5, ay - 3, 10, 1, BONE); P.r(ax - 5, ay - 2, 10, 1, IR[3]); // the polished face
  P.r(ax - 4, ay - 1, 8, 2, IR[2]); // body
  P.r(ax - 2, ay + 1, 4, 2, IR[1]); // waist
  P.r(ax - 4, ay + 3, 8, 1, IR[2]); P.r(ax - 4, ay + 4, 8, 1, IR[0]); // foot
  for (let i = 0; i < 5; i++) P.r(ax + 5 + i, ay - 3 + (i > 2 ? 1 : 0), 1, i > 1 ? 1 : 2, i > 2 ? IR[2] : IR[3]); // the horn
  P.r(ax - 7, ay - 3, 2, 2, IR[2]); // the heel
  if (arms === 'up') [[ax - 1, ay - 4], [ax + 2, ay - 5], [ax - 3, ay - 5]].forEach(([x, y], i) => hot(P, x, y, i ? FI[3] : FI[4]));
  if (arms === 'slam') {
    [[ax - 7, ay + 4], [ax + 6, ay + 4], [ax - 8, ay + 2], [ax + 8, ay + 2]].forEach(([x, y], i) => hot(P, x, Math.min(45, y), i < 2 ? FI[4] : FI[2]));
    [[4, 43], [8, 44], [44, 43], [41, 44], [12, 44]].forEach(([x, y], i) => px1(P, x, y, i % 2 ? CLAY[3] : WHET));
  }
}

/* ---------- Solder Pot: a squat clay crucible bound in iron, brimming with molten solder, a ladle held up ---------- */
const POT = { W: 28, H: 34 };
/** o: by (bob), bub 0-3 (bubble phase), ladle 'up' | 'raise' (wind: lifted high, brimming) | 'pour' (atk: tipped). */
function solderPot(P, o = {}) {
  const by = o.by ?? 0, bub = o.bub ?? 0, ladle = o.ladle ?? 'up';
  // Stubby clay legs.
  [9, 14, 19].forEach((x, i) => { post(P, x, 28, x + 2, 31, CLAY, i === 1 ? 0 : -1); P.r(x - 1, 31, 4, 1, CLAY[1]); });
  // Back arm, iron, reaching up to steady the ladle.
  line(P, 7, 20 + by, 5, 12 + by, IR[1]);
  // The pot: round fired clay with glowing seams.
  ball(P, 14, 22 + by, 9.5, 7.5, CLAY);
  [[7, 19], [8, 20], [8, 21], [7, 22]].forEach(([x, y]) => hot(P, x, y + by, FI[2]));
  // The iron band round its belly, riveted.
  hoop(P, 14, 22 + by, 9.5, 7.5, 25 + by, 2, IRON, [8, 12, 16, 20]);
  // A face on the pot's shoulder: slit eyes, a gash of teeth.
  P.r(16, 19 + by, 2, 1, SO[0]); P.r(20, 19 + by, 2, 1, SO[0]);
  hot(P, 16, 19 + by, FI[4]); hot(P, 21, 19 + by, FI[4]);
  P.r(16, 22 + by, 7, 2, SO[0]);
  [16, 18, 20, 22].forEach((x) => px1(P, x, 22 + by, BONE));
  // The iron rim, and the molten solder inside it.
  ball(P, 14, 15 + by, 8, 2.4, IRON, 1);
  meltBall(P, 14, 14.6 + by, 6, 1.4, bub === 1 ? 1 : 0);
  // Bubbles and a run of solder over the lip.
  const bx = [10, 13, 17, 15][bub];
  hot(P, bx, 13 + by, BONE); if (bub % 2) hot(P, bx + 1, 12 + by, FI[4]);
  hot(P, 21, 16 + by, MELT[1]); hot(P, 21, 17 + by, MELT[1]); if (bub > 1) hot(P, 21, 18 + by, MELT[0]);
  // Front arm, iron, and the ladle: a long iron handle to a little cup of solder.
  const L = ladle === 'raise' ? { hx: 23, hy: 6, cx: 17, cy: 1 } : ladle === 'pour' ? { hx: 25, hy: 12, cx: 21, cy: 7 } : { hx: 24, hy: 10, cx: 18, cy: 4 };
  line(P, 21, 19 + by, L.hx, L.hy + by + 2, IR[1]);
  line(P, L.hx, L.hy + by + 2, L.cx + 2, L.cy + by + 1, IR[2]);
  ball(P, L.cx, L.cy + by + 1, 2.5, 1.5, IRON, 0);
  if (ladle !== 'pour') meltBall(P, L.cx, L.cy + by, 1.8, 0.8, 1);
  // Drips: a slow one hanging off the ladle; a stream when it pours.
  if (ladle === 'pour') for (let y = L.cy + by + 2; y < L.cy + by + 9; y++) hot(P, L.cx - 2 + ((y % 3) ? 0 : 1), y, y % 2 ? BONE : MELT[1]);
  else hot(P, L.cx - 1, L.cy + by + 3 + (bub % 2), MELT[1]);
  if (ladle === 'raise') [[L.cx - 3, L.cy + by - 1], [L.cx + 3, L.cy + by - 1], [L.cx, L.cy + by - 2]].forEach(([x, y]) => hot(P, x, Math.max(0, y), FI[4]));
}

/* ---------- Banded Jar: a great clay storage jar hunched into a beast, three riveted iron hoops, a fanged maw ---------- */
const JAR = { W: 40, H: 38 };
/** o: legs [left, right] lift, by (bob), arms 'down' | 'up' | 'slam'. */
function bandedJar(P, o = {}) {
  const [ll, rl] = o.legs ?? [0, 0], by = o.by ?? 0, arms = o.arms ?? 'down';
  // Short bowed legs.
  const leg = (x, lift, t) => { post(P, x, 30 + by, x + 4, 34 - lift, CLAY, t); P.r(x - 1, 34 - lift, 7, 2, CLAY[1 + t]); };
  leg(11, ll, -1); leg(22, rl, 0);
  // Arms: thick clay in iron cuffs, clawed fists.
  const arm = (sx, sy, ex, ey, t) => {
    for (let i = 0; i <= 6; i++) ball(P, Math.round(sx + (ex - sx) * i / 6), Math.round(sy + (ey - sy) * i / 6), 2, 2, CLAY, t);
    const mx = Math.round(sx + (ex - sx) * 0.6), my = Math.round(sy + (ey - sy) * 0.6);
    P.r(mx - 2, my - 1, 5, 2, IRON[2 + t]); px1(P, mx - 2, my - 1, IR[3]);
    ball(P, ex, ey, 3.4, 3.4, CLAY, t + 1);
    [[-2, 3], [0, 4], [2, 3]].forEach(([dx, dy]) => px1(P, ex + dx, ey + dy, BONE)); // claws
  };
  const A = arms === 'up' ? [[9, 18, 8, 5], [29, 16, 31, 3]] : arms === 'slam' ? [[9, 19, 11, 31], [30, 18, 34, 31]] : [[9, 19, 5, 28], [30, 17, 35, 26]];
  arm(A[0][0], A[0][1] + by, A[0][2], A[0][3] + by, -1);
  // The jar: a fat body leaning forward, its neck rising at the front.
  ball(P, 18, 22 + by, 11, 9.5, CLAY);
  // Fire through the cracks between the hoops.
  [[12, 17], [13, 18], [24, 17], [25, 18], [16, 23], [17, 24], [22, 23], [23, 24], [27, 22]].forEach(([x, y]) => hot(P, x, y + by, y > 20 ? FI[3] : FI[2]));
  // Three riveted iron hoops.
  hoop(P, 18, 22 + by, 11, 9.5, 15 + by, 2, BLUED, [12, 18, 24]);
  hoop(P, 18, 22 + by, 11, 9.5, 20 + by, 2, BLUED, [10, 16, 22, 27]);
  hoop(P, 18, 22 + by, 11, 9.5, 26 + by, 2, BLUED, [11, 18, 25]);
  // The neck and the maw: the jar's own mouth turned forward, rimmed in iron, full of fangs.
  ball(P, 25, 11 + by, 5.5, 4.5, CLAY, 1);
  ball(P, 29, 11 + by, 2.5, 3.6, IRON, 1); // the iron rim, side on
  P.r(29, 9 + by, 2, 5, SO[0]); hot(P, 30, 11 + by, FI[2]); hot(P, 30, 12 + by, FI[3]); // the mouth, fire inside
  [[29, 8], [31, 9], [29, 14], [31, 13], [32, 11]].forEach(([x, y]) => px1(P, x, y + by, BONE));
  // A heavy brow and slit eyes on the neck.
  P.r(21, 7 + by, 7, 1, CLAY[1]);
  hot(P, 23, 8 + by, FI[4]); hot(P, 26, 8 + by, FI[4]); px1(P, 24, 8 + by, SO[1]);
  arm(A[1][0], A[1][1] + by, A[1][2], A[1][3] + by, 0);
  if (arms === 'slam') [[6, 35], [9, 36], [36, 35], [38, 36], [35, 34], [14, 36]].forEach(([x, y], i) => px1(P, x, y, i % 2 ? CLAY[3] : WHET));
}

/* ---------- Scrap Bin: a riveted iron tub of stolen scrap with something living in it ---------- */
const BIN = { W: 42, H: 44 };
/** o: pulse 0-3 (split glow, eyes), open 0-2 (split widened, spilling Filings). */
function scrapBin(P, o = {}) {
  const pulse = o.pulse ?? 0, open = o.open ?? 0;
  // Feet: four stubby iron claws.
  [[8, 40], [15, 41], [26, 41], [33, 40]].forEach(([x, y], i) => { P.r(x, y, 3, 2, IRON[i % 3 ? 2 : 1]); px1(P, x + 3, y + 1, IR[3]); });
  // The tub, wider at the top: dark iron staves rounded across, rust bleeding through in patches.
  for (let y = 16; y <= 39; y++) {
    const hw = 16 - (y - 16) * 0.22, cx = 21;
    for (let x = Math.ceil(cx - hw); x <= Math.floor(cx + hw); x++) {
      const nx = Math.max(-0.95, Math.min(0.95, (x + 0.5 - cx) / hw));
      let c = tone(IRON, nx, -0.1, Math.sqrt(1 - nx * nx));
      if ((x - 5) % 7 === 0) c = SO[1]; // stave seams
      else if ((x * 7 + y * 3) % 23 === 0 || (x * 5 + y * 11) % 29 === 0) c = CL[(x + y) % 2]; // rust
      px1(P, x, y, c);
    }
  }
  // Riveted bands of blued steel, top and bottom.
  for (const [y, r] of [[20, [9, 15, 21, 27, 33]], [34, [10, 16, 22, 28, 32]]]) {
    const hw = 16 - (y - 16) * 0.22;
    P.r(Math.ceil(21 - hw), y, Math.floor(hw * 2) + 1, 2, STEEL); P.r(Math.ceil(21 - hw), y, Math.floor(hw * 2) + 1, 1, IR[3]);
    r.forEach((x) => px1(P, x, y + 1, IR[0]));
  }
  // The open top: the dark inside, lit by its own fire from below.
  ball(P, 21, 15, 16, 3.4, IRON, 1);
  ball(P, 21, 15, 13.5, 2.4, [SO[0], SO[0], SO[1], FI[0]], 0);
  // Scrap jutting up out of it like teeth: a saw blade, nails, a bent horseshoe, a blade shard (fire-lit underneath).
  for (let x = 7; x <= 17; x++) { const y = 13 - Math.round((x - 7) * 0.5); P.r(x, y, 1, 3, IR[2]); px1(P, x, y + 2, FI[0]); if (x % 2) px1(P, x, y - 1, BONE); }
  [[21, 6], [24, 4], [27, 7]].forEach(([x, y]) => { P.r(x, y, 1, 15 - y, IR[1]); px1(P, x, y, IR[3]); P.r(x - 1, y, 3, 1, IR[2]); });
  for (let a = 0; a <= 10; a++) { const t = Math.PI * a / 10; px1(P, Math.round(32 + Math.cos(t) * 3.5), Math.round(13 - Math.sin(t) * 4.5), a % 3 ? CL[0] : CL[1]); }
  line(P, 13, 14, 11, 6, IR[3]); px1(P, 11, 5, BONE);
  // Two coals of eyes watching from the dark, under the scrap (shut to embers on a blink).
  const blink = pulse === 3;
  for (const ex of [17, 23]) {
    if (blink) { hot(P, ex, 16, FI[1]); hot(P, ex + 1, 16, FI[1]); continue; }
    hot(P, ex, 15, FI[4]); hot(P, ex + 1, 15, FI[3]); hot(P, ex, 16, FI[3]); hot(P, ex + 1, 16, FI[2]);
  }
  // The front lip, over the inside's lower edge, with a row of nail tips bent up over it like fangs.
  for (let x = 6; x <= 36; x++) { const t = (x + 0.5 - 21) / 16; const y = Math.round(15 + 3.4 * Math.sqrt(Math.max(0, 1 - t * t))); px1(P, x, y, IR[3]); px1(P, x, y + 1, IR[2]); }
  [12, 16, 20, 25, 29].forEach((x) => { px1(P, x, 17, BONE); px1(P, x, 16, BONE); });
  // The split down its side, glowing; it widens as it spills.
  const SPLIT = [[27, 20], [28, 22], [27, 24], [28, 26], [29, 28], [28, 30], [29, 32]];
  const lvl = [2, 3, 4, 3][pulse] + open;
  SPLIT.forEach(([x, y], i) => {
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx <= open; dx++) hot(P, x + dx, y + dy, FI[Math.min(4, Math.max(1, lvl - (i === 0 || i === 6 ? 1 : 0)))]);
    px1(P, x - 1, y, IR[0]);
  });
  // Spilled filings on the floor at the split, more when it spills.
  const F = [[30, 41], [32, 42], [34, 41], [31, 43], [29, 42], [36, 42], [35, 43], [38, 42]];
  F.slice(0, 3 + open * 2 + (pulse % 2)).forEach(([x, y], i) => i % 3 === 0 ? hot(P, x, y, FI[3]) : px1(P, x, y, i % 2 ? IR[3] : IR[2]));
  if (open > 1) [[31, 37], [33, 39], [30, 35]].forEach(([x, y]) => px1(P, x, y, IR[3]));
}

/* ---------- Filings: a scuttling knot of iron shavings, a hot core, four needle legs and a pair of pincers ---------- */
const FIL = { W: 20, H: 16 };
/** o: hop (body lift), legs (stride), jaw (0 shut, 1 open). */
function filings(P, o = {}) {
  const hop = o.hop ?? 0, s = o.legs ?? 0, jaw = o.jaw ?? 0, by = -hop;
  const leg = (x, d, c) => { px1(P, x, 10 + by, c); px1(P, x + d, 11 + by, c); px1(P, x + d, 12, c); px1(P, x + d * 2, 13, c); };
  leg(5, -1, IR[1]); leg(11, 1, IR[1]); // far legs
  // The knot: a dark iron tangle with a hot core showing through.
  ball(P, 9, 8 + by, 5.5, 3.6, IRON, 0);
  hot(P, 8, 8 + by, FI[3]); hot(P, 9, 9 + by, FI[2]); hot(P, 10, 8 + by, FI[4]);
  // Bright slivers bristling up and back.
  [[4, 5, -1, -2], [7, 4, 0, -3], [10, 4, 1, -3], [12, 5, 1, -2], [3, 7, -2, -1], [6, 4, -1, -2]].forEach(([x, y, dx, dy], i) => {
    px1(P, x, y + by, IR[2]); px1(P, x + Math.sign(dx), y + by + Math.sign(dy), IR[3]);
    if (Math.abs(dy) > 2) px1(P, x + dx, y + by + dy, i % 2 ? BONE : IR[3]);
  });
  // Head and pincers at the front; the pincers open to snap.
  ball(P, 15, 8 + by, 2.2, 2, IRON, 1);
  hot(P, 15, 7 + by, FI[4]); // the eye
  const o2 = jaw ? 1 : 0;
  px1(P, 17, 7 + by - o2, IR[3]); px1(P, 18, 6 + by - o2, IR[3]); px1(P, 19, 7 + by - o2, BONE);
  px1(P, 17, 9 + by + o2, IR[2]); px1(P, 18, 10 + by + o2, IR[2]); px1(P, 19, 9 + by + o2, BONE);
  leg(7, -1 - s, IR[2]); leg(13, 1 + s, IR[2]); // near legs
}

const TROT = [[2, -2], [0, 0], [-2, 2], [0, 0]];
const BOB = [0, 1, 0, 1];
let _hammer = null;
/** Pixel sets for Hammerdeep's foes, by 2D texture key, frames like foes48.ts's (walk 0-3, wind, atk). */
export function hammerSets() {
  if (_hammer) return _hammer;
  const make = (S, draw, o) => lazy(() => { const P = new Pix(S.W, S.H, 0, 0); draw(P, o); return finalize(P, false); });
  const an = {}, ag = {}, sp = {}, bj = {}, sb = {}, fl = {};
  TROT.forEach((legs, n) => {
    an[n] = make(AND, andiron, { legs: [legs[0] * 1.5, legs[1] * 1.5], by: BOB[n], jaw: n % 2 });
    ag[n] = make(GUARD, anvilGuard, { legs: n === 0 ? [2, 0] : n === 2 ? [0, 2] : [0, 0], by: BOB[n] });
    // The Solder Pot stands still and mends: its melt bubbles and its ladle drips.
    sp[n] = make(POT, solderPot, { bub: n, by: n % 2 });
    bj[n] = make(JAR, bandedJar, { legs: n === 0 ? [2, 0] : n === 2 ? [0, 2] : [0, 0], by: BOB[n] });
    // The Scrap Bin never moves: its split breathes, the eyes inside blink, filings trickle.
    sb[n] = make(BIN, scrapBin, { pulse: n });
    fl[n] = make(FIL, filings, { hop: [0, 1, 2, 1][n], legs: [1, 0, -1, 0][n], jaw: n === 2 ? 1 : 0 });
  });
  // Andiron's run (the Hound's Snap): crouched with the head low and the throat lit, then the bite, sparks off the post.
  an.wind = make(AND, andiron, { by: 1, hy: 1, jaw: 0, lean: -1, legs: [-1, 1] });
  an.atk = make(AND, andiron, { hy: -1, jaw: 2, lean: 1, legs: [3, -3], fire: 2, sparks: true });
  // Anvil Guard: Ground Pound is a cast, so `wind` (through the cast bar) lifts the anvil overhead with the slit
  // blazing; `atk` brings it down into the floor.
  ag.wind = make(GUARD, anvilGuard, { arms: 'up', glow: 2, by: -1 });
  ag.atk = make(GUARD, anvilGuard, { arms: 'slam', glow: 1, by: 1 });
  // Solder Pot: lifts its brimming ladle high (the mend winding up), then tips it.
  sp.wind = make(POT, solderPot, { ladle: 'raise', bub: 1 });
  sp.atk = make(POT, solderPot, { ladle: 'pour', bub: 2, by: 1 });
  // Banded Jar's Jar Slam: fists up over the maw, then down into the floor.
  bj.wind = make(JAR, bandedJar, { arms: 'up', by: -1 });
  bj.atk = make(JAR, bandedJar, { arms: 'slam', by: 1 });
  // Scrap Bin: the split widens and Filings spill out of it.
  sb.wind = make(BIN, scrapBin, { pulse: 2, open: 1 });
  sb.atk = make(BIN, scrapBin, { pulse: 2, open: 2 });
  fl.wind = make(FIL, filings, { hop: 0, legs: 1, jaw: 0 });
  fl.atk = make(FIL, filings, { hop: 2, legs: -1, jaw: 1 });
  // Free sprites (01 Dec, docs/art/credits.md), recoloured to Hammerdeep's clay and stolen iron by tools/kit/kitsprites.py.
  // The Scrap Bin keeps its drawn set: like the Kiln's Wall Crack it is a split in a heap, and no free sprite fits.
  // The Anvil Guard wore a horned demon with a scythe; it is now drawn in code as the clay brute in stolen Wick iron with
  // an anvil for a fist (tools/kit/beastsdrawn.py, docs/art/clay-beasts, batch 14 fix 6a).
  kitAll(an, ANDIRON_KIT, KIT_FOE_K); kitAll(ag, ANVIL_GUARD_CLAY_KIT, KIT_FOE_K); kitAll(sp, SOLDER_KIT, KIT_FOE_K);
  kitAll(bj, BJAR_KIT, KIT_FOE_K); kitAll(fl, FILINGS_KIT, KIT_FOE_K);
  _hammer = { andiron: an, anvilGuard: ag, solderPot: sp, bandedJar: bj, scrapBin: sb, filings: fl };
  return _hammer;
}
