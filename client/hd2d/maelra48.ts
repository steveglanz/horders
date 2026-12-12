// style: palette-only
// @ts-nocheck
/**
 * The Drowned Foundry's boss, Dowager Bellows (id `maelra`), as pixel art (HD-2D, 30 Nov; docs/art/hd2d-direction.md:
 * "bosses at 96-128 px"). On the heroes' texel like every pixel foe (foes48.ts FOE_PX). Kept in its own file so boss
 * passes running side by side don't edit one list; the renderer merges maelraSets() into its PIX.
 *
 * world.md: "Her bellows-works drowned when the river broke in. She is soaked, steaming and in a very bad Temper.
 * Fussy, put-upon, house-proud about a flooded house." So she is a great forge bellows from the shoulders down (stacked
 * leather pleats between an iron yoke and a base board, a brass nozzle jutting forward like a snout), with a clay
 * dowager's face in a soaked black hood trimmed with a lace frill, kelp hanging off her, barnacles on her shoulders,
 * an anchor chain dragging behind. She is hot inside and wet outside: her eyes and the nozzle burn like the forge she
 * fed, water drips down her pleats and steam comes off her head (her Temper).
 *
 * Contrast (the Foundry floor is cool wet slate, renderer.ts THEMES.foundry.tile, lit teal): the pleats are warm rust leather and the hood is
 * near-black, so she sits off the floor; verdigris only on the kelp and the fittings. The old 2D sheet was teal
 * leather, which sank into the slate. Never the Interrupt blue: water is the Foundry's COLD ramp (verdigris to rime).
 *
 * Frames (face right; the renderer flips): walk 0-3 (she pumps herself as she drags along: the pleats squeeze and
 * open, a puff from the nozzle), `wind` (shown through her Undertow cast: the bellows hauled wide open by both arms,
 * the nozzle glowing) and `atk` (her moves going off: the bellows crushed shut, a blast of steam out of the nozzle).
 *
 * Every colour comes from style.ts (MASTER and the places' ACCENTS), so this file is palette-only.
 */
import { MASTER, ACCENTS } from '../style';
import { Pix, finalize, lazy, ball, post, px1, tone } from './art';
import { poly, line, glazeTop } from './foes48';
import { kitAll, KIT_FOE_K, KIT_NO_RIM } from './kit';
import { MAELRA_KIT } from './kitbosses';

const { soot: SO, clay: CL, fire: FI, hearth: HE, iron: IR } = MASTER;
const [VERDIGRIS, FDRUST] = ACCENTS.foundry;
const [ASHGREY] = ACCENTS.kiln;
const BONE = HE[1];
/** Her bellows leather: soaked rust, dark in the folds. */
const LEATH = [SO[0], SO[1], SO[2], CL[0], FDRUST, CL[1]];
/** Her clay face (the Court's clay, wet so a step darker than the Kiln Mother's). */
const CLAY = [SO[2], SO[3], SO[4], CL[0], CL[1]];
/** The soaked black hood. */
const HOOD = [SO[0], SO[1], SO[2], SO[3], SO[4]];
/** The lace frill and cap (house-proud, even drowned). */
const LACE = [SO[3], SO[4], ASHGREY, BONE];
/** The yoke, base board, gauntlets and chain: town iron. */
const IRON = [SO[1], IR[0], IR[1], IR[2], IR[3]];
/** The nozzle and rivets: brass gone green at the edges. */
const BRASS = [SO[2], HE[0], CL[2], CL[3], BONE];
/** Kelp. */
const KELP = [SO[1], ACCENTS.wrackline[0], VERDIGRIS];
/** River water: verdigris to rime (the Foundry's COLD ramp, never the Interrupt blue). */
const WATER = [ACCENTS.wrackline[0], VERDIGRIS, ACCENTS.coldmarrow[0], BONE];
/** Steam. */
const STEAM = [SO[4], ASHGREY, BONE];

