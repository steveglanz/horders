// style: palette-only
// @ts-nocheck
/**
 * The Glass Heir as pixel art (HD-2D bosses, 30 Nov; docs/art/hd2d-direction.md: "bosses at 96-128 px"). The Glarewell's
 * boss on the heroes' texel (foes48.ts FOE_PX), like the Kiln Mother in bosses48.ts. Kept in its own file so parallel boss
 * passes don't edit one list; the renderer merges heirSets() into its PIX (texture key `lensmother`, her old 2D sheet).
 *
 * World.md: "The vain youngest, who watches the cold world through great lenses and Brands whatever she sees. Curious,
 * spoiled, bored easily." So she is a slim clay doll in her best glaze: a pale porcelain face with a brass-rimmed monocle
 * on her near eye (always lit: she is always looking), black-violet glazed hair piled into a bun, a brass halo-collar
 * set with little lenses behind her head, a bell gown of the Glarewell's black glaze (the Lensbearers' cowls) with a
 * brass hem and a long train, a hand mirror in her far hand (vain), and in her near hand the great lens on a brass
 * handle: the Glare she hides you from. Faces right like every set (the renderer flips it).
 * Frames: walk 0-3 (the gown sways, the train drags, the lenses glint in turn), `wind` (shown through every cast bar:
 * the great lens raised to her eye, white-hot; the mirror dropped) and `atk` (the lens thrust out level, the light
 * bursting from it in a fan of rays).
 *
 * Every colour comes from style.ts (MASTER and the Glarewell's ACCENTS), so this file is palette-only.
 */
import { MASTER, ACCENTS } from '../style';
import { Pix, finalize, lazy, ball, px1, tone } from './art';
import { poly, line, glazeTop } from './foes48';
import { KIT_NO_RIM } from './kit';

const { soot: SO, clay: CL, fire: FI, hearth: HE } = MASTER;
const [GLBRASS, VIOLET] = ACCENTS.glarewell;
const BONE = HE[1];
/** Her gown and hair: the Glarewell's black glaze, a lens-violet sheen where the light catches it (foes48.ts INKG). */
const GOWN = [SO[0], SO[1], SO[2], ACCENTS.hammerdeep[0], VIOLET];
/** Porcelain: the Court's clay in its finest, palest glaze (she is the best-glazed of the family). */
const SKIN = [CL[1], CL[2], CL[3], BONE, BONE];
/** Polished brass, shadow to the bone-white glint (foes48.ts BRASS). */
const BRASS = [SO[2], HE[0], GLBRASS, CL[3], BONE];
/** Cool lens glass: violet where thick, frost, bone where the light sits in it (foes48.ts LENS). */
const LENS = [SO[1], VIOLET, ACCENTS.coldmarrow[0], BONE];
/** White-gold light (the Glare): fire's hottest steps and bone. */
const GLARE = [FI[2], FI[3], FI[4], BONE];

/** A glowing pixel (on the glow mask, so it blooms). */
const hot = (P, x, y, c = FI[4]) => px1(P, x, y, c, 1);

/**
 * A round lens in a brass ring: centre cx, cy, glass radius r. heat 0 = cool glass with a glint, 1 = lit (pale gold
 * centre), 2 = the Glare (white-hot, glowing, on the glow mask).
 */
function bigLens(P, cx, cy, r, heat = 0) {
  for (let y = Math.floor(cy - r - 2); y <= Math.ceil(cy + r + 2); y++) for (let x = Math.floor(cx - r - 2); x <= Math.ceil(cx + r + 2); x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy);
    if (d <= r - 0.5) {
      const k = d / r;
      if (heat >= 2) hot(P, x, y, k < 0.35 ? BONE : k < 0.6 ? GLARE[2] : k < 0.85 ? GLARE[1] : GLARE[0]);
      else if (heat === 1 && k < 0.45) hot(P, x, y, k < 0.2 ? GLARE[2] : GLARE[1]);
      else px1(P, x, y, tone(LENS, -dx / r, -dy / r, Math.sqrt(Math.max(0, 1 - k * k)), dx + dy < -r * 0.9 ? 1 : 0));
    } else if (d <= r + 1.6) {
      px1(P, x, y, tone(BRASS, dx / d, dy / d, 0.35)); // the ring, lit from the top left
    }
  }
  if (heat < 2) { px1(P, Math.round(cx - r * 0.45), Math.round(cy - r * 0.5), BONE); px1(P, Math.round(cx - r * 0.45) + 1, Math.round(cy - r * 0.5), BONE); }
}

