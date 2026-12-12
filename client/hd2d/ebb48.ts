// style: palette-only
// @ts-nocheck
/**
 * The Wrackline's boss, Aunt Ebb (id `hessa`), as pixel art (HD-2D bosses, 30 Nov; docs/art/hd2d-direction.md: "bosses
 * at 96-128 px"). On the heroes' texel like every pixel foe (foes48.ts FOE_PX). Kept in her own file so boss passes
 * running side by side don't edit one list; the renderer merges ebbSets() into its PIX (texture key `hessa`).
 *
 * World.md: "Runs the underground quay where stolen fire came in by barge. She holds the drain and keeps whatever
 * floats. Brisk, a dockside bargainer, 'dear'." So she is a stout clay harbour aunt standing in her drain: an iron
 * grate ring round her hem with the black water swirling down it, a tarred sailcloth skirt crusted with barnacles and
 * kelp, a sea-slate oilskin coat, a knitted lantern-amber shawl crossed over her chest, a rust-coral headscarf knotted
 * under a broad clay face (lamp-lit eyes, a bargainer's grin with one brass tooth, a brass hoop earring). In her far
 * hand a ship's lantern; in her near hand an iron boathook, planted in the drain. Over her far shoulder, a net sack of
 * what floated down to her (a pot, a bottle, a key): she keeps whatever floats.
 *
 * Contrast (her boss room floor is grey-green harbour water, renderer.ts THEMES.wrackline.tile, lit): the coat and skirt
 * are near-black tar with a slate sheen, so she sits dark on the mid-tone water; the shawl, face and lantern are the warm
 * light shapes. Water is the sea slate to frost ramp, never the Interrupt blue.
 *
 * Frames (face right; the renderer flips): walk 0-3 (she never moves, speed 0, so these breathe: the drain swirls round,
 * the lantern swings, the shawl fringe stirs), `wind` (shown through her Sink cast bar: the boathook raised high over her
 * head, hook down over the raft she is about to sink, the lantern swung up, her eyes flaring) and `atk` (when Sink goes
 * off, via #994's renderer change: the boathook driven down and out, a splash where the hook lands).
 *
 * Every colour comes from style.ts (MASTER and the places' ACCENTS), so this file is palette-only.
 */
import { MASTER, ACCENTS } from '../style';
import { Pix, finalize, lazy, ball, px1, tone } from './art';
import { poly, line } from './foes48';
import { kitAll, KIT_FOE_K, KIT_NO_RIM } from './kit';
import { EBB_KIT } from './kitbosses';

const { soot: SO, clay: CL, fire: FI, hearth: HE, iron: IR } = MASTER;
const [SLATE, AMBER] = ACCENTS.wrackline;
const [VERDIGRIS] = ACCENTS.foundry;
const [ASHGREY] = ACCENTS.kiln;
const FROST = ACCENTS.coldmarrow[0];
const BONE = HE[1];
/** The oilskin coat: tarred black with a sea-slate sheen where the light runs off it. */
const COAT = [SO[0], SO[1], SO[2], SLATE, ACCENTS.hammerdeep[0]];
/** The tarred sailcloth skirt: a step browner than the coat. */
const SAIL = [SO[0], SO[1], SO[2], SO[3], SLATE];
/** The knitted shawl: lantern amber (the Wrackline's warm accent). */
const SHAWL = [SO[3], CL[0], HE[0], AMBER];
/** The headscarf: rust coral, faded. */
const SCARF = [SO[2], FI[0], ACCENTS.coldmarrow[1], ACCENTS.coldmarrow[1]];
/** Her face and hands: the Court's clay, ruddy from the damp. */
const CLAY = [SO[3], CL[0], CL[1], CL[2], CL[3]];
/** The boathook, the grate and the lantern cage: town iron. */
const IRON = [SO[1], IR[0], IR[1], IR[2], IR[3]];
/** Brass: the lantern's cap, her earring, her tooth. */
const BRASS = [SO[2], HE[0], CL[2], CL[3], BONE];
/** Net cord and the boathook's ash pole. */
const ROPE = [SO[3], HE[0], CL[3]];
const POLE = [SO[2], SO[3], CL[0], CL[1]];
/** The drain's water and its foam: slate to frost to bone (never the Interrupt blue). */
const WATER = [SO[0], SLATE, VERDIGRIS, FROST, BONE];
/** Kelp. */
const KELP = [SO[1], SLATE, VERDIGRIS];

