// CP4 Blueprints step 2: shots of the Forge's Blueprints list (bags, scrolled to it) and a draft with a Blueprint card
// marked. The hero holds three Emberwright Blueprints and one Cutwick one; one Emberwright one was picked already.
// Usage: npm run build && node tools/blueprintshots.cjs <outDir>
const { chromium, devices } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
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
      h.blueprints = ['cinderTide', 'emberRain', 'searingFocus', 'riposte'];
      h.bpBosses = ['kiln', 'foundry'];
      h.bpPicked = ['cinderTide'];
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
    });
    await page.goto(url);
    await page.waitForTimeout(800);
    await page.evaluate(() => document.getElementById('bagBtn').click());
    await page.waitForTimeout(400);
    const n = await page.evaluate(() => document.querySelectorAll('#bagList .bp-e').length);
    if (n !== 12) errs.push(`expected 12 chips (2 classes with finds), got ${n}`);
    await page.evaluate(() => { const f = document.querySelector('#bagList [data-f="plans"]'); if (f) f.open = true; (f ?? document.querySelector('#bagList .bp')?.previousElementSibling)?.scrollIntoView({ block: 'start' }); });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, `${tag}-forge-blueprints.png`) });
    // A draft with a Blueprint card: Ember Rain is held and never picked, so it carries the mark.
    await page.evaluate(() => { document.getElementById('bag').hidden = true; document.getElementById('startBtn').click(); });
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 15000 });
    await page.evaluate(() => {
      const s = window.__ember.scene(); const w = s.world;
      s.paused = true;
      w.state = 'draft';
      w.choices = [{ id: 'emberRain', nextRank: 1 }, { id: 'cinderTide', nextRank: 1 }, { id: 'extraOrb', nextRank: 1 }];
      s.hud.draftShownFor = -1;
      s.hud.showDraft(w);
    });
    await page.waitForTimeout(700);
    const marks = await page.evaluate(() => [...document.querySelectorAll('#cards .card .bpm')].map((e) => e.textContent));
    if (marks.join() !== 'Blueprint') errs.push(`marks ${JSON.stringify(marks)}`);
    await page.screenshot({ path: path.join(out, `${tag}-draft-blueprint.png`) });
    console.log(tag, errs.length ? errs.join('\n') : 'no errors');
    await ctx.close();
  }
  await b.close(); srv.close();
})();
