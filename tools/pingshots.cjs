// Top ten step 12 part 2 (bot pings): a Fill with bots party at Hammerdeep with a ping over each bot (kick, heal,
// taunt, low), in the default 3D look and the 2D look (?hd2d=0), desk + phone.
// Usage: npm run build && node tools/pingshots.cjs <outDir>
const { chromium, devices } = require('playwright');
const { runStarted } = require('./runlib.cjs');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(path.resolve('dist'), decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let bad = 0;
  for (const look of (process.env.LOOKS ?? '3d,2d').split(',')) for (const [tag, opt] of [['desk', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }], ['phone', { ...devices['iPhone 13'] }]]) {
    const ctx = await b.newContext(opt);
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const url = `http://127.0.0.1:${srv.address().port}/?seed=3&god=1${look === '2d' ? '&hd2d=0' : ''}`;
    await page.goto(url);
    await page.waitForTimeout(600);
    await page.evaluate(() => {
      const h = window.__ember.hero();
      h.runs = Math.max(h.runs, 12); h.wins = Math.max(h.wins ?? 0, 8); h.maxTier = Math.max(h.maxTier, 6); h.level = Math.max(h.level, 12);
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
    });
    await page.goto(url);
    await page.waitForTimeout(800);
    await page.evaluate(() => document.getElementById('startBtn').click());
    await runStarted(page, { ticks: 3 });
    // Straight into the Hammerdeep with three Fill bots (the place chooser is not what this checks).
    await page.evaluate(() => {
      const s = window.__ember.scene();
      s.scene.restart({ opts: { seed: 3, cls: 'emberwright', dungeon: 'hammerdeep', tier: 6, party: ['emberwright', 'bulwark', 'lumen', 'duskblade'], fillBots: 3, invulnerable: true }, hud: s.hud, onEnd: () => {} });
    });
    await page.waitForFunction(() => window.__ember.scene()?.world?.dungeonId === 'hammerdeep', null, { timeout: 60000 });
    await runStarted(page, { ticks: 3 });
    // Pull the bots in around the hero, then give each one a ping the way the sim would.
    const info = await page.evaluate(() => {
      const w = window.__ember.scene().world;
      const bots = [];
      for (let k = w.heroes.length - w.fillBots; k < w.heroes.length; k++) bots.push(k);
      const me = w.heroData(0).player;
      bots.forEach((k, j) => { const q = w.heroData(k).player; q.x = me.x - 110 + j * 110; q.y = me.y - 70; q.px = q.x; q.py = q.y; });
      return { fill: w.fillBots, cls: w.heroes.map((h) => h.cls), dungeon: w.dungeonId };
    });
    if (!info.fill) { console.log(look, tag, 'no bots', JSON.stringify(info)); bad++; await ctx.close(); continue; }
    await page.waitForTimeout(150);
    await page.evaluate(() => {
      const w = window.__ember.scene().world;
      const k0 = w.heroes.length - w.fillBots;
      const a = w.heroData(k0).player, b2 = w.heroData(k0 + 1)?.player, c = w.heroData(k0 + 2)?.player;
      a.interrupts = (a.interrupts ?? 0) + 1;
      if (b2) b2.healsGiven = (b2.healsGiven ?? 0) + 1;
      if (c) c.hp = c.maxHp * 0.2;
    });
    await page.waitForTimeout(700);
    await page.evaluate(() => window.__ember.scene().scene.pause());
    await page.waitForTimeout(400);
    const pings = await page.evaluate(() => JSON.stringify(window.__ember.scene().pingRecs));
    await page.screenshot({ path: path.join(out, `${look}-${tag}-pings.png`) });
    console.log(look, tag, JSON.stringify(info), pings, errs.length ? 'ERR ' + errs.join(' | ') : 'no errors');
    if (errs.length) bad++;
    await ctx.close();
  }
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
