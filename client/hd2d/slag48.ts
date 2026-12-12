// style: palette-only
// @ts-nocheck
/**
 * The Crucible raid's boss, Grandmother Slag (id `grandmotherSlag`, texture key `slagCroneRaid`), as pixel art (HD-2D,
 * 30 Nov; docs/art/hd2d-direction.md: "bosses at 96-128 px"). On the heroes' texel like every pixel foe (foes48.ts
 * FOE_PX). Kept in its own file so boss passes running side by side don't edit one list; the renderer merges
 * slagSets() into its PIX.
 *
 * world.md: "The matriarch. She hoarded the first fire, before Wick had a name, and she has never let go of anything
 * since. Slow, certain, bored by you." The Crucible is "Grandmother Slag's own pot, the oldest fire in the Hoard. Molten
 * lanes, a ladle." So she is a tall, hunched clay crone whose long skirts have cooled to slag: a wide bell of dark crust
 * plates with molten seams glowing between them, dripping at the hem. A shawl of old soot-dark wool with a fringe, a
 * hump under it. A long clay face, heavy-lidded and bored, a hooked nose, a thin mouth turned down; bone-white hair in a
 * bun stuck through with iron pins, and a crown of cooled slag spikes, their tips still molten. On a chain at her chest
 * the thing she hoarded: the first fire, a white-hot ember in an iron cage. Her near hand leans on the great ladle
 * (her Ladle Pour) like a walking staff, its bowl brimming beside her head; her far hand is a gnarled claw.
 *
 * Contrast (the Crucible floor is rosy slag-stone, renderer.ts THEMES.crucible tile, the same value as the clay's
 * middle steps): her bulk is near-black cooled slag and soot wool, so it stands off the floor as a dark shape; her face,
 * hands and hair are the pale clay and bone steps (never the middle clay, which sinks into that floor); the seams, the
 * ladle's slag and the caged fire are the hot accents.
 *
 * Frames (face right; the renderer flips): walk 0-3 (a slow glide: the hem drags and shifts, the seams pulse, the drips
 * run), `wind` (Ladle Pour's cast bar: the ladle hauled up over her head, brimming and spilling, the claw raised, her
 * eyes open at last) and `atk` (the pour going off: the ladle tipped forward and down, a molten stream to the floor).
 *
 * Every colour comes from style.ts (MASTER), so this file is palette-only.
 */
import { MASTER } from '../style';
import { Pix, finalize, lazy, ball, post, px1, tone } from './art';
import { poly, line } from './foes48';

const { soot: SO, clay: CL, fire: FI, hearth: HE, iron: IR } = MASTER;
const BONE = HE[1];
/** Her face and hands: old fired clay, only the pale steps (the middle ones sink into the Crucible's rosy floor). */
const SKIN = [SO[3], CL[1], CL[2], CL[3], BONE];
/** Cooled slag crust: near-black to a dull iron sheen. */
const CRUST = [SO[0], SO[1], SO[2], IR[0], IR[1]];
/** Her shawl: old soot wool, a little warm. */
const WOOL = [SO[1], SO[2], SO[3], SO[4], CL[0]];
/** Her hair: bone white, greyed in the shadow. */
const HAIR = [IR[1], IR[2], IR[3], BONE, BONE];
/** The ladle's iron. */
const IRON = [SO[1], IR[0], IR[1], IR[2], IR[3]];
/** Molten slag, darkest to white-hot (all glowing). */
const MOLTEN = [FI[1], FI[2], FI[3], FI[4]];

/** A glowing pixel (on the glow mask, so it blooms). */
const hot = (P, x, y, c = FI[3]) => px1(P, x, y, c, 1);
/** A run of shaded balls from (sx, sy) to (ex, ey): an arm, a finger. */
function limb(P, sx, sy, ex, ey, r, ramp, lift = 0, steps = 8) {
  for (let i = 0; i <= steps; i++) ball(P, Math.round(sx + (ex - sx) * i / steps), Math.round(sy + (ey - sy) * i / steps), r, r, ramp, lift);
}
/** A small seeded hash in 0..1. */
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/**
 * The crust cells of her skirts: a jittered grid of seeds; a pixel is on a seam when its two nearest seeds are about as
 * close as each other. Returns 0 for plate, 1 for a seam, and the plate's own seed (for its shade).
 */