/** A glowing pixel (on the glow mask, so it blooms). */
const hot = (P, x, y, c = AMBER) => px1(P, x, y, c, 1);
/** A run of shaded balls from (sx, sy) to (ex, ey): an arm. */
function limb(P, sx, sy, ex, ey, r, ramp, lift = 0, steps = 6) {
  for (let i = 0; i <= steps; i++) ball(P, Math.round(sx + (ex - sx) * i / steps), Math.round(sy + (ey - sy) * i / steps), r, r, ramp, lift);
}

/**
 * The boathook: an ash pole from the grip (gx, gy) along angle a (radians, 0 = right, -PI/2 = up), `back` px behind the
 * grip and `fwd` px ahead; an iron spike and a hook at the head (the fwd end).
 */
function boathook(P, gx, gy, a, back, fwd) {
  const ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
  const x0 = gx - ux * back, y0 = gy - uy * back, x1 = gx + ux * fwd, y1 = gy + uy * fwd;
  line(P, Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), POLE[2]);
  line(P, Math.round(x0 + nx), Math.round(y0 + ny), Math.round(x1 + nx), Math.round(y1 + ny), POLE[1]);
  line(P, Math.round(x0 - nx * 0.6), Math.round(y0 - ny * 0.6), Math.round(x1 - nx * 0.6), Math.round(y1 - ny * 0.6), POLE[3]);
  // The iron head: a ferrule, a straight spike, and a hook curling back off one side.
  const fx = x1 - ux * 3, fy = y1 - uy * 3;
  for (let i = 0; i < 3; i++) { px1(P, Math.round(fx + ux * i + nx), Math.round(fy + uy * i + ny), IRON[1]); px1(P, Math.round(fx + ux * i), Math.round(fy + uy * i), IRON[2]); }
  line(P, Math.round(x1), Math.round(y1), Math.round(x1 + ux * 6), Math.round(y1 + uy * 6), IRON[3]);
  px1(P, Math.round(x1 + ux * 7), Math.round(y1 + uy * 7), IRON[4]);
  const hk = [[1, 1.2], [2, 2.6], [3, 3.4], [4.5, 3.6], [5.6, 2.8], [6, 1.6]];
  hk.forEach(([u, v], i) => { px1(P, Math.round(x1 + ux * u + nx * v), Math.round(y1 + uy * u + ny * v), i === 5 ? IRON[4] : IRON[i < 2 ? 2 : 3]); px1(P, Math.round(x1 + ux * u + nx * (v + 1)), Math.round(y1 + uy * u + ny * (v + 1)), IRON[1]); });
  // A loop of tarred rope lashed under the head.
  [[-5, 0], [-6, 0]].forEach(([u]) => { px1(P, Math.round(x1 + ux * u + nx * 1.5), Math.round(y1 + uy * u + ny * 1.5), ROPE[1]); px1(P, Math.round(x1 + ux * u - nx), Math.round(y1 + uy * u - ny), ROPE[0]); });
}

/** A ship's lantern hanging from (x, y): a brass cap and ring, an iron cage, amber glass. lit 0-2. */
function lantern(P, x, y, lit) {
  px1(P, x, y, IRON[3]); px1(P, x, y + 1, IRON[2]); // the bail
  P.r(x - 3, y + 2, 7, 2, BRASS[2]); P.r(x - 3, y + 2, 7, 1, BRASS[3]); px1(P, x - 3, y + 3, BRASS[1]); // the cap
  for (let yy = y + 4; yy < y + 11; yy++) for (let xx = x - 3; xx <= x + 3; xx++) {
    const cage = xx === x - 3 || xx === x + 3 || xx === x || yy === y + 7;
    if (cage) px1(P, xx, yy, xx === x - 3 ? IRON[3] : IRON[1]);
    else { const k = Math.abs(xx - x) + Math.abs(yy - (y + 7)) * 0.6; hot(P, xx, yy, lit > 1 ? (k < 2 ? BONE : FI[4]) : k < 1.6 ? FI[4] : lit > 0 ? AMBER : FI[3]); }
  }
  P.r(x - 3, y + 11, 7, 2, BRASS[1]); P.r(x - 2, y + 13, 5, 1, IRON[1]); // the base
  if (lit > 1) [[-5, 5], [5, 6], [-5, 9], [5, 10], [0, 15]].forEach(([dx, dy]) => hot(P, x + dx, y + dy, FI[4]));
}

