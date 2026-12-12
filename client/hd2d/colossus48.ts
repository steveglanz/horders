// style: palette-only
// @ts-nocheck
/**
 * The Smeltery raid's boss, the Colossus (id `colossus`, texture keys `colossusRaid` and, in Meltdown, `colossusMelt`),
 * as pixel art (HD-2D, 30 Nov; docs/art/hd2d-direction.md). On the heroes' texel like every pixel foe (foes48.ts
 * FOE_PX). Kept in its own file so boss passes running side by side don't edit one list; the renderer merges
 * colossusSets() into its PIX.
 *
 * world.md: "Not family: the Kiln Mother's largest firing, a clay giant with a plated front. Doesn't talk. It groans
 * like a cooling kiln." The Smeltery: "Where the Colossus was fired and still stands. Hit its back, not its plates."
 * So a hulking giant of coil-built clay, scorched dark by its firing, with fired cracks still glowing in it. A small
 * head shaped like a beehive kiln sunk between boulder shoulders, one furnace slit for an eye under a brick arch and a
 * molten slot of a mouth; a chimney vent on each shoulder breathing flame. Arms longer than its legs, fists dragging.
 * Its FRONT (the side it faces) wears a great slab of riveted dark iron, the plate; its BACK carries an open furnace
 * hatch, white-hot behind a grate, the place to hit.
 *
 * Size (Octopath comparison, visuals/octopath-compare: bosses there stand 3-4x hero height, ours ~1.7-2.3x): he is the
 * largest firing, so he is drawn on a bigger canvas at the same texel, about 2.8x a hero's height (a hero figure is
 * ~48 px; he is ~134 px from crown to sole). Sprite only: the sim's radius, feet ring and hit box are unchanged.
 *
 * Contrast (the Smeltery floor is cool blue-grey cast iron, renderer.ts THEMES.smeltery tile): his clay is warm, his
 * shadows soot, his plate near-black iron with polished edges, so he reads by hue and by a dark silhouette; the hatch,
 * cracks, eye and vents are the hot accents.
 *
 * Frames (face right = his front; the renderer flips him by his sim facing): walk 0-3 (a heavy stomp: one leg lifts,
 * the body drops on the step, the arms swing, the vents flicker), `wind` (a blow or Slag Sweep winding up: both fists
 * hauled up over his head, leaning back, the eye and vents blazing) and `atk` (the blow landing: both fists slammed
 * into the floor in front of him, molten cracks running out, shards flying). `colossusMelt` is the same set in
 * Meltdown: the plate split and glowing through, more cracks alight, slag running off him.
 *
 * Every colour comes from style.ts (MASTER), so this file is palette-only.
 */
import { MASTER } from '../style';
import { Pix, finalize, lazy, ball, px1, tone } from './art';
import { poly, line } from './foes48';
import { kitAll, KIT_FOE_K, KIT_NO_RIM } from './kit';
import { COLOSSUS_KIT, COLOSSUS_MELT_KIT } from './kitbosses';

const { soot: SO, clay: CL, fire: FI, hearth: HE, iron: IR } = MASTER;
/** His clay, scorched by the firing: soot in the shadows, terracotta in the light, biscuit on the top edges. */
const CLAY = [SO[1], SO[2], SO[3], CL[0], CL[1], CL[2], CL[3]];
/** The plate: near-black iron to a polished edge. */
const PLATE = [SO[1], SO[2], IR[0], IR[0], IR[1], IR[2]];
/** The plate in Meltdown: heat-reddened. */
const PLATE_HOT = [SO[1], FI[0], SO[3], CL[0], FI[0], FI[1]];
/** Iron fittings (vents, the grate, bands). */
const IRON = [SO[1], IR[0], IR[1], IR[2], IR[3]];
/** Molten, darkest to white-hot (all glowing). */
const MOLTEN = [FI[1], FI[2], FI[3], FI[4]];

