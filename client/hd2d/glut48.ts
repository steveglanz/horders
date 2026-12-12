// style: palette-only
// @ts-nocheck
/**
 * The Strongroom's raid boss, Uncle Glut (id `vorhulm`), and his Craw, as pixel art (HD-2D bosses, 30 Nov;
 * docs/art/hd2d-direction.md: "bosses at 96-128 px"). On the heroes' texel like every pixel foe (foes48.ts FOE_PX). Kept
 * in his own file so boss passes running side by side don't edit one list; the renderer merges glutSets() into its PIX
 * (texture keys `vorhulm` and `craw`).
 *
 * World.md: "Keeps the Court's strongroom and eats the embers he is meant to guard. Greedy, chewing, delighted." His
 * line: "Is that for me? It's always for me." So he is a vast clay uncle whose belly IS the strongroom: a round iron vault
 * door set into his gut (riveted rim, a spoked wheel, two hinges, a dial), ember light leaking round its edge, because
 * that is where the embers go, and where a swallowed hero goes too. A soot waistcoat strains round it, its brass buttons
 * close to popping. A broad jowly clay head sits straight on his shoulders with no neck: a bald glazed pate, small greedy
 * ember eyes, and a mouth across the whole front of his face, chewing, a few iron teeth among the clay ones, embers
 * glowing on his tongue. A scorched napkin is tucked under his chins. In his near hand an iron ladle heaped with embers;
 * in his far hand the strongroom's ring of keys. Two short legs in iron-shod boots.
 *
 * Contrast (his room's floor is warm bone-stone, renderer.ts THEMES.hoard.tile, lit warm): the waistcoat and legs are
 * near-black soot and the vault door is cool iron, so the bulk sits dark and grey on the warm floor; the head, hands and
 * napkin are the light shapes, the mouth and the door's edge the hot ones. No gold apart from the small brass buttons:
 * gold is the Banked Coals' soak colour in this fight.
 *
 * Frames (face right; the renderer flips): walk 0-3 (a waddle: the belly bobs, a boot steps, the jaw chews), `wind`
 * (his Chomp and Gorge cast bars: head thrown back, jaws gaping, the ladle raised to tip embers in, the door's edge
 * blazing) and `atk` (when the cast goes off, via #994's renderer change: head lunged forward, jaws snapped shut on a
 * spray of sparks, the ladle swung down).
 *
 * The Craw (`craw`): the part of him that holds a swallowed hero, bulging out beside him for 8 s until the party breaks
 * it. A swollen clay gullet stretched thin and glowing from inside, held shut by an iron strap and a padlock. It throbs
 * over its four frames. It is the brightest thing near him on purpose (GameScene adds a "hit this" ring).
 *
 * Every colour comes from style.ts (MASTER and the places' ACCENTS), so this file is palette-only.
 */
import { MASTER, ACCENTS } from '../style';
import { Pix, finalize, lazy, ball, px1, tone } from './art';
import { poly, line } from './foes48';
import { kitAll, KIT_FOE_K, KIT_NO_RIM } from './kit';
import { GLUT_KIT } from './kitbosses';

const { soot: SO, clay: CL, fire: FI, hearth: HE, iron: IR } = MASTER;
const [ASHGREY, EMBERGLAZE] = ACCENTS.kiln;
const BONE = HE[1];
/** His clay: the Court's terracotta to biscuit, fed and shiny. */
const CLAY = [SO[2], SO[3], CL[0], CL[1], CL[2], CL[3]];
/** The waistcoat: soot black with a soot-brown sheen. */
const COAT = [SO[0], SO[1], SO[2], SO[3], SO[4]];
/** Its lining and the trouser cuffs: banked ember glaze gone dark. */
const LINING = [SO[1], FI[0], EMBERGLAZE];
/** The vault door, the ladle, the keys and his boots' irons: town iron (the Court can't forge it, so it is stolen). */
const IRON = [SO[1], IR[0], IR[1], IR[2], IR[3]];
/** Brass: the buttons and the door's dial (small, so it never reads as the soak gold). */
const BRASS = [SO[2], HE[0], CL[2], CL[3]];
/** The napkin: bone linen, scorched where embers fell on it. */
const NAPKIN = [SO[4], ASHGREY, ASHGREY, BONE, BONE];
/** Embers: dull to white-hot. */
const EMBER = [FI[0], FI[1], FI[2], FI[3], FI[4]];

