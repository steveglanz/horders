// style: palette-only
// @ts-nocheck
/**
 * The Coldmarrow's foes as pixel art (HD-2D step 4e, 30 Nov; docs/art/hd2d-direction.md), on the same texel as the
 * heroes and the Kiln/Foundry foes (foes48.ts FOE_PX), shaded with art.ts's ball/post/pipe from a top-left light and
 * outlined by finalize(). Kept in its own file so the places' passes don't all edit one list; the renderer merges
 * coldSets() into foeSets().
 *
 * world.md: "Frost on clay. Your coal is the only light." The Rimehound and the Frost Jar are Court clay gone cold
 * (grey, brittle, rimed); the Snuffer and the Hoarfrost Weaver are the Banked Queen's servants (they drink light and
 * weave frost); the Dimhorn is a thing of the dark that carries a horn (the 3D view draws the horn on its crown, so the
 * body here has only the socket). Everything is cold except the warm seams the coal can find. The Coldmarrow is the
 * darkest floor, so every foe here is lit pale on top (rime and frost), never a dark body on black. Eyes are frost and
 * bone, never the Interrupt blue. Frames: walk 0-3, `wind` (shown while a swing or cast winds up) and `atk` (the blow).
 */
import { MASTER, ACCENTS } from '../style';
import { Pix, finalize, lazy, ball, post, px1, tone } from './art';
import { poly, line, glazeTop } from './foes48';
import { kitAll, KIT_FOE_K } from './kit';
import { RHOUND_KIT, SNUFF_KIT, FJAR_KIT, WEAVER_KIT, DIMHORN_KIT } from './kitsprites';

const { soot: SO, clay: CL, fire: FI, hearth: HE, iron: IR } = MASTER;
const [FROST, CMRUST] = ACCENTS.coldmarrow;
const SLATE = ACCENTS.wrackline[0], [STEEL, WHET] = ACCENTS.hammerdeep;
const BONE = HE[1];
/** Clay gone cold: grey where the Kiln's is terracotta, frost-pale where the light catches it. */
const CCLAY = [SO[2], SO[3], SO[4], WHET, IR[3], FROST];
/** Rime glaze: slate where thick, frost and bone on top. */
const RIME = [SO[1], SLATE, STEEL, IR[3], FROST, BONE];
/** Ice: icicles, the Frost Jar's fist, the Weaver's spindle. */
const ICE = [STEEL, IR[3], FROST, BONE];
/** Soot glaze with a cold steel sheen (the Snuffer's bell, the Dimhorn). */
const DARK = [SO[0], SO[1], IR[0], SLATE, STEEL, IR[2]];

/** A glowing pixel (on the glow mask, so it blooms): cold eyes, the Weaver's lace. */
const glow = (P, x, y, c = FROST) => px1(P, x, y, c, 1);
/** A short icicle hanging (dir 1) or standing (dir -1) from x, y, len pixels long. */
function icicle(P, x, y, len, dir = 1) {
  for (let i = 0; i < len; i++) px1(P, x, y + i * dir, i === len - 1 ? BONE : ICE[i === 0 ? 1 : 2]);
}
/** A filled shape shaded as if it were the front of an ellipsoid at cx, cy (for poly()). */
const shadeIn = (ramp, cx, cy, rx, ry, lift = 0) => (x, y) => {
  const u = Math.max(-0.95, Math.min(0.95, (x + 0.5 - cx) / rx)), v = Math.max(-0.95, Math.min(0.95, (y + 0.5 - cy) / ry));
  return tone(ramp, u, v, Math.sqrt(Math.max(0.05, 1 - u * u - v * v)), lift);
};

