// Graphics: Light check (batch 3 step 7, "smooth on older phones"), in the real 3D build at 390x844:
//   1. Full and Light each play the same Kiln delve (seed, hero, bot) for STEADY_S seconds of real time. Light's median
//      frame must be at most RATIO (0.7) of Full's, and its draw calls per frame no higher.
//   2. Graphics: Auto with ?slowframe=40 (every 3D frame made 40 ms slower) must drop to Light by itself within
//      DROP_S seconds, and Full with the same slow frames must not. Auto must also drop with ?slowframe=1200 (over a
//      second a frame, as the CI Android emulator draws Full).
// Fails on any page or console error too. OUT=dir saves a 390x844 shot of each mode (side by side: tools/lightshots
// in the PR used it). CI runs it in the never-lose kiln job (tools/neverlose.cjs).
//
//   npm run build && node tools/lightcheck.cjs
//   STEADY_S=30 RATIO=0.7 DROP_S=20 OUT=/tmp/light node tools/lightcheck.cjs
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const STEADY_S = Number(process.env.STEADY_S || 30);
const RATIO = Number(process.env.RATIO || 0.7);
const DROP_S = Number(process.env.DROP_S || 20);
const SEED = Number(process.env.SEED || 7);
const out = process.env.OUT ? path.resolve(process.env.OUT) : '';
if (out) fs.mkdirSync(out, { recursive: true });

const dist = path.resolve('dist');
const files = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);

let failed = 0;
const fail = (m) => { console.log('FAIL ' + m); failed++; };
const median = (ds) => { const s = [...ds].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] || 0; };

/** Opens the build with Graphics set to `graphics`, starts a Kiln tier 1 delve and waits for the 3D view. */
async function open(browser, graphics, query = '') {
  const hero = fs.readFileSync(path.resolve('tools/heroes/matrix/emberwright/hero-t4.json'), 'utf8');
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.addInitScript(([h, g]) => {
    if (sessionStorage.getItem('seeded')) return;
    localStorage.setItem('horders.hero.v1', h);
    localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: g }));
    sessionStorage.setItem('seeded', '1');
  }, [hero, graphics]);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  // A fake Supabase that answers like an empty project (as tools/bosskillcheck.cjs).
  await page.route('https://*.supabase.co/**', async (route) => {
    const req = route.request(); const u = new URL(req.url());
    const json = (b, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.pathname === '/auth/v1/signup') return json({ access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'u1' } });
    if (u.pathname === '/rest/v1/hero_saves' && req.method() === 'GET') return json([]);
    if (u.pathname === '/rest/v1/hero_saves') return route.fulfill({ status: 201, body: '' });
    if (u.pathname.endsWith('/world_boss_status')) return json({ id: 1, name: 'Old Vorhulm', title: 'the Glutton', hp: 312000, max_hp: 500000, omen: 'warded', fighters: 41, my_damage: 0, unclaimed: [] });
    return json([], 200);
  });
  await page.goto(`http://127.0.0.1:${files.address().port}/?god=1&seed=${SEED}${query}`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 30000 });
  await page.waitForTimeout(500);
  await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 1; h.render(); });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0 && window.__ember.look3d(), null, { timeout: 240000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 1; });
  return { ctx, page, errs };
}