function cell(x, y, sz) {
  const gx = Math.floor(x / sz), gy = Math.floor(y / sz);
  let d1 = 1e9, d2 = 1e9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = gx + i, cy = gy + j;
    const sx = (cx + 0.15 + hash(cx, cy) * 0.7) * sz, sy = (cy + 0.15 + hash(cy, cx + 9) * 0.7) * sz;
    const d = (x - sx) ** 2 + (y - sy) ** 2;
    if (d < d1) { d2 = d1; d1 = d; id = hash(cx * 3, cy * 7); } else if (d < d2) d2 = d;
  }
  return { seam: Math.sqrt(d2) - Math.sqrt(d1) < 0.9 ? 1 : 0, id };
}

/**
 * The great ladle: an iron handle from the grip (gx, gy) out along `angle` (radians, 0 = right, y down) `len` px to a
 * deep bowl. `tilt` turns the bowl's mouth: 0 upright (brimming), 1 tipped to pour. `spill` 0-2 drips over the lip.
 * `back` px of handle behind the hand.
 */
function ladle(P, gx, gy, angle, len, back, tilt, spill) {
  const ux = Math.cos(angle), uy = Math.sin(angle), nx = -uy, ny = ux;
  const bx = gx - ux * back, by = gy - uy * back, tx = gx + ux * len, ty = gy + uy * len;
  line(P, bx, by, tx, ty, IR[2]); line(P, bx + nx, by + ny, tx + nx, ty + ny, IR[3]); line(P, bx - nx, by - ny, tx - nx, ty - ny, IR[0]);
  ball(P, bx, by, 1.6, 1.6, IRON, 1); // a knob on the end
  // Iron rings bound round the handle where her hand has worn it.
  for (const k of [-3, 4]) { px1(P, Math.round(gx + ux * k + nx * 2), Math.round(gy + uy * k + ny * 2), IR[3]); px1(P, Math.round(gx + ux * k - nx * 2), Math.round(gy + uy * k - ny * 2), IR[0]); }
  // The bowl: a deep iron cup hung off the handle's end, its mouth turned up (tilt 0) or out (tilt 1).
  const R = 9, cx = tx + ux * 2, cy = ty + uy * 2 + R * 0.5;
  const ma = -Math.PI / 2 + tilt * 2.3; // the mouth's facing (up, then towards her front)
  const mx = Math.cos(ma), my = Math.sin(ma);
  for (let y = Math.floor(cy - R); y <= Math.ceil(cy + R); y++) for (let x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) {
    const dx = (x + 0.5 - cx) / R, dy = (y + 0.5 - cy) / R, d2 = dx * dx + dy * dy;
    if (d2 > 1) continue;
    const along = dx * mx + dy * my; // towards the mouth
    if (along > 0.35) continue; // the open half: the mouth
    px1(P, x, y, tone(IRON, dx, dy, Math.sqrt(1 - d2), 0));
  }
  // The rim (a polished lip) and the slag brimming in it.
  for (let k = -R; k <= R; k++) {
    const x = cx + mx * R * 0.35 + -my * k, y = cy + my * R * 0.35 + mx * k;
    px1(P, Math.round(x), Math.round(y), IR[3]);
    if (Math.abs(k) < R - 1) hot(P, Math.round(x + mx), Math.round(y + my), Math.abs(k) < 3 ? MOLTEN[3] : MOLTEN[Math.abs(k) < 6 ? 2 : 1]);
    if (Math.abs(k) < R - 3 && tilt < 0.5) hot(P, Math.round(x + mx * 2), Math.round(y + my * 2), Math.abs(k) < 2 ? MOLTEN[3] : MOLTEN[2]); // heaped up
  }
  // Drips over the lip, down the bowl's side.
  for (let s = 0; s < spill; s++) {
    const k = s ? -R + 2 : R - 2;
    const x0 = Math.round(cx + mx * R * 0.35 - my * k), y0 = Math.round(cy + my * R * 0.35 + mx * k);
    for (let d = 1; d < 5 + s * 3; d++) hot(P, x0 + (s ? -1 : 1), y0 + d, d < 3 ? MOLTEN[2] : MOLTEN[1]);
  }
  return { cx, cy, R, mx, my };
}

/* ---------- Grandmother Slag ---------- */
/** Canvas: room above for the ladle hauled overhead and the crown, in front for the pour. */
const GS = { W: 140, H: 146, ox: 4, oy: 16 };
const CX = 54, BASE = 122;
/**
 * o: sx (sway), by (bob), hem (hem shift -1..1), pulse 0-2 (seam heat), drip (drip run 0-3), pose 'rest' | 'up' | 'pour',
 * awake (eyes open), lean (head and arms forward, px).
 */
