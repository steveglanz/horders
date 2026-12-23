// @ts-nocheck
/**
 * HD-2D look test (?hd2d=1): the pixel heroes and the Furnace Regent, drawn into canvases at load.
 * Ported from the Claude Design handoff "Horders UI Design System 1" (09) and the visuals team's v2 of it
 * (/mnt/project-files/horders/visuals/design-system-1/hd2d2.js). Each frame has a colour canvas (m) and a
 * glow mask (e) that becomes the emissive map, so the eyes, flames and runes bloom.
 * Kept as the handoff's untyped drawing code on purpose: it is art data, and the spike may be thrown away.
 */
import { kitAll, kitAdd, KIT_HERO_K, lazy } from './kit';
export { lazy };
import { BW_KIT, LU_KIT, EW_KIT, DB_KIT, SB_KIT } from './kitkiln';
import { BW_MOVES, DB_MOVES, LU_MOVES, SB_MOVES } from './heromoves';
/* ---------- pixel sprite authoring ---------- */
const OUT = [26, 13, 10];
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export class Pix {
  constructor(w, h, ox, oy, s = 1) {
    this.w = w; this.h = h; this.ox = ox; this.oy = oy; this.s = s;
    this.m = mk(w, h); this.em = mk(w, h);
    // willReadFrequently: finalize() and underLamp() read every frame back with getImageData. On a GPU-backed canvas
    // that waits for the GPU to finish all queued work, and a frame drawn mid-run (lazy, the first time it is shown)
    // froze CI's whole frame for 2-3 s (13 Dec, never-lose steady window). A CPU canvas reads back at once; the
    // pixels are the same (checked: 0 of 4087 differ on ellipses, lines, polys, rects).
    this.cs = [this.m.getContext('2d', { willReadFrequently: true }), this.em.getContext('2d', { willReadFrequently: true })];
    this.cs.forEach(c => { c.translate(ox, oy); c.scale(s, s); });
  }
  _d(f, col, g) { const [m, e] = this.cs; m.fillStyle = m.strokeStyle = col; f(m); e.fillStyle = e.strokeStyle = g ? col : '#000'; f(e); }
  r(x, y, w, h, c, g) { this._d(k => k.fillRect(x, y, w, h), c, g); }
  e(x, y, rx, ry, c, g) { this._d(k => { k.beginPath(); k.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); k.fill(); }, c, g); }
  p(pts, c, g) { this._d(k => { k.beginPath(); pts.forEach((q, i) => i ? k.lineTo(q[0], q[1]) : k.moveTo(q[0], q[1])); k.closePath(); k.fill(); }, c, g); }
  l(x1, y1, x2, y2, w, c, g) { this._d(k => { k.lineWidth = w; k.lineCap = 'round'; k.beginPath(); k.moveTo(x1, y1); k.lineTo(x2, y2); k.stroke(); }, c, g); }
  o(x, y, rx, ry, w, c, g) { this._d(k => { k.lineWidth = w; k.beginPath(); k.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); k.stroke(); }, c, g); }
  t(x, y, a, f) { this.cs.forEach(c => { c.save(); c.translate(x, y); c.rotate(a); }); f(); this.cs.forEach(c => c.restore()); }
}
export function finalize(P, bevel = true) {
  const { w, h } = P, [mc, ec] = P.cs;
  mc.setTransform(1, 0, 0, 1, 0, 0); ec.setTransform(1, 0, 0, 1, 0, 0);
  const md = mc.getImageData(0, 0, w, h), ed = ec.getImageData(0, 0, w, h), M = md.data, E = ed.data;
  const op = new Uint8Array(w * h), em = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    op[i] = M[i * 4 + 3] > 110 ? 1 : 0;
    em[i] = op[i] && E[i * 4 + 3] > 110 && (E[i * 4] + E[i * 4 + 1] + E[i * 4 + 2]) > 60 ? 1 : 0;
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? 0 : op[y * w + x];
  const S = new Uint8ClampedArray(M.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, k = i * 4;
    if (op[i]) {
      for (let c = 0; c < 3; c++) S[k + c] = M[k + c];
      S[k + 3] = 255;
      if (!em[i] && bevel) {
        if (!at(x - 1, y) || !at(x, y - 1)) for (let c = 0; c < 3; c++) S[k + c] = M[k + c] + (255 - M[k + c]) * 0.24;
        else if (!at(x + 1, y) || !at(x, y + 1)) for (let c = 0; c < 3; c++) S[k + c] = M[k + c] * 0.7;
      }
    } else {
      let n = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h && op[yy * w + xx] && !em[yy * w + xx]) n = true;
      }
      if (n) { S[k] = OUT[0]; S[k + 1] = OUT[1]; S[k + 2] = OUT[2]; S[k + 3] = 255; }
    }
  }
  md.data.set(S); mc.putImageData(md, 0, 0);
  for (let i = 0; i < w * h; i++) { const k = i * 4; if (!em[i]) { E[k] = E[k + 1] = E[k + 2] = 0; } E[k + 3] = 255; }
  ec.putImageData(ed, 0, 0);
  return { m: P.m, e: P.em, w, h, ox: P.ox, oy: P.oy, s: P.s };
}
let HIT_GLOW = 0.4;
export function hitOf(f, fx, fy) {
  const m = mk(f.w, f.h), e = mk(f.w, f.h);
  const k = m.getContext('2d'); k.imageSmoothingEnabled = false;
  k.translate(fx - 2, fy); k.rotate(-0.14); k.translate(-fx, -fy); k.drawImage(f.m, 0, 0);
  k.setTransform(1, 0, 0, 1, 0, 0); k.globalCompositeOperation = 'source-atop';
  k.fillStyle = 'rgba(255,246,236,.55)'; k.fillRect(0, 0, f.w, f.h);
  // v2: the hit flash glows at 0.12, not 0.4: at 0.4 the bloom turned a hit Bulwark into a white blot under its name.
  const ke = e.getContext('2d'); ke.fillStyle = '#000'; ke.fillRect(0, 0, f.w, f.h); ke.globalAlpha = HIT_GLOW; ke.drawImage(m, 0, 0);
  return { ...f, m, e };
}
function fx(f, draw) {
  [f.m, f.e].forEach(c => { const k = c.getContext('2d'); k.save(); k.translate(f.ox, f.oy); k.scale(f.s, f.s); draw(k); k.restore(); });
}
function flame(P, x, y, s) {
  P.p([[x, y - 5 * s], [x + 3 * s, y], [x + 2 * s, y + 2.5 * s], [x - 2 * s, y + 2.5 * s], [x - 3 * s, y]], '#ff8a3d', 1);
  P.p([[x, y - 2 * s], [x + 1.2 * s, y + 0.6 * s], [x, y + 2 * s], [x - 1.2 * s, y + 0.6 * s]], '#ffe2a0', 1);
}

/**
 * Walk cycle (30 Nov, Steve's playtest: "the animations for moving for everything are pretty basic"). Four strides,
 * as [left foot forward, left lift, right foot forward, right lift] in sprite pixels (sprites face right): contact,
 * passing with the right foot up, the other contact, passing with the left foot up. The renderer picks the frame by
 * the distance walked, so feet don't slide, and bobs the body up on the passing frames.
 */
const ST0 = [0, 0, 0, 0];
export const STRIDE = [[3.5, 0, -3.5, 0], [0.5, 0, -0.5, 3], [-3.5, 0, 3.5, 0], [-0.5, 3, 0.5, 0]];
/** Robed classes: two boots peeking under the hem, stepping with the stride. */
function robeFeet(P, st, col) {
  const [lx, ly, rx, ry] = st;
  P.r(17 + rx, 38.5 - ry, 4.5, 2.5, col); P.r(11 + lx, 38.5 - ly, 4.5, 2.5, col);
}
/** A frame leant about its feet by `a` radians and slid `dx` pixels: the wind-up before a blow (body back, weight on the heel). */
function leanOf(f, a, dx, fx, fy) {
  const out = { ...f, m: mk(f.w, f.h), e: mk(f.w, f.h) };
  [[f.m, out.m], [f.e, out.e]].forEach(([src, dst]) => {
    const k = dst.getContext('2d'); k.imageSmoothingEnabled = false;
    k.translate(fx + dx, fy); k.rotate(a); k.translate(-fx, -fy); k.drawImage(src, 0, 0);
  });
  return out;
}
function bulwark(P, pose, st = ST0) {
  const atk = pose === 'atk';
  const [lx, ly, rx, ry] = st;
  // Legs in two parts (thigh, then shin and boot), so a stride slants them and a lifted foot shortens them.
  P.r(17 + rx * 0.5, 31, 4, 4, '#474f5a'); P.r(17 + rx, 34, 4, 5 - ry, '#474f5a'); P.r(17 + rx, 37 - ry, 5, 3, '#2e2622');
  P.r(11 + lx * 0.5, 31, 4, 4, '#5d6672'); P.r(11 + lx, 34, 4, 5 - ly, '#5d6672'); P.r(10 + lx, 37 - ly, 5, 3, '#2e2622');
  P.r(8, 21, 16, 11, '#9aa4b1'); P.r(16, 21, 8, 11, '#6c7582');
  P.r(12, 22, 8, 10, '#a8322c'); P.r(16, 22, 4, 10, '#7d211e');
  P.p([[16, 23.5], [18, 26], [16, 28.5], [14, 26]], '#ff8a3d', 1);
  P.r(8, 29, 16, 2, '#5a3426'); P.r(15, 29, 2, 2, '#ffc861');
  P.e(8.5, 21.5, 4.5, 3.5, '#b3bcc8'); P.e(23.5, 21.5, 4.5, 3.5, '#7d8794');
  P.e(16, 10.5, 6, 3.5, '#b3bcc8'); P.r(10, 10, 12, 11, '#b3bcc8'); P.r(16, 9, 6, 12, '#848e9b');
  P.r(11, 14, 10, 2, '#ff8a3d', 1);
  P.r(15, 3, 2, 5, '#c42a2a'); P.p([[17, 3], [24, 5], [23, 8], [17, 7]], '#a8322c');
  if (!atk) {
    P.r(24, 8, 2, 19, '#d6dce4'); P.r(24, 8, 1, 19, '#f2f5f8'); P.r(22, 27, 6, 2, '#ffc861'); P.r(24, 29, 2, 3, '#5a3426');
    P.e(25, 30.5, 2, 2, '#9aa4b1');
  } else {
    P.t(25, 29, 0.85, () => { P.r(-1, -20, 2.4, 18, '#d6dce4'); P.r(-1, -20, 1, 18, '#f2f5f8'); P.r(-3.5, -2, 7, 2, '#ffc861'); });
    P.e(25, 30, 2, 2, '#9aa4b1');
  }
  const sx = atk ? 6 : 7.5, sy = atk ? 25 : 27, r = atk ? 7.8 : 7.2;
  P.e(sx, sy, r, r, '#8a94a1'); P.e(sx, sy, r - 2.3, r - 2.3, '#3a2621');
  P.p([[sx, sy - 4.2], [sx + 2.7, sy], [sx, sy + 4.2], [sx - 2.7, sy]], '#ff8a3d', 1);
  P.r(sx - 1, sy - 1, 2, 2, '#ffe2a0', 1);
}
function emberwright(P, pose, st = ST0) {
  const atk = pose === 'atk';
  const [lx, ly, rx, ry] = st, sw = (lx - rx) * 0.4;
  robeFeet(P, st, '#2a1838');
  P.p([[9 + sw, 40], [11, 26], [21, 26], [23 + sw, 40]], '#6c3fa3'); P.p([[16, 26], [21, 26], [23 + sw, 40], [16 + sw, 40]], '#47287a');
  P.p([[9 + sw * 0.85, 37], [24 + sw * 0.85, 37], [24 + sw, 39], [9 + sw, 39]], '#ff8a3d'); P.r(11, 28, 10, 1, '#ffc861');
  P.p([[10, 27], [7, 32], [10, 33], [13, 29]], '#7d4bb8');
  P.p([[9, 26], [11, 15], [15, 8], [21, 1.5], [20, 10], [22, 17], [23, 26]], '#7d4bb8');
  P.p([[19.5, 6], [20, 10], [22, 17], [23, 26], [17, 26]], '#583090');
  P.e(16, 21, 4, 3.5, '#1a0d0a'); P.r(14, 20.5, 1, 1, '#ff8a3d', 1); P.r(17, 20.5, 1, 1, '#ff8a3d', 1);
  if (!atk) { P.l(21, 27, 25, 30, 3, '#7d4bb8'); flame(P, 26, 24, 1); }
  else {
    P.l(21, 27, 27, 25, 3, '#7d4bb8');
    P.p([[27, 21], [32, 19], [32, 27], [27, 25]], '#e8642a', 1);
    P.e(32, 23, 4, 4, '#ff8a3d', 1); P.e(32, 23, 2, 2, '#ffe2a0', 1);
  }
}
// The Cutwick (duskblade) moved to the 48 px set (cutwick48, below).
// The Slagbinder moved to the 48 px set (slagbinder48, below).

