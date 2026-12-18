/**
 * CAPTCHA on the first sign-in (security batch S step 3, docs/design/security.md H2).
 *
 * Every per-player limit on the server is per account, and an anonymous account is free, so Supabase advises a
 * CAPTCHA on anonymous sign-ins. We use Cloudflare Turnstile in invisible mode: nothing shows, the token rides on
 * the one sign-up call (client/cloud.ts), and a token refresh needs none.
 *
 * The token goes in the sign-up body as `gotrue_meta_security.captcha_token`, the same field supabase-js's
 * signInAnonymously sends (@supabase/auth-js 2.120.1, GoTrueClient.js `signInAnonymously`).
 *
 * TURNSTILE_SITE_KEY is empty until Steve makes the Turnstile site (security.md, Steve's list 3). Empty means no
 * widget and no token, so sign-up works exactly as before. Fill it in BEFORE CAPTCHA is switched on in Supabase,
 * and publish that build first, or new players can't sign in (they keep playing on the local save).
 *
 * QA paths (any build, no site key needed):
 *   ?captcha=fake  no script; the token is Cloudflare's dummy token (what its test keys give)
 *   ?captcha=test  the real widget with Cloudflare's invisible always-pass test key
 *   ?captcha=fail  the real widget with the invisible always-fail test key (sign-up is skipped, the game plays on)
 * Test keys: https://developers.cloudflare.com/turnstile/troubleshooting/testing/
 */

/** The Turnstile site key (public, safe to ship). Empty: CAPTCHA off on our side. */
export const TURNSTILE_SITE_KEY = '';

/** Cloudflare's test keys and the token they give. */
export const TEST_KEYS = { pass: '1x00000000000000000000BB', fail: '2x00000000000000000000BB' };
export const DUMMY_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
/** How long to wait for a token before giving up on this sign-up (the game plays on its local save). */
const WAIT_MS = 10000;
/** After a failed widget, don't load it again for this long (each cloud call would otherwise retry it). */
const RETRY_MS = 60000;

interface Turnstile {
  render(el: HTMLElement, opts: Record<string, unknown>): string | undefined;
  remove(id: string): void;
}

type Mode = { kind: 'off' } | { kind: 'fake' } | { kind: 'widget'; sitekey: string };

/** What this page does for a sign-up: no CAPTCHA, the dummy token, or the real widget with a key. */
export function captchaMode(search = typeof location !== 'undefined' ? location.search : '', siteKey = TURNSTILE_SITE_KEY): Mode {
  const q = new URLSearchParams(search).get('captcha');
  if (q === 'fake') return { kind: 'fake' };
  if (q === 'test') return { kind: 'widget', sitekey: TEST_KEYS.pass };
  if (q === 'fail') return { kind: 'widget', sitekey: TEST_KEYS.fail };
  return siteKey ? { kind: 'widget', sitekey: siteKey } : { kind: 'off' };
}

let scriptLoad: Promise<Turnstile | null> | null = null;
let failedAt = -Infinity;

function loadScript(): Promise<Turnstile | null> {
  const w = window as unknown as { turnstile?: Turnstile };
  if (w.turnstile) return Promise.resolve(w.turnstile);
  if (!scriptLoad) {
    scriptLoad = new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = SCRIPT;
      s.async = true;
      s.onload = () => resolve(w.turnstile ?? null);
      s.onerror = () => {
        s.remove();
        scriptLoad = null; // offline: try again on a later sign-up
        resolve(null);
      };
      document.head.appendChild(s);
    });
  }
  return scriptLoad;
}

async function widgetToken(sitekey: string): Promise<string | null> {
  const ts = await loadScript();
  if (!ts) return null;
  return new Promise((resolve) => {
    // Invisible widgets draw nothing, but Turnstile still needs an element in the page to hold its frame.
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden';
    document.body.appendChild(box);
    let id: string | undefined;
    let done = false;
    const finish = (token: string | null) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { if (id) ts.remove(id); } catch { /* already gone */ }
      box.remove();
      resolve(token);
    };
    const timer = setTimeout(() => finish(null), WAIT_MS);
    try {
      id = ts.render(box, {
        sitekey,
        action: 'signup',
        callback: (t: string) => finish(t),
        'error-callback': () => { finish(null); return true; }, // true: handled, Turnstile logs nothing more
        'expired-callback': () => finish(null),
        'timeout-callback': () => finish(null),
        'response-field': false,
        retry: 'never',
      });
    } catch {
      finish(null);
    }
  });
}

/**
 * The token for one sign-up. `undefined`: CAPTCHA is off, sign up without one. `null`: no token now (offline, the
 * widget failed, or it failed under a minute ago), so skip the sign-up and keep the local save.
 */
export async function captchaToken(mode: Mode = captchaMode()): Promise<string | null | undefined> {
  if (mode.kind === 'off') return undefined;
  if (mode.kind === 'fake') return DUMMY_TOKEN;
  if (Date.now() - failedAt < RETRY_MS) return null;
  const token = await widgetToken(mode.sitekey);
  if (!token) failedAt = Date.now();
  return token;
}