/** A glowing pixel (on the glow mask, so it blooms). */
const hot = (P, x, y, c = FI[3]) => px1(P, Math.round(x), Math.round(y), c, 1);
/** A glowing crack along a polyline. */
const crack = (P, pts, c = FI[2]) => { for (let i = 1; i < pts.length; i++) line(P, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], c, 1); };
/** A run of shaded balls from (sx, sy) to (ex, ey): a limb. */
function limb(P, sx, sy, ex, ey, r0, r1, ramp, lift = 0, steps = 10) {
  for (let i = 0; i <= steps; i++) { const k = i / steps; ball(P, sx + (ex - sx) * k, sy + (ey - sy) * k, r0 + (r1 - r0) * k, r0 + (r1 - r0) * k, ramp, lift); }
}
/** A small seeded hash in 0..1. */
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/** A tongue of flame from (x, y) up `h` px, leaning `lean` px at the tip, `w` px wide at the base. */
function flame(P, x, y, h, lean, w) {
  for (let k = 0; k <= h; k++) {
    const t = k / h, half = w * (1 - t) * (1 - t * 0.3), cx = x + lean * t * t;
    for (let dx = -Math.ceil(half); dx <= Math.ceil(half); dx++) {
      if (Math.abs(dx) > half + 0.2) continue;
      const edge = Math.abs(dx) / Math.max(0.6, half);
      hot(P, cx + dx, y - k, t < 0.35 && edge < 0.5 ? MOLTEN[3] : edge < 0.6 && t < 0.7 ? MOLTEN[2] : MOLTEN[1]);
    }
  }
}

/* ---------- The Colossus ---------- */
/** Canvas: room overhead for the fists hauled up, in front for the slam. The sprite stands at 4% from the bottom. */
const CO = { W: 200, H: 184, ox: 0, oy: 0 };
const CX = 100, BASE = 176;

/**
 * o: by (bob, px down), step (-1 back leg up, 1 front leg up, 0 both down), swing (arms -1..1), heave (shoulders, px
 * up), pulse 0-2 (glow), flick 0-3 (flames), pose 'walk' | 'up' | 'slam', melt.
 */