/** A glowing pixel (on the glow mask, so it blooms). */
const hot = (P, x, y, c = FI[3]) => px1(P, x, y, c, 1);
/** A run of shaded balls from (sx, sy) to (ex, ey): an arm. */
function limb(P, sx, sy, ex, ey, r, ramp, lift = 0, steps = 8) {
  for (let i = 0; i <= steps; i++) ball(P, Math.round(sx + (ex - sx) * i / steps), Math.round(sy + (ey - sy) * i / steps), r, r, ramp, lift);
}
/** A steam puff of size 0-2 round (x, y). */
function puff(P, x, y, s) {
  const pts = s > 1 ? [[0, 0], [1, 0], [-1, 0], [0, -1], [1, -1], [-1, -1], [2, 0], [0, 1], [-2, -1], [1, -2], [-1, -2]] : s > 0 ? [[0, 0], [1, 0], [0, -1], [-1, 0], [1, -1]] : [[0, 0], [1, -1]];
  pts.forEach(([dx, dy], i) => px1(P, Math.round(x + dx), Math.round(y + dy), STEAM[i === 0 ? 2 : i < 5 ? 1 : 0]));
}

/* ---------- Dowager Bellows ---------- */
/** Canvas: room on the right for the nozzle's blast and above for her raised arms. */
const MA = { W: 110, H: 98, ox: 3, oy: 4 };
const CX = 44, BASE = 84;
/**
 * o: top (y of the yoke: higher = bellows open), sx (sway), lean (head and arms, px), arms 'grip' | 'up' | 'down',
 * blow 0-2 (steam out of the nozzle), glow 0-2 (fire in her eyes and the nozzle), hp (head steam phase 0-3),
 * drip (drip phase 0-3), chain (chain swing, px).
 */