/* ---------- 48 px heroes (HD-2D step 3, 30 Nov) ---------- */
/**
 * The hero sprite pass at 48 px (docs/art/hd2d-direction.md, step 3). Same size in the world as the 36 px heroes,
 * on a finer grid (HERO48.px is 3/4 of HERO's), so each figure has a third more pixels a side for shading and
 * detail. Drawn pixel by pixel: every part is a shaded volume (ball, upright or lying cylinder) whose pixels take
 * one tone of a 4-6 step ramp from a light at the top left, so the bands read as hand-shaded pixel art, then the
 * details (visor, seams, rivets, bands) go on by hand. No smoothing anywhere; finalize() adds the 1 px dark outline.
 * The Slagbinder is first (Steve's class); the other four still use the 36 px set until they get theirs.
 */
export const HERO48 = { W: 67, H: 61, ox: 0, oy: 0, pad: 3, px: 0.024 };
const LIGHT = (() => { const v = [-0.55, -0.7, 0.55], n = Math.hypot(...v); return v.map(c => c / n); })();
const RAMP = {
  iron: ['#14161a', '#1f2226', '#2c3036', '#3d434b', '#535a64', '#6f7782', '#959da7'],
  olive: ['#26260f', '#36361d', '#4a4a28', '#5e5e33', '#6f6f3e', '#86864e'],
  brass: ['#36290f', '#604a22', '#8a6c34', '#a8843f', '#d0ad66'],
  leather: ['#171210', '#241c18', '#3d2f28', '#574539', '#6e5a4a'],
  slag: ['#c2410c', '#f07a1f', '#ffa040', '#ffe2a0'],
};
/** One pixel. */
export const px1 = (P, x, y, c, g) => P.r(x, y, 1, 1, c, g);
/** The tone of `ramp` for a surface normal, banded: ambient + the top-left light, `lift` steps brighter. */
export function tone(ramp, nx, ny, nz, lift = 0) {
  const d = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
  const i = Math.round((0.18 + 0.82 * d) * (ramp.length - 1)) + lift;
  return ramp[Math.max(0, Math.min(ramp.length - 1, i))];
}
/** A shaded ball (ellipsoid) centred on cx, cy. `clip(x, y)` may skip pixels. */
export function ball(P, cx, cy, rx, ry, ramp, lift = 0, clip) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d2 = dx * dx + dy * dy;
    if (d2 > 1 || (clip && clip(x, y))) continue;
    px1(P, x, y, tone(ramp, dx, dy, Math.sqrt(1 - d2), lift));
  }
}
/** A shaded upright cylinder (box, rounded across x): x0..x1, y0..y1 inclusive. */
export function post(P, x0, y0, x1, y1, ramp, lift = 0) {
  const cx = (x0 + x1 + 1) / 2, hw = (x1 - x0 + 1) / 2;
  for (let x = x0; x <= x1; x++) {
    const nx = Math.max(-0.95, Math.min(0.95, (x + 0.5 - cx) / hw));
    const c = tone(ramp, nx, -0.15, Math.sqrt(1 - nx * nx), lift);
    P.r(x, y0, 1, y1 - y0 + 1, c);
  }
}
/** A shaded lying cylinder (rounded across y), from x0 to x1 with radius r about the axis at y = cy. */
export function pipe(P, x0, x1, cy, r, ramp, lift = 0) {
  for (let y = Math.floor(cy - r); y < Math.ceil(cy + r); y++) {
    const ny = Math.max(-0.95, Math.min(0.95, (y + 0.5 - cy) / r));
    P.r(x0, y, x1 - x0 + 1, 1, tone(ramp, -0.12, ny, Math.sqrt(1 - ny * ny), lift));
  }
}
/**
 * Slagbinder poses. `o` holds: body bob (by, pixels down), legs [lx, ly, rx, ry] (feet forward/up), gun shift
 * (gx, gy), glow level (heat 0-3: the breech window and the tank's slag), and fx: 'flash' | 'smoke' | 'puff'.
 */
function slag48(P, o = {}) {
  const by = o.by ?? 0, [lx, ly, rx, ry] = o.legs ?? [0, 0, 0, 0], gx = o.gx ?? 0, gy = (o.gy ?? 0) + by, heat = o.heat ?? 1;
  const I = RAMP.iron, OL = RAMP.olive, BR = RAMP.brass, LE = RAMP.leather, SL = RAMP.slag;
  // Slag hopper on the back: an iron tank with two brass bands and a window onto the molten slag inside.
  post(P, 11, 22 + by, 19, 38 + by, I, -1);
  ball(P, 15, 22 + by, 4.5, 2.2, I, 0); ball(P, 15, 38.5 + by, 4.5, 1.6, I, -2);
  pipe(P, 11, 19, 25 + by, 1, BR); pipe(P, 11, 19, 35 + by, 1, BR, -1);
  for (let y = 27; y <= 32; y++) for (let x = 13; x <= 17; x++) {
    const edge = x === 13 || x === 17 || y === 27 || y === 32;
    px1(P, x, y + by, edge ? I[0] : SL[Math.min(3, (y > 29 ? 1 : 0) + (heat > 1 ? 1 : 0) + ((x + y) % 3 === 0 ? 1 : 0))], !edge);
  }
  px1(P, 14, 21 + by, BR[3]); px1(P, 15, 20 + by, BR[2]); px1(P, 16, 20 + by, BR[2]); // the filler cap
  // Legs: olive breeches over heavy iron boots. The far leg (left) is a step darker. A lifted foot shortens the shin.
  const leg = (x, fx, fy, lift) => {
    post(P, x + Math.round(fx * 0.4), 42, x + 4 + Math.round(fx * 0.4), 47 - Math.round(fy * 0.5), OL, lift);
    post(P, x + fx, 47 - fy, x + 5 + fx, 54 - fy, I, lift);
    P.r(x + fx - 1, 54 - fy, 8, 2, I[2 + lift]); P.r(x + fx - 1, 56 - fy, 8, 1, LE[0]);
    px1(P, x + fx + 4, 49 - fy, BR[2 + lift]); // a brass buckle on the boot
  };
  leg(19, lx, ly, -1); leg(27, rx, ry, 0);
  // The coat: olive, longer at the back, split skirt over the legs.
  post(P, 18, 26 + by, 35, 41 + by, OL);
  for (let x = 18; x <= 35; x++) { const sk = x < 26 ? 44 : x === 26 || x === 27 ? 41 : 43; P.r(x, 41 + by, 1, sk - 41, tone(OL, (x - 26.5) / 9, 0.2, 0.9, -1)); }
  P.r(26, 38 + by, 1, 6, OL[0]);
  // Far pauldron, then a small breastplate over the olive coat, a leather bandolier across it.
  ball(P, 20, 26 + by, 5, 4, I, -1);
  ball(P, 29, 29 + by, 6, 5, I, 0, (x, y) => y < 25 + by);
  for (let x = 23; x <= 35; x++) px1(P, x, 33 + by, BR[x < 27 ? 3 : x < 31 ? 2 : 1]);
  for (let i = 0; i < 12; i++) { const x = 21 + i, y = 27 + Math.round(i * 0.85) + by; P.r(x, y, 1, 2, LE[i < 5 ? 3 : 2]); if (i % 4 === 1) px1(P, x, y, BR[3]); }
  // Belt and buckle.
  P.r(18, 37 + by, 18, 2, LE[2]); P.r(18, 37 + by, 18, 1, LE[3]); P.r(26, 37 + by, 3, 2, BR[3]); px1(P, 27, 38 + by, BR[1]);
  // Slag seams: the plate is cooled slag, still glowing in its cracks.
  [[25, 28], [26, 29], [26, 30], [32, 27], [31, 28]].forEach(([x, y]) => px1(P, x, y + by, heat > 2 ? SL[2] : SL[1], 1));
  // Helm: a round pot helm, brass crest, a brow plate over a visor slit facing forward, a slatted jaw guard.
  const hy = by + (o.hy ?? 0);
  ball(P, 27.5, 18 + hy, 7.5, 7.5, I, 0, (x, y) => y > 23 + hy);
  ball(P, 27.5, 23 + hy, 7, 1.8, I, -1);
  for (let y = 10; y <= 16; y++) { px1(P, 26, y + hy, BR[y < 13 ? 4 : 3]); px1(P, 27, y + hy, BR[y < 13 ? 3 : 2]); }
  px1(P, 25, 11 + hy, BR[2]); px1(P, 28, 11 + hy, BR[1]);
  P.r(27, 16 + hy, 10, 1, I[5]); P.r(28, 15 + hy, 7, 1, I[6]); P.r(36, 16 + hy, 1, 1, I[3]);
  P.r(28, 17 + hy, 8, 3, I[0]);
  for (let x = 29; x <= 35; x++) px1(P, x, 18 + hy, x > 32 ? SL[3] : SL[2], 1);
  for (let x = 28; x <= 34; x += 2) P.r(x, 21 + hy, 1, 3, I[1]);
  [[22, 19], [22, 22], [33, 22]].forEach(([x, y]) => px1(P, x, y + hy, I[6])); // rivets
  // Hose from the tank's foot to the cannon's breech.
  for (let i = 0; i <= 6; i++) { const x = 18 + i, y = Math.round(39 + Math.sin(i / 6 * Math.PI) * 2) + gy; P.r(x, y, 1, 2, LE[i % 3 === 0 ? 3 : 2]); }
  // Near arm: olive sleeve down from the pauldron to the elbow, the forearm forward to the grip, an iron cuff.
  post(P, 31, 28 + by, 35, 35 + gy, OL, 1);
  pipe(P, 32 + gx, 37 + gx, 37 + gy, 2.2, OL, 1);
  // The slag cannon, at the hip: breech chamber with a window on the slag, iron barrel, brass bands, a bell muzzle.
  const cy = 38 + gy, X = gx;
  ball(P, 25 + X, cy, 4, 4, I, 0);
  pipe(P, 25 + X, 31 + X, cy, 4, I, 0);
  pipe(P, 31 + X, 49 + X, cy, 2.6, I, 1);
  pipe(P, 32 + X, 33 + X, cy, 3.2, BR); pipe(P, 43 + X, 44 + X, cy, 3.2, BR, -1);
  pipe(P, 49 + X, 53 + X, cy, 3.8, I, 0);
  P.r(53 + X, cy - 3, 1, 6, I[0]); P.r(54 + X, cy - 2, 1, 4, I[0]);
  P.r(53 + X, cy - 1, 2, 2, heat > 2 ? SL[3] : SL[1], 1);
  for (let x = 35; x <= 47; x++) if ((x * 7) % 5 < 3) px1(P, x + X, cy - 2, SL[x % 4 === 0 ? 2 : 1], 1);
  for (let y = -2; y <= 1; y++) for (let x = 23; x <= 27; x++) {
    const edge = x === 23 || x === 27 || y === -2 || y === 1;
    px1(P, x + X, cy + y, edge ? I[0] : SL[Math.min(3, heat + (y > -1 ? 0 : 1) - ((x + y) & 1))], !edge);
  }
  // Hands: the near glove on the grip under the barrel (iron cuff), the far glove over the barrel.
  P.r(36 + gx, 35 + gy, 1, 4, I[4]);
  P.r(37 + gx, 38 + gy, 3, 3, LE[3]); P.r(37 + gx, 40 + gy, 3, 1, LE[1]); px1(P, 37 + gx, 38 + gy, LE[4]);
  P.r(40 + gx, cy - 4, 3, 2, LE[3]); P.r(40 + gx, cy - 2, 3, 1, LE[1]); px1(P, 40 + gx, cy - 4, LE[4]);
  // Near pauldron, over the arm.
  ball(P, 33, 26 + by, 5.5, 4.2, I, 1);
  for (let x = 28; x <= 38; x++) px1(P, x, 29 + by, BR[x < 32 ? 3 : 2]);
  px1(P, 31, 24 + by, I[6]); px1(P, 35, 25 + by, I[6]);
  // Shot effects.
  const mx = 55 + X;
  if (o.fx === 'flash') {
    P.p([[mx, cy - 4], [mx + 5, cy - 6], [mx + 4, cy - 2], [mx + 9, cy], [mx + 4, cy + 2], [mx + 5, cy + 6], [mx, cy + 4]], SL[1], 1);
    P.p([[mx, cy - 2], [mx + 5, cy], [mx, cy + 2]], SL[3], 1); P.r(mx - 1, cy - 2, 2, 4, SL[3], 1);
  } else if (o.fx === 'smoke') {
    ball(P, mx + 2, cy, 2.5, 3, ['#4b525b', '#646c76', '#8a929c'], 0); P.r(mx, cy - 1, 2, 2, SL[2], 1);
    ball(P, 22 + X, cy - 6, 1.6, 1.4, ['#4b525b', '#8a929c'], 0);
  } else if (o.fx === 'puff') {
    ball(P, mx + 3, cy - 3, 2, 1.8, ['#4b525b', '#646c76', '#8a929c'], 0); ball(P, mx + 6, cy - 6, 1.3, 1.2, ['#4b525b', '#646c76'], 0);
  }
}
/** The Slagbinder tucked into a dodge roll: hopper, helm and cannon in one ball (rotated a quarter turn a frame). */
function slagTuck(P) {
  const I = RAMP.iron, OL = RAMP.olive, BR = RAMP.brass, SL = RAMP.slag;
  ball(P, 33.5, 44.5, 10, 10, OL);
  ball(P, 28, 41, 6, 6, I, -1); ball(P, 39, 40, 5.5, 5.5, I, 0);
  P.r(36, 39, 6, 2, I[0]); P.r(37, 39, 4, 1, SL[2], 1);
  pipe(P, 27, 44, 49, 2.5, I, 0); P.r(44, 47, 2, 4, I[0]); px1(P, 44, 48, SL[2], 1);
  P.r(30, 42, 1, 6, BR[2]);
}
/**
 * The 3D view hangs a point lamp 2.4 units over the hero (renderer.ts `lamp`), so a sprite's head gets about three
 * times the light its feet do and the top of a figure blew out to white in the Kiln. The 48 px art is authored for
 * even light, so its unlit pixels are scaled from LAMP_TOP at the top of the figure to 1 at the feet.
 */
