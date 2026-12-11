// The phone back gesture closes what is open over the town (client/backnav.ts), on an iPhone 15 Pro Max.
// Safari tab: the browser's back (page.goBack, what the edge swipe does) closes the Trade Hall, the bags, a sheet,
// one layer at a time, and never leaves the page. Closing by a button leaves no stale entry. Home-screen app
// (navigator.standalone): a swipe in from the left edge closes the open building.
// Usage: npm run build && node tools/backcheck.cjs <outDir>
const { chromium, devices } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
let bad = 0;
const check = (what, ok) => { console.log(what, ok ? 'ok' : 'FAIL'); if (!ok) bad++; };
const HERO = { runs: 14, wins: 12, maxTier: 7, level: 14, deeds: { bosses: { kiln: 3, foundry: 2 } } };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const open = async (standalone) => {
    const ctx = await b.newContext({ ...devices['iPhone 15 Pro Max'] });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    if (standalone) await ctx.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const url = `http://127.0.0.1:${srv.address().port}/?seed=2&god=1`;
    await page.goto(url); await page.waitForTimeout(700);
    await page.evaluate((f) => { const h = window.__ember.hero(); Object.assign(h, f); localStorage.setItem('horders.hero.v1', JSON.stringify(h)); }, HERO);
    await page.goto(url); await page.waitForTimeout(1500);
    await page.evaluate(() => { window.__same = 1; });
    return { ctx, page, errs, url };
  };
  const st = (page) => page.evaluate(() => ({
    tab: document.querySelector('.hub').dataset.tab, bag: !document.getElementById('bag').hidden,
    sheet: !document.getElementById('sheet').hidden, same: window.__same === 1,
  }));
  const back = async (page) => { await page.evaluate(() => history.back()); await page.waitForTimeout(350); };

  {
    const { ctx, page, errs } = await open(false);
    check('starts on the town', (await st(page)).tab === 'town');
    await page.click('#townPlates [data-b="trade"]'); await page.waitForTimeout(400);
    check('Trade Hall open', (await st(page)).tab === 'hero');
    await page.screenshot({ path: `${out}/back-1-trade.png` });
    await back(page);
    let s = await st(page);
    check(`back closes the Trade Hall ${JSON.stringify(s)}`, s.tab === 'town' && s.same);
    await page.screenshot({ path: `${out}/back-2-town.png` });
    await page.click('#townPlates [data-b="trade"]'); await page.waitForTimeout(300);
    await page.click('#townBack'); await page.waitForTimeout(400);
    await page.click('#townPlates [data-b="forge"]'); await page.waitForTimeout(400);
    check('Forge opens the bags', (await st(page)).bag);
    await back(page);
    s = await st(page);
    check(`back closes the bags, after a button close left no stale entry ${JSON.stringify(s)}`, !s.bag && s.tab === 'town' && s.same);
    await page.click('#townPlates [data-b="journal"]'); await page.waitForTimeout(400);
    check('Journal sheet open', (await st(page)).sheet);
    await back(page);
    s = await st(page);
    check(`back closes the Journal ${JSON.stringify(s)}`, !s.sheet && s.tab === 'town');
    await page.click('#placePill'); await page.waitForTimeout(400);
    await back(page);
    s = await st(page);
    check(`back closes the Delve sheet ${JSON.stringify(s)}`, s.tab === 'town');
    // Two layers: the Trade Hall, then the Journal from the hero card: one back each.
    await page.click('#townPlates [data-b="trade"]'); await page.waitForTimeout(300);
    await page.click('#heroCard [data-journal]'); await page.waitForTimeout(400);
    await back(page);
    s = await st(page);
    check(`first back closes only the Journal ${JSON.stringify(s)}`, !s.sheet && s.tab === 'hero');
    await back(page);
    s = await st(page);
    check(`second back closes the Trade Hall ${JSON.stringify(s)}`, s.tab === 'town' && s.same);
    check(`still the same page, never left it ${JSON.stringify(s)}`, s.same);
    check(`no page errors ${errs.join(' | ')}`, errs.length === 0);
    await ctx.close();
  }
  {
    const { ctx, page, errs } = await open(true);
    await page.click('#townPlates [data-b="long"]'); await page.waitForTimeout(400);
    check('Long Hall open (home-screen app)', (await st(page)).tab === 'group');
    const cdp = await ctx.newCDPSession(page);
    const pts = [[4, 400], [40, 402], [90, 405], [140, 408]];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pts[0][0], y: pts[0][1] }] });
    for (const [x, y] of pts.slice(1)) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(450);
    const s = await st(page);
    check(`edge swipe closes the Long Hall ${JSON.stringify(s)}`, s.tab === 'town');
    check(`no page errors ${errs.join(' | ')}`, errs.length === 0);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `FAIL ${bad}` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
