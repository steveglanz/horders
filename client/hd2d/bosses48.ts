// style: palette-only
// @ts-nocheck
/**
 * Bosses as pixel art (HD-2D, 30 Nov; docs/art/hd2d-direction.md: "bosses at 96-128 px"). The heroes and every place's
 * trash are on one texel (foes48.ts FOE_PX); the bosses were still the smooth 2x canvas sheets of client/textures.ts.
 * Kept in its own file so boss passes don't edit the places' foe lists; the renderer merges bossSets() into its PIX.
 *
 * The Kiln Mother (world.md): she fires every clay creature in the Court and is proud of her "pots"; her apron is the
 * one "she never once wiped her hands" on. So she is a beehive brick kiln from the waist down and through the belly
 * (its furnace mouth, grated and burning, is the read at any size), a clay matron's head and shoulders in an ash-grey
 * headscarf on top, two chimney stacks at her shoulders, a scorched leather apron with clay handprints on it, and a
 * kiln peel (the long paddle that loads a kiln) for her Swipe, its iron blade hot from the fire. Her eyes and cracks
 * glow. Faces right like every set (the renderer flips it). Frames: walk 0-3 (a heavy sway), `wind` (shown while a
 * swing or a cast winds up: the peel hauled back over her head, the mouth flaring) and `atk` (the peel swept through,
 * low and level, fire bursting from the mouth).
 *
 * Every colour comes from style.ts (MASTER and the Kiln's ACCENTS), so this file is palette-only.
 */
import { MASTER, ACCENTS } from '../style';
import { Pix, finalize, lazy, ball, post, px1, tone } from './art';
import { poly, line, glazeTop } from './foes48';
import { kitAll, KIT_FOE_K, KIT_NO_RIM } from './kit';
import { KM_KIT } from './kitbosses';

const { soot: SO, clay: CL, fire: FI, hearth: HE, iron: IR } = MASTER;
const [ASHGREY, EMBERGLAZE] = ACCENTS.kiln;
const BONE = HE[1];
/** Her clay skin: terracotta to biscuit (the Court's clay, like her pots). */
const CLAY = [SO[1], SO[2], SO[3], CL[0], CL[1], CL[2]];
/**
 * Kiln brick: soot-black to the banked-ember glaze where the heat has fired it. Kept dark on purpose: the boss room's
 * floor is brick too, and with the foe glow and the hero lamp on her a clay-bright brick sank into it (first try).
 */
const BRICK = [SO[0], SO[1], SO[2], FI[0], EMBERGLAZE, CL[0]];
/** Mortar between the courses: soot. */
const MORTAR = [SO[0], SO[0], SO[1], SO[1], SO[2], SO[2]];
/** The scorched leather apron. */
const LEATHER = [SO[0], SO[1], SO[2], SO[3], SO[4]];
/** The ash-grey headscarf. */
const SCARF = [SO[2], SO[3], SO[4], ASHGREY, BONE];
/** The peel's handle (dark seasoned wood) and its iron blade. */
const WOOD = [SO[1], SO[2], SO[3], SO[4], CL[0]];
const IRON = [SO[1], IR[0], IR[1], IR[2], IR[3]];

/** A glowing pixel (on the glow mask, so it blooms like the heroes' slag). */
const hot = (P, x, y, c = FI[3]) => px1(P, x, y, c, 1);
/** A run of shaded balls from (sx, sy) to (ex, ey): an arm. */
function limb(P, sx, sy, ex, ey, r, ramp, lift = 0, steps = 8) {
  for (let i = 0; i <= steps; i++) ball(P, Math.round(sx + (ex - sx) * i / steps), Math.round(sy + (ey - sy) * i / steps), r, r, ramp, lift);
}

/* ---------- The Kiln Mother ---------- */
/** The canvas has room round her for the peel; ox/oy shift the drawing in (the body stays centred). */
const KM = { W: 96, H: 89, ox: 4, oy: 3 };
const CX = 44;
/**
 * o: sx (sway, px), by (bob, px down), feet [left, right] lift, flare 0-2 (fire in the mouth), puff 0-3 (smoke phase),
 * peel: 'rest' (held upright like a staff) | 'up' (hauled back over her head) | 'swing' (swept through, low and level).
 */
