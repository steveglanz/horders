// style: palette-only
// @ts-nocheck
/**
 * The Hammerdeep's boss, the Iron Uncle (id `ondrel`), as pixel art (HD-2D, 30 Nov; docs/art/hd2d-direction.md:
 * "bosses at 96-128 px"). On the heroes' texel like every pixel foe (foes48.ts FOE_PX). Kept in its own file so boss
 * passes running side by side don't edit one list; the renderer merges uncleSets() into its PIX.
 *
 * world.md: "The Court can't forge iron, so he collects Wick's: stolen anvils, tools and armor he wears a size too big.
 * Boastful, a collector showing off." So he is a big pot-bellied clay uncle (the Court's terracotta, the fire showing
 * through his cracks) in a whole armoury of stolen iron that doesn't fit: a great helm far too big for him, tipped back
 * on his head so his face shows under the visor, a real anvil strapped across his chest for a breastplate (horn
 * forward), one blued armoury pauldron and, on the other shoulder, an upturned iron pot; his belly bulges out under the
 * anvil because nothing covers it, and a chain belt hung with trophies (horseshoes, tongs, keys) and a brass medal he
 * gave himself. Boots far too big, flared at the top. In his near hand Wick's great sledge (Hammer Sweep); his far fist
 * is bare clay glowing with slag (Slag Grip). A bushy clay moustache over a pleased grin: he is showing off.
 *
 * Contrast (the Hammerdeep floor is cold grey-violet stone, renderer.ts THEMES.hammerdeep): his clay is the big warm
 * shape (belly, arms, face), the iron is dark trim with polished highlights, so he never sinks into the stone like an
 * all-iron body would (the old 2D sheet was a steel cuirass on that floor).
 *
 * Frames (face right; the renderer flips): walk 0-3 (a heavy stomp, the sledge on his shoulder bobbing, trophies
 * swinging), `wind` (through his Hammer Sweep and Anvilfall casts: the sledge hauled up and back over his head, the
 * slag fist flaring) and `atk` (the cast going off: the sledge swept round low in front of him, sparks off the arc).
 *
 * Every colour comes from style.ts (MASTER and the places' ACCENTS), so this file is palette-only.
 */
import { MASTER, ACCENTS } from '../style';
import { Pix, finalize, lazy, ball, post, px1, tone } from './art';
import { poly, line, glazeTop } from './foes48';
import { KIT_NO_RIM } from './kit';

const { soot: SO, clay: CL, fire: FI, hearth: HE, iron: IR } = MASTER;
const [STEEL, WHET] = ACCENTS.hammerdeep;
const BONE = HE[1];
/** Court terracotta, shadow to biscuit (the same ramp as Hammerdeep's trash). */
const CLAY = [SO[2], SO[3], CL[0], CL[1], CL[2], CL[3]];
/** Stolen Wick iron: soot-dark to polished. */
const IRON = [SO[1], IR[0], IR[1], IR[2], IR[3]];
/** Blued armoury steel (the pauldron, the helm's crest band): Hammerdeep's accent. */
const BLUED = [SO[1], IR[0], STEEL, IR[2], IR[3]];
/** The sledge's haft: dark seasoned ash. */
const WOOD = [SO[1], SO[2], SO[3], SO[4], WHET];
/** Brass (the medal, the helm's rivets, a buckle). */
const BRASS = [SO[2], HE[0], CL[2], CL[3], BONE];
/** The slag in his bare fist and cracks (all glowing). */
const SLAG = [FI[0], FI[1], FI[2], FI[3]];