/** A glowing pixel (on the glow mask, so it blooms). */
const hot = (P, x, y, c = FI[3]) => px1(P, x, y, c, 1);
/** A run of shaded balls from (sx, sy) to (ex, ey): an arm. */
function limb(P, sx, sy, ex, ey, r, ramp, lift = 0, steps = 6) {
  for (let i = 0; i <= steps; i++) ball(P, Math.round(sx + (ex - sx) * i / steps), Math.round(sy + (ey - sy) * i / steps), r, r, ramp, lift);
}

/**
 * The iron ladle: a handle from the grip (gx, gy) along angle a (radians, 0 = right, -PI/2 = up), `fwd` px to the bowl,
 * the bowl heaped with embers (heap 0-2).
 */
function ladle(P, gx, gy, a, fwd, heap) {
  const ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
  const x1 = gx + ux * fwd, y1 = gy + uy * fwd;
  line(P, gx - ux * 4, gy - uy * 4, x1, y1, IRON[3]);
  line(P, gx - ux * 4 + nx, gy - uy * 4 + ny, x1 + nx, y1 + ny, IRON[1]);
  // The bowl: a deep iron cup, its rim towards the viewer.
  const bx = Math.round(x1 + ux * 4), by = Math.round(y1 + uy * 4);
  ball(P, bx, by + 2, 8, 5.4, IRON, 0);
  P.r(bx - 8, by - 2, 17, 1, IRON[4]);
  // The heap of embers in it, glowing over the rim.
  for (let i = 0; i < 9 + heap * 4; i++) {
    const ex = bx - 7 + ((i * 7) % 15), ey = by - 2 - ((i * 3) % (2 + heap)) + (Math.abs(ex - bx) > 3 ? 1 : 0);
    hot(P, ex, ey, EMBER[(i * 5) % 3 + (heap > 1 ? 2 : 1)]);
  }
  if (heap > 1) [[-3, -6], [1, -7], [4, -5], [-1, -9]].forEach(([dx, dy], i) => hot(P, bx + dx, by + dy, i % 2 ? FI[4] : FI[3]));
}

/** The strongroom's ring of keys hanging from a fist at (x, y). sw (swing, px). */
function keyRing(P, x, y, sw) {
  const cx = x + sw, cy = y + 7;
  // The ring.
  for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2; px1(P, Math.round(cx + Math.cos(a) * 5), Math.round(cy + Math.sin(a) * 4), k < 10 ? IRON[3] : IRON[2]); }
  // Five keys off its bottom, big and old: a bow, a shank, a bit.
  [[-4, 7, 1], [-2, 9, 0], [0, 10, 1], [2, 9, 0], [4, 7, 1]].forEach(([dx, len, t]) => {
    const kx = cx + dx, ky = cy + 3;
    P.r(kx, ky, 1, len, IRON[2 + t]); px1(P, kx - 1, ky, IRON[1]);
    P.r(kx, ky + len - 3, 2 + t, 1, IRON[3]); P.r(kx, ky + len - 1, 2, 1, IRON[2]);
  });
}

/* ---------- Uncle Glut ---------- */
/** Canvas: room round him for the ladle raised over his head and for the lunge. */
const GL = { W: 136, H: 126, ox: 4, oy: 8 };
const CX = 58, BASE = 110;
/**
 * o: by (belly bob, px down), feet [far, near] lift, jaw 0-5 (mouth open, px), lean (head and arms forward, px),
 * tilt (head back, px up), ladle 'rest' | 'up' | 'down', glow 0-2 (eyes, mouth, the door's edge), snap (true: sparks
 * off the jaws shutting), sw (keys swing, px), chew (cheek bulge 0-1).
 */
