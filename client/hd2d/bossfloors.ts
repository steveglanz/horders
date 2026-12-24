/**
 * Boss room floors drawn as one whole piece (batch 18 row 9, 24 Dec 2026). Three fresh testers called the Hammerdeep's
 * boss floor bare (and two the Flue's, Pressworks' and Strongroom's), and saw the Crucible's slag puddles repeat like a
 * stamp: a 208-texel tile laid over a room 690 texels wide. Each of these five rooms now has one floor painted for the
 * whole room, with something of the place's own work in the middle, and nothing on it repeats:
 * - the Hammerdeep: a struck iron bed in a chain-cut frame, four bolted ribs running out from it over the plates;
 * - the Pressworks: a cogged turntable left part-turned between the tracks that serve the presses;
 * - the Crucible: a casting bed, a runner from the great pot feeding two rows of ingot moulds, long cooled, and four spills;
 * - the Strongroom: a barred round vault door let into the floor, and coins dropped on the way to the hoard;
 * - the Flue: setts laid in rings round an iron soot grate, the soot swept round by the draught.
 *
 * It is only paint, on the same one disc: no extra draw, nothing to walk into. Fight marks must win over it, so shapes
 * stay a step or two from the floor's middle, gold stays in its two dark steps and slag shows no live fire.
 */

/** Texels across: the disc is 2 x 345 at the heroes' texel (sim ARENA 560). Even, with the room's middle in the middle. */
export const BOSS_FLOOR_PX = 696;
const N = BOSS_FLOOR_PX, H = N / 2, TAU = Math.PI * 2;

export type BossFloor = 'forgebed' | 'turntable' | 'moulds' | 'vaultdoor' | 'grate';

/** A piece's number that marks a texel as joint. */
const JOINT = -1;
const mod = (v: number, n: number) => ((v % n) + n) % n;
/** 0..1 from two whole numbers, the same every time. */
function hash(a: number, b: number): number {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Smooth noise with `cell` texels to a lattice step, -0.5..0.5; never repeats inside the room. */
function noise(cell: number, seed: number): (x: number, y: number) => number {
  const n = Math.ceil(N / cell) + 3, g = new Float32Array(n * n);
  for (let i = 0; i < g.length; i++) g[i] = hash(i, seed) - 0.5;
  return (x, y) => {
    const fx = (x + H) / cell + 1, fy = (y + H) / cell + 1, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
    const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v), o = j * n + i;
    return (g[o] * (1 - su) + g[o + 1] * su) * (1 - sv) + (g[o + n] * (1 - su) + g[o + n + 1] * su) * sv;
  };
}

/** The floor while it is laid: for each texel its piece, which ramp it takes, and steps lighter or darker. x, y run from the room's middle, y toward the camera. */
class Lay {
  readonly id = new Int32Array(N * N);
  readonly ramp = new Uint8Array(N * N);
  readonly add = new Float32Array(N * N);
  i(x: number, y: number) { return (y + H) * N + x + H; }
  /** One texel: its piece (JOINT for a gap), its ramp and its step. */
  put(x: number, y: number, id: number, ramp = 0, add = 0) {
    if (x < -H || y < -H || x >= H || y >= H) return;
    const i = this.i(x, y); this.id[i] = id; this.ramp[i] = ramp; this.add[i] = add;
  }
  mark(x: number, y: number, v: number) { if (x >= -H && y >= -H && x < H && y < H) this.add[this.i(x, y)] += v; }
  /** Runs `f` over a box, clipped to the room's disc. */
  over(x0: number, y0: number, x1: number, y1: number, f: (x: number, y: number) => void) {
    for (let y = Math.max(-H, Math.floor(y0)); y <= Math.min(H - 1, y1); y++) {
      const w = Math.ceil(Math.sqrt(Math.max(0, H * H - y * y)));
      for (let x = Math.max(-w, Math.floor(x0)), e = Math.min(w, H - 1, x1); x <= e; x++) f(x, y);
    }
  }
  /** A round-headed bolt, lit from the top left. */
  bolt(x: number, y: number) {
    x = Math.round(x); y = Math.round(y);
    for (const [dx, dy, v] of [[0, 0, 1.7], [1, 0, 1], [0, 1, 0.6], [1, 1, -1.4], [0, 2, -1.6], [1, 2, -1.6], [2, 1, -1.6]]) this.mark(x + dx, y + dy, v);
  }
}