const LAMP_TOP = 0.55;
function underLamp(f, top = 10, foot = 57, lampTop = LAMP_TOP) {
  const k = f.m.getContext('2d'), d = k.getImageData(0, 0, f.w, f.h), E = f.e.getContext('2d').getImageData(0, 0, f.w, f.h).data, D = d.data;
  for (let y = 0; y < f.h; y++) {
    const m = lampTop + (1 - lampTop) * Math.max(0, Math.min(1, (y - top) / (foot - top)));
    for (let x = 0; x < f.w; x++) { const i = (y * f.w + x) * 4; if (E[i] + E[i + 1] + E[i + 2] > 0) continue; D[i] *= m; D[i + 1] *= m; D[i + 2] *= m; }
  }
  k.putImageData(d, 0, 0);
  return f;
}
/** A pixel-exact quarter-turn copy of a finished frame, about (cx, cy). */
function quarter(f, turns, cx, cy) {
  const out = { ...f, m: mk(f.w, f.h), e: mk(f.w, f.h) };
  [[f.m, out.m], [f.e, out.e]].forEach(([src, dst]) => {
    const k = dst.getContext('2d'); k.imageSmoothingEnabled = false;
    k.translate(cx, cy); k.rotate(turns * Math.PI / 2); k.translate(-cx, -cy); k.drawImage(src, 0, 0);
  });
  return out;
}
/** Walk in six (contact, push, pass, other contact, push, pass): [lx, ly, rx, ry] in 48 px pixels, body bob. */
export const STRIDE48 = [[4, 0, -4, 0], [2, 0, -2, 2], [0, 0, 1, 3], [-4, 0, 4, 0], [-2, 2, 2, 0], [1, 3, 0, 0]];
const BOB48 = [1, 0, 0, 1, 0, 0];
function slagbinder48() {
  const S = HERO48, f = {};
  const draw = (o) => lazy(() => { const P = new Pix(S.W, S.H, S.ox, S.oy); slag48(P, o); return underLamp(finalize(P, false)); });
  // Idle: four beats of breath (the helm and gun settle a pixel) while the slag in the window and hopper flickers.
  [[0, 0, 1], [0, 0, 2], [1, 0, 1], [1, 1, 0]].forEach(([by, hy, h], n) => { f['idle' + n] = draw({ by, hy: hy - by, heat: h }); });
  f.idle = f.idle0;
  STRIDE48.forEach((legs, n) => { f['walk' + n] = draw({ legs, by: BOB48[n], heat: 1 }); });
  // The blow: wind (gun drawn in, slag glowing white), the shot (flash, kick back), smoke, then the settle (a puff).
  f.wind = draw({ gx: -1, by: 1, heat: 3 });
  f.atk0 = draw({ gx: -3, gy: -1, heat: 3, fx: 'flash' });
  f.atk1 = draw({ gx: -2, heat: 2, fx: 'smoke' });
  f.atk = f.atk0;
  f.settle = draw({ gx: -1, heat: 1, fx: 'puff' });
  f.hit = lazy(() => hitOf(f.idle0, 27, 57));
  // Roll: the tuck, a quarter turn a frame, rolling forward (clockwise as drawn facing right).
  const tuck = lazy(() => { const P = new Pix(S.W, S.H, S.ox, S.oy); slagTuck(P); return underLamp(finalize(P, false), 34, 57); });
  [0, 1, 2, 3].forEach(n => { f['roll' + n] = n ? lazy(() => quarter(tuck, n, 33.5, 44.5)) : tuck; });
  // Down: the idle frame laid on its back (pixel exact), for a fallen hero.
  f.down = lazy(() => quarter(f.idle0, 1, 30, 45));
  return f;
}

/* ---------- Bulwark at 48 px (HD-2D step 3b, 30 Nov) ---------- */
/**
 * The Bulwark is Wick's anvil-smith (docs/design/world.md, the five trades): steel plate over a slate-blue tabard
 * (CLOTH.bulwark), a flat-topped great helm with a T visor and a slate crest, a smith's hammer, and a shield that was
 * an anvil's face (a dark iron slab with the anvil's horn jutting forward at the top, a brass rim and the class's
 * ember diamond burning at its heart). Same grid and shading as the Slagbinder (HERO48, tone(), finalize(P, false),
 * underLamp()). Steel is lighter and bluer than the gunner's iron, so the two read apart at phone size.
 */
RAMP.steel = ['#16191e', '#20252c', '#2d353e', '#3e4852', '#525d69', '#6b7784', '#8b97a4', '#aab4bf'];
RAMP.slate = ['#18212d', '#243243', '#33455c', '#4c6585', '#6982a3', '#8aa0bd'];
/** A shaded capsule (a limb, a haft) from x0, y0 to x1, y1 with radius r. */
function capsule(P, x0, y0, x1, y1, r, ramp, lift = 0) {
  const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1;
  for (let y = Math.floor(Math.min(y0, y1) - r); y <= Math.ceil(Math.max(y0, y1) + r); y++) for (let x = Math.floor(Math.min(x0, x1) - r); x <= Math.ceil(Math.max(x0, x1) + r); x++) {
    const qx = x + 0.5, qy = y + 0.5, t = Math.max(0, Math.min(1, ((qx - x0) * dx + (qy - y0) * dy) / L2));
    const ox = (qx - x0 - t * dx) / r, oy = (qy - y0 - t * dy) / r, d2 = ox * ox + oy * oy;
    if (d2 > 1) continue;
    px1(P, x, y, tone(ramp, ox, oy, Math.sqrt(1 - d2), lift));
  }
}
/**
 * The smith's hammer, gripped at hx, hy, the haft pointing at angle `a` (0 = straight up, + = toward the front).
 * The head is a steel block across the haft's end with a brass collar; `hot` makes its striking face glow.
 */