function glut(P, o = {}) {
  const by = o.by ?? 0, [ff, nf] = o.feet ?? [0, 0], jaw = o.jaw ?? 1, lean = o.lean ?? 0, tilt = o.tilt ?? 0;
  const lad = o.ladle ?? 'rest', glow = o.glow ?? 0, sw = o.sw ?? 0, chew = o.chew ?? 0;
  const bcx = CX, bcy = 72 + by; // the belly's middle
  const brx = 40, bry = 35;

  // The far arm (behind him): his left, down at his hip with the ring of keys.
  const shL = [bcx - 26 + lean * 0.5, 46 + by];
  const handL = [bcx - 44 + lean * 0.3, 74 + by];
  limb(P, shL[0], shL[1], bcx - 40, 60 + by, 6, COAT, -1, 5);
  limb(P, bcx - 40, 60 + by, handL[0], handL[1], 5, CLAY, -1, 5);
  ball(P, handL[0], handL[1], 5, 4.4, CLAY, 0);
  keyRing(P, handL[0], handL[1] + 1, sw);

  // Legs: short and thick, soot trousers with ember-glaze cuffs, iron-shod boots, a step each.
  const leg = (x, lift, t) => {
    for (let y = bcy + 22; y <= BASE - 6 - lift; y++) for (let xx = x - 7; xx <= x + 7; xx++) {
      const nx = (xx + 0.5 - x) / 7.5;
      px1(P, xx, y, tone(COAT, nx, 0, Math.sqrt(Math.max(0.05, 1 - nx * nx)), t));
    }
    P.r(x - 7, BASE - 7 - lift, 15, 2, LINING[1 + (t > -1 ? 1 : 0)]);
    ball(P, x + 3, BASE - 2 - lift, 9, 4, COAT, t, (xx, yy) => yy < BASE - 5 - lift);
    P.r(x - 5, BASE + 1 - lift, 18, 2, IRON[2 + (t > -1 ? 1 : 0)]); // the boot's iron sole
    px1(P, x + 11, BASE - lift, IRON[4]);
  };
  leg(bcx - 16, ff, -1);
  leg(bcx + 14, nf, 0);

  // The body: a vast round gut in the waistcoat.
  for (let y = Math.floor(bcy - bry); y <= bcy + bry; y++) for (let x = bcx - brx; x <= bcx + brx; x++) {
    const dx = (x + 0.5 - bcx) / brx, dy = (y + 0.5 - bcy) / bry, d2 = dx * dx + dy * dy;
    if (d2 > 1) continue;
    px1(P, x, y, tone(COAT, dx, dy, Math.sqrt(1 - d2)));
  }
  // Shoulders: the coat rolls up into them.
  ball(P, bcx - 18 + lean * 0.5, 44 + by, 14, 9, COAT, 0);
  ball(P, bcx + 18 + lean * 0.5, 44 + by, 14, 9, COAT, 1);

  // The vault door in his gut: set on his front (he faces right), so its middle is right of the belly's.
  const dx0 = bcx + 9, dy0 = bcy + 4, dr = 22;
  // The ember light leaking round it first, a ring just outside the rim (strongest on the side that opens).
  for (let k = 0; k < 120; k++) {
    const a = k / 120 * Math.PI * 2, side = Math.cos(a);
    if (side < 0.15 && glow < 2) continue;
    const r = dr + 1 + (side > 0.6 ? 1 : 0);
    const c = side > 0.7 ? (glow > 1 ? FI[4] : FI[3]) : side > 0.4 ? FI[2] : glow > 1 ? FI[2] : FI[1];
    hot(P, Math.round(dx0 + Math.cos(a) * r), Math.round(dy0 + Math.sin(a) * r * 0.96), c);
  }
  for (let y = dy0 - dr; y <= dy0 + dr; y++) for (let x = dx0 - dr; x <= dx0 + dr; x++) {
    const ex = (x + 0.5 - dx0) / dr, ey = (y + 0.5 - dy0) / (dr * 0.96), d = Math.hypot(ex, ey);
    if (d > 1) continue;
    let c;
    if (d > 0.84) c = tone(IRON, ex, ey, Math.sqrt(Math.max(0.05, 1 - d * d)) + 0.3, 1); // the rim, standing proud
    else if (d > 0.78) c = IRON[0]; // the seam inside the rim
    else if (d > 0.5 && d < 0.55) c = IRON[1]; // a turned ring on the face
    else c = tone(IRON, ex * 0.5, ey * 0.5 - 0.2, 0.9, -1); // the face: dull, cool iron
    px1(P, x, y, c);
  }
  // Rivets round the rim.
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; const rx = Math.round(dx0 + Math.cos(a) * (dr - 2)), ry = Math.round(dy0 + Math.sin(a) * (dr - 2)); px1(P, rx, ry, IRON[4]); px1(P, rx + 1, ry + 1, IRON[0]); }
  // Two hinges on the far side, bolted into his coat.
  [[-12, 0], [10, 0]].forEach(([dy]) => { P.r(dx0 - dr - 4, dy0 + dy - 2, 7, 5, IRON[2]); P.r(dx0 - dr - 4, dy0 + dy - 2, 7, 1, IRON[3]); P.r(dx0 - dr - 3, dy0 + dy - 1, 1, 3, IRON[0]); px1(P, dx0 - dr - 1, dy0 + dy, IRON[4]); });
  // The wheel: a hub and six spokes with knobs.
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2 + 0.3, ex = dx0 + Math.cos(a) * 11, ey = dy0 + Math.sin(a) * 11;
    line(P, dx0, dy0, ex, ey, IRON[3]); line(P, dx0 + 1, dy0 + 1, ex + 1, ey + 1, IRON[1]);
    ball(P, ex, ey, 1.8, 1.8, IRON, 1);
  }
  ball(P, dx0, dy0, 3.4, 3.4, IRON, 1);
  px1(P, dx0 - 1, dy0 - 1, IRON[4]);
  // The dial over the wheel: brass, ticked.
  ball(P, dx0 + 1, dy0 - 15, 3, 2.6, BRASS, 0);
  px1(P, dx0 + 1, dy0 - 16, SO[1]); px1(P, dx0 + 1, dy0 - 15, SO[1]);
  // The keyhole under it.
  P.r(dx0 + 10, dy0 - 1, 2, 2, SO[0]); P.r(dx0 + 10, dy0 + 1, 1, 3, SO[0]);
  if (glow > 0) hot(P, dx0 + 10, dy0 + 2, FI[2]);

  // The waistcoat's fronts straining round the door, the lining showing at the edge, brass buttons near to popping.
  for (let y = bcy - 30; y <= bcy + 26; y++) {
    const t = (y - (bcy - 30)) / 56;
    const lx = Math.round(dx0 - dr - 3 + Math.sin(t * Math.PI) * -4 + (1 - t) * 10);
    const rx = Math.round(dx0 + dr + 2 + Math.sin(t * Math.PI) * 4 - (1 - t) * 14);
    if (y < dy0 - dr - 2 || y > dy0 + dr + 2) { px1(P, lx, y, LINING[1]); px1(P, rx, y, LINING[1]); }
    else { px1(P, lx - 1, y, LINING[0]); px1(P, rx + 2, y, LINING[0]); px1(P, rx + 3, y, LINING[1]); }
  }
  [[-18, 0], [-6, 1], [8, 0]].forEach(([dy, popped]) => {
    const bx = dx0 + dr + 6 + Math.round(Math.cos(dy / 22) * 2), byy = dy0 + dy;
    ball(P, bx, byy, 1.8, 1.6, BRASS, 1);
    if (popped) { px1(P, bx - 2, byy, BRASS[1]); px1(P, bx - 3, byy + 1, BRASS[0]); }
  });
  // A watch chain across the lower curve (an uncle's).
  for (let x = bcx - 26; x <= dx0 - dr - 4; x++) px1(P, x, Math.round(bcy + 18 + Math.sin((x - bcx + 26) / 22 * Math.PI) * 3), (x & 1) ? IRON[3] : IRON[2]);

  // The napkin: tucked under his chins, spread over the top of the gut, scorched with ember holes.
  const hx = bcx + 10 + lean, hy = 32 + by - tilt;
  poly(P, [[hx - 18, hy + 14], [hx + 16, hy + 14], [hx + 10, hy + 30], [hx - 1, hy + 36], [hx - 12, hy + 29]], (x, y) => tone(NAPKIN, (x - hx) / 18, (y - hy - 24) / 14, 0.75, (y - hy) % 6 === 0 && x % 2 ? -1 : 0));
  [[-6, 22], [4, 26], [-1, 31], [8, 20]].forEach(([dx, dy], i) => { px1(P, hx + dx, hy + dy, SO[2]); px1(P, hx + dx + 1, hy + dy, i % 2 ? FI[0] : SO[3]); });
  // Crumbs of ember on it.
  [[-9, 18], [2, 19], [6, 23], [-3, 26]].forEach(([dx, dy], i) => hot(P, hx + dx, hy + dy, i % 2 ? FI[2] : FI[3]));

  // The head: broad, jowly, straight on the shoulders. Jowls first (they hang over the napkin's top).
  ball(P, hx - 9, hy + 12, 9, 7, CLAY, 0);
  ball(P, hx + 10 + chew, hy + 11, 9 + chew, 7 + chew, CLAY, 1);
  ball(P, hx, hy, 22, 17, CLAY, 1); // the skull, bald
  // The pate's glaze shine and a few soot smudges.
  [[-8, -12], [-7, -12], [-6, -13], [-5, -13], [-9, -11]].forEach(([dx, dy]) => px1(P, hx + dx, hy + dy, BONE));
  [[4, -11], [9, -9], [-12, -4]].forEach(([dx, dy]) => px1(P, hx + dx, hy + dy, SO[3]));
  // An ear on the far side.
  ball(P, hx - 20, hy + 1, 3, 4, CLAY, -1); px1(P, hx - 20, hy + 1, SO[3]);
  // Eyes: small and greedy, high on the face, ember glints under heavy lids (wide when he gapes).
  const ey = hy - 4;
  [[3, 0], [11, -1]].forEach(([dx, dy]) => {
    P.r(hx + dx, ey + dy, 4, 2 + (glow > 1 ? 1 : 0), SO[0]);
    hot(P, hx + dx + 2, ey + dy + 1, glow > 1 ? FI[4] : FI[3]);
    if (glow > 0) hot(P, hx + dx + 1, ey + dy + 1, FI[2]);
    line(P, hx + dx - 1, ey + dy - 2 + (dx > 5 ? 1 : 0), hx + dx + 4, ey + dy - (dx > 5 ? 0 : 1), SO[1]); line(P, hx + dx - 1, ey + dy - 3 + (dx > 5 ? 1 : 0), hx + dx + 4, ey + dy - 2 - (dx > 5 ? 0 : 1), CL[0]); // a heavy brow, knitted down to the nose (greedy)
  });
  // The nose: a fat clay knob.
  ball(P, hx + 20, ey + 4, 3, 2.8, CLAY, 1);
  // The mouth: across the front of his face. Dark inside, embers on the tongue, teeth top and bottom.
  const mx0 = hx - 6, mx1 = hx + 21, my = hy + 7;
  const open = Math.max(1, jaw);
  for (let x = mx0; x <= mx1; x++) {
    const u = (x - mx0) / (mx1 - mx0); // 0 at the corner, 1 at the front
    const h = Math.round(open * (0.4 + 0.6 * Math.sin(Math.min(1, u * 1.3) * Math.PI * 0.5)));
    const top = my - Math.round(h * 0.35), bot = my + h;
    for (let y = top; y <= bot; y++) {
      const deep = h > 1 && y > top && y < bot && u > 0.2;
      if (deep && y >= bot - Math.max(1, Math.round(h * 0.45))) hot(P, x, y, (x + y) % 3 === 0 ? FI[4] : (glow > 0 ? FI[3] : FI[2])); // embers on his tongue
      else px1(P, x, y, deep ? FI[0] : SO[0]);
    }
    // Teeth: blunt clay ones with two iron ones; the upper row along the lip, the lower along the jaw.
    if (u > 0.12 && (x % 3) !== 2) {
      const iron = x - mx0 === 13 || x - mx0 === 21;
      px1(P, x, top, iron ? IRON[3] : x % 3 ? BONE : ASHGREY); if (h > 1) px1(P, x, top + 1, iron ? IRON[2] : x % 3 ? ASHGREY : SO[4]);
      if (h > 3) px1(P, x, bot, iron ? IRON[2] : x % 3 ? ASHGREY : BONE);
    }
  }
  // The lips: a fat lower lip in shadow, the upper line turned up at the corner (delighted).
  line(P, mx0, my + open + 1, mx1, my + open + 1, CL[0]);
  px1(P, mx0 - 1, my - 1, SO[1]); px1(P, mx0 - 2, my - 2, SO[2]);
  // Chins under it.
  line(P, hx + 2, my + open + 4, hx + 16, my + open + 4, CL[0]);

  // The near arm (in front): his right, with the ladle.
  const shR = [bcx + 26 + lean, 46 + by];
  let handR, elbR, ang, heap = 1;
  if (lad === 'up') { handR = [bcx + 46 + lean, 14 + by]; elbR = [bcx + 46 + lean, 36 + by]; ang = Math.PI * 1.12; heap = 2; }
  else if (lad === 'down') { handR = [bcx + 46 + lean, 64 + by]; elbR = [bcx + 38 + lean, 56 + by]; ang = 0.95; heap = 0; }
  else { handR = [bcx + 40 + lean, 54 + by]; elbR = [bcx + 40 + lean, 64 + by]; ang = -1.15; }
  limb(P, shR[0], shR[1], elbR[0], elbR[1], 6, COAT, 0, 5);
  limb(P, elbR[0], elbR[1], handR[0], handR[1], 5, CLAY, 0, 5);
  ladle(P, handR[0], handR[1], ang, 16, heap);
  ball(P, handR[0], handR[1], 5, 4.6, CLAY, 1); // the fist round the handle
  px1(P, handR[0] - 2, handR[1] - 3, CLAY[5]);
  line(P, handR[0] - 3, handR[1], handR[0] + 3, handR[1], CL[0]); // knuckles

  // Gaping: embers tipping off the ladle into his mouth.
  if (lad === 'up') [[30, 2], [27, 6], [24, 9], [22, 12], [26, 12]].forEach(([dx, dy], i) => hot(P, hx + dx - 8, hy + dy - 4, i % 2 ? FI[4] : FI[3]));
  // The chomp: sparks thrown off the jaws as they shut.
  if (o.snap) [[23, -2], [27, 1], [25, 5], [30, 3], [28, 9], [33, 0], [22, 11], [31, 7]].forEach(([dx, dy], i) => hot(P, hx + dx, my + dy - 2, i % 3 === 0 ? FI[4] : i % 3 === 1 ? FI[3] : FI[2]));
}

