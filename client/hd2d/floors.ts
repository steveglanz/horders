/**
 * A floor of its own for each place (batch 18 step 4, 23 Dec 2026). The audit found every place's rooms paved with the
 * Kiln's flagstones in other colours; with the colour gone, six places were one room. Each place now has its own way of
 * laying a floor, told apart by shape alone. The Kiln keeps the flagstones (kilnroom.ts paintFloor).
 *
 * A pattern only says which piece of the floor each texel belongs to, and what is cut, stamped or bolted on it; every
 * pattern is then shaded by the same hand (paintPattern): dark joints, a lit top-left edge, a shadowed bottom-right one,
 * dithered wear, all in the place's own ramp. All of it is one texture on the floor that was there: no extra draw.
 * Marks stay a step or two from the floor's middle, so red, gold and green fight marks still win.
 */

/** Texels per repeat, as the flagstones (kilnroom.ts FLOOR_REPEAT). */
export const FLOOR_PX = 208;
const S = FLOOR_PX;

export type FloorPattern = 'gutter' | 'octagon' | 'frost' | 'planks' | 'diamond' | 'columns' | 'stamped' | 'herringbone' | 'vault' | 'tread' | 'setts';

/** Marks a texel as joint, not part of any piece. */
const JOINT = -1;
interface Pattern {
  /** The piece each texel belongs to, or JOINT. */
  id: Int16Array;
  /** Steps lighter or darker at a texel (stamps, rivets, grain, slag), added before the dither. */
  add: Float32Array;
  /** Steps the joints sit from the floor's middle (default -3: near black). */
  joint?: number;
  /** How far a piece's own level strays from the middle (default 0.9). */
  vary?: number;
  /** How strong the lit and shadowed edges are (default 1). */
  bevel?: number;
}
const wrap = (v: number, n = S) => ((v % n) + n) % n;
const at = (x: number, y: number) => wrap(y) * S + wrap(x);
const rng = (seed: number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };

/** Fills a pattern from a rule: the piece at each texel, and its mark. */
function fill(piece: (x: number, y: number) => number, mark?: (x: number, y: number) => number): Pattern {
  const id = new Int16Array(S * S), add = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x; id[i] = piece(x, y); if (mark) add[i] = mark(x, y); }
  return { id, add };
}
/** A round-headed bolt: a lit texel or two over a dark lower edge. */
function bolt(p: Pattern, x: number, y: number) {
  p.add[at(x, y)] = 2; p.add[at(x + 1, y)] = 1.2; p.add[at(x, y + 1)] = 0.6;
  p.add[at(x + 1, y + 1)] = -1.6; p.add[at(x, y + 2)] = -1.8; p.add[at(x + 1, y + 2)] = -1.8; p.add[at(x + 2, y + 1)] = -1.8;
}
/** The nearest of `pts` (x, y pairs) to each texel, across the tile's edges; a joint where two are within `gap`. */
function cells(pts: [number, number][], gap: number): Pattern {
  return fill((x, y) => {
    let a = 1e9, b = 1e9, k = 0;
    for (let i = 0; i < pts.length; i++) {
      let dx = Math.abs(x + 0.5 - pts[i][0]), dy = Math.abs(y + 0.5 - pts[i][1]);
      if (dx > S / 2) dx = S - dx; if (dy > S / 2) dy = S - dy;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < a) { b = a; a = d; k = i; } else if (d < b) b = d;
    }
    return b - a < gap ? JOINT : k;
  });
}

