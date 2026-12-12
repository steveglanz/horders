// Usage: npm run build && node tools/twodelves.cjs        (HERO=emberwright/hero-t4 PLACE=kiln TIER=1 SEED=4 D3=1)
// Back-to-back delves in one session: play a delve to its end with the autopilot, go back to the hub with Main menu,
// start a second delve, and check it runs; then the same with "Delve again" from the end screen. No page errors.
//
// 12 Dec 2026: rewritten. The old script loaded a fresh save, which now opens on the wake screen ("Tap to wake") and
// the opening, and it waited for a #startBtn that the town hub keeps in a closed pane, so it timed out. It now seeds a
// saved hero past the opening (tools/heroes/matrix), answers the save/world-boss calls with an empty fake cloud, and
// presses the hub's buttons from script. 2D by default (hd2d=0, fast in a cloud container); D3=1 for the 3D view.
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');

const HERO = process.env.HERO || 'emberwright/hero-t4';
const PLACE = process.env.PLACE || 'kiln';
const TIER = Number(process.env.TIER || 1);
const SEED = Number(process.env.SEED || 4);
const D3 = !!process.env.D3;

const dist = path.resolve('dist');
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);

(async () => {
  const b = await chromium.launch({ args: D3 ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const hero = fs.readFileSync(path.resolve(`tools/heroes/matrix/${HERO}.json`), 'utf8');
  await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.route('https://*.supabase.co/**', async (route) => {
    const req = route.request(); const u = new URL(req.url());
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (u.pathname === '/auth/v1/signup') return json({ access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'u1' } });
    if (u.pathname === '/rest/v1/hero_saves' && req.method() !== 'GET') return route.fulfill({ status: 201, body: '' });
    if (u.pathname.endsWith('/world_boss_status')) return json({ id: 1, name: 'Old Vorhulm', title: 'the Glutton', hp: 312000, max_hp: 500000, omen: 'warded', fighters: 41, my_damage: 0, unclaimed: [] });
    return json([]);
  });

  const ok = (c, m) => {
    console.log(c ? 'ok  ' : 'FAIL', m);
    if (!c) { console.log('page errors so far:', JSON.stringify(errs.slice(0, 3))); process.exitCode = 1; }
    return c;
  };
  const toHub = () => page.waitForFunction(() => !!window.__ember?.hub() && document.getElementById('wake')?.hidden !== false, null, { timeout: 30000 });
  // The town hub keeps Delve in a pane that may be closed: pick the place and press it from script.
  const delve = () => page.evaluate(([place, tier]) => {
    const h = window.__ember.hub(); h.dungeon = place; h.tier = tier; h.render();
    document.getElementById('startBtn').click();
  }, [PLACE, TIER]);
  const play = async (label) => {
    await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running', null, { timeout: 60000 });
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 10; });
    const t0 = await page.evaluate(() => window.__ember.scene().world.tick);
    await page.waitForTimeout(3000);
    const r = await page.evaluate(() => { const w = window.__ember.scene().world; return { tick: w.tick, state: w.state, place: w.dungeon?.id ?? w.dungeonId }; });
    console.log(label, JSON.stringify(r), 'advanced', r.tick - t0, 'ticks');
    return r.tick > t0;
  };
  const end = async () => {
    await page.evaluate(() => { const w = window.__ember.scene().world; for (const h of w.heroes) h.player.hp = 0; });
    await page.waitForSelector('#end:not([hidden])', { timeout: 30000 });
  };
  const press = (id) => page.evaluate((i) => document.getElementById(i).click(), id);

  try {
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=${SEED}${D3 ? '' : '&hd2d=0'}`);
    await toHub(); await page.waitForTimeout(500);
    ok(await page.evaluate(() => document.getElementById('wake').hidden), 'a saved hero opens on the hub, not the wake screen');
    await delve();
    ok(await play('delve 1'), 'first delve runs');
    await end();
    await press('menuBtn');
    await toHub();
    await delve();
    ok(await play('delve 2 (from Main menu)'), 'second delve from Main menu runs');
    await end();
    await press('againBtn');
    ok(await play('delve 3 (Delve again)'), 'third delve from Delve again runs');
  } catch (e) {
    ok(false, 'stuck: ' + e.message.split('\n')[0]);
  }
  ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs.slice(0, 3)));
  await b.close(); srv.close();
})();