/* ---------- Rimehound: a low hound of cold clay, rime down its back, a ridge of icicles, a sliver of ember inside ---------- */
const RHOUND = { W: 32, H: 22 };
/** o: legs [front, back] stride, by (body drop), hy (head drop), jaw 0-2, lean (body x), tail (plume lift), breath. */
function rimehound(P, o = {}) {
  const [fs, bs] = o.legs ?? [0, 0], by = o.by ?? 0, hy = (o.hy ?? 0) + by + 1, jaw = o.jaw ?? 1, lx = o.lean ?? 0;
  const leg = (x, s, lift) => { post(P, x + s, 12 + by, x + 1 + s, 19, CCLAY, lift); P.r(x + s, 19, 3, 1, CCLAY[2 + lift]); px1(P, x + s + 2, 19, FROST); };
  leg(7 + lx, -bs, -2); leg(18 + lx, -fs, -2);
  // Tail: a stiff frozen plume, icier to the tip.
  const tl = o.tail ?? 0;
  [[5, 10], [4, 9], [3, 8 - tl], [2, 7 - tl], [1, 6 - tl]].forEach(([x, y], i) => { px1(P, x + lx, y + by, ICE[Math.min(3, i)]); if (i < 3) px1(P, x + lx, y + by + 1, ICE[0]); });
  // Body and chest: cold clay, the chest deeper.
  ball(P, 11 + lx, 11 + by, 7, 3.6, CCLAY, -1);
  ball(P, 17 + lx, 10.5 + by, 4.2, 4.2, CCLAY);
  // Rime glaze down the back.
  glazeTop(P, 11 + lx, 11 + by, 7, 3.6, 2, RIME, 4);
  glazeTop(P, 17 + lx, 10.5 + by, 4.2, 4.2, 2, RIME, 2);
  // The ridge of icicles along the spine, standing up off the rime.
  [[7, 3], [10, 4], [13, 3], [16, 4]].forEach(([x, h]) => icicle(P, x + lx, 7 + by - (x > 14 ? 1 : 0), h, -1));
  // A frost crack along the flank, a sliver of ember deep in it (why a kill feeds your coal).
  [[8, 12], [9, 12], [10, 13], [12, 12], [13, 13]].forEach(([x, y]) => px1(P, x + lx, y + by, STEEL));
  px1(P, 11 + lx, 13 + by, FI[1], 1); px1(P, 11 + lx, 12 + by, CMRUST);
  // Head: a blocky skull with a long snout, ears laid back, one frost eye under a dark brow.
  const hx = 21 + lx;
  ball(P, hx, 7 + hy, 3.6, 3.1, CCLAY, 1);
  glazeTop(P, hx, 7 + hy, 3.6, 3.1, 1, RIME, 1);
  px1(P, hx - 3, 3 + hy, ICE[2]); px1(P, hx - 4, 3 + hy, ICE[1]); px1(P, hx - 2, 4 + hy, CCLAY[3]);
  P.r(hx + 2, 6 + hy, 4, 2, CCLAY[4]); P.r(hx + 2, 8 + hy, 4, 1, CCLAY[2]); px1(P, hx + 2, 6 + hy, FROST);
  px1(P, hx + 5, 6 + hy, SO[1]);
  glow(P, hx + 1, 6 + hy, BONE); px1(P, hx, 6 + hy, SO[1]); px1(P, hx + 1, 5 + hy, SO[2]);
  // Jaw: shut, open or wide; icicle teeth.
  const jy = 9 + hy + jaw;
  P.r(hx + 1, jy, 4, 1, CCLAY[2]);
  if (jaw > 0) {
    P.r(hx + 2, 9 + hy, 3, jaw, SO[0]);
    px1(P, hx + 3, 9 + hy, BONE); px1(P, hx + 5, 9 + hy, BONE); px1(P, hx + 4, jy - 1, BONE);
  } else px1(P, hx + 3, jy - 1, BONE);
  // Its breath, frozen in the air in front of the bite.
  if (o.breath) [[hx + 6, 9 + hy], [hx + 7, 8 + hy], [hx + 8, 10 + hy], [hx + 9, 9 + hy]].forEach(([x, y], i) => px1(P, x, y, i % 2 ? FROST : BONE));
  leg(9 + lx, bs, 0); leg(16 + lx, fs, 0);
  px1(P, hx - 2, 9 + hy, SLATE); px1(P, hx - 2, 10 + hy, STEEL);
}

