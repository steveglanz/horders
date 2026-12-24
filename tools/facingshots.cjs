// Do foes face the hero in the 3D look? Puts one foe of a kind 90 px to each side of a standing hero in a real delve,
// lets both walk in, and crops the shot round the three. Both foes should show their front to the hero.
// Usage: npm run build && node tools/facingshots.cjs <outDir>   (ONLY=cinderhound,andiron; DIST=)
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
fs.mkdirSync(out, { recursive: true });
const dist = process.env.DIST || 'dist';
const srv = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  const f = path.join(dist, p === '/hd2d.js' ? 'hd2d.js' : 'index.html');
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' });
  r.end(fs.readFileSync(path.resolve(f)));
}).listen(0);
// The kinds whose free sprites are drawn facing left in their packs, with the place each lives in.
const CASES = [['cinderhound', 'kiln'], ['andiron', 'hammerdeep'], ['bandedJar', 'hammerdeep'], ['filings', 'hammerdeep'], ['smoker', 'ashvents']];
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.addInitScript((h) => localStorage.setItem('horders.hero.v1', h), fs.readFileSync(path.resolve(__dirname, 'heroes/hero-t8.json'), 'utf8'));
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&god=1&hd2d=1`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
  for (const [kind, dungeon] of CASES.filter(([k]) => !ONLY || ONLY.includes(k))) {
    await page.evaluate((dungeon) => { const s = window.__ember.scene(); s.scene.restart({ opts: { seed: 13, cls: 'bulwark', dungeon, tier: 4, invulnerable: true }, hud: s.hud, onEnd: () => {} }); }, dungeon);
    await page.waitForFunction((d) => { const s = window.__ember.scene(); return s?.world?.dungeonId === d && s.world.tick > 2 && s.hd2d; }, dungeon, { timeout: 120000 });
    await page.waitForTimeout(2500);
    const from = await page.evaluate((kind) => {
      const s = window.__ember.scene(), w = s.world, p = w.player;
      s.autopilot = false;
      window.__two = [-90, 90].map((dx) => { const i = w.spawn(kind, p.x + dx, p.y); return i; });
      for (const i of window.__two) w.enemies[i].hp = w.enemies[i].maxHp = 1e6;
      return window.__two.map((i) => Math.round(w.enemies[i].x - p.x));
    }, kind);
    await page.waitForFunction((t0) => window.__ember.scene().world.time > t0, await page.evaluate(() => window.__ember.scene().world.time + 0.35), { timeout: 60000 });
    const at = await page.evaluate(() => {
      const s = window.__ember.scene(), w = s.world, p = w.player; s.warp = 0;
      const q = s.hd2d.project(p.x, p.y);
      return { q: [q.x, q.y], now: window.__two.map((i) => Math.round(w.enemies[i].x - p.x)) };
    });
    await page.waitForTimeout(500);
    const k = await page.evaluate(() => { const c = window.__ember.scene().game.canvas; return c.getBoundingClientRect().width / c.width; });
    const cx = at.q[0], cy = at.q[1];
    console.log(kind, 'x from the hero', from, '->', at.now, 'hero at', cx, cy, 'canvas k', k);
    await page.screenshot({ path: path.join(out, `${kind}.png`), clip: { x: Math.max(0, Math.min(390 - 260, cx - 130)), y: Math.max(0, cy - 120), width: 260, height: 180 } });
    await page.evaluate(() => { window.__ember.scene().warp = 1; });
  }
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
  process.exitCode = errs.length ? 1 : 0;
})();
