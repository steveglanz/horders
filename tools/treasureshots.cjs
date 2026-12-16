// Batch 7 step 1 (docs/design/later-places-items.md): the Journal's Treasures page with every place reached lists all
// 43 Treasures, at 390x844. Takes a shot per screenful of the sheet and checks the count, the 12 places and 44px rows.
// Usage: npm run build && node tools/treasureshots.cjs <outDir>
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
const PLACES = ['kiln', 'foundry', 'glarewell', 'hammerdeep', 'ashvents', 'coldmarrow', 'crucible', 'wrackline', 'pressworks', 'hoard', 'smeltery', 'flue'];
let bad = 0;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const url = `http://127.0.0.1:${srv.address().port}/?seed=2&god=1`;
  await page.goto(url);
  await page.waitForTimeout(700);
  await page.evaluate((places) => {
    const h = window.__ember.hero();
    h.runs = Math.max(h.runs, 40); h.maxTier = Math.max(h.maxTier, 16);
    h.deeds = { ...(h.deeds ?? {}), bosses: Object.fromEntries(places.map((p) => [p, 1])) }; h.bpBosses = [...places];
    // Four of the new Treasures held, one at rank 3, so the page shows found rows from the later places.
    const t = (id, slot, name, rule, rank) => ({ id: `jt-${id}`, slot, rarity: 'epic', ilvl: 20, name, stats: [{ stat: 'power', value: 9 }], ...rule, treasure: id, rank });
    h.inventory = [...(h.inventory ?? []).filter((i) => !String(i.id).startsWith('jt-')),
      t('forksHood', 'head', "Cousin Fork's Hood", { set: 'ventwalker' }, 1),
      t('pressmansApron', 'chest', "The Pressman's Apron", { mythic: 'pressTurn' }, 3),
      t('regentsSeal', 'trinket', "The Regent's Seal", { set: 'handover' }, 2),
      t('glutsSwallowedRing', 'ring', "Uncle Glut's Swallowed Ring", { mythic: 'crawExit' }, 1)];
    localStorage.setItem('horders.hero.v1', JSON.stringify(h));
  }, PLACES);
  await page.goto(url); await page.waitForTimeout(900);
  await page.evaluate(() => document.querySelector('[data-tab="hero"]')?.click()); await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('[data-journal]')?.click()); await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector('[data-jpage="treasures"]')?.click()); await page.waitForTimeout(400);
  const tr = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#sheetBody .tr-row')];
    const short = rows.filter((r) => (r.querySelector('summary') ?? r).getBoundingClientRect().height < 44).length;
    const places = [...document.querySelectorAll('#sheetBody [data-tplace]')].map((e) => e.dataset.tplace);
    const names = rows.filter((r) => r.classList.contains('on')).map((r) => r.querySelector('b')?.textContent);
    return { rows: rows.length, short, places, names, head: document.querySelector('#sheetBody .tr-head')?.textContent };
  });
  console.log('treasures', JSON.stringify(tr));
  if (tr.rows !== 43 || tr.short || tr.places.length !== 12 || !/of 43/.test(tr.head ?? '')) bad++;
  // One shot per screenful of the sheet's scroll.
  const scroller = await page.evaluateHandle(() => {
    let el = document.querySelector('#sheetBody');
    while (el && el.scrollHeight <= el.clientHeight + 2) el = el.parentElement;
    return el ?? document.scrollingElement;
  });
  const { sh, ch } = await scroller.evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight }));
  const n = Math.ceil(sh / ch);
  for (let k = 0; k < n; k++) {
    await scroller.evaluate((el, y) => { el.scrollTop = y; }, k * (ch - 60));
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(out, `treasures-43-${String(k + 1).padStart(2, '0')}.png`) });
  }
  // Open a later place's Treasure for its line and rank ladder.
  await page.evaluate(() => {
    const d = [...document.querySelectorAll('#sheetBody details.tr-row')].find((x) => /Pressman/.test(x.textContent));
    d?.querySelector('summary')?.click(); d?.scrollIntoView({ block: 'center' });
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, 'treasures-43-open.png') });
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  console.log('shots', n, 'sideways scroll', wide, 'errors', errs.length ? errs : 'none');
  if (wide || errs.length) bad++;
  await b.close(); srv.close();
  console.log(bad ? `FAIL ${bad}` : 'PASS');
  process.exit(bad ? 1 : 0);
})();