/** The net sack over her far shoulder: knotted cord round what floated down to her. */
function netSack(P, cx, cy) {
  ball(P, cx, cy, 10, 11, SAIL, 0);
  // Salvage showing through: a clay pot's lip, a green bottle, an iron key.
  ball(P, cx - 3, cy - 4, 4, 3.4, CLAY, 1); P.r(cx - 6, cy - 7, 6, 1, CLAY[4]); P.r(cx - 5, cy - 6, 4, 1, SO[1]);
  P.r(cx + 3, cy - 2, 3, 7, VERDIGRIS); px1(P, cx + 3, cy - 2, FROST); P.r(cx + 4, cy - 4, 1, 2, ROPE[0]);
  line(P, cx - 5, cy + 4, cx + 1, cy + 4, IRON[3]); P.r(cx - 7, cy + 3, 3, 3, IRON[2]); px1(P, cx - 6, cy + 4, SO[0]); px1(P, cx + 1, cy + 5, IRON[3]);
  // The net: a diamond mesh of cord over all of it.
  for (let y = Math.floor(cy - 11); y <= cy + 11; y++) for (let x = cx - 10; x <= cx + 10; x++) {
    const dx = (x + 0.5 - cx) / 10, dy = (y + 0.5 - cy) / 11;
    if (dx * dx + dy * dy > 1) continue;
    if ((x + y) % 4 === 0 || (x - y + 40) % 4 === 0) px1(P, x, y, (x + y) % 8 === 0 ? ROPE[2] : ROPE[1]);
  }
  // Gathered at the neck, the cord running up to her shoulder.
  P.r(cx - 2, cy - 12, 5, 2, ROPE[1]); px1(P, cx, cy - 13, ROPE[2]);
}

/* ---------- Aunt Ebb ---------- */
/** Canvas: room above for the raised boathook and right for its swing. */
const EB = { W: 108, H: 102, ox: 4, oy: 6 };
const CX = 44, BASE = 86;
/**
 * o: swirl (drain phase 0-3), sway (body, px), hook 'rest' | 'up' | 'down', lamp ('hang' | 'up') and its swing (px),
 * glow 0-2 (eyes and lantern), splash (true: water thrown up where the hook lands), fringe (shawl fringe phase).
 */
