// Checks seasons are off at launch (roadmap "Next batch" step 5): a fresh save and an old save with season marks,
// glows and a worn title show no season chip, sheet, box, In season badge or "Season" words on the hub.
// Usage: npm run build && node tools/seasonoffcheck.cjs [outDir]
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
let fail = 0;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [tag, vp] of [['phone', { width: 390, height: 844 }], ['se', { width: 320, height: 568 }]]) {
    for (const save of ['fresh', 'old']) {
      const ctx = await b.newContext({ viewport: vp, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
      await ctx.route('https://*.supabase.co/**', (r) => r.abort());
      const page = await ctx.newPage();
      const errs = [];
      page.on('pageerror', (e) => errs.push(e.message));
      await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=2`);
      await page.waitForTimeout(800);
      if (save === 'old') {
        await page.evaluate(() => {
          const h = window.__ember.hero();
          const week = Math.floor(Date.now() / (7 * 864e5));
          h.runs = 40; h.maxTier = 8; h.level = Math.max(h.level, 12);
          h.season = { id: Math.floor((week - 2968) / 6), marks: 500 * 16 + 230 };
          h.glows = ['tideSilver', 'hollowViolet'];
          h.titles = ['Delver of the Hollow Tide'];
          h.wear = { title: 'Delver of the Hollow Tide', glow: 'hollowViolet' };
          document.querySelector('[data-cls="bulwark"]')?.click(); document.querySelector('[data-cls="emberwright"]')?.click();
        });
        await page.waitForTimeout(300);
      }
      const r = await page.evaluate(() => {
        const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
        // Every hub pane's text, shown or not, so a folded sheet or tab can't hide a season line.
        const root = document.getElementById('title') || document.body;
        return {
          chip: !!document.querySelector('[data-prep="season"]'),
          box: !!document.querySelector('.box.season'),
          badge: !!document.querySelector('.insea, .insea-b'),
          words: (root.textContent.match(/[^.]{0,30}\bseasons?\b[^.]{0,30}/gi) || []),
          chips: [...document.querySelectorAll('.prep-chip')].filter(vis).map((e) => e.textContent.trim()),
        };
      });
      const bad = r.chip || r.box || r.badge || r.words.length || errs.length;
      if (bad) fail++;
      console.log(tag, save, bad ? 'FAIL' : 'PASS', JSON.stringify({ ...r, errors: errs }));
      await page.screenshot({ path: path.join(out, `${tag}-${save}-hub.png`) });
      await ctx.close();
    }
  }
  await b.close(); srv.close();
  console.log(fail ? `${fail} FAILED` : 'ALL PASS');
  process.exit(fail ? 1 : 0);
})();
