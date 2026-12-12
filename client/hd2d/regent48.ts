// style: palette-only
// @ts-nocheck
/**
 * The Flue raid's boss, the Furnace Regent (id `regent`, texture keys `regentRaid` and, in his phase 3 Abdication,
 * `regentAbdicate`), as pixel art (HD-2D, 30 Nov; docs/art/hd2d-direction.md). On the heroes' texel like every pixel
 * foe (foes48.ts FOE_PX). Kept in its own file so boss passes running side by side don't edit one list; the renderer
 * merges regentSets() into its PIX. Before this the HD-2D view drew him from art.ts's flat-shaded `regent()` on its own
 * grid (BOSS, BOSS_PX), the last boss off the 48 px texel.
 *
 * world.md: "Rules in Grandmother's name while she sleeps, and hands out burning Decrees to prove it. Pompous,
 * official, 'by order of'." So a tall clay steward of the Court dressed as a magistrate: a long soot-and-oxblood state
 * robe with a brass hem, a wide mantle with a collar of white ash (his ermine), a powdered wig of ash curls under a
 * brass crown that burns, a brass monocle on a haughty clay face with furnace-slit eyes and a down-turned molten
 * mouth. His robe opens at the chest on a stove grate, his office's fire, glowing behind iron bars. In his front hand
 * the Seal: a brass sceptre topped with a burning wax seal stamped with a crown (what he stamps the Decrees with); in
 * the back hand a rolled Decree, its end smouldering. Two more wax seals hang from his belt on chains.
 *
 * Size: as the Colossus (colossus48.ts), drawn on a bigger canvas at the same texel, about 2.8x a hero's height (a hero
 * figure is ~48 px; he is ~134 px from crown flame to hem). Sprite only: the sim's radius, feet ring and hit box are
 * unchanged.
 *
 * Contrast (the Flue floor is a mid warm brick, renderer.ts THEMES.flue tile): his robe and mantle are near-black soot
 * and oxblood, so he reads as a dark silhouette; the brass, the white ash collar and wig, and the fire (grate, crown,
 * seal, eyes) are the light accents.
 *
 * Frames (face right): walk 0-3 (a stately procession: the hem sways, a shoe peeks out under it on each step, the Seal
 * is planted as a staff and moves with him, the crown flames flicker), `wind` (a blow or his Last Word winding up:
 * the Seal raised high over his head, the Decree unrolled and held out burning, the crown flaring: "by order of") and
 * `atk` (the blow landing: the Seal stamped down on the floor in front of him, a ring of fire and sparks round it).
 * `regentAbdicate` is the same set as he abdicates: crown tipped and guttering, wig askew, the mantle slipped off his
 * front shoulder, the grate white-hot, the robe scorched, the Decree dropped and burning at his feet.
 *
 * Every colour comes from style.ts (MASTER), so this file is palette-only.
 */
import { MASTER } from '../style';
import { Pix, finalize, lazy, ball, px1, tone } from './art';
import { poly, line } from './foes48';
import { kitAll, KIT_FOE_K, KIT_NO_RIM } from './kit';
import { REGENT_KIT, REGENT_ABD_KIT } from './kitbosses';

const { soot: SO, clay: CL, fire: FI, hearth: HE, iron: IR } = MASTER;
/** The state robe: soot, oxblood only where the light catches it (the Flue's hot light turned a redder robe bright red). */
const ROBE = [SO[0], SO[1], SO[2], SO[2], FI[0], FI[0]];
/** The mantle: darker than the robe, so the ash collar and the grate stand out against it. */
const MANTLE = [SO[0], SO[1], SO[2], SO[3], FI[0]];
/** Brass: the hem, the crown, the Seal's shaft, the monocle. */
const BRASS = [SO[3], CL[0], HE[0], HE[0], CL[3], HE[1]];
/** White ash: the collar and the wig. */
const ASH = [SO[3], SO[4], CL[2], CL[3], HE[1]];
/** His clay face and hands. */
const SKIN = [SO[3], CL[0], CL[1], CL[2], CL[3]];
/** Iron (the grate frame, his shoes, chain links). */
const IRON = [SO[1], IR[0], IR[1], IR[2], IR[3]];
/** Molten, darkest to white-hot (all glowing). */
const MOLTEN = [FI[1], FI[2], FI[3], FI[4]];
/** Parchment for the Decree. */
const PAPER = [SO[4], CL[2], CL[3], HE[1]];