/** A glowing pixel (on the glow mask, so it blooms). */
const hot = (P, x, y, c = FI[3]) => px1(P, x, y, c, 1);
/** A rivet head: a dark dot with a pale glint above it. */
const rivet = (P, x, y) => { px1(P, x, y, IR[0]); px1(P, x, y - 1, IR[3]); };
/** A run of shaded balls from (sx, sy) to (ex, ey): an arm. */
function limb(P, sx, sy, ex, ey, r, ramp, lift = 0, steps = 8) {
  for (let i = 0; i <= steps; i++) ball(P, Math.round(sx + (ex - sx) * i / steps), Math.round(sy + (ey - sy) * i / steps), r, r, ramp, lift);
}
/** A one-pixel ring outline of an ellipse (horseshoes, chain links, keys' bows). */
function ring(P, cx, cy, rx, ry, c, open = 0) {
  for (let a = 0; a < 40; a++) {
    const t = a / 40 * Math.PI * 2;
    if (open && Math.sin(t) > 1 - open) continue; // leave a gap at the bottom (a horseshoe)
    px1(P, Math.round(cx + Math.cos(t) * rx), Math.round(cy + Math.sin(t) * ry), c);
  }
}

/**
 * The sledge: a haft from the grip (gx, gy) out along `angle` (radians, 0 = right, y down) to a heavy iron head across
 * its end. `back` px of haft behind the hand. `hot` lights the striking face (it's been in a forge).
 */
function sledge(P, gx, gy, angle, back, len, heat) {
  const ux = Math.cos(angle), uy = Math.sin(angle), nx = -uy, ny = ux;
  const bx = gx - ux * back, by = gy - uy * back, tx = gx + ux * len, ty = gy + uy * len;
  line(P, bx, by, tx, ty, WOOD[2]); line(P, bx + nx, by + ny, tx + nx, ty + ny, WOOD[3]);
  line(P, bx - nx, by - ny, tx - nx, ty - ny, WOOD[1]);
  px1(P, Math.round(bx), Math.round(by), IR[1]); // the iron cap on the butt
  // Wire bound round the haft under the head.
  for (const k of [len - 9, len - 7]) px1(P, Math.round(gx + ux * k + nx), Math.round(gy + uy * k + ny), IR[3]);
  // The head: a block across the haft's end, 15 long (along the normal) by 10 deep (along the haft), shaded.
  const hl = 8, hd = 5.5, hx = tx + ux * 3, hy = ty + uy * 3;
  const C = [[-hl, -hd], [hl, -hd], [hl, hd], [-hl, hd]].map(([a, b]) => [hx + nx * a + ux * b, hy + ny * a + uy * b]);
  poly(P, C, (x, y) => {
    const a = (x + 0.5 - hx) * nx + (y + 0.5 - hy) * ny, b = (x + 0.5 - hx) * ux + (y + 0.5 - hy) * uy;
    // Normals in screen space: across the head's length it's a flat block, rounded a little at the faces.
    const sx = nx * (a / hl) * 0.5 + ux * (b / hd) * 0.6, sy = ny * (a / hl) * 0.5 + uy * (b / hd) * 0.6;
    return tone(IRON, sx, sy, 0.75, (Math.round(a) + Math.round(b)) % 7 === 0 ? 1 : 0);
  });
  // A polished bevel round it, chips knocked out, and the two striking faces.
  line(P, C[0][0], C[0][1], C[1][0], C[1][1], IR[3]);
  for (const s of [-1, 1]) {
    const fx = hx + nx * hl * s, fy = hy + ny * hl * s;
    for (let k = -4; k <= 4; k++) {
      const x = Math.round(fx + ux * k), y = Math.round(fy + uy * k);
      if (s > 0 && heat) hot(P, x, y, Math.abs(k) < 2 ? FI[heat > 1 ? 4 : 3] : FI[2]);
      else px1(P, x, y, IR[3]);
    }
  }
  // A brass maker's stamp (Wick's, stolen with it) on the cheek.
  px1(P, Math.round(hx), Math.round(hy), BRASS[3]); px1(P, Math.round(hx + nx), Math.round(hy + ny), BRASS[1]);
}

/* ---------- The Iron Uncle ---------- */
/** Canvas: room above for the sledge hauled overhead, in front for the sweep. */
const UN = { W: 120, H: 104, ox: 4, oy: 4 };
const CX = 46, BASE = 92;
/**
 * o: sx (sway), by (bob, px down), feet [left, right] lift, lean (head and arms, px), pose 'rest' | 'up' | 'sweep',
 * glow 0-2 (slag fist and eyes), swing (trophy swing -1..1), grin (0 smug, 1 roar).
 */
