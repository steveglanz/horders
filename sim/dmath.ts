/**
 * Deterministic maths for the sim (Quick Delve server check).
 *
 * The ES spec lets every engine pick its own Math.sin, cos, atan2, hypot, exp, pow... ("implementation-approximated"),
 * and they really do differ: V8 versions alone disagree on sin/cos in the last bit, and JavaScriptCore (every iPhone
 * browser) uses its own libm. A last-bit change grows into a different fight within seconds, so a run played on a phone
 * would not replay to the same result on the server. These functions use only + - * / and Math.sqrt (which IEEE 754
 * fixes exactly), so they give the same bits on every engine.
 *
 * Ports of FreeBSD msun / Sun fdlibm (k_sin.c, k_cos.c, e_rem_pio2.c, s_atan.c, e_atan2.c, e_acos.c, e_exp.c, e_log.c):
 *   Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
 *   Developed at SunPro, a Sun Microsystems, Inc. business.
 *   Permission to use, copy, modify, and distribute this software is freely granted, provided that this notice
 *   is preserved.
 * dhypot follows V8's Math.hypot (Kahan-compensated sum, scaled by the largest value).
 *
 * Rule: code under sim/ calls these, never the Math functions above (tests/dmath.test.ts greps for it).
 * Math.sqrt, abs, min, max, floor, ceil, round, sign, imul and trunc are exact everywhere and stay as they are.
 */

const buf = new DataView(new ArrayBuffer(8));
function hi(x: number): number {
  buf.setFloat64(0, x);
  return buf.getInt32(0);
}
function lo(x: number): number {
  buf.setFloat64(0, x);
  return buf.getInt32(4);
}
function fromWords(h: number, l: number): number {
  buf.setInt32(0, h);
  buf.setInt32(4, l);
  return buf.getFloat64(0);
}

// ---- sin / cos ----

const S1 = -1.66666666666666324348e-1, S2 = 8.33333333332248946124e-3, S3 = -1.98412698298579493134e-4,
  S4 = 2.75573137070700676789e-6, S5 = -2.50507602534068634195e-8, S6 = 1.58969099521155010221e-10;
function ksin(x: number, y: number, iy: number): number {
  const z = x * x, w = z * z;
  const r = S2 + z * (S3 + z * S4) + z * w * (S5 + z * S6);
  const v = z * x;
  if (iy === 0) return x + v * (S1 + z * r);
  return x - ((z * (0.5 * y - v * r) - y) - v * S1);
}

const C1 = 4.16666666666666019037e-2, C2 = -1.38888888888741095749e-3, C3 = 2.48015872894767294178e-5,
  C4 = -2.75573143513906633035e-7, C5 = 2.08757232129817482790e-9, C6 = -1.13596475577881948265e-11;
function kcos(x: number, y: number): number {
  const z = x * x, w = z * z;
  const r = z * (C1 + z * (C2 + z * C3)) + w * w * (C4 + z * (C5 + z * C6));
  const hz = 0.5 * z;
  const ww = 1 - hz;
  return ww + (((1 - ww) - hz) + (z * r - x * y));
}

const INVPIO2 = 6.36619772367581382433e-1, PIO2_1 = 1.57079632673412561417, PIO2_1T = 6.07710050650619224932e-11,
  PIO2_2 = 6.07710050630396597660e-11, PIO2_2T = 2.02226624879595063154e-21, PIO2_3 = 2.02226624871116645580e-21,
  PIO2_3T = 8.47842766036889956997e-32, TOINT = 6755399441055744; // 1.5 * 2^52
const red = [0, 0];
/**
 * x reduced to red[0] + red[1] in [-pi/4, pi/4], returns n (x = n * pi/2 + r). Cody-Waite with three parts of pi/2
 * (FreeBSD's medium path): accurate to about 2^20 * pi/2. Past that it loses accuracy but stays deterministic, which is
 * what the sim needs (its angles never get that big).
 */
function remPio2(x: number): number {
  const fn = (x * INVPIO2 + TOINT) - TOINT;
  const n = fn | 0;
  let r = x - fn * PIO2_1;
  let w = fn * PIO2_1T;
  const j = (hi(x) >> 20) & 0x7ff;
  let y0 = r - w;
  let i = j - ((hi(y0) >> 20) & 0x7ff);
  if (i > 16) {
    let t = r;
    w = fn * PIO2_2;
    r = t - w;
    w = fn * PIO2_2T - ((t - r) - w);
    y0 = r - w;
    i = j - ((hi(y0) >> 20) & 0x7ff);
    if (i > 49) {
      t = r;
      w = fn * PIO2_3;
      r = t - w;
      w = fn * PIO2_3T - ((t - r) - w);
      y0 = r - w;
    }
  }
  red[0] = y0;
  red[1] = (r - y0) - w;
  return n;
}