/* ---------- Snuffer: a soot-glazed snuffer bell drifting on its own smoke, its open mouth a pale ring that drinks light ---------- */
const SNUFF = { W: 28, H: 32 };
/** o: sway (smoke x), by (bob), lean (bell tipped forward, px at the crown), mouth (ring radius), drink (motes pulled in). */
function snuffer(P, o = {}) {
  const sw = o.sway ?? 0, by = o.by ?? 0, ln = o.lean ?? 0, m = o.mouth ?? 2;
  // Smoke under the bell: wisps trailing back and down, thinning to nothing.
  for (let y = 22; y <= 30; y++) {
    const k = (y - 22) / 8, x0 = Math.round(8 + k * 2 - sw * k * 2), w = Math.round(12 - k * 9);
    for (let x = x0; x < x0 + w; x++) if ((x + y) % 2 === 0 || k < 0.35) px1(P, x, y + Math.round(by * (1 - k)), k < 0.5 ? DARK[2] : DARK[1]);
  }
  [[6 - sw, 26], [4 - sw, 29], [20, 27 + sw]].forEach(([x, y]) => px1(P, x, y, DARK[2]));
  // The bell, tipped forward by `lean` (a shear: the crown moves, the rim stays).
  const S = (pts) => pts.map(([x, y]) => [x + ln * (23 - y) / 20, y + by]);
  const bell = S([[10, 3], [14, 3], [19, 8], [23, 14], [25, 20], [23, 23], [15, 24], [6, 22], [4, 16], [6, 9]]);
  poly(P, bell, shadeIn(DARK, 13 + ln * 0.5, 12 + by, 11, 12, 1));
  // Rime on its crown and shoulder.
  poly(P, S([[10, 3], [14, 3], [18, 7], [15, 7], [12, 6], [8, 8], [7, 8]]), shadeIn(RIME, 11 + ln * 0.5, 4 + by, 6, 4, 1));
  [[16, 8], [18, 9], [8, 9]].forEach(([x, y]) => px1(P, Math.round(x + ln * (23 - y) / 20), y + by, FROST));
  // The handle ring on top, as a candle snuffer has.
  const kx = Math.round(12 + ln), ky = 1 + by;
  [[kx - 1, ky], [kx, ky - 1], [kx + 1, ky], [kx, ky + 1]].forEach(([x, y]) => px1(P, x, y, ICE[1]));
  // The brim, a lighter lip all round.
  line(P, 6 + Math.round(ln * 0.05), 22 + by, 15, 24 + by, STEEL); line(P, 15, 24 + by, 23, 23 + by, IR[2]);
  // The open mouth: a dark hollow under the brim's front, a pale ring in it that pulls inward, needle teeth.
  const mx = Math.round(19 + ln * 0.4), my = Math.round(16 + by);
  ball(P, mx, my, 4.6, 5.4, [SO[0], SO[0], SO[1]]);
  // (a clean one-pixel ellipse ring: pixels whose distance from the centre is within half a pixel of the radius)
  for (let y = my - 5; y <= my + 6; y++) for (let x = mx - 5; x <= mx + 5; x++) {
    const d = Math.hypot((x + 0.5 - mx - 0.5) / m, (y + 0.5 - my - 1) / (m * 0.85));
    if (Math.abs(d - 1) * m < 0.55) glow(P, x, y, y < my + 1 ? BONE : FROST);
  }
  // Three needle teeth hanging into the ring from its top.
  [-1, 0, 1].forEach((k) => px1(P, mx + k, Math.round(my + 1 - m * 0.85) + 1, BONE));
  // Slanted eyes over the mouth.
  glow(P, mx - 3, my - 4, FROST); glow(P, mx - 2, my - 4, BONE); glow(P, mx - 1, my - 3, FROST);
  glow(P, mx + 3, my - 4, FROST); glow(P, mx + 2, my - 4, BONE); glow(P, mx + 1, my - 3, FROST);
  // Drinking light: motes streaming into the ring from in front.
  if (o.drink) [[mx + 6, my - 2], [mx + 8, my + 1], [mx + 5, my + 3], [mx + 7, my - 4], [mx + 4, my + 5]].forEach(([x, y], i) => px1(P, Math.min(27, x), y, i % 2 ? CL[3] : FI[3], 1));
}