const BUILD: Record<FloorPattern, () => Pattern> = {
  // The Drowned Foundry: long poured slabs, and a grated drain between every second course.
  gutter: () => {
    const y1 = [0, 45, 91], lay = (x: number, y: number) => {
      const j = Math.floor(y / 104), ly = y % 104;
      if (ly >= 91) { // the drain: a sunk channel under short iron bars
        const e = ly - 91;
        if (e === 0 || e === 12) return JOINT;
        return e === 1 || e === 11 || x % 8 < 4 ? 200 + j : JOINT;
      }
      const row = ly >= y1[1] ? 1 : 0, lx = wrap(x - (row ? 52 : 0) - j * 26, 104) + 104 * Math.floor(wrap(x - (row ? 52 : 0) - j * 26) / 104);
      return ly === y1[row] || lx % 104 === 0 ? JOINT : j * 8 + row * 4 + Math.floor(lx / 104);
    };
    return fill(lay);
  },
  // The Glarewell, an observatory: eight-sided tiles with a small dark square set at each corner.
  octagon: () => {
    const C = 52, K = 15, corner = (v: number) => { const m = v % C; return Math.min(m, C - m); };
    return fill((x, y) => {
      const d = corner(x) + corner(y);
      if (d === K) return JOINT;
      if (d < K) return 100 + (Math.round(y / C) % 4) * 4 + (Math.round(x / C) % 4);
      return x % C === 0 || y % C === 0 ? JOINT : Math.floor(y / C) * 4 + Math.floor(x / C);
    }, (x, y) => (corner(x) + corner(y) < K ? -1.3 : 0));
  },
  // The Coldmarrow: big broken slabs of frozen ground, the joints packed with pale rime instead of dark mortar.
  frost: () => {
    const r = rng(29), pts: [number, number][] = [];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) pts.push([(i + (j % 2) * 0.5 + 0.12 + r() * 0.76) * 52 % S, (j + 0.12 + r() * 0.76) * 52]);
    return { ...cells(pts, 2.6), joint: 0.9, vary: 1.3, bevel: 0.7 };
  },
  // The Wrackline: jetty planks running out to sea, butted end to end, two nails at each end.
  planks: () => {
    const W = 16, r = rng(41), ends: number[][] = [];
    for (let i = 0; i < S / W; i++) { const a = (r() * S) | 0; ends.push([a, wrap(a + 80 + ((r() * 48) | 0))]); }
    const p = fill((x, y) => {
      const i = Math.floor(x / W), [a, b] = ends[i];
      if (x % W === 0 || y === a || y === b) return JOINT;
      return i * 2 + (wrap(y - a) < wrap(b - a) ? 0 : 1);
    });
    ends.forEach((e, i) => {
      for (const y of e) for (const dy of [4, -5]) for (const dx of [4, 11]) { p.add[at(i * W + dx, y + dy)] = -2.4; p.add[at(i * W + dx, y + dy + 1)] = 0.9; }
      // Grain: long broken streaks down the plank.
      for (let k = 0; k < 9; k++) {
        const x = i * W + 2 + ((r() * (W - 4)) | 0), y0 = (r() * S) | 0, len = 14 + ((r() * 40) | 0), v = r() < 0.65 ? -0.9 : 0.7;
        for (let s = 0; s < len; s++) p.add[at(x, y0 + s)] += v;
      }
    });
    return p;
  },
  // The Hammerdeep: heavy iron plates laid cornerwise, a bolt in each corner.
  diamond: () => {
    const D = 52, p = fill((x, y) => {
      const u = x + y, v = wrap(x - y);
      return u % D === 0 || v % D === 0 ? JOINT : (Math.floor(u / D) % 4) * 4 + Math.floor(v / D);
    });
    for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) {
      const cx = i * D + (j % 2) * 26, cy = j * 26; // where four plates meet
      for (const [dx, dy] of [[-1, 9], [-1, -11], [9, -1], [-11, -1]]) bolt(p, cx + dx, cy + dy);
    }
    return { ...p, vary: 0.7 };
  },
  // The Ashvents: the six-sided tops of basalt columns.
  columns: () => {
    const pts: [number, number][] = [], r = rng(53);
    for (let j = 0; j < 6; j++) for (let i = 0; i < 5; i++) pts.push([((i + (j % 2) * 0.5 + 0.25) * S) / 5 + (r() - 0.5) * 5, ((j + 0.5) * S) / 6 + (r() - 0.5) * 5]);
    return { ...cells(pts, 1.5), vary: 1.6 };
  },
  // The Pressworks: square tiles, half of them stamped by the press, with a cog or a row of bars.
  // No crosses or arrows: a mark that looks like a sign gets read as one.
  stamped: () => {
    const C = 52, r = rng(61), kind = [0, 2, 1, 2, 2, 1, 2, 0, 1, 2, 0, 2, 2, 0, 2, 1], turn = Array.from({ length: 16 }, () => r() < 0.5);
    /** Whether a texel lies in tile k's stamp. */
    const cut = (x: number, y: number) => {
      const k = wrap(Math.floor(y / C), 4) * 4 + wrap(Math.floor(x / C), 4), lx = wrap(x, C) - 26, ly = wrap(y, C) - 26, d = Math.hypot(lx, ly);
      if (kind[k] === 0) return d >= 7 && (d < 12 || (d < 16 && wrap(Math.atan2(ly, lx) * 8 / (Math.PI * 2) + 0.25, 1) < 0.5)); // a cog
      if (kind[k] === 1) return Math.max(Math.abs(lx), Math.abs(ly)) < 15 && (turn[k] ? Math.abs(lx) % 10 < 4 : Math.abs(ly) % 10 < 4); // bars
      return false;
    };
    // Pressed in: the cut's upper lip in shadow, its lower lip lit.
    return fill((x, y) => (x % C === 0 || y % C === 0 ? JOINT : Math.floor(y / C) * 4 + Math.floor(x / C)),
      (x, y) => (cut(x, y) ? (cut(x - 1, y - 1) ? -0.7 : -1.6) : cut(x - 1, y - 1) ? 0.8 : 0));
  },
  // The Crucible: furnace brick in herringbone, with skins of spilled slag set over it.
  herringbone: () => {
    const W = 13, p = fill((x, y) => {
      let i = Math.floor(x / W), j = Math.floor(y / W);
      const m = wrap(i - j, 4), flat = m < 2;
      if (m === 1) i--; else if (m === 3) j--;
      i = wrap(i, 16); j = wrap(j, 16);
      const lx = wrap(x - i * W), ly = wrap(y - j * W);
      return lx === 0 || ly === 0 ? JOINT : (flat ? 0 : 256) + j * 16 + i;
    });
    return p;
  },
  // The Strongroom: wide squares framed by narrow borders, a stud where the borders cross.
  vault: () => {
    const C = 104, B = 18;
    const p = fill((x, y) => {
      const lx = x % C, ly = y % C, k = Math.floor(y / C) * 2 + Math.floor(x / C);
      if (lx === 0 || ly === 0 || lx === B || ly === B) return JOINT;
      if (lx < B && ly < B) return 10 + k;
      if (lx < B) return ly === 61 ? JOINT : 20 + k + (ly > 61 ? 4 : 0);
      if (ly < B) return lx === 61 ? JOINT : 30 + k + (lx > 61 ? 4 : 0);
      return k;
    }, (x, y) => {
      const lx = x % C, ly = y % C;
      if (lx < B && ly < B) { const d = Math.abs(lx - 9) + Math.abs(ly - 9); return d < 6 ? (lx + ly < 18 ? 1 : 0.2) : d === 6 ? -1.6 : -0.6; }
      if (lx < B || ly < B) return -0.9;
      // A line cut inside each square.
      const e = Math.min(lx - B, ly - B, C - lx, C - ly);
      return e === 8 ? -1.5 : e === 9 ? 0.6 : 0;
    });
    return { ...p, vary: 0.6 };
  },
  // The Smeltery: cast-iron plates with a raised tread, short bars leaning left and right by turns.
  tread: () => {
    const C = 104, T = 13;
    const bar = (x: number, y: number) => {
      const i = Math.floor(x / T), j = Math.floor(y / T), lx = wrap(x, T) - 6, ly = wrap(y, T) - 6, s = wrap(i + j, 2) ? 1 : -1;
      return Math.abs(lx + s * ly) <= 1 && Math.abs(lx - s * ly) <= 8;
    };
    const p = fill((x, y) => (x % C === 0 || y % C === 0 ? JOINT : Math.floor(y / C) * 2 + Math.floor(x / C)), (x, y) => {
      const lx = x % C, ly = y % C;
      if (Math.min(lx, ly, C - lx, C - ly) < 10) return 0; // a plain rim for the bolts
      return bar(x, y) ? 1.3 : bar(x - 1, y - 1) || bar(x, y - 1) ? -1.4 : 0;
    });
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) for (const e of [5, 36, 67, 98]) for (const f of [5, 98]) { bolt(p, i * C + e, j * C + f); bolt(p, i * C + f, j * C + e); }
    return { ...p, vary: 0.5 };
  },
  // The Flue: small worn setts, round-shouldered, with soot trodden into the joints.
  setts: () => {
    const H = 16, r = rng(83), rows = S / H, cuts: number[][] = [];
    for (let j = 0; j < rows; j++) { const c: number[] = []; for (let x = (r() * 12) | 0; x < S - 9; x += 14 + ((r() * 7) | 0)) c.push(x); cuts.push(c); }
    const p = fill((x, y) => {
      const j = Math.floor(y / H), ly = y % H, c = cuts[j]; let k = c.length - 1;
      for (let i = 0; i < c.length; i++) if (x >= c[i]) k = i;
      if (x < c[0]) k = c.length - 1;
      const w = wrap((k + 1 < c.length ? c[k + 1] : c[0]) - c[k]), lx = wrap(x - c[k]);
      // Rounded corners: the joint swells where four setts meet.
      const ex = Math.min(lx - 1, w - 1 - lx), ey = Math.min(ly - 1, H - 1 - ly);
      return ex < 0 || ey < 0 || ex + ey < 3 ? JOINT : j * 20 + k;
    });
    return { ...p, vary: 1.5 };
  },
};
const MADE = new Map<FloorPattern, Pattern>();

