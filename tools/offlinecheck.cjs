// Next batch step 8 (docs/design/roadmap.md): solo play with no network. The real build at 390x844 (phone, touch), 3D
// look, with every request that leaves the page's own host cut, as on a phone in flight mode running the store app
// (its files are local). Two cut modes:
//   fail: outside requests fail at once (flight mode, no signal);
//   hang: outside requests never answer (a captive or dead Wi-Fi); the game must not wait on them.
// For each mode: a fresh save boots to the wake screen in time, taps in, the game's bot plays the opening (lost fight,
// Take Combustion, the rematch won, the Home card, the hub), then a Kiln delve from the hub; the page reloads, still cut
// off, and the save must still hold the runs and embers; no page error. Then the network comes back and the waiting
// play events and the save go out without a reload (the `online` event).
// node tools/offlinecheck.cjs [outDir] [fail|hang|both]   (after npm run build; exits 1 on a failure)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || 'docs/art/offline');
const modes = (process.argv[3] || 'both') === 'both' ? ['fail', 'hang'] : [process.argv[3]];
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve('dist');
const files = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.m4a': 'audio/mp4' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);
let failed = false;
const fail = (m) => { console.log('FAIL', m); failed = true; process.exitCode = 1; };
const HERO = 'horders.hero.v1', EVENTS = 'horders.events.v1';

async function play(page, label, autoPick = true) {
  // The bot plays; draft cards as the bot picks them; every run at warp 3.
  await page.evaluate((ap) => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = ap; s.warp = 3; }, autoPick);
  const t0 = Date.now();
  while (Date.now() - t0 < 300000) {
    const st = await page.evaluate(() => { const w = window.__ember.scene()?.world; return { state: w?.state, end: !document.querySelector('#end').hidden }; });
    if (st.state === 'draft' && !autoPick) await page.evaluate(() => window.__ember.scene().world.choose(0));
    if (st.end || st.state === 'ended') break;
    await page.waitForTimeout(200);
  }
  await page.waitForFunction(() => !document.querySelector('#end').hidden, null, { timeout: 30000 }).catch(() => fail(`${label}: no end screen`));
  await page.waitForTimeout(1200);
  return page.evaluate(() => { const s = window.__ember.scene().world.summary(); return { victory: s.victory, time: Math.round(s.time) }; });
}

