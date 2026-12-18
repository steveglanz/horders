// style: palette-only
// @ts-nocheck
/**
 * The Ashvents' boss, Cousin Fork (id `ysmeret`), as pixel art (HD-2D, 30 Nov; docs/art/hd2d-direction.md: "bosses at
 * 96-128 px"). On the heroes' texel like every pixel foe (foes48.ts FOE_PX). Kept in its own file so boss passes running
 * side by side don't edit one list; the renderer merges forkSets() into its PIX.
 *
 * world.md: "A forked flame who argues with herself and splits the room in two. Two voices that finish each other's
 * lines." So she is a slim Court cousin of charred clay whose neck forks in two, each branch burning as its own flame
 * with its own little clay face, and the two faces argue: the far one white-gold and haughty, the near one deep red and
 * turned back to snap at her. A glowing seam runs down her whole body where she is about to split (stage 2 makes her two
 * flames). Her skirt is a fumarole: a cone of charred clay crusted with ash at the hem, vents in it breathing fire. In her
 * near hand a long iron toasting fork stolen from Wick (Bellow Slam is it slammed down on the tank); her far palm holds
 * a pile of embers (Scatter Embers).
 *
 * Contrast (the Ashvents floor is pale ash, renderer.ts THEMES.ashvents tile): her body is dark charred clay so it never
 * sinks into the floor, and the flames are the bright shapes above it. The old 2D sheet was two bright flames on that
 * floor with nothing dark under them.
 *
 * Frames (face right; the renderer flips): walk 0-3 (a glide: hem ripple, flames licking, the fork bobbing), `wind`
 * (through Bellow Slam and Scatter Embers: the fork hauled up overhead, both flames flaring tall and facing forward,
 * the ember palm white-hot) and `atk` (the cast going off: the fork slammed down in front, embers bursting off the tines
 * and flung from the far hand).
 *
 * Batch 15 step 6 (18 Dec 2026): these drawn frames are what the 3D view shows again. From 01 Dec a free sprite pack's
 * snake-woman (FORK_KIT) was laid over them; she broke the material rule (polish.md P2), so it is off (docs/art/fork-clay).
 *
 * Every colour comes from style.ts (MASTER and the places' ACCENTS), so this file is palette-only.
 */
import { MASTER, ACCENTS } from '../style';
import { Pix, finalize, lazy, ball, px1, tone } from './art';
import { poly, line } from './foes48';
import { KIT_NO_RIM } from './kit';

const { soot: SO, clay: CL, fire: FI, hearth: HE, iron: IR } = MASTER;
const [ASH] = ACCENTS.kiln;
const BONE = HE[1];
/** Charred Court clay: soot to a scorched terracotta (dark on purpose, the floor is pale ash). */
const CHAR = [SO[1], SO[2], SO[3], SO[4], CL[0], CL[1]];
/** Her faces: fired clay, lit from inside. */
const FACE = [SO[3], CL[0], CL[1], CL[2], CL[3]];
/** The far flame: white-gold (core to rim). */
const GOLD = [FI[4], BONE, FI[3], FI[2]];
/** The near flame: deep red (core to rim). */
const RED = [FI[3], FI[2], FI[1], FI[0]];
/** Wick's iron (the fork). */
const IRON = [SO[1], IR[0], IR[1], IR[2], IR[3]];

/** A glowing pixel (on the glow mask, so it blooms). */
const hot = (P, x, y, c = FI[3]) => px1(P, x, y, c, 1);
/** A run of shaded balls from (sx, sy) to (ex, ey): an arm. */
function limb(P, sx, sy, ex, ey, r, ramp, lift = 0, steps = 8) {
  for (let i = 0; i <= steps; i++) ball(P, Math.round(sx + (ex - sx) * i / steps), Math.round(sy + (ey - sy) * i / steps), r, r, ramp, lift);
}

/**
 * A flame tongue standing on (bx, by): `w` half-width at its widest, `h` tall, its tip drifting `lean` px sideways.
 * `ramp` runs core to rim. `ph` moves the waver (the walk cycle licks it). All on the glow mask.
 */