/* ---------- Frost Jar: a big storage jar of clay gone cold, lid knocked askew like a helm, a fanged crack for a mouth ---------- */
const JAR = { W: 46, H: 46 };
/** o: sw (stride), by (bob), arms 'down' | 'up' (raised for the slam) | 'slam'. */
function frostJar(P, o = {}) {
  const sw = o.sw ?? 0, by = o.by ?? 0, arms = o.arms ?? 'down';
  // Two stumpy feet, frosted at the toes.
  [[16 - sw, -1], [30 + sw, 0]].forEach(([x, t]) => { ball(P, x, 42, 5, 2.8, CCLAY, t); px1(P, x + 2, 41, FROST); px1(P, x + 3, 41, BONE); });
  // Arms: thick clay, the back fist plain, the front one cased in ice.
  const A = arms === 'up' ? [[11, 21, 7, 6], [36, 21, 40, 4]] : arms === 'slam' ? [[11, 23, 9, 41], [36, 23, 41, 41]] : [[11, 21, 6, 33], [36, 21, 41, 32]];
  const arm = (sx, sy, ex, ey, fist, ice) => {
    for (let i = 0; i <= 6; i++) ball(P, sx + (ex - sx) * i / 6, sy + by + (ey - sy) * i / 6, 2.2, 2.2, CCLAY, ice ? 0 : -1);
    if (ice) { ball(P, ex, ey + by, fist + 0.6, fist, ICE, 0); px1(P, Math.round(ex - 1), Math.round(ey + by - fist + 1), BONE); px1(P, Math.round(ex + 1), Math.round(ey + by), FROST); }
    else ball(P, ex, ey + by, fist, fist, CCLAY, 0);
  };
  arm(A[0][0], A[0][1], A[0][2], A[0][3], 3.2, false);
  // The jar: a fat belly, rimed over the shoulders with frozen drips.
  ball(P, 23, 27 + by, 14, 13, CCLAY);
  glazeTop(P, 23, 27 + by, 14, 13, 8, RIME, 6);
  // Hairline frost cracks through the clay: the seams a coal's light finds (a warm rust under the frost).
  [[[12, 29], [13, 31], [14, 32], [13, 34], [14, 35]], [[19, 35], [20, 36], [21, 37], [20, 38]], [[33, 20], [32, 21], [32, 22]]].forEach((c) => c.forEach(([x, y], i) => px1(P, x, y + by, i === 1 ? CMRUST : STEEL)));
  // The belly crack: a jagged mouth, dark and cold inside, icicle fangs top and bottom.
  poly(P, [[26, 29], [29, 28], [32, 29], [35, 27.5], [38, 29], [37.5, 32], [34, 33.5], [30, 32.5], [27, 33]].map(([x, y]) => [x, y + by]), SO[0]);
  [[27, 2], [30, 3], [33, 2], [36, 3]].forEach(([x, l]) => icicle(P, x, 29 + by, l, 1));
  [[29, 2], [32, 2], [35, 2]].forEach(([x, l]) => icicle(P, x, 32 + by, l, -1));
  glow(P, 31, 31 + by, SLATE);
  // Icicles off the shoulders' rime.
  icicle(P, 11, 25 + by, 3); icicle(P, 36, 24 + by, 4); icicle(P, 15, 28 + by, 2);
  // Neck, the dark gap under the lid, and two cold slit eyes in it.
  post(P, 16, 9 + by, 30, 14 + by, CCLAY, 1);
  P.r(18, 10 + by, 13, 3, SO[0]);
  glow(P, 24, 11 + by, FROST); glow(P, 25, 11 + by, BONE); glow(P, 28, 12 + by, FROST); glow(P, 29, 12 + by, BONE);
  // The lid: a domed clay cap slid forward and down over the brow, rimed white, icicles off its front edge.
  poly(P, [[13, 9], [15, 5], [21, 2.5], [28, 3], [33, 6], [36, 11], [34, 11.5], [24, 10], [14, 10.5]].map(([x, y]) => [x, y + by]), shadeIn(CCLAY, 23, 6 + by, 12, 5, 1));
  glazeTop(P, 24, 9 + by, 11, 6, 2, RIME, 3);
  ball(P, 21, 2 + by, 1.6, 1.3, RIME, 1);
  icicle(P, 35, 12 + by, 3); icicle(P, 32, 11 + by, 2); icicle(P, 16, 11 + by, 2);
  // Front arm in front of the jar.
  arm(A[1][0], A[1][1], A[1][2], A[1][3], 3.8, true);
  if (arms === 'slam') [[5, 43], [8, 44], [38, 44], [44, 43], [42, 40], [3, 41], [45, 41]].forEach(([x, y], i) => px1(P, x, y, i % 2 ? FROST : BONE));
}