async function runMode(browser, mode) {
  console.log(`\n== ${mode}: outside requests ${mode === 'fail' ? 'fail at once' : 'never answer'}`);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const outside = [];
  let cut = true;
  const held = [];
  await ctx.routeWebSocket((u) => u.hostname !== '127.0.0.1', (ws) => { outside.push('websocket ' + new URL(ws.url()).host); if (mode === 'fail') ws.close(); });
  await ctx.route((u) => u.hostname !== '127.0.0.1', async (route) => {
    if (!cut) {
      // Back online: a fake backend, as tools/playdriver.cjs (the live Supabase project is never touched).
      const req = route.request(); const u = new URL(req.url());
      const json = (b) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (u.pathname === '/auth/v1/signup') return json({ access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'u1' } });
      if (u.pathname === '/rest/v1/rpc/load_save') return json({ hero: null });
      if (u.pathname === '/rest/v1/rpc/store_save') return json({ ok: true });
      if (u.pathname.endsWith('/world_boss_status')) return json({ id: 1, name: 'Old Vorhulm', title: 'the Glutton', hp: 312000, max_hp: 500000, omen: null, fighters: 41, my_damage: 0, unclaimed: [] });
      return route.fulfill({ status: 201, body: '' });
    }
    outside.push(new URL(route.request().url()).host + new URL(route.request().url()).pathname);
    if (mode === 'fail') return route.abort('internetdisconnected');
    held.push(route); // never answered while cut
  });
  // The page also believes it is offline in fail mode (navigator.onLine false), as a phone in flight mode does.
  if (mode === 'fail') await ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, 'onLine', { get: () => !window.__netBack, configurable: true }));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => fail(`${mode} pageerror ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|Failed to load resource|net::/.test(m.text())) console.log('  console error:', m.text().slice(0, 200)); });
  const port = files.address().port;
  const tBoot = Date.now();
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForFunction(() => !!window.__ember && !document.querySelector('#wake').hidden, null, { timeout: 15000 }).catch(() => fail(`${mode}: no wake screen in 15 s`));
  console.log(`wake screen after ${Date.now() - tBoot} ms`);
  await page.screenshot({ path: `${out}/${mode}-1-wake.png` });
  // Tap in: the opening must start (3D bundle from the app's own files) within 20 s.
  const tTap = Date.now();
  for (let k = 0; k < 3; k++) { await page.touchscreen.tap(195, 500); await page.waitForTimeout(400); }
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 20000 }).catch(() => fail(`${mode}: the opening did not start`));
  const look = await page.evaluate(() => window.__ember.look3d?.() ?? null);
  console.log(`opening started ${Date.now() - tTap} ms after the tap; 3D: ${look}`);
  if (look !== true) fail(`${mode}: the 3D look did not load`);
  await page.screenshot({ path: `${out}/${mode}-2-opening.png` });
  // The opening: fight 1 (lost to her Boil-over), Take Combustion, the rematch, the Home card, then the hub.
  for (let k = 0; k < 3; k++) {
    const r = await play(page, `opening fight ${k + 1}`, k > 0);
    const btn = await page.evaluate(() => document.querySelector('#againBtn').textContent.trim());
    console.log(`opening fight ${k + 1}:`, JSON.stringify(r), `button "${btn}"`);
    await page.click('#lossflow .lf-go');
    await page.waitForTimeout(1500);
    if (btn !== 'Take Combustion') break;
  }
  // The class pick after the first win (client/classpick.ts).
  await page.click('#classPick [data-pick="emberwright"]', { timeout: 5000 }).catch(() => fail(`${mode}: no class pick after the opening`));
  const hubShown = await page.evaluate(() => document.querySelector('#end').hidden && !document.querySelector('#title').hidden);
  if (!hubShown) fail(`${mode}: no hub after the opening`);
  await page.screenshot({ path: `${out}/${mode}-3-hub.png` });
  // A Kiln delve from the hub's Delve button.
  await page.evaluate(() => { document.querySelector('#sheet').hidden = true; document.querySelector('#bag').hidden = true; });
  await page.click('#startBtn');
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0 && !window.__ember.scene().world.firstDelve, null, { timeout: 20000 }).catch(() => fail(`${mode}: the Kiln delve did not start`));
  const kiln = await page.evaluate(() => { const w = window.__ember.scene().world; return { dungeon: w.opts?.dungeon ?? w.dungeon, tier: w.tier }; });
  const d = await play(page, 'Kiln delve');
  console.log('Kiln delve:', JSON.stringify({ ...kiln, ...d }));
  await page.screenshot({ path: `${out}/${mode}-4-end.png` });
  const before = await page.evaluate(() => { const h = window.__ember.hero(); return { runs: h.runs ?? 0, embers: h.embers ?? 0, items: (h.inventory ?? []).length }; });
  console.log('save before reload:', JSON.stringify(before));
  if (before.runs < 1) fail(`${mode}: the Kiln delve was not counted`);
  // Reload, still cut off: the local save must hold.
  const tRe = Date.now();
  await page.reload();
  await page.waitForFunction(() => !!window.__ember && window.__ember.hero(), null, { timeout: 15000 });
  await page.waitForTimeout(1500);
  const after = await page.evaluate(() => { const h = window.__ember.hero(); return { runs: h.runs ?? 0, embers: h.embers ?? 0, items: (h.inventory ?? []).length }; });
  console.log(`save after reload (${Date.now() - tRe} ms):`, JSON.stringify(after));
  if (JSON.stringify(after) !== JSON.stringify(before)) fail(`${mode}: the save changed over the reload`);
  await page.screenshot({ path: `${out}/${mode}-5-reload.png` });
  const waiting = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '[]').length, EVENTS);
  console.log(`play events waiting: ${waiting}; outside requests tried: ${[...new Set(outside)].join(', ') || 'none'}`);
  if (!waiting) fail(`${mode}: no play events kept while offline`);
  // The network comes back: the waiting events and the save go out without a reload.
  cut = false;
  for (const r of held.splice(0)) await r.abort('internetdisconnected').catch(() => {});
  const sent = [];
  page.on('request', (q) => { const u = new URL(q.url()); if (u.hostname !== '127.0.0.1') sent.push(u.pathname); });
  await page.evaluate(() => { window.__netBack = true; window.dispatchEvent(new Event('online')); });
  await page.waitForTimeout(4000);
  const left = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '[]').length, EVENTS);
  console.log(`back online: sent ${[...new Set(sent)].join(', ') || 'nothing'}; events left ${left}`);
  if (left) fail(`${mode}: ${left} play events still waiting after the network came back`);
  if (!sent.some((p) => p === '/rest/v1/rpc/store_save' || p === '/rest/v1/hero_saves')) fail(`${mode}: the save did not go up after the network came back`);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const m of modes) await runMode(browser, m);
  } catch (e) {
    fail(e.message);
  }
  await browser.close();
  files.close();
  console.log(failed ? '\noffline check FAILED' : '\noffline check passed');
})();
