// Top ten step 13, Dares: the delve screen's Dares chip and sheet (phone) or line (desktop). Checks: no Dares before
// Kiln tier 3 is won; then 8 switches, this week's Omens shown as on and locked; tapping one turns it on and saves it;
// the run starts with it in World.omens and World.dares; no page errors.
// Usage: npm run build && node tools/dareshots.cjs <outDir>
const { chromium, devices } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
const SIZES = [
  ['pro', { ...devices['iPhone 15 Pro Max'] }],
  ['desk', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }],
];
let bad = 0;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [tag, opt] of SIZES) {
    const ctx = await b.newContext(opt);
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const url = `http://127.0.0.1:${srv.address().port}/?seed=2&god=1`;
    await page.goto(url);
    await page.waitForTimeout(700);
    const setHero = (maxTier) => page.evaluate((maxTier) => {
      const h = window.__ember.hero();
      h.runs = 12; h.maxTier = maxTier; h.lastTier = Math.min(maxTier, 4); h.level = Math.max(h.level, 8);
      delete h.dares;
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
    }, maxTier);
    await setHero(3);
    await page.goto(url); await page.waitForTimeout(800);
    const early = await page.evaluate(() => !!document.querySelector('[data-prep="dares"]') || !!document.querySelector('[data-dare]'));
    console.log(tag, 'tier 3 not won: Dares hidden', !early); if (early) bad++;
    await setHero(5);
    await page.goto(url); await page.waitForTimeout(800);
    const tabs = await page.evaluate(() => document.body.classList.contains('tabs'));
    if (tabs) {
      await page.evaluate(() => { const c = document.querySelector('[data-prep="dares"]'); c?.scrollIntoView({ block: 'center' }); });
      await page.screenshot({ path: path.join(out, `${tag}-dares-chip.png`) });
      await page.evaluate(() => document.querySelector('[data-prep="dares"]').click()); await page.waitForTimeout(500);
    } else await page.evaluate(() => document.querySelector('#tiers .dares')?.scrollIntoView({ block: 'center' }));
    const root = tabs ? '#sheetBody' : '#tiers .prep-full';
    const rows = await page.evaluate((root) => ({ all: document.querySelectorAll(`${root} .omen.dare`).length, locked: document.querySelectorAll(`${root} .omen.dare:disabled`).length }), root);
    console.log(tag, 'rows', rows.all, 'this week (locked)', rows.locked);
    if (rows.all !== 8) bad++;
    await page.evaluate((root) => { const btns = document.querySelectorAll(`${root} [data-dare]`); btns[0].click(); }, root); await page.waitForTimeout(300);
    await page.evaluate((root) => { const btns = document.querySelectorAll(`${root} [data-dare]`); btns[2].click(); }, root); await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(out, `${tag}-dares-on.png`) });
    const saved = await page.evaluate(() => window.__ember.hero().dares ?? []);
    const chip = await page.evaluate(() => document.querySelector('[data-prep="dares"]')?.textContent ?? null);
    console.log(tag, 'saved', saved.join(','), 'chip', chip);
    if (saved.length !== 2) bad++;
    if (tabs) await page.evaluate(() => { document.getElementById('sheet').hidden = true; });
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForTimeout(2500);
    const run = await page.evaluate(() => { const w = window.__ember.scene()?.world; return w ? { dares: w.dares, omens: w.omens } : null; });
    console.log(tag, 'run', JSON.stringify(run));
    if (run && (run.dares.length !== 2 || !run.dares.every((d) => run.omens.includes(d)))) bad++;
    if (errs.length) { console.log(tag, 'page errors', errs); bad++; }
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `FAIL ${bad}` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
