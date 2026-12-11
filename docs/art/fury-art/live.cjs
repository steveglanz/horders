// Real Crack in the Bellows fight: drop her to 81%, let the heroes hit her at normal speed, shoot as it lands.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(process.argv[2]); const out = process.argv[3];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.addInitScript(() => localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full' })));
  const hero = fs.readFileSync(path.resolve('tools/heroes/hero-t8.json'), 'utf8');
  await ctx.addInitScript((h) => localStorage.setItem('horders.hero.v1', h), hero);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=3&god=1&hd2d=1`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 1; s.scene.restart({ opts: { cls: 'slagbinder', dungeon: 'foundry', tier: 4, invulnerable: true, seed: 3, route: ['maelra'], omens: [] }, hud: s.hud, onEnd: () => {} }); });
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 2 && window.__ember.scene().hd2d, null, { timeout: 300000 });
  await page.waitForFunction(() => { const w = window.__ember.scene().world; const e = w.enemies[w.bossIndex]; return e && e.alive && e.kind === 'maelra'; }, null, { timeout: 300000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; const w = s.world; const e = w.enemies[w.bossIndex]; e.hp = e.maxHp * 0.805; });
  await page.waitForFunction(() => { const w = window.__ember.scene().world; return w.time < w.furyCrackUntil; }, null, { timeout: 120000, polling: 16 });
  for (const ms of [60, 400, 1200]) { await page.waitForTimeout(ms === 60 ? 60 : ms - 60); await page.screenshot({ path: path.join(out, `live-crack-${ms}.png`) }); }
  console.log(await page.evaluate(() => [document.getElementById('vignette')?.className, document.body.innerText.match(/Cracked[^\n]*/)?.[0]]), errs.join('|') || 'no errors');
  await b.close(); srv.close();
})();
