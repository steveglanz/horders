// style: palette-only
// @ts-nocheck
/**
 * The Banked Queen (the Coldmarrow's boss, texture key `nhevra`) as pixel art (HD-2D step 6, 30 Nov;
 * docs/art/hd2d-direction.md "bosses at 96-128 px"), on the same texel as the heroes and every place's foes
 * (foes48.ts FOE_PX). Own file so the boss passes don't all edit one list; the renderer merges queenSets() into PIX.
 *
 * world.md: "She banked her fire to sleep through the ages and woke to find it cold. She wants yours. Quiet, hungry,
 * the only one who isn't funny." Her Mythic is the quilt she slept under ("it kept every scrap of warmth"), her
 * servants are the Snuffers (they drink light) and her casts are Snuff (dims every coal) and the Long Night. So she is
 * a tall, gaunt clay queen gone cold, wrapped to the floor in that patchwork quilt (slate, soot and old rust patches,
 * stitched in frost), rimed white across the shoulders (the Coldmarrow is the darkest floor: lit pale on top, never a
 * dark body on black). The quilt parts down the front over her banked heart: an iron hearth grate of coals barely alight
 * in the place's rust accent. Her crown is a ring of cold iron fire-dogs hung with icicles; her face is grey cold clay
 * with sunken frost-and-bone eyes (never the Interrupt blue). She carries a great snuffer on a long pole, the
 * Snuffers' bell made into a sceptre.
 *
 * Frames: walk 0-3 (a slow glide: the hem ripples, the train drags), `wind` (shown while she casts: snuffer raised over
 * her head, her far hand clawed out, cold motes drawn in, her mouth open and her banked coals brightening on the light
 * she drinks) and `atk` (the snuffer brought down out in front, frost puffing from under the bell). Faces right like
 * every set (the renderer flips it). Every colour comes from style.ts, so this file is palette-only.
 */
import { MASTER, ACCENTS } from '../style';
import { Pix, finalize, lazy, ball, post, px1, tone } from './art';
import { poly, line, glazeTop } from './foes48';
import { kitAll, KIT_FOE_K, KIT_NO_RIM } from './kit';
import { QUEEN_KIT } from './kitbosses';

const { soot: SO, clay: CL, fire: FI, hearth: HE, iron: IR } = MASTER;
const [FROST, CMRUST] = ACCENTS.coldmarrow;
const SLATE = ACCENTS.wrackline[0], [STEEL, WHET] = ACCENTS.hammerdeep;
const BONE = HE[1];
/** Clay gone cold (the Coldmarrow's foes' clay): grey, frost-pale where the light catches it. */
const CCLAY = [SO[2], SO[3], SO[4], WHET, IR[3], FROST];
/** Rime: slate where thick, frost and bone on top. */
const RIME = [SO[1], SLATE, STEEL, IR[3], FROST, BONE];
const ICE = [STEEL, IR[3], FROST, BONE];
/** Quilt patches: slate, iron, old rust, cold clay. Lit to iron-pale on top: the Coldmarrow boss room's slate tiles
 * are mid-blue under the hero lamp, and a soot-dark quilt sank into them on the first in-game try. */
const PATCH = [
  [SO[2], SLATE, STEEL, IR[2], IR[3]],
  [SO[1], IR[0], IR[1], IR[2], IR[3]],
  [SO[2], CL[0], CMRUST, CL[1], CL[2]],
  [SO[3], SO[4], WHET, IR[3], FROST],
];
/** Iron: the crown's fire-dogs, the grate, the snuffer. */
const IRON = [SO[0], IR[0], IR[1], IR[2], IR[3]];
/** The snuffer's long pole: dark seasoned wood. */
const WOOD = [SO[1], SO[2], SO[3], SO[4]];
/** Hair: soot glaze with a cold sheen. */
const HAIR = [SO[0], SO[1], IR[0], SLATE, STEEL];