function crone(P, o = {}) {
  const sx = o.sx ?? 0, by = o.by ?? 0, hem = o.hem ?? 0, pulse = o.pulse ?? 1, drip = o.drip ?? 0, pose = o.pose ?? 'rest';
  const lean = (o.lean ?? 0) + (pose === 'up' ? -3 : pose === 'pour' ? 4 : 0);
  const bx = CX + sx, ty = by;

  // The far arm (behind everything): a long clay arm out of the shawl to a gnarled claw.
  const shL = [bx - 10 + lean, 54 + ty];
  const handL = pose === 'up' ? [bx + 6 + lean, 40 + ty] : pose === 'pour' ? [bx + 10 + lean, 64 + ty] : [bx - 4 + lean, 74 + ty];
  limb(P, shL[0], shL[1], handL[0], handL[1], 3, SKIN, -1, 6);
  for (const [dx, dy] of [[3, -4], [5, -1], [4, 3], [-1, -5]]) line(P, handL[0], handL[1], handL[0] + dx, handL[1] + dy, SKIN[1]); // long fingers
  for (const [dx, dy] of [[3, -4], [5, -1], [4, 3]]) px1(P, handL[0] + dx, handL[1] + dy, SO[1]); // dark nails
  ball(P, handL[0], handL[1], 2.6, 2.4, SKIN, 0);

  // The skirts: a wide bell of cooled slag crust from the hips to the floor, the hem dragging in a ragged line.
  const top = 60 + ty, hemY = BASE;
  const hw = (y) => { const t = (y - top) / (hemY - top); return 9 + t * 22 + t * t * 6; };
  for (let y = top; y <= hemY + 2; y++) {
    const w = hw(Math.min(y, hemY)), c0 = bx - 2 + (y - top) * 0.08 * hem;
    for (let x = Math.floor(c0 - w); x <= Math.ceil(c0 + w); x++) {
      const u = (x + 0.5 - c0) / w;
      if (Math.abs(u) > 1) continue;
      // The ragged hem: crust plates broken off unevenly.
      const rag = hemY - 2 + Math.round(hash(x, 3) * 4 + Math.sin(x * 0.7 + hem * 2) * 1.2);
      if (y > rag) continue;
      const { seam, id } = cell(x + hem * 2, y * 1.3, 12);
      // Most seams have cooled dark; the lower skirt (nearest the pot's heat) and a few runs still glow.
      const live = seam && (hash(Math.floor(x / 5), Math.floor(y / 5)) < 0.22 + (y - top) / (hemY - top) * 0.45 + (pulse - 1) * 0.12);
      if (live) hot(P, x, y, MOLTEN[y > hemY - 12 && pulse > 0 ? 1 : 0]);
      else if (seam) px1(P, x, y, SO[0]); else px1(P, x, y, tone(CRUST, u * 0.9, -0.2 + (id - 0.5) * 0.9, Math.sqrt(1 - u * u), id > 0.75 ? 1 : 0));
    }
  }
  // Molten drips off the hem onto the floor, a little pool glowing under them.
  [[-24, 0], [-9, 1], [6, 2], [21, 3]].forEach(([dx, k]) => {
    const x = bx - 2 + dx + Math.round(hem), run = 1 + ((k + drip) % 4);
    for (let d = 0; d < run; d++) hot(P, x, hemY - 1 + d, d === run - 1 ? MOLTEN[2] : MOLTEN[1]);
  });
  for (let x = bx - 30; x <= bx + 26; x += 1) if (hash(x, 11) > 0.55) hot(P, x, hemY + 3, FI[1]);
  // A belt of iron links at her hips, a ring of old keys on it (she never let go of anything).
  for (let x = bx - 11; x <= bx + 9; x += 2) { px1(P, x, top + 1, IR[2]); px1(P, x + 1, top + 2, IR[3]); }
  for (const [dx, dy] of [[-6, 4], [-4, 6], [-7, 7]]) { line(P, bx + dx, top + 3, bx + dx + 1, top + 3 + dy, HE[0]); px1(P, bx + dx + 1, top + 3 + dy, CL[3]); }

  // The hump and shoulders under the shawl.
  ball(P, bx - 7 + lean * 0.3, 47 + ty, 11, 10, WOOL, 0);
  ball(P, bx + 2 + lean * 0.6, 53 + ty, 14, 9, WOOL, 0);
  // The shawl's fringe hanging over her hips, swaying with the hem.
  for (let x = bx - 18; x <= bx + 15; x += 2) {
    const yy = 60 + ty + Math.round(Math.sin(x * 0.6) * 1.5);
    line(P, x, yy, x + Math.round(hem), yy + 4 + (x % 4 === 0 ? 1 : 0), WOOL[x % 4 === 0 ? 3 : 2]);
  }
  // A darned patch and a band of faded pattern along the shawl's edge.
  for (let x = bx - 16; x <= bx + 14; x += 3) px1(P, x, 58 + ty, CL[0]);

  // The first fire, caged, on a chain at her chest: white-hot, the brightest thing on her.
  const fx = bx + 9 + lean, fy = 56 + ty;
  line(P, fx - 7, fy - 10, fx, fy - 4, IR[2]); line(P, fx + 4, fy - 11, fx, fy - 4, IR[1]);
  ball(P, fx, fy, 3, 3.4, MOLTEN, 1);
  hot(P, fx, fy, MOLTEN[3]); hot(P, fx - 1, fy - 1, MOLTEN[3]); hot(P, fx, fy - 1, MOLTEN[3]);
  for (const dx of [-3, 0, 3]) line(P, fx + dx, fy - 4, fx + dx, fy + 4, IR[dx ? 1 : 2]); // the cage bars
  P.r(fx - 3, fy - 4, 7, 1, IR[3]); P.r(fx - 3, fy + 4, 7, 1, IR[1]);

  // Head: a long clay face pushed forward from the hump (she stoops), bone-white hair, a crown of slag spikes.
  const hx = bx + 11 + lean, hy = 34 + ty;
  ball(P, hx - 3, hy + 7, 5, 5, SKIN, -1); // the thin neck
  // Hair: a bun at the back, pins through it, wisps loose.
  ball(P, hx - 9, hy - 3, 6, 5.5, HAIR, 0);
  line(P, hx - 15, hy - 7, hx - 4, hy - 1, IR[1]); line(P, hx - 14, hy - 1, hx - 5, hy - 6, IR[2]); px1(P, hx - 15, hy - 7, IR[3]);
  ball(P, hx, hy + 1, 9, 10, SKIN, 0); // the long face
  ball(P, hx - 2, hy - 6, 8.5, 4.5, HAIR, 1, (x, y) => x > hx + 4 && y > hy - 5); // hair swept back off the brow
  px1(P, hx - 9, hy + 3, HAIR[3]); px1(P, hx - 10, hy + 5, HAIR[2]); px1(P, hx - 9, hy + 6, HAIR[2]); // loose wisps
  // The crown: cooled slag spikes standing up round her head, each tip still molten.
  [[-8, 9, -0.35], [-4, 11, -0.15], [0, 12, 0], [4, 10, 0.2], [7, 7, 0.4]].forEach(([dx, h, a]) => {
    const x0 = hx + dx, y0 = hy - 9;
    const x1 = x0 + Math.round(Math.sin(a) * h), y1 = y0 - Math.round(Math.cos(a) * h);
    poly(P, [[x0 - 1.8, y0 + 1], [x0 + 1.8, y0 + 1], [x1 + 0.5, y1]], (x) => (x < x0 ? CRUST[1] : CRUST[3]));
    hot(P, x1, y1, pulse > 1 || pose === 'up' ? MOLTEN[3] : MOLTEN[2]); hot(P, x1, y1 + 1, MOLTEN[1]);
  });
  P.r(hx - 9, hy - 9, 18, 2, CRUST[2]); P.r(hx - 9, hy - 9, 18, 1, CRUST[4]); // the band
  [-6, -1, 4].forEach((dx) => hot(P, hx + dx, hy - 8, FI[2]));
  // Her face: heavy lids (bored) or eyes wide (awake), a hooked nose, a thin mouth turned down, deep lines.
  const awake = !!o.awake;
  for (const ex of [hx + 1, hx + 6]) {
    P.r(ex - 1, hy - 2, 4, 1, SO[3]); // the brow
    P.r(ex, hy - 1, 3, awake ? 2 : 1, SO[0]);
    hot(P, ex + 1, hy - 1 + (awake ? 0 : 0), awake ? FI[4] : FI[2]);
    if (awake) hot(P, ex + 2, hy, FI[3]);
    if (!awake) P.r(ex - 1, hy - 1, 4, 1, SKIN[1]); // the heavy lid
  }
  ball(P, hx + 8, hy + 3, 2.2, 3, SKIN, 1); px1(P, hx + 10, hy + 5, SKIN[1]); px1(P, hx + 9, hy + 6, SKIN[0]); // the hooked nose
  if (pose === 'up') { P.r(hx + 2, hy + 7, 6, 2, SO[0]); hot(P, hx + 4, hy + 8, FI[3]); } // a scornful breath
  else { P.r(hx + 2, hy + 8, 6, 1, SO[1]); px1(P, hx + 1, hy + 9, SO[1]); px1(P, hx + 8, hy + 9, SO[1]); } // mouth turned down
  line(P, hx - 3, hy + 2, hx - 1, hy + 7, SKIN[1]); line(P, hx + 3, hy + 11, hx + 7, hy + 11, SKIN[1]); // lines in the clay
  [[-5, 3], [-5, 4], [-4, 5]].forEach(([x, y]) => hot(P, hx + x, hy + y, FI[1])); // a fired crack by her ear

  // The near arm and the ladle.
  const shR = [bx + 8 + lean, 52 + ty];
  let hand, ang, len, back, tilt, spill;
  if (pose === 'up') { hand = [shR[0] + 19, shR[1] - 20]; ang = -Math.PI * 0.62; len = 26; back = 8; tilt = 0.1; spill = 2; }
  else if (pose === 'pour') { hand = [shR[0] + 12, shR[1] + 2]; ang = Math.PI * 0.04; len = 26; back = 12; tilt = 1; spill = 0; }
  else { hand = [shR[0] + 25, shR[1] + 8]; ang = -Math.PI * 0.5; len = 28; back = 54; tilt = 0, spill = drip % 2 ? 1 : 0; } // a walking staff, planted
  if (pose === 'rest') ladle(P, hand[0], hand[1], ang, len, back, tilt, spill);
  limb(P, shR[0], shR[1], hand[0], hand[1], 3, SKIN, 0, 8);
  const L = pose === 'rest' ? null : ladle(P, hand[0], hand[1], ang, len, back, tilt, spill);
  // Her knuckles round the handle.
  ball(P, hand[0], hand[1], 3, 3, SKIN, 1); px1(P, hand[0] + 1, hand[1] - 2, BONE); px1(P, hand[0] - 2, hand[1] + 1, SKIN[0]);
  // The pour: a molten stream out of the tipped bowl, falling to the floor in front of her and splashing.
  if (L && pose === 'pour') {
    const sx0 = Math.round(L.cx + L.mx * L.R), sy0 = Math.round(L.cy + L.my * L.R);
    for (let y = sy0; y < BASE + 1; y++) {
      const k = (y - sy0) / (BASE - sy0), x = sx0 + Math.round(k * 6);
      hot(P, x, y, MOLTEN[2]); hot(P, x + 1, y, k < 0.6 ? MOLTEN[3] : MOLTEN[2]); hot(P, x + 2, y, MOLTEN[1]);
    }
    const px = sx0 + 7;
    for (let dx = -9; dx <= 9; dx++) { hot(P, px + dx, BASE + 1, Math.abs(dx) < 4 ? MOLTEN[3] : MOLTEN[1]); if (Math.abs(dx) < 7) hot(P, px + dx, BASE, MOLTEN[2]); }
    [[-8, -5], [-5, -9], [6, -7], [9, -4], [2, -11]].forEach(([dx, dy], i) => hot(P, px + dx, BASE + dy, i % 2 ? MOLTEN[3] : MOLTEN[2])); // splashes
  }
  if (pose === 'up') [[-6, -14], [4, -18], [-12, -8]].forEach(([dx, dy]) => hot(P, hand[0] + dx, hand[1] + dy - 20, FI[3])); // embers spitting off the brim
}

let _sets = null;
/** Pixel sets for Grandmother Slag, keyed by her raid texture key (renderer.ts PIX). */
export function slagSets() {
  if (_sets) return _sets;
  const make = (o) => lazy(() => { const P = new Pix(GS.W, GS.H, GS.ox, GS.oy); crone(P, o); return finalize(P, false); });
  const m = {};
  // A slow glide: the hem drags one way then the other, the seams pulse, the drips run.
  [0, 1, 2, 3].forEach((k) => {
    m[k] = make({ sx: [0, 1, 0, -1][k], by: [0, 0, 1, 0][k], hem: [0, 1, 0, -1][k], pulse: [1, 2, 1, 0][k], drip: k });
  });
  // Ladle Pour winding up: the ladle hauled up over her head, brimming and spilling, the claw raised, eyes open.
  m.wind = make({ pose: 'up', pulse: 2, awake: true, by: -1, drip: 1 });
  // The pour going off: the ladle tipped forward and down, a molten stream to the floor.
  m.atk = make({ pose: 'pour', pulse: 2, awake: true, by: 1, hem: 1, drip: 2 });
  _sets = { slagCroneRaid: m };
  return _sets;
}
