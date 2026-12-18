import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { captchaMode, captchaToken, DUMMY_TOKEN, TEST_KEYS, TURNSTILE_SITE_KEY } from '../client/captcha';

// Security batch S step 3 (docs/design/security.md H2): a Turnstile token rides on the first sign-up only, in the
// field supabase-js uses (gotrue_meta_security.captcha_token). With no site key nothing changes; with no token the
// sign-up is skipped and the game keeps its local save.

describe('captcha mode', () => {
  it('is off until the site key is set, so sign-up works as before', () => {
    expect(TURNSTILE_SITE_KEY).toBe('');
    expect(captchaMode('')).toEqual({ kind: 'off' });
  });
  it('QA paths pick the dummy token or Cloudflare\'s invisible test keys', () => {
    expect(captchaMode('?captcha=fake')).toEqual({ kind: 'fake' });
    expect(captchaMode('?captcha=test')).toEqual({ kind: 'widget', sitekey: TEST_KEYS.pass });
    expect(captchaMode('?captcha=fail')).toEqual({ kind: 'widget', sitekey: TEST_KEYS.fail });
  });
  it('uses the site key once it is set', () => {
    expect(captchaMode('', '0x4AAA')).toEqual({ kind: 'widget', sitekey: '0x4AAA' });
  });
  it('gives no token when off and the dummy token when fake', async () => {
    expect(await captchaToken({ kind: 'off' })).toBeUndefined();
    expect(await captchaToken({ kind: 'fake' })).toBe(DUMMY_TOKEN);
  });
});

const store = new Map<string, string>();
const calls: { path: string; body: Record<string, unknown> }[] = [];

beforeEach(() => {
  store.clear();
  calls.length = 0;
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname;
    calls.push({ path, body: JSON.parse(String(init.body ?? '{}')) as Record<string, unknown> });
    if (path === '/auth/v1/signup') {
      return new Response(JSON.stringify({ access_token: 'a', refresh_token: 'r', expires_in: 3600, user: { id: 'u' } }), { status: 200 });
    }
    return new Response('{}', { status: 200 });
  });
  vi.resetModules();
});
afterEach(() => { vi.unstubAllGlobals(); vi.doUnmock('../client/captcha'); });

async function cloudWith(token: string | null | undefined) {
  vi.doMock('../client/captcha', () => ({ captchaToken: async () => token }));
  return (await import('../client/cloud')).cloud;
}

describe('the first sign-up carries the token', () => {
  it('sends an empty body when CAPTCHA is off (as before)', async () => {
    await (await cloudWith(undefined)).startRun();
    expect(calls[0]).toEqual({ path: '/auth/v1/signup', body: {} });
  });
  it('sends the token where Supabase Auth reads it', async () => {
    await (await cloudWith(DUMMY_TOKEN)).startRun();
    expect(calls[0]).toEqual({ path: '/auth/v1/signup', body: { gotrue_meta_security: { captcha_token: DUMMY_TOKEN } } });
  });
  it('skips the sign-up when no token came (offline or refused), touching no save', async () => {
    await (await cloudWith(null)).startRun();
    expect(calls).toEqual([]);
    expect(store.size).toBe(0);
  });
  it('a token refresh needs no CAPTCHA', async () => {
    store.set('horders.auth.v1', JSON.stringify({ access_token: 'old', refresh_token: 'r0', expires_at: 0, user_id: 'u' }));
    await (await cloudWith(null)).startRun();
    expect(calls[0].path).toBe('/auth/v1/token');
    expect(calls[0].body).toEqual({ refresh_token: 'r0' });
  });
});
