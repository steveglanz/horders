// style: palette-only
// @ts-nocheck
/**
 * The Crucible's Slaglings (id `slagling`), as pixel art (batch 13 step 6c, 18 Dec 2026). Grandmother Slag spills them
 * out of her pour in swarms; until now the 3D look borrowed their 2D sheet (client/textures.ts drawSlagling), the last
 * swarm foe without a 48 px set. The 2D look keeps that sheet, unchanged, until Steve answers the sprite card
 * (docs/design/sprites-2d.md). Own file; the renderer merges slaglingSets() into PIX.
 *
 * A Slagling is a lump of her slag that crawled off: a hunched mound of cooled grey-black crust, a ridge of crust spikes
 * down its back, a wide molten maw at the front with the white-hot core showing, one ember eye, a stubby bone-clawed
 * forefoot and a molten puddle under it where it drips. Dark crust on purpose: the Crucible floor is warm brick and
 * slag, so the body reads as a dark shape and the maw and puddle as the hot ones. Size of the old sheet (radius 11,
 * like the Kiln's Sherds).
 *
 * Frames (face right; the renderer flips): walk 0-3 (a squash-and-stretch crawl, the drip growing, the maw working),
 * `wind` (its lunge's wind-up: reared back, the maw blazing) and `atk` (the lunge: stretched forward, maw wide).
 *
 * Every colour comes from style.ts (MASTER), so this file is palette-only.
 */
import { MASTER } from '../style';
import { Pix, finalize, lazy, ball, px1 } from './art';

const { soot: SO, fire: FI, hearth: HE, iron: IR } = MASTER;
/** Cooled slag crust: soot to a dull iron grey where the light catches it. */
const CRUST = [SO[1], SO[2], SO[3], IR[1], IR[2]];
const hot = (P, x, y, c = FI[3]) => px1(P, x, y, c, 1);

const SLAG = { W: 26, H: 20 };
/** o: sq (squash, px), drip 0-2, gape 0-2 (maw open), lean (forward, px), heat 0-2. */
function slagling(P, o = {}) {
  const sq = o.sq ?? 0, drip = o.drip ?? 0, gape = o.gape ?? 0, lean = o.lean ?? 0, heat = o.heat ?? 1;
  // The molten puddle under it (glows, so the outline skips it).
  for (let x = 5 - sq; x <= 20 + sq + lean; x++) hot(P, x, 18, x < 7 - sq || x > 18 + sq + lean ? FI[1] : FI[2]);
  for (let x = 7; x <= 17 + lean; x += 3) hot(P, x, 19, FI[1]);
  // The body: a hunched crust mound, squashed wide or stretched tall.
  ball(P, 12 + lean * 0.5, 13 - sq * 0.5, 9 + sq, 5.5 - sq * 0.6, CRUST);
  ball(P, 9 + lean * 0.3, 11 - sq * 0.5, 5, 4, CRUST, 1);
  // A ridge of crust spikes down its back, their tips still glowing faintly.
  [[5, 8], [8, 6], [11, 6], [14, 7]].forEach(([x, y], i) => {
    const sx = Math.round(x + lean * 0.3), sy = Math.round(y + sq * 0.8);
    px1(P, sx, sy + 1, CRUST[3]); px1(P, sx, sy, CRUST[4]); px1(P, sx + 1, sy + 1, CRUST[2]);
    if (i % 2 === 1) hot(P, sx, sy - 1, FI[1]);
  });
  // Molten seams through the crust.
  [[7, 13], [8, 14], [10, 14], [11, 15], [14, 12], [15, 13]].forEach(([x, y]) => hot(P, Math.round(x + lean * 0.4), y, FI[Math.min(3, 1 + heat)]));
  // The molten maw at the front: a jagged gash, the white-hot core inside.
  const mx = 15 + lean, my = 12 - Math.round(sq * 0.4);
  for (let x = mx; x <= mx + 6; x++) {
    const h = 1 + Math.round(gape * Math.sin(Math.PI * (x - mx + 0.5) / 7)) + (x === mx + 3 ? 1 : 0);
    for (let y = 0; y < h; y++) hot(P, x, my + y, y === 0 || x === mx || x === mx + 6 ? FI[2] : heat > 1 ? FI[4] : FI[3]);
  }
  // Crust teeth along the top lip.
  [mx + 1, mx + 3, mx + 5].forEach((x) => px1(P, x, my - 1, CRUST[4]));
  // One ember eye over the maw.
  hot(P, mx - 1, my - 3, FI[4]); px1(P, mx - 2, my - 4, SO[1]); px1(P, mx - 1, my - 4, SO[1]);
  // The stubby forefoot, two bone claws on the floor.
  ball(P, mx + 2, 16, 1.6, 1.4, CRUST, 0);
  px1(P, mx + 4, 17, HE[1]); px1(P, mx + 3, 17, HE[0]);
  // A drip of slag off its belly into the puddle.
  if (drip > 0) hot(P, 10, 17, FI[3]);
  if (drip > 1) { hot(P, 10, 16, FI[2]); hot(P, 11, 17, FI[4]); }
}

let _sets = null;
/** The Slagling's pixel set, keyed by its 2D texture key (renderer.ts PIX). */
export function slaglingSets() {
  if (_sets) return _sets;
  const make = (o) => lazy(() => { const P = new Pix(SLAG.W, SLAG.H, 0, 0); slagling(P, o); return finalize(P, false); });
  const s = {};
  // A crawl: squash and stretch, the drip growing, the maw working.
  [0, 1, 2, 3].forEach((n) => { s[n] = make({ sq: [0, 1, 0, -1][n], drip: [0, 1, 2, 1][n], gape: [0, 1, 2, 1][n] }); });
  // The lunge's wind-up: reared back and tall, the maw blazing white.
  s.wind = make({ sq: -1, lean: -2, gape: 1, heat: 2 });
  // The lunge: stretched long and low, the maw wide.
  s.atk = make({ sq: 1, lean: 3, gape: 2, heat: 2, drip: 1 });
  _sets = { slagling: s };
  return _sets;
}