/* ---------- The Glass Heir ---------- */
const GH = { W: 94, H: 96, ox: 0, oy: 0 };
const CX = 41;
/**
 * o: sway (px the hem swings), by (bob, px down), glint 0-3 (which halo lens catches the light),
 * lens: 'rest' (held at her side) | 'up' (raised to her eye: the Glare winding up) | 'out' (thrust out level, light bursting).
 */
function glassHeir(P, o = {}) {
  const sway = o.sway ?? 0, by = o.by ?? 0, glint = o.glint ?? 0, pose = o.lens ?? 'rest';
  const lean = pose === 'up' ? -1 : pose === 'out' ? 2 : 0; // the top half leans back to look, forward to thrust
  const cx = CX, hx = cx + 2 + lean, hy = 21 + by; // head centre

  // The halo-collar behind her head: a brass arc set with small lenses, brass rays between them.
  for (let a = Math.PI * 0.95; a <= Math.PI * 2.05; a += 0.03) {
    const x = Math.round(hx - 1 + Math.cos(a) * 13), y = Math.round(hy + 2 + Math.sin(a) * 12);
    px1(P, x, y, a < Math.PI * 1.35 ? BRASS[3] : BRASS[2]);
  }
  for (let k = 0; k < 5; k++) {
    const a = Math.PI * (1.08 + k * 0.21), ca = Math.cos(a), sa = Math.sin(a);
    line(P, hx - 1 + ca * 13, hy + 2 + sa * 12, hx - 1 + ca * 17, hy + 2 + sa * 16, BRASS[1]);
    const lx = Math.round(hx - 1 + ca * 13), ly = Math.round(hy + 2 + sa * 12);
    P.r(lx - 1, ly - 1, 3, 3, BRASS[1]); px1(P, lx, ly, LENS[1]); px1(P, lx - 1, ly - 1, BRASS[3]);
    if (k === glint) hot(P, lx, ly, BONE); else px1(P, lx + 1, ly, LENS[2]);
  }

  // The gown: a black-glazed bell from the waist to a brass hem, its train dragging behind (left); folds every few px.
  const waist = 45 + by, hem = 91;
  for (let y = waist; y <= hem + 1; y++) {
    const t = (y - waist) / (hem - waist), half = 6 + 17 * Math.pow(t, 0.85), sh = Math.round(sway * t), train = Math.round(11 * Math.pow(t, 2.4));
    const x0 = Math.round(cx - half - train + sh), x1 = Math.round(cx + half + sh);
    for (let x = x0; x <= x1; x++) {
      const edge = hem - 1 + Math.round(Math.sin(x * 0.8 + sway) * 1) + (x < cx - half + sh ? Math.round((cx - half + sh - x) * 0.12) : 0);
      if (y > edge + 1) continue;
      if (y >= edge) { px1(P, x, y, (x + y) % 5 === 0 ? BRASS[3] : BRASS[2]); continue; } // the brass hem
      if (y === edge - 1) { px1(P, x, y, BRASS[1]); continue; }
      const u = Math.max(-0.95, Math.min(0.95, (x + 0.5 - (cx + sh)) / half)), fold = t > 0.2 && ((x - sh + 60) % 6 === 0);
      px1(P, x, y, tone(GOWN, u, -0.25 + 0.4 * t, Math.sqrt(1 - u * u), fold ? -1 : 0));
    }
  }
  // Star-chart stitching on the gown (what she has looked at): a few brass points and a faint line between them.
  const stars = [[-10, 66], [-6, 74], [-13, 80], [8, 70], [12, 79], [4, 84]];
  stars.forEach(([dx, y], i) => { const t = (y - waist) / (hem - waist); px1(P, cx + dx + Math.round(sway * t), y, i === glint ? BONE : BRASS[3]); });
  line(P, cx - 10, 66 + 1, cx - 6, 74 - 1, GOWN[3]); line(P, cx + 8, 71, cx + 11, 78, GOWN[3]);

  // The far arm and the hand mirror: held up to admire herself, or dropped to her hip while she looks through the lens.
  const fs = [cx - 6 + lean, 37 + by];
  const fhand = pose === 'rest' ? [cx - 11, 31 + by] : [cx - 13, 49 + by];
  for (let i = 0; i <= 6; i++) ball(P, Math.round(fs[0] + (fhand[0] - fs[0]) * i / 6), Math.round(fs[1] + (fhand[1] - fs[1]) * i / 6), 2.4, 2.4, GOWN, 0);
  const mirror = pose === 'rest' ? [fhand[0] - 1, fhand[1] - 7] : [fhand[0] - 2, fhand[1] + 5];
  line(P, fhand[0], fhand[1], mirror[0], mirror[1] + (pose === 'rest' ? 3 : -3), BRASS[2]);
  ball(P, mirror[0], mirror[1], 3.4, 4.2, BRASS, 0);
  ball(P, mirror[0], mirror[1], 2.2, 3, LENS, 1);
  px1(P, mirror[0] - 1, mirror[1] - 1, BONE);
  ball(P, fhand[0], fhand[1], 1.8, 1.8, SKIN, 0);

  // The bodice: narrow, glazed, a brass stomacher down the front with a lit lens brooch; puffed shoulders.
  ball(P, cx + lean * 0.5, 39 + by, 7, 7.5, GOWN, 0);
  poly(P, [[cx - 6 + lean * 0.5, 41 + by], [cx + 6 + lean * 0.5, 41 + by], [cx + 6, waist + 1], [cx - 6, waist + 1]], (x, y) => tone(GOWN, (x + 0.5 - cx) / 7, 0.2, 0.7));
  poly(P, [[cx - 2 + lean, 34 + by], [cx + 4 + lean, 34 + by], [cx + 1, waist + 2]], (x, y) => tone(BRASS, (x + 0.5 - cx - 1) / 3, -0.2, 0.8));
  hot(P, cx + 1 + lean, 36 + by, GLARE[2]); px1(P, cx + lean, 36 + by, LENS[2]); px1(P, cx + 2 + lean, 36 + by, LENS[1]);
  P.r(cx - 7, waist, 15, 1, BRASS[1]); P.r(cx - 6, waist, 12, 1, BRASS[2]); // the waist band
  ball(P, cx - 6 + lean, 34 + by, 3.4, 2.8, GOWN, 1); ball(P, cx + 7 + lean, 34 + by, 3.4, 2.8, GOWN, 1);

  // Neck and head: a pale porcelain doll's face, chin up, looking right.
  ball(P, hx, hy + 8, 2.2, 2.4, SKIN, 0);
  ball(P, hx, hy, 6.5, 7, SKIN, 1);
  // Hair: the black glaze poured over her crown, swept back into a tall bun with a brass pin and a tiny lens.
  glazeTop(P, hx, hy, 6.5, 7, 5, GOWN, 3);
  ball(P, hx - 5, hy - 1, 2.6, 4.6, GOWN, 0); // falling behind her ear
  ball(P, hx - 3, hy - 9, 4.2, 3.8, GOWN, 1); // the bun
  line(P, hx - 8, hy - 7, hx + 1, hy - 12, BRASS[2]); px1(P, hx + 1, hy - 12, BRASS[4]);
  px1(P, hx - 8, hy - 7, LENS[2]);
  // Face: a thin arched brow, the far eye a dark almond with a glint, the near eye magnified behind a lit monocle.
  line(P, hx, hy - 2, hx + 2, hy - 3, SO[2]);
  P.r(hx, hy, 2, 1, SO[0]); px1(P, hx + 1, hy, BONE);
  px1(P, hx + 6, hy + 2, SKIN[3]); px1(P, hx + 6, hy + 3, SKIN[2]); // the tip of her nose
  px1(P, hx + 3, hy + 5, CL[0]); px1(P, hx + 4, hy + 5, CL[0]); px1(P, hx + 5, hy + 4, CL[0]); // a little smirk
  // The monocle: a brass ring round a glowing eye, its chain looping down to her collar.
  for (let a = 0; a < Math.PI * 2; a += 0.25) px1(P, Math.round(hx + 4.5 + Math.cos(a) * 2.6), Math.round(hy + 0.5 + Math.sin(a) * 2.6), a > Math.PI ? BRASS[3] : BRASS[1]);
  hot(P, hx + 4, hy, pose === 'rest' ? GLARE[1] : GLARE[2]); hot(P, hx + 5, hy, pose === 'rest' ? GLARE[2] : BONE); hot(P, hx + 4, hy + 1, GLARE[1]); hot(P, hx + 5, hy + 1, GLARE[1]);
  [[7, 2], [7, 4], [6, 6], [5, 8], [3, 9]].forEach(([dx, dy]) => px1(P, hx + dx, hy + dy, BRASS[2]));

  // The near arm and the great lens on its brass handle.
  const ns = [cx + 7 + lean, 36 + by];
  let hand, lc, heat;
  if (pose === 'up') { hand = [cx + 13, 25 + by]; lc = [cx + 19, 13 + by]; heat = 2; }
  else if (pose === 'out') { hand = [cx + 21, 37 + by]; lc = [cx + 32, 32 + by]; heat = 2; }
  else { hand = [cx + 15, 49 + by]; lc = [cx + 23, 35 + by]; heat = glint === 2 ? 1 : 0; }
  for (let i = 0; i <= 6; i++) ball(P, Math.round(ns[0] + (hand[0] - ns[0]) * i / 6), Math.round(ns[1] + (hand[1] - ns[1]) * i / 6), 2.5, 2.5, GOWN, i < 2 ? 1 : 0);
  // The handle runs through her hand from a brass knob to the ring.
  const ux = lc[0] - hand[0], uy = lc[1] - hand[1], ul = Math.hypot(ux, uy), nx = ux / ul, ny = uy / ul;
  const knob = [hand[0] - nx * 5, hand[1] - ny * 5], neck = [lc[0] - nx * 9.5, lc[1] - ny * 9.5];
  line(P, knob[0], knob[1], neck[0], neck[1], BRASS[1]); line(P, knob[0] + 1, knob[1], neck[0] + 1, neck[1], BRASS[3]);
  ball(P, knob[0], knob[1], 1.6, 1.6, BRASS, 1);
  bigLens(P, lc[0], lc[1], 8, heat);
  ball(P, hand[0], hand[1], 2, 2, SKIN, 0); // her porcelain fingers round the handle
  px1(P, hand[0] + 1, hand[1] - 1, BONE);
  // The Glare winding up: light gathering round the rim. The thrust: a fan of white-gold rays bursting forward.
  if (pose === 'up') [[-10, -4], [-8, -9], [-3, -11], [3, -11], [8, -9], [10, -4], [11, 2]].forEach(([dx, dy], i) => hot(P, lc[0] + dx, lc[1] + dy, i % 2 ? GLARE[2] : BONE));
  if (pose === 'out') {
    for (const [dy, len] of [[-9, 8], [-5, 12], [-1, 14], [3, 12], [7, 8]]) {
      for (let i = 0; i < len; i++) { const x = lc[0] + 9 + i, y = Math.round(lc[1] + dy * (1 + i / 14)); if (x < GH.W) hot(P, x, y, i < 3 ? BONE : i < 8 ? GLARE[2] : GLARE[1]); }
    }
  }
}

