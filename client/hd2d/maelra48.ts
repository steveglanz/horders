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
import { KIT_NO_RIM } from './kit';

const { soot: SO, clay: CL, fire: FI, hearth: HE, iron: IR } = MASTER;
const [VERDIGRIS, FDRUST] = ACCENTS.foundry;
const [ASHGREY] = ACCENTS.kiln;
const BONE = HE[1];
/** Her bellows leather: soaked rust, dark in the folds. */
const LEATH = [SO[1], SO[2], SO[3], FDRUST, CL[1], CL[2]];
/** Her clay face (the Court's clay, wet so a step darker than the Kiln Mother's). */
const CLAY = [SO[3], SO[4], CL[0], CL[1], CL[2]];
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
const MA = { W: 118, H: 118, ox: 5, oy: 6 };
const CX = 46, BASE = 102;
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
    const lx = bx - 31 - k * 3 + (k > 2 ? chain : 0), ly = BASE - 1 + Math.min(k, 3) + (k > 3 ? 1 : 0);
    if (k % 2) { P.r(lx - 1, ly, 3, 1, IRON[2]); px1(P, lx, ly, IRON[0]); }
    else { P.r(lx - 1, ly - 1, 3, 3, IRON[1]); px1(P, lx, ly, IRON[0]); px1(P, lx - 1, ly - 1, IRON[3]); }
  }
  // A last fluke of the anchor on the floor behind her.
  poly(P, [[bx - 50 + chain, BASE + 2], [bx - 44 + chain, BASE + 2], [bx - 47 + chain, BASE - 3]], IRON[1]);
  px1(P, bx - 47 + chain, BASE - 3, IRON[3]);

  // The far arm (behind the body): her left, grabbing the yoke or hauling it up.
  const yokeL = [bx - 27 + lean, top], yokeR = [bx + 27 + lean, top];
  const shL = [bx - 22 + lean, top - 5];
  const handL = arms === 'up' ? [bx - 30 + lean, top - 24] : arms === 'down' ? [bx - 31 + lean, top + 3] : [bx - 31 + lean, top + 2];
  const elbL = arms === 'up' ? [bx - 34 + lean, top - 10] : [bx - 34 + lean, top - 7];
  limb(P, shL[0], shL[1], elbL[0], elbL[1], 3.4, CLAY, -1, 5);
  limb(P, elbL[0], elbL[1], handL[0], handL[1], 3, IRON, -1, 5);
  ball(P, handL[0], handL[1], 3.2, 3, IRON, 0);

  // The pleats: soaked rust leather between the yoke and the base board, bulging between the folds, widest low.
  const n = 6, span = BASE - top;
  for (let y = top + 1; y < BASE; y++) {
    const t = (y - top) / span, k = Math.min(n - 1, Math.floor(t * n)), f = t * n - k; // which pleat, and where in it
    const hw = 22 + 9 * t + 2.6 * Math.sin(Math.PI * f) + (k === n - 1 ? 1 : 0);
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
  P.r(bx - 33, BASE, 66, 4, IRON[1]); P.r(bx - 33, BASE, 66, 1, IRON[3]); P.r(bx - 33, BASE + 3, 66, 1, SO[1]);
  [-28, -10, 10, 28].forEach((dx) => { px1(P, bx + dx, BASE + 1, BRASS[2]); px1(P, bx + dx, BASE + 2, BRASS[0]); });
  [[-20, 1], [-6, 2], [12, 1], [25, 2]].forEach(([dx, w]) => P.r(bx + dx, BASE + 4, w + 2, 1, WATER[0])); // the puddle's edge

  // The nozzle: brass, out of her front like a snout, its mouth burning. Lower when she's crushed shut.
  const ny0 = Math.round(top + span * 0.42), nx0 = bx + 24;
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

  // Head: a clay dowager's face, broad and jowly, in a soaked black hood over a white lace mob cap, kelp hanging off it.
  const hx = bx + 3 + lean, hy = top - 17;
  poly(P, [[hx - 17, hy + 4], [hx - 11, hy - 19], [hx - 2, hy - 17], [hx + 6, hy - 9]], (x, y) => tone(HOOD, (x - hx) / 14, (y - hy) / 14, 0.6)); // the hood's peak, flopped back
  ball(P, hx - 1, hy + 1, 16, 16, HOOD, 0); // its bulk behind and over
  // The cap's frill: a scalloped ring of lace standing proud round the face, lit from the top left.
  for (let y = hy - 14; y <= hy + 16; y++) for (let x = hx - 12; x <= hx + 18; x++) {
    const dx = x + 0.5 - hx - 3, dy = y + 0.5 - hy - 2, a = Math.atan2(dy, dx), sc = Math.sin(a * 11);
    const d = Math.hypot(dx / 13.2, dy / 13.4);
    if (d <= 0.76 || d > 0.95 + 0.06 * sc || (a > 0.95 && a < 2.2)) continue; // open under her chin
    px1(P, x, y, d < 0.8 ? LACE[0] : sc < -0.55 ? LACE[1] : dx + dy > 9 ? LACE[2] : d > 0.9 && sc < 0.2 ? LACE[2] : LACE[3]);
  }
  ball(P, hx + 3, hy + 3, 10, 10.5, CLAY, 1); // the face
  ball(P, hx + 5, hy + 11, 7, 4, CLAY, 0); // her jowls
  // Grey hair scraped flat under the cap.
  for (let x = hx - 4; x <= hx + 10; x++) { const y = hy - 7 + Math.round(Math.pow((x - hx - 3) / 5, 2) * 0.8); px1(P, x, y, x % 3 ? ASHGREY : SO[4]); px1(P, x, y + 1, x % 3 ? SO[4] : SO[3]); }
  // Kelp hanging off the hood down over the yoke.
  [[-12, 7, 13, -1], [-9, 10, 11, 1], [-14, 3, 15, -2]].forEach(([dx, dy, len, sw]) => {
    for (let i = 0; i < len; i++) px1(P, hx + dx + Math.round(Math.sin(i * 0.6 + hp) * 0.8 + sw * i / len), hy + dy + i, KELP[i % 3 === 0 ? 2 : 1]);
  });
  // Eyes: forge fire in sunken sockets, brows pinched down in a glare (a very bad Temper).
  P.r(hx, hy, 5, 4, SO[1]); P.r(hx + 8, hy, 5, 4, SO[1]);
  [[1, 1], [2, 1], [3, 1], [9, 1], [10, 1], [11, 1]].forEach(([dx, dy]) => hot(P, hx + dx, hy + dy, FI[4]));
  [[2, 2], [3, 2], [9, 2], [10, 2]].forEach(([dx, dy]) => hot(P, hx + dx, hy + dy, glow > 0 ? FI[4] : FI[3]));
  for (const k of [0, 1]) { line(P, hx - 1, hy - 3 + k, hx + 5, hy + k, SO[1]); line(P, hx + 13, hy - 3 + k, hx + 8, hy + k, SO[1]); }
  px1(P, hx + 1, hy + 4, CL[0]); px1(P, hx + 2, hy + 5, CL[0]); px1(P, hx + 10, hy + 5, CL[0]); // the bags under them
  // A sharp nose she looks down.
  P.r(hx + 6, hy + 1, 2, 5, CL[2]); P.r(hx + 6, hy + 5, 4, 2, CL[2]); P.r(hx + 6, hy + 1, 1, 4, CL[3]); px1(P, hx + 9, hy + 5, CL[3]); P.r(hx + 6, hy + 7, 4, 1, CL[0]);
  // A put-upon mouth, turned right down at the corners; open in a hiss, fire inside, when she blasts.
  if (blow > 1) {
    P.r(hx + 3, hy + 9, 9, 4, SO[0]); P.r(hx + 4, hy + 13, 7, 1, SO[0]); [3, 5, 8, 11].forEach((dx) => px1(P, hx + dx, hy + 9, BONE)); P.r(hx + 6, hy + 11, 4, 1, SO[0]);
    hot(P, hx + 6, hy + 12, FI[2]); hot(P, hx + 7, hy + 12, FI[3]); hot(P, hx + 8, hy + 12, FI[2]);
  } else {
    P.r(hx + 4, hy + 9, 7, 1, SO[0]); P.r(hx + 3, hy + 10, 2, 1, SO[0]); P.r(hx + 10, hy + 10, 2, 1, SO[0]); px1(P, hx + 2, hy + 11, SO[0]); px1(P, hx + 12, hy + 11, SO[0]);
    P.r(hx + 5, hy + 10, 5, 1, CL[0]); P.r(hx + 5, hy + 12, 5, 1, CL[0]);
  }
  // Water running off her chin; steam coming off her head (her Temper).
  px1(P, hx + 6, hy + 15 + (drip % 2), WATER[2]);
  [[-3, -19], [2, -20], [-7, -21], [0, -24], [5, -22]].forEach(([dx, dy], i) => { if ((i + hp) % 3 !== 0) puff(P, hx + dx + ((i + hp) % 2), hy + dy - (hp % 2), i === 3 ? 1 : 0); });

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
    m[k] = make({ top: [47, 50, 53, 50][k], sx: [0, 1, 0, -1][k], blow: k === 2 ? 1 : 0, hp: k, drip: k, chain: [0, 1, 0, -1][k] });
  });
  // Undertow (her cast): both arms haul the bellows wide open, drawing in, the forge in her glaring brighter.
  m.wind = make({ top: 42, lean: -2, arms: 'up', glow: 2, hp: 1, drip: 1 });
  // A move going off: the bellows crushed shut under both fists, a blast of steam out of the nozzle.
  m.atk = make({ top: 62, lean: 2, sx: 1, arms: 'down', blow: 2, glow: 1, hp: 2, drip: 3, chain: 1 });
  // Batch 17 row 11a (docs/art/stock-bosses/): the free sprite that covered these frames (a fish-man with tentacles) read as a stock
  // creature, so it no longer does. No glow rim, as the sprite had (KIT_NO_RIM). Hit and idle frames: framefill.ts.
  KIT_NO_RIM.add('maelra');
  _sets = { maelra: m };
  return _sets;
}
