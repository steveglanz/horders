import { describe, expect, it } from 'vitest';
import { DROP_KEY, droppedBefore, dropToLight, lightNow, SLOW, SlowWatch } from '../client/gfxauto';

/** Feeds `secs` seconds of frames `ms` apart, from `t0`; returns the time of the frame the watch tripped on, or -1. */
function feed(w: SlowWatch, t0: number, ms: number, secs: number): { tripped: number; t: number } {
  let t = t0;
  while (t - t0 < secs * 1000) {
    t += ms;
    if (w.frame(t)) return { tripped: t, t };
  }
  return { tripped: -1, t };
}

describe('Graphics: Auto drop to Light (gfxauto)', () => {
  it('trips once the median frame has stayed over 25 ms for 5 s, after the settle time', () => {
    const w = new SlowWatch();
    w.reset(0);
    const r = feed(w, 0, 40, 20);
    expect(r.tripped).toBeGreaterThan(0);
    // settle (2 s) plus a full 5 s window, give or take a frame
    expect(r.tripped).toBeGreaterThanOrEqual((SLOW.settle + SLOW.secs) * 1000);
    expect(r.tripped).toBeLessThanOrEqual((SLOW.settle + SLOW.secs) * 1000 + 100);
  });

  it('never trips at 60 or 45 fps, or on lone hitches', () => {
    const w = new SlowWatch();
    w.reset(0);
    expect(feed(w, 0, 16.7, 30).tripped).toBe(-1);
    expect(feed(w, 30000, 22, 30).tripped).toBe(-1);
    // A 400 ms hitch every second over 16 ms frames: the median stays at 16.
    let t = 60000, hit = false;
    for (let i = 0; i < 600 && !hit; i++) { t += i % 60 === 0 ? 400 : 16; hit = w.frame(t); }
    expect(hit).toBe(false);
  });

  it('trips on a device so slow that frames take over a second (App shell run 51183489204)', () => {
    const w = new SlowWatch();
    w.reset(0);
    const r = feed(w, 0, 1200, 60);
    expect(r.tripped).toBeGreaterThan(0);
    expect(r.tripped).toBeLessThanOrEqual(12000);
    // The same with frames on both sides of a second, as the emulator draws them.
    const v = new SlowWatch();
    v.reset(0);
    let t = 0, hit = false;
    for (let i = 0; i < 20 && !hit; i++) { t += [900, 1217, 2650, 700, 4717][i % 5]; hit = v.frame(t); }
    expect(hit).toBe(true);
  });

  it('two freezes in a row on a fast phone do not trip it', () => {
    const w = new SlowWatch();
    w.reset(0);
    const a = feed(w, 0, 16.7, 10);
    expect(w.frame(a.t + 3000)).toBe(false);
    expect(w.frame(a.t + 6000)).toBe(false);
    expect(feed(w, a.t + 6000, 16.7, 20).tripped).toBe(-1);
  });

  it('starts over after a short trip to the background', () => {
    const w = new SlowWatch();
    w.reset(0);
    const a = feed(w, 0, 40, 5);
    w.away();
    w.frame(a.t + 40); // a frame drawn on the way out
    w.frame(a.t + 2040); // back after 2 s
    const b = feed(w, a.t + 2040, 40, 6.9);
    expect(b.tripped).toBe(-1);
    expect(feed(w, b.t, 40, 1).tripped).toBeGreaterThan(0);
  });

  it('starts over after the device slept (a frame over 5 s)', () => {
    const w = new SlowWatch();
    w.reset(0);
    const a = feed(w, 0, 40, 5); // 2 s settle + 3 s slow: not yet
    expect(a.tripped).toBe(-1);
    w.frame(a.t + 6000); // awake again
    const b = feed(w, a.t + 6000, 40, 6.9);
    expect(b.tripped).toBe(-1);
    expect(feed(w, b.t, 40, 1).tripped).toBeGreaterThan(0);
  });

  it('Light when picked, never on Full', () => {
    expect(lightNow('light')).toBe(true);
    expect(lightNow('full')).toBe(false);
    expect(lightNow('auto')).toBe(false);
  });
});

describe('Graphics: Auto drop is remembered for this build (batch 11 step 3)', () => {
  const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

  it('a drop on this build is read back on the next page load', () => {
    const s = mem();
    expect(droppedBefore(s, 'b1')).toBe(false);
    dropToLight(s, 'b1');
    expect(JSON.parse(s.getItem(DROP_KEY)!).build).toBe('b1');
    expect(droppedBefore(s, 'b1')).toBe(true);
  });

  it('a new build tries Full again', () => {
    const s = mem();
    dropToLight(s, 'b1');
    expect(droppedBefore(s, 'b2')).toBe(false);
  });

  it('no storage or a broken value reads as not dropped', () => {
    expect(droppedBefore(null, 'b1')).toBe(false);
    const s = mem();
    s.setItem(DROP_KEY, '{not json');
    expect(droppedBefore(s, 'b1')).toBe(false);
  });
});