function flame(P, bx, by, w, h, lean, ramp, ph = 0) {
  for (let y = Math.floor(by - h); y <= by; y++) {
    const t = (by - y) / h; // 0 at the base, 1 at the tip
    if (t < 0 || t > 1) continue;
    const c = bx + lean * t * t + Math.sin(t * 7 + ph) * 1.4 * t;
    const hw = w * Math.pow(1 - t, 0.75) * Math.min(1, (t + 0.1) / 0.3);
    for (let x = Math.floor(c - hw); x <= Math.ceil(c + hw); x++) {
      const d = Math.abs(x + 0.5 - c) / Math.max(0.6, hw);
      if (d > 1) continue;
      const k = d < 0.3 && t < 0.75 ? 0 : d < 0.55 ? 1 : d < 0.8 ? 2 : 3;
      hot(P, x, y, ramp[Math.min(ramp.length - 1, k + (t > 0.85 ? 1 : 0))]);
    }
  }
}

/**
 * The toasting fork: a haft from the grip (gx, gy) out along `angle` (radians, 0 = right, y down), `back` px behind the
 * hand, to a crossbar and two long tines. `heat` reddens the tines (0-2).
 */
function fork(P, gx, gy, angle, back, len, heat) {
  const ux = Math.cos(angle), uy = Math.sin(angle), nx = -uy, ny = ux;
  const bx = gx - ux * back, by = gy - uy * back, tx = gx + ux * len, ty = gy + uy * len;
  line(P, bx, by, tx, ty, IR[2]); line(P, bx + nx, by + ny, tx + nx, ty + ny, IR[1]);
  px1(P, Math.round(bx), Math.round(by), IR[3]); px1(P, Math.round(bx - ux), Math.round(by - uy), IR[2]); // a ring at the butt
  // A turned brass collar under the crossbar.
  for (const k of [len - 3, len - 2]) px1(P, Math.round(gx + ux * k), Math.round(gy + uy * k), HE[0]);
  // The crossbar and two tines, 4 px apart, tips sharpened (and hot from the vents).
  line(P, tx - nx * 3, ty - ny * 3, tx + nx * 3, ty + ny * 3, IR[3]);
  for (const s of [-3, 3]) {
    const x0 = tx + nx * s, y0 = ty + ny * s, x1 = x0 + ux * 12, y1 = y0 + uy * 12;
    line(P, x0, y0, x1, y1, IR[3]); line(P, x0 + nx * Math.sign(s) * 0.6, y0 + ny * Math.sign(s) * 0.6, x1, y1, IR[1]);
    if (heat) for (let k = 7; k <= 12; k++) hot(P, Math.round(x0 + ux * k), Math.round(y0 + uy * k), k > 10 ? FI[heat > 1 ? 4 : 3] : FI[2]);
    else px1(P, Math.round(x1), Math.round(y1), BONE);
  }
}

/**
 * A clay face in a flame: a small rounded mask at (cx, cy), looking `dir` (1 right, -1 left), mouth 0 shut, 1 snapping,
 * 2 wide. `ramp` colours the fire in its eyes and mouth.
 */
function mask(P, cx, cy, dir, mouth, ramp) {
  ball(P, cx, cy, 5.4, 6.4, FACE, 1);
  // A pinched brow line (she is cross with herself), eyes as slits of her fire, a sharp nose, the mouth.
  const ex = cx + dir * 1.5;
  P.r(Math.round(ex - 3), cy - 3, 2, 1, SO[2]); P.r(Math.round(ex + 1), cy - 3, 2, 1, SO[2]);
  px1(P, Math.round(ex - 3 + (dir > 0 ? 1 : 0)), cy - 4, SO[2]); px1(P, Math.round(ex + 2 - (dir > 0 ? 0 : 1)), cy - 4, SO[2]);
  hot(P, Math.round(ex - 3), cy - 2, ramp[0]); hot(P, Math.round(ex - 2), cy - 2, ramp[1]);
  hot(P, Math.round(ex + 1), cy - 2, ramp[1]); hot(P, Math.round(ex + 2), cy - 2, ramp[0]);
  px1(P, Math.round(cx + dir * 5), cy, CL[1]); px1(P, Math.round(cx + dir * 5), cy - 1, CL[2]); // the nose, in profile
  const mx = Math.round(cx + dir * 2);
  if (mouth === 2) { P.r(mx - 2, cy + 2, 4, 3, SO[0]); hot(P, mx - 1, cy + 3, ramp[0]); hot(P, mx, cy + 3, ramp[1]); }
  else if (mouth === 1) { P.r(mx - 2, cy + 3, 4, 2, SO[0]); hot(P, mx - 1 + (dir > 0 ? 1 : 0), cy + 3, ramp[1]); px1(P, mx - 2, cy + 2, BONE); px1(P, mx + 1, cy + 2, BONE); }
  else { P.r(mx - 2, cy + 3, 4, 1, SO[0]); px1(P, mx + (dir > 0 ? 2 : -3), cy + 2, SO[1]); }
  // Fired cracks on the cheek, glowing.
  hot(P, Math.round(cx - dir * 3), cy + 1, ramp[2]); hot(P, Math.round(cx - dir * 3), cy + 2, ramp[3]);
}

