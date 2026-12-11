// Hub + menus at iPhone 15 Pro Max size (430x932 CSS px), for the clay restyle before/after.
//   npx vite build && node docs/ux/clay-hub/shots.cjs <outDir>
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'docs/ux/clay-hub/after';
fs.mkdirSync(out, { recursive: true });
const HERO = fs.readFileSync(path.resolve(process.env.HERO || 'tools/heroes/hero-t6.json'), 'utf8');
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: +(process.env.VW || 430), height: +(process.env.VH || 932) }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript((hero) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', hero); sessionStorage.setItem('seeded', '1'); } }, HERO);
  const page = await ctx.newPage();
  await page.route('https://*.supabase.co/**', (route) => {
    const u = new URL(route.request().url());
    const json = (b, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.pathname === '/auth/v1/signup') return json({ access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'u1' } });
    if (u.pathname === '/rest/v1/hero_saves' && route.request().method() === 'GET') return json([]);
    if (u.pathname.endsWith('/world_boss_status')) return json({ id: 1, name: 'Grandmother Slag', title: 'Mother of Kilns', hp: 312000, max_hp: 500000, omen: 'warded', fighters: 41, my_damage: 18400, unclaimed: [] });
    return json({}, 404);
  });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const shot = (n) => page.screenshot({ path: path.join(out, `${n}.jpg`), type: 'jpeg', quality: 80 });
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&god=1`);
  await page.waitForTimeout(1800);
  await shot('01-delve');
  await page.evaluate(() => { const t = document.getElementById('title'); t.scrollTop = t.scrollHeight; });
  await page.waitForTimeout(200); await shot('02-delve-scrolled');
  await page.evaluate(() => { document.getElementById('title').scrollTop = 0; });
  for (const [t, n] of [['hero', '03-hero'], ['group', '05-group']]) {
    if (!(await page.isVisible(`#tabbar [data-tab=${t}]`))) continue;
    await page.click(`#tabbar [data-tab=${t}]`); await page.waitForTimeout(250); await shot(n);
    if (t === 'hero') { await page.evaluate(() => { const t = document.getElementById('title'); t.scrollTop = 700; }); await page.waitForTimeout(200); await shot('04-hero-scrolled'); await page.evaluate(() => { document.getElementById('title').scrollTop = 0; }); }
  }
  await page.click('#tabbar [data-tab=delve]').catch(() => {}); await page.waitForTimeout(200);
  const chip = await page.$('.prep-chip');
  if (chip) { await chip.click(); await page.waitForTimeout(350); await shot('05b-chip-sheet'); await page.click('#sheet .sheet-x').catch(() => {}); await page.waitForTimeout(200); }
  await page.click('#setBtn').catch(() => errs.push('no setBtn')); await page.waitForTimeout(300); await shot('06-settings');
  await page.click('#settings .sheet-x').catch(() => {}); await page.waitForTimeout(200);
  await page.evaluate(() => document.getElementById('bagBtn').click()); await page.waitForTimeout(350); await shot('07-bags');
  const it = await page.$('#bagList [data-i]');
  if (it) { await it.click().catch(() => {}); await page.waitForTimeout(350); await shot('08-item'); }
  console.log(out, errs.length ? errs.join('; ') : 'no errors');
  await browser.close(); srv.close();
})();