/* ---------- Hoarfrost Weaver: a tall narrow figure in a rimed clay robe, spinning threads of frost off an ice spindle ---------- */
const WEAVER = { W: 34, H: 42 };
/** o: by (bob), hem (flutter), spin (thread phase 0-3), pose 'hold' | 'raise' (Frost Lace cast) | 'throw'. */
function weaver(P, o = {}) {
  const by = o.by ?? 0, hem = o.hem ?? 0, sp = o.spin ?? 0, pose = o.pose ?? 'hold';
  // A loose thread trailing from the spindle to the ground.
  const sx = pose === 'raise' ? 25 : pose === 'throw' ? 28 : 27, sy = (pose === 'raise' ? 9 : 21) + by;
  if (pose === 'hold') for (let y = sy + 6; y < 40; y++) px1(P, Math.round(sx + 1 + Math.sin(y * 0.5 + sp) * 1.5), y, (y + sp) % 3 ? STEEL : FROST);
  // Back arm, holding the thread.
  line(P, 11, 17 + by, pose === 'raise' ? 9 : 8, (pose === 'raise' ? 9 : 24) + by, SLATE);
  // The robe: tall and narrow, a rimed clay glaze, frayed at the hem into icicle points.
  const robe = [[12, 10], [19, 10], [22, 17], [24, 38 + hem], [21, 36], [18, 39 - hem], [15, 36], [12, 39 + hem], [9, 37], [10, 17]].map(([x, y]) => [x, y + (y < 30 ? by : 0)]);
  poly(P, robe, shadeIn(RIME, 15, 20 + by, 10, 18, -1));
  // A seam of frost down the robe's front edge.
  line(P, 18, 18 + by, 20, 36, FROST); line(P, 17, 18 + by, 19, 36, ICE[0]);
  [[10, 38], [13, 40], [16, 37], [19, 40], [22, 39]].forEach(([x, y], i) => px1(P, x, y + (i % 2 ? -hem : hem), i % 2 ? ICE[2] : BONE));
  // Hood, a dark face in it and two cold eyes.
  ball(P, 15, 8 + by, 5.4, 5.6, RIME, 0);
  ball(P, 17, 9 + by, 2.8, 3.2, [SO[0], SO[0], SO[1]]);
  glow(P, 16, 8 + by, BONE); glow(P, 18, 8 + by, FROST);
  px1(P, 12, 3 + by, BONE); px1(P, 13, 3 + by, FROST);
  // Near arm reaching out to the spindle.
  line(P, 19, 16 + by, sx - 2, sy + 1, STEEL); line(P, 19, 17 + by, sx - 2, sy + 2, SLATE);
  // The spindle: a shaft of ice with a whorl, threads wound round it, turning.
  line(P, sx, sy - 6, sx, sy + 6, ICE[2]); px1(P, sx, sy - 6, BONE);
  ball(P, sx, sy + 4, 2.2, 1.2, ICE, 0);
  for (let k = 0; k < 3; k++) {
    const yy = sy - 3 + k * 2.5;
    for (let a = 0; a < 10; a++) { const t = a / 10 * Math.PI * 2; const bright = (a + sp * 2 + k * 3) % 10 < 3; px1(P, Math.round(sx + Math.cos(t) * 3), Math.round(yy + Math.sin(t) * 1), bright ? BONE : FROST, bright ? 1 : 0); }
  }
  // Frost Lace: a ring of lace flung out round the raised spindle, glowing.
  if (pose === 'raise') for (let a = 0; a < 28; a++) { const t = a / 28 * Math.PI * 2; if (a % 3 !== 2) glow(P, Math.round(sx + Math.cos(t) * 7), Math.round(sy + Math.sin(t) * 6), a % 4 ? FROST : BONE); }
  // The thread thrown at its mark.
  if (pose === 'throw') { line(P, sx + 2, sy, 33, sy - 2, FROST, 1); [[31, sy - 4], [32, sy], [33, sy - 1]].forEach(([x, y]) => glow(P, x, y, BONE)); }
}