function hammer(P, hx, hy, a, hot = false) {
  const ST = RAMP.steel, LE = RAMP.leather, BR = RAMP.brass, SL = RAMP.slag;
  const d = [Math.sin(a), -Math.cos(a)], n = [Math.cos(a), Math.sin(a)], L = 19;
  capsule(P, hx - d[0] * 3, hy - d[1] * 3, hx + d[0] * L, hy + d[1] * L, 1.4, LE, 2);
  const cx = hx + d[0] * L, cy = hy + d[1] * L, hw = 6.5, hh = 3.3;
  for (let y = Math.floor(cy - 8); y <= Math.ceil(cy + 8); y++) for (let x = Math.floor(cx - 8); x <= Math.ceil(cx + 8); x++) {
    const qx = x + 0.5 - cx, qy = y + 0.5 - cy, u = qx * n[0] + qy * n[1], v = qx * d[0] + qy * d[1];
    if (Math.abs(u) > hw || Math.abs(v) > hh) continue;
    if (Math.abs(u) > hw - 1 && Math.abs(v) > hh - 0.8) continue; // bevelled corners
    const nv = v / hh * 0.85, face = u > hw - 1.2 ? 0.7 : u < -hw + 1.2 ? -0.7 : 0;
    const nx = d[0] * nv + n[0] * face, ny = d[1] * nv + n[1] * face;
    if (Math.abs(u) < 1) { px1(P, x, y, tone(BR, nx, ny, 0.7)); continue; }
    if (hot && u > hw - 1.2) { px1(P, x, y, SL[Math.abs(v) < 1 ? 3 : 2], 1); continue; }
    px1(P, x, y, tone(ST, nx, ny, Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny)), 1));
  }
}
/** The anvil-face shield: a slab x0..x0+w-1, y0..y0+h-1 with the horn forward at the top and the ember diamond. */
function anvilShield(P, x0, y0, w, h, glow = 1) {
  const I = RAMP.iron, BR = RAMP.brass, SL = RAMP.slag, x1 = x0 + w - 1, y1 = y0 + h - 1;
  // The horn: a tapered cone off the top front corner, then the slab over its root.
  for (let x = x1; x <= x1 + 7; x++) { const r = 2.4 * (1 - (x - x1) / 8.5); if (r < 0.5) break; pipe(P, x, x, y0 + 3, Math.max(1, r), I, 1); }
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const cut = (y - y0 < 2 || y1 - y < 2) && (x - x0 < 2 - Math.min(y - y0, y1 - y) || x1 - x < 2 - Math.min(y - y0, y1 - y));
    if (cut) continue;
    const rim = x === x0 || x === x1 || y === y0 || y === y1;
    const nx = ((x + 0.5 - x0) / w - 0.5) * 1.1, ny = y - y0 < 3 ? -0.8 : ((y + 0.5 - y0) / h - 0.5) * 0.5;
    px1(P, x, y, rim ? tone(BR, nx, ny, 0.6) : tone(I, nx, ny, Math.sqrt(Math.max(0.1, 1 - nx * nx - ny * ny)), 2));
  }
  // The anvil's polished top face, the hardy hole, four rivets.
  P.r(x0 + 1, y0 + 1, w - 2, 1, I[6]);
  P.r(x1 - 3, y0 + 2, 2, 2, I[0]);
  [[x0 + 1, y0 + 4], [x1 - 1, y0 + 5], [x0 + 1, y1 - 1], [x1 - 1, y1 - 1]].forEach(([x, y]) => px1(P, x, y, BR[4]));
  // The ember diamond, hot white at its heart.
  const mx = x0 + Math.floor(w / 2), my = y0 + Math.floor(h / 2) + 1;
  for (let y = -4; y <= 4; y++) for (let x = -3; x <= 3; x++) {
    const k = Math.abs(x) / 3 + Math.abs(y) / 4;
    if (k > 1) continue;
    px1(P, mx + x, my + y, k > 0.75 ? I[0] : SL[Math.min(3, (k < 0.3 ? 3 : k < 0.55 ? 2 : 1) + (glow > 1 ? 1 : 0) - (glow < 1 ? 1 : 0))], k <= 0.75);
  }
}
/**
 * Bulwark poses. `o`: body bob (by), legs [lx, ly, rx, ry], helm shift (hy), the hammer (h: [hx, hy, angle], in
 * front of the body when `front`), the shield's spot (sx, sy), glow (heat 0-2), fx 'sparks'.
 */
function bulw48(P, o = {}) {
  const by = o.by ?? 0, [lx, ly, rx, ry] = o.legs ?? [0, 0, 0, 0], ST = RAMP.steel, CL = RAMP.slate, LE = RAMP.leather, BR = RAMP.brass, I = RAMP.iron, SL = RAMP.slag;
  const hm = o.h ?? [24, 34, -0.6], front = !!o.front;
  if (!front) hammer(P, hm[0], hm[1] + by, hm[2]);
  // Legs: slate breeches, steel greaves, iron sabatons. The far leg (left) a step darker.
  const leg = (x, fx, fy, lift) => {
    post(P, x + Math.round(fx * 0.4), 42, x + 4 + Math.round(fx * 0.4), 47 - Math.round(fy * 0.5), CL, lift);
    post(P, x + fx, 47 - fy, x + 5 + fx, 54 - fy, ST, lift);
    P.r(x + fx - 1, 54 - fy, 8, 2, ST[3 + lift]); P.r(x + fx - 1, 56 - fy, 8, 1, LE[0]);
    P.r(x + fx, 47 - fy, 6, 1, ST[6 + lift]); // the knee cop's lit rim
  };
  leg(19, lx, ly, -1); leg(27, rx, ry, 0);
  // Far pauldron, then the breastplate, the slate tabard down the front, the faulds and the belt.
  ball(P, 20, 26 + by, 5, 4, ST, -1);
  post(P, 19, 25 + by, 33, 38 + by, ST);
  for (let x = 19; x <= 33; x++) P.r(x, 39 + by, 1, 5, tone(ST, (x - 26.5) / 8, 0.3, 0.9, (x & 1) ? -1 : -2));
  P.r(19, 41 + by, 15, 1, ST[2]);
  post(P, 23, 29 + by, 30, 46 + by, CL);
  P.r(23, 46 + by, 8, 1, CL[0]); P.r(26, 33 + by, 2, 1, BR[3]); P.r(26, 34 + by, 2, 1, BR[2]);
  P.r(19, 37 + by, 15, 2, LE[2]); P.r(19, 37 + by, 15, 1, LE[3]); P.r(25, 37 + by, 3, 2, BR[3]); px1(P, 26, 38 + by, BR[1]);
  // Helm: a flat-topped great helm, brass brow band, a T visor (one ember glint behind it), breath holes, a slate crest.
  const hy = by + (o.hy ?? 0);
  ball(P, 27.5, 24.5 + by, 6.5, 1.8, ST, -1); // gorget
  for (let x = 22; x <= 32; x++) { const t = Math.round(4 - Math.abs(x - 26.5) / 2); P.r(x, 9 - t + hy, 1, 3 + t, tone(CL, (x - 26.5) / 7, -0.6, 0.6, 1)); }
  post(P, 21, 12 + hy, 34, 23 + hy, ST, 1);
  ball(P, 27.5, 12 + hy, 7, 1.6, ST, 1);
  for (let x = 21; x <= 34; x++) px1(P, x, 14 + hy, BR[x < 26 ? 4 : x < 31 ? 3 : 2]);
  P.r(27, 17 + hy, 8, 2, I[0]); P.r(30, 15 + hy, 2, 7, I[0]);
  px1(P, 33, 17 + hy, SL[2], 1);
  [[28, 21], [33, 21], [33, 20]].forEach(([x, y]) => px1(P, x, y + hy, I[1]));
  [[22, 16], [22, 21]].forEach(([x, y]) => px1(P, x, y + hy, ST[7]));
  // Near pauldron, then the shield over the body (the near arm is behind it).
  ball(P, 32, 26 + by, 5.5, 4.2, ST, 1);
  for (let x = 27; x <= 37; x++) px1(P, x, 29 + by, BR[x < 31 ? 3 : 2]);
  px1(P, 30, 23 + by, ST[7]);
  const sx = o.sx ?? 32, sy = (o.sy ?? 26) + by;
  anvilShield(P, sx, sy, 11, 21, o.heat ?? 1);
  if (front) {
    // The hammer arm comes across the body for the blow: sleeve from the far shoulder, a steel vambrace, the hand.
    capsule(P, 24, 28 + by, hm[0], hm[1] + by, 2.1, ST, 0);
    hammer(P, hm[0], hm[1] + by, hm[2], (o.heat ?? 1) > 1);
    ball(P, hm[0], hm[1] + by, 1.8, 1.8, LE, 1);
  }
  if (o.fx === 'sparks') {
    const a = hm[2], L = 19, ex = hm[0] + Math.sin(a) * L + Math.cos(a) * 6, ey = hm[1] + by - Math.cos(a) * L + Math.sin(a) * 6;
    [[2, -3], [4, -1], [3, -5], [6, -3], [1, -6], [5, 1]].forEach(([x, y], k) => px1(P, Math.round(ex + x), Math.round(ey + y), SL[k % 2 ? 3 : 2], 1));
  }
}
/** The Bulwark tucked behind the shield for a dodge roll (the renderer turns it a quarter a frame). */
function bulwTuck(P) {
  const ST = RAMP.steel, CL = RAMP.slate;
  ball(P, 33.5, 44.5, 10, 10, CL);
  ball(P, 29, 41, 6, 5.5, ST, -1); ball(P, 39, 39.5, 5.5, 5.5, ST, 1);
  P.r(38, 39, 5, 1, RAMP.iron[0]); P.r(40, 37, 1, 4, RAMP.iron[0]);
  anvilShield(P, 27, 41, 10, 13, 1);
}
function bulwark48() {
  const S = HERO48, f = {};
  // Steel is brighter than the gunner's iron, so it goes darker still under the lamp (the first try read white in the Kiln).
  const draw = (o) => lazy(() => { const P = new Pix(S.W, S.H, S.ox, S.oy); bulw48(P, o); return underLamp(finalize(P, false), 8, 57, 0.4); });
  // Idle: the breath (body and helm settle a pixel), the hammer resting on the far shoulder, the diamond pulsing.
  [[0, 0, 1], [0, 0, 2], [1, 0, 1], [1, 1, 0]].forEach(([by, hy, h], n) => { f['idle' + n] = draw({ by, hy: hy - by, heat: h }); });
  f.idle = f.idle0;
  STRIDE48.forEach((legs, n) => { f['walk' + n] = draw({ legs, by: BOB48[n], h: [24, 34, -0.6 + (n % 3 === 1 ? 0.06 : 0)] }); });
  // The blow: the hammer raised high behind the helm, slammed down in front past the shield (glowing face), the
  // follow-through low with sparks, then the settle as it comes back up.
  f.wind = draw({ by: 1, h: [24, 29, -0.3], sx: 31, heat: 2 });
  f.atk0 = draw({ h: [39, 32, 2.0], front: true, sx: 30, heat: 2 });
  f.atk1 = draw({ by: 1, h: [38, 34, 2.45], front: true, sx: 30, heat: 2, fx: 'sparks' });
  f.atk = f.atk0;
  f.settle = draw({ h: [37, 31, 1.1], front: true, sx: 31 });
  // Parry: shield up and forward over the face, knees bent (shown while the shield is held, sim shieldRaised).
  f.guard = draw({ by: 1, sx: 35, sy: 15, heat: 2 });
  f.hit = lazy(() => hitOf(f.idle0, 27, 57));
  const tuck = lazy(() => { const P = new Pix(S.W, S.H, S.ox, S.oy); bulwTuck(P); return underLamp(finalize(P, false), 34, 57); });
  [0, 1, 2, 3].forEach(n => { f['roll' + n] = n ? lazy(() => quarter(tuck, n, 33.5, 44.5)) : tuck; });
  f.down = lazy(() => quarter(f.idle0, 1, 29, 41));
  return f;
}

/* ---------- Cutwick at 48 px (HD-2D step 3c, 30 Nov) ---------- */
/**
 * The Cutwick (code id duskblade) is Wick's lamp-snuffer (docs/design/world.md, the five trades): trims wicks and puts
 * out lamps for a living, works best in the dark and from behind, a born thief. Material: shears and cloth. So: a deep
 * plum hood and cloak (CLOTH.duskblade) with the face lost in shadow but for two pink eye glints (the class ring
 * colour), a crimson scarf over the mouth whose tail streams behind, a lean leather jerkin, soft wrapped boots, a
 * pair of long **wick shears** in the near hand (the blades snap shut on the blow: Snip) and a brass **snuffer bell**
 * on a short rod in the far hand. Same grid and shading as the other 48 px heroes (HERO48, tone(), finalize(P, false),
 * underLamp()). Slimmer and lower than the Bulwark, so the two read apart at phone size even in silhouette.
 */
