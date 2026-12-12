const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = '/home/user/horders'; const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, 'dist', decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(0);
const VPS = [{ n: 'promax', width: 430, height: 932 }, { n: 'se', width: 320, height: 568 }];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const vp of VPS) {
  const ctx = await b.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const url = `http://127.0.0.1:${srv.address().port}/?seed=5&god=1&hd2d=1`;
  await page.goto(url); await page.waitForTimeout(600);
  await page.evaluate(() => { const h = window.__ember.hero(); h.runs = Math.max(h.runs, 5); h.wins = Math.max(h.wins ?? 0, 3); h.maxTier = Math.max(h.maxTier, 12); h.level = Math.max(h.level, 12); localStorage.setItem('horders.hero.v1', JSON.stringify(h)); });
  await page.goto(url); await page.waitForTimeout(800);
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 60000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.scene.restart({ opts: { seed: 3, cls: 'bulwark', dungeon: 'kiln', tier: 2, halls: true, invulnerable: true }, hud: s.hud, onEnd: () => {} }); });
  await page.waitForTimeout(2500);
  const info = await page.evaluate(() => { const w = window.__ember.scene().world; const c = w.halls.chest; if (!c) return null; w.player.x = w.player.px = c.x + 20; w.player.y = w.player.py = c.y + 190; return c; });
  console.log(vp.n, JSON.stringify(info));
  await page.waitForTimeout(1500); await page.screenshot({ path: path.join(out, `chest-${vp.n}-shut.png`) });
  await page.evaluate(() => { const w = window.__ember.scene().world; const c = w.halls.chest; w.player.x = w.player.px = c.x + 20; w.player.y = w.player.py = c.y + 60; });
  await page.waitForTimeout(500); await page.screenshot({ path: path.join(out, `chest-${vp.n}-opening.png`) });
  await page.evaluate(() => { const w = window.__ember.scene().world; const c = w.halls.chest; w.player.x = w.player.px = c.x + 20; w.player.y = w.player.py = c.y + 170; });
  await page.waitForTimeout(1500); await page.screenshot({ path: path.join(out, `chest-${vp.n}-open.png`) });
  console.log(await page.evaluate(() => JSON.stringify(window.__ember.scene().world.halls.chest)));
  const txt = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && /Chest opened/.test(e.textContent)).map((e) => { const r = e.getBoundingClientRect(); return `${e.id || e.className}: "${e.textContent}" ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}`; }));
  console.log(txt, 'errors', errs.slice(0, 3));
  await ctx.close();
  }
  await b.close(); srv.close();
})();