/* ---------- Dimhorn: a thin stooped thing of the dark on long jointed legs, bone spines, a needle-toothed skull ---------- */
const DIM = { W: 34, H: 40 };
/** o: st (stride), by (bob), rear (head back, 0-1), jaw 0-2, claws 'low' | 'up' | 'slash'. */
function dimhorn(P, o = {}) {
  const st = o.st ?? 0, by = o.by ?? 0, rear = o.rear ?? 0, jaw = o.jaw ?? 0, cl = o.claws ?? 'low';
  // Long jointed legs, the far one darker: hip, knee forward, foot.
  const leg = (s, c1, c2) => { line(P, 15, 25 + by, 18 + s * 0.4, 31 + by, c1); line(P, 16, 25 + by, 19 + s * 0.4, 31 + by, c1); line(P, 18 + s * 0.4, 31 + by, 15 + s, 38, c2); line(P, 19 + s * 0.4, 31 + by, 16 + s, 38, c2); px1(P, Math.round(17 + s), 38, BONE); };
  leg(-st, DARK[1], DARK[2]);
  // Far arm, a hooked talon.
  const arm = (ex, ey, c) => { line(P, 18, 19 + by, ex, ey + by, c); px1(P, ex + 1, ey + by + 1, BONE); px1(P, ex + 1, ey + by + 2, BONE); px1(P, ex, ey + by + 3, WHET); };
  const C = cl === 'up' ? [[21, 9], [24, 8]] : cl === 'slash' ? [[28, 22], [30, 18]] : [[22, 27], [25, 26]];
  arm(C[0][0], C[0][1], DARK[2]);
  // The body: a hunched, narrow torso, its crown (where the horn sits, 3D) the highest point.
  ball(P, 15, 19 + by, 6, 6.5, DARK, 1);
  ball(P, 15, 25 + by, 3.5, 2.5, DARK, 0);
  // Bone spines down the back, pale so it reads on the dark floor.
  [[9, 15], [8, 18], [8, 21], [9, 24]].forEach(([x, y], i) => { px1(P, x, y + by, BONE); px1(P, x - 1, y + by - 1, i % 2 ? WHET : BONE); });
  // The horn's socket: a bone collar on the crown (the horn itself is the 3D view's).
  P.r(11, 11 + by, 4, 2, WHET); px1(P, 12, 11 + by, BONE); px1(P, 13, 11 + by, BONE);
  // Frost on the shoulders.
  [[13, 13], [16, 13], [18, 14]].forEach(([x, y]) => px1(P, x, y + by, FROST));
  // The skull, thrust forward on a thin neck: pale bone, cold eyes, a jaw of needle teeth. Tips back as it calls.
  const hx = 23 - Math.round(rear * 2), hy = 13 + by - Math.round(rear * 3);
  line(P, 19, 16 + by, hx - 1, hy + 2, DARK[3]);
  ball(P, hx, hy, 3.6, 3, [WHET, IR[3], BONE, BONE], 0);
  P.r(hx - 1, hy - 1, 3, 2, SO[0]);
  glow(P, hx, hy - 1, FROST); glow(P, hx + 1, hy, BONE);
  const jy = hy + 3;
  P.r(hx - 1, jy, 5, 1 + jaw, SO[0]);
  for (let x = hx - 1; x <= hx + 3; x += 2) { px1(P, x, jy, BONE); if (jaw) px1(P, x + 1, jy + jaw, BONE); }
  P.r(hx - 1, jy + 1 + jaw, 5, 1, WHET);
  leg(st, DARK[2], DARK[4]);
  arm(C[1][0], C[1][1], DARK[4]);
  if (cl === 'slash') [[32, 15], [33, 19], [32, 23]].forEach(([x, y]) => px1(P, x, y + by, FROST));
}

