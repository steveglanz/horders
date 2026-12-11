// Playtest 11 Dec (phone): bare end screens. Shoots, on an iPhone 15 Pro Max, the lost-opening card (fresh save, the
// opening played by the bot, the hero felled once the Kiln Mother is at ~40%) and a lost Boss Rush (felled at boss 2).
// Checks: the end screen shows, its cards sit in the middle (no more than ~1/3 of the screen blank above the button
// row), nothing runs off the screen, no page errors. Usage: npm run build && node tools/endshots.cjs <outDir>
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve('dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
let bad = 0;
const check = (what, ok) => { console.log(what, ok ? 'ok' : 'FAIL'); if (!ok) bad++; };
const layout = (page) => page.evaluate(() => {
  const end = document.querySelector('#end');
  const vis = [...end.querySelectorAll('#endTitle, #endSub, #endMastery, #endXp, #endBoss, #rewards, .end-foot button')].filter((e) => e.offsetParent && e.getBoundingClientRect().height > 0);
  const rs = vis.map((e) => e.getBoundingClientRect());
  const foot = document.querySelector('.end-foot').getBoundingClientRect();
  const body = rs.filter((r, k) => !vis[k].closest('.end-foot'));
  const bottom = Math.max(...body.map((r) => r.bottom));
  const off = [...end.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).map((e) => e.id || e.className);
  return { shown: !end.hidden, cls: end.className, top: Math.round(Math.min(...body.map((r) => r.top))), gap: Math.round(foot.top - bottom), h: innerHeight, off, text: document.querySelector('#endMastery').innerText.replace(/\n+/g, ' | ') + ' || ' + document.querySelector('#endXp').innerText.replace(/\n+/g, ' ') };
});
(async () => {
  const b = await chromium.launch();
  // 1. The lost opening.
  {
    const ctx = await b.newContext({ ...devices['iPhone 15 Pro Max'] });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?hd2d=0`);
    await page.waitForFunction(() => !!window.__ember);
    await page.waitForTimeout(800);
    for (let k = 0; k < 3; k++) { await page.touchscreen.tap(215, 520); await page.waitForTimeout(500); }
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 20000 });
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 4; });
    await page.waitForFunction(() => {
      const w = window.__ember.scene().world;
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      const boss = w.enemies.find((e) => e.alive && e.def.rank === 'boss');
      if (boss && w.state === 'running') { boss.hp = Math.min(boss.hp, boss.maxHp * 0.4); w.player.hp = 0; }
      return !document.querySelector('#end').hidden;
    }, null, { timeout: 300000, polling: 200 });
    await page.waitForTimeout(1500);
    const L = await layout(page);
    console.log('opening loss:', JSON.stringify(L));
    check('lost opening card shows', L.cls.includes('openloss') && /left/.test(L.text));
    check(`lost opening centred (top ${L.top}, gap ${L.gap} of ${L.h})`, L.top > 80 && L.gap < L.h / 3);
    check('nothing off screen', !L.off.length);
    await page.screenshot({ path: `${out}/pro-opening-loss.png` });
    check('page errors ' + errs.join('; '), !errs.length);
    await ctx.close();
  }
  // 2. A lost Boss Rush (felled at boss 2 of 3).
  {
    const ctx = await b.newContext({ ...devices['iPhone 15 Pro Max'] });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    const url = `http://127.0.0.1:${srv.address().port}/?seed=4&hd2d=0`;
    await page.goto(url);
    await page.waitForTimeout(600);
    await page.evaluate(() => {
      const h = window.__ember.hero();
      h.runs = Math.max(h.runs, 8); h.wins = Math.max(h.wins ?? 0, 5); h.maxTier = 4; h.level = Math.max(h.level, 8);
      localStorage.setItem('horders.hero.v1', JSON.stringify(h)); localStorage.setItem('horders.ui.board', '1');
    });
    await page.goto(url);
    await page.waitForTimeout(900);
    await page.evaluate(() => document.querySelector('[data-prep="board"]')?.click());
    await page.waitForTimeout(400);
    await page.evaluate(() => document.querySelector('[data-rush]').click());
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.warp = 3; });
    await page.waitForFunction(() => {
      const s = window.__ember.scene(); const w = s?.world; if (!w) return false;
      s.autopilot = true; s.warp = 3;
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      const i = w.enemies.findIndex((e) => e.alive && e.def.rank === 'boss');
      if (i >= 0 && w.state === 'running') { if (w.rush.leg === 0) { w.enemies[i].hp = 1; w.damageEnemy(i, 50, false); } else { w.player.hp = 0; } }
      return !document.querySelector('#end').hidden;
    }, null, { timeout: 300000, polling: 200 });
    await page.waitForTimeout(1500);
    const L = await layout(page);
    console.log('rush loss:', JSON.stringify(L));
    check('rush loss rows', /Fell here/.test(L.text) && /Not reached/.test(L.text));
    check(`rush loss centred (top ${L.top}, gap ${L.gap} of ${L.h})`, L.top > 80 && L.gap < L.h / 3);
    check('nothing off screen', !L.off.length);
    await page.screenshot({ path: `${out}/pro-rush-loss.png` });
    check('page errors ' + errs.join('; '), !errs.length);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
