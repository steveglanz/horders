// Screenshots the in-run Omen chips and the Court's Mood chip (next to the buff chips) and the tips a tap opens.
// The opening's title overlay (a fresh save) is hidden so the tap reaches the chip.
// Usage: npm run build && node tools/omenchipshots.cjs <outDir> [pro|small|desk]
const { chromium, devices } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
const size = process.argv[3] || 'pro';
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
const CTX = {
  pro: { ...devices['iPhone 15 Pro Max'] },
  small: { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  desk: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 },
};

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext(CTX[size]);
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&god=1`);
  await page.waitForTimeout(600);
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 15000 });
  await page.evaluate(() => {
    const s = window.__ember.scene();
    s.scene.restart({ opts: { seed: 5, cls: 'emberwright', dungeon: 'kiln', tier: 6, omens: ['warded', 'quickened', 'twiceFired'], heat: 'richHaul', invulnerable: true }, hud: s.hud, onEnd: () => {} });
  });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; const wk = document.getElementById('wake'); if (wk) wk.hidden = true; });
  const n = await page.evaluate(() => document.querySelectorAll('#omenChips button').length);
  if (n !== 4) errs.push(`chips: ${n}`);
  await page.screenshot({ path: path.join(out, `${size}-1-chips.png`) });
  if (size === 'desk') await page.click('#omenChips button');
  else await page.tap('#omenChips button');
  await page.waitForTimeout(300);
  const tip = await page.evaluate(() => { const t = document.getElementById('tip'); return t && !t.hidden ? t.textContent : ''; });
  if (!tip.includes('Warded')) errs.push(`tip: "${tip}"`);
  await page.screenshot({ path: path.join(out, `${size}-2-tap.png`) });
  // The last chip is the Court's Mood.
  if (size === 'desk') await page.click('#omenChips [data-heat]');
  else await page.tap('#omenChips [data-heat]');
  await page.waitForTimeout(300);
  const tip2 = await page.evaluate(() => { const t = document.getElementById('tip'); return t && !t.hidden ? t.textContent : ''; });
  if (!tip2.includes("The Court's Mood")) errs.push(`mood tip: "${tip2}"`);
  await page.screenshot({ path: path.join(out, `${size}-3-mood.png`) });
  console.log(size, 'tip:', tip, '| mood:', tip2, errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
})();
