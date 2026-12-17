import { describe, expect, it } from 'vitest';
import { bugReport, buildLine, deviceOf, type ReportInput } from '../client/bugreport';
import { RECENT_ERRORS, Telemetry } from '../client/telemetry';

const memStore = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, m };
};
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1';
const PIXEL = 'Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/UQ1A.240205.002; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.6099.230 Mobile Safari/537.36';
const NOW = 1_800_000_000_000;

const fake = (over: Partial<ReportInput> = {}): ReportInput => ({
  build: { version: '0.1.0', commit: 'a1b2c3d', build: 'mabc12', platform: 'web' },
  userAgent: IPHONE,
  screen: { w: 390, h: 844, dpr: 3 },
  linkCode: null,
  lastDelve: { dungeon: 'glarewell', tier: 4, mode: 'delve', at: NOW - 5 * 60000 },
  errors: [],
  now: NOW,
  ...over,
});

describe('bug report (batch 11 step 7)', () => {
  it('names the build, device, screen, place and tier', () => {
    const t = bugReport(fake());
    expect(t).toContain('Build: Horders 0.1.0 (a1b2c3d), web · mabc12');
    expect(t).toContain('Device: iPhone, iOS 17.2');
    expect(t).toContain('Screen: 390x844 at 3x');
    expect(t).toContain('Link code: none');
    expect(t).toMatch(/Last delve: The Glarewell, tier 4, 5 min ago|Last delve: .*Glarewell.*, tier 4, 5 min ago/);
    expect(t).toContain('Last errors: none');
    expect(t.trimEnd().endsWith('What happened:')).toBe(true);
  });

  it('holds no personal data beyond the link code: no hero name, user agent or save', () => {
    const t = bugReport(fake({ linkCode: 'ABCD-EFGH' }));
    expect(t).toContain('Link code: ABCD-EFGH');
    expect(t).not.toContain('Mozilla');
    expect(t).not.toContain('AppleWebKit');
    // Only the listed lines.
    expect(t.split('\n').map((l) => l.split(':')[0])).toEqual(['Horders bug report', 'Build', 'Device', 'Screen', 'Link code', 'Last delve', 'Last errors', 'What happened', '']);
  });

  it('lists the last 5 errors with place and age', () => {
    const errors = Array.from({ length: 7 }, (_, i) => ({ k: 'error' as const, m: `TypeError: e${i}`, p: i % 2 ? 'kiln' : 'hub', f: 'index.js:1:2', at: NOW - 60000 }));
    const t = bugReport(fake({ errors }));
    expect(t.match(/^- error/gm)?.length).toBe(5);
    expect(t).toContain('e6');
    expect(t).not.toContain('e1 ');
    expect(t).toContain('- error in town, 1 min ago: TypeError: e6 (index.js:1:2)');
  });

  it('says the app build and platform in the store apps', () => {
    expect(buildLine({ version: '1.0.0', commit: 'a1b2c3d', build: 'x', platform: 'android', appBuild: '12' })).toBe('Horders 1.0.0 build 12 (a1b2c3d), Android app');
    expect(buildLine({ version: '1.0.0', commit: 'a1b2c3d', build: 'x', platform: 'ios' })).toBe('Horders 1.0.0 (a1b2c3d), iPhone app');
  });

  it('shortens user agents to device and OS', () => {
    expect(deviceOf(IPHONE)).toBe('iPhone, iOS 17.2');
    expect(deviceOf(PIXEL)).toBe('Android 14, Pixel 7, Chrome 120');
    expect(deviceOf('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36')).toBe('Android 10, Chrome 120');
    expect(deviceOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36')).toBe('Windows, Chrome 120');
  });
});

describe('telemetry keeps the report\'s errors and last delve on the device', () => {
  it('keeps the last RECENT_ERRORS errors and the last delve, and forgets them', () => {
    const s = memStore();
    let t = NOW;
    const tel = new Telemetry(async () => ({ ok: true, offline: false }), s, 'b1', 'web', () => t);
    tel.startRun({ dungeon: 'kiln', tier: 2, cls: 'lumen', heroes: 1, bots: 0, mode: 'delve', omens: [], opening: false });
    for (let i = 0; i < 7; i++) { t += 1000; tel.error('error', `boom ${i}`); }
    expect(tel.recentErrors().map((e) => e.m)).toEqual(['boom 2', 'boom 3', 'boom 4', 'boom 5', 'boom 6']);
    expect(RECENT_ERRORS).toBe(5);
    expect(tel.recentErrors()[0].p).toBe('kiln');
    expect(tel.lastDelve()).toMatchObject({ dungeon: 'kiln', tier: 2, mode: 'delve' });
    tel.forgetErrors();
    expect(tel.recentErrors()).toEqual([]);
    expect(tel.lastDelve()).toBeNull();
  });
});
