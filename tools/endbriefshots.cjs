// Batch 6 step 3 (15 Dec 2026): shoots a busy win and a loss end screen on a phone (320x568 and 430x932) from a real
// delve with made-up rewards (a level, a new Spark, a Deed, a Journal find, the Weekly Cache, the Key, embers, 3 items),
// and counts the text lines above the button row on the short screen (headline + #endBrief), plus which blocks show.
// Batch 15 step 12: the loss missed 4 blue casts, so its short screen must show the Quench tip (#endTip) on the front.
// Usage: npx vite build && node tools/endbriefshots.cjs <hero.json> <outDir>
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
  for (const viewport of [{ width: 320, height: 568 }, { width: 430, height: 932 }]) for (const win of [true, false]) {
    const ctx = await b.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub());
    await page.waitForTimeout(600);
    await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'ashvents'; h.tier = 9; h.render(); document.getElementById('startBtn').click(); });
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 20000 });
    const res = await page.evaluate((win) => {
      const sc = window.__ember.scene(); const w = sc.world; const hero = window.__ember.hero();
      sc.scene.pause();
      w.victory = win; w.state = 'ended'; w.time = 241; if (!win) { w.bossSpawned = true; w.player.lastHurtBy = 'Chimney Pot'; w.player.interrupts = 0; w.player.castsMissed = 4; }
      const items = hero.inventory.slice(0, 3);
      const rewards = win
        ? { heroXp: 454, items, levelsGained: 1, carriedEmbers: 18, blueprint: 'cinderTide', cacheOpened: 1, cacheWins: 1, keyFrom: 2, keyTo: 3, keyEmbers: 6,
          collectionRewards: [{ name: 'Kilnstopper set', embers: 80, title: 'the Kilnstopper' }], achievements: [{ id: 'twiceBurned', name: 'Twice-Burned', embers: 40, title: 'Twice-Burned' }] }
        : { heroXp: 120, items: [], levelsGained: 0, carriedEmbers: 6, keyFrom: 1, keyTo: 1 };
      sc.hud.showEnd(w, rewards, hero);
      const vis = (sel) => { const e = document.querySelector(sel); return !!e && !!e.offsetParent && e.getBoundingClientRect().height > 0; };
      const lineCount = (e) => { if (!e || !e.offsetParent) return 0; const r = document.createRange(); r.selectNodeContents(e); return Math.round(e.getBoundingClientRect().height / (parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.25)); };
      const brief = [...document.querySelectorAll('#endBrief div')].filter((d) => d.offsetParent);
      return {
        sub: document.querySelector('#endSub').innerText, subLines: lineCount(document.querySelector('#endSub')),
        brief: brief.map((d) => d.innerText), briefCut: brief.filter((d) => d.scrollWidth > d.clientWidth + 1).map((d) => d.innerText),
        shows: Object.fromEntries(['#endCause', '#endMastery', '#endXp .note', '#endXp .meter', '#endParty', '#rewards', '#stats'].map((s) => [s, vis(s)])),
        key: document.querySelector('#endXp .keynote')?.textContent ?? '',
        // Batch 15 step 12: a loss's tip on the front (#endTip), its lines, and where it sits against the button row.
        tip: vis('#endTip') ? document.querySelector('#endTip').innerText : '', tipLines: lineCount(document.querySelector('#endTip')),
        tipAbove: vis('#endTip') && document.querySelector('#endTip').getBoundingClientRect().bottom <= document.querySelector('.end-foot').getBoundingClientRect().top,
      };
    }, win);
    await page.waitForTimeout(1800);
    const tag = `${viewport.width}x${viewport.height}-${win ? 'win' : 'loss'}`;
    await page.evaluate(() => document.querySelector('#end').scrollTo(0, 0));
    await page.screenshot({ path: path.join(out, `${tag}.png`) });
    // The More view, for the record.
    await page.evaluate(() => document.getElementById('endMore').click()); await page.waitForTimeout(400);
    await page.evaluate(() => document.querySelector('#end').scrollTo(0, 0));
    await page.screenshot({ path: path.join(out, `${tag}-more.png`), fullPage: false });
    const lines = res.subLines + res.brief.length;
    // Batch 15 step 12: a loss (here 4 casts missed, none stopped) shows the Quench tip on the front, above the buttons, in at most 2 lines; a win shows none.
    const tipOk = win ? !res.tip : /Quench/.test(res.tip) && res.tipLines <= 2 && res.tipAbove;
    const ok = lines <= 3 && tipOk && !res.briefCut.length && !res.shows['#endXp .note'] && !res.shows['#endMastery'] && !errs.length;
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${tag}: ${lines} lines (headline ${res.subLines} + ${res.brief.length}) "${res.sub}" | ${res.brief.join(' | ')}${res.briefCut.length ? ` CUT: ${res.briefCut}` : ''} | tip: ${res.tip ? `"${res.tip}" (${res.tipLines} lines${res.tipAbove ? '' : ', UNDER the buttons'})` : 'none'} | key pill (More): ${res.key} | ${JSON.stringify(res.shows)}${errs.length ? ` ERR ${errs[0]}` : ''}`);
    await ctx.close();
  }
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