function ebb(P, o = {}) {
  const swirl = o.swirl ?? 0, sway = o.sway ?? 0, hook = o.hook ?? 'rest', lamp = o.lamp ?? 'hang', lsw = o.lsw ?? 0;
  const glow = o.glow ?? 0, fringe = o.fringe ?? 0, lean = o.lean ?? 0;
  const bx = CX + sway;
  const waist = 54, sh = 34; // waist and shoulder lines

  // The drain: an iron grate ring at her feet, black water going down round her hem, foam arcs turning.
  for (let y = BASE - 6; y <= BASE + 8; y++) for (let x = CX - 34; x <= CX + 34; x++) {
    const dx = (x + 0.5 - CX) / 33, dy = (y + 0.5 - BASE - 1) / 7, d = Math.hypot(dx, dy);
    if (d > 1) continue;
    if (d > 0.84) px1(P, x, y, tone(IRON, dx, dy < 0 ? -0.6 : 0.6, 0.5, (x % 5 === 0) ? 1 : 0)); // the rim, bolted
    else if (d > 0.72) px1(P, x, y, (x + swirl * 2) % 4 === 0 ? IRON[2] : SO[0]); // the grate bars
    else {
      const a = Math.atan2(dy, dx) + swirl * 0.5;
      const foam = Math.sin(a * 3 + d * 9) > 0.78;
      px1(P, x, y, foam ? (d < 0.4 ? WATER[3] : WATER[4]) : d < 0.35 ? WATER[0] : (Math.sin(a * 3 + d * 9) > 0.3 ? WATER[2] : WATER[1]));
    }
  }

  // The net sack behind her far shoulder.
  netSack(P, bx - 17 + lean, sh + 2);

  // The far arm: her left, the lantern hanging from it, or swung up when she calls the water.
  const shL = [bx - 13 + lean, sh + 3];
  const handL = lamp === 'up' ? [bx - 24 + lean, sh - 12] : [bx - 20 + lean + lsw, sh + 20];
  const elbL = lamp === 'up' ? [bx - 23 + lean, sh + 2] : [bx - 19 + lean, sh + 11];
  limb(P, shL[0], shL[1], elbL[0], elbL[1], 3.4, COAT, -1, 4);
  limb(P, elbL[0], elbL[1], handL[0], handL[1], 3, COAT, -1, 4);
  ball(P, handL[0], handL[1], 2.6, 2.4, CLAY, 0);
  lantern(P, handL[0] + (lamp === 'up' ? 0 : lsw), handL[1] + 2, glow);

  // The skirt: tarred sailcloth, a bell from the waist down into the drain, folds running down it.
  for (let y = waist; y <= BASE; y++) {
    const t = (y - waist) / (BASE - waist), hw = 15 + 10 * Math.pow(t, 0.8);
    for (let x = Math.floor(bx - hw); x <= Math.ceil(bx + hw); x++) {
      const nx = (x + 0.5 - bx) / hw;
      if (Math.abs(nx) > 1) continue;
      const fold = Math.sin((x - bx) * 0.7 + t * 1.5) * 0.35;
      px1(P, x, y, tone(SAIL, nx + fold, -0.2 + t * 0.4, Math.sqrt(Math.max(0.05, 1 - nx * nx))));
    }
  }
  // The wet hem: a darker band where the water has climbed, barnacles and kelp on it.
  for (let x = bx - 24; x <= bx + 24; x++) { px1(P, x, BASE - 1, SO[0]); if ((x + swirl) % 3) px1(P, x, BASE - 2, SO[1]); }
  [[-20, -4], [-16, -3], [-9, -5], [6, -4], [14, -3], [19, -5], [22, -2]].forEach(([dx, dy], i) => {
    px1(P, bx + dx, BASE + dy, i % 3 ? ASHGREY : BONE); px1(P, bx + dx, BASE + dy + 1, SO[2]); if (i % 2) px1(P, bx + dx + 1, BASE + dy, SO[4]);
  });
  [[-22, 9, -1], [-12, 7, 1], [10, 8, 1], [21, 9, 1]].forEach(([dx, len, s]) => {
    for (let i = 0; i < len; i++) px1(P, bx + dx + Math.round(Math.sin(i * 0.7 + swirl) * 0.8 + s * i / len), BASE - len + i, KELP[i % 3 === 0 ? 2 : 1]);
  });

  // The coat: a stout oilskin body from the shoulders to the waist, belted with rope.
  ball(P, bx + lean * 0.5, sh + 11, 17, 15, COAT, 0, (x, y) => y > waist + 1);
  for (let x = bx - 15; x <= bx + 15; x++) { px1(P, x + Math.round(lean * 0.5), waist, ROPE[1]); if (x % 3 === 0) px1(P, x + Math.round(lean * 0.5), waist, ROPE[2]); px1(P, x + Math.round(lean * 0.5), waist + 1, SO[1]); }
  P.r(bx + 6 + Math.round(lean * 0.5), waist, 2, 5, ROPE[1]); px1(P, bx + 6 + Math.round(lean * 0.5), waist + 5, ROPE[2]); // the knot's end
  // A ring of keys on the belt (she holds the drain, and every lock on the quay).
  const kx = bx - 8 + Math.round(lean * 0.5);
  P.r(kx - 1, waist + 1, 3, 3, IRON[3]); px1(P, kx, waist + 2, SO[0]);
  [[-2, 4], [0, 5], [2, 4]].forEach(([dx, len]) => { P.r(kx + dx, waist + 3, 1, len, IRON[2]); px1(P, kx + dx + 1, waist + 2 + len, IRON[3]); });

  // The shawl: knitted amber, crossed over her chest and tied, a fringe hanging from its points.
  const sx0 = bx + lean;
  poly(P, [[sx0 - 16, sh + 1], [sx0 + 16, sh + 1], [sx0 + 12, sh + 10], [sx0 + 2, sh + 19], [sx0 - 9, sh + 12]], (x, y) => {
    const k = ((x + y) % 3) ? 0 : -1; // the knit
    return tone(SHAWL, (x - sx0) / 16, (y - sh - 9) / 12, 0.7, k);
  });
  // Its knot at her breastbone and the fringe off the point.
  ball(P, sx0 + 2, sh + 13, 2.6, 2.2, SHAWL, 1);
  for (let i = -2; i <= 3; i++) { const len = 4 + ((i + fringe) & 1); for (let j = 0; j < len; j++) px1(P, sx0 + 2 + i, sh + 18 + j - Math.abs(i) + ((i + fringe) % 2 && j === len - 1 ? 1 : 0), j === len - 1 ? SHAWL[4] : SHAWL[3]); }
  // The knit's ribs along its edge.
  line(P, sx0 - 15, sh + 2, sx0 - 8, sh + 12, SHAWL[1]); line(P, sx0 + 15, sh + 2, sx0 + 3, sh + 18, SHAWL[1]);

  // Head: a broad clay face under the rust-coral headscarf, knotted under her chin.
  const hx = bx + 4 + lean, hy = sh - 13;
  ball(P, hx + 1, hy + 2, 9, 9, CLAY, 1); // the face
  // The scarf over it: the crown and the back of her head, its front edge low on the brow.
  ball(P, hx - 1, hy - 1, 11, 10, SCARF, 0, (x, y) => (y > hy - 2 && x > hx - 3) || (y > hy + 5));
  for (let x = hx - 3; x <= hx + 9; x++) px1(P, x, hy - 2 + (x > hx + 6 ? 1 : 0), x % 2 ? SCARF[0] : SCARF[1]); // the hem of the scarf
  [[-3, 0], [-3, 2], [-2, 3]].forEach(([dx, dy]) => { px1(P, hx + dx, hy + dy, ASHGREY); px1(P, hx + dx + 1, hy + dy, BONE); }); // grey curls at the temple
  // The scarf's knot and tails under her chin.
  ball(P, hx - 1, hy + 11, 3, 2.4, SCARF, 0);
  [[-3, 13], [-4, 14], [-4, 15], [1, 13], [2, 14]].forEach(([dx, dy]) => px1(P, hx + dx, hy + dy, SCARF[1]));
  // Brass hoop earring.
  [[-5, 5], [-6, 6], [-6, 7], [-5, 8], [-4, 7]].forEach(([dx, dy], i) => px1(P, hx + dx, hy + dy, i === 0 ? BRASS[4] : BRASS[2]));
  // Eyes: lamp-lit glints under heavy lids, narrowed (she is pricing you).
  P.r(hx + 1, hy, 3, 2, SO[0]); P.r(hx + 6, hy, 3, 2, SO[0]);
  hot(P, hx + 2, hy + 1, glow > 1 ? FI[4] : AMBER); hot(P, hx + 7, hy + 1, glow > 1 ? FI[4] : AMBER);
  if (glow > 0) { hot(P, hx + 3, hy + 1, FI[3]); hot(P, hx + 8, hy + 1, FI[3]); }
  line(P, hx, hy - 1, hx + 4, hy - 1, SO[1]); line(P, hx + 5, hy - 1, hx + 9, hy - 2, SO[1]); // the lids, one brow up
  // A big nose and ruddy cheeks.
  px1(P, hx + 9, hy + 2, CL[3]); px1(P, hx + 10, hy + 3, CL[3]); px1(P, hx + 10, hy + 4, CL[2]); px1(P, hx + 9, hy + 5, CL[1]);
  px1(P, hx + 1, hy + 4, CL[0]); px1(P, hx + 2, hy + 4, CL[0]); px1(P, hx + 8, hy + 6, CL[0]);
  // The bargainer's grin: wide, turned up at one corner, teeth with one brass one; open in a shout when she strikes.
  const open = o.shout ? 3 : 2;
  P.r(hx + 2, hy + 6, 7, open, SO[0]); px1(P, hx + 9, hy + 5, SO[0]); px1(P, hx + 1, hy + 7, SO[0]);
  for (let i = 0; i < 7; i++) px1(P, hx + 2 + i, hy + 6, i === 4 ? BRASS[3] : i % 2 ? ASHGREY : BONE);
  if (o.shout) [[3, 8], [5, 8], [7, 8]].forEach(([dx, dy]) => px1(P, hx + dx, hy + dy, ASHGREY));
  px1(P, hx + 3, hy + 9, CL[0]); px1(P, hx + 4, hy + 9, CL[0]); px1(P, hx + 5, hy + 9, CL[0]); // a double chin

  // The near arm (in front): her right, gripping the boathook.
  const shR = [bx + 12 + lean, sh + 3];
  let handR, elbR, ang, back, fwd;
  if (hook === 'up') { handR = [bx + 19 + lean, sh - 14]; elbR = [bx + 22 + lean, sh - 3]; ang = -1.05; back = 9; fwd = 24; }
  else if (hook === 'down') { handR = [bx + 27 + lean, sh + 12]; elbR = [bx + 22 + lean, sh + 7]; ang = 0.62; back = 26; fwd = 17; }
  else { handR = [bx + 22 + lean, sh + 10]; elbR = [bx + 21 + lean, sh + 3]; ang = 1.48; back = 36; fwd = 40; }
  if (hook === 'rest') boathook(P, handR[0], handR[1], -ang, back, fwd); // planted: the hook up top, the spike in the drain
  else boathook(P, handR[0], handR[1], ang, back, fwd);
  limb(P, shR[0], shR[1], elbR[0], elbR[1], 3.8, COAT, 0, 4);
  limb(P, elbR[0], elbR[1], handR[0], handR[1], 3.4, COAT, 0, 4);
  ball(P, handR[0], handR[1], 3, 2.8, CLAY, 1);
  px1(P, handR[0] - 1, handR[1] - 1, CLAY[4]);

  // Sinking a raft: water thrown up round the hook's head.
  if (o.splash) {
    const sx = Math.round(handR[0] + Math.cos(ang) * (fwd + 4)), sy = Math.round(handR[1] + Math.sin(ang) * (fwd + 4));
    [[0, -3], [-2, -5], [2, -6], [-4, -2], [4, -3], [-1, -8], [3, -9], [-5, -6], [6, -5], [1, -11], [-3, -10]].forEach(([dx, dy], i) => {
      px1(P, sx + dx, sy + dy, i % 3 === 0 ? BONE : i % 3 === 1 ? FROST : VERDIGRIS);
    });
    for (let x = sx - 7; x <= sx + 7; x++) px1(P, x, sy + 1 + (x & 1), (x + sy) % 3 ? FROST : BONE);
  }
}