let _heir = null;
/** The Glass Heir's pixel set, keyed by her 2D texture key (renderer.ts PIX). */
export function heirSets() {
  if (_heir) return _heir;
  const make = (draw, o) => lazy(() => { const P = new Pix(GH.W, GH.H, GH.ox, GH.oy); draw(P, o); return finalize(P, false); });
  const gh = {};
  // She glides: the hem swings side to side, a slight bob, a different halo lens catching the light each frame.
  [0, 1, 2, 3].forEach((n) => { gh[n] = make(glassHeir, { sway: [0, 2, 0, -2][n], by: [0, 1, 0, 1][n], glint: n }); });
  // Every cast (Glare, Lens Sweep, Twin Brand, Glintfall): the great lens raised to her eye, white-hot; then thrust out.
  gh.wind = make(glassHeir, { lens: 'up', by: -1, glint: 4 });
  gh.atk = make(glassHeir, { lens: 'out', sway: 2, glint: 4 });
  // Batch 17 row 11a (docs/art/stock-bosses/): the free sprite that covered these frames (a winged demon) read as a stock
  // creature, so it no longer does. No glow rim, as the sprite had (KIT_NO_RIM). Hit and idle frames: framefill.ts.
  KIT_NO_RIM.add('lensmother');
  _heir = { lensmother: gh };
  return _heir;
}