/** What the shared shading needs from kilnroom.ts: its ramp painter, dither and wear, so the floors match the walls. */
export interface FloorHand {
  set(x: number, y: number, step: number): void;
  dith(v: number, x: number, y: number): number;
  /** Wear, grit and soot at a texel, summed (x and y inside the tile). */
  wear(x: number, y: number): number;
  /** The broad part of the wear alone, about -0.5 to 0.5. */
  broad(x: number, y: number): number;
}

/** Shades a place's pattern round the ramp step `base`. */
export function paintPattern(name: FloorPattern, base: number, o: FloorHand): void {
  let p = MADE.get(name);
  if (!p) MADE.set(name, (p = BUILD[name]()));
  const { id, add, joint = -3, vary = 0.9, bevel = 1 } = p, r = rng(11), level: number[] = [];
  const slag = name === 'herringbone';
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, k = id[i], w = o.wear(x, y);
    // The Crucible's slag: where the broad wear runs high, a smooth skin hides the brick, its edge a lit lip.
    const sk = slag ? o.broad(x, y) : 0;
    if (sk > 0.17) { o.set(x, y, sk < 0.2 ? base + 1 : o.dith(base - 0.3 + (sk - 0.2) * 3, x, y)); continue; }
    if (k === JOINT) { o.set(x, y, joint < 0 ? Math.max(0, base + joint) : o.dith(base + joint + w * 0.6, x, y)); continue; }
    const lv = (level[k] ??= (r() - 0.5) * vary);
    let v = base + 0.25 + lv + w + add[i];
    if (id[at(x - 1, y)] !== k || id[at(x, y - 1)] !== k) v += 0.9 * bevel;
    if (id[at(x + 1, y)] !== k || id[at(x, y + 1)] !== k) v -= 1.1 * bevel;
    o.set(x, y, o.dith(v, x, y));
  }
}