/** A glowing pixel (on the glow mask, so it blooms). */
const glow = (P, x, y, c = FROST) => px1(P, x, y, c, 1);
function limb(P, sx, sy, ex, ey, r, ramp, lift = 0, steps = 8) {
  for (let i = 0; i <= steps; i++) ball(P, Math.round(sx + (ex - sx) * i / steps), Math.round(sy + (ey - sy) * i / steps), r, r, ramp, lift);
}
function icicle(P, x, y, len) { for (let i = 0; i < len; i++) px1(P, x, y + i, i === len - 1 ? BONE : ICE[i === 0 ? 1 : 2]); }
/** Long gaunt fingers from (x, y) spread round angle `a` (radians), `n` of them, `len` pixels, `spread` apart. */
function fingers(P, x, y, a, len, spread, n = 4) {
  for (let i = 0; i < n; i++) {
    const t = a + (i - (n - 1) / 2) * spread;
    const ex = x + Math.cos(t) * len, ey = y + Math.sin(t) * len;
    line(P, x, y, ex, ey, CCLAY[3]);
    px1(P, Math.round(ex), Math.round(ey), FROST);
  }
}

const BQ = { W: 104, H: 100, ox: 0, oy: 0 };
const CX = 48, FLOOR = 95;
/**
 * o: sx (sway), by (bob), hem 0-3 (ripple phase), staff 'rest' | 'up' | 'down', reach 'rest' | 'claw' | 'fwd' (far
 * hand), heart 0-2 (banked coals: 0 barely, 2 drinking light), mouth 0-1, motes 0-3 (cold light drawn in, wind only).
 */