RAMP.plum = ['#1a0e18', '#2a1627', '#3e2139', '#55304e', '#6e3a5e', '#8a4f78', '#a66a93'];
RAMP.crimson = ['#3a0e1b', '#661a2e', '#94233f', '#c42a4e', '#e0506f'];
const EYE = '#ff5fa2';
/**
 * Wick shears held at hx, hy: blades pointing at angle `a` (0 = straight ahead, + = down), opened `open` radians.
 * Two ring handles behind the hand, a brass pivot, two tapering steel blades with a lit top edge.
 */
function shears(P, hx, hy, a, open, glint = false) {
  const ST = RAMP.steel, BR = RAMP.brass, I = RAMP.iron;
  const L = 14, piv = [hx + Math.cos(a) * 3, hy + Math.sin(a) * 3];
  // Ring handles, behind the grip (one each side of the blade line).
  [-1, 1].forEach(s => {
    const ra = a + Math.PI + s * (0.55 + open * 0.3), cx = hx + Math.cos(ra) * 2.6, cy = hy + Math.sin(ra) * 2.6;
    for (let y = Math.floor(cy - 2); y <= Math.ceil(cy + 2); y++) for (let x = Math.floor(cx - 2); x <= Math.ceil(cx + 2); x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d > 1 && d < 2.2) px1(P, x, y, y + 0.5 < cy ? I[5] : I[3]);
    }
  });
  // The blades: the lower one first, then the upper one over it.
  [1, -1].forEach(s => {
    const ba = a + s * open / 2;
    for (let t = 0; t <= L; t += 0.5) {
      const x = piv[0] + Math.cos(ba) * t, y = piv[1] + Math.sin(ba) * t, w = t < L - 4 ? 1 : 0;
      px1(P, Math.round(x), Math.round(y), ST[s < 0 ? 7 : 6]);
      if (w) px1(P, Math.round(x - Math.sin(ba) * -1), Math.round(y + Math.cos(ba) * 1), ST[s < 0 ? 4 : 3]);
    }
    if (glint) px1(P, Math.round(piv[0] + Math.cos(ba) * (L - 1)), Math.round(piv[1] + Math.sin(ba) * (L - 1)), '#fff2e6', 1);
  });
  P.r(Math.round(piv[0]), Math.round(piv[1]), 1, 1, BR[4]);
}
/** The snuffer: a short brass rod from the far hand, ending in a little bell-shaped cap (the wick end down). */
function snuffer(P, hx, hy, a) {
  const BR = RAMP.brass, d = [Math.cos(a), Math.sin(a)];
  for (let t = 0; t <= 8; t++) px1(P, Math.round(hx + d[0] * t), Math.round(hy + d[1] * t), BR[t < 4 ? 2 : 3]);
  const bx = hx + d[0] * 9, by = hy + d[1] * 9;
  for (let y = -1; y <= 3; y++) for (let x = -3; x <= 3; x++) {
    if (Math.abs(x) > 1 + y * 0.7 || (y === -1 && x)) continue;
    px1(P, Math.round(bx + x), Math.round(by + y), y === 3 ? BR[0] : tone(BR, x / 3, -0.4, 0.8));
  }
}
/**
 * Cutwick poses. `o`: body bob (by), legs [lx, ly, rx, ry], crouch (cr, pixels the upper body drops and leans in),
 * hood shift (hy), shears ([hx, hy, angle, open]), the snuffer hand ([x, y, angle]), scarf wave (sc 0-3), fx 'glint'.
 */
function cut48(P, o = {}) {
  const by = (o.by ?? 0) + (o.cr ?? 0), lean = Math.round((o.cr ?? 0) * 0.7), [lx, ly, rx, ry] = o.legs ?? [0, 0, 0, 0];
  const PL = RAMP.plum, CR = RAMP.crimson, LE = RAMP.leather, BR = RAMP.brass, I = RAMP.iron;
  const sh = o.sh ?? [36, 37, 0.5, 0.15], fh = o.fh ?? [19, 34, 2.0], sc = o.sc ?? 0, X = lean;
  // The scarf's tail, streaming behind the hood (it waves: sc picks the phase).
  for (let i = 0; i < 12; i++) {
    const x = 22 + X - i, y = 22 + by + Math.round(i * 0.45 + Math.sin(i * 0.7 + sc * 1.6) * 1.3);
    P.r(x, y, 1, i < 9 ? 2 : 1, CR[i < 4 ? 3 : i < 8 ? 2 : 1]);
  }
  // Far arm and the snuffer, behind the body.
  capsule(P, 23 + X, 28 + by, fh[0] + X, fh[1] + by, 1.6, PL, -2);
  snuffer(P, fh[0] + X, fh[1] + by, fh[2]);
  ball(P, fh[0] + X, fh[1] + by, 1.5, 1.5, LE, 0);
  // The cloak's back, hanging behind the legs with a ragged hem.
  for (let x = 17 + X; x <= 26 + X; x++) { const hem = 45 + ((x * 5) % 3) - (x < 19 + X ? 2 : 0); P.r(x, 26 + by, 1, hem - 26 - by + (o.cr ? 0 : 0), tone(PL, (x - 22 - X) / 6, 0.1, 0.9, -2)); }
  // Legs: dark trousers, soft boots wrapped in leather straps. The far leg (left) a step darker.
  const leg = (x, fx, fy, lift) => {
    post(P, x + Math.round(fx * 0.4), 41, x + 3 + Math.round(fx * 0.4), 47 - Math.round(fy * 0.5), PL, lift - 1);
    post(P, x + fx, 47 - fy, x + 3 + fx, 54 - fy, LE, lift + 1);
    P.r(x + fx, 49 - fy, 4, 1, LE[1]); P.r(x + fx, 52 - fy, 4, 1, LE[1]);
    P.r(x + fx, 54 - fy, 6, 2, LE[2 + lift]); P.r(x + fx, 56 - fy, 6, 1, LE[0]);
  };
  leg(21, lx, ly, -1); leg(27, rx, ry, 0);
  // The jerkin: lean leather over a plum tunic whose skirt splits over the legs, a belt with a brass buckle and pouch.
  post(P, 22 + X, 26 + by, 32 + X, 39 + by, LE, 1);
  for (let x = 21 + X; x <= 33 + X; x++) P.r(x, 39 + by, 1, (x === 27 + X ? 2 : 4) + (lean ? -1 : 0), tone(PL, (x - 27 - X) / 7, 0.2, 0.9, 0));
  for (let y = 28; y <= 37; y += 3) { px1(P, 27 + X, y + by, LE[1]); px1(P, 28 + X, y + 1 + by, LE[4]); } // the laces
  P.r(21 + X, 37 + by, 13, 2, LE[1]); P.r(21 + X, 37 + by, 13, 1, LE[2]); P.r(27 + X, 37 + by, 2, 2, BR[3]);
  ball(P, 23 + X, 40 + by, 2, 1.8, LE, 1); // pouch
  // The cloak's open front edges, framing the jerkin and falling past the belt.
  post(P, 21 + X, 27 + by, 22 + X, 43 + by, PL, -1); post(P, 32 + X, 27 + by, 33 + X, 42 + by, PL, 0);
  px1(P, 21 + X, 44 + by, PL[1]); px1(P, 33 + X, 43 + by, PL[2]);
  // Mantle over the shoulders, then the hood: deep, peaked at the back, the face a dark hollow with two eye glints.
  ball(P, 27 + X, 26 + by, 7.5, 3.2, PL, 0);
  const hy = by + (o.hy ?? 0);
  ball(P, 27 + X, 18 + hy, 6.5, 7, PL, 0);
  P.p([[21 + X, 14 + hy], [18 + X, 16 + hy], [20 + X, 20 + hy]], PL[2]); px1(P, 18 + X, 16 + hy, PL[1]); // the hood's soft peak, falling back
  for (let y = 14; y <= 22; y++) { const w = y < 16 ? 3 : y > 20 ? 4 : 5; P.r(34 + X - w, y + hy, w, 1, PL[0]); }
  px1(P, 30 + X, 17 + hy, EYE, 1); px1(P, 32 + X, 17 + hy, EYE, 1);
  P.r(26 + X, 11 + hy, 3, 1, PL[6]); P.r(24 + X, 12 + hy, 2, 1, PL[5]); // lit hood rim
  // The scarf over the mouth and wound at the neck.
  for (let x = 23 + X; x <= 34 + X; x++) P.r(x, 20 + hy + (x > 31 + X ? 0 : 1), 1, x > 31 + X ? 3 : 2, tone(CR, (x - 28 - X) / 7, -0.2, 0.9, x > 31 + X ? 1 : 0));
  // Near arm: plum sleeve to the elbow, a leather bracer, the glove on the shears.
  const [hx, hyy, a, op] = sh;
  capsule(P, 31 + X, 28 + by, (31 + X + hx + X) / 2, (29 + by + hyy + by) / 2 + 1, 1.8, PL, 1);
  capsule(P, (31 + X + hx + X) / 2, (29 + by + hyy + by) / 2 + 1, hx + X, hyy + by, 1.6, LE, 2);
  shears(P, hx + X, hyy + by, a, op, o.fx === 'glint');
  ball(P, hx + X, hyy + by, 1.7, 1.7, LE, 1);
}
/** The Cutwick tucked for a dodge roll: hood, cloak and scarf in one ball, the shears tucked in. */
function cutTuck(P) {
  const PL = RAMP.plum, CR = RAMP.crimson;
  ball(P, 33.5, 44.5, 10, 10, PL);
  ball(P, 38, 40, 5.5, 5.5, PL, 1); P.r(39, 39, 4, 3, PL[0]); px1(P, 41, 40, EYE, 1);
  P.r(26, 43, 12, 2, CR[3]); P.r(22, 45, 5, 1, CR[2]);
  for (let t = 0; t < 9; t++) px1(P, 29 + t, 50 - Math.round(t * 0.3), RAMP.steel[6]);
}
function cutwick48() {
  const S = HERO48, f = {};
  const draw = (o) => lazy(() => { const P = new Pix(S.W, S.H, S.ox, S.oy); cut48(P, o); return underLamp(finalize(P, false), 10, 57, 0.45); });
  // Idle: a low ready breath, the scarf's tail stirring, the shears ticking open and shut.
  [[0, 0, 0, 0.15], [0, 0, 1, 0.3], [1, 0, 2, 0.15], [1, 1, 3, 0.05]].forEach(([by, hy, sc, op], n) => { f['idle' + n] = draw({ by, hy: hy - by, sc, sh: [36, 37, 0.5, op] }); });
  f.idle = f.idle0;
  // Soft steps: the scarf streams harder while moving.
  STRIDE48.forEach((legs, n) => { f['walk' + n] = draw({ legs, by: BOB48[n], sc: n % 4, sh: [36, 37 + (n % 3 === 1 ? 1 : 0), 0.45, 0.1] }); });
  // The Snip: crouch with the shears drawn back and wide open, lunge with them snapping shut at full reach (a glint),
  // the follow-through low, then the settle back up.
  f.wind = draw({ cr: 2, sh: [31, 35, -0.35, 0.95], fh: [19, 33, 1.7], sc: 1 });
  f.atk0 = draw({ cr: 2, legs: [-3, 0, 4, 0], sh: [41, 34, -0.05, 0.08], fh: [18, 32, 2.3], sc: 2, fx: 'glint' });
  f.atk1 = draw({ cr: 1, legs: [-3, 0, 4, 0], sh: [40, 37, 0.35, 0], fh: [18, 33, 2.2], sc: 3 });
  f.atk = f.atk0;
  f.settle = draw({ by: 1, sh: [37, 37, 0.5, 0.3], sc: 0 });
  f.hit = lazy(() => hitOf(f.idle0, 28, 57));
  const tuck = lazy(() => { const P = new Pix(S.W, S.H, S.ox, S.oy); cutTuck(P); return underLamp(finalize(P, false), 34, 57); });
  [0, 1, 2, 3].forEach(n => { f['roll' + n] = n ? lazy(() => quarter(tuck, n, 33.5, 44.5)) : tuck; });
  f.down = lazy(() => quarter(f.idle0, 1, 29, 42));
  return f;
}