let _sets = null;
/** Pixel sets for Aunt Ebb, keyed by her 2D texture key (renderer.ts PIX). */
export function ebbSets() {
  if (_sets) return _sets;
  const make = (o) => lazy(() => { const P = new Pix(EB.W, EB.H, EB.ox, EB.oy); ebb(P, o); return finalize(P, false); });
  const m = {};
  // She never walks (speed 0): these breathe. The drain turns, the lantern swings, the shawl's fringe stirs.
  [0, 1, 2, 3].forEach((k) => {
    m[k] = make({ swirl: k, sway: [0, 0, 1, 0][k], lsw: [0, 1, 0, -1][k], fringe: k });
  });
  // Sink (her cast): the boathook raised high, hook out over the raft; the lantern swung up and blazing.
  m.wind = make({ swirl: 1, lean: -1, hook: 'up', lamp: 'up', glow: 2 });
  // Sink goes off: the boathook driven down and out, a splash where it lands, a shout.
  m.atk = make({ swirl: 2, lean: 2, hook: 'down', glow: 1, splash: true, shout: true, fringe: 1 });
  // Free sprite (tools/kit/kitbosses.py, credits in docs/art/credits.md) over the drawn frames, by key; no glow rim on it.
  kitAll(m, EBB_KIT, KIT_FOE_K); KIT_NO_RIM.add('hessa');
  _sets = { hessa: m };
  return _sets;
}