const TROT = [[2, -2], [0, 0], [-2, 2], [0, 0]];
const BOB = [0, 1, 0, 1];
let _cold = null;
/** Pixel sets for the Coldmarrow's foes, by 2D texture key, frames like foes48.ts's (walk 0-3, wind, atk). */
export function coldSets() {
  if (_cold) return _cold;
  const make = (S, draw, o) => lazy(() => { const P = new Pix(S.W, S.H, 0, 0); draw(P, o); return finalize(P, false); });
  const rh = {}, sn = {}, fj = {}, hw = {}, dh = {};
  TROT.forEach((legs, n) => {
    rh[n] = make(RHOUND, rimehound, { legs: [legs[0] * 1.5, legs[1] * 1.5], by: BOB[n], jaw: n % 2, tail: n % 2 });
    // The Snuffer drifts: its bell bobs, its smoke sways, its ring pulses.
    sn[n] = make(SNUFF, snuffer, { sway: [0, 1, 0, -1][n], by: n % 2, mouth: [2, 2.5, 3, 2.5][n] });
    fj[n] = make(JAR, frostJar, { sw: [1, 0, -1, 0][n], by: BOB[n] });
    hw[n] = make(WEAVER, weaver, { by: BOB[n], hem: n % 2, spin: n });
    dh[n] = make(DIM, dimhorn, { st: [3, 0, -3, 0][n], by: BOB[n], jaw: n === 2 ? 1 : 0 });
  });
  // Rimehound's lunge: crouched head low, then the bite down its lane, breath frozen in front of it.
  rh.wind = make(RHOUND, rimehound, { by: 1, hy: 1, jaw: 0, lean: -1, legs: [-1, 1], tail: 1 });
  rh.atk = make(RHOUND, rimehound, { hy: -1, jaw: 2, lean: 1, legs: [3, -3], breath: true });
  // Snuffer: rears back with its ring wide, drinking the light in; then tips over you to snuff (the ring shuts).
  sn.wind = make(SNUFF, snuffer, { by: -1, lean: -2, mouth: 3.4, drink: true });
  sn.atk = make(SNUFF, snuffer, { by: 1, lean: 3, mouth: 1.4 });
  // Frost Jar: the ice fist and the clay one up over the lid, then down into the floor.
  fj.wind = make(JAR, frostJar, { arms: 'up', by: -1 });
  fj.atk = make(JAR, frostJar, { arms: 'slam', by: 1 });
  // Hoarfrost Weaver: Frost Lace is a cast, so `wind` (through the cast bar) raises the spindle in a ring of lace; `atk` throws the thread.
  hw.wind = make(WEAVER, weaver, { pose: 'raise', spin: 1, by: -1 });
  hw.atk = make(WEAVER, weaver, { pose: 'throw', spin: 2 });
  // Dimhorn: Dark Call (a cast) tips the skull back, jaw wide, talons up (the 3D horn tips up with it); its swing slashes.
  dh.wind = make(DIM, dimhorn, { rear: 1, jaw: 2, claws: 'up', by: -1 });
  dh.atk = make(DIM, dimhorn, { claws: 'slash', jaw: 1, st: 2 });
  // Free sprites recoloured to frost and coal (01 Dec, docs/art/credits.md); the 3D view still adds the Dimhorn's horn.
  kitAll(rh, RHOUND_KIT, KIT_FOE_K); kitAll(sn, SNUFF_KIT, KIT_FOE_K); kitAll(fj, FJAR_KIT, KIT_FOE_K);
  kitAll(hw, WEAVER_KIT, KIT_FOE_K); kitAll(dh, DIMHORN_KIT, KIT_FOE_K);
  _cold = { rimehound: rh, snuffer: sn, frostWarden: fj, hoarfrostWeaver: hw, dimhorn: dh };
  return _cold;
}