function bankedQueen(P, o = {}) {
  const sx = o.sx ?? 0, by = o.by ?? 0, hem = o.hem ?? 0, staff = o.staff ?? 'rest', reach = o.reach ?? 'rest';
  const heart = o.heart ?? 0, mouth = o.mouth ?? 0, motes = o.motes ?? 0;
  const lean = staff === 'up' ? -2 : staff === 'down' ? 2 : 0;
  const bx = CX + sx, top = (x, y) => [x + lean, y + by];
  const [shx, shy] = top(bx + 1, 38); // shoulder line centre

  // 1. The train: quilt dragging behind her (to the left), darker, under everything.
  poly(P, [[bx - 24, FLOOR - 12], [bx - 37 + hem % 2, FLOOR - 2], [bx - 36, FLOOR], [bx - 12, FLOOR]], (x, y) => {
    const v = (y - (FLOOR - 6)) / 7, u = (x - (bx - 26)) / 14;
    return y === FLOOR - 1 && (x + hem) % 3 === 0 ? FROST : tone(PATCH[(Math.floor((x + 40) / 8)) % 2 ? 0 : 1], u * 0.6 - 0.2, v, 0.6);
  });

  // 2. The far arm (her right, behind the quilt edge): gaunt cold clay, long fingers.
  const fsx = shx - 11, fsy = shy + 3;
  const fh = reach === 'claw' ? [bx - 30, shy - 6] : reach === 'fwd' ? [bx - 18, shy + 14] : [bx - 6, shy + 16];
  if (reach !== 'rest') {
    limb(P, fsx, fsy, fh[0], fh[1], 2.2, CCLAY, 1, 10);
    ball(P, fh[0], fh[1], 2.4, 2.2, CCLAY, 0);
    fingers(P, fh[0], fh[1], reach === 'claw' ? -2.4 : -2.9, 6, 0.38);
  }

  // 3. The quilt: a long bell from narrow shoulders to a wide hem, patchwork shaded as a cone, stitched in frost.
  const hemY = (x) => FLOOR - 1 + Math.round(Math.sin((x + hem * 3) * 0.55) * 1.2);
  const qL0 = shx - 12, qR0 = shx + 12, qL1 = bx - 30, qR1 = bx + 29;
  for (let y = shy; y <= FLOOR + 1; y++) {
    const t = (y - shy) / (FLOOR - shy);
    const l = Math.round(qL0 + (qL1 - qL0) * Math.pow(t, 0.8)), r = Math.round(qR0 + (qR1 - qR0) * Math.pow(t, 0.8));
    const mid = (l + r) / 2, hw = (r - l) / 2;
    for (let x = l; x <= r; x++) {
      if (y > hemY(x)) continue;
      const u = Math.max(-0.95, Math.min(0.95, (x + 0.5 - mid) / hw));
      // Patch grid: rows 7 high, staggered columns 8 wide, following the cone a little.
      const row = Math.floor((y - shy) / 7), colX = x - mid + (row % 2) * 4 + 40;
      const col = Math.floor(colX / 8), cell = (col * 5 + row * 3 + (col * row) % 3) % 4;
      const seamY = (y - shy) % 7 === 0, seamX = Math.floor(colX) % 8 === 0;
      const fold = Math.sin((x - mid) * 0.7 + t * 2) * 0.12; // soft vertical folds
      let c = tone(PATCH[cell], u * 0.6 + fold, -0.25 + t * 0.5, Math.sqrt(1 - u * u), t > 0.85 ? -1 : 0);
      if (seamY || seamX) c = ((x + y) % 3 === 0 && u < 0.35 && t < 0.9) ? (u < -0.3 ? FROST : IR[2]) : tone(PATCH[1], u, 0, 0.6);
      px1(P, x, y, c);
    }
  }
  // Frost along the hem (where it drags on the ice) and down the leading edge.
  for (let x = qL1 + 2; x <= qR1 - 2; x += 1) if ((x * 7 + hem) % 3 !== 0) px1(P, x, hemY(x) - 1, (x % 4 === 0) ? BONE : FROST);

  // 4. Her banked heart: the quilt parts over an iron grate of coals barely alight.
  const gy0 = shy + 18, gy1 = FLOOR - 14;
  poly(P, [[bx + 5, gy0], [bx + 8, gy0], [bx + 15, gy1], [bx - 1, gy1]], (x, y) => SO[(x + y) % 5 === 0 ? 1 : 0]);
  // The quilt's parted edges, turned back: a lighter lining.
  line(P, bx + 4, gy0, bx - 2, gy1, CCLAY[3]); line(P, bx + 9, gy0, bx + 16, gy1, CCLAY[2]); P.r(bx - 2, gy1 + 1, 19, 1, IR[2]); P.r(bx - 2, gy1 + 2, 19, 1, IR[0]);
  // Grate bars, then the coals in it.
  for (let k = 0; k < 3; k++) { const gx = bx + 3 + k * 4; line(P, gx + 2, gy0 + 4, gx - 1 + k * 1.5, gy1, IR[1]); }
  const coalCol = [[CMRUST, FI[0]], [FI[1], CMRUST], [FI[3], FI[2]]][heart];
  [[6, 12], [5, 16], [8, 17], [3, 21], [6, 21], [10, 22], [2, 25], [5, 26], [9, 26], [12, 25], [4, 24], [7, 24]].forEach(([dx, dy], i) => {
    const x = bx + dx, y = gy0 + dy;
    if (heart === 0 && i % 3 === 1) { px1(P, x, y, SO[3]); return; } // ash where it has gone out
    glow(P, x, y, coalCol[i % 2]); if (i % 2 === 0) px1(P, x + 1, y, heart === 2 ? FI[1] : FI[0]);
  });
  if (heart === 2) [[6, 10], [5, 7], [7, 4]].forEach(([dx, dy]) => glow(P, bx + dx, gy0 + dy, FI[2])); // a lick of flame

  // 5. Shoulders and the high quilted collar, rimed white on top.
  ball(P, shx, shy + 1, 13, 5, PATCH[0], 0);
  glazeTop(P, shx, shy + 1, 13, 5, 3, RIME, 4);
  [-11, -7, -2, 4, 9, 12].forEach((dx, i) => icicle(P, shx + dx, shy + 5, 2 + (i % 3)));
  // The collar: two quilted wings standing up behind her head.
  poly(P, [[shx - 12, shy], [shx - 9, shy - 13], [shx - 3, shy - 6], [shx - 2, shy + 1]], (x, y) => tone(PATCH[1], -0.6, (y - shy) / 14, 0.6));
  poly(P, [[shx + 12, shy], [shx + 10, shy - 12], [shx + 4, shy - 6], [shx + 3, shy + 1]], (x, y) => tone(PATCH[1], 0.4, (y - shy) / 14, 0.6, -1));
  line(P, shx - 9, shy - 13, shx - 12, shy, FROST); line(P, shx + 10, shy - 12, shx + 12, shy, IR[2]);

  // 6. The head: a long, gaunt cold-clay face, soot hair swept up under the crown.
  const [hx, hy] = top(bx + 3, 25);
  ball(P, hx - 1, hy - 3, 7.5, 6, HAIR, 0); // hair behind
  post(P, hx - 2, hy + 4, hx + 2, hy + 8, CCLAY, -1); // neck
  ball(P, hx, hy + 1, 6, 8, CCLAY, 0);
  ball(P, hx - 3, hy - 5, 5.5, 3, HAIR, 1); // the swept-up front of it
  // Sunken eyes looking right, frost-and-bone points in black sockets.
  P.r(hx, hy - 1, 2, 2, SO[0]); P.r(hx + 4, hy - 1, 2, 2, SO[0]);
  glow(P, hx + 1, hy, mouth ? BONE : FROST); glow(P, hx + 5, hy, mouth ? BONE : FROST);
  px1(P, hx - 1, hy + 3, SO[3]); px1(P, hx + 5, hy + 3, SO[3]); // hollow cheeks
  px1(P, hx + 6, hy + 2, CCLAY[4]); // the line of her nose
  if (mouth) { P.r(hx + 1, hy + 4, 3, 3, SO[0]); px1(P, hx + 2, hy + 5, SO[1]); } // open, drinking the light
  else P.r(hx + 1, hy + 5, 4, 1, SO[1]); // a thin unsmiling line
  [[-4, 0], [-4, 1], [-5, 2]].forEach(([dx, dy]) => px1(P, hx + dx, hy + dy, RIME[4])); // frost on her cheek

  // 7. The crown: a band of cold iron with fire-dog spikes, the banked ember dull in each tip, icicles below.
  const cy = hy - 8;
  P.r(hx - 7, cy, 15, 2, IR[1]); P.r(hx - 7, cy, 15, 1, IR[3]);
  [[-6, 4], [-3, 6], [0, 8], [3, 6], [6, 4]].forEach(([dx, h], i) => {
    post(P, hx + dx, cy - h, hx + dx + 1, cy - 1, IRON, i === 2 ? 1 : 0);
    px1(P, hx + dx, cy - h - 1, IR[3]);
    glow(P, hx + dx + (i % 2), cy - h, heart === 2 ? FI[2] : CMRUST);
  });
  icicle(P, hx - 7, cy + 2, 3); icicle(P, hx + 7, cy + 2, 2); // icicles off the band's ends (not over her face)

  // 8. The near arm and the snuffer: a long dark pole, the Snuffers' bell on the end.
  const nsx = shx + 11, nsy = shy + 3;
  let hand, tip;
  if (staff === 'up') { hand = [nsx + 2, nsy - 12]; tip = [hand[0] + 5, hand[1] - 20]; }
  else if (staff === 'down') { hand = [nsx + 10, nsy + 7]; tip = [hand[0] + 13, hand[1] + 11]; }
  else { hand = [nsx + 7, nsy + 14]; tip = [hand[0] + 3, hand[1] - 40]; }
  const ux = tip[0] - hand[0], uy = tip[1] - hand[1], ul = Math.hypot(ux, uy), nx = ux / ul, ny = uy / ul;
  const butt = staff === 'rest' ? [hand[0] - nx * 36, hand[1] - ny * 36] : [hand[0] - nx * 9, hand[1] - ny * 9];
  line(P, butt[0], butt[1], tip[0], tip[1], WOOD[1]); line(P, butt[0] + 1, butt[1], tip[0] + 1, tip[1], WOOD[3]);
  // The bell hangs off a little crook at the top, mouth down (out ahead when swung down).
  const bdir = staff === 'down' ? [0.35, 1] : [0.15, 1], bl = Math.hypot(...bdir), bdx = bdir[0] / bl, bdy = bdir[1] / bl;
  const bt = [tip[0] + nx * 2 + 3, tip[1] + ny * 2]; // the crook
  line(P, tip[0], tip[1], bt[0], bt[1], IR[2]);
  const bc = [bt[0] + bdx * 5, bt[1] + bdy * 5], bpx = -bdy, bpy = bdx;
  ball(P, bc[0], bc[1], 4, 4, IRON, 1);
  poly(P, [[bc[0] - bpx * 4, bc[1] - bpy * 4], [bc[0] + bpx * 4, bc[1] + bpy * 4], [bc[0] + bpx * 6 + bdx * 4, bc[1] + bpy * 6 + bdy * 4], [bc[0] - bpx * 6 + bdx * 4, bc[1] - bpy * 6 + bdy * 4]],
    (x, y) => tone(IRON, (x + 0.5 - bc[0]) / 6, 0, 0.7));
  line(P, bc[0] - bpx * 6 + bdx * 4, bc[1] - bpy * 6 + bdy * 4, bc[0] + bpx * 6 + bdx * 4, bc[1] + bpy * 6 + bdy * 4, IR[3]); // the flared rim
  line(P, bc[0] - bpx * 5 + bdx * 5, bc[1] - bpy * 5 + bdy * 5, bc[0] + bpx * 5 + bdx * 5, bc[1] + bpy * 5 + bdy * 5, SO[0]); // its dark mouth
  px1(P, Math.round(bt[0] - 1), Math.round(bt[1] + 1), FROST); // rime glint on its shoulder
  // The arm over the pole: gaunt clay, long fingers round it.
  limb(P, nsx, nsy, hand[0], hand[1], 2.4, CCLAY, -1, 10);
  ball(P, hand[0], hand[1], 2.6, 2.4, CCLAY, 1);
  for (let k = -1; k <= 1; k++) px1(P, hand[0] + 2, hand[1] + k, CCLAY[4]);

  // 9. Wind: cold motes of light drawn in from round her toward the bell and her open mouth.
  if (motes) {
    const ring = [[-34, -18], [-30, -30], [-16, -38], [22, -36], [30, -22], [-36, -4], [32, -6], [12, -44]];
    ring.forEach(([dx, dy], i) => { const k = 0.25 * ((i + motes) % 4); glow(P, Math.round(bx + dx * (1 - k)), Math.round(hy + 6 + dy * (1 - k)), i % 3 ? FROST : BONE); });
  }
  // Atk: the snuffer clapped down, a frost puff bursting out under the bell.
  if (staff === 'down') {
    const mx = bc[0] + bdx * 7, my = bc[1] + bdy * 7;
    [[0, 2], [-3, 3], [3, 3], [-5, 1], [5, 1], [-2, 5], [2, 5], [-6, 4], [6, 4], [0, 6]].forEach(([dx, dy], i) => (i < 5 ? glow : px1)(P, Math.round(mx + dx), Math.round(my + dy), i % 2 ? FROST : BONE));
  }
}

