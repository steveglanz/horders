// CP6 Journal (docs/design/journal.md): the hero card's Journal button and each of its three pages, on a 320 px
// phone, an iPhone 15 Pro Max and desktop. Also checks the Journal stays hidden on a save with one boss down.
// Replaces bookshots.cjs, deedshots.cjs and the hub half of seenshots.cjs (those books now live in the Journal).
// Usage: npm run build && node tools/journalshots.cjs <outDir>
const { chromium, devices } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
const SEEN = ['kiln:boss:draw', 'kiln:wave:ring', 'kiln:mark:Swift', 'kiln:event:caveIn', 'kiln:heat:richHaul', 'foundry:wave:ring', 'foundry:mark:Brood'];
const SIZES = [
  ['se', { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }],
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
    const setHero = (bosses) => page.evaluate(([seen, bosses]) => {
      const h = window.__ember.hero();
      h.runs = Math.max(h.runs, 12); h.maxTier = Math.max(h.maxTier, 5); h.seen = seen;
      h.deeds = { ...(h.deeds ?? {}), bosses }; h.bpBosses = Object.keys(bosses);
      h.collection = ['set:kilnbreaker:head', 'set:kilnbreaker:hands', 'mythic:giantsBane', 'fx:bankedFlame'];
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
      localStorage.removeItem('horders.ui.journal');
    }, [SEEN, bosses]);
    // One boss down: no Journal anywhere.
    await setHero({ kiln: 3 });
    await page.goto(url); await page.waitForTimeout(800);
    await page.evaluate(() => document.querySelector('[data-tab="hero"]')?.click()); await page.waitForTimeout(300);
    const early = await page.evaluate(() => !!document.querySelector('[data-journal], [data-book], [data-deeds], [data-prep="seen"]'));
    console.log(tag, 'one boss: journal hidden', !early); if (early) bad++;
    // Two bosses down: the Journal lights.
    await setHero({ kiln: 3, foundry: 1 });
    await page.goto(url); await page.waitForTimeout(800);
    await page.evaluate(() => document.querySelector('[data-tab="hero"]')?.click()); await page.waitForTimeout(300);
    await page.evaluate(() => document.querySelector('[data-journal]')?.scrollIntoView({ block: 'center' }));
    await page.screenshot({ path: path.join(out, `${tag}-journal-button.png`) });
    const btn = await page.evaluate(() => document.querySelector('[data-journal]')?.textContent ?? null);
    console.log(tag, 'button', btn); if (!btn) bad++;
    await page.evaluate(() => document.querySelector('[data-journal]').click()); await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(out, `${tag}-journal-places.png`) });
    await page.evaluate(() => document.querySelector('[data-jplace="foundry"]')?.click()); await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, `${tag}-journal-places-foundry.png`) });
    for (const p of ['finds', 'deeds']) {
      await page.evaluate((p) => document.querySelector(`[data-jpage="${p}"]`).click(), p); await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(out, `${tag}-journal-${p}.png`) });
    }
    const after = await page.evaluate(() => ({ newMark: !!document.querySelector('[data-journal] .jr-new'), keeper: !!document.querySelector('.jr-keeper') }));
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    console.log(tag, 'after opening: New mark', after.newMark, 'first line still shown', after.keeper, 'sideways scroll', wide, 'errors', errs.length ? errs : 'none');
    if (after.newMark || after.keeper || wide || errs.length) bad++;
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `FAIL ${bad}` : 'PASS');
  process.exit(bad ? 1 : 0);
})();