function uncle(P, o = {}) {
  const sx = o.sx ?? 0, by = o.by ?? 0, [lf, rf] = o.feet ?? [0, 0], pose = o.pose ?? 'rest', glow = o.glow ?? 0, swing = o.swing ?? 0;
  const lean = (o.lean ?? 0) + (pose === 'up' ? -2 : pose === 'sweep' ? 3 : 0);
  const bx = CX + sx, ty = by; // body x and the top half's bob

  // Boots: far too big, flared iron tops, the clay shins lost inside them.
  const boot = (x, lift, t) => {
    const y = BASE - lift;
    post(P, x - 6, y - 13, x + 6, y - 3, IRON, t); // the shaft
    P.r(x - 8, y - 15, 17, 3, IR[t < 0 ? 1 : 2]); P.r(x - 8, y - 15, 17, 1, IR[3]); // the flared top, a size too big
    ball(P, x + 3, y - 2, 9, 3.4, IRON, t); // the foot, toe forward
    P.r(x - 6, y + 1, 18, 1, SO[1]); // the sole
    rivet(P, x - 3, y - 9); rivet(P, x + 3, y - 9);
  };
  boot(bx - 11, lf, -1);

  // The far arm (behind the body): bare clay to a fist of glowing slag, held out to grab (Slag Grip).
  const shL = [bx - 20 + lean, 48 + ty];
  const handL = pose === 'up' ? [bx - 30 + lean, 40 + ty] : pose === 'sweep' ? [bx - 28 + lean, 64 + ty] : [bx - 29 + lean, 66 + ty + Math.round(swing)];
  limb(P, shL[0], shL[1], handL[0], handL[1], 4.2, CLAY, -1, 6);
  ball(P, handL[0], handL[1], 5, 4.6, SLAG, glow > 1 ? 1 : 0);
  [[-2, -1], [1, 1], [-1, 2], [2, -2]].forEach(([dx, dy], i) => hot(P, handL[0] + dx, handL[1] + dy, i === 0 || glow > 0 ? FI[4] : FI[3]));
  [[-3, 3], [0, 4], [3, 3]].forEach(([dx, dy]) => px1(P, handL[0] + dx, handL[1] + dy, SO[1])); // knuckle cracks
  if (glow > 0) [[-5, -6], [-1, -8], [-7, -3]].forEach(([dx, dy], i) => { if (i < glow + 1) hot(P, handL[0] + dx, handL[1] + dy, FI[3]); }); // embers off it

  // The belly: big round clay, bulging out under the anvil where nothing covers it, fired cracks glowing.
  ball(P, bx + 2, 70 + ty, 23, 15, CLAY, 0);
  [[-15, 4], [-14, 5], [-14, 6], [-13, 7], [14, 6], [15, 7], [16, 8], [4, 12], [5, 13]].forEach(([x, y]) => hot(P, bx + 2 + x, 70 + ty + y, FI[2]));
  px1(P, bx + 6, 74 + ty, SO[2]); px1(P, bx + 6, 75 + ty, SO[1]); // his navel (the anvil doesn't reach)

  // The chest: a padded leather gambeson under the anvil, ripped at the seams.
  ball(P, bx + 1, 52 + ty, 20, 11, [SO[1], SO[2], SO[3], SO[4], WHET], -1);

  // The chain belt, hung with trophies he took from Wick.
  const belt = 73 + ty;
  for (let x = bx - 20; x <= bx + 24; x += 2) { px1(P, x, belt + (x % 4 === 0 ? 0 : 1), IR[2]); px1(P, x + 1, belt + (x % 4 === 0 ? 1 : 0), IR[3]); }
  P.r(bx + 3, belt - 2, 5, 5, BRASS[1]); P.r(bx + 4, belt - 1, 3, 3, BRASS[0]); px1(P, bx + 3, belt - 2, BRASS[3]); // the buckle
  const sw = Math.round(swing * 2);
  // A horseshoe, a pair of tongs, a ring of keys and another horseshoe, swinging as he stomps.
  ring(P, bx - 15 + sw, belt + 6, 3, 3, IR[3], 0.5); px1(P, bx - 15 + sw, belt + 3, IR[2]);
  line(P, bx - 8, belt + 1, bx - 9 + sw, belt + 11, IR[2]); line(P, bx - 6, belt + 1, bx - 5 + sw, belt + 11, IR[1]); px1(P, bx - 9 + sw, belt + 11, IR[3]);
  ring(P, bx + 14 + sw, belt + 5, 2, 2, BRASS[2]); line(P, bx + 14 + sw, belt + 7, bx + 13 + sw, belt + 11, BRASS[1]); line(P, bx + 16 + sw, belt + 7, bx + 17 + sw, belt + 10, BRASS[2]);
  ring(P, bx + 21 + sw, belt + 6, 3, 3, IR[2], 0.5);

  // The near boot, in front of the belly.
  boot(bx + 11, rf, 0);

  // The anvil breastplate: a real anvil strapped across his chest, flat polished face on top, waist, horn forward.
  const ay = 44 + ty, ax = bx + lean;
  poly(P, [[ax - 19, ay], [ax + 15, ay], [ax + 23, ay + 1], [ax + 31, ay + 4], [ax + 22, ay + 6], [ax + 15, ay + 6], [ax + 11, ay + 11], [ax + 14, ay + 16],
    [ax - 14, ay + 16], [ax - 11, ay + 11], [ax - 15, ay + 6], [ax - 19, ay + 6]],
  (x, y) => tone(IRON, (x + 0.5 - ax) / 30, y - ay < 6 ? -0.5 : (y - ay) / 16 * 1.2 - 0.2, 0.7));
  P.r(ax - 18, ay, 33, 1, IR[3]); P.r(ax + 15, ay + 1, 8, 1, IR[3]); // the polished face catching the light
  line(P, ax + 23, ay + 2, ax + 29, ay + 4, IR[3]);
  P.r(ax - 4, ay + 2, 2, 2, SO[0]); P.r(ax - 9, ay + 2, 2, 2, SO[0]); // the hardy and pritchel holes
  // Leather straps over his shoulders holding it on, buckled.
  for (const s of [-1, 1]) { line(P, ax + s * 12, ay, ax + s * 15, ay - 6, SO[2]); line(P, ax + s * 13, ay, ax + s * 16, ay - 6, SO[3]); }
  // His medal, pinned on the anvil's waist: brass, with a ribbon of blued cloth (he awarded it to himself).
  P.r(ax - 1, ay + 8, 3, 2, BLUED[2]); px1(P, ax, ay + 8, BLUED[3]);
  ball(P, ax + 0.5, ay + 12, 2.4, 2.2, BRASS, 1); px1(P, ax, ay + 11, BONE);

  // The far pauldron: an upturned iron cooking pot, its handle sticking out.
  const plx = bx - 18 + lean, ply = 42 + ty;
  ball(P, plx, ply, 9, 7, IRON, -1, (x, y) => y > ply + 3);
  P.r(plx - 9, ply + 3, 19, 2, IR[1]); P.r(plx - 9, ply + 3, 19, 1, IR[2]);
  line(P, plx - 9, ply + 1, plx - 14, ply - 2, IR[2]); px1(P, plx - 15, ply - 3, IR[1]);

  // The near pauldron: blued armoury steel, layered lames, a spike he put on it himself.
  const prx = bx + 18 + lean, pry = 44 + ty;
  for (let k = 2; k >= 0; k--) ball(P, prx + k, pry + k * 3, 9 - k, 5, BLUED, k === 0 ? 1 : 0);
  line(P, prx - 1, pry - 5, prx - 2, pry - 10, IR[3]); px1(P, prx - 2, pry - 11, BONE); line(P, prx, pry - 5, prx - 1, pry - 10, IR[1]);
  rivet(P, prx - 4, pry + 1); rivet(P, prx + 4, pry + 1);

  // Head: a clay face under a great helm far too big for him, tipped back so its visor sits on his brow.
  const hx = bx + 6 + lean, hy = 30 + ty;
  ball(P, hx - 1, hy + 9, 9, 5, CLAY, 0); // thick neck and jowls
  ball(P, hx + 1, hy + 2, 9, 9, CLAY, 1); // the face
  // The helm: a tall bucket, tipped back, slid down over his ears; a blued band, brass rivets, a breathing grille.
  const hcx = hx - 2, hcy = hy - 12;
  for (let y = hcy - 10; y <= hcy + 6; y++) for (let x = hcx - 14; x <= hcx + 13; x++) {
    const t = (y - (hcy - 10)) / 16, slant = Math.round((1 - t) * -3); // tipped back: the crown sits behind
    const hw = 12 + t * 2, cx = hcx + slant;
    const u = (x + 0.5 - cx) / hw;
    if (Math.abs(u) > 1) continue;
    const nz = Math.sqrt(1 - u * u);
    const band = y === hcy - 3 || y === hcy - 2;
    px1(P, x, y, tone(band ? BLUED : IRON, u, t * 1.2 - 0.6, nz, (x + y) % 11 === 0 ? 1 : 0));
  }
  ball(P, hcx - 3, hcy - 10, 11, 2.4, IRON, 1); // the flat crown seen from a little above
  [-9, -4, 1, 6].forEach((dx) => { px1(P, hcx + dx, hcy - 3, BRASS[3]); px1(P, hcx + dx, hcy - 2, BRASS[0]); }); // rivets on the band
  // The visor, pushed up onto his brow: a slab with eye-slits, its lower lip resting over his eyebrows.
  const vy = hcy + 4;
  P.r(hcx - 4, vy, 21, 4, IR[1]); P.r(hcx - 4, vy, 21, 1, IR[3]); P.r(hcx - 4, vy + 3, 21, 1, SO[1]);
  P.r(hcx + 2, vy + 1, 5, 1, SO[0]); P.r(hcx + 9, vy + 1, 5, 1, SO[0]);
  // A dented plume socket with a scrap of blued cloth (a trophy too).
  P.r(hcx - 6, hcy - 15, 3, 4, IR[2]); line(P, hcx - 5, hcy - 15, hcx - 11, hcy - 19, BLUED[2]); line(P, hcx - 4, hcy - 16, hcx - 9, hcy - 21, BLUED[3]);
  // The face under it: bushy brows, fire in small eyes, a fat nose, a big moustache, a pleased grin (or a roar).
  P.r(hx, hy - 3, 5, 1, SO[2]); P.r(hx + 6, hy - 3, 5, 1, SO[2]);
  P.r(hx + 1, hy - 1, 3, 2, SO[0]); P.r(hx + 7, hy - 1, 3, 2, SO[0]);
  hot(P, hx + 2, hy - 1, FI[4]); hot(P, hx + 8, hy - 1, FI[4]);
  hot(P, hx + 2, hy, glow > 0 ? FI[4] : FI[3]); hot(P, hx + 8, hy, glow > 0 ? FI[4] : FI[3]);
  ball(P, hx + 8, hy + 3, 2.4, 2, CLAY, 2); // the nose
  // The moustache: two swept bunches of soot-black bristle, ends curled up (clay on clay, it vanished at phone size).
  for (const [dx, dir] of [[3, -1], [10, 1]]) {
    ball(P, hx + dx, hy + 6, 4.2, 2.2, [SO[1], SO[2], SO[3], SO[4]], 0);
    line(P, hx + dx + dir * 4, hy + 5, hx + dx + dir * 6, hy + 3, SO[3]); px1(P, hx + dx + dir * 5, hy + 5, SO[2]);
  }
  if (o.grin) { // roaring: mouth wide, fire inside
    P.r(hx + 3, hy + 8, 8, 3, SO[0]); hot(P, hx + 6, hy + 9, FI[3]); hot(P, hx + 7, hy + 9, FI[4]);
    [3, 5, 8, 10].forEach((dx) => px1(P, hx + dx, hy + 8, BONE));
  } else { // smug: a wide grin under the moustache, a gap in his teeth
    P.r(hx + 3, hy + 8, 8, 1, SO[0]); px1(P, hx + 2, hy + 7, SO[0]); px1(P, hx + 11, hy + 7, SO[0]);
    [4, 5, 7, 9].forEach((dx) => px1(P, hx + dx, hy + 8, BONE));
  }
  [[-6, 1], [-6, 2], [-5, 3]].forEach(([x, y]) => hot(P, hx + x, hy + y, FI[2])); // a fired crack by his ear

  // The near arm and the sledge.
  const shR = [prx + 1, pry + 5];
  let hand, ang, back, len = 30;
  if (pose === 'up') { hand = [shR[0] - 4, shR[1] - 26]; ang = -Math.PI * 0.86; back = 6; }
  else if (pose === 'sweep') { hand = [shR[0] + 11, shR[1] + 16]; ang = Math.PI * 0.06; back = 5; len = 26; }
  else { hand = [shR[0] + 10, shR[1] + 16 + Math.round(swing)]; ang = -Math.PI * 0.45; back = 8; len = 26; } // resting on his shoulder
  // The sweep's arc: a crescent of pale streaks behind the head, and sparks off it.
  if (pose === 'sweep') {
    for (let a = -1.25; a < -0.05; a += 0.035) {
      const r = len + 4, x = hand[0] + Math.cos(a) * r, y = hand[1] + Math.sin(a) * r * 0.85;
      px1(P, Math.round(x), Math.round(y), a > -0.6 ? BONE : IR[3]);
      if (a > -0.9) px1(P, Math.round(x - Math.cos(a) * 3), Math.round(y - Math.sin(a) * 3), IR[2]);
    }
  }
  if (pose !== 'rest') sledge(P, hand[0], hand[1], ang, back, len, pose === 'sweep' ? 2 : 1);
  limb(P, shR[0], shR[1], (shR[0] + hand[0]) / 2 + (pose === 'up' ? 4 : 2), (shR[1] + hand[1]) / 2 + 2, 4.2, CLAY, 0, 4);
  limb(P, (shR[0] + hand[0]) / 2 + (pose === 'up' ? 4 : 2), (shR[1] + hand[1]) / 2 + 2, hand[0], hand[1], 3.8, CLAY, 0, 4);
  // An iron gauntlet a size too big, cuff flared.
  ball(P, hand[0], hand[1], 4.6, 4.2, IRON, 1);
  px1(P, hand[0] - 2, hand[1] - 2, IR[3]);
  if (pose === 'rest') sledge(P, hand[0], hand[1], ang, back, len, 0); // the haft over the fist, the head behind his shoulder
  if (pose === 'sweep') [[46, -14], [50, -6], [42, -20], [52, 2], [38, 8]].forEach(([dx, dy], i) => hot(P, hand[0] + dx - 8, hand[1] + dy, i % 2 ? FI[3] : FI[4]));
}