function dowager(P, o = {}) {
  const top = o.top ?? 46, sx = o.sx ?? 0, lean = o.lean ?? 0, arms = o.arms ?? 'grip', blow = o.blow ?? 0, glow = o.glow ?? 0;
  const hp = o.hp ?? 0, drip = o.drip ?? 0, chain = o.chain ?? 0;
  const bx = CX + sx;

  // The anchor chain dragging behind her off the base board, link by link down to the floor.
  for (let k = 0; k < 6; k++) {
    const lx = bx - 27 - k * 3 + (k > 2 ? chain : 0), ly = BASE - 1 + Math.min(k, 3) + (k > 3 ? 1 : 0);
    if (k % 2) { P.r(lx - 1, ly, 3, 1, IRON[2]); px1(P, lx, ly, IRON[0]); }
    else { P.r(lx - 1, ly - 1, 3, 3, IRON[1]); px1(P, lx, ly, IRON[0]); px1(P, lx - 1, ly - 1, IRON[3]); }
  }
  // A last fluke of the anchor on the floor behind her.
  poly(P, [[bx - 47 + chain, BASE + 2], [bx - 41 + chain, BASE + 2], [bx - 44 + chain, BASE - 3]], IRON[1]);
  px1(P, bx - 44 + chain, BASE - 3, IRON[3]);

  // The far arm (behind the body): her left, grabbing the yoke or hauling it up.
  const yokeL = [bx - 27 + lean, top], yokeR = [bx + 27 + lean, top];
  const shL = [bx - 22 + lean, top - 5];
  const handL = arms === 'up' ? [bx - 30 + lean, top - 24] : arms === 'down' ? [bx - 31 + lean, top + 3] : [bx - 31 + lean, top + 2];
  const elbL = arms === 'up' ? [bx - 34 + lean, top - 10] : [bx - 34 + lean, top - 7];
  limb(P, shL[0], shL[1], elbL[0], elbL[1], 3.4, CLAY, -1, 5);
  limb(P, elbL[0], elbL[1], handL[0], handL[1], 3, IRON, -1, 5);
  ball(P, handL[0], handL[1], 3.2, 3, IRON, 0);

  // The pleats: soaked rust leather between the yoke and the base board, bulging between the folds, widest low.
  const n = 5, span = BASE - top;
  for (let y = top + 1; y < BASE; y++) {
    const t = (y - top) / span, k = Math.min(n - 1, Math.floor(t * n)), f = t * n - k; // which pleat, and where in it
    const hw = 21 + 6 * t + 2.6 * Math.sin(Math.PI * f) + (k === n - 1 ? 1 : 0);
    const ny = -Math.cos(Math.PI * f) * 0.85; // each pleat faces up at its top, down at its bottom
    const fold = f < 0.13; // the valley between two pleats
    for (let x = Math.floor(bx - hw); x <= Math.ceil(bx + hw); x++) {
      const nx = (x + 0.5 - bx) / hw;
      if (Math.abs(nx) > 1) continue;
      const nz = Math.sqrt(Math.max(0.05, 1 - nx * nx * 0.9 - ny * ny * 0.4));
      px1(P, x, y, fold ? (Math.abs(nx) > 0.92 ? SO[1] : SO[0]) : tone(LEATH, nx, ny, nz, (x + k * 3) % 11 === 0 ? 1 : 0));
    }
  }
  // Stitching down the front seam and patches where she has mended it (house-proud).
  for (let y = top + 3; y < BASE - 1; y += 2) px1(P, bx + 2, y, SO[1]);
  P.r(bx - 14, top + Math.round(span * 0.55), 6, 4, CL[0]); [0, 2, 4].forEach((i) => px1(P, bx - 14 + i, top + Math.round(span * 0.55) - 1, BONE));
  // River water dripping down the folds (the drip phase walks them down).
  [[-17, 0.2], [9, 0.35], [-5, 0.6], [16, 0.7], [-12, 0.85]].forEach(([dx, at], i) => {
    const y = Math.round(top + span * at) + ((drip + i) % 4);
    if (y < BASE - 1) { px1(P, bx + dx, y, WATER[2]); px1(P, bx + dx, y + 1, WATER[1]); }
  });

  // The base board: a slab of iron-bound oak she drags along, puddling.
  P.r(bx - 29, BASE, 58, 4, IRON[1]); P.r(bx - 29, BASE, 58, 1, IRON[3]); P.r(bx - 29, BASE + 3, 58, 1, SO[1]);
  [-24, -8, 8, 24].forEach((dx) => { px1(P, bx + dx, BASE + 1, BRASS[2]); px1(P, bx + dx, BASE + 2, BRASS[0]); });
  [[-20, 1], [-6, 2], [12, 1], [25, 2]].forEach(([dx, w]) => P.r(bx + dx, BASE + 4, w + 2, 1, WATER[0])); // the puddle's edge

  // The nozzle: brass, out of her front like a snout, its mouth burning. Lower when she's crushed shut.
  const ny0 = Math.round(top + span * 0.42), nx0 = bx + 22;
  const tipX = nx0 + 16, tipY = ny0 + 3;
  for (let i = 0; i <= 16; i++) {
    const x = nx0 + i, y = ny0 + Math.round(i * 3 / 16), r = 4.4 - i * 0.16;
    for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) {
      const v = dy / r;
      if (Math.abs(v) > 1) continue;
      px1(P, x, y + dy, tone(BRASS, 0.1, v, Math.sqrt(1 - v * v), i % 5 === 0 ? 1 : 0));
    }
  }
  P.r(nx0 - 1, ny0 - 5, 3, 11, IRON[2]); P.r(nx0 - 1, ny0 - 5, 1, 11, IRON[3]); // the collar where it meets the leather
  P.r(tipX, tipY - 2, 2, 5, BRASS[1]); // the green-gone lip
  hot(P, tipX + 1, tipY - 1, glow > 0 ? FI[4] : FI[3]); hot(P, tipX + 1, tipY, FI[3]); hot(P, tipX + 1, tipY + 1, glow > 1 ? FI[4] : FI[2]);
  // What comes out: a curl of steam at rest, a blast when she squeezes.
  if (blow === 0) { puff(P, tipX + 4, tipY - 2, 0); }
  else if (blow === 1) { puff(P, tipX + 4, tipY - 1, 1); puff(P, tipX + 8, tipY - 3, 0); }
  else {
    // A widening cone of scalding steam, hot at the root, out to the canvas edge.
    for (let i = 2; i < 30; i++) {
      const half = 1 + i * 0.42, x = tipX + i;
      for (let dy = -Math.floor(half); dy <= Math.floor(half); dy++) {
        const edge = Math.abs(dy) > half - 1.2, hole = (x * 7 + dy * 13 + i) % 5 === 0;
        if (hole && i > 6) continue;
        const c = i < 4 ? FI[4] : i < 7 && !edge ? BONE : edge ? STEAM[0] : (x + dy) % 3 ? STEAM[1] : BONE;
        if (i < 4) hot(P, x, tipY + dy, c); else px1(P, x, tipY + dy, c);
      }
    }
    [[6, -9], [11, -12], [15, 10], [19, -13], [9, 9]].forEach(([dx, dy], i) => px1(P, tipX + dx, tipY + dy, i % 2 ? WATER[2] : WATER[3])); // spray
  }

  // The yoke: an iron board across her shoulders, brass-riveted, where the bellows' top is fixed.
  for (let x = yokeL[0]; x <= yokeR[0]; x++) {
    const u = (x + 0.5 - (yokeL[0] + yokeR[0]) / 2) / 27;
    const h = 5 - Math.round(Math.abs(u) * 1.5);
    for (let y = 0; y < h; y++) px1(P, x, top - 3 + y, tone(IRON, u, (y - h / 2) / h * 1.4, 0.7));
  }
  [-22, -11, 11, 22].forEach((dx) => { px1(P, bx + lean + dx, top - 1, BRASS[3]); px1(P, bx + lean + dx, top, BRASS[0]); });
  // Barnacles crusted on her shoulders.
  [[-21, -4], [-18, -5], [-24, -3], [17, -5], [21, -4], [19, -6], [24, -3]].forEach(([dx, dy], i) => {
    const x = bx + lean + dx, y = top + dy;
    px1(P, x, y, i % 3 ? LACE[2] : LACE[3]); px1(P, x, y + 1, SO[2]); if (i % 2) px1(P, x + 1, y, LACE[1]);
  });

  // Head: a clay dowager's face in a soaked black hood, a lace frill round it, kelp hanging off the hood.
  const hx = bx + 4 + lean, hy = top - 15;
  ball(P, hx - 1, hy + 1, 13, 13, HOOD, 0); // the hood's bulk behind and over
  poly(P, [[hx - 14, hy + 2], [hx - 6, hy - 16], [hx + 4, hy - 12], [hx + 7, hy - 5]], (x, y) => tone(HOOD, (x - hx) / 12, (y - hy) / 12, 0.6)); // its peak, flopped back
  ball(P, hx + 3, hy + 2, 9, 9.5, CLAY, 1); // the face, drowned grey-clay
  glazeTop(P, hx + 3, hy + 2, 9, 9.5, 5, HOOD, 3); // the hood's brim over the brow
  // The lace frill: a scalloped bone-white edge round the face.
  for (let y = hy - 12; y <= hy + 14; y++) for (let x = hx - 9; x <= hx + 14; x++) {
    const d = Math.hypot((x + 0.5 - hx - 3) / 10.5, (y + 0.5 - hy - 2) / 11), a = Math.atan2(y + 0.5 - hy - 2, x + 0.5 - hx - 3);
    if (d > 0.86 && d <= 1 && a > -2.5 && a < 1.3) px1(P, x, y, (x + y) % 3 === 0 ? LACE[1] : d > 0.94 ? LACE[2] : LACE[3]);
  }
  // Kelp hanging off the hood down over the yoke.
  [[-9, 6, 12, -1], [-6, 8, 10, 1], [8, 7, 9, 1], [-11, 3, 14, -2]].forEach(([dx, dy, len, sw]) => {
    for (let i = 0; i < len; i++) px1(P, hx + dx + Math.round(Math.sin(i * 0.6 + hp) * 0.8 + sw * i / len), hy + dy + i, KELP[i % 3 === 0 ? 2 : 1]);
  });
  // Eyes: forge fire in sunken sockets, brows pinched down in a glare (a very bad Temper).
  P.r(hx + 1, hy - 1, 4, 3, SO[0]); P.r(hx + 7, hy - 1, 4, 3, SO[0]);
  [[2, 0], [3, 0], [8, 0], [9, 0]].forEach(([dx, dy]) => hot(P, hx + dx, hy + dy, FI[4]));
  [[2, 1], [3, 1], [8, 1], [9, 1]].forEach(([dx, dy]) => hot(P, hx + dx, hy + dy, glow > 0 ? FI[4] : FI[3]));
  line(P, hx, hy - 3, hx + 5, hy - 1, SO[0]); line(P, hx + 11, hy - 3, hx + 7, hy - 1, SO[0]);
  px1(P, hx + 11, hy + 3, CL[3]); px1(P, hx + 11, hy + 4, CL[3]); px1(P, hx + 12, hy + 4, CL[2]); // a sharp nose
  // A put-upon scowl turned down at the corners, wide with needle teeth (drowned, and in a very bad Temper); wider in a hiss when she blasts.
  const mw = blow > 1 ? 8 : 7, mo = blow > 1 ? 3 : 2;
  P.r(hx + 3, hy + 5, mw, mo, SO[0]); px1(P, hx + 2, hy + 6, SO[0]); px1(P, hx + 3 + mw, hy + 6, SO[0]); px1(P, hx + 2, hy + 7, SO[0]); px1(P, hx + 3 + mw, hy + 7, SO[0]);
  for (let i = 0; i < mw; i += 2) { px1(P, hx + 3 + i, hy + 5, BONE); px1(P, hx + 4 + i, hy + 4 + mo, LACE[2]); }
  if (blow > 1) hot(P, hx + 6, hy + 6, FI[2]);
  // Hollow cheeks under the hood's shadow.
  [[0, 2], [0, 3], [1, 4], [11, 2], [11, 3]].forEach(([dx, dy]) => px1(P, hx + dx, hy + dy, SO[2]));
  px1(P, hx + 1, hy + 5, CL[0]); px1(P, hx + 1, hy + 6, CL[0]); // a jowl line
  // Water running off her chin; steam coming off her head (her Temper).
  px1(P, hx + 5, hy + 10 + (drip % 2), WATER[2]);
  [[-3, -14], [2, -16], [-6, -17], [0, -20], [4, -19]].forEach(([dx, dy], i) => { if ((i + hp) % 3 !== 0) puff(P, hx + dx + ((i + hp) % 2), hy + dy - (hp % 2), i === 3 ? 1 : 0); });

  // The near arm (in front): her right, from the shoulder to the yoke's end or up over her head.
  const shR = [bx + 22 + lean, top - 5];
  const handR = arms === 'up' ? [bx + 26 + lean, top - 25] : arms === 'down' ? [bx + 28 + lean, top + 4] : [bx + 30 + lean, top + 1];
  const elbR = arms === 'up' ? [bx + 33 + lean, top - 12] : arms === 'down' ? [bx + 35 + lean, top - 4] : [bx + 33 + lean, top - 6];
  limb(P, shR[0], shR[1], elbR[0], elbR[1], 3.6, CLAY, 0, 5);
  limb(P, elbR[0], elbR[1], handR[0], handR[1], 3.2, IRON, 0, 5);
  [[-1, 2], [1, 3]].forEach(([dx, dy]) => px1(P, (elbR[0] + handR[0]) / 2 + dx, (elbR[1] + handR[1]) / 2 + dy, LACE[3])); // barnacles on the gauntlet
  ball(P, handR[0], handR[1], 3.4, 3.2, IRON, 1);
  // Hooked iron claws.
  const cd = arms === 'up' ? -1 : 1;
  [[-2, 0], [0, 1], [2, 0]].forEach(([dx, s]) => { line(P, handR[0] + dx, handR[1] + 3 * cd, handR[0] + dx + 1, handR[1] + (5 + s) * cd, IRON[3]); px1(P, handR[0] + dx + 2, handR[1] + (5 + s) * cd, IRON[4]); });
  if (arms === 'up') { // hauling: water streams off her raised arms
    [[0, 6], [-2, 9], [1, 12]].forEach(([dx, dy]) => px1(P, handR[0] + dx, handR[1] + dy, WATER[2]));
    [[0, 6], [2, 9]].forEach(([dx, dy]) => px1(P, handL[0] + dx, handL[1] + dy, WATER[1]));
  }
}