/* ---------- Cousin Fork ---------- */
/** Canvas: room above for the flames and the fork overhead, in front for the slam. */
const FK = { W: 116, H: 126, ox: 4, oy: 12 };
const CX = 46, BASE = 106;
/**
 * o: sx (sway), by (bob), ph (flame waver), pose 'rest' | 'up' | 'slam', tall (flame flare 0-2), hem (hem ripple -1..1),
 * argue (heads face each other) and mouths [far, near].
 */
function cousin(P, o = {}) {
  const sx = o.sx ?? 0, by = o.by ?? 0, ph = o.ph ?? 0, pose = o.pose ?? 'rest', tall = o.tall ?? 0, hem = o.hem ?? 0;
  const lean = pose === 'up' ? -2 : pose === 'slam' ? 3 : 0;
  const bx = CX + sx, ty = by;

  // The fumarole skirt: a cone of charred clay, wide at the hem, ash-crusted, its vents breathing fire.
  const top = 66 + ty, hemY = BASE;
  poly(P, [[bx - 9, top], [bx + 9, top], [bx + 24 + hem, hemY - 3], [bx + 22 + hem, hemY], [bx - 22 - hem, hemY], [bx - 25 - hem, hemY - 3]],
    (x, y) => {
      const t = (y - top) / (hemY - top), hw = 9 + 15 * t, u = (x + 0.5 - bx) / hw;
      return tone(CHAR, u, 0.1, Math.sqrt(Math.max(0, 1 - u * u)), (x * 3 + y * 5) % 13 === 0 ? 1 : 0);
    });
  // Ash crust round the hem (the Kiln's ash grey, kept to a lumpy band so the floor doesn't swallow the cone).
  for (let x = bx - 24 - hem; x <= bx + 24 + hem; x++) {
    const h = 2 + Math.round(1.5 + Math.sin(x * 1.3) * 1.2 + ((x * 7) % 5 === 0 ? 1 : 0));
    for (let k = 0; k < h; k++) px1(P, x, hemY - 3 - k + (Math.abs(x - bx) > 22 ? 1 : 0), k === h - 1 ? ASH : k === 0 ? SO[3] : SO[4]);
  }
  P.r(bx - 22 - hem, hemY, 45 + hem * 2, 1, SO[1]);
  // Vents in the cone: three cracked mouths, each with a lick of flame.
  [[-11, 92, 0], [8, 88, 1], [16, 98, 2]].forEach(([dx, vy, k]) => {
    const x = bx + dx, y = vy + Math.round(ty * 0.5);
    P.r(x - 2, y, 5, 2, SO[0]); hot(P, x - 1, y, FI[2]); hot(P, x, y, FI[3 + (k === 1 && tall ? 1 : 0)]); hot(P, x + 1, y, FI[2]);
    hot(P, x + (k % 2 ? 1 : -1), y - 1, FI[2]); if (tall || (k + Math.round(ph)) % 2) hot(P, x, y - 2, FI[1]);
    hot(P, x - 3, y + 2, FI[1]); hot(P, x + 3, y + 3, FI[1]); // cracks running off it
  });
  // Seams of the coil-built cone.
  for (const dy of [74, 82]) for (let x = bx - 20; x <= bx + 20; x += 1) {
    const t = (dy + ty - top) / (hemY - top), hw = 9 + 15 * t;
    if (Math.abs(x - bx) < hw - 1 && (x + dy) % 3) px1(P, x, dy + ty, SO[1]);
  }

  // The far arm (behind): slim charred clay, palm up, a pile of embers in it (Scatter Embers).
  const shL = [bx - 9 + lean, 48 + ty];
  const handL = pose === 'up' ? [bx - 22 + lean, 40 + ty] : pose === 'slam' ? [bx - 24, 54 + ty] : [bx - 20 + lean, 60 + ty + Math.round(hem)];
  limb(P, shL[0], shL[1], handL[0], handL[1], 3, CHAR, 1, 7);
  ball(P, handL[0], handL[1], 4, 2.6, CHAR, 1);
  const eh = pose === 'up' ? 2 : pose === 'slam' ? 0 : 1;
  [[-2, -2], [0, -3], [2, -2], [-1, -4], [1, -4], [0, -5]].slice(0, 3 + eh * 2).forEach(([dx, dy], i) => hot(P, handL[0] + dx, handL[1] + dy, i % 3 === 1 ? FI[4] : FI[3]));
  if (pose === 'slam') [[-6, -10], [-11, -6], [-3, -14], [-14, -12], [-9, -17], [-17, -4]].forEach(([dx, dy], i) => hot(P, handL[0] + dx, handL[1] + dy, i % 2 ? FI[2] : FI[4])); // flung

  // The bodice: slim charred clay, a tight waist going into the cone, the split seam down the middle.
  ball(P, bx, 56 + ty, 10, 13, CHAR, 1);
  ball(P, bx, 67 + ty, 9, 4, CHAR, 0);
  // A sash of iron rings at the waist (Wick's curtain rings, threaded on a wire).
  for (let x = bx - 9; x <= bx + 9; x += 3) { px1(P, x, 68 + ty, IR[3]); px1(P, x + 1, 69 + ty, IR[1]); }
  // The seam: a crack from her collar to her hem, glowing, where she will split in two.
  for (let y = 44 + ty; y <= hemY - 4; y++) {
    const x = bx + Math.round(Math.sin(y * 0.55) * 0.8);
    hot(P, x, y, y < 64 + ty ? FI[3] : FI[2]);
    if (y % 6 === 0) hot(P, x + (y % 12 ? 1 : -1), y, FI[1]);
  }
  // Shoulders: two knobs of clay, a collar of ash.
  ball(P, bx - 7 + lean, 46 + ty, 4.4, 3.4, CHAR, 1); ball(P, bx + 7 + lean, 46 + ty, 4.4, 3.4, CHAR, 2);

  // The forked neck: one clay stalk that splits into two, each carrying a flame and a face.
  const nx0 = bx + lean, ny0 = 44 + ty;
  const far = [bx - 9 + lean + (pose === 'up' ? -1 : 0), 26 + ty], near = [bx + 9 + lean + (pose === 'slam' ? 2 : 0), 27 + ty];
  limb(P, nx0, ny0, nx0, ny0 - 5, 3, CHAR, 1, 3);
  limb(P, nx0, ny0 - 5, far[0], far[1] + 6, 2.4, CHAR, 1, 6);
  limb(P, nx0, ny0 - 5, near[0], near[1] + 6, 2.4, CHAR, 2, 6);
  // The flames, far first. Arguing, each leans away from the other; in a cast they both stand tall and lean forward.
  const argue = o.argue ?? pose === 'rest';
  const fh = 26 + tall * 6, w = 8 + tall;
  flame(P, far[0], far[1] + 5, w, fh, argue ? -6 : 3, GOLD, ph);
  flame(P, far[0] - 5, far[1] + 6, 4, fh * 0.55, -6, GOLD, ph + 2); // a side tongue
  flame(P, near[0], near[1] + 5, w + 1, fh + 2, argue ? 5 : 4, RED, ph + 3);
  flame(P, near[0] + 6, near[1] + 6, 4, fh * 0.5, 7, RED, ph + 1);
  // Their faces: the far one looks ahead with her nose up, the near one turned back to snap at her.
  const [mf, mn] = o.mouths ?? [0, 1];
  mask(P, far[0], far[1], argue ? 1 : 1, mf, GOLD);
  mask(P, near[0], near[1], argue ? -1 : 1, mn, RED);
  // Sparks thrown off the two tips.
  [[far[0] - 7, far[1] - fh + 6], [near[0] + 8, near[1] - fh + 4], [far[0] + 2, far[1] - fh + 2]].forEach(([x, y], i) => {
    if (i < 2 + tall) hot(P, Math.round(x + Math.sin(ph + i) * 2), Math.round(y), i === 1 ? FI[2] : FI[3]);
  });

  // The near arm and the toasting fork.
  const shR = [bx + 8 + lean, 48 + ty];
  let hand, ang, back, len = 34;
  if (pose === 'up') { hand = [shR[0] + 15, shR[1] - 10]; ang = -Math.PI * 0.36; back = 10; len = 26; } // hauled up and out past her near face
  else if (pose === 'slam') { hand = [shR[0] + 14, shR[1] + 12]; ang = Math.PI * 0.22; back = 10; len = 30; }
  else { hand = [shR[0] + 10, shR[1] + 12 + Math.round(hem)]; ang = -Math.PI * 0.42; back = 22; len = 26; } // held upright like a staff
  if (pose === 'slam') {
    // The slam's arc behind the tines, then the tines' burst of embers on the floor in front.
    for (let a = -0.95; a < 0.3; a += 0.04) {
      const r = len + 4, x = hand[0] - 4 + Math.cos(a) * r * 0.7, y = hand[1] + Math.sin(a) * r * 0.9;
      px1(P, Math.round(x), Math.round(y), a > -0.5 ? BONE : FI[2], a > -0.5 ? 1 : 0);
    }
  }
  fork(P, hand[0], hand[1], ang, back, len, pose === 'rest' ? 0 : pose === 'up' ? 1 : 2);
  limb(P, shR[0], shR[1], hand[0], hand[1], 2.8, CHAR, 2, 8);
  ball(P, hand[0], hand[1], 3.4, 3.2, CHAR, 2);
  px1(P, hand[0] + 1, hand[1] - 2, CL[1]);
  if (pose === 'slam') {
    const ux = Math.cos(ang), uy = Math.sin(ang), tx = hand[0] + ux * (len + 12), tyy = hand[1] + uy * (len + 12);
    [[0, 0], [3, -3], [-3, -2], [6, -6], [-5, -6], [1, -9], [8, -1], [-8, 0], [4, -12], [-2, -14]].forEach(([dx, dy], i) => hot(P, Math.round(tx + dx), Math.round(tyy + dy), i < 3 ? FI[4] : i % 2 ? FI[3] : FI[2]));
  }
}