let _queen = null;
/** The Banked Queen's pixel set, keyed by her 2D texture key (renderer.ts PIX). */
export function queenSets() {
  if (_queen) return _queen;
  const make = (o) => lazy(() => { const P = new Pix(BQ.W, BQ.H, BQ.ox, BQ.oy); bankedQueen(P, o); return finalize(P, false); });
  const s = {};
  // A slow glide: she barely bobs, the hem ripples and her banked coals flicker.
  [0, 1, 2, 3].forEach((n) => { s[n] = make({ sx: [0, 1, 0, -1][n], by: [0, 0, 1, 0][n], hem: n, heart: n === 2 ? 1 : 0 }); });
  // Snuff / the Long Night: snuffer raised, far hand clawed out, light drawn in, her heart brightening on it.
  s.wind = make({ staff: 'up', reach: 'claw', heart: 2, mouth: 1, motes: 1, by: -1 });
  // The blow: the snuffer clapped down out in front, frost bursting under it.
  s.atk = make({ staff: 'down', reach: 'fwd', heart: 1, by: 1, hem: 1 });
  // Free sprite (tools/kit/kitbosses.py, credits in docs/art/credits.md) over the drawn frames, by key; no glow rim on it.
  kitAll(s, QUEEN_KIT, KIT_FOE_K); KIT_NO_RIM.add('nhevra');
  _queen = { nhevra: s };
  return _queen;
}
