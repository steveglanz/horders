// style: palette-only
// @ts-nocheck
/**
 * The Pressworks' boss, Cousin Stamp (id `oskel`), as pixel art (HD-2D, 30 Nov; docs/art/hd2d-direction.md: "bosses at
 * 96-128 px"). On the heroes' texel like every pixel foe (foes48.ts FOE_PX). Kept in its own file so boss passes running
 * side by side don't edit one list; the renderer merges stampSets() into its PIX. His falling die and Rivets stay in
 * oskel3d.ts: this is only his body.
 *
 * world.md: "Stamps the Court's mark on everything that leaves the works, including delvers. Clipped, bureaucratic,
 * 'next'." So he is a squat, square Court clerk of fired clay: a flat-topped block of a head under a brass eyeshade,
 * little iron spectacles, a thin pursed mouth; sleeve garters, a soot leather apron with a pocket of pens, a ledger
 * clamped under his far arm, and in his near fist a great iron hand-stamp whose face carries the Court's mark, glowing
 * from the press. Two short stacks on his back puff steam (the presses he runs). Boots with brass toecaps.
 *
 * Contrast (the Pressworks floor is oily olive, renderer.ts THEMES.pressworks tile): his clay is the pale biscuit end of
 * the ramp so the body reads as a big warm block on the dark olive, and the apron, stamp and boots are soot and iron.
 * The old 2D sheet was olive-green steel on that floor.
 *
 * Frames (face right; the renderer flips): walk 0-3 (a clipped march, steam puffing, the stamp swinging), `wind`
 * (through his Stamp cast: the stamp hauled up over his head, mark glowing white, mouth open on "next") and `atk` (the
 * cast going off: the stamp slammed down in front of him, the mark struck on the floor in fire and a puff of dust).
 *
 * Every colour comes from style.ts (MASTER and the places' ACCENTS), so this file is palette-only.
 */
import { MASTER } from '../style';
import { Pix, finalize, lazy, ball, post, px1, tone } from './art';
import { poly, line } from './foes48';

const { soot: SO, clay: CL, fire: FI, hearth: HE, iron: IR } = MASTER;
const BONE = HE[1];
/** Court clay at its palest (biscuit): the big warm shape on the dark olive floor. */
const CLAY = [SO[3], CL[0], CL[1], CL[2], CL[3]];
/** Soot leather (the apron, the boots, the ledger's cover). */
const LEATHER = [SO[0], SO[1], SO[2], SO[3], SO[4]];
/** Wick's iron (the stamp, the spectacles, the stacks). */
const IRON = [SO[1], IR[0], IR[1], IR[2], IR[3]];
/** Brass (the eyeshade, the toecaps, the stamp's handle). */
const BRASS = [SO[2], HE[0], CL[2], CL[3], BONE];

/** A glowing pixel (on the glow mask, so it blooms). */
const hot = (P, x, y, c = FI[3]) => px1(P, x, y, c, 1);
/** A run of shaded balls from (sx, sy) to (ex, ey): an arm. */
function limb(P, sx, sy, ex, ey, r, ramp, lift = 0, steps = 8) {
  for (let i = 0; i <= steps; i++) ball(P, Math.round(sx + (ex - sx) * i / steps), Math.round(sy + (ey - sy) * i / steps), r, r, ramp, lift);
}
/** A puff of steam round (x, y), size 0-2 (pale, unlit). */
function steam(P, x, y, s) {
  const pts = [[0, 0], [1, 0], [0, -1], [-1, 0], [1, -1], [2, -2], [0, -2], [-1, -2], [1, -3], [3, -1], [-2, -1], [0, -4]];
  pts.slice(0, 4 + s * 4).forEach(([dx, dy], i) => px1(P, x + dx, y + dy, i < 2 ? BONE : i < 6 ? IR[3] : SO[4]));
}

