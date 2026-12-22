// style: palette-only
// @ts-nocheck
/**
 * The Kiln's named rare, the Taster (id `ashmaw`), as pixel art (batch 13 step 6c, 18 Dec 2026). Until now the 3D look
 * borrowed its 2D sheet (client/textures.ts drawAshmaw, a smooth frost-ash beast from before the rename), the last Kiln
 * foe without a 48 px set. The 2D look keeps that sheet, unchanged, until Steve answers the sprite card
 * (docs/design/sprites-2d.md). Own file so it doesn't clash with foes48.ts; the renderer merges tasterSets() into PIX.
 *
 * Who he is (rename-map.md, kiln-foes.md): Uncle Glut's taster, sent up to eat the embers first; he bit the Taster's
 * Ring to test it, like everything else. So he is a small cousin of Glut (glut48.ts) in the Kiln's clay: a squat
 * terracotta tasting jar on two stubby legs whose lid is his upper jaw, hinged at the back, with a mouth across his
 * whole front (clay teeth and two iron ones), an ember glowing on his tongue, a scorched bone napkin tucked under the
 * jaw and an iron tasting spoon in his near hand with an ember in its bowl. Soot glaze runs over his shoulders like the
 * Crock's; ash flecks on the clay. Ember eyes sit on the front of the lid.
 *
 * Frames (face right; the renderer flips): walk 0-3 (a waddle, the lid chewing, the spoon bobbing), `wind` (Ash Spit's
 * cast bar: lid thrown back, cheeks swelled, ash welling up in the mouth) and `atk` (the spit: leaning in, jaw thrust
 * out, a spray of ash and sparks). His Gorge (BOSSV2, healing while nobody hits him) is the renderer's pulsing ring.
 *
 * Every colour comes from style.ts (MASTER and the Kiln's ACCENTS), so this file is palette-only.
 */
import { MASTER, ACCENTS } from '../style';
import { Pix, finalize, lazy, ball, post, px1 } from './art';

const { soot: SO, clay: CL, fire: FI, hearth: HE, iron: IR } = MASTER;
const [ASHGREY, EMBERGLAZE] = ACCENTS.kiln;
const CLAY = [SO[2], SO[3], CL[0], CL[1], CL[2], CL[3]];
const GLAZE = [SO[0], SO[1], FI[0], EMBERGLAZE];
const IRON = [SO[1], IR[0], IR[1], IR[2], IR[3]];
const ASH = [SO[3], SO[4], ASHGREY, HE[1]];
const hot = (P, x, y, c = FI[3]) => px1(P, x, y, c, 1);

const TASTER = { W: 50, H: 44 };
/**
 * o: by (bob), legs [far, near] lift, jaw (lid open, 0 shut .. 6 thrown back), lean (head forward, px), spoon
 * ('down' | 'up' | 'out'), puff (cheeks swelled), well (ash in the mouth), spit (the spray).
 */
