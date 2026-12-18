// Security headers for the web build (security batch, docs/design/security.md finding W1). Runs at the end of
// `npm run build` and writes dist/_headers, which Netlify reads from the publish folder (docs.netlify.com
// "Custom headers"). Before this the site sent no Content-Security-Policy, X-Frame-Options, nosniff or
// Referrer-Policy at all (curl -I https://horders.netlify.app, 18 Dec 2026).
//
// The game is one page with one inline module script (viteSingleFile), so script-src allows 'self' (hd2d.js, loaded
// with import() after Delve) plus that script's sha256, worked out here from the built file. Any other inline script,
// eval or outside script is refused, except Cloudflare Turnstile's (the sign-up CAPTCHA, and its frame).
// connect-src allows only the game's Supabase project (REST, Auth, Realtime
// websocket); WebRTC data channels and STUN are not covered by CSP. style-src keeps 'unsafe-inline' (the game sets
// style attributes everywhere); styles can't run code.
//
// tools/shellcheck.cjs serves dist/ with these headers and fails on any CSP violation, so a change that needs a new
// host or an inline script shows up in CI (never-lose, coop-rejoin job) before it can reach the site.
// The store apps (Capacitor) don't use this file: it only matters on Netlify.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const dist = path.resolve(__dirname, '..', 'dist');
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');

// Must match client/cloud.ts URL_BASE.
const cloud = fs.readFileSync(path.resolve(__dirname, '..', 'client', 'cloud.ts'), 'utf8');
const m = /const URL_BASE = '(https:\/\/[a-z0-9]+\.supabase\.co)'/.exec(cloud);
if (!m) throw new Error('headers.cjs: URL_BASE not found in client/cloud.ts');
const supa = m[1];

// Every inline <script> (no src) in index.html, hashed as the browser hashes it: the exact text between the tags.
const hashes = [];
const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/g;
for (let s; (s = re.exec(html));) {
  if (/\bsrc\s*=/.test(s[1])) continue;
  hashes.push(`'sha256-${crypto.createHash('sha256').update(s[2], 'utf8').digest('base64')}'`);
}
if (!hashes.length) throw new Error('headers.cjs: no inline script found in dist/index.html');

// Cloudflare Turnstile, the CAPTCHA on the first sign-in (client/captcha.ts, security batch S step 3): its script and
// its frame, the two directives Cloudflare lists (developers.cloudflare.com/turnstile/reference/content-security-policy).
// Allowed even before the site key is set, so ?captcha=test proves the widget on a deploy preview.
const TURNSTILE = 'https://challenges.cloudflare.com';

const csp = [
  "default-src 'self'",
  `script-src 'self' ${hashes.join(' ')} ${TURNSTILE}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${supa} ${supa.replace(/^https:/, 'wss:')}`,
  "worker-src 'self' blob:",
  `frame-src 'self' ${TURNSTILE}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const headers = {
  'Content-Security-Policy': csp,
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

const body = ['/*', ...Object.entries(headers).map(([k, v]) => `  ${k}: ${v}`), ''].join('\n');
fs.writeFileSync(path.join(dist, '_headers'), body);
console.log(`headers.cjs: dist/_headers written (${hashes.length} inline script hash${hashes.length > 1 ? 'es' : ''}, connect ${supa})`);