function giant(P, o = {}) {
  const by = o.by ?? 0, step = o.step ?? 0, swing = o.swing ?? 0, heave = o.heave ?? 0, pulse = o.pulse ?? 1, flick = o.flick ?? 0;
  const pose = o.pose ?? 'walk', melt = !!o.melt;
  // The upper body leans back when hauling up and forward on the slam; legs stay planted.
  const lean = pose === 'up' ? -4 : pose === 'slam' ? 7 : 0;
  const drop = pose === 'up' ? -3 : pose === 'slam' ? 6 : 0;
  const bx = CX, ty = by + drop, sh = ty - heave; // sh: shoulder line offset
  const top = 66, waist = 142;
  const SH = { back: [bx - 44 + lean, top + 6 + sh], front: [bx + 44 + lean, top + 6 + sh] };

  // Arm targets per pose: [elbow, fist] for the back (left) and front (right) arms.
  let back, front;
  if (pose === 'up') {
    back = [[bx - 50 + lean, 40 + ty], [bx - 6 + lean, 16 + ty]];
    front = [[bx + 48 + lean, 38 + ty], [bx + 8 + lean, 14 + ty]];
  } else if (pose === 'slam') {
    back = [[bx - 30 + lean, 116 + ty], [bx + 38, BASE - 9]];
    front = [[bx + 62 + lean, 104 + ty], [bx + 64, BASE - 10]];
  } else {
    back = [[bx - 58 - swing * 3, 108 + sh * 0.5], [bx - 62 - swing * 6, BASE - 16 + Math.max(0, swing) * -3]];
    front = [[bx + 58 + swing * 3, 108 + sh * 0.5], [bx + 62 + swing * 6, BASE - 16 + Math.max(0, -swing) * -3]];
  }
  const fistR = 13;
  const fist = (fx, fy, side) => {
    ball(P, fx, fy, fistR, fistR * 0.85, CLAY, 0);
    // Knuckles: three ridges along the fist's front, a fired crack across them.
    for (let k = -1; k <= 1; k++) ball(P, fx + side * 7, fy - 3 + k * 5, 4, 3, CLAY, 1);
    crack(P, [[fx - 6, fy - 6], [fx - 1, fy - 1], [fx - 4, fy + 5]], pulse > 1 ? FI[3] : FI[2]);
    // An iron band round the wrist, where the clay was bound in the firing.
    for (let k = -fistR + 3; k <= fistR - 3; k++) px1(P, Math.round(fx - side * (fistR - 3)) + (k % 2), Math.round(fy + k * 0.6 - 2), k % 3 ? IR[1] : IR[3]);
  };
  const arm = (shp, el, fs, side, lift) => {
    limb(P, shp[0], shp[1], el[0], el[1], 12, 10, CLAY, lift, 10);
    limb(P, el[0], el[1], fs[0], fs[1], 10, 11, CLAY, lift, 10);
    // Coil seams round the forearm.
    for (let k = 1; k < 4; k++) {
      const t = k / 4, x = el[0] + (fs[0] - el[0]) * t, y = el[1] + (fs[1] - el[1]) * t;
      const dx = fs[1] - el[1], dy = -(fs[0] - el[0]), l = Math.hypot(dx, dy) || 1;
      line(P, x - dx / l * 9, y - dy / l * 9, x + dx / l * 9, y + dy / l * 9, SO[2]);
    }
    crack(P, [[shp[0] + side * 2, shp[1] + 10], [el[0] - side * 2, el[1] - 6], [el[0] + side * 3, el[1] + 4]], melt ? FI[3] : FI[1]);
    fist(fs[0], fs[1], side);
  };

  // The back arm first in the walk (it hangs behind his flank); overhead and on the slam both arms come over the body.
  if (pose === 'walk') arm(SH.back, back[0], back[1], -1, -1);

  // Legs: short pillars of stacked coils, wide slab feet. One lifts on the step.
  for (const [lx, side] of [[bx - 18, -1], [bx + 18, 1]]) {
    const up = step === side ? 4 : 0;
    const y0 = waist - 6 + ty, y1 = BASE - up;
    for (let y = Math.round(y0); y <= y1; y++) {
      const ring = ((y - y0) % 7) / 7;
      for (let x = lx - 11; x <= lx + 11; x++) {
        const nx = (x + 0.5 - lx) / 11.5;
        px1(P, x, y, tone(CLAY, nx, (ring - 0.5) * 0.6, Math.sqrt(Math.max(0, 1 - nx * nx)), -1));
      }
    }
    // The foot: a wide flat slab, its toes forward.
    for (let y = y1 - 5; y <= y1; y++) for (let x = lx - 13; x <= lx + 15; x++) {
      const nx = (x + 0.5 - lx - 1) / 14;
      px1(P, x, y, tone(CLAY, nx, y === y1 - 5 ? -0.8 : 0.1, Math.sqrt(Math.max(0, 1 - nx * nx)), y === y1 - 5 ? 1 : 0));
    }
    crack(P, [[lx - 4, y0 + 8], [lx + 1, y0 + 16], [lx - 2, y0 + 24]], melt ? FI[3] : FI[1]);
  }

  // The torso: a great coil-built barrel, broad at the shoulders and narrower at the waist.
  for (let y = top + Math.round(sh); y <= waist + ty; y++) {
    const t = (y - top - sh) / (waist + ty - top - sh);
    const hw = 44 - t * 14 + Math.sin(t * Math.PI) * 3, c0 = bx + lean * (1 - t);
    const ring = ((y - top - Math.round(sh)) % 9) / 9;
    for (let x = Math.floor(c0 - hw); x <= Math.ceil(c0 + hw); x++) {
      const nx = (x + 0.5 - c0) / hw;
      if (Math.abs(nx) > 1) continue;
      // Each coil bulges, so the body reads as rings of clay laid one on another.
      px1(P, x, y, tone(CLAY, nx * 0.95, (ring - 0.45) * 0.6 - 0.1, Math.sqrt(Math.max(0, 1 - nx * nx)), -1));
      // The seam between coils, smeared shut here and there by the potter's thumb.
      if (ring < 0.12 && Math.abs(nx) < 0.97 && hash(Math.floor(x / 6), y) > 0.3) px1(P, x, y, SO[3]);
    }
  }
  // Fired cracks across the body (a few glow; in Meltdown they all do, brighter).
  const torsoCracks = [
    [[bx - 30, 84], [bx - 22, 92], [bx - 26, 101], [bx - 18, 108]],
    [[bx - 8, 118], [bx - 2, 126], [bx - 9, 134]],
    [[bx - 38, 120], [bx - 30, 124], [bx - 33, 132]],
    [[bx + 4, 74], [bx + 1, 82]],
  ];
  torsoCracks.forEach((pts, k) => crack(P, pts.map(([x, y]) => [x + lean * 0.6, y + ty]), melt ? (k % 2 ? MOLTEN[3] : MOLTEN[2]) : k === 1 ? FI[2] : FI[1]));

  // His back (left, as drawn facing right): the furnace hatch, open, white-hot behind an iron grate. Hit here.
  {
    const hx = bx - 33 + lean * 0.7, hy = 88 + ty, hw = 20, hh = 26;
    P.r(hx - 2, hy - 2, hw + 4, hh + 4, SO[1]); // the frame's shadow
    for (let y = 0; y < hh; y++) for (let x = 0; x < hw; x++) {
      const d = Math.hypot((x - hw / 2) / (hw / 2), (y - hh * 0.6) / (hh / 2));
      hot(P, hx + x, hy + y, d < 0.45 ? MOLTEN[3] : d < 0.8 ? MOLTEN[2] : MOLTEN[pulse > 1 ? 2 : 1]);
    }
    // The arched brick top and the grate bars.
    for (let x = -1; x <= hw; x++) { px1(P, hx + x, hy - 1, IR[x % 3 ? 2 : 3]); px1(P, hx + x, hy + hh, IR[1]); }
    for (let y = -1; y <= hh; y++) { px1(P, hx - 1, hy + y, IR[2]); px1(P, hx + hw, hy + y, IR[0]); }
    for (const gx of [5, 10, 15]) for (let y = 0; y < hh; y++) px1(P, hx + gx, hy + y, y % 6 === 0 ? IR[3] : IR[1]);
    // The hatch door, swung open on its hinge to his back.
    poly(P, [[hx - 3, hy - 1], [hx - 11, hy + 3], [hx - 11, hy + hh - 1], [hx - 3, hy + hh + 1]], (x, y) => (x < hx - 9 ? IRON[1] : (y - hy) % 7 === 0 ? IRON[3] : IRON[2]));
    // Heat shimmering out of it.
    for (const [dx, dy] of [[4, -4], [10, -6], [15, -3], [7, -9]]) hot(P, hx + dx + (flick % 2), hy + dy - (flick % 3), FI[2]);
  }

  // His front (right): the plate, a great slab of riveted dark iron over chest and belly. Not here.
  {
    const p0 = [[bx + 4 + lean, 72 + sh], [bx + 41 + lean, 72 + sh], [bx + 33 + lean * 0.2, 138 + ty], [bx + 8 + lean * 0.2, 140 + ty], [bx + 1 + lean * 0.5, 104 + ty]];
    const ramp = melt ? PLATE_HOT : PLATE;
    poly(P, p0, (x, y) => {
      const u = (x - (bx + 4 + lean)) / 37, v = (y - 72 - sh) / 68;
      return tone(ramp, (u - 0.5) * 1.3, -0.2 + v * 0.25, 0.8, 0);
    });
    // A polished top edge and a bright left rim (the light comes from the top left), a dark right edge.
    line(P, p0[0][0], p0[0][1], p0[1][0], p0[1][1], melt ? FI[2] : IR[3], melt ? 1 : 0);
    line(P, p0[0][0], p0[0][1] + 1, p0[4][0], p0[4][1], melt ? FI[1] : IR[2], melt ? 1 : 0);
    line(P, p0[1][0], p0[1][1] + 1, p0[2][0], p0[2][1], SO[1]);
    // Two iron straps across it, and rivets along the straps.
    for (const yy of [92, 118]) {
      const y = yy + ty;
      for (let x = bx + 3 + lean; x <= bx + 39 + lean; x++) { px1(P, x, y, melt ? CL[0] : IR[2]); px1(P, x, y + 1, SO[1]); }
      for (let x = bx + 7 + lean; x <= bx + 37 + lean; x += 7) { px1(P, x, y - 1, HE[1]); px1(P, x, y, IR[3]); }
    }
    for (const [x, y] of [[bx + 8, 77], [bx + 36, 77]]) { px1(P, x + lean, y + sh, HE[1]); px1(P, x + 1 + lean, y + 1 + sh, IR[1]); }
    // Scuffs and dents where blows have glanced off it.
    if (!melt) for (const [x, y] of [[bx + 20, 84], [bx + 28, 104], [bx + 15, 128]]) { line(P, x + lean, y + ty, x + 5 + lean, y + 2 + ty, IR[3]); px1(P, x + lean, y + 1 + ty, SO[1]); }
    // Meltdown: the plate splits and glows through, so front and back no longer matter.
    if (melt) {
      const P1 = [[bx + 24, 72], [bx + 19, 86], [bx + 26, 98], [bx + 16, 112], [bx + 23, 126], [bx + 18, 139]];
      crack(P, P1.map(([x, y]) => [x + lean, y + ty]), MOLTEN[3]);
      crack(P, P1.map(([x, y]) => [x + lean + 1, y + ty]), MOLTEN[2]);
      crack(P, [[bx + 19, 86], [bx + 36, 92]].map(([x, y]) => [x + lean, y + ty]), MOLTEN[2]);
      crack(P, [[bx + 26, 98], [bx + 8, 104]].map(([x, y]) => [x + lean, y + ty]), MOLTEN[2]);
      crack(P, [[bx + 16, 112], [bx + 33, 122]].map(([x, y]) => [x + lean, y + ty]), MOLTEN[1]);
      for (const [x, y] of [[bx + 18, 141], [bx + 22, 144], [bx + 30, 141]]) hot(P, x, y + ty + (flick % 2), MOLTEN[2]);
    }
  }

  // Boulder shoulders, each with a chimney vent breathing flame.
  for (const [s, side] of [[SH.back, -1], [SH.front, 1]]) {
    ball(P, s[0], s[1], 18, 15, CLAY, -1);
    crack(P, [[s[0] - 8, s[1] - 6], [s[0] - 2, s[1] - 2], [s[0] + 5, s[1] - 8]], melt ? MOLTEN[2] : FI[1]);
    // The vent: a short iron chimney on top, its mouth glowing, a flame tongue out of it.
    const vx = s[0] + side * 4, vy = s[1] - 15;
    for (let y = vy; y < vy + 7; y++) for (let x = vx - 4; x <= vx + 4; x++) px1(P, x, y, tone(IRON, (x - vx) / 4.5, 0, 0.6));
    P.r(vx - 5, vy - 1, 11, 2, IR[3]);
    for (let x = vx - 3; x <= vx + 3; x++) hot(P, x, vy, MOLTEN[2]);
    const h = (pose === 'up' ? 18 : pose === 'slam' ? 14 : 9) + pulse * 2 + (flick % 2) * 2 + (melt ? 5 : 0);
    flame(P, vx, vy - 1, h, side * (pose === 'slam' ? -4 : 2) + ((flick % 3) - 1), 3.4);
  }

  // The head: a small beehive kiln sunk between the shoulders, one furnace slit for an eye, a molten slot of a mouth.
  {
    const hx = bx + 6 + lean * 1.2, hy = 52 + sh;
    ball(P, hx, hy, 14, 15, CLAY, 0, (x, y) => y > hy + 9);
    for (let y = hy + 9; y <= hy + 16; y++) for (let x = hx - 14; x <= hx + 14; x++) { // the jaw, square under the dome
      const nx = (x + 0.5 - hx) / 14.5;
      px1(P, x, y, tone(CLAY, nx, 0.3, Math.sqrt(Math.max(0, 1 - nx * nx)), -1));
    }
    // Brick courses round the dome.
    for (const dy of [-8, -2]) for (let x = hx - 12; x <= hx + 12; x++) if (Math.hypot((x - hx) / 14, (dy) / 15) < 0.95) px1(P, x, hy + dy + Math.round(Math.abs(x - hx) * 0.06), SO[2]);
    // A chimney stub on the crown.
    for (let y = hy - 20; y <= hy - 13; y++) for (let x = hx - 3; x <= hx + 3; x++) px1(P, x, y, tone(CLAY, (x - hx) / 3.5, -0.3, 0.7, 0));
    P.r(hx - 4, hy - 21, 9, 2, CL[3]);
    hot(P, hx, hy - 20, MOLTEN[pulse > 1 ? 2 : 1]); hot(P, hx - 1, hy - 20, MOLTEN[1]);
    // The brow: a heavy brick arch, forward over the eye.
    for (let x = hx - 6; x <= hx + 14; x++) { const y = hy - 3 + Math.round(((x - hx - 4) / 10) ** 2 * 2); px1(P, x, y, CL[2]); px1(P, x, y + 1, SO[1]); }
    // The eye: a furnace slit slanting down toward his front, a glare. Wide open when he hauls up or slams.
    const open = pose === 'walk' ? 0 : 1;
    for (let x = hx - 3; x <= hx + 12; x++) {
      const y = hy + Math.round((x - hx) * 0.18);
      hot(P, x, y, x > hx + 2 && x < hx + 9 ? MOLTEN[3] : MOLTEN[2]);
      if (open || pulse > 1) hot(P, x, y + 1, MOLTEN[x > hx + 3 && x < hx + 8 ? 3 : 1]);
    }
    // The mouth: a molten slot, fangs of fired clay biting down over it; agape on the haul and the slam (the groan).
    const my = hy + 11, mh = pose === 'walk' ? 2 : 4;
    for (let y = my; y < my + mh; y++) for (let x = hx - 4; x <= hx + 12; x++) hot(P, x, y, y === my ? MOLTEN[1] : MOLTEN[2]);
    for (let x = hx - 3; x <= hx + 11; x += 3) { px1(P, x, my, HE[1]); px1(P, x, my + 1, CL[3]); px1(P, x + 1, my + mh - 1, HE[1]); }
  }

  // The front arm over the body (always), and the back arm too when they both come over his head or down in front.
  if (pose !== 'walk') arm(SH.back, back[0], back[1], -1, pose === 'up' ? 1 : -1);
  arm(SH.front, front[0], front[1], 1, pose === 'up' ? 1 : 0);

  // The slam: molten cracks run out across the floor from his fists, shards and sparks fly.
  if (pose === 'slam') {
    const gx = bx + 52, gy = BASE;
    for (const [dx, dy] of [[-40, 2], [-22, 4], [24, 3], [40, 1], [10, 6], [-8, 6]]) crack(P, [[gx, gy - 1], [gx + dx * 0.5, gy + dy * 0.5 - 1], [gx + dx, gy + dy - 2]], MOLTEN[2]);
    for (let dx = -14; dx <= 14; dx++) hot(P, gx + dx, gy - 1, Math.abs(dx) < 6 ? MOLTEN[3] : MOLTEN[1]);
    [[-24, -18], [-14, -28], [18, -24], [28, -14], [4, -34], [-30, -8], [34, -6]].forEach(([dx, dy], k) => {
      if (k % 2) hot(P, gx + dx, gy + dy, MOLTEN[3]);
      else { P.r(gx + dx, gy + dy, 3, 2, CL[2]); px1(P, gx + dx, gy + dy, CL[3]); px1(P, gx + dx + 2, gy + dy + 1, SO[2]); }
    });
  }
  // Overhead: embers spitting off his fists and his vents roaring.
  if (pose === 'up') [[-12, -8], [10, -12], [20, -4], [-20, 0]].forEach(([dx, dy]) => hot(P, bx + lean + dx, 14 + ty + dy, FI[3]));
  // Meltdown: slag runs off him and pools under his feet.
  if (melt) {
    for (const [dx, k] of [[-30, 0], [-12, 1], [8, 2], [26, 3]]) {
      const run = 2 + ((k + flick) % 4);
      for (let d = 0; d < run; d++) hot(P, bx + dx + lean * 0.3, waist + ty + 2 + d * 2, d === run - 1 ? MOLTEN[2] : MOLTEN[1]);
    }
    for (let x = bx - 34; x <= bx + 34; x++) if (hash(x, 5) > 0.45) hot(P, x, BASE + 1, FI[1]);
  }
}

