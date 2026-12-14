// Top ten step 2 (Fusions): a draft holding a Fusion card and a part card whose other half
// you hold ("With your X: brings a stronger card"; 13 Dec clarity pass 7: a part whose half you lack shows no line), desk + phone.
// Usage: npm run build && node tools/fusionshots.cjs <outDir>
const { chromium, devices } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let bad = 0;
  for (const [tag, opt] of [['desk', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }], ['phone', { ...devices['iPhone 13'] }]]) {
    const ctx = await b.newContext(opt);
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const url = `http://127.0.0.1:${srv.address().port}/?seed=7&god=1`;
    await page.goto(url);
    await page.waitForTimeout(600);
    await page.evaluate(() => {
      const h = window.__ember.hero();
      h.runs = Math.max(h.runs, 5); h.wins = Math.max(h.wins ?? 0, 3); h.maxTier = Math.max(h.maxTier, 4); h.level = Math.max(h.level, 6);
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
    });
    await page.goto(url);
    await page.waitForTimeout(800);
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 15000 });
    await page.evaluate(() => {
      const s = window.__ember.scene(); const w = s.world;
      s.paused = true;
      w.talents = { searingBurn: 1, conflagration: 1, phoenixLance: 1 };
      w.state = 'draft';
      w.choices = [{ id: 'brushFire', nextRank: 1 }, { id: 'quickcast', nextRank: 1 }, { id: 'kindledGround', nextRank: 1 }];
      s.hud.draftShownFor = -1;
      s.hud.showDraft(w);
    });
    await page.waitForTimeout(700);
    const lines = await page.evaluate(() => [...document.querySelectorAll('#cards .card')].map((c) => c.querySelector('.fuse')?.textContent ?? ''));
    const want = ['Joins Searing Burn + Conflagration', 'With your Long Poker: brings a stronger card', ''];
    if (JSON.stringify(lines) !== JSON.stringify(want)) errs.push(`fuse lines ${JSON.stringify(lines)}`);
    await page.screenshot({ path: path.join(out, `${tag}-draft-fusion.png`) });
    console.log(tag, errs.length ? errs.join('\n') : 'no errors');
    bad += errs.length;
    await ctx.close();
  }
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
