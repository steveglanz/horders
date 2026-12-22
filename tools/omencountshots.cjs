// Batch 14 fix 7e (18 Dec 2026): the tier line, the Omens chip and the Key sheet count the same Omens at tier 15, with
// a world boss Omen the week doesn't have (stubbed: this container has no backend) and without one.
// Usage: npx vite build && node tools/omencountshots.cjs <hero.json> <outDir>   (the batch 14 panel's h10-broken.json)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const heroFile = process.argv[2]; const out = path.resolve(process.argv[3] || 'tools/shots');
fs.mkdirSync(out, { recursive: true });
const hero = fs.readFileSync(heroFile, 'utf8');
const dist = path.resolve('dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
(async () => {
  const b = await chromium.launch();
  let bad = 0;
  for (const viewport of [{ width: 320, height: 568 }, { width: 430, height: 932 }]) {
    for (const boss of [true, false]) {
      const ctx = await b.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      await ctx.route('https://*.supabase.co/**', (r) => r.abort());
      await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
      const page = await ctx.newPage();
      const errs = []; page.on('pageerror', (e) => errs.push(e.message));
      await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0`);
      await page.waitForFunction(() => !!window.__ember?.hub());
      await page.waitForTimeout(600);
      const tag = `${viewport.width}x${viewport.height}-${boss ? 'boss' : 'noboss'}`;
      // Tier 15 in the Kiln; with `boss`, the world boss carries Warded (or the first Omen the week's tier 15 lacks).
      const tierLine = await page.evaluate((boss) => {
        const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 15;
        if (boss) h.bossOmen = () => 'warded';
        h.render();
        document.querySelector('#placePill')?.click();
        return { rule: document.querySelector('.tierrule')?.innerText ?? '', chip: document.querySelector('[data-prep="omens"]')?.innerText ?? '', pill: document.querySelector('.tp-omens')?.innerText ?? '' };
      }, boss);
      await page.waitForTimeout(400);
      await page.evaluate(() => document.querySelector('.tierrule')?.scrollIntoView({ block: 'center' }));
      await page.screenshot({ path: path.join(out, `${tag}-tier.png`) });
      await page.evaluate(() => document.querySelector('[data-prep="omens"]')?.click());
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(out, `${tag}-omens.png`) });
      await page.keyboard.press('Escape');
      await page.evaluate(() => document.querySelector('.sheet .close, [data-close]')?.click());
      await page.waitForTimeout(300);
      await page.evaluate(() => document.querySelector('[data-prep="key"]')?.click());
      await page.waitForTimeout(400);
      const key = await page.evaluate(() => ({ sub: document.querySelector('.key-sub')?.innerText ?? '', from: document.querySelector('.key-from')?.innerText ?? '', tiles: document.querySelector('.key-sub')?.querySelectorAll('.gtile').length ?? 0 }));
      await page.screenshot({ path: path.join(out, `${tag}-key.png`) });
      const n = (s) => Number((s.match(/(\d+) (?:in all|Omens?)/) || [])[1]);
      const chipN = n(tierLine.chip), ruleN = n(tierLine.rule), keyN = n(key.sub);
      const fromSum = key.from ? [...key.from.matchAll(/(\d+) (?:from|for)/g)].reduce((a, m) => a + Number(m[1]), 0) + (/world boss/.test(key.from) ? 1 : 0) : keyN;
      const ok = chipN === ruleN && n(tierLine.pill) === chipN && fromSum === keyN && key.tiles === keyN && !errs.length;
      if (!ok) bad++;
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${tag}: tier "${tierLine.rule}" | chip "${tierLine.chip}" | pill "${tierLine.pill}" | key "${key.sub.trim()}" (${key.tiles} icons) "${key.from}"${errs.length ? ` ERR ${errs[0]}` : ''}`);
      await ctx.close();
    }
  }
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