let _sets = null;
/** Pixel sets for the Colossus, keyed by his raid texture keys (renderer.ts PIX): colossusRaid and colossusMelt. */
export function colossusSets() {
  if (_sets) return _sets;
  const make = (o) => lazy(() => { const P = new Pix(CO.W, CO.H, CO.ox, CO.oy); giant(P, o); return finalize(P, false); });
  const set = (melt) => {
    const m = {};
    // A heavy stomp: back leg up, down (the body drops), front leg up, down; the arms swing against the legs.
    [0, 1, 2, 3].forEach((k) => {
      m[k] = make({ melt, step: [-1, 0, 1, 0][k], by: [0, 2, 0, 2][k], swing: [1, 0, -1, 0][k], heave: [1, 0, 1, 0][k], pulse: [1, 2, 1, 0][k], flick: k });
    });
    // A blow or Slag Sweep winding up: both fists hauled up overhead, leaning back, eye and vents blazing.
    m.wind = make({ melt, pose: 'up', pulse: 2, flick: 1 });
    // The blow landing: both fists slammed into the floor in front of him, cracks and shards.
    m.atk = make({ melt, pose: 'slam', pulse: 2, flick: 2 });
    return m;
  };
  // Free sprite (tools/kit/kitbosses.py, credits in docs/art/credits.md) over the drawn frames, by key; no glow rim on it.
  _sets = { colossusRaid: kitAll(set(false), COLOSSUS_KIT, KIT_FOE_K), colossusMelt: kitAll(set(true), COLOSSUS_MELT_KIT, KIT_FOE_K) };
  KIT_NO_RIM.add('colossusRaid'); KIT_NO_RIM.add('colossusMelt');
  return _sets;
}
