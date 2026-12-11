// Top ten steps 9-10 (TOGETHER): the stack ring (Foundry, the Dowager Bellows) and the spread mark (Coldmarrow, the
// Banked Queen) in the 3D build at 390x844, paused while each is up. Usage: npm run build && node tools/togethershots.cjs <outDir>
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(path.resolve('dist'), decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const BOSSES = [['foundry', 'maelra', 5, 'ring'], ['coldmarrow', 'nhevra', 10, 'mark']];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.addInitScript(() => localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full' })));
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const url = `http://127.0.0.1:${srv.address().port}/?seed=5&god=1`;
  await page.goto(url);
  await page.waitForTimeout(600);
  // A hero past the opening, so Delve starts a plain run.
  await page.evaluate(() => {
    const h = window.__ember.hero();
    h.runs = Math.max(h.runs, 5); h.wins = Math.max(h.wins ?? 0, 3); h.maxTier = Math.max(h.maxTier, 10); h.level = Math.max(h.level, 12);
    localStorage.setItem('horders.hero.v1', JSON.stringify(h));
  });
  await page.goto(url);
  await page.waitForTimeout(800);
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 15000 });
  for (const [dungeon, boss, tier, what] of BOSSES) {
    await page.evaluate(({ dungeon, boss, tier }) => {
      const s = window.__ember.scene();
      s.scene.restart({ opts: { seed: 5, cls: 'emberwright', dungeon, route: [boss], tier, invulnerable: true }, hud: s.hud, onEnd: () => {} });
    }, { dungeon, boss, tier });
    await page.waitForTimeout(700);
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 2; });
    await page.waitForFunction(({ what }) => {
      const s = window.__ember.scene(); const w = s.world;
      const ok = what === 'ring' ? w.telegraphs.some((t) => t.alive && t.owner === -7 && t.t / t.dur > 0.45) : w.tgMarkT > 0 && w.tgMarkT < 2.2;
      return ok && !(s.warp = 0);
    }, { what }, { timeout: 120000, polling: 'raf' }).catch(() => errs.push(`timeout ${boss}`));
    await page.evaluate(() => { const s = window.__ember.scene(); s.paused = true; });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, `phone-${what}-${boss}.png`) });
  }
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
})();