/** A gap `w` texels wide round a circle of radius `q`? */
const onRing = (r: number, q: number, w = 1.2) => Math.abs(r - q) < w;

const BUILD: Record<BossFloor, (L: Lay) => void> = {
  // Ramps: 0 iron, 1 ash.
  forgebed: (L) => {
    const D = 52, OCT = Math.SQRT1_2, oct = (x: number, y: number) => Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) * OCT);
    const RIB = 13, BED = 62, CHAIN = 92, OUT = 112, grit = noise(6, 5);
    L.over(-H, -H, H, H, (x, y) => {
      const o = oct(x, y), ax = Math.abs(x), ay = Math.abs(y);
      if (o > OUT) {
        const k = Math.min(ax, ay);
        if (k <= RIB) { // the ribs: long beams, a seam every 96 texels
          const run = Math.max(ax, ay) - OUT, side = ax > ay ? (x > 0 ? 1 : 2) : y > 0 ? 3 : 4;
          return L.put(x, y, k === RIB || run % 96 < 1 ? JOINT : 900 + side * 10 + Math.floor(run / 96), 0, k < 5 ? -0.8 : 0.55);
        }
        const u = x + y, v = x - y, i = Math.floor(u / D), j = Math.floor(v / D), h = hash(i + 40, j + 90);
        if (mod(u, D) === 0 || mod(v, D) === 0) return L.put(x, y, JOINT);
        // Some plates were patched in browner plate, a few have sunk; the rest are as laid.
        return L.put(x, y, 2000 + i * 64 + j, h < 0.1 ? 1 : 0, h < 0.1 ? -0.5 : h < 0.19 ? -0.9 : 0);
      }
      const seg = Math.floor(mod(Math.atan2(y, x) / TAU + 1 / 16, 1) * 8), cut = Math.min(Math.abs(Math.abs(x) - Math.abs(y) * 2.4142), Math.abs(Math.abs(y) - Math.abs(x) * 2.4142)) < 1.6;
      if (Math.abs(o - OUT) < 1.6 || Math.abs(o - CHAIN) < 1 || Math.abs(o - BED) < 1.6) return L.put(x, y, JOINT);
      if (o > CHAIN) return L.put(x, y, cut ? JOINT : 100 + seg, 0, 0.5);
      if (o > BED) { // the chain, cut into a dark band: flat links and links on edge by turns
        const a = Math.atan2(y, x) / TAU * 28, f = mod(a, 1) - 0.5, r = Math.hypot(x, y) / (o || 1), d = o - (CHAIN + BED) / 2, lx = f * TAU * 78 / 28 * r;
        const flat = mod(Math.floor(a), 2) === 0, e = Math.hypot(lx / 11.5, d / 8), hole = Math.hypot(lx / 6, d / 3.4);
        const link = flat ? e < 1 && hole > 1 : Math.abs(d) < 2.6;
        return L.put(x, y, link ? 200 + mod(Math.floor(a), 28) : 150, 0, link ? 0.8 : -1.5);
      }
      // The bed: one thick slab, worn bright in the middle by the work.
      L.put(x, y, 300, 0, 0.9 - (Math.hypot(x, y) / BED) * 0.9 + grit(x, y) * 0.8);
    });
    for (let s = 0; s < 8; s++) for (const t of [-0.62, 0, 0.62]) { // two bolts at each end and one in the middle of every frame plate
      const a = s * TAU / 8, q = 102, b = t * 46; L.bolt(Math.cos(a) * q - Math.sin(a) * b, Math.sin(a) * q + Math.cos(a) * b);
    }
    for (let d = OUT + 14; d < H; d += 32) for (const e of [-9, 8]) { L.bolt(d, e); L.bolt(-d, e); L.bolt(e, d); L.bolt(e, -d); }
    for (let j = -14; j <= 14; j++) for (let i = -14; i <= 14; i++) { // bolts where four plates meet
      const cx = (i + j) * D / 2, cy = (i - j) * D / 2;
      if (oct(cx, cy) < OUT + 16 || Math.min(Math.abs(cx), Math.abs(cy)) < RIB + 14 || Math.max(Math.abs(cx), Math.abs(cy)) > H - 14) continue;
      for (const [dx, dy] of [[-1, 9], [-1, -11], [9, -1], [-11, -1]]) L.bolt(cx + dx, cy + dy);
    }
    // Hammer dents in the bed: a shaded bowl with a lit lower lip, thickest in the middle.
    for (let k = 0; k < 34; k++) {
      const a = hash(k, 3) * TAU, q = hash(k, 7) ** 0.7 * 48, cx = Math.round(Math.cos(a) * q), cy = Math.round(Math.sin(a) * q), r = 2.5 + hash(k, 11) * 3;
      L.over(cx - 6, cy - 6, cx + 6, cy + 6, (x, y) => { const d = Math.hypot(x - cx, y - cy); if (d < r) L.mark(x, y, d < r - 1.3 ? -0.5 : x - cx + y - cy > 0 ? 0.9 : -1.3); });
    }
  },

  // Ramps: 0 iron, 1 ash, 2 dark cast iron.
  turntable: (L) => {
    const C = 52, TABLE = 104, TEETH = 26, turn = 0.5, ca = Math.cos(turn), sa = Math.sin(turn), grit = noise(4, 13);
    /** A track running along v, `u` across it: rails, sleepers and the bed between, or null off it. */
    const track = (u: number, v: number, key: number): [number, number, number] | null => {
      const a = Math.abs(u);
      if (a > 43) return null;
      if (a > 41) return [JOINT, 0, 0];
      if (a >= 25 && a <= 31) return a === 25 || a === 31 ? [JOINT, 0, 0] : [key, 0, a === 28 || a === 27 ? 1.5 : 0.7]; // the rail, its top worn bright
      if (a < 38 && mod(v, 24) < 10) return mod(v, 24) < 1 ? [JOINT, 0, 0] : [key + 1 + Math.floor(v / 24) + 40, 2, -0.7]; // cast-iron sleepers
      return [key + 90, 1, -1.7 + grit(u, v) * 2.2]; // ash ballast
    };
    /** Whether a texel is cut by tile (i, j)'s stamp: the cog or the bars of the map rooms' tiles (floors.ts). */
    const cut = (x: number, y: number) => {
      const i = Math.floor(x / C), j = Math.floor(y / C), h = hash(i + 20, j + 70), lx = mod(x, C) - 26, ly = mod(y, C) - 26, d = Math.hypot(lx, ly);
      if (h < 0.13) return d >= 7 && (d < 12 || (d < 16 && mod(Math.atan2(ly, lx) * 8 / TAU + 0.25, 1) < 0.5));
      if (h < 0.27) return Math.max(Math.abs(lx), Math.abs(ly)) < 15 && (h < 0.2 ? Math.abs(lx) % 10 < 4 : Math.abs(ly) % 10 < 4);
      return false;
    };
    L.over(-H, -H, H, H, (x, y) => {
      const r = Math.hypot(x, y), a = Math.atan2(y, x);
      if (r > TABLE + 18) {
        // The main track, back to front; a siding off to the left.
        const t = track(x, y, 1000) ?? (x < 0 ? track(y, x, 1400) : null);
        if (t) return L.put(x, y, t[0], t[1], t[2]);
        const i = Math.floor(x / C), j = Math.floor(y / C), h = hash(i + 7, j + 31);
        if (mod(x, C) === 0 || mod(y, C) === 0) return L.put(x, y, JOINT);
        return L.put(x, y, 3000 + i * 32 + j, h > 0.93 ? 2 : 0, (h > 0.93 ? -0.6 : 0) + (cut(x, y) ? (cut(x - 1, y - 1) ? -0.6 : -1.4) : cut(x - 1, y - 1) ? 0.7 : 0));
      }
      if (r > TABLE + 15) return L.put(x, y, 10 + Math.floor((a / TAU + 0.5) * 20), 1, -0.5); // the pit's kerb
      const tooth = mod((a - turn) / TAU * TEETH, 1), lip = TABLE + (tooth > 0.12 && tooth < 0.62 ? 10 : 0);
      if (r > lip) return L.put(x, y, 40, 1, -2.4); // the pit
      if (r > TABLE - 12) return L.put(x, y, r < TABLE - 10.8 ? JOINT : 50, 0, 0.7); // the cog's rim
      const u = Math.round(x * ca + y * sa), v = Math.round(-x * sa + y * ca);
      if (r < 17) return L.put(x, y, r > 15.4 ? JOINT : 60, 0, r > 8 ? 0.8 : -0.9); // the pivot
      const t = track(u, v, 1200);
      if (t) return L.put(x, y, t[1] === 1 ? 70 : t[0], t[1] === 1 ? 0 : t[1], t[1] === 1 ? -0.9 : t[2]);
      // The deck either side: plates across, with a raised tread.
      const p = Math.floor(v / 34), q = Math.abs(u) - 43;
      L.put(x, y, mod(v, 34) === 0 ? JOINT : 80 + p * 2 + (u > 0 ? 1 : 0), 0, mod(u + v, 8) === 0 && q > 4 ? 0.8 : mod(u + v, 8) === 1 && q > 4 ? -0.8 : 0.1);
    });
    for (let k = 0; k < TEETH; k++) { const a = turn + (k + 0.37) / TEETH * TAU; L.bolt(Math.cos(a) * 98, Math.sin(a) * 98); }
    for (let k = 0; k < 6; k++) { const a = turn + k / 6 * TAU; L.bolt(Math.cos(a) * 11, Math.sin(a) * 11); }
  },

  // Ramps: 0 dark rust brick, 1 slag, 2 ash.
  moulds: (L) => {
    const W = 13, wob = noise(24, 3), fine = noise(7, 9), crust = noise(13, 21);
    // A casting bed: a runner from the pot at the back, two headers across the room off it, and a comb of ingot moulds
    // hanging from each. (A basin with three arms was tried first and read as a stick figure.)
    const runs: [number, number, number, number][] = [[34, -H, 34, -104], [-142, -104, 176, -104], [176, -104, 176, 74], [-84, 74, 176, 74]], GUT = 8, LIP = 8;
    const MW = 11, ML = 74, combs: [number, number, number][] = [[-142, -104, 9], [-84, 74, 7]], STEP = 36; // left end, its header, how many moulds
    // Where a pour ran over: middle, reach, stretch. No two alike.
    const spills: [number, number, number, number, number][] = [[72, -196, 36, 1.5, 0.8], [-178, -78, 32, 1.1, 1.4], [150, 196, 30, 1.9, 0.75], [-150, 142, 25, 0.9, 1.5]];
    const seg = (x: number, y: number, [ax, ay, bx, by]: number[]) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); return Math.max(Math.abs(x - ax - dx * t), Math.abs(y - ay - dy * t)); };
    /** Cooled slag: near black, wrinkled, here and there a dull red seam; never bright. */
    const slag = (x: number, y: number, key: number) => { const c = Math.abs(crust(x, y) + fine(x, y) * 0.35); L.put(x, y, key, 1, c < 0.018 ? 1.6 : 0.2 + fine(x, y) * 1.6 + crust(x, y)); };
    L.over(-H, -H, H, H, (x, y) => {
      // Herringbone brick, as the map rooms', but no two bricks fired alike.
      let i = Math.floor(x / W), j = Math.floor(y / W);
      const m = mod(i - j, 4), flat = m < 2;
      if (m === 1) i--; else if (m === 3) j--;
      const h = hash(i + 99, j + (flat ? 7 : 1007));
      L.put(x, y, x === i * W || y === j * W ? JOINT : (flat ? 10000 : 50000) + (j + 40) * 100 + i + 40, 0, h < 0.09 ? -1.1 : h > 0.93 ? 0.7 : 0);
    });
    spills.forEach(([cx, cy, q, sx, sy], k) => L.over(cx - (q + 19) * sx, cy - (q + 19) * sy, cx + (q + 19) * sx, cy + (q + 19) * sy, (x, y) => {
      const edge = Math.hypot((x - cx) / sx, (y - cy) / sy) - q + wob(x, y) * 30 + fine(x, y) * 7;
      if (edge < 0) { if (edge > -1.4) L.put(x, y, 700 + k, 1, 2.2); else slag(x, y, 700 + k); }
    }));
    const inRun = (x: number, y: number) => { let d = 1e9; for (const r of runs) d = Math.min(d, seg(x, y, r)); return d; };
    // The runner and headers: cooled slag between ash-stone lips.
    for (const q of runs) L.over(q[0] - 17, q[1] - 17, q[2] + 17, q[3] + 17, (x, y) => {
      const d = inRun(x, y);
      if (d <= GUT) return slag(x, y, 690);
      if (d > GUT + LIP) return;
      if (d >= GUT + LIP || d <= GUT + 1) return L.put(x, y, JOINT);
      const across = runs.some((r) => r[1] === r[3] && Math.abs(y - r[1]) <= GUT + LIP && x >= r[0] - GUT && x <= r[2] + GUT), v = across ? x : y;
      L.put(x, y, mod(v, 27) === 0 ? JOINT : 800 + (across ? 0 : 100) + Math.floor(v / 27) + 40 + (Math.abs(across ? y : x) > 90 ? 200 : 0), 2, -0.5);
    });
    // The moulds: sunk in the brick, most with a cold ingot in them, some lifted out, one snapped.
    combs.forEach(([x0, y0, n], c) => {
      for (let k = 0; k < n; k++) {
        const cx = x0 + 8 + k * STEP, top = y0 + GUT, h = hash(k + c * 20, 41), len = ML - Math.round(hash(k, c + 50) * 8);
        if (cx > 170) continue;
        L.over(cx - MW - 3, top + 1, cx + MW + 3, top + len + 3, (x, y) => {
          const dx = Math.abs(x - cx), ly = y - top;
          if (dx > MW || ly > len) return L.put(x, y, dx === MW + 3 || ly === len + 3 ? JOINT : 1300 + c * 20 + k, 2, -1.3); // the mould's edge
          const gone = h < 0.3, snap = h > 0.86 && Math.abs(ly - len * 0.55 - (x - cx) * 0.4) < 3;
          if (dx >= MW - 1 || ly < 9 || ly > len - 2 || gone || snap) return L.put(x, y, 1400 + c * 20 + k, 1, ly < 9 ? 0 : -1.2 + fine(x, y));
          L.put(x, y, 1500 + c * 20 + k, 1, 2.1 + crust(x, y) * 1.4);
        });
      }
    });
  },

  // Ramps: 0 sand, 1 ash (clay read as a red danger ring), 2 aged iron, 3 gold (only its dark steps).
  vaultdoor: (L) => {
    const C = 104, B = 18, FRAME = 152, DOOR = 128, INNER = 78;
    L.over(-H, -H, H, H, (x, y) => {
      const r = Math.hypot(x, y), a = Math.atan2(y, x);
      if (r > FRAME) { // the map rooms' framed squares, set so four meet under the door
        const sx = x + 9, sy = y + 9, i = Math.floor(sx / C), j = Math.floor(sy / C), lx = mod(sx, C), ly = mod(sy, C), k = (i + 8) * 32 + j + 8, h = hash(i + 5, j + 55);
        if (lx === 0 || ly === 0 || lx === B || ly === B) return L.put(x, y, JOINT);
        if (lx < B && ly < B) { const d = Math.abs(lx - 9) + Math.abs(ly - 9); return L.put(x, y, 4000 + k, 0, -0.4 + (d < 6 ? (lx + ly < 18 ? 1 : 0.2) : d === 6 ? -1.4 : -0.6)); }
        if (lx < B) return L.put(x, y, ly === 61 ? JOINT : 6000 + k * 2 + (ly > 61 ? 1 : 0), 0, -1.1);
        if (ly < B) return L.put(x, y, lx === 61 ? JOINT : 8000 + k * 2 + (lx > 61 ? 1 : 0), 0, -1.1);
        const e = Math.min(lx - B, ly - B, C - lx, C - ly);
        return L.put(x, y, 2000 + k, 0, (e === 8 ? -1.5 : e === 9 ? 0.6 : 0) + (h < 0.2 ? -0.7 : 0));
      }
      const bolt = mod(a / TAU * 10 + 0.25, 1), across = Math.abs(bolt - 0.5) * TAU / 10 * r; // ten bolts, shot out into the frame
      if (r > INNER && r < FRAME - 8 && across < 9) {
        if (across > 7.6 || r > FRAME - 9.4) return L.put(x, y, JOINT);
        return L.put(x, y, 100 + Math.floor(a / TAU * 10 + 10.25), 2, across < 2.5 ? 1.5 : 0.5);
      }
      if (onRing(r, FRAME, 1.6) || onRing(r, DOOR, 2.4) || onRing(r, INNER, 1.4)) return L.put(x, y, JOINT);
      if (r > DOOR) { const q = a / TAU * 20 + 0.5; return L.put(x, y, mod(q, 1) < 0.022 ? JOINT : 200 + Math.floor(q + 20), 1, 0.2); } // stone frame
      if (r > INNER) return L.put(x, y, 300, 2, r > DOOR - 9 ? 0.4 : -0.9); // the well the bolts slide in
      if (r > INNER - 8) return L.put(x, y, 301, 3, 0.4);
      if (onRing(r, INNER - 8.6, 0.8)) return L.put(x, y, JOINT);
      // The wheel on the door's face: five spokes and a hub, dull brass, resting where the last hand left it.
      const s = mod((a + 0.4) / TAU * 5, 1), w = Math.abs(s - 0.5) * TAU / 5 * r;
      if (r < 13) return L.put(x, y, r > 11.4 ? JOINT : 310, 3, r < 5 ? -0.8 : 0.5);
      if ((r > 44 && r < 53) || (r < 60 && w < 4.2)) return L.put(x, y, 311, 3, r > 53 ? 0.6 : 0.2);
      L.put(x, y, 312, 2, -0.1);
    });
    for (let k = 0; k < 20; k++) { const a = (k + 0.0) / 20 * TAU; if (mod(k / 2 + 0.25, 1) < 0.5) L.bolt(Math.cos(a + 0.16) * 119, Math.sin(a + 0.16) * 119); }
    // The wheel throws a shadow on the door.
    const wheel = (x: number, y: number) => L.id[L.i(x, y)] === 311 || L.id[L.i(x, y)] === 310;
    L.over(-66, -66, 66, 66, (x, y) => { if (!wheel(x, y) && (wheel(x - 2, y - 2) || wheel(x - 1, y - 1))) L.mark(x, y, -1.3); });
    // Dropped coins: thick by the hoard at the back, a few on the way in. Each a lit disc over its own shadow.
    for (let k = 0; k < 150; k++) {
      const back = k < 105, a = back ? -Math.PI / 2 + (hash(k, 1) - 0.5) * 2.1 : hash(k, 1) * TAU, q = back ? 330 - hash(k, 2) ** 1.6 * 150 : 165 + hash(k, 2) * 165;
      const cx = Math.round(Math.cos(a) * q), cy = Math.round(Math.sin(a) * q);
      for (let y = -2; y <= 3; y++) for (let x = -3; x <= 3; x++) {
        const d = Math.hypot(x * 0.8, y * 1.15), sh = Math.hypot((x - 1) * 0.8, (y - 1) * 1.15);
        if (d < 2.3) L.put(cx + x, cy + y, 20000 + k, 3, x + y < -1 ? 0.8 : -0.1); else if (sh < 2.4) L.mark(cx + x, cy + y, -1.6);
      }
    }
  },

  // Ramps: 0 soot, 1 ash, 2 iron.
  grate: (L) => {
    const RING = 16, GRATE = 62, KERB = 80, BAND = 224, drift = noise(40, 17), grit = noise(5, 19);
    L.over(-H, -H, H, H, (x, y) => {
      const r = Math.hypot(x, y), a = Math.atan2(y, x), t = a / TAU + 0.5;
      const ring = (q0: number, w: number, n: number, key: number, ramp: number, add: number) => {
        const f = t * n, ly = r - q0, lx = mod(f, 1) * TAU * r / n, lw = TAU * r / n;
        const ex = Math.min(lx - 1, lw - 1 - lx), ey = Math.min(ly - 1, w - 1 - ly);
        L.put(x, y, ex < 0 || ey < 0 || ex + ey < 2.5 ? JOINT : key + mod(Math.floor(f), n), ramp, add);
      };
      if (r > KERB) {
        // Soot swept round by the draught, in three long arms winding in to the grate.
        const arm = Math.sin(a * 3 + Math.log(r) * 5.2 + drift(x, y) * 3.4), sweep = arm * 1.05 + (arm > 0.55 ? grit(x, y) * 1.4 : 0);
        if (r > BAND && r < BAND + 18) return ring(BAND, 18, 44, 90000, 1, -0.5 + sweep * 0.4);
        const j = Math.floor((r > BAND ? r - BAND - 18 : r - KERB) / RING), q0 = (r > BAND ? BAND + 18 : KERB) + j * RING;
        return ring(q0, RING, Math.round(TAU * (q0 + 8) / 19), 1000 + (r > BAND ? 40 + j : j) * 200, 0, sweep);
      }
      if (r > GRATE) return ring(GRATE, KERB - GRATE, 20, 500, 1, 0);
      // The grate: straight bars over the dark, two cross ribs. (Slots cut in rings read as a target.)
      const b = GRATE - 7, u = Math.round(x * 0.966 + y * 0.259), v = Math.round(y * 0.966 - x * 0.259);
      if (onRing(r, b, 0.9)) return L.put(x, y, JOINT);
      if (r > b) return L.put(x, y, 400, 2, 0.6);
      if (Math.abs(Math.abs(v) - 19) < 4) return L.put(x, y, 401, 2, 0.7);
      L.put(x, y, mod(u, 12) < 6 ? 410 + Math.floor(u / 12) + 6 : JOINT, 2, 0.2);
    });
    for (let k = 0; k < 12; k++) { const a = 0.26 + (k + 0.5) / 12 * TAU; L.bolt(Math.cos(a) * 58.5, Math.sin(a) * 58.5); }
  },
};

