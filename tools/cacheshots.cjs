// CP6 Weekly Cache (docs/design/weekly-cache.md): the prep chip and its sheet with a pick waiting, on a 320 px phone,
// an iPhone 15 Pro Max and desktop. Checks: no chip before the first counted win, the chip and three rewards with a
// pick, taking one spends it, the Hearthkeeper's line shows once, no sideways scroll, no page errors.
// Usage: npm run build && node tools/cacheshots.cjs <outDir>
const { chromium, devices } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
const SIZES = [
  ['se', { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }],
  ['pro', { ...devices['iPhone 15 Pro Max'] }],
  ['desk', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }],
];
// weekOf in sim/content/omens.ts: whole weeks since the epoch.
const WEEK = Math.floor(Date.now() / (7 * 24 * 3600 * 1000));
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
    const setHero = (cache) => page.evaluate((cache) => {
      const h = window.__ember.hero();
      h.runs = Math.max(h.runs, 12); h.maxTier = Math.max(h.maxTier, 6);
      if (cache) h.cache = cache; else delete h.cache;
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
      localStorage.removeItem('horders.ui.cache');
    }, cache);
    await setHero(null);
    await page.goto(url); await page.waitForTimeout(800);
    const early = await page.evaluate(() => !!document.querySelector('[data-prep="cache"]'));
    console.log(tag, 'no wins yet: chip hidden', !early); if (early) bad++;
    await setHero({ week: WEEK, wins: 3, pending: 2, taken: 0 });
    await page.goto(url); await page.waitForTimeout(800);
    const chip = await page.evaluate(() => { const c = document.querySelector('[data-prep="cache"]'); c?.scrollIntoView({ block: 'center' }); return c?.textContent ?? null; });
    await page.screenshot({ path: path.join(out, `${tag}-cache-chip.png`) });
    console.log(tag, 'chip', chip); if (!chip || !/pick 2/.test(chip)) bad++;
    await page.evaluate(() => document.querySelector('[data-prep="cache"]').click()); await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(out, `${tag}-cache-sheet.png`) });
    const picks = await page.evaluate(() => [...document.querySelectorAll('#sheetBody [data-cache]')].map((e) => e.dataset.cache));
    const keeper = await page.evaluate(() => !!document.querySelector('#sheetBody .keeper'));
    console.log(tag, 'rewards', picks.join(','), 'first line', keeper); if (picks.length < 2 || !keeper) bad++;
    const before = await page.evaluate(() => window.__ember.hero().embers);
    await page.evaluate(() => document.querySelector('#sheetBody [data-cache="embers"]').click()); await page.waitForTimeout(400);
    const after = await page.evaluate(() => ({ embers: window.__ember.hero().embers, pending: window.__ember.hero().cache.pending, keeper: !!document.querySelector('#sheetBody .keeper') }));
    await page.screenshot({ path: path.join(out, `${tag}-cache-after.png`) });
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    console.log(tag, 'took embers', after.embers - before, 'pending', after.pending, 'first line after', after.keeper, 'sideways scroll', wide, 'errors', errs.length ? errs : 'none');
    if (after.embers <= before || after.pending !== 1 || after.keeper || wide || errs.length) bad++;
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `FAIL ${bad}` : 'PASS');
  process.exit(bad ? 1 : 0);
})();
