import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dacos, datan, datan2, dcos, dexp, dhypot, dlog, dpow, dsin } from '../sim/dmath';

// sim/dmath.ts: the sim must give the same bits on every JS engine, or the Quick Delve server check can't replay a
// phone's run. Engines may each pick their own Math.sin/cos/atan2/hypot/exp/pow (the spec leaves them approximate).
const BANNED = /\bMath\.(sin|cos|tan|asin|acos|atan|atan2|sinh|cosh|tanh|asinh|acosh|atanh|exp|expm1|log|log1p|log2|log10|pow|hypot|cbrt)\b|[^*/]\*\*[^*/]/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : [];
  });
}

describe('deterministic sim maths', () => {
  it('sim/ calls dmath, never the engine-dependent Math functions or **', () => {
    const bad: string[] = [];
    for (const f of files('sim')) {
      if (f.endsWith('dmath.ts')) continue;
      readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
        const code = line.replace(/\/\/.*$/, '');
        if (/^\s*\*/.test(code)) return; // doc comment lines
        if (BANNED.test(code)) bad.push(`${f}:${i + 1}: ${line.trim()}`);
      });
    }
    expect(bad).toEqual([]);
  });

  it('stays within a few units in the last place of Math', () => {
    let s = 7;
    const rnd = () => (s = (s * 1103515245 + 12345) >>> 0) / 4294967296;
    const near = (a: number, b: number) => Math.abs(a - b) <= 4e-16 * Math.max(1, Math.abs(b));
    for (let i = 0; i < 20000; i++) {
      const a = (rnd() - 0.5) * 4000, b = (rnd() - 0.5) * 4000, c = rnd() * 2 - 1;
      expect(near(dsin(a), Math.sin(a))).toBe(true);
      expect(near(dcos(a), Math.cos(a))).toBe(true);
      expect(near(datan(a / 100), Math.atan(a / 100))).toBe(true);
      expect(near(datan2(a, b), Math.atan2(a, b))).toBe(true);
      expect(near(dacos(c), Math.acos(c))).toBe(true);
      expect(near(dexp(a / 100), Math.exp(a / 100))).toBe(true);
      expect(near(dlog(Math.abs(a) + 1e-3), Math.log(Math.abs(a) + 1e-3))).toBe(true);
      expect(Math.abs(dhypot(a, b) - Math.hypot(a, b))).toBeLessThanOrEqual(1e-12);
      const x = 0.5 + rnd() * 1.5, n = Math.floor(rnd() * 30);
      expect(Math.abs(dpow(x, n) / Math.pow(x, n) - 1)).toBeLessThan(1e-14);
      expect(Math.abs(dpow(n + 1, 1.35) / Math.pow(n + 1, 1.35) - 1)).toBeLessThan(1e-14);
    }
  });

  it('handles the edge cases the sim can hit', () => {
    expect(datan2(0, -1)).toBe(Math.PI);
    expect(datan2(-0, -1)).toBe(-Math.PI);
    expect(datan2(0, 0)).toBe(0);
    expect(datan2(1, 0)).toBe(Math.PI / 2);
    expect(datan2(-1, 0)).toBe(-Math.PI / 2);
    expect(dsin(0)).toBe(0);
    expect(dcos(0)).toBe(1);
    expect(dacos(1)).toBe(0);
    expect(dacos(-1)).toBe(Math.PI);
    expect(dexp(0)).toBe(1);
    expect(dhypot(0, 0)).toBe(0);
    expect(dhypot(3, 4)).toBe(5);
    expect(dpow(2, -2)).toBe(0.25);
    expect(dpow(5, 0)).toBe(1);
    expect(Number.isNaN(dsin(Infinity))).toBe(true);
  });

  it('gives fixed bits (a change here means a sim change on every engine)', () => {
    // Pinned values: if one of these moves, dmath changed and old run logs stop replaying.
    const pin = [dsin(1.234), dcos(-700.5), datan2(3, -7), dacos(0.3), dexp(-2.5), dpow(1.22, 7), dpow(12, 1.35), dhypot(1.5, 2.25)];
    expect(pin.map((v) => v.toString())).toMatchInlineSnapshot(`
      [
        "0.9438182093746337",
        "-0.9971766851480127",
        "2.7367008673047097",
        "1.2661036727794992",
        "0.0820849986238988",
        "4.022710830106879",
        "28.634834815698554",
        "2.704163456597992",
      ]
    `);
  });
});