let _sets = null;
/** Pixel sets for the Iron Uncle, keyed by his 2D texture key (renderer.ts PIX). */
export function uncleSets() {
  if (_sets) return _sets;
  const make = (o) => lazy(() => { const P = new Pix(UN.W, UN.H, UN.ox, UN.oy); uncle(P, o); return finalize(P, false); });
  const m = {};
  // A heavy stomp: one boot up, the body dips onto it, the trophies swing.
  [0, 1, 2, 3].forEach((k) => {
    m[k] = make({ sx: [0, 1, 0, -1][k], by: [0, 1, 0, 1][k], feet: k === 1 ? [3, 0] : k === 3 ? [0, 3] : [0, 0], swing: [0, 1, 0, -1][k] });
  });
  // Hammer Sweep / Anvilfall (his casts): the sledge hauled up and back over his head, the slag fist flaring, roaring.
  m.wind = make({ pose: 'up', glow: 2, by: -1, grin: 1, swing: -1 });
  // The cast going off: the sledge swept round low in front of him, sparks off the arc.
  m.atk = make({ pose: 'sweep', glow: 1, by: 1, feet: [0, 1], grin: 1, swing: 1 });
  // Batch 17 row 11a (docs/art/stock-bosses/): the free sprite that covered these frames (a horned bull-man) read as a stock
  // creature, so it no longer does. No glow rim, as the sprite had (KIT_NO_RIM). Hit and idle frames: framefill.ts.
  KIT_NO_RIM.add('ondrel');
  _sets = { ondrel: m };
  return _sets;
}