let _sets = null;
/** Pixel sets for Cousin Fork, keyed by her 2D texture key (renderer.ts PIX). Both halves after her split use it. */
export function forkSets() {
  if (_sets) return _sets;
  const make = (o) => lazy(() => { const P = new Pix(FK.W, FK.H, FK.ox, FK.oy); cousin(P, o); return finalize(P, false); });
  const m = {};
  // A glide: the hem ripples, the flames lick, the two faces bicker (mouths take turns).
  [0, 1, 2, 3].forEach((k) => {
    m[k] = make({ sx: [0, 1, 0, -1][k], by: [0, 1, 0, 1][k], ph: k * 1.6, hem: [0, 1, 0, -1][k], mouths: [[0, 1], [1, 0], [0, 2], [1, 0]][k] });
  });
  // Bellow Slam / Scatter Embers winding up: the fork hauled overhead, both flames tall and facing forward, both shouting.
  m.wind = make({ pose: 'up', tall: 2, by: -1, ph: 0.8, argue: false, mouths: [2, 2] });
  // The cast going off: the fork slammed down in front, embers off the tines and flung from her palm.
  m.atk = make({ pose: 'slam', tall: 1, by: 1, ph: 2.4, argue: false, mouths: [1, 2], hem: 1 });
  // Batch 15 step 6 (polish.md P2): the free snake-woman sprite (FORK_KIT, tools/kit/kitbosses.py) no longer covers
  // these frames; she is the charred-clay Court cousin drawn here. Hit and idle frames come from framefill.ts. No glow
  // rim, as the sprite had (KIT_NO_RIM: a glow edge turned her pale pink on the Ashvents' green floor).
  KIT_NO_RIM.add('ysmeret');
  _sets = { ysmeret: m };
  return _sets;
}