function kilnMother(P, o = {}) {
  const sx = o.sx ?? 0, by = o.by ?? 0, [lf, rf] = o.feet ?? [0, 0], flare = o.flare ?? 0, puff = o.puff ?? 0, peel = o.peel ?? 'rest';
  const lean = peel === 'up' ? -2 : peel === 'swing' ? 2 : 0; // the top half leans back to haul, forward to swing
  const bx = CX + sx, top = (x, y) => [x + lean, y]; // head/shoulder points lean with the swing; the base stays put
  // Feet: two stubby clay feet under the kiln's base, a step each.
  const foot = (x, lift, t) => { ball(P, x, 81 - lift, 5, 2.6, CLAY, t); P.r(x - 5, 83, 10, 1, SO[1]); };
  foot(bx - 10, lf, -1); foot(bx + 10, rf, 0);

  // The far chimney (behind her left shoulder) and the far arm, before the body.
  const chimney = (x, y, tilt, t) => {
    const h = 15;
    for (let i = 0; i < h; i++) { const cx = Math.round(x + tilt * (h - i) / h); post(P, cx - 2, y - i, cx + 2, y - i, BRICK, t); if ((i + (cx & 1)) % 4 === 0) P.r(cx - 2, y - i, 5, 1, MORTAR[2 + t]); }
    const tx = Math.round(x + tilt);
    P.r(tx - 3, y - h - 1, 7, 2, SO[1]); // soot cap
    hot(P, tx - 1, y - h - 1, FI[2]); hot(P, tx + 1, y - h - 1, flare > 0 ? FI[4] : FI[3]); hot(P, tx, y - h - 1, FI[1]);
    // Smoke (and embers when she flares) curling up off it.
    const sm = [[0, -3], [1, -4], [-1, -5], [0, -6], [1, -7], [-1, -8], [0, -9]];
    sm.forEach(([dx, dy], i) => { if ((i + puff) % 3 !== 0) px1(P, tx + dx + ((i + puff) % 2), y - h + dy, i < 3 ? SO[4] : SO[3]); });
    if (flare > 0) [[-2, -4], [2, -6], [0, -8]].forEach(([dx, dy], i) => { if (i < flare + 1) hot(P, tx + dx, y - h + dy, FI[3]); });
  };
  const [lsx, lsy] = top(bx - 17, 40 + by);
  chimney(lsx - 3, 36 + by, lean - 2, -1);
  // Far arm: down to the hip, the hand resting on the kiln's flank, its fingers glowing like coals.
  const fh = peel === 'up' ? [bx - 26, 44 + by] : peel === 'swing' ? [bx - 24, 60 + by] : [bx - 25, 56 + by];
  limb(P, lsx, lsy + 2, fh[0], fh[1], 3, CLAY, -1);
  limb(P, (lsx + fh[0]) / 2, (lsy + fh[1]) / 2 + 1, fh[0], fh[1], 2.6, [SO[0], SO[1], SO[2], SO[3]], 0, 4); // charred forearm
  ball(P, fh[0], fh[1], 3, 2.6, [FI[0], FI[1], FI[2], FI[3]]);
  hot(P, fh[0] - 1, fh[1] + 1, FI[3]); hot(P, fh[0] + 1, fh[1] + 2, FI[2]);

  // The kiln body: a brick beehive, flat at the base, coursed and staggered, shaded from the top left.
  const dcx = bx, dcy = 57 + by, rx = 25, ry = 26;
  for (let y = Math.floor(dcy - ry); y <= 80; y++) for (let x = Math.floor(dcx - rx); x <= Math.ceil(dcx + rx); x++) {
    const dx = (x + 0.5 - dcx) / rx, dy = (y + 0.5 - dcy) / ry, d2 = dx * dx + dy * dy;
    if (d2 > 1) continue;
    const nz = Math.sqrt(1 - d2), row = Math.floor((y - (dcy - ry)) / 5), course = (y - (dcy - ry)) % 5 === 0;
    const joint = ((x + (row % 2) * 4) % 8) === 0;
    px1(P, x, y, tone(course || joint ? MORTAR : BRICK, dx, dy, nz, (row * 7 + Math.floor(x / 8)) % 5 === 0 ? 1 : 0));
  }
  P.r(dcx - 24, 79, 49, 2, SO[2]); // the base course, sitting on the floor
  // Fired cracks glowing through the brick at the flanks.
  [[-19, -6], [-18, -5], [-18, -4], [-17, -3], [-18, -2], [19, -8], [18, -7], [19, -6], [20, -5], [-14, 8], [-13, 9], [-14, 10]].forEach(([x, y]) => hot(P, dcx + x, dcy + y, y > 6 ? FI[2] : FI[3]));

  // The furnace mouth: an arch of pale stones round a grated fire, the read at any size.
  const mx = bx + 3, my = 53 + by, mr = 8;
  const inArch = (x, y, r) => { const dx = x + 0.5 - mx, dy = y + 0.5 - my; return (y + 0.5 >= my ? Math.abs(dx) <= r : dx * dx + dy * dy <= r * r) && y <= my + 8; };
  for (let y = my - mr - 2; y <= my + 9; y++) for (let x = mx - mr - 2; x <= mx + mr + 2; x++) {
    if (inArch(x, y, mr)) {
      const d = Math.min(1, Math.hypot((x + 0.5 - mx) / mr, Math.max(0, my - y - 0.5) / mr + (y > my ? (y - my) / 20 : 0)));
      hot(P, x, y, d < 0.35 + 0.1 * flare ? FI[4] : d < 0.65 + 0.1 * flare ? FI[3] : d < 0.9 ? FI[2] : FI[1]);
    } else if (inArch(x, y, mr + 2) && y <= my + 9) px1(P, x, y, (x + y) % 3 === 0 ? MORTAR[3] : y < my - 4 ? CL[3] : CL[2]); // arch stones
  }
  for (let k = -2; k <= 2; k++) { const gx = mx + k * 3; for (let y = my - mr + 1 + Math.abs(k); y <= my + 8; y++) px1(P, gx, y, y % 4 === 0 ? IR[1] : IR[0]); } // the grate
  P.r(mx - mr, my + 3, mr * 2 + 1, 1, IR[0]); // its cross bar
  if (flare > 0) { // fire licking out over the arch
    [[-3, -11], [0, -12], [3, -11], [-1, -13], [1, -14], [0, -15], [-4, -12], [4, -12]].forEach(([dx, dy], i) => { if (i < 3 + flare * 2) hot(P, mx + dx, my + dy, i > 4 ? FI[4] : FI[3]); });
  }

  // The apron: scorched leather tied at the waist under the mouth, her clay handprints on it.
  const ay = 64 + by;
  poly(P, [[bx - 15, ay], [bx + 17, ay], [bx + 21, 80], [bx - 19, 80]], (x, y) => tone(LEATHER, (x + 0.5 - bx) / 24, (y - ay) / 18 - 0.4, 0.8));
  P.r(bx - 16, ay - 1, 34, 2, SCARF[2]); px1(P, bx - 16, ay - 1, SCARF[1]); // the waist tie
  line(P, bx - 17, ay, bx - 20, ay + 6, SCARF[2]); line(P, bx - 18, ay, bx - 22, ay + 5, SCARF[1]); // its loose ends
  // Two clay handprints (she never once wiped her hands), a burn hole still glowing, scorch marks.
  const hand = (x, y) => { P.r(x, y, 3, 3, CL[1]); [0, 1, 2].forEach((i) => px1(P, x + i, y - 1 - (i === 1 ? 1 : 0), CL[1])); px1(P, x - 1, y + 1, CL[1]); px1(P, x + 1, y + 1, CL[2]); };
  hand(bx - 9, ay + 6); hand(bx + 7, ay + 9);
  hot(P, bx - 1, ay + 12, FI[2]); px1(P, bx - 2, ay + 12, SO[0]); px1(P, bx, ay + 12, SO[0]); px1(P, bx - 1, ay + 11, SO[0]); px1(P, bx - 1, ay + 13, SO[0]);
  [[-13, 11], [-12, 13], [12, 4], [14, 13]].forEach(([x, y]) => px1(P, bx + x, ay + y, SO[0]));

  // Head: a clay matron's face over the kiln's crown, in an ash-grey headscarf knotted at the back.
  const [hx, hy] = top(bx + 2, 24 + by);
  ball(P, hx, hy + 6, 9, 4, CLAY, 0); // shoulders where she grows out of the brick
  ball(P, hx, hy, 8.5, 8, CLAY, 1);
  glazeTop(P, hx, hy, 8.5, 8, 7, SCARF, 5);
  ball(P, hx - 9, hy - 1, 2.6, 2.2, SCARF, 0); ball(P, hx - 11, hy + 1, 1.8, 1.6, SCARF, -1); // the knot
  px1(P, hx - 12, hy + 3, SCARF[1]); px1(P, hx - 13, hy + 4, SCARF[1]); // a tail of it
  P.r(hx - 2, hy - 1, 10, 1, SO[1]); // a heavy brow under the scarf's edge
  P.r(hx - 1, hy, 3, 2, SO[0]); P.r(hx + 4, hy, 3, 2, SO[0]); // eye sockets, looking right
  hot(P, hx, hy, FI[4]); hot(P, hx + 1, hy, FI[4]); hot(P, hx + 5, hy, FI[4]); hot(P, hx + 6, hy, FI[4]);
  hot(P, hx, hy + 1, FI[3]); hot(P, hx + 5, hy + 1, FI[3]);
  px1(P, hx + 8, hy + 2, CL[3]); px1(P, hx + 8, hy + 3, CL[2]); // nose
  P.r(hx + 1, hy + 5, 6, 1, SO[0]); hot(P, hx + 3, hy + 5, peel === 'rest' ? FI[2] : FI[4]); hot(P, hx + 5, hy + 5, FI[2]); // a thin hot smile
  [[-5, 2], [-5, 3], [-4, 4]].forEach(([x, y]) => hot(P, hx + x, hy + y, FI[2])); // a fired crack down her cheek

  // The near chimney, then the near arm and the peel.
  const [rsx, rsy] = top(bx + 17, 39 + by);
  chimney(rsx + 3, 36 + by, lean + 2, 0);
  let hand2, tip;
  if (peel === 'up') { hand2 = [rsx - 4, rsy - 22]; tip = [hand2[0] - 30, hand2[1] - 10]; }
  else if (peel === 'swing') { hand2 = [rsx + 8, rsy + 12]; tip = [hand2[0] + 9, hand2[1] + 5]; }
  else { hand2 = [rsx + 9, rsy + 14]; tip = [hand2[0] + 1, hand2[1] - 37]; }
  // The handle runs through her fist: a long dark pole, its butt end behind the hand.
  const ux = tip[0] - hand2[0], uy = tip[1] - hand2[1], ul = Math.hypot(ux, uy), nx = ux / ul, ny = uy / ul;
  const butt = peel === 'rest' ? [hand2[0] - nx * 22, hand2[1] - ny * 22] : [hand2[0] - nx * 7, hand2[1] - ny * 7];
  line(P, butt[0], butt[1], tip[0], tip[1], WOOD[2]); line(P, butt[0] + 1, butt[1], tip[0] + 1, tip[1], WOOD[3]);
  // The blade: a flat iron paddle, its edge still glowing from the kiln.
  const bl = peel === 'swing' ? 8 : 10, bw = 4.5, px = -ny, py = nx;
  const c0 = [tip[0] - px * bw, tip[1] - py * bw], c1 = [tip[0] + px * bw, tip[1] + py * bw];
  const c2 = [c1[0] + nx * bl, c1[1] + ny * bl], c3 = [c0[0] + nx * bl, c0[1] + ny * bl];
  poly(P, [c0, c1, c2, c3], (x, y) => tone(IRON, -ny * 0.4, nx * 0.4 - 0.3, 0.8, ((x + y) % 5 === 0) ? 1 : 0));
  line(P, c3[0], c3[1], c2[0], c2[1], FI[peel === 'rest' ? 2 : 3], 1); // the hot edge
  line(P, c0[0], c0[1], c1[0], c1[1], IR[3]);
  // The arm over it: clay upper arm, charred forearm, a burning fist round the handle.
  limb(P, rsx, rsy + 2, hand2[0], hand2[1], 3.2, CLAY, -1);
  limb(P, (rsx + hand2[0]) / 2, (rsy + hand2[1]) / 2 + 1, hand2[0], hand2[1], 2.8, [SO[0], SO[1], SO[2], SO[3]], 1, 4);
  ball(P, hand2[0], hand2[1], 3.4, 3, [FI[0], FI[1], FI[2], FI[3]], peel === 'rest' ? 0 : 1);
  hot(P, hand2[0] + 1, hand2[1] - 1, FI[4]);
  // The swing throws sparks off the blade's path.
  if (peel === 'swing') [[-6, -8], [-10, -12], [-3, -14], [2, -4], [-14, -6]].forEach(([dx, dy], i) => hot(P, Math.round(tip[0] + dx), Math.round(tip[1] + dy), i % 2 ? FI[3] : FI[4]));
}