/** A glowing pixel (on the glow mask, so it blooms). */
const hot = (P, x, y, c = FI[3]) => px1(P, Math.round(x), Math.round(y), c, 1);
/** A small seeded hash in 0..1. */
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** A run of shaded balls from (sx, sy) to (ex, ey): a sleeve or a limb. */
function limb(P, sx, sy, ex, ey, r0, r1, ramp, lift = 0, steps = 10) {
  for (let i = 0; i <= steps; i++) { const k = i / steps; ball(P, sx + (ex - sx) * k, sy + (ey - sy) * k, r0 + (r1 - r0) * k, r0 + (r1 - r0) * k, ramp, lift); }
}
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
/** A thick line: `w` px across, drawn as offset lines. */
function bar(P, x0, y0, x1, y1, w, col) {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  for (let k = 0; k < w; k++) {
    const o = k - (w - 1) / 2;
    line(P, x0 + nx * o, y0 + ny * o, x1 + nx * o, y1 + ny * o, typeof col === 'function' ? col(o / Math.max(1, (w - 1) / 2)) : col);
  }
}

/**
 * The Seal: a brass sceptre from the hand at (hx, hy) along angle `a` (radians, 0 = up, + = toward his front), the
 * shaft reaching `up` px beyond the hand to the seal and `down` px below it, the seal burning (`blaze` 0-2).
 * Returns the seal's centre.
 */
function seal(P, hx, hy, a, up, down, blaze, flat = false) {
  const ux = Math.sin(a), uy = -Math.cos(a);
  const tx = hx + ux * up, ty = hy + uy * up, bx = hx - ux * down, by = hy - uy * down;
  // The shaft: brass, lit on its top-left edge, iron bands every so often.
  bar(P, bx, by, tx, ty, 3, (o) => (o < -0.3 ? BRASS[4] : o > 0.3 ? BRASS[1] : BRASS[2]));
  for (let k = 0.15; k < 1; k += 0.22) { const x = bx + (tx - bx) * k, y = by + (ty - by) * k; bar(P, x - ux * 1, y - uy * 1, x + ux * 1, y + uy * 1, 5, IR[k > 0.5 ? 2 : 1]); }
  // A brass cup under the seal, then the seal itself: a disc of wax (glowing at the rim) stamped with a crown.
  const sx = tx + ux * 7, sy = ty + uy * 7, r = 8;
  bar(P, tx, ty, tx + ux * 4, ty + uy * 4, 7, BRASS[3]);
  if (flat) {
    // Stamped flat on the floor: a squashed disc seen from above, the crown burning on it.
    for (let y = -3; y <= 3; y++) for (let x = -r - 2; x <= r + 2; x++) {
      const d = Math.hypot(x / (r + 2), y / 3.5);
      if (d > 1) continue;
      hot(P, sx + x, sy + y, d > 0.8 ? MOLTEN[1] : d > 0.5 ? MOLTEN[2] : MOLTEN[blaze > 1 ? 3 : 2]);
    }
    return [sx, sy];
  }
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = Math.hypot(x, y) / r;
    if (d > 1) continue;
    if (d > 0.8) px1(P, sx + x, sy + y, x + y < 0 ? BRASS[4] : BRASS[1]);
    else if (d > 0.62) hot(P, sx + x, sy + y, blaze > 1 ? MOLTEN[2] : MOLTEN[1]);
    else px1(P, sx + x, sy + y, tone(ROBE, x / r, y / r, Math.sqrt(1 - d * d), 2));
  }
  // The crown stamped in it: three points over a band, glowing.
  const c = blaze > 1 ? MOLTEN[3] : MOLTEN[2];
  for (let x = -3; x <= 3; x++) hot(P, sx + x, sy + 2, c);
  for (const x of [-3, 0, 3]) for (let y = 0; y < (x ? 3 : 4); y++) hot(P, sx + x, sy + 1 - y, c);
  // Flame licking off the seal.
  flame(P, sx + ux * (r - 2), sy + uy * (r - 2), 5 + blaze * 3, ux * 3, 2.2);
  return [sx, sy];
}