export function dsin(x: number): number {
  const ix = hi(x) & 0x7fffffff;
  if (ix <= 0x3fe921fb) { // |x| ~<= pi/4
    if (ix < 0x3e500000) return x; // |x| < 2^-26
    return ksin(x, 0, 0);
  }
  if (ix >= 0x7ff00000) return NaN;
  const n = remPio2(x);
  switch (n & 3) {
    case 0: return ksin(red[0], red[1], 1);
    case 1: return kcos(red[0], red[1]);
    case 2: return -ksin(red[0], red[1], 1);
    default: return -kcos(red[0], red[1]);
  }
}

export function dcos(x: number): number {
  const ix = hi(x) & 0x7fffffff;
  if (ix <= 0x3fe921fb) {
    if (ix < 0x3e46a09e) return 1; // |x| < 2^-27 * sqrt(2)
    return kcos(x, 0);
  }
  if (ix >= 0x7ff00000) return NaN;
  const n = remPio2(x);
  switch (n & 3) {
    case 0: return kcos(red[0], red[1]);
    case 1: return -ksin(red[0], red[1], 1);
    case 2: return -kcos(red[0], red[1]);
    default: return ksin(red[0], red[1], 1);
  }
}

// ---- atan / atan2 / acos ----

const ATANHI = [4.63647609000806093515e-1, 7.85398163397448278999e-1, 9.82793723247329054082e-1, 1.57079632679489655800];
const ATANLO = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
const AT = [
  3.33333333333329318027e-1, -1.99999999998764832476e-1, 1.42857142725034663711e-1, -1.11111104054623557880e-1,
  9.09088713343650656196e-2, -7.69187620504482999495e-2, 6.66107313738753120669e-2, -5.83357013379057348645e-2,
  4.97687799461593236017e-2, -3.65315727442169155270e-2, 1.62858201153657823623e-2,
];

export function datan(x: number): number {
  const hx = hi(x);
  const ix = hx & 0x7fffffff;
  if (ix >= 0x44100000) { // |x| >= 2^66
    if (x !== x) return x;
    return hx > 0 ? ATANHI[3] + ATANLO[3] : -ATANHI[3] - ATANLO[3];
  }
  let id: number;
  if (ix < 0x3fdc0000) { // |x| < 0.4375
    if (ix < 0x3e400000) return x; // |x| < 2^-27
    id = -1;
  } else {
    x = Math.abs(x);
    if (ix < 0x3ff30000) { // |x| < 1.1875
      if (ix < 0x3fe60000) { id = 0; x = (2 * x - 1) / (2 + x); } // 7/16 <= |x| < 11/16
      else { id = 1; x = (x - 1) / (x + 1); }
    } else if (ix < 0x40038000) { id = 2; x = (x - 1.5) / (1 + 1.5 * x); } // |x| < 2.4375
    else { id = 3; x = -1 / x; }
  }
  const z = x * x, w = z * z;
  const s1 = z * (AT[0] + w * (AT[2] + w * (AT[4] + w * (AT[6] + w * (AT[8] + w * AT[10])))));
  const s2 = w * (AT[1] + w * (AT[3] + w * (AT[5] + w * (AT[7] + w * AT[9]))));
  if (id < 0) return x - x * (s1 + s2);
  const r = ATANHI[id] - ((x * (s1 + s2) - ATANLO[id]) - x);
  return hx < 0 ? -r : r;
}

const PI = 3.1415926535897931160, PI_O_2 = 1.5707963267948965580, PI_O_4 = 7.8539816339744827900e-1,
  PI_LO = 1.2246467991473531772e-16;