/** STEADY_S seconds of real-speed play: rAF deltas and the 3D view's draw calls each frame (3 settle frames skipped). */
const steady = (page, secs) => page.evaluate((secs) => new Promise((done) => {
  const m = { ds: [], calls: [], settle: 3, t0: 0 };
  let last = performance.now();
  const tick = (now) => {
    const v = window.__ember.scene()?.hd2d;
    if (m.settle > 0) { m.settle--; if (!m.settle) m.t0 = now; }
    else { m.ds.push(now - last); if (v) m.calls.push(v.stats().calls); }
    last = now;
    if (m.t0 && now - m.t0 >= secs * 1000) { const st = v ? v.stats() : null; done({ ds: m.ds, calls: m.calls, light: st?.light, fx: st?.fx, pr: st?.pixelRatio }); }
    else requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}), secs);

(async () => {
  const t0 = Date.now();
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const res = {};
  for (const mode of ['full', 'light']) {
    const { ctx, page, errs } = await open(browser, mode).catch((e) => { fail(`${mode}: ${e.message.split('\n')[0]}`); return {}; });
    if (!page) continue;
    try {
      if (out) {
        // The side-by-side shot: the same game moment in both modes (5 s in, the game held while the frame settles).
        await page.waitForFunction(() => window.__ember.scene().world.time >= 5, null, { timeout: 120000, polling: 50 });
        await page.evaluate(() => { window.__ember.scene().warp = 0; });
        await page.waitForTimeout(1500);
        await page.screenshot({ path: `${out}/${mode}.png` });
        await page.evaluate(() => { window.__ember.scene().warp = 1; });
      }
      const r = await steady(page, STEADY_S);
      res[mode] = { med: median(r.ds), calls: median(r.calls), maxCalls: Math.max(...r.calls), n: r.ds.length };
      console.log(`${mode}: ${r.ds.length} frames in ${STEADY_S} s, median frame ${res[mode].med.toFixed(1)} ms, draw calls median ${res[mode].calls} (max ${res[mode].maxCalls}); light ${r.light}, post fx ${r.fx}, render scale ${r.pr}`);
      if (r.light !== (mode === 'light')) fail(`${mode}: the 3D view says light=${r.light}`);
    } catch (e) { fail(`${mode}: ${e.message.split('\n')[0]}`); }
    if (errs.length) fail(`${mode}: ${errs.length} error(s): ${errs.slice(0, 3).join(' || ')}`);
    await ctx.close();
  }
  if (res.full && res.light) {
    const k = res.light.med / res.full.med;
    console.log(`Light / Full median frame: ${k.toFixed(2)} (limit ${RATIO})`);
    if (!(k <= RATIO)) fail(`Light's median frame ${res.light.med.toFixed(1)} ms is ${k.toFixed(2)} of Full's ${res.full.med.toFixed(1)} ms (limit ${RATIO})`);
    if (res.light.calls > res.full.calls) fail(`Light draws more calls a frame (${res.light.calls}) than Full (${res.full.calls})`);
  }
  // The auto drop, forced: 40 ms extra a frame keeps the median over 25 ms on any machine.
  for (const [mode, slow] of [['auto', 40], ['full', 40], ['auto', 1200]]) {
    const { ctx, page, errs } = await open(browser, mode, `&slowframe=${slow}`).catch((e) => { fail(`${mode} + slow: ${e.message.split('\n')[0]}`); return {}; });
    if (!page) continue;
    try {
      const t1 = Date.now();
      const dropped = await page.waitForFunction(() => window.__ember.scene()?.hd2d?.stats().light, null, { timeout: DROP_S * 1000, polling: 250 }).then(() => true, () => false);
      const s = Math.round((Date.now() - t1) / 1000);
      console.log(`${mode} + ${slow} ms slower frames: ${dropped ? `dropped to Light after ${s} s` : `stayed Full for ${DROP_S} s`}`);
      if (mode === 'auto' && !dropped) fail(`Auto didn't drop to Light within ${DROP_S} s of slow frames`);
      if (mode === 'full' && dropped) fail('Full dropped to Light');
      if (mode === 'auto' && dropped) {
        // Still playing after the switch: frames keep coming and the run goes on.
        const tick = await page.evaluate(() => window.__ember.scene().world.tick);
        await page.waitForTimeout(2000);
        const tick2 = await page.evaluate(() => window.__ember.scene().world.tick);
        if (!(tick2 > tick)) fail('the run stopped after the drop to Light');
        if (out) await page.screenshot({ path: `${out}/auto-dropped.png` });
      }
    } catch (e) { fail(`${mode} + slow: ${e.message.split('\n')[0]}`); }
    if (errs.length) fail(`${mode} + slow: ${errs.length} error(s): ${errs.slice(0, 3).join(' || ')}`);
    await ctx.close();
  }
  await browser.close();
  files.close();
  console.log(`light check done in ${Math.round((Date.now() - t0) / 1000)} s`);
  console.log(failed ? `${failed} FAILED` : 'ALL PASS');
  process.exit(failed ? 1 : 0);
})();