/** A Decree hanging from a chain (the belt seals): a small burning wax disc at (x, y). */
function beltSeal(P, x, y, len, swing) {
  for (let k = 0; k < len; k++) px1(P, Math.round(x + swing * k / len), y + k, k % 2 ? IR[2] : IR[3]);
  const cx = Math.round(x + swing), cy = y + len + 3;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const d = Math.hypot(dx, dy);
    if (d > 3.3) continue;
    if (d > 2.3) px1(P, cx + dx, cy + dy, FI[0]); else hot(P, cx + dx, cy + dy, d < 1 ? MOLTEN[2] : MOLTEN[1]);
  }
}

/* ---------- The Regent ---------- */
/** Canvas: room overhead for the Seal raised high, in front for the stamp. He stands at 4% from the bottom. */
const RG = { W: 180, H: 188, ox: 0, oy: 0 };
const CX = 84, BASE = 180;

/**
 * o: by (bob, px down), step (-1 back shoe out, 1 front shoe out, 0 none), sway (hem, -1..1), staff (the planted
 * Seal's lean, -1..1), pulse 0-2 (glow), flick 0-3 (flames), pose 'walk' | 'up' | 'stamp', abd (Abdication).
 */
function regent(P, o = {}) {
  const by = o.by ?? 0, step = o.step ?? 0, sway = o.sway ?? 0, staff = o.staff ?? 0, pulse = o.pulse ?? 1, flick = o.flick ?? 0;
  const pose = o.pose ?? 'walk', abd = !!o.abd;
  // The upper body draws up tall on the haul and bows forward on the stamp; he sags when abdicating.
  const lean = (pose === 'up' ? -3 : pose === 'stamp' ? 6 : 0) + (abd ? 2 : 0);
  const ty = by + (pose === 'up' ? -3 : pose === 'stamp' ? 4 : 0) + (abd ? 3 : 0);
  const sh = 90 + ty; // the shoulder line
  const neck = [CX + 4 + lean, 80 + ty];

  // The back arm's Decree: rolled at his hip when walking or stamping, unrolled and held out on the wind-up.
  const backHand = pose === 'up' ? [CX - 40 + lean, 98 + ty] : [CX - 30 + lean * 0.5, 128 + ty];
  // The Seal: planted beside him as a staff in the walk, raised on the wind-up, stamped down in front on the blow.
  const frontHand = pose === 'up' ? [CX + 32 + lean, 62 + ty] : pose === 'stamp' ? [CX + 40 + lean, 118 + ty] : [CX + 34 + staff, 116 + by];
  const sealA = pose === 'up' ? 0.12 : pose === 'stamp' ? 2.42 : staff * 0.04;

  // The back sleeve first (it sits behind the robe).
  limb(P, CX - 22 + lean, sh + 4, backHand[0] + 4, backHand[1] - 6, 8, 10, ROBE, -1, 10);
  ball(P, backHand[0], backHand[1], 3.4, 3.4, SKIN, 0);
  // The Seal, planted or stamped, goes behind the front sleeve; raised, it is drawn last (over the head).
  const drawSeal = () => {
    if (pose === 'walk') return seal(P, frontHand[0], frontHand[1], sealA, 34, BASE - 1 - frontHand[1], pulse > 1 ? 2 : 1);
    if (pose === 'up') return seal(P, frontHand[0], frontHand[1], sealA, 40, 26, 2);
    return seal(P, frontHand[0], frontHand[1], sealA, 46, 14, 2, true);
  };
  if (pose === 'walk') drawSeal();

  // Shoes: iron-shod, peeking out under the hem, one forward on each step.
  for (const [sx, side] of [[CX - 12, -1], [CX + 10, 1]]) {
    const out = step === side ? 5 : 0, sy = BASE - 2;
    for (let y = sy - 3; y <= sy; y++) for (let x = sx - 5; x <= sx + 6 + out; x++) px1(P, x, y, tone(IRON, (x - sx - out * 0.5) / 7, y === sy - 3 ? -0.8 : 0.2, 0.6));
    px1(P, sx + 6 + out, sy - 2, IR[3]);
  }

  // The robe: a long bell from the shoulders to the hem, its folds swinging with the walk.
  const r0 = sh + 4, r1 = BASE - 3;
  for (let y = r0; y <= r1; y++) {
    const t = (y - r0) / (r1 - r0);
    const hw = 21 + t * 19, c0 = CX + lean * (1 - t) + sway * t * t * 4;
    for (let x = Math.floor(c0 - hw); x <= Math.ceil(c0 + hw); x++) {
      const nx = (x + 0.5 - c0) / hw;
      if (Math.abs(nx) > 1) continue;
      // Folds: the normal ripples across the cloth, deeper toward the hem.
      const fold = Math.sin(nx * 9 + sway * 1.5 + 0.6) * (0.25 + t * 0.35);
      px1(P, x, y, tone(ROBE, Math.max(-1, Math.min(1, nx + fold)), -0.1 + t * 0.3, Math.sqrt(Math.max(0, 1 - nx * nx)), 0));
      // Abdication: the hem scorched, cinders smouldering in it.
      if (abd && t > 0.8 && hash(x, y) > 0.86) hot(P, x, y, (x + flick) % 3 ? FI[1] : FI[2]);
    }
    // The brass hem band.
    if (y >= r1 - 3) for (let x = Math.floor(c0 - hw); x <= Math.ceil(c0 + hw); x++) {
      const nx = (x + 0.5 - c0) / hw;
      px1(P, x, y, y === r1 - 3 ? BRASS[4] : y === r1 ? BRASS[1] : tone(BRASS, nx, 0, Math.sqrt(Math.max(0, 1 - nx * nx))));
    }
  }

  // The front panel: a soot tabard, brass-edged, down from the grate to the hem, a crown worked on it in brass.
  {
    const p0 = 124 + ty, p1 = BASE - 4;
    for (let y = p0; y <= p1; y++) {
      const t = (y - p0) / (p1 - p0), c0 = CX + 6 + lean * (1 - t) * 0.6 + sway * t * t * 3, hw = 7 + t * 4;
      for (let x = Math.floor(c0 - hw); x <= Math.ceil(c0 + hw); x++) {
        const edge = Math.abs(x + 0.5 - c0) > hw - 1.2;
        px1(P, x, y, edge ? (x < c0 ? BRASS[4] : BRASS[2]) : tone(MANTLE, (x - c0) / hw * 0.6, 0, 0.8, 1));
      }
    }
    const ex = CX + 6 + lean * 0.4, ey = 140 + ty;
    for (let x = -4; x <= 4; x++) px1(P, ex + x, ey + 3, BRASS[4]);
    for (const x of [-4, 0, 4]) for (let y = 0; y < (x ? 3 : 5); y++) px1(P, ex + x, ey + 2 - y, BRASS[x < 0 ? 4 : 3]);
    px1(P, ex, ey - 3, FI[0]);
  }

  // The belt: a brass-studded sash, two Decree seals hanging off it on chains (not while abdicating: they lapse).
  {
    const y = 122 + ty;
    for (let x = CX - 22 + lean; x <= CX + 24 + lean; x++) { px1(P, x, y, BRASS[2]); px1(P, x, y + 1, BRASS[1]); if ((x - CX) % 6 === 0) px1(P, x, y, BRASS[5]); }
    if (!abd) {
      beltSeal(P, CX - 12 + lean, y + 2, 10, sway * 1.5);
      beltSeal(P, CX + 20 + lean, y + 2, 7, sway * 1.2);
    }
  }

  // The grate: the robe opens over his chest on a stove door, his office's fire behind iron bars. White-hot as he abdicates.
  {
    const gx = CX - 8 + lean, gy = 100 + ty, gw = 24, gh = 20;
    P.r(gx - 2, gy - 2, gw + 4, gh + 4, SO[1]);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const d = Math.hypot((x - gw / 2) / (gw / 2), (y - gh * 0.62) / (gh / 2));
      hot(P, gx + x, gy + y, abd ? (d < 0.7 ? MOLTEN[3] : MOLTEN[2]) : d < 0.4 ? MOLTEN[3] : d < 0.78 ? MOLTEN[2] : MOLTEN[pulse > 1 ? 2 : 1]);
    }
    // The iron frame (lit top-left) and the bars, with a little arched top like a stove door.
    for (let x = -1; x <= gw; x++) { px1(P, gx + x, gy - 1, IRON[x < gw / 2 ? 4 : 3]); px1(P, gx + x, gy + gh, IRON[1]); }
    for (let y = -1; y <= gh; y++) { px1(P, gx - 1, gy + y, IRON[3]); px1(P, gx + gw, gy + y, IRON[1]); }
    for (let x = 2; x < gw - 2; x++) px1(P, gx + x, gy - 2 - Math.round(Math.sin((x / gw) * Math.PI) * 2), IRON[3]);
    for (const bx of [4, 9, 14, 19]) for (let y = 0; y < gh; y++) px1(P, gx + bx, gy + y, y % 5 === 0 ? IRON[3] : IRON[1]);
    for (let x = 0; x < gw; x++) px1(P, gx + x, gy + 10, IRON[2]);
    // Heat shimmering up out of it.
    for (const [dx, dy] of [[5, -4], [12, -5], [18, -3]]) hot(P, gx + dx + (flick % 2), gy + dy - (flick % 3), FI[2]);
  }

  // The mantle: a wide cape over the shoulders and down his back, an ash collar round it. Abdicating, it has slipped off his front shoulder.
  {
    const my0 = sh - 8, my1 = sh + 16;
    for (let y = my0; y <= my1; y++) {
      const t = (y - my0) / (my1 - my0);
      const hwB = 30 + t * 4, hwF = abd ? 18 - t * 6 : 30 + t * 2, c0 = CX + 2 + lean;
      for (let x = Math.floor(c0 - hwB); x <= Math.ceil(c0 + hwF); x++) {
        const hw = x < c0 ? hwB : hwF, nx = (x + 0.5 - c0) / hw;
        // The shoulders: round on top; the cape hangs lower at the back, its front edge parted over the grate.
        if (t < 0.4 && Math.abs(nx) > 0.6 + t) continue;
        if (x > c0 - 9 && x < c0 + 15 && t > 0.6) continue;
        px1(P, x, y, tone(MANTLE, nx, -0.6 + t, Math.sqrt(Math.max(0, 1 - nx * nx)), 0));
      }
    }
    // Abdicating: the slipped mantle hangs off his front arm.
    if (abd) for (let y = sh + 6; y <= sh + 30; y++) for (let x = CX + 18 + lean; x <= CX + 26 + lean + (y - sh) * 0.2; x++) px1(P, x, y, tone(MANTLE, (x - CX - 22 - lean) / 6, 0.2, 0.7));
    // The ash collar: white ash with soot specks (his ermine), round his neck and along the mantle's top.
    for (let k = -26; k <= (abd ? 12 : 26); k++) {
      const x = CX + 2 + lean + k, y = sh - 8 + Math.round((k / 26) ** 2 * 7);
      for (let d = 0; d < 5; d++) px1(P, x, y + d - 1, (hash(x, y + d) > 0.86 && d > 0 && d < 4) ? SO[1] : tone(ASH, k / 30, (d - 2) / 3, 0.7, d === 0 ? 1 : 0));
    }
  }

  // The front sleeve: a bell sleeve down to the hand on the Seal, his clay hand round the shaft.
  const fsh = [CX + 24 + lean, sh + 2];
  limb(P, fsh[0], fsh[1], frontHand[0] - 3, frontHand[1] + (pose === 'up' ? 6 : -6), 9, 10, ROBE, pose === 'up' ? 1 : 0, 10);
  // A brass cuff at the wrist.
  ball(P, frontHand[0] - 1, frontHand[1] + (pose === 'up' ? 3 : -3), 5, 3, BRASS, 0);
  ball(P, frontHand[0], frontHand[1], 3.6, 3.6, SKIN, 1);

  // The head: a haughty clay face tipped up, furnace-slit eyes under a heavy brow, a brass monocle, a down-turned molten mouth.
  const hx = neck[0] + 2 + (abd ? -1 : 0), hy = 66 + ty + (abd ? 2 : 0);
  // The wig behind the face: ash curls down to his shoulders at the back, rows of round puffs.
  const askew = abd ? -2 : 0;
  for (const [dx, dy] of [[-12, 4], [-13, 10], [-12, 16], [-8, 19], [-14, -2], [-10, -8], [-4, -12]]) ball(P, hx + dx + askew, hy + dy, 4.6, 4.2, ASH, 0);
  ball(P, hx + 1, hy, 10.5, 12, SKIN, 0);
  // Jowls and a proud double chin.
  ball(P, hx + 4, hy + 9, 8, 4.5, SKIN, 0);
  // The wig's top over the brow, its front curl over the ear.
  ball(P, hx - 2 + askew, hy - 9, 11, 5, ASH, 1);
  ball(P, hx - 8 + askew, hy + 2, 3.6, 4, ASH, 0);
  // The brow: a heavy soot ridge sloping down to the front (the scowl).
  for (let x = hx + 1; x <= hx + 11; x++) px1(P, x, hy - 3 + Math.round((x - hx) * 0.18), SO[2]);
  // Eyes: two glowing slits; wide on the wind-up and the stamp.
  const open = pose === 'walk' ? 0 : 1;
  for (const [ex, w] of [[hx + 3, 3], [hx + 8, 4]]) for (let x = ex; x < ex + w; x++) {
    hot(P, x, hy - 1 + Math.round((x - hx) * 0.18), x === ex + 1 ? MOLTEN[3] : MOLTEN[2]);
    if (open || pulse > 1) hot(P, x, hy + Math.round((x - hx) * 0.18), MOLTEN[1]);
  }
  // The monocle: a brass ring round the front eye, a glint, a fine chain down to the collar.
  {
    const mx = hx + 9.5, my = hy, r = 3.4;
    for (let a = 0; a < 24; a++) { const t = (a / 24) * Math.PI * 2; px1(P, Math.round(mx + Math.cos(t) * r), Math.round(my + Math.sin(t) * r), a < 12 ? BRASS[2] : BRASS[4]); }
    px1(P, Math.round(mx - 1), Math.round(my - 2), HE[1]);
    for (let k = 1; k < 9; k++) px1(P, Math.round(mx + 2 + k * 0.3), Math.round(my + r + k * 1.4), k % 2 ? BRASS[2] : BRASS[3]);
  }
  // The nose: long, lifted.
  for (let k = 0; k < 4; k++) px1(P, hx + 11 + Math.round(k * 0.4), hy + 1 + k, k === 3 ? CL[0] : CL[3]);
  px1(P, hx + 12, hy + 5, SO[3]);
  // The mouth: a molten line turned down at the corner; open on the wind-up ("by order of"), shut on the stamp.
  {
    const my = hy + 8;
    for (let x = hx + 3; x <= hx + 10; x++) hot(P, x, my + (x < hx + 5 ? 1 : 0), MOLTEN[1]);
    if (pose === 'up') { for (let x = hx + 4; x <= hx + 9; x++) { hot(P, x, my + 1, MOLTEN[2]); hot(P, x, my + 2, MOLTEN[pulse > 1 ? 3 : 2]); } }
  }
  // The crown: a brass circlet of points on the wig, flames burning up out of it. Abdicating, tipped back and guttering low.
  {
    const cx = hx - 1 + askew, cy = hy - 13 + (abd ? 1 : 0), tilt = abd ? -0.22 : 0;
    const at = (dx, dy) => [cx + dx * Math.cos(tilt) - dy * Math.sin(tilt), cy + dx * Math.sin(tilt) + dy * Math.cos(tilt)];
    // Flames first (behind the front points).
    const tall = pose === 'up' ? 1.5 : 1;
    [[-6, 7], [-2, 11], [2, 10], [6, 7]].forEach(([dx, h], k) => {
      const [fx, fy] = at(dx, -2);
      const hh = abd ? Math.max(2, h * 0.35 + ((k + flick) % 2)) : h * tall + ((k + flick) % 2) * 2 + pulse;
      flame(P, fx, fy, hh, abd ? -4 : (((flick + k) % 3) - 1), 2.4);
    });
    // The circlet: a brass band with four points, lit on its left.
    for (let dx = -8; dx <= 8; dx++) for (let dy = 0; dy < 3; dy++) { const [x, y] = at(dx, dy); px1(P, Math.round(x), Math.round(y), dy === 0 ? BRASS[5] : tone(BRASS, dx / 9, 0, 0.7)); }
    for (const dx of [-7, -2, 3, 8]) for (let dy = -4; dy < 0; dy++) { const [x, y] = at(dx + (dy < -2 ? 0 : 0), dy); px1(P, Math.round(x), Math.round(y), dy === -4 ? BRASS[5] : BRASS[dx < 0 ? 4 : 3]); }
    // A wax-seal jewel in front, glowing.
    const [jx, jy] = at(0, 1); hot(P, jx, jy, MOLTEN[2]); hot(P, jx + 1, jy, MOLTEN[1]);
  }

  // The Decree in the back hand: rolled at his hip, its end smouldering; held out unrolled and burning on the wind-up;
  // dropped at his feet and burning when he abdicates.
  {
    const [dx0, dy0] = backHand;
    if (abd && pose !== 'up') {
      // Dropped on the floor behind him, half burnt.
      const fx = CX - 42, fy = BASE - 3;
      for (let x = 0; x < 16; x++) for (let y = 0; y < 3; y++) px1(P, fx + x, fy + y, tone(PAPER, (x - 8) / 9, y - 1, 0.6));
      for (let x = 10; x < 17; x++) hot(P, fx + x, fy + (x % 2), MOLTEN[(x + flick) % 3 ? 1 : 2]);
      flame(P, fx + 14, fy, 6 + (flick % 2) * 2, 1, 2);
    } else if (pose === 'up') {
      // Unrolled: a sheet hanging from the hand, lines of writing, a seal at its foot, its lower edge on fire.
      const sx = dx0 - 9, sy = dy0 - 2, sw = 16, shh = 32;
      for (let x = -1; x <= sw; x++) for (let k = 0; k < 3; k++) px1(P, sx + x, sy - 1 + k, tone(PAPER, 0, k - 1, 0.7, 1)); // the top roll
      for (let y = 2; y < shh; y++) for (let x = 0; x < sw; x++) {
        const burnt = y > shh - 5 + ((x * 7 + flick) % 3);
        if (burnt) continue;
        px1(P, sx + x, sy + y, tone(PAPER, (x - sw / 2) / sw, (y / shh) * 0.4, 0.8, 0));
      }
      for (let y = 6; y < shh - 9; y += 3) for (let x = 2; x < sw - 2 - ((y / 3) % 3); x++) if (hash(x, y) > 0.25) px1(P, sx + x, sy + y, SO[3]);
      beltSeal(P, sx + sw / 2, sy + shh - 12, 1, 0);
      for (let x = 0; x < sw; x++) { const y = sy + shh - 5 + ((x * 7 + flick) % 3); hot(P, sx + x, y, MOLTEN[2]); hot(P, sx + x, y - 1, MOLTEN[1]); }
      flame(P, sx + 4, sy + shh - 5, 6, -1, 2); flame(P, sx + 12, sy + shh - 5, 5, 1, 2);
    } else {
      // Rolled: a short tube across the hand, a seal ribbon, a smouldering end.
      for (let x = -9; x <= 7; x++) for (let y = -3; y <= 3; y++) px1(P, dx0 + x, dy0 + y, tone(PAPER, 0, y / 3.5, Math.sqrt(Math.max(0, 1 - (y / 3.5) ** 2)), x < -7 ? -1 : 0));
      px1(P, dx0 - 1, dy0 + 4, FI[0]); px1(P, dx0 - 1, dy0 + 5, FI[0]); px1(P, dx0, dy0 + 6, FI[0]);
      for (let y = -2; y <= 2; y++) hot(P, dx0 - 10, dy0 + y, (y + flick) % 2 ? MOLTEN[1] : MOLTEN[2]);
      hot(P, dx0 - 11, dy0 - 3 - (flick % 2), FI[2]);
    }
    ball(P, dx0, dy0, 3.4, 3.4, SKIN, 0); // the hand over it
  }

  // The Seal raised or stamped goes over everything.
  if (pose !== 'walk') {
    const [sx, sy] = drawSeal();
    if (pose === 'stamp') {
      // A ring of fire round the stamp, sparks and cinders thrown up.
      for (let a = 0; a < 40; a++) { const t = (a / 40) * Math.PI * 2; const x = sx + Math.cos(t) * 18, y = sy + Math.sin(t) * 5; if (hash(a, 3) > 0.25) hot(P, x, y, a % 3 ? MOLTEN[1] : MOLTEN[2]); }
      [[-14, -10], [-6, -18], [8, -16], [16, -8], [0, -24], [-20, -4], [22, -3]].forEach(([dx, dy], k) => hot(P, sx + dx, sy + dy - (flick % 2), k % 2 ? MOLTEN[3] : MOLTEN[2]));
    } else {
      // Embers spitting off the raised seal.
      [[-6, -8], [6, -12], [10, -2], [-10, 0]].forEach(([dx, dy]) => hot(P, sx + dx, sy + dy, FI[3]));
    }
  }
}

