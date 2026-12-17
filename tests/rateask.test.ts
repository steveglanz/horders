import { describe, expect, it } from 'vitest';
import { RATE_ASK, RateAsk, RateAskMade, shouldAskRating } from '../client/rateask';

const DAY = 24 * 3600 * 1000;
const NOW = 400 * DAY;
const third = { won: true, felledBefore: 2, felledAfter: 3 };

describe('shouldAskRating (batch 11 step 6)', () => {
  const base = { run: third, inDelve: false, made: [] as RateAskMade[], version: '1.0.0', now: NOW };

  it('asks after the win that fells a third place boss for the first time', () => {
    expect(shouldAskRating(base)).toBe(true);
    expect(shouldAskRating({ ...base, run: { won: true, felledBefore: 5, felledAfter: 6 } })).toBe(true);
  });

  it('says no after a loss', () => {
    expect(shouldAskRating({ ...base, run: { ...third, won: false } })).toBe(false);
  });

  it('says no in a delve', () => {
    expect(shouldAskRating({ ...base, inDelve: true })).toBe(false);
  });

  it('says no before the third place, and on a boss already felled', () => {
    expect(shouldAskRating({ ...base, run: { won: true, felledBefore: 1, felledAfter: 2 } })).toBe(false);
    expect(shouldAskRating({ ...base, run: { won: true, felledBefore: 4, felledAfter: 4 } })).toBe(false);
    expect(shouldAskRating({ ...base, run: null })).toBe(false);
  });

  it('says no twice on the same version', () => {
    expect(shouldAskRating({ ...base, made: [{ v: '1.0.0', at: NOW - 200 * DAY }] })).toBe(false);
    expect(shouldAskRating({ ...base, made: [{ v: '0.9.0', at: NOW - 200 * DAY }] })).toBe(true);
  });

  it('says no a fourth time in a year, yes once the oldest is a year old', () => {
    const three = [{ v: 'a', at: NOW - 300 * DAY }, { v: 'b', at: NOW - 100 * DAY }, { v: 'c', at: NOW - 10 * DAY }];
    expect(RATE_ASK.perYear).toBe(3);
    expect(shouldAskRating({ ...base, made: three })).toBe(false);
    expect(shouldAskRating({ ...base, made: [{ v: 'a', at: NOW - 366 * DAY }, ...three.slice(1)] })).toBe(true);
  });
});

function fake(platform: 'ios' | 'android' | null, version = '1.0.0') {
  let made: RateAskMade[] = [];
  const calls = { request: 0 };
  const ask = new RateAsk({
    platform: () => platform,
    version: async () => version,
    request: async () => { calls.request++; },
    load: () => made,
    store: (m) => { made = m; },
    now: () => NOW,
  });
  return { ask, calls, made: () => made };
}

describe('RateAsk on a fake store', () => {
  it('calls the store sheet once, on the way home, for one version', async () => {
    const f = fake('ios');
    f.ask.ended(third);
    expect(await f.ask.homeward()).toBe(true);
    expect(f.calls.request).toBe(1);
    // A later new place on the same version: no second call.
    f.ask.ended({ won: true, felledBefore: 3, felledAfter: 4 });
    expect(await f.ask.homeward()).toBe(false);
    expect(f.calls.request).toBe(1);
    expect(f.made()).toEqual([{ v: '1.0.0', at: NOW }]);
  });

  it('only right after the win: a new delve started first drops it, and a second trip home has nothing', async () => {
    const f = fake('android');
    f.ask.ended(third);
    f.ask.drop();
    expect(await f.ask.homeward()).toBe(false);
    f.ask.ended(third);
    expect(await f.ask.homeward(true)).toBe(false);
    expect(await f.ask.homeward()).toBe(false);
    expect(f.calls.request).toBe(0);
  });

  it('a loss never asks', async () => {
    const f = fake('ios');
    f.ask.ended({ ...third, won: false });
    expect(await f.ask.homeward()).toBe(false);
    expect(f.calls.request).toBe(0);
  });

  it('the web build never calls the sheet (it only logs the ask that came due)', async () => {
    const f = fake(null);
    f.ask.ended(third);
    expect(await f.ask.homeward()).toBe(true);
    expect(f.calls.request).toBe(0);
    expect(f.ask.log).toEqual([{ at: NOW, v: 'web', called: false }]);
  });
});