let _sets = null;
/** Pixel sets for Dowager Bellows, keyed by her 2D texture key (renderer.ts PIX). */
export function maelraSets() {
  if (_sets) return _sets;
  const make = (o) => lazy(() => { const P = new Pix(MA.W, MA.H, MA.ox, MA.oy); dowager(P, o); return finalize(P, false); });
  const m = {};
  // Dragging along she pumps herself: the pleats squeeze (yoke drops), puff, open again; the chain swings.
  [0, 1, 2, 3].forEach((k) => {
    m[k] = make({ top: [44, 47, 50, 47][k], sx: [0, 1, 0, -1][k], blow: k === 2 ? 1 : 0, hp: k, drip: k, chain: [0, 1, 0, -1][k] });
  });
  // Undertow (her cast): both arms haul the bellows wide open, drawing in, the forge in her glaring brighter.
  m.wind = make({ top: 38, lean: -2, arms: 'up', glow: 2, hp: 1, drip: 1 });
  // A move going off: the bellows crushed shut under both fists, a blast of steam out of the nozzle.
  m.atk = make({ top: 54, lean: 2, sx: 1, arms: 'down', blow: 2, glow: 1, hp: 2, drip: 3, chain: 1 });
  // Free sprite (tools/kit/kitbosses.py, credits in docs/art/credits.md) over the drawn frames, by key; no glow rim on it.
  kitAll(m, MAELRA_KIT, KIT_FOE_K); KIT_NO_RIM.add('maelra');
  _sets = { maelra: m };
  return _sets;
}
