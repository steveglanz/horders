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

  it('starts over after a paused or hidden tab (a frame over a second)', () => {
    const w = new SlowWatch();
    w.reset(0);
    const a = feed(w, 0, 40, 5); // 2 s settle + 3 s slow: not yet
    expect(a.tripped).toBe(-1);
    w.frame(a.t + 5000); // the tab came back
    const b = feed(w, a.t + 5000, 40, 6.9);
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