export function datan2(y: number, x: number): number {
  if (x !== x || y !== y) return NaN;
  if (x === 1) return datan(y);
  const hx = hi(x), hy = hi(y);
  const ix = hx & 0x7fffffff, iy = hy & 0x7fffffff;
  let m = ((hy >> 31) & 1) | ((hx >> 30) & 2); // 2 * sign(x) + sign(y)
  if (y === 0) {
    if (m === 0 || m === 1) return y;
    return m === 2 ? PI : -PI;
  }
  if (x === 0) return hy < 0 ? -PI_O_2 : PI_O_2;
  if (ix === 0x7ff00000) {
    if (iy === 0x7ff00000) return [PI_O_4, -PI_O_4, 3 * PI_O_4, -3 * PI_O_4][m];
    return [0, -0, PI, -PI][m];
  }
  if (iy === 0x7ff00000) return hy < 0 ? -PI_O_2 : PI_O_2;
  const k = (iy - ix) >> 20;
  let z: number;
  if (k > 60) { z = PI_O_2 + 0.5 * PI_LO; m &= 1; }
  else if (hx < 0 && k < -60) z = 0;
  else z = datan(Math.abs(y / x));
  switch (m) {
    case 0: return z;
    case 1: return -z;
    case 2: return PI - (z - PI_LO);
    default: return (z - PI_LO) - PI;
  }
}

const PIO2_HI = 1.57079632679489655800, PIO2_LO = 6.12323399573676603587e-17,
  PS0 = 1.66666666666666657415e-1, PS1 = -3.25565818622400915405e-1, PS2 = 2.01212532134862925881e-1,
  PS3 = -4.00555345006794114027e-2, PS4 = 7.91534994289814532176e-4, PS5 = 3.47933107596021167570e-5,
  QS1 = -2.40339491173441421878, QS2 = 2.02094576023350569471, QS3 = -6.88283971605453293030e-1,
  QS4 = 7.70381505559019352791e-2;
function acosR(z: number): number {
  const p = z * (PS0 + z * (PS1 + z * (PS2 + z * (PS3 + z * (PS4 + z * PS5)))));
  const q = 1 + z * (QS1 + z * (QS2 + z * (QS3 + z * QS4)));
  return p / q;
}

export function dacos(x: number): number {
  const hx = hi(x);
  const ix = hx & 0x7fffffff;
  if (ix >= 0x3ff00000) { // |x| >= 1
    if (x === 1) return 0;
    if (x === -1) return PI + 2 * PIO2_LO;
    return NaN;
  }
  if (ix < 0x3fe00000) { // |x| < 0.5
    if (ix <= 0x3c600000) return PIO2_HI + PIO2_LO;
    return PIO2_HI - (x - (PIO2_LO - x * acosR(x * x)));
  }
  if (hx < 0) {
    const z = (1 + x) * 0.5;
    const s = Math.sqrt(z);
    const w = acosR(z) * s - PIO2_LO;
    return PI - 2 * (s + w);
  }
  const z = (1 - x) * 0.5;
  const s = Math.sqrt(z);
  const df = fromWords(hi(s), 0);
  const c = (z - df * df) / (s + df);
  const w = acosR(z) * s + c;
  return 2 * (df + w);
}

// ---- exp / log / pow ----

const O_THRESHOLD = 7.09782712893383973096e2, U_THRESHOLD = -7.45133219101941108420e2,
  LN2HI = 6.93147180369123816490e-1, LN2LO = 1.90821492927058770002e-10, INVLN2 = 1.44269504088896338700,
  P1 = 1.66666666666666019037e-1, P2 = -2.77777777770155933842e-3, P3 = 6.61375632143793436117e-5,
  P4 = -1.65339022054652515390e-6, P5 = 4.13813679705723846039e-8;

/** 2^k, exactly (k a whole number). */
function pow2(k: number): number {
  if (k > 1023) return pow2(1023) * pow2(k - 1023);
  if (k < -1022) return pow2(-1022) * pow2(k + 1022);
  return fromWords((k + 1023) << 20, 0);
}

export function dexp(x: number): number {
  if (x !== x) return x;
  if (x > O_THRESHOLD) return Infinity;
  if (x < U_THRESHOLD) return 0;
  const hx = hi(x) & 0x7fffffff;
  const neg = x < 0;
  let k = 0, h = 0, l = 0;
  if (hx > 0x3fd62e42) { // |x| > 0.5 ln2
    if (hx < 0x3ff0a2b2) { // |x| < 1.5 ln2
      h = neg ? x + LN2HI : x - LN2HI;
      l = neg ? -LN2LO : LN2LO;
      k = neg ? -1 : 1;
    } else {
      k = (INVLN2 * x + (neg ? -0.5 : 0.5)) | 0;
      h = x - k * LN2HI;
      l = k * LN2LO;
    }
    x = h - l;
  } else if (hx < 0x3e300000) { // |x| < 2^-28
    return 1 + x;
  }
  const t = x * x;
  const c = x - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
  if (k === 0) return 1 - ((x * c) / (c - 2) - x);
  const y = 1 - ((l - (x * c) / (2 - c)) - h);
  return y * pow2(k);
}

