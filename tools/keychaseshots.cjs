// Batch 14 fix 7c (18 Dec 2026): a capped hero's Key win whose loot is "none better", and the Key sheet's loot line, on a
// phone (320x568 and 430x932). The end screen's loot fold should carry "Win at Key +N here: better gear" under it, N the
// Key the sheet shows; with PICK=<n> (a lower Key) "Win Key +n: P% for better gear", P the sheet's own share (step 5zzh).
// Usage: npx vite build && node tools/keychaseshots.cjs <hero.json> <outDir>   (the batch 14 panel's h10-broken.json)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const heroFile = process.argv[2]; const out = path.resolve(process.argv[3] || 'tools/shots');
fs.mkdirSync(out, { recursive: true });
const saved = JSON.parse(fs.readFileSync(heroFile, 'utf8'));
if (process.env.PICK) saved.keyPick = { kiln: Number(process.env.PICK) };
const hero = JSON.stringify(saved);
const dist = path.resolve('dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
(async () => {
  const b = await chromium.launch();
  let bad = 0;
  for (const viewport of [{ width: 320, height: 568 }, { width: 430, height: 932 }]) {
    const ctx = await b.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub());
    await page.waitForTimeout(600);
    const tag = `${viewport.width}x${viewport.height}`;
    // The Key sheet for the Kiln.
    await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.render(); document.querySelector('[data-prep="key"]')?.click(); });
    await page.waitForTimeout(500);
    const hint = await page.evaluate(() => [...document.querySelectorAll('.box.key .hint')].map((e) => e.innerText).join(' | '));
    const key = await page.evaluate(() => document.querySelector('.box.key .key-badge b')?.textContent ?? '');
    await page.screenshot({ path: path.join(out, `${tag}-key.png`) });
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('.sheet .close, [data-close]')?.click());
    await page.waitForTimeout(300);
    // A Kiln delve ended as a Key +10 win whose loot is 6 bag pieces under what the hero wears.
    await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.render(); document.getElementById('startBtn').click(); });
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 20000 });
    const res = await page.evaluate(() => {
      const sc = window.__ember.scene(); const w = sc.world; const hero = window.__ember.hero();
      sc.scene.pause();
      w.victory = true; w.state = 'ended'; w.time = 190;
      const worn = new Set(Object.values(hero.equipped));
      const items = hero.inventory.filter((i) => !worn.has(i.id) && i.ilvl >= 38 && i.ilvl <= 42 && !i.treasure).slice(0, 6);
      sc.hud.showEnd(w, { heroXp: 0, items, levelsGained: 0, carriedEmbers: 22, keyFrom: 10, keyTo: 11, keyEmbers: 80 }, hero);
      const f = document.querySelector('#rewards .lootFold');
      return { fold: f?.innerText ?? '', chase: document.querySelector('#rewards .lootChase')?.innerText ?? '', cut: !!f && f.scrollWidth > f.clientWidth + 1 };
    });
    await page.waitForTimeout(1500);
    await page.evaluate(() => document.getElementById('endMore')?.click()); await page.waitForTimeout(400);
    await page.evaluate(() => document.querySelector('#rewards')?.scrollIntoView({ block: 'center' }));
    await page.screenshot({ path: path.join(out, `${tag}-end.png`) });
    const pct = hint.match(/about (\d+)% of wins/)?.[1];
    const want = pct ? `Win Key ${key}: ${pct}% for better gear` : `Win at Key ${key} here: better gear`;
    const ok = res.chase === want && !res.cut && !errs.length && hint.includes('iLvl');
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${tag}: key sheet "${hint}" | fold "${res.fold.replace(/\n/g, ' / ')}"${res.cut ? ' CUT' : ''}${errs.length ? ` ERR ${errs[0]}` : ''}`);
    await ctx.close();
  }
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