let _bosses = null;
/** Pixel sets for bosses, keyed by their 2D texture key (renderer.ts PIX). */
export function bossSets() {
  if (_bosses) return _bosses;
  const make = (S, draw, o) => lazy(() => { const P = new Pix(S.W, S.H, S.ox ?? 0, S.oy ?? 0); draw(P, o); return finalize(P, false); });
  const km = {};
  // A heavy sway: the kiln rocks a pixel either way, a foot lifts under it, the smoke and the mouth flicker.
  [0, 1, 2, 3].forEach((n) => {
    km[n] = make(KM, kilnMother, { sx: [0, 1, 0, -1][n], by: [0, 1, 0, 1][n], feet: n === 1 ? [2, 0] : n === 3 ? [0, 2] : [0, 0], puff: n, flare: 0 });
  });
  // Swipe (and her casts): the peel hauled back over her head, the mouth roaring; then swept through, low and level.
  km.wind = make(KM, kilnMother, { peel: 'up', flare: 2, by: -1, puff: 1 });
  km.atk = make(KM, kilnMother, { peel: 'swing', flare: 1, by: 1, puff: 2, feet: [0, 1] });
  // Free sprite (tools/kit/kitbosses.py, credits in docs/art/credits.md) over the drawn frames, by key; no glow rim on it.
  kitAll(km, KM_KIT, KIT_FOE_K); KIT_NO_RIM.add('kilnMother');
  _bosses = { kilnMother: km };
  return _bosses;
}