/**
 * The hand-stamp: his fist at (gx, gy) on a brass handle, the iron block below it along `angle` (radians, pointing from
 * the handle to the stamp's face; PI/2 = face down). `heat` 0-2 lights the mark on its face.
 */
function stamp(P, gx, gy, angle, heat) {
  const ux = Math.cos(angle), uy = Math.sin(angle), nx = -uy, ny = ux;
  // The handle: a turned brass knob and a short neck.
  ball(P, gx - ux * 5, gy - uy * 5, 3, 3, BRASS, 1); // the knob, above his fist
  for (let k = -4; k <= 6; k++) { px1(P, Math.round(gx + ux * k), Math.round(gy + uy * k), BRASS[2]); px1(P, Math.round(gx + ux * k + nx), Math.round(gy + uy * k + ny), BRASS[1]); px1(P, Math.round(gx + ux * k - nx), Math.round(gy + uy * k - ny), BRASS[3]); }
  // The block: 15 wide (across), 11 deep (along), shaded, with a lip at the face.
  const bx = gx + ux * 12, by = gy + uy * 12, hw = 7.5, hd = 5.5;
  const C = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([a, b]) => [bx + nx * a + ux * b, by + ny * a + uy * b]);
  poly(P, C, (x, y) => {
    const a = (x + 0.5 - bx) * nx + (y + 0.5 - by) * ny, b = (x + 0.5 - bx) * ux + (y + 0.5 - by) * uy;
    return tone(IRON, nx * (a / hw) * 0.7 + ux * (b / hd) * 0.4, ny * (a / hw) * 0.7 + uy * (b / hd) * 0.4, 0.7, b > hd - 1.5 ? 1 : 0);
  });
  line(P, C[0][0], C[0][1], C[1][0], C[1][1], IR[3]); // the top edge catching the light
  // A brass plate riveted on the side, with the works' number.
  const pxx = bx - ux, pyy = by - uy, fx0 = bx + ux * (hd - 1), fy0 = by + uy * (hd - 1);
  for (let k = -3; k <= 3; k++) px1(P, Math.round(pxx + nx * k), Math.round(pyy + ny * k), k === -3 || k === 3 ? IR[3] : BRASS[k % 2 ? 2 : 3]);
  for (let k = -6; k <= 6; k++) px1(P, Math.round(fx0 + nx * k), Math.round(fy0 + ny * k), SO[2]); // the lip
  // The face: the Court's mark (a ring with a bar through it) glowing from the press.
  const fx = bx + ux * (hd + 1), fy = by + uy * (hd + 1);
  for (let k = -7; k <= 7; k++) {
    const x = Math.round(fx + nx * k), y = Math.round(fy + ny * k);
    const mark = Math.abs(k) === 5 || Math.abs(k) === 4 || Math.abs(k) <= 1;
    if (heat && mark) hot(P, x, y, heat > 1 ? FI[4] : FI[3]);
    else px1(P, x, y, mark ? FI[0] : SO[1]);
  }
}