const LG1 = 6.666666666666735130e-1, LG2 = 3.999999999940941908e-1, LG3 = 2.857142874366239149e-1,
  LG4 = 2.222219843214978396e-1, LG5 = 1.818357216161805012e-1, LG6 = 1.531383769920937332e-1,
  LG7 = 1.479819860511658591e-1, TWO54 = 1.80143985094819840000e16;

export function dlog(x: number): number {
  let hx = hi(x);
  const lx = lo(x);
  let k = 0;
  if (hx < 0x00100000) { // x < 2^-1022
    if (((hx & 0x7fffffff) | lx) === 0) return -Infinity;
    if (hx < 0) return NaN;
    k -= 54;
    x *= TWO54;
    hx = hi(x);
  }
  if (hx >= 0x7ff00000) return x + x;
  k += (hx >> 20) - 1023;
  hx &= 0x000fffff;
  const i0 = (hx + 0x95f64) & 0x100000;
  x = fromWords(hx | (i0 ^ 0x3ff00000), lo(x)); // x or x/2, in [sqrt(2)/2, sqrt(2)]
  k += i0 >> 20;
  const f = x - 1;
  const dk = k;
  if ((0x000fffff & (2 + hx)) < 3) { // -2^-20 <= f < 2^-20
    if (f === 0) return k === 0 ? 0 : dk * LN2HI + dk * LN2LO;
    const R = f * f * (0.5 - 0.33333333333333333 * f);
    return k === 0 ? f - R : dk * LN2HI - ((R - dk * LN2LO) - f);
  }
  const s = f / (2 + f);
  const z = s * s;
  let i = hx - 0x6147a;
  const w = z * z;
  const j = 0x6b851 - hx;
  const t1 = w * (LG2 + w * (LG4 + w * LG6));
  const t2 = z * (LG1 + w * (LG3 + w * (LG5 + w * LG7)));
  i |= j;
  const R = t2 + t1;
  if (i > 0) {
    const hfsq = 0.5 * f * f;
    return k === 0 ? f - (hfsq - s * (hfsq + R)) : dk * LN2HI - ((hfsq - (s * (hfsq + R) + dk * LN2LO)) - f);
  }
  return k === 0 ? f - s * (f - R) : dk * LN2HI - ((s * (f - R) - dk * LN2LO) - f);
}

/** x^y. A whole y is repeated squaring (exact steps); any other y is exp(y log x), for x > 0. */
export function dpow(x: number, y: number): number {
  if (y === 0) return 1;
  if (Number.isInteger(y) && Math.abs(y) <= 1 << 30) {
    let n = Math.abs(y), b = x, r = 1;
    while (n > 0) {
      if (n & 1) r *= b;
      n = Math.floor(n / 2);
      if (n > 0) b *= b;
    }
    return y < 0 ? 1 / r : r;
  }
  if (x === 0) return y > 0 ? 0 : Infinity;
  if (x < 0 || x !== x || y !== y) return NaN;
  return dexp(y * dlog(x));
}

// ---- hypot ----

/** V8's Math.hypot for two values: scaled by the larger, Kahan-compensated, then Math.sqrt (exact). */
export function dhypot(x: number, y: number): number {
  const ax = Math.abs(x), ay = Math.abs(y);
  if (ax === Infinity || ay === Infinity) return Infinity;
  if (ax !== ax || ay !== ay) return NaN;
  const max = ax > ay ? ax : ay;
  if (max === 0) return 0;
  let sum = 0, comp = 0;
  const a = ax / max;
  let summand = a * a - comp;
  let pre = sum + summand;
  comp = (pre - sum) - summand;
  sum = pre;
  const b = ay / max;
  summand = b * b - comp;
  pre = sum + summand;
  sum = pre;
  return Math.sqrt(sum) * max;
}

/** x squared. `x ** 2` is also engine-approximated by the spec, x * x is exact. */
export function sq(x: number): number {
  return x * x;
}