/* ---------- The Craw ---------- */
/** Canvas for the Craw (the old 56 sheet is about 38 px on this texel). */
const CR = { W: 40, H: 40, ox: 0, oy: 0 };
/** o: p (throb 0-2: the sac swells and glows). */
function craw(P, o = {}) {
  const p = o.p ?? 0, cx = 20, cy = 22;
  // The stub of his gullet it hangs from, at the top.
  poly(P, [[cx - 6, 2], [cx + 6, 2], [cx + 4, 8], [cx - 4, 8]], (x, y) => tone(CLAY, (x - cx) / 6, -0.4, 0.8, -1));
  // The sac: clay stretched thin and glowing from inside (bright at the middle, the clay showing at the rim).
  const rx = 15 + p * 0.7, ry = 14 + p * 0.6;
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = Math.hypot(dx, dy);
    if (d > 1) continue;
    if (d > 0.82) px1(P, x, y, tone(CLAY, dx, dy, Math.sqrt(Math.max(0.05, 1 - d * d)), 1));
    else hot(P, x, y, d < 0.25 + p * 0.06 ? FI[4] : d < 0.5 ? FI[3] : d < 0.7 ? FI[2] : FI[1]);
  }
  // Veins (dark, where the clay is thicker) over the glow.
  [[[-9, -4], [-5, 2], [-8, 9]], [[5, -9], [8, -2], [11, 5]], [[-2, 11], [2, 6], [7, 10]]].forEach((v) => {
    for (let k = 0; k < v.length - 1; k++) line(P, cx + v[k][0], cy + v[k][1], cx + v[k + 1][0], cy + v[k + 1][1], FI[0]);
  });
  // A shine where it is stretched tightest.
  [[-7, -6], [-6, -7], [-5, -7], [-8, -5]].forEach(([dx, dy]) => px1(P, cx + dx, cy + dy, BONE));
  // The iron strap round it and the padlock holding it shut: break it.
  for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const u = (x + 0.5 - cx) / rx; if (Math.abs(u) >= 1) continue;
    const y = Math.round(cy + 2 + u * u * 2);
    px1(P, x, y, tone(IRON, u, -0.3, Math.sqrt(1 - u * u), 1)); px1(P, x, y + 1, IRON[1]);
  }
  P.r(cx - 3, cy + 4, 7, 6, IRON[2]); P.r(cx - 3, cy + 4, 7, 1, IRON[3]); P.r(cx - 3, cy + 9, 7, 1, IRON[1]);
  [[-2, 3], [-2, 2], [-1, 1], [0, 1], [1, 1], [2, 2], [2, 3]].forEach(([dx, dy]) => px1(P, cx + dx, cy + dy, IRON[3])); // the shackle
  px1(P, cx, cy + 6, SO[0]); px1(P, cx, cy + 7, SO[0]);
}

