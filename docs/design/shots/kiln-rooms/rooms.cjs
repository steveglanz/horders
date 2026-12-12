const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = process.env.ROOT || '/home/user/horders'; const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, 'dist', decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(0);
const SHOTS = (process.env.SHOTS || '2:R0,14:R0,14:R6,2:R4').split(',');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  const url = `http://127.0.0.1:${srv.address().port}/?seed=5&god=1&hd2d=1`;
  await page.goto(url); await page.waitForTimeout(600);
  await page.evaluate(() => { const h = window.__ember.hero(); h.runs = Math.max(h.runs, 5); h.wins = Math.max(h.wins ?? 0, 3); h.maxTier = Math.max(h.maxTier, 12); h.level = Math.max(h.level, 12); localStorage.setItem('horders.hero.v1', JSON.stringify(h)); });
  await page.goto(url); await page.waitForTimeout(800);
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 60000 });
  for (const sh of SHOTS) {
    const [seed, room] = sh.split(':');
    await page.evaluate(([seed]) => { const s = window.__ember.scene(); s.scene.restart({ opts: { seed: Number(seed), cls: 'bulwark', dungeon: 'kiln', tier: 2, halls: true, invulnerable: true }, hud: s.hud, onEnd: () => {} }); }, [seed]);
    await page.waitForTimeout(2500);
    const info = await page.evaluate(([room]) => { const w = window.__ember.scene().world; const r = w.halls.rooms.find((q) => q.id === room); if (room !== 'R0') { const p = w.halls.packs.find((k) => w.halls.rooms[k.room] === r); const x = p ? p.x : r.x, y = (p ? p.y : r.y) + 200; w.player.x = w.player.px = x; w.player.y = w.player.py = y; } return { shape: r.shape, shapes: w.halls.rooms.map((q) => q.shape).join(',') }; }, [room]);
    await page.waitForTimeout(1500);
    console.log(sh, JSON.stringify(info));
    await page.screenshot({ path: path.join(out, `kiln-s${seed}-${room}-${info.shape}.png`) });
  }
  console.log('errors', errs.slice(0, 5));
  await b.close(); srv.close();
})();
