// Batch 8 step 4 (16 Dec 2026): the past-the-caps progress line on a win's short end screen and the Forge plate's
// "Refire ready", shot at 320x568 and 390x844 on a capped hero (the batch 7 panel's hour-10 save). Three wins: a new best
// Key, a plain tier-15 win as the save stands, and one with every worn piece at its cap and embers for a Refire; then
// Wick with the Forge plate. Batch 8 fix 9b adds 'gear' (the win after a Refire) and 'next' ("Refire ring: N of M embers"). Prints the short screen's lines and the plate text.
// Usage: npx vite build && node tools/pastcapsshots.cjs <hero.json> <outDir>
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
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) for (const kind of ['bestkey', 'plain', 'refire', 'gear', 'next']) {
    const ctx = await b.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub());
    await page.waitForTimeout(600);
    await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 15; h.render(); document.getElementById('startBtn').click(); });
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 20000 });
    const res = await page.evaluate((kind) => {
      const sc = window.__ember.scene(); const w = sc.world; const hero = window.__ember.hero();
      sc.scene.pause();
      w.victory = true; w.state = 'ended'; w.time = 201;
      // Batch 8 fix 9b: 'gear' = the win after a Refire (last shown gear score one lower); 'next' = nothing ready, no embers.
      const worn = Object.values(hero.equipped).map((id) => hero.inventory.find((i) => i.id === id)).filter(Boolean);
      if (kind === 'gear') hero.pastSeen = { gear: worn.reduce((a, i) => a + i.ilvl, 0) / worn.length - 1 };
      if (kind === 'next') { hero.embers = 0; delete hero.pastSeen; }
      if (kind === 'refire') { for (const id of Object.values(hero.equipped)) { const it = hero.inventory.find((i) => i.id === id); if (it) it.ilvl = 99; } hero.embers = 1e6; }
      const rewards = kind === 'bestkey'
        ? { heroXp: 0, items: [], levelsGained: 0, carriedEmbers: 22, keyFrom: 16, keyTo: 17, keyEmbers: 128, keyNewBest: true }
        : { heroXp: 0, items: [], levelsGained: 0, carriedEmbers: 22 };
      sc.hud.showEnd(w, rewards, hero);
      const brief = [...document.querySelectorAll('#endBrief div')].filter((d) => d.offsetParent);
      return { brief: brief.map((d) => d.innerText), cut: brief.filter((d) => d.scrollWidth > d.clientWidth + 1).map((d) => d.innerText) };
    }, kind);
    await page.waitForTimeout(1500);
    const tag = `${viewport.width}x${viewport.height}-${kind}`;
    await page.evaluate(() => document.querySelector('#end').scrollTo(0, 0));
    await page.screenshot({ path: path.join(out, `${tag}.png`) });
    let plate = '';
    if (kind === 'refire') {
      // Back to Wick with the same hero (every worn piece over the cap, embers for a Refire): the Forge plate.
      await page.evaluate(() => document.getElementById('menuBtn').click());
      await page.waitForTimeout(1500);
      await page.evaluate(() => window.__ember.hub().render());
      await page.waitForTimeout(800);
      plate = await page.evaluate(() => document.querySelector('.town-plate[data-b="forge"]')?.textContent ?? '(no plate)');
      await page.screenshot({ path: path.join(out, `${viewport.width}x${viewport.height}-town.png`) });
    }
    const ok = res.brief.length > 0 && !res.cut.length && !errs.length && (kind !== 'refire' || plate.includes('Refire'));
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${tag}: ${res.brief.join(' | ')}${res.cut.length ? ` CUT: ${res.cut}` : ''}${plate ? ` | Forge plate: ${plate}` : ''}${errs.length ? ` ERR ${errs[0]}` : ''}`);
    await ctx.close();
  }
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