/* ---------- Cousin Stamp ---------- */
/** Canvas: room above for the stamp overhead, in front for the slam. */
const ST = { W: 120, H: 116, ox: 4, oy: 14 };
const CX = 46, BASE = 92;
/** o: sx, by, feet [far, near] lift, pose 'rest' | 'up' | 'slam', puff (steam 0-2), swing (-1..1), shout. */
function clerk(P, o = {}) {
  const sx = o.sx ?? 0, by = o.by ?? 0, [lf, rf] = o.feet ?? [0, 0], pose = o.pose ?? 'rest', puff = o.puff ?? 1, swing = o.swing ?? 0;
  const lean = pose === 'up' ? -2 : pose === 'slam' ? 3 : 0;
  const bx = CX + sx, ty = by;

  // The two stacks on his back, behind everything: short iron chimneys, steam puffing.
  for (const [dx, h, k] of [[-14, 14, 0], [-7, 18, 1]]) {
    const x = bx + dx + lean, y = 34 + ty;
    post(P, x - 2, y - h, x + 2, y, IRON, 0);
    P.r(x - 3, y - h - 1, 7, 2, IR[3]); P.r(x - 3, y - h, 7, 1, IR[1]);
    steam(P, x - k, y - h - 3, (puff + k) % 3);
    if (puff > 1) steam(P, x - 3 - k, y - h - 8, 0);
  }

  // Boots: square soot leather, brass toecaps.
  const boot = (x, lift, lit) => {
    const y = BASE - lift;
    post(P, x - 5, y - 10, x + 4, y - 2, LEATHER, lit);
    ball(P, x + 2, y - 1, 7.5, 3, LEATHER, lit);
    ball(P, x + 7, y - 1, 2.6, 2.4, BRASS, 1);
    P.r(x - 5, y + 2, 15, 1, SO[0]);
  };
  boot(bx - 9, lf, 0);

  // The far arm (behind): clay, an iron sleeve garter, the ledger clamped under it.
  const shL = [bx - 18 + lean, 44 + ty];
  const handL = pose === 'up' ? [bx - 24 + lean, 56 + ty] : [bx - 22 + lean, 62 + ty + Math.round(swing)];
  limb(P, shL[0], shL[1], handL[0], handL[1], 3.6, CLAY, 0, 8);
  // The ledger: a fat book, soot cover, bone page edges, a brass clasp.
  const lx = handL[0] - 2, ly = handL[1] - 8;
  P.r(lx - 6, ly, 12, 15, LEATHER[2]); P.r(lx - 6, ly, 12, 1, LEATHER[4]); P.r(lx + 5, ly + 1, 1, 13, BONE); P.r(lx + 4, ly + 1, 1, 13, HE[0]);
  P.r(lx - 6, ly + 5, 3, 3, BRASS[2]); px1(P, lx - 6, ly + 5, BRASS[4]);
  ball(P, handL[0], handL[1], 4, 3.6, CLAY, 0);

  // The body: a squat block of clay, broad shoulders, a waistcoat line, the apron over it.
  for (let y = 38 + ty; y <= 80 + ty; y++) {
    const t = (y - 38 - ty) / 42, hw = 19 + Math.round(Math.sin(t * Math.PI) * 3);
    for (let x = bx - hw; x <= bx + hw; x++) {
      const u = (x + 0.5 - bx) / (hw + 0.5);
      px1(P, x, y, tone(CLAY, u, t * 0.8 - 0.5, Math.sqrt(Math.max(0, 1 - u * u)), 0));
    }
  }
  P.r(bx - 19, 38 + ty, 39, 1, CL[3]); // the square top of his shoulders
  // Fired cracks in the clay, faint glow (the press heat gets into him).
  [[-15, 50], [-14, 51], [-14, 52], [16, 70], [17, 71]].forEach(([x, y]) => hot(P, bx + x, y + ty, FI[1]));
  // The apron: soot leather from chest to knee, a bib with a pocket of pens, an iron buckle on each strap.
  poly(P, [[bx - 9 + lean, 46 + ty], [bx + 11 + lean, 46 + ty], [bx + 13, 64 + ty], [bx + 17, 84 + ty], [bx - 15, 84 + ty], [bx - 11, 64 + ty]],
    (x, y) => tone(LEATHER, (x + 0.5 - bx) / 18, (y - 46 - ty) / 38 - 0.3, 0.8, 1));
  for (const s of [-1, 1]) { line(P, bx + s * 8 + lean, 46 + ty, bx + s * 12 + lean, 38 + ty, SO[1]); px1(P, bx + s * 9 + lean, 45 + ty, IR[3]); }
  P.r(bx - 2 + lean, 50 + ty, 8, 5, LEATHER[3]); P.r(bx - 2 + lean, 50 + ty, 8, 1, LEATHER[4]); // the pocket
  line(P, bx + lean, 50 + ty, bx + lean, 46 + ty, BONE); line(P, bx + 2 + lean, 50 + ty, bx + 3 + lean, 47 + ty, FI[0]); line(P, bx + 4 + lean, 50 + ty, bx + 4 + lean, 47 + ty, IR[2]);
  // An inked Court mark on the apron (he stamps himself too).
  for (const [dx, dy] of [[-1, 0], [0, -1], [1, -1], [2, 0], [2, 1], [1, 2], [0, 2], [-1, 1], [0, 0], [1, 0], [1, 1], [0, 1]].slice(0, 8)) px1(P, bx - 5 + dx, 70 + ty + dy, FI[0]);
  line(P, bx - 7, 71 + ty, bx - 1, 71 + ty, FI[0]);

  boot(bx + 9, rf, 1);

  // Head: a flat-topped block of clay, set straight on the shoulders (no neck worth the name).
  const hx = bx + 4 + lean, hy = 28 + ty;
  P.r(hx - 8, hy + 8, 16, 3, SO[3]); // the shadow where his chin sits on his chest
  for (let y = hy - 9; y <= hy + 9; y++) for (let x = hx - 10; x <= hx + 10; x++) {
    const u = (x + 0.5 - hx) / 10.5, v = (y + 0.5 - hy) / 9.5;
    if (Math.abs(u) > 1 || (Math.abs(u) > 0.8 && Math.abs(v) > 0.8)) continue;
    px1(P, x, y, tone(CLAY, u * 0.9, v * 0.6, Math.sqrt(Math.max(0.1, 1 - u * u * 0.8)), 0));
  }
  // The brass eyeshade: a band round his brow and a peak out front.
  P.r(hx - 10, hy - 7, 21, 3, BRASS[2]); P.r(hx - 10, hy - 7, 21, 1, BRASS[4]); P.r(hx - 10, hy - 5, 21, 1, BRASS[1]);
  P.r(hx + 4, hy - 5, 11, 2, BRASS[1]); P.r(hx + 6, hy - 5, 9, 1, BRASS[3]); // the peak (shadow under it)
  P.r(hx - 1, hy - 3, 13, 1, SO[3]);
  // Spectacles: two small iron rings, the eyes behind them dots of press-fire.
  for (const ex of [hx + 3, hx + 9]) {
    P.r(ex - 2, hy - 2, 4, 1, IR[2]); P.r(ex - 2, hy + 1, 4, 1, IR[1]); px1(P, ex - 2, hy - 1, IR[2]); px1(P, ex - 2, hy, IR[1]); px1(P, ex + 1, hy - 1, IR[3]); px1(P, ex + 1, hy, IR[2]);
    hot(P, ex - 1, hy, FI[3]); hot(P, ex, hy - 1, pose === 'rest' ? FI[2] : FI[4]);
  }
  px1(P, hx + 6, hy - 1, IR[3]); // the bridge
  line(P, hx + 1, hy - 1, hx - 6, hy - 3, IR[1]); // the arm back to his ear
  ball(P, hx - 7, hy + 1, 2.2, 3, CLAY, 1); px1(P, hx - 7, hy + 1, CL[0]); // the ear
  // A pen behind the ear.
  line(P, hx - 9, hy - 3, hx - 4, hy - 4, BONE); px1(P, hx - 9, hy - 3, FI[0]);
  // The nose (a square nub) and the mouth: pursed, or open on "next".
  P.r(hx + 10, hy + 1, 2, 3, CL[2]); px1(P, hx + 11, hy + 3, CL[0]);
  if (o.shout) { P.r(hx + 4, hy + 5, 6, 3, SO[0]); hot(P, hx + 6, hy + 6, FI[2]); P.r(hx + 4, hy + 5, 6, 1, BONE); }
  else { P.r(hx + 5, hy + 6, 5, 1, SO[1]); px1(P, hx + 4, hy + 5, CL[0]); }
  // Jowls: a darker band along the jaw, a fired crack on the cheek.
  P.r(hx - 4, hy + 9, 14, 1, CL[0]); hot(P, hx - 2, hy + 3, FI[1]); hot(P, hx - 2, hy + 4, FI[0]);

  // The near arm and the stamp.
  const shR = [bx + 17 + lean, 44 + ty];
  let hand, ang;
  if (pose === 'up') { hand = [shR[0] + 12, shR[1] - 22]; ang = -Math.PI * 0.62; } // hauled up and out in front, the face up
  else if (pose === 'slam') { hand = [shR[0] + 16, shR[1] + 18]; ang = Math.PI * 0.5; }
  else { hand = [shR[0] + 7, shR[1] + 12 + Math.round(swing)]; ang = Math.PI * 0.5; } // hanging at his side, face down
  if (pose === 'up') stamp(P, hand[0], hand[1], ang, 2);
  ball(P, shR[0], shR[1] + 1, 6, 5, CLAY, 1); // the shoulder
  limb(P, shR[0], shR[1], hand[0], hand[1], 3.6, CLAY, 1, 10);
  // The sleeve garter (an iron band round the upper arm).
  const gx = Math.round(shR[0] + (hand[0] - shR[0]) * 0.3), gy = Math.round(shR[1] + (hand[1] - shR[1]) * 0.3);
  P.r(gx - 4, gy, 9, 2, IR[1]); P.r(gx - 4, gy, 9, 1, IR[3]);
  if (pose !== 'up') stamp(P, hand[0], hand[1], ang, pose === 'slam' ? 2 : 0);
  ball(P, hand[0], hand[1], 4.6, 4.2, CLAY, 1); // the fist on the handle
  px1(P, hand[0] + 1, hand[1] - 2, BONE);
  if (pose === 'slam') {
    // The mark struck on the floor: a burning ring round the stamp's foot, dust thrown out and speed lines above.
    const fx = hand[0], fy = hand[1] + 19;
    for (let a = 0; a < Math.PI * 2; a += 0.12) {
      const x = Math.round(fx + Math.cos(a) * 13), y = Math.round(fy + Math.sin(a) * 3.5);
      if (Math.sin(a) > -0.2) hot(P, x, y, (Math.round(a * 8) % 3) ? FI[3] : FI[4]);
    }
    [[-16, -2], [-18, -5], [16, -3], [18, -6], [-12, -6], [13, -8]].forEach(([dx, dy], i) => px1(P, fx + dx, fy + dy, i % 2 ? SO[4] : IR[3]));
    for (const dx of [-11, 11]) for (let k = 0; k < 6; k++) px1(P, fx + dx, fy - 22 - k * 2, BONE);
  }
}

let _sets = null;
/** Pixel sets for Cousin Stamp, keyed by his 2D texture key (renderer.ts PIX). */
export function stampSets() {
  if (_sets) return _sets;
  const make = (o) => lazy(() => { const P = new Pix(ST.W, ST.H, ST.ox, ST.oy); clerk(P, o); return finalize(P, false); });
  const m = {};
  // A clipped march: one boot up, the body dips, the stamp swings, the stacks puff in turn.
  [0, 1, 2, 3].forEach((k) => {
    m[k] = make({ sx: [0, 1, 0, -1][k], by: [0, 1, 0, 1][k], feet: k === 1 ? [3, 0] : k === 3 ? [0, 3] : [0, 0], swing: [0, 1, 0, -1][k], puff: k % 3 });
  });
  // Stamp winding up: the stamp hauled over his head, its mark white-hot, "next".
  m.wind = make({ pose: 'up', by: -1, puff: 2, shout: true });
  // The cast going off: the stamp slammed down in front of him, the mark struck in fire on the floor.
  m.atk = make({ pose: 'slam', by: 1, feet: [0, 1], puff: 2, shout: true, swing: 1 });
  _sets = { oskel: m };
  return _sets;
}
