// The opening resumes (top ten step 7, "never lose a run"): a brand new save in the real 3D build at 390x844 wakes,
// starts the opening, plays it for a while with the game bot, and the page is reloaded mid-tutorial (as iOS throws away
// a page left in the background). The reload must open the same opening paused at the same tick, spot and health,
// not the title; unpaused it plays on (?god=1) to the Home card, and the save is gone after. A second pass checks that
// quitting the opening from the pause menu drops the save, so the next load plays it again from the title.
//   npm run build && node tools/openingresumecheck.cjs        (LOOK=2d for the 2D look)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dist = path.resolve('dist');
const files = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);
let failed = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) failed++; };
const sig = () => {
  const w = window.__ember.scene().world;
  return JSON.stringify({ tick: w.tick, state: w.state, first: w.firstDelve, hp: w.player.hp, x: w.player.x, y: w.player.y, level: w.player.level, kills: w.kills,
    foes: w.enemies.filter((e) => e.alive).map((e) => [e.kind, Math.round(e.hp * 1000), Math.round(e.x), Math.round(e.y)]) });
};

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  // A fake Supabase that answers like an empty project (no network in CI).
  await page.route('https://*.supabase.co/**', async (route) => {
    const req = route.request(); const u = new URL(req.url());
    const json = (b, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.pathname === '/auth/v1/signup') return json({ access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'u1' } });
    if (u.pathname === '/rest/v1/hero_saves' && req.method() === 'GET') return json([]);
    if (u.pathname === '/rest/v1/hero_saves') return route.fulfill({ status: 201, body: '' });
    if (u.pathname.endsWith('/world_boss_status')) return json({ id: 1, name: 'Old Vorhulm', title: 'the Glutton', hp: 312000, max_hp: 500000, omen: 'warded', fighters: 41, my_damage: 0, unclaimed: [] });
    return json([], 200);
  });
  const url = `http://127.0.0.1:${files.address().port}/?god=1&seed=7${process.env.LOOK === '2d' ? '&hd2d=0' : ''}`;
  const live = () => page.waitForFunction(() => window.__ember?.scene()?.world?.tick > 0 && document.querySelector('#hd2dLoad').hidden, null, { timeout: 90000 });
  /** A new save opens on the title: tap through it into the opening. */
  const wakeIn = async () => {
    await page.waitForFunction(() => !!window.__ember && !document.getElementById('wake').hidden, null, { timeout: 30000 });
    for (let k = 0; k < 40 && !(await page.evaluate(() => window.__ember.scene()?.world?.tick > 0)); k++) {
      if (await page.isVisible('#wake')) await page.click('#wake', { force: true }).catch(() => {});
      await page.waitForTimeout(500);
    }
    await live();
  };

  await page.goto(url);
  await wakeIn();
  ok(await page.evaluate(() => window.__ember.scene().world.firstDelve), 'a new save delves into the opening');
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 3; });
  await page.waitForFunction(() => window.__ember.scene().world.time > 25, null, { timeout: 120000 });
  await page.evaluate(() => window.__ember.scene().togglePause(true));
  await page.waitForTimeout(300);
  const before = await page.evaluate(sig);
  await page.reload();
  await live();
  await page.waitForTimeout(500);
  const after = await page.evaluate(sig);
  const shown = await page.evaluate(() => ({ paused: !document.getElementById('pause').hidden, wake: !document.getElementById('wake').hidden }));
  console.log(`opening: tick ${JSON.parse(before).tick} -> ${JSON.parse(after).tick}`);
  ok(before === after, `the reload picks up the same opening${before === after ? '' : `\n  before ${before}\n  after  ${after}`}`);
  ok(shown.paused && !shown.wake, 'it opens paused, not on the title');

  // Play it out: the Home card, and the save is gone.
  await page.evaluate(() => { const s = window.__ember.scene(); s.togglePause(false); s.autopilot = true; s.autoPick = true; s.warp = 6; });
  await page.waitForFunction(() => !document.getElementById('end').hidden, null, { timeout: 400000, polling: 500 });
  const end = await page.evaluate(() => ({ won: window.__ember.scene().world.summary().victory, runs: window.__ember.hero().runs, save: localStorage.getItem('horders.resume.v1') }));
  ok(end.won && end.runs === 1, `the resumed opening is won and banked once (runs ${end.runs})`);
  ok(!end.save, 'no resume save is left after it ends');

  // Pass 2, a fresh save: quit the opening from the pause menu, and the next load is the title again.
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto(url);
  await wakeIn();
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.warp = 3; });
  await page.waitForFunction(() => window.__ember.scene().world.time > 10, null, { timeout: 60000 });
  await page.evaluate(() => window.__ember.scene().togglePause(true));
  await page.waitForTimeout(300);
  await page.click('#quitBtn');
  await page.waitForTimeout(6000);
  ok(!(await page.evaluate(() => localStorage.getItem('horders.resume.v1'))), 'quitting the opening drops its save');
  await page.reload();
  await page.waitForFunction(() => !!window.__ember, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  ok(await page.evaluate(() => !document.getElementById('wake').hidden && !window.__ember.scene()?.sys?.isActive()), 'the next load opens on the title');

  ok(errs.length === 0, 'no page or console errors ' + JSON.stringify(errs.slice(0, 5)));
  await browser.close();
  files.close();
  console.log(failed ? `${failed} FAILED` : 'ALL PASS');
  process.exit(failed ? 1 : 0);
})();