/* ---------- Emberwright at 48 px (HD-2D step 3d, 30 Nov) ---------- */
/**
 * The Emberwright is Wick's coal-carrier (docs/design/world.md, the five trades): "carries live fire from hearth to
 * hearth, and can throw it", with brass tongs and a coal-pan. An amber hooded coat (CLOTH.emberwright) under a short
 * mantle, brass goggles and a soot scarf in the hood's shadow, a scorched leather apron, a coal sack on the back.
 * The near hand holds the tongs up with a live coal in them (it reads like a torch); the far hand carries the
 * coal-pan out front, heaped with coals that brighten with the fire. The blow: dip the tongs in the pan, fling the
 * coal (the orb the sim fires), follow through with sparks. Same grid and shading as the others (HERO48, tone(),
 * finalize(P, false), underLamp()). Amber sits close to the Kiln's fire light, so the amber ramp tops out at CLOTH's
 * #c27a2c (the fire light lifts it the rest of the way) and the apron, sack and scarf are soot dark: the figure reads
 * as amber cloth on black, not one orange blob on the orange floor.
 */
RAMP.amber = ['#1f1007', '#341c0c', '#4e2c12', '#6c3e18', '#8f5520', '#b06a26', '#c27a2c'];
RAMP.soot = ['#0f0c0b', '#1a1513', '#271f1b', '#362b25', '#4a3c33'];
RAMP.skin = ['#3a2219', '#5e3a2a', '#86563e', '#a87456'];
/** A 1 px line from (x0, y0) to (x1, y1), each pixel colour `c` (a function of t 0..1, or a string). */
function line1(P, x0, y0, x1, y1, c, g) {
  const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let k = 0; k <= n; k++) { const t = k / n; px1(P, Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), typeof c === 'function' ? c(t) : c, g); }
}
/** Brass tongs from the hand (hx, hy) to the tips (tx, ty); `open` splays the jaws; `coal` pinches a live coal. */
function tongs(P, hx, hy, tx, ty, open = 0, coal = false, heat = 1) {
  const BR = RAMP.brass, SL = RAMP.slag;
  const L = Math.hypot(tx - hx, ty - hy) || 1, nx = -(ty - hy) / L, ny = (tx - hx) / L;
  // The near arm of the tongs lit, the far one a step darker and a pixel off; the jaws splay over the last third.
  const jaw = (side, ramp) => {
    const mx = hx + (tx - hx) * 0.62, my = hy + (ty - hy) * 0.62;
    line1(P, hx, hy, mx + nx * side * 0.5, my + ny * side * 0.5, ramp);
    line1(P, mx + nx * side * 0.5, my + ny * side * 0.5, tx + nx * side * (0.6 + open), ty + ny * side * (0.6 + open), ramp);
  };
  jaw(1, BR[2]); jaw(-1, (t) => BR[t < 0.3 ? 3 : t > 0.8 ? 4 : 3]);
  px1(P, Math.round(hx + (tx - hx) * 0.62 - nx * 0.5), Math.round(hy + (ty - hy) * 0.62 - ny * 0.5), BR[4]); // the rivet
  if (coal) {
    const cx = tx + (tx - hx) / L * 1.6, cy = ty + (ty - hy) / L * 1.6;
    ball(P, cx, cy, 2.4, 2.4, [SL[0], SL[1], SL[2 + (heat > 1 ? 1 : 0)]], 0);
    for (let y = Math.floor(cy - 3); y <= Math.ceil(cy + 3); y++) for (let x = Math.floor(cx - 3); x <= Math.ceil(cx + 3); x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      if (dx * dx + dy * dy <= 5.8) px1(P, x, y, dx * dx + dy * dy < 1.2 && heat > 0 ? SL[3] : dx + dy > 1.2 ? SL[0] : SL[heat > 1 ? 2 : 1], 1);
    }
  }
}
/** The coal-pan held by its short handle at (hx, hy): a shallow iron dish heaped with coals (heat 0-3). */
function coalPan(P, hx, hy, heat = 1) {
  const I = RAMP.iron, SL = RAMP.slag, BR = RAMP.brass;
  P.r(hx, hy, 4, 1, BR[2]); P.r(hx, hy + 1, 4, 1, BR[1]); // the handle
  const x0 = hx + 4, x1 = x0 + 10;
  // Coals heaped over the rim: dark lumps with glowing seams, brighter with heat; ash flecks on top.
  for (let y = hy - 4; y <= hy; y++) for (let x = x0 + 1; x <= x1 - 1; x++) {
    const u = (x + 0.5 - (x0 + x1 + 1) / 2) / 5, top = hy + 0.5 - (1 - u * u) * 4.2;
    if (y + 0.5 < top) continue;
    const s = (x * 5 + y * 3) % 7;
    const lit = s < 2 + heat ? 1 : 0;
    px1(P, x, y, lit ? SL[Math.min(3, (s === 0 ? 1 : 0) + Math.min(2, heat))] : (s === 6 ? '#5a4d46' : RAMP.soot[2 + (s & 1)]), lit);
  }
  // The dish: brass lip, iron bowl tapering to the foot.
  for (let x = x0 - 1; x <= x1 + 1; x++) px1(P, x, hy + 1, BR[x < x0 + 4 ? 4 : 3]);
  for (let x = x0; x <= x1; x++) px1(P, x, hy + 2, tone(I, (x - (x0 + x1) / 2) / 6, 0.3, 0.8, 1));
  for (let x = x0 + 1; x <= x1 - 1; x++) px1(P, x, hy + 3, tone(I, (x - (x0 + x1) / 2) / 6, 0.6, 0.6, 0));
}
/**
 * Emberwright poses. `o`: body bob (by), legs [lx, ly, rx, ry], hood shift (hy), the tongs' hand and tips
 * (t: [hx, hy, tx, ty], open, coal), the pan's handle spot (pan: [x, y]), glow (heat 0-3), fx 'fling' | 'trail' |
 * 'wave' (the cast's flame fan out of the pan) | 'embers' (falling after it).
 */