let _sets = null;
/** Pixel sets for Uncle Glut and his Craw, keyed by their 2D texture keys (renderer.ts PIX). */
export function glutSets() {
  if (_sets) return _sets;
  const make = (S, draw, o) => lazy(() => { const P = new Pix(S.W, S.H, S.ox, S.oy); draw(P, o); return finalize(P, false); });
  const m = {};
  // A waddle: the gut bobs, a boot steps under it, the jaw chews, the keys swing.
  [0, 1, 2, 3].forEach((k) => {
    m[k] = make(GL, glut, { by: [0, 1, 0, 1][k], feet: k === 1 ? [3, 0] : k === 3 ? [0, 3] : [0, 0], jaw: [2, 4, 2, 1][k], chew: [0, 1, 0, 1][k], sw: [0, 1, 0, -1][k] });
  });
  // Chomp and Gorge (his casts): head back, jaws gaping, the ladle raised to tip its embers in, the door's edge blazing.
  m.wind = make(GL, glut, { tilt: 3, lean: -2, jaw: 8, ladle: 'up', glow: 2, by: -1, sw: -1 });
  // The cast goes off: lunged forward, jaws snapped shut on a spray of sparks, the ladle swung down.
  m.atk = make(GL, glut, { lean: 4, jaw: 0, ladle: 'down', glow: 1, snap: true, by: 1, feet: [0, 2], sw: 2 });
  const c = {};
  [0, 1, 2, 1].forEach((p, k) => { c[k] = make(CR, craw, { p }); });
  // Free sprite (tools/kit/kitbosses.py, credits in docs/art/credits.md) over the drawn frames (his Craw keeps its drawn set), by key; no glow rim on it.
  kitAll(m, GLUT_KIT, KIT_FOE_K); KIT_NO_RIM.add('vorhulm');
  _sets = { vorhulm: m, craw: c };
  return _sets;
}
