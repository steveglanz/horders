// Short-phone fight tips (13 Dec 2026): every fight's one-line banner on a 320x568 phone shows its whole SHORT_TIP
// (client/shorttips.ts) beside its title, no "…", one line (no taller than LINE_MAX px), font no smaller than 10 px.
// Also the visitors' short lines. Needs a build in dist/ (npx vite build).
// node tools/shorttips.cjs
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const http = require('http'); const fs = require('fs'); const path = require('path');
const LINE_MAX = 40;
const items = JSON.parse(execSync('npx tsx tools/shorttips-items.ts', { encoding: 'utf8' }));
const dist = path.resolve('dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&god=1`);
  await page.waitForTimeout(600);
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 15000 });
  const res = await page.evaluate((items) => {
    const hud = window.__ember.scene().hud; const sub = document.getElementById('bannerSub'); const ban = document.getElementById('banner');
    return items.map((it) => {
      // The full tip is longer than the line, so the banner must fall back to the short one.
      hud.banner(it.title, `${it.text} Plus the full tip, which is far too long for one line on a small phone.`, false, undefined, { short: it.text });
      return { ...it, shown: sub.textContent, px: parseFloat(getComputedStyle(sub).fontSize), h: Math.round(ban.getBoundingClientRect().height) };
    });
  }, items);
  let bad = 0;
  for (const r of res) {
    const ok = r.shown === r.text && r.h <= LINE_MAX && r.px >= 10;
    if (!ok) bad++;
    console.log(`${ok ? 'ok    ' : 'FAILED'} ${String(r.px).padEnd(4)} px ${r.h} px tall  ${r.title} | ${r.text}${r.shown === r.text ? '' : `  (shown: ${r.shown})`}`);
  }
  console.log(bad ? `${bad} FAILED of ${res.length}` : `ALL PASS (${res.length})`);
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