/** Each floor's ramps in the order BUILD numbers them, with the step its middle sits on. */
export type BossFloorRamps = { steps: string[]; base: number }[];

/** Paints a floor: RGBA texels, BOSS_FLOOR_PX square, the room's middle at its middle, top row at the back of the room. */
export function paintBossFloor(name: BossFloor, ramps: BossFloorRamps, dith: (v: number, x: number, y: number) => number): Uint8ClampedArray<ArrayBuffer> {
  const L = new Lay(); BUILD[name](L);
  const out = new Uint8ClampedArray(N * N * 4), px32 = new Uint32Array(out.buffer), { id, ramp, add } = L;
  // Each step as one packed RGBA texel (little-endian, as every phone is).
  const rgb = ramps.map((q) => q.steps.map((s) => { const v = parseInt(s.slice(1), 16); return (255 << 24) | ((v & 255) << 16) | (v & 0xff00) | (v >> 16); }));
  // Wear: broad tides over the whole room, patches, and grit.
  const broad = noise(116, 23), wear = noise(29, 27), fine = noise(8, 31), R2 = (H - 2) * (H - 2);
  let last = JOINT, level = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const px = x - H, py = y - H;
    if (px * px + py * py > R2) continue; // off the disc
    const i = y * N + x, k = id[i], q = ramps[ramp[i]], c = rgb[ramp[i]];
    let s: number;
    if (k === JOINT) s = Math.max(0, q.base - 3);
    else {
      if (k !== last) { last = k; level = (hash(k, 77) - 0.5) * 0.8; }
      let v = q.base + 0.25 + level + broad(px, py) * 1.3 + wear(px, py) * 1.0 + fine(px, py) * 0.5 + add[i];
      if (id[i - 1] !== k || id[i - N] !== k) v += 0.9;
      if (id[i + 1] !== k || id[i + N] !== k) v -= 1.1;
      s = dith(v, x, y);
    }
    px32[i] = c[s < 0 ? 0 : s >= c.length ? c.length - 1 : s];
  }
  return out;
}
