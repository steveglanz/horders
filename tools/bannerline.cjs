// Small-phone recheck 13 Dec: the first fight's banner chain (room, Omens, the delve's twist, visitors) on a phone.
// On a short portrait phone (320x568) every banner must be one line (no taller than LINE_MAX px), and the pause menu
// lists the full text of what was shortened. Other sizes keep their old banners.
// Needs a build in dist/. [SEED=n] node tools/bannerline.cjs [outDir] [omens comma] [small|pro] [heat]
const { chromium, devices } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const { shot } = require('./runlib.cjs');
const out = process.argv[2] || 'docs/ux/banner-line'; const omens = (process.argv[3] || 'warded').split(',').filter(Boolean);
const size = process.argv[4] || 'small'; const heat = process.argv[5] || 'ventFloor';
const LINE_MAX = 40;
// SEED=<n> picks the run. VISIT=1 plays it room to room (as the game does) and puts the hero in the visitors' room, so
// their banner shows too (13 Dec: Kiln t4 seeds 1, 3 and 11 have visitors in a first-path room).
const SEED = +(process.env.SEED || 5); const VISIT = !!process.env.VISIT;
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve('dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
const CTX = { pro: { ...devices['iPhone 15 Pro Max'] }, small: { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext(CTX[size]);
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=${SEED}&god=1`);
  await page.waitForTimeout(600);
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 15000 });
  await page.evaluate(([omens, heat, seed, visit]) => { const s = window.__ember.scene(); s.scene.restart({ opts: { seed, cls: 'emberwright', dungeon: 'kiln', tier: 4, omens, heat, invulnerable: true, halls: visit }, hud: s.hud, onEnd: () => {} }); }, [omens, heat, SEED, VISIT]);
  await page.waitForTimeout(300);
  await page.evaluate(() => { const wk = document.getElementById('wake'); if (wk) wk.hidden = true; });
  const seen = []; let fails = 0;
  if (VISIT) {
    await page.waitForTimeout(3500);
    const at = await page.evaluate(() => { const w = window.__ember.scene().world; const pk = w.halls.packs.find((p) => p.visit); if (!pk) return null; w.player.x = pk.x; w.player.y = pk.y + 40; return pk.visit; });
    if (!at) { fails++; console.log(`FAILED seed ${SEED} has no visitors`); }
  }
  for (let t = 0; t < 200; t++) {
    const s = await page.evaluate(() => { const b = document.getElementById('banner'); if (!b.classList.contains('show') || b.classList.contains('warn')) return null; return { text: `${document.getElementById('bannerTitle').textContent} | ${document.getElementById('bannerSub').textContent}`, h: b.getBoundingClientRect().height }; });
    if (s && s.text !== seen[seen.length - 1]?.text) {
      seen.push(s);
      await shot(page, { path: path.join(out, `${size}-${seen.length}.png`) });
      const ok = size !== 'small' || s.h <= LINE_MAX;
      if (!ok) fails++;
      console.log(`${ok ? 'ok    ' : 'FAILED'} ${Math.round(s.h)} px  ${s.text}`);
    }
    await page.waitForTimeout(100);
  }
  await page.evaluate(() => window.__ember.scene().hud.setPaused(true, window.__ember.scene().world));
  await page.waitForTimeout(200);
  await shot(page, { path: path.join(out, `${size}-pause.png`) });
  const log = await page.evaluate(() => [...document.querySelectorAll('#pauseLog .po')].map((e) => e.textContent));
  console.log('pause "Recent messages":', log.length ? '\n  ' + log.join('\n  ') : '(none)');
  if (size === 'small' && seen.some((s) => s.text.endsWith('…')) && !log.length) { fails++; console.log('FAILED shortened banners but no pause list'); }
  if (errs.length) { fails++; console.log('ERR', errs); }
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  await b.close(); srv.close();
  process.exit(fails ? 1 : 0);
})();