function ember48(P, o = {}) {
  const by = o.by ?? 0, [lx, ly, rx, ry] = o.legs ?? [0, 0, 0, 0], AM = RAMP.amber, SO = RAMP.soot, LE = RAMP.leather, BR = RAMP.brass, SK = RAMP.skin, SL = RAMP.slag;
  const heat = o.heat ?? 1, t = o.t ?? [35, 31, 41, 22], pan = o.pan ?? [34, 37];
  // The coal sack on the back: soot sacking, a tie at the top with coals glinting in its mouth.
  ball(P, 17, 32 + by, 5, 7.5, SO, 0);
  ball(P, 17.5, 25 + by, 3, 1.6, SO, 1);
  px1(P, 16, 24 + by, SL[1], 1); px1(P, 18, 24 + by, SL[heat > 1 ? 2 : 0], 1);
  [[15, 29], [19, 33], [16, 37]].forEach(([x, y]) => px1(P, x, y + by, SO[4])); // the sacking's patches
  // Legs: leather breeches, soot-black boots with a brass buckle. The far leg (left) a step darker.
  const leg = (x, fx, fy, lift) => {
    post(P, x + Math.round(fx * 0.4), 42, x + 4 + Math.round(fx * 0.4), 48 - Math.round(fy * 0.5), LE, lift + 1);
    post(P, x + fx, 48 - fy, x + 5 + fx, 54 - fy, SO, lift + 1);
    P.r(x + fx - 1, 54 - fy, 8, 2, SO[2 + lift]); P.r(x + fx - 1, 56 - fy, 8, 1, SO[0]);
    P.r(x + fx, 48 - fy, 6, 1, SO[4 + lift]); px1(P, x + fx + 4, 50 - fy, BR[2 + lift]);
  };
  leg(19, lx, ly, -1); leg(27, rx, ry, 0);
  // The amber coat, the skirt longer behind, split over the legs.
  post(P, 19, 26 + by, 34, 41 + by, AM);
  for (let x = 19; x <= 34; x++) { const sk = x < 26 ? 47 : x === 26 || x === 27 ? 42 : 45; P.r(x, 41 + by, 1, sk - 41, tone(AM, (x - 26.5) / 9, 0.2, 0.9, -1)); }
  P.r(26, 39 + by, 1, 7, AM[0]); for (let x = 19; x <= 25; x++) px1(P, x, 46 + by, AM[1]); // the back vent and hem
  // The scorched leather apron down the front, a bib to the chest, two live sparks burnt into it.
  post(P, 28, 29 + by, 34, 46 + by, LE, 1);
  P.r(28, 46 + by, 7, 1, LE[0]); P.r(29, 29 + by, 5, 1, LE[4]);
  [[30, 41], [33, 36]].forEach(([x, y]) => { px1(P, x, y + by, SO[0]); px1(P, x + 1, y + by, SL[0], 1); });
  // Belt over the coat, the sack strap across the chest from the near shoulder to the far hip.
  P.r(19, 37 + by, 16, 2, LE[1]); P.r(19, 37 + by, 16, 1, LE[2]); P.r(23, 37 + by, 3, 2, BR[3]); px1(P, 24, 38 + by, BR[1]);
  for (let i = 0; i < 10; i++) P.r(32 - i, 27 + i + by, 1, 2, LE[i < 4 ? 4 : 3]);
  // The far arm carries the coal-pan out front: an amber sleeve from behind the body to a soot glove on the handle.
  capsule(P, 31, 33 + by, pan[0] - 0.5, pan[1] + by, 1.9, AM, -1);
  ball(P, pan[0], pan[1] + 0.5 + by, 1.6, 1.6, SO, 2);
  coalPan(P, pan[0] + 1, pan[1] + by, heat);
  // The mantle: a short amber cape over both shoulders, its lit edge along the top.
  ball(P, 27, 27 + by, 9.5, 4, AM, 1, (x, y) => y < 24 + by);
  for (let x = 19; x <= 35; x++) px1(P, x, 30 + by, AM[x < 27 ? 2 : 1]);
  // Hood: an amber cowl drawn forward, its point hanging back; a dark opening with brass goggles and a soot scarf.
  const hy = by + (o.hy ?? 0);
  ball(P, 27, 17 + hy, 7, 7.2, AM, 0, (x, y) => y > 24 + hy);
  for (let k = 0; k < 5; k++) P.r(19 - (k > 2 ? 1 : 0), 18 + k + hy, 2 + (k & 1), 1, AM[k < 2 ? 2 : 1]); // the hanging point
  for (let y = 13; y <= 23; y++) { const x0 = 29 + (y < 15 ? 15 - y : 0) - (y > 20 ? 1 : 0); P.r(x0, y + hy, 35 - x0, 1, SO[1]); }
  for (let y = 15; y <= 18; y++) P.r(31, y + hy, 4, 1, SK[y < 16 ? 1 : 2]); px1(P, 35, 18 + hy, SK[3]); // face
  P.r(30, 16 + hy, 6, 1, BR[3]); P.r(30, 17 + hy, 6, 1, BR[1]); // goggle band
  px1(P, 32, 16 + hy, '#ffd38a', 1); px1(P, 34, 16 + hy, '#ffd38a', 1); px1(P, 32, 17 + hy, SL[1]); px1(P, 34, 17 + hy, SL[1]);
  for (let y = 19; y <= 22; y++) P.r(30, y + hy, 6 - (y > 21 ? 1 : 0), 1, SO[y === 19 ? 4 : 3]); px1(P, 33, 20 + hy, SO[2]); // scarf
  for (let y = 12; y <= 22; y++) { const x = 28 + (y < 15 ? 15 - y : 0) - (y > 20 ? 1 : 0); px1(P, x, y + hy, AM[y < 17 ? 6 : 5]); } // the hood's lit rim
  px1(P, 25, 11 + hy, AM[6]); px1(P, 26, 10 + hy, AM[6]);
  // The near arm and the tongs.
  const [hx, hy2, tx, ty] = t;
  capsule(P, 31, 27 + by, hx, hy2 + by, 2, AM, 1);
  tongs(P, hx, hy2 + by, tx, ty + by, o.open ?? 0, o.coal ?? true, heat);
  ball(P, hx, hy2 + by, 1.8, 1.8, SO, 2); P.r(Math.round(hx) - 1, Math.round(hy2 + by) + 1, 3, 1, LE[3]); // glove and cuff
  // The thrown coal: a fireball with a streak back toward the tongs; then the sparks it sheds.
  if (o.fx === 'fling') {
    const fx = tx + 6, fy = ty + by - 1;
    for (let k = 1; k <= 6; k++) px1(P, fx - 2 - k, fy + (k > 3 ? 1 : 0), SL[k < 3 ? 2 : k < 5 ? 1 : 0], 1);
    ball(P, fx, fy, 2.6, 2.4, [SL[1], SL[2], SL[3]], 0);
    for (let y = fy - 3; y <= fy + 3; y++) for (let x = fx - 3; x <= fx + 3; x++) { const d = (x + 0.5 - fx) ** 2 + (y + 0.5 - fy) ** 2; if (d < 7) px1(P, x, y, d < 2 ? SL[3] : d < 4.5 ? SL[2] : SL[1], 1); }
  } else if (o.fx === 'trail') {
    [[6, -1, 2], [9, 0, 1], [11, -2, 1], [8, 2, 0], [13, 0, 0]].forEach(([x, y, c]) => px1(P, Math.round(tx + x), Math.round(ty + by + y), SL[c], 1));
  } else if (o.fx === 'wave') {
    // The cast going off: a fan of flame thrown up and forward out of the pan, hottest at its root over the coals.
    const ox = pan[0] + 11, oy = pan[1] + by - 4;
    for (let k = 0; k < 5; k++) {
      const an = -1.2 + k * 0.33, L = 9 + (k % 2 ? 0 : 3);
      for (let r = 2; r <= L; r++) {
        const x = Math.round(ox + Math.cos(an) * r), y = Math.round(oy + Math.sin(an) * r);
        px1(P, x, y, SL[r < 5 ? 3 : r < 9 ? 2 : 1], 1);
        if (r < L - 2) { px1(P, x + 1, y, SL[r < 6 ? 2 : 1], 1); px1(P, x, y - 1, SL[r < 4 ? 3 : 1], 1); }
      }
    }
  } else if (o.fx === 'embers') {
    // After the cast: embers drifting down from where the flame went up.
    [[10, -10, 2], [14, -7, 1], [8, -5, 1], [16, -2, 0], [12, -1, 2], [6, -8, 0]].forEach(([x, y, c]) => px1(P, pan[0] + x, pan[1] + by + y, SL[c], 1));
  }
}
/** The Emberwright tucked for a dodge roll, the coal-pan hugged in (the renderer turns it a quarter a frame). */
function emberTuck(P) {
  const AM = RAMP.amber, SO = RAMP.soot, SL = RAMP.slag;
  ball(P, 33.5, 44.5, 10, 10, AM);
  ball(P, 28, 40, 5.5, 5, SO, 1); ball(P, 39, 40.5, 5, 5, AM, 1);
  P.r(39, 39, 4, 2, SO[1]); px1(P, 41, 39, '#ffd38a', 1);
  for (let x = 30; x <= 38; x++) { px1(P, x, 49, RAMP.brass[3]); px1(P, x, 50, RAMP.iron[2]); if (x > 30 && x < 38) px1(P, x, 48, SL[(x & 1) + 1], 1); }
}
function emberwright48() {
  const S = HERO48, f = {};
  const draw = (o) => lazy(() => { const P = new Pix(S.W, S.H, S.ox, S.oy); ember48(P, o); return underLamp(finalize(P, false), 9, 57, 0.42); });
  // Idle: the breath (body and hood settle a pixel), the coal held up in the tongs, the pan's coals flickering.
  [[0, 0, 1], [0, 0, 2], [1, 0, 1], [1, 1, 0]].forEach(([by, hy, h], n) => { f['idle' + n] = draw({ by, hy: hy - by, heat: h, t: [35, 31, 41, 22 + (n === 3 ? 1 : 0)] }); });
  f.idle = f.idle0;
  STRIDE48.forEach((legs, n) => { f['walk' + n] = draw({ legs, by: BOB48[n], t: [35, 31 + (n % 3 === 1 ? 1 : 0), 41, 22 + (n % 3 === 1 ? 1 : 0)], pan: [34, 37 + (n % 3 === 2 ? 1 : 0)] }); });
  // The blow: the tongs dip into the pan (the coals flare), the coal is flung forward (the orb), the jaws open on the
  // follow-through with sparks, then the settle as the empty tongs come back up.
  f.wind = draw({ by: 1, t: [36, 31, 42, 36], coal: false, heat: 3 });
  f.atk0 = draw({ t: [39, 27, 48, 24], coal: false, open: 1, heat: 2, fx: 'fling' });
  f.atk1 = draw({ t: [38, 28, 46, 23], coal: false, open: 1.2, heat: 2, fx: 'trail' });
  f.atk = f.atk0;
  f.settle = draw({ t: [36, 30, 42, 22], coal: false, open: 0.4, heat: 1 });
  // The cast (Flame Wave, Blink, Combustion): the pan hauled up to the chest with the tongs raised high over it as the
  // coals go white-hot, then the pan heaved up and forward so a fan of flame leaps out of it, then it comes back down
  // with embers falling. The coal stays pinched in the tongs: the cast is the pan's fire, the blow is the thrown coal.
  f.cast0 = draw({ by: 1, t: [36, 26, 40, 16], pan: [33, 33], heat: 3 });
  f.cast1 = draw({ legs: [-1, 0, 2, 0], t: [37, 25, 42, 15], pan: [35, 30], heat: 3, fx: 'wave' });
  f.cast2 = draw({ t: [36, 29, 41, 20], pan: [34, 35], heat: 2, fx: 'embers' });
  f.hit = lazy(() => hitOf(f.idle0, 27, 57));
  const tuck = lazy(() => { const P = new Pix(S.W, S.H, S.ox, S.oy); emberTuck(P); return underLamp(finalize(P, false), 34, 57); });
  [0, 1, 2, 3].forEach(n => { f['roll' + n] = n ? lazy(() => quarter(tuck, n, 33.5, 44.5)) : tuck; });
  f.down = lazy(() => quarter(f.idle0, 1, 29, 41));
  return f;
}

/* ---------- Lumen at 48 px (HD-2D step 3e, 30 Nov) ---------- */
/**
 * The Lumen is Wick's lamp-bearer (docs/design/world.md, the five trades): carries the lamp that keeps a party alive in
 * the dark; the healer; verb light motes; material brass lamp and glass, bells and chimes. So: a long bone-ivory robe
 * (CLOTH.lumen) with a soft cowl and a brass-trimmed stole, a warm face under the cowl, and a tall ash staff whose crook
 * holds a brass lantern with a glowing glass belly and two little bells; light motes drift about the lantern. Same grid
 * and shading as the other 48 px heroes (HERO48, tone(), finalize(P, false), underLamp()). The tall staff and the
 * lantern glow at head height give it a silhouette none of the others have. It is the first caster on the grid, so it
 * also has cast frames (cast0-2: the lantern lifted high, a ring of motes bursting from it, then brought down).
 */
RAMP.bone = ['#33271c', '#54412f', '#7a6448', '#a08767', '#c2aa84', '#dcc8a2', '#ede0c4'];
RAMP.ash = ['#3a2a1d', '#5e4632', '#856549', '#a8875f'];
RAMP.skin = ['#6e4630', '#9c6a4a', '#c99268', '#e8b88e'];
const GLOW = ['#c99a3e', '#ffc861', '#ffe7a8', '#fff6dc'];
/**
 * The staff gripped at hx, hy, leaning `a` radians (0 = upright, + = toward the front), with the lantern on its crook.
 * `glow` 0-3 lights the glass, `sway` swings the lantern a pixel, fx: 'flare' (rays) | 'burst' (a ring of motes).
 */
function lumStaff(P, hx, hy, a, glow = 1, sway = 0, fx) {
  const AS = RAMP.ash, BR = RAMP.brass, d = [Math.sin(a), -Math.cos(a)];
  const tx = hx + d[0] * 21, ty = hy + d[1] * 21;
  capsule(P, hx - d[0] * 18, hy - d[1] * 18, tx, ty, 1.1, AS, 1);
  // The crook: a brass-shod hook curling forward off the top, two bells hung on it.
  const T = [Math.round(tx), Math.round(ty)];
  [[0, -1], [1, -2], [2, -2], [3, -2], [4, -1], [4, 0]].forEach(([x, y], k) => px1(P, T[0] + x, T[1] + y, BR[k < 3 ? 4 : 3]));
  px1(P, T[0] - 1, T[1] + 1, BR[2]); px1(P, T[0] - 1, T[1] + 2, BR[1]);
  P.r(T[0] - 2, T[1] + 1, 1, 2, BR[3]); P.r(T[0] - 2, T[1] + 3, 1, 1, BR[0]);
  // The lantern hangs plumb from the hook end: a chain link, a brass cap, the glass belly in a brass cage, a foot.
  const lx = T[0] + 4 + sway, ly = T[1] + 1;
  px1(P, T[0] + 4, ly, BR[2]);
  P.r(lx - 1, ly + 1, 3, 1, BR[4]); P.r(lx - 2, ly + 2, 5, 1, BR[3]);
  for (let y = 3; y <= 8; y++) for (let x = -2; x <= 2; x++) {
    const cage = Math.abs(x) === 2 || y === 3;
    const core = Math.abs(x) + Math.abs(y - 5.5) * 0.7;
    if (cage) px1(P, lx + x, ly + y, x < 0 ? BR[3] : BR[2]);
    else px1(P, lx + x, ly + y, GLOW[Math.max(0, Math.min(3, glow + (core < 1 ? 1 : core < 2 ? 0 : -1)))], 1);
  }
  P.r(lx - 2, ly + 9, 5, 1, BR[2]); P.r(lx - 1, ly + 10, 3, 1, BR[1]); px1(P, lx, ly + 11, BR[3]);
  const cx = lx, cy = ly + 5.5;
  if (fx === 'flare') {
    [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, -1]].forEach(([u, v], k) => {
      const L = k % 2 ? 4 : 6, n = Math.hypot(u, v);
      for (let t = 4; t <= L; t++) px1(P, Math.round(cx + u / n * t), Math.round(cy + v / n * t), GLOW[t < 5 ? 3 : 2], 1);
    });
  } else if (fx === 'burst') {
    for (let k = 0; k < 12; k++) { const an = k / 12 * Math.PI * 2, r = 8 + (k % 2); px1(P, Math.round(cx + Math.cos(an) * r), Math.round(cy + Math.sin(an) * r), GLOW[k % 3 ? 2 : 3], 1); }
  }
  return [cx, cy];
}
/** Light motes: a few glowing specks about (cx, cy), drifting by phase `m`; `out` throws them forward. */
function motes(P, cx, cy, m, n = 3, out = 0) {
  for (let k = 0; k < n; k++) {
    const an = k * 2.1 + m * 0.9, r = 5 + ((k + m) % 3) + out;
    px1(P, Math.round(cx + Math.cos(an) * r + out), Math.round(cy + Math.sin(an) * r * 0.8 - m % 2), GLOW[(k + m) % 2 ? 2 : 3], 1);
  }
}
/**
 * Lumen poses. `o`: body bob (by), legs [lx, ly, rx, ry] (feet under the hem), cowl shift (hy), the staff
 * ([hx, hy, angle], gripped by the near hand), `up` (both hands on the staff, raised for a cast), glow 0-3, lantern
 * sway, mote phase (m, null for none), mote throw (out), fx 'flare' | 'burst'.
 */