let _sets = null;
/** Pixel sets for the Furnace Regent, keyed by his raid texture keys (renderer.ts PIX): regentRaid and regentAbdicate. */
export function regentSets() {
  if (_sets) return _sets;
  const make = (o) => lazy(() => { const P = new Pix(RG.W, RG.H, RG.ox, RG.oy); regent(P, o); return finalize(P, false); });
  const set = (abd) => {
    const m = {};
    // A stately procession: back shoe out, settle, front shoe out, settle; the hem swings and the planted Seal leans with him.
    [0, 1, 2, 3].forEach((k) => {
      m[k] = make({ abd, step: [-1, 0, 1, 0][k], by: [0, 1, 0, 1][k], sway: [1, 0, -1, 0][k], staff: [-1, 0, 1, 0][k], pulse: [1, 2, 1, 0][k], flick: k });
    });
    // A blow or the Last Word winding up: the Seal raised high, the Decree unrolled and burning, the crown flaring.
    m.wind = make({ abd, pose: 'up', pulse: 2, flick: 1 });
    // The blow landing: the Seal stamped on the floor in front of him, a ring of fire round it.
    m.atk = make({ abd, pose: 'stamp', pulse: 2, flick: 2 });
    return m;
  };
  // Free sprite (tools/kit/kitbosses.py, credits in docs/art/credits.md) over the drawn frames, by key; no glow rim on it.
  _sets = { regentRaid: kitAll(set(false), REGENT_KIT, KIT_FOE_K), regentAbdicate: kitAll(set(true), REGENT_ABD_KIT, KIT_FOE_K) };
  KIT_NO_RIM.add('regentRaid'); KIT_NO_RIM.add('regentAbdicate');
  return _sets;
}