function taster(P, o = {}) {
  const by = o.by ?? 0, [fl, nl] = o.legs ?? [0, 0], jaw = o.jaw ?? 1, lean = o.lean ?? 0, spoon = o.spoon ?? 'down', puff = o.puff ? 1 : 0;
  // Two stubby legs with flat clay feet, the far one a step darker.
  const leg = (x, lift, t) => { post(P, x, 34 + by, x + 4, 40 - lift, CLAY, t); P.r(x - 1, 40 - lift, 7, 2, CLAY[1 + t]); };
  leg(12, fl, -1); leg(24, nl, 0);
  // Far arm, short, hanging at his side.
  for (let i = 0; i <= 4; i++) ball(P, 8 - i * 0.4, 25 + by + i, 2, 2, CLAY, -1);
  // The jar: a fat terracotta belly, the jaw line low across the front.
  ball(P, 20, 28 + by, 14 + puff, 10 + puff, CLAY);
  // Soot glaze run thick over the shoulders, ember-thin at the drips' tips.
  for (let x = 8; x <= 32; x++) {
    const top = Math.round(28 + by - (10 + puff) * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - 20) / (14 + puff)) ** 2)));
    const run = 3 + Math.round(1.2 * Math.sin(x * 1.3)) + ((x * 5) % 7 === 0 ? 3 : 0);
    P.r(x, top, 1, run, GLAZE[1]); px1(P, x, top, GLAZE[0]);
    if ((x * 5) % 7 === 0) px1(P, x, top + run - 1, GLAZE[2]);
  }
  // Ash flecks on the clay (his ash, from all the embers).
  [[11, 31], [15, 35], [22, 34]].forEach(([x, y], i) => px1(P, x, y + by, ASH[i % 2 + 1]));
  // The mouth: a dark gash across his front from under the lid to the jaw line. Open wider with the jaw.
  const mx0 = 16 + lean, mx1 = 35 + lean, my = 20 + by, mh = 2 + Math.min(4, jaw);
  const lift = Math.max(0, jaw - 2) * 1.5, ly = my - 7 - lift, lx = 22 + lean * 0.8 - Math.max(0, jaw - 3) * 0.6;
  // Lid thrown open: the jar's dark inside shows between lid and lip, and the clay hinge at the back holds them.
  if (lift > 0) {
    for (let x = Math.round(lx - 10); x <= mx1; x++) P.r(x, Math.round(ly + 6), 1, my - Math.round(ly + 6) + 1, SO[0]);
    post(P, Math.round(lx - 13), Math.round(ly + 3), Math.round(lx - 10), my + 2, CLAY, -1);
  }
  for (let x = mx0; x <= mx1; x++) {
    const k = (x - mx0) / (mx1 - mx0), h = Math.round(mh * Math.sin(Math.PI * (0.25 + 0.75 * k)));
    P.r(x, my, 1, Math.max(1, h), SO[0]);
  }
  // The tongue with an ember on it, and ash welling up behind it as he readies a spit.
  P.r(22 + lean, my + mh - 1, 9, 1, FI[0]);
  hot(P, 27 + lean, my + mh - 2, FI[3]); hot(P, 28 + lean, my + mh - 2, FI[4]); hot(P, 27 + lean, my + mh - 1, FI[2]);
  if (o.well) [[21, 0], [23, 1], [25, 0], [30, 1], [32, 0], [24, 2], [29, 2]].forEach(([x, y], i) => px1(P, x + lean, my + y + 1, ASH[i % 3 + 1]));
  // Teeth: clay pegs along the lip, two of them iron.
  for (let x = mx0 + 1; x <= mx1 - 1; x += 3) {
    const iron = x === mx0 + 7 || x === mx0 + 13;
    px1(P, x, my + mh - 1, iron ? IRON[3] : CL[3]);
    if (!lift) px1(P, x, my, iron ? IRON[4] : HE[1]);
  }
  // The scorched napkin tucked under his jaw: a bone triangle, singed at the point.
  P.p([[19 + lean, my + mh], [33 + lean, my + mh], [26 + lean, my + mh + 7]], HE[1]);
  P.p([[20 + lean, my + mh], [26 + lean, my + mh], [24 + lean, my + mh + 3]], HE[0]);
  px1(P, 26 + lean, my + mh + 6, SO[3]); px1(P, 25 + lean, my + mh + 5, SO[4]);
  // The lid, his upper jaw: a glazed clay dome hinged at the back, swung up by `jaw`.
  ball(P, lx, ly + 2, 13, 5, CLAY, 1); // its rim sits right on the mouth: the gap under it is the mouth
  ball(P, lx, ly - 1, 8, 2.6, GLAZE, 1); // the glaze pooled on top
  // Open, the upper teeth hang from the lid's rim.
  if (lift) for (let x = Math.round(lx - 6); x <= Math.round(lx + 11); x += 3) px1(P, x, Math.round(ly + 7), x === Math.round(lx) ? IRON[4] : HE[1]);
  // The knob: a little clay nub with a hot crack in it.
  P.r(Math.round(lx) - 1, Math.round(ly) - 5, 3, 2, CLAY[4]); px1(P, Math.round(lx), Math.round(ly) - 4, CLAY[5]); hot(P, Math.round(lx) + 1, Math.round(ly) - 4, FI[2]);
  // Ember eyes on the lid's front, under a dark brow, looking right.
  const ex = Math.round(lx + 5), ey = Math.round(ly + 2);
  P.r(ex - 1, ey - 1, 8, 1, SO[1]);
  hot(P, ex, ey, FI[4]); hot(P, ex + 4, ey, FI[4]); hot(P, ex, ey + 1, FI[3]); hot(P, ex + 4, ey + 1, FI[3]);
  // Near arm and the iron tasting spoon, an ember in its bowl.
  const S = spoon === 'up' ? [32, 24, 38, 12] : spoon === 'out' ? [32, 27, 41, 24] : [32, 27, 37, 33];
  for (let i = 0; i <= 4; i++) ball(P, Math.round(S[0] + (S[2] - S[0]) * i / 4), Math.round(S[1] + by + (S[3] - S[1]) * i / 4), 2, 2, CLAY, 0);
  const hx = S[2], hy = S[3] + by;
  const tip = spoon === 'up' ? [hx + 2, hy - 8] : spoon === 'out' ? [hx + 5, hy - 5] : [hx + 6, hy - 4];
  for (let i = 0; i <= 6; i++) px1(P, Math.round(hx + (tip[0] - hx) * i / 6), Math.round(hy + (tip[1] - hy) * i / 6), i < 2 ? IRON[2] : IRON[3]);
  ball(P, tip[0], tip[1], 2.2, 1.5, IRON, 0);
  hot(P, tip[0], tip[1] - 1, FI[3]); hot(P, tip[0] - 1, tip[1] - 1, FI[2]);
  ball(P, hx, hy, 2.2, 2.2, CLAY, 1); // the fist round the handle
  // The spit: a fan of ash and sparks out of the mouth along the lane.
  if (o.spit) {
    [[37, 0], [39, -1], [40, 1], [42, -2], [42, 2], [44, 0], [45, -3], [45, 3], [46, 1], [47, -1], [41, 0], [43, -1]].forEach(([x, y], i) => {
      if (i % 4 === 3) hot(P, x + lean, my + 2 + y, FI[3]); else px1(P, x + lean, my + 2 + y, ASH[(i % 3) + 1]);
    });
  }
}

const TROT_BOB = [0, 1, 0, 1];
let _sets = null;
/** The Taster's pixel set, keyed by his 2D texture key (renderer.ts PIX). */
export function tasterSets() {
  if (_sets) return _sets;
  const make = (o) => lazy(() => { const P = new Pix(TASTER.W, TASTER.H, 0, 0); taster(P, o); return finalize(P, false); });
  const t = {};
  // A waddle: a foot steps under the belly, the lid chews, the spoon bobs.
  [0, 1, 2, 3].forEach((n) => { t[n] = make({ by: TROT_BOB[n], legs: n === 0 ? [2, 0] : n === 2 ? [0, 2] : [0, 0], jaw: [1, 2, 1, 0][n] }); });
  // Ash Spit's cast: lid thrown back, cheeks swelled, ash welling in the mouth, the spoon lifted out of the way.
  t.wind = make({ by: -1, jaw: 6, lean: -1, puff: true, well: true, spoon: 'up' });
  // The spit: leaning in, the jaw thrust out, ash and sparks fanned along the lane.
  t.atk = make({ by: 1, jaw: 3, lean: 1, spit: true, spoon: 'out', legs: [0, 2] });
  _sets = { ashmaw: t };
  return _sets;
}