function lum48(P, o = {}) {
  const by = o.by ?? 0, [lx, ly, rx, ry] = o.legs ?? [0, 0, 0, 0], BO = RAMP.bone, BR = RAMP.brass, SK = RAMP.skin, LE = RAMP.leather;
  const st = o.st ?? [37, 37, 0.05], up = !!o.up, sw = (lx - rx) * 0.35;
  // Far arm behind the body: hanging at the side, or up to the staff for a cast.
  if (up) capsule(P, 23, 28 + by, st[0] - 3, st[1] + by + 1, 1.7, BO, -2);
  else capsule(P, 22, 28 + by, 20, 38 + by, 1.7, BO, -2);
  // Feet: soft leather shoes peeking under the hem, stepping with the stride.
  const foot = (x, fx, fy, lift) => { P.r(x + fx, 54 - fy, 6, 2, LE[2 + lift]); P.r(x + fx, 56 - fy, 6, 1, LE[0]); };
  foot(20, lx, ly, -1); foot(27, rx, ry, 0);
  // The robe: narrow at the shoulders, flaring to the hem, which swings with the stride. Shaded as a cone.
  for (let y = 26; y <= 54; y++) {
    const t = (y - 26) / 28, hs = Math.round(sw * t), x0 = Math.round(21 - t * 3) + hs, x1 = Math.round(32 + t * 3) + hs;
    for (let x = x0; x <= x1; x++) {
      const nx = (x + 0.5 - (x0 + x1 + 1) / 2) / ((x1 - x0 + 1) / 2);
      px1(P, x, y + (y > 50 ? 0 : by), tone(BO, nx * 0.95, 0.15, Math.sqrt(Math.max(0.05, 1 - nx * nx)), y > 47 ? -1 : 0));
    }
    // A fold down the robe, and the brass hem band.
    if (y > 40 && y < 52) px1(P, 25 + hs, y + by, BO[2]);
    if (y === 52 || y === 53) P.r(x0, y, x1 - x0 + 1, 1, y === 52 ? BR[3] : BR[1]);
  }
  // The stole: a brass-edged band down the front with a lamp sigil, and a rope belt with a hanging tassel.
  for (let y = 27; y <= 49; y++) { const hs = Math.round(sw * (y - 26) / 28); px1(P, 29 + hs, y + by, BR[y < 34 ? 4 : 3]); px1(P, 30 + hs, y + by, BR[y < 34 ? 3 : 2]); }
  P.r(20, 37 + by, 14, 1, BO[3]); P.r(20, 38 + by, 14, 1, BO[1]);
  px1(P, 23, 39 + by, BO[3]); px1(P, 23, 40 + by, BO[2]); px1(P, 23, 41 + by, BR[2]);
  // Mantle over the shoulders, then the cowl: soft, folded back, the face warm in its opening, a brass circlet glint.
  ball(P, 27, 27 + by, 7, 3, BO, 0);
  const hy = by + (o.hy ?? 0);
  ball(P, 26.5, 18 + hy, 6.5, 7, BO, 0);
  ball(P, 31, 18.5 + hy, 3, 4, SK, 0, (x, y) => x < 29);
  px1(P, 32, 17 + hy, '#2a1810'); px1(P, 33, 20 + hy, SK[1]);
  P.r(28, 13 + hy, 1, 9, BO[2]); // the cowl's front edge, in shade
  P.r(29, 14 + hy, 4, 1, BR[4]); px1(P, 31, 14 + hy, GLOW[2], 1);
  // The staff in the near hand (and the lantern), then the near sleeve over it, the hand on the haft.
  const [hx, hh, a] = st, h2 = hh + by;
  const [cx, cy] = lumStaff(P, hx, h2, a, o.glow ?? 1, o.sway ?? 0, o.fx);
  capsule(P, 31, 28 + by, (31 + hx) / 2, (28 + by + h2) / 2 + 1, 2, BO, 1);
  capsule(P, (31 + hx) / 2, (28 + by + h2) / 2 + 1, hx - 1, h2, 1.8, BO, 1);
  ball(P, hx, h2, 1.6, 1.6, SK, 1);
  if (up) ball(P, hx - 3, h2 + 2, 1.5, 1.5, SK, 0);
  if (o.m != null) motes(P, cx, cy, o.m, o.n ?? 3, o.out ?? 0);
}
/** The Lumen tucked for a dodge roll: robe and cowl in one ball, the lantern hugged in, still lit. */
function lumTuck(P) {
  const BO = RAMP.bone, BR = RAMP.brass;
  ball(P, 33.5, 44.5, 10, 10, BO);
  ball(P, 38, 40, 5.5, 5.5, BO, 1); ball(P, 41, 41, 2, 2.5, RAMP.skin, 0);
  P.r(24, 47, 19, 1, BR[3]);
  P.r(30, 42, 4, 1, BR[3]); P.r(30, 43, 4, 3, GLOW[2], 1); P.r(31, 44, 2, 1, GLOW[3], 1); P.r(30, 46, 4, 1, BR[2]);
}
function lumen48() {
  const S = HERO48, f = {};
  // Ivory is the brightest cloth, so it goes as dark under the lamp as the Bulwark's steel (0.5 washed the cowl out in the Kiln).
  const draw = (o) => lazy(() => { const P = new Pix(S.W, S.H, S.ox, S.oy); lum48(P, o); return underLamp(finalize(P, false), 8, 57, 0.4); });
  // Idle: the breath, the lantern swaying on its hook and pulsing, motes drifting round it.
  [[0, 0, 0, 1], [0, 0, 1, 2], [1, 0, 0, 1], [1, 1, -1, 1]].forEach(([by, hy, sway, glow], n) => { f['idle' + n] = draw({ by, hy: hy - by, sway, glow, m: n }); });
  f.idle = f.idle0;
  // Walking: the hem swings with the stride, the staff steps with the body, the lantern lags a pixel.
  STRIDE48.forEach((legs, n) => { f['walk' + n] = draw({ legs, by: BOB48[n], sway: n < 3 ? -1 : 0, st: [37, 37, 0.05 + (n % 3 === 1 ? 0.04 : 0)], glow: 1 }); });
  // The blow (light motes): the staff drawn back with the lantern brightening, swung forward so the lantern flares,
  // the motes thrown ahead, then the settle back upright.
  f.wind = draw({ by: 1, st: [33, 37, -0.2], sway: 1, glow: 2, m: 1 });
  f.atk0 = draw({ st: [37, 36, 0.45], sway: -1, glow: 3, fx: 'flare' });
  f.atk1 = draw({ st: [37, 36, 0.38], glow: 2, m: 2, n: 4, out: 4 });
  f.atk = f.atk0;
  f.settle = draw({ st: [36, 37, 0.15], sway: 1, glow: 1 });
  // The cast (heals, Sanctuary, Lightwell): both hands lift the staff so the lantern rides high, light bursts from it
  // in a ring of motes, then it comes down with the motes falling.
  f.cast0 = draw({ st: [34, 31, 0], up: true, glow: 2, m: 0 });
  f.cast1 = draw({ st: [34, 28, 0], up: true, glow: 3, fx: 'burst' });
  f.cast2 = draw({ st: [34, 32, 0.05], up: true, glow: 2, m: 3, n: 4, out: 2 });
  f.hit = lazy(() => hitOf(f.idle0, 27, 57));
  const tuck = lazy(() => { const P = new Pix(S.W, S.H, S.ox, S.oy); lumTuck(P); return underLamp(finalize(P, false), 34, 57); });
  [0, 1, 2, 3].forEach(n => { f['roll' + n] = n ? lazy(() => quarter(tuck, n, 33.5, 44.5)) : tuck; });
  f.down = lazy(() => quarter(f.idle0, 1, 29, 42));
  return f;
}

export const HERO = { W: 50, H: 46, ox: 9, oy: 4, pad: 2, px: 0.032 };
/** Each hero art set's grid: the 48 px sets, the rest HERO. */
export const HERO_SPEC = { sb: HERO48, bw: HERO48, db: HERO48, ew: HERO48, lu: HERO48 };
let _frames = null;
let _framesV = null;
export function frames(v2 = true) {
  if (_frames && _framesV === v2) return _frames;
  _framesV = v2; HIT_GLOW = v2 ? 0.12 : 0.4;
  const hero = (fn, fxFn) => {
    const f = {};
    ['idle', 'atk'].forEach(p => { const P = new Pix(HERO.W, HERO.H, HERO.ox, HERO.oy); fn(P, p); f[p] = finalize(P); });
    STRIDE.forEach((st, n) => { const P = new Pix(HERO.W, HERO.H, HERO.ox, HERO.oy); fn(P, 'idle', st); f['walk' + n] = finalize(P); });
    if (fxFn) fx(f.atk, fxFn);
    f.hit = hitOf(f.idle, HERO.ox + 16, HERO.oy + 40);
    f.wind = leanOf(f.idle, -0.16, -2, HERO.ox + 16, HERO.oy + 40);
    return f;
  };
  _frames = {
    bw: kitAdd(kitAll(bulwark48(), BW_KIT, KIT_HERO_K), BW_MOVES, KIT_HERO_K),
    lu: kitAdd(kitAll(lumen48(), LU_KIT, KIT_HERO_K), LU_MOVES, KIT_HERO_K),
    ew: kitAll(emberwright48(), EW_KIT, KIT_HERO_K),
    db: kitAdd(kitAll(cutwick48(), DB_KIT, KIT_HERO_K), DB_MOVES, KIT_HERO_K),
    sb: kitAdd(kitAll(slagbinder48(), SB_KIT, KIT_HERO_K), SB_MOVES, KIT_HERO_K),
  };
  return _frames;
}
