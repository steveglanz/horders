// CP6 the Hearthkeeper's lines (docs/design/keeper-lines.md): the hub line after a delve on a 320 px phone, an
// iPhone 15 Pro Max and desktop. Checks: a fresh browser with an old save backfills (no line); a loss then shows
// 'loss1' once, it stays on a re-render, a reload moves on (said lines never come again); no sideways scroll, no errors.
// Usage: npm run build && node tools/keepershots.cjs <outDir>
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
let bad = 0;
const check = (tag, what, ok) => { console.log(tag, what, ok ? 'ok' : 'FAIL'); if (!ok) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [tag, opt] of SIZES) {
    const ctx = await b.newContext(opt);
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const url = `http://127.0.0.1:${srv.address().port}/?seed=2&god=1`;
    await page.goto(url); await page.waitForTimeout(700);
    const setHero = (f) => page.evaluate((f) => {
      const h = window.__ember.hero();
      Object.assign(h, f);
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
    }, f);
    const line = () => page.evaluate(() => { const el = [document.getElementById('keeperLine'), document.getElementById('townSay')].find((e) => e && !e.hidden && e.offsetParent); return el ? el.textContent : null; });
    const said = () => page.evaluate(() => JSON.parse(localStorage.getItem('horders.ui.keeper') || 'null'));
    await page.evaluate(() => localStorage.removeItem('horders.ui.keeper'));
    await setHero({ runs: 8, wins: 8, maxTier: 4, grit: undefined });
    await page.goto(url); await page.waitForTimeout(800);
    check(tag, 'old save backfills, no line', (await line()) === null && (await said())?.includes('openFoundry'));
    await setHero({ runs: 9, wins: 8, grit: { key: 'kiln:4', stacks: 1 } });
    await page.goto(url); await page.waitForTimeout(800);
    const l1 = await line();
    check(tag, `after a loss: "${l1}"`, !!l1 && l1.includes('You came back'));
    await page.evaluate(() => document.querySelector('[data-tab="hero"]')?.click());
    await page.evaluate(() => document.querySelector('[data-tab="delve"]')?.click());
    await page.evaluate(() => document.getElementById('townBack')?.click()); // phones: back to the town, where her bubble is
    check(tag, 'stays for the visit', (await line()) === l1);
    await page.evaluate(() => (document.getElementById('townSay')?.offsetParent ? document.getElementById('townSay') : document.getElementById('keeperLine'))?.scrollIntoView({ block: 'center' }));
    await page.screenshot({ path: `${out}/keeper-${tag}.png` });
    await page.goto(url); await page.waitForTimeout(800);
    const l2 = await line();
    check(tag, `reload moves on: "${l2}"`, l2 !== l1);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    check(tag, 'no sideways scroll', !wide);
    check(tag, `no page errors ${errs.join(' | ')}`, errs.length === 0);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `FAIL ${bad}` : 'PASS');
  process.exit(bad ? 1 : 0);
})();
