// Batch 6 step 3 (15 Dec 2026): shoots a busy win and a loss end screen on a phone (320x568 and 430x932) from a real
// delve with made-up rewards (a level, a new Spark, a Deed, a Journal find, the Weekly Cache, the Key, embers, 3 items),
// and counts the text lines above the button row on the short screen (headline + #endBrief), plus which blocks show.
// Batch 15 step 12: the loss missed 4 blue casts, so its short screen must show the Quench tip (#endTip) on the front.
// Batch 15 step 13c: no empty band over a third of the screen (the biggest vertical gap between shown blocks, top and
// bottom edges included), up to 4 brief lines from 700 px high, a level-up win that names the skill it opened
// ("skill": the hero at level 2, Blink), and the opening's Home card ("home": Victory, hero level, Blink and Combustion).
// Batch 17 step 4: the loss is said on the loss screen (client/lossflow.ts) over #end: every #endBrief line and the tip
// must be on it, uncut, on screen, in the pixel fonts, with no scroll and no empty band over a third.
// Batch 17 step 6d: the Home card is on that screen too, so "home" reads its level row there.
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
  for (const viewport of [{ width: 320, height: 568 }, { width: 430, height: 932 }]) for (const kind of ['win', 'loss', 'skill', 'home']) {
    const win = kind !== 'loss';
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
    const res = await page.evaluate(([win, kind]) => {
      const sc = window.__ember.scene(); const w = sc.world; const saved = window.__ember.hero();
      // "skill" and "home": a level 2 hero (Blink opens at 2); "home" is the won opening, its bar as the opening had it.
      const hero = kind === 'skill' ? { ...saved, level: 2, openingFire: false } : kind === 'home' ? { ...saved, level: 2, openingFire: true, openingLosses: 0 } : saved;
      if (kind === 'home') { w.firstDelve = true; w.player.unlockLevel = 1; w.player.bonusSlots = undefined; }
      sc.scene.pause();
      w.victory = win; w.state = 'ended'; w.time = 241; if (!win) { w.bossSpawned = true; w.player.lastHurtBy = 'Chimney Pot'; w.player.interrupts = 0; w.player.castsMissed = 4; }
      const items = hero.inventory.slice(0, 3);
      const rewards = kind === 'home' ? { heroXp: 300, items: hero.inventory.slice(0, 1), levelsGained: 1, carriedEmbers: 45, embersGained: 45, blueprint: 'cinderTide' }
        : kind === 'skill' ? { heroXp: 300, items: hero.inventory.slice(0, 1), levelsGained: 1, carriedEmbers: 18 }
        : win
        ? { heroXp: 454, items, levelsGained: 1, carriedEmbers: 18, blueprint: 'cinderTide', cacheOpened: 1, cacheWins: 1, keyFrom: 2, keyTo: 3, keyEmbers: 6,
          collectionRewards: [{ name: 'Kilnstopper set', embers: 80, title: 'the Kilnstopper' }], achievements: [{ id: 'twiceBurned', name: 'Twice-Burned', embers: 40, title: 'Twice-Burned' }] }
        : { heroXp: 120, items: [], levelsGained: 0, carriedEmbers: 6, keyFrom: 1, keyTo: 1 };
      sc.hud.showEnd(w, rewards, hero);
      const vis = (sel) => { const e = document.querySelector(sel); return !!e && !!e.offsetParent && e.getBoundingClientRect().height > 0; };
      const lineCount = (e) => { if (!e || !e.offsetParent) return 0; const r = document.createRange(); r.selectNodeContents(e); return Math.round(e.getBoundingClientRect().height / (parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.25)); };
      const brief = [...document.querySelectorAll('#endBrief div')].filter((d) => d.offsetParent);
      return {
        sub: document.querySelector('#endSub').textContent, subLines: lineCount(document.querySelector('#endSub')),
        brief: brief.map((d) => d.textContent), briefCut: brief.filter((d) => d.scrollWidth > d.clientWidth + 1).map((d) => d.textContent),
        shows: Object.fromEntries(['#endCause', '#endMastery', '#endXp .note', '#endXp .meter', '#endParty', '#rewards', '#stats'].map((s) => [s, vis(s)])),
        key: document.querySelector('#endXp .keynote')?.textContent ?? '',
        // Batch 15 step 12: a loss's tip on the front (#endTip), its lines, and where it sits against the button row.
        tip: vis('#endTip') ? document.querySelector('#endTip').textContent : '', tipLines: lineCount(document.querySelector('#endTip')),
        tipAbove: vis('#endTip') && document.querySelector('#endTip').getBoundingClientRect().bottom <= document.querySelector('.end-foot').getBoundingClientRect().top,
        title: document.querySelector('#endTitle').textContent, homeLevel: [...document.querySelectorAll('#lossflow:not([hidden]) .lf-line.new')].map((e) => e.textContent).join(' / '),
      };
    }, [win, kind]);
    // Batch 15 step 13c: the biggest empty band, after the end screen's animations settle (measured on the shot's frame).
    const band = async () => page.evaluate(() => {
      const H = innerHeight;
      const sel = ['#endTitle', '#endSub', '#endBrief > div', '#endTip', '#endCause', '#endMastery', '#endDeeper', '#stats', '#endXp', '#endBoss', '#endShape', '#endTalents', '#endParty', '#rewards', '.end-foot button'];
      const boxes = sel.flatMap((q) => [...document.querySelectorAll(q)]).filter((e) => e.offsetParent && getComputedStyle(e).display !== 'none')
        .map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0 && r.bottom > 0 && r.top < H).map((r) => [Math.max(0, r.top), Math.min(H, r.bottom)]).sort((a, b) => a[0] - b[0]);
      let at = 0, gap = 0;
      for (const [t, b] of boxes) { gap = Math.max(gap, t - at); at = Math.max(at, b); }
      gap = Math.max(gap, H - at);
      return { px: Math.round(gap), share: gap / H };
    });
    await page.waitForTimeout(1800);
    const flow = win ? null : await page.evaluate(() => {
      const root = document.getElementById('lossflow');
      if (!root || root.hidden) return { bad: 'no loss screen' };
      const shown = [...root.querySelectorAll('.lf-head, .lf-lead, .lf-tip span, .lf-line span, button')].filter((e) => e.getClientRects().length);
      const texts = shown.map((e) => e.textContent.trim());
      const lines = [...document.querySelectorAll('#endBrief > div')].filter((d) => d.offsetParent).map((d) => d.textContent.trim()).concat(document.getElementById('endTip').textContent.trim());
      const missing = lines.filter((l) => l && !texts.includes(l));
      const cut = shown.filter((e) => { const r = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' || r.left < 0 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1; }).map((e) => e.textContent);
      const fonts = shown.map((e) => getComputedStyle(e).fontFamily.split(',')[0].replace(/"/g, '')).filter((f) => !['Jersey 10', 'Pixelify Sans', 'Silkscreen'].includes(f));
      const boxes = [...root.querySelectorAll('canvas.lf-art, p, .lf-kept, button')].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect()).sort((a, b) => a.top - b.top);
      let at = 0, gap = 0; for (const r of boxes) { gap = Math.max(gap, r.top - at); at = Math.max(at, r.bottom); }
      gap = Math.max(gap, innerHeight - at);
      const bad = [missing.length && `missing ${missing}`, cut.length && `cut ${cut}`, fonts.length && `fonts ${fonts}`, root.scrollHeight > root.clientHeight + 1 && 'scrolls', gap > innerHeight / 3 && `gap ${Math.round(gap)} px`].filter(Boolean).join('; ');
      return { bad, texts };
    });
    if (flow) { console.log(`${flow.bad ? 'FAIL' : 'ok  '} ${viewport.width}x${viewport.height}-loss screen: ${flow.bad || flow.texts.join(' | ')}`); if (flow.bad) bad++; }
    const tag = `${viewport.width}x${viewport.height}-${kind}`;
    await page.evaluate(() => document.querySelector('#end').scrollTo(0, 0));
    const gap = await band();
    await page.screenshot({ path: path.join(out, `${tag}.png`) });
    // The More view, for the record.
    await page.evaluate(() => (document.querySelector('#lossflow:not([hidden]) .lf-more') ?? document.getElementById('endMore')).click()); await page.waitForTimeout(400);
    await page.evaluate(() => document.querySelector('#end').scrollTo(0, 0));
    await page.screenshot({ path: path.join(out, `${tag}-more.png`), fullPage: false });
    const lines = res.subLines + res.brief.length;
    // 13c: a tall phone shows up to 4 brief lines (index.html #endBrief .tall), a short one 2; the headline makes one more.
    const maxLines = 1 + (viewport.height >= 700 ? 4 : 2);
    const gapOk = gap.share <= 1 / 3;
    // Batch 15 step 12: a loss (here 4 casts missed, none stopped) shows the Quench tip on the front, above the buttons, in at most 2 lines; a win shows none.
    const tipOk = win ? !res.tip : /Quench/.test(res.tip) && res.tipLines <= 2 && res.tipAbove;
    const ok = kind === 'home'
      ? res.title === 'Victory' && /Hero level 2!/.test(res.homeLevel) && /Blink and Combustion/.test(res.homeLevel) && gapOk && !errs.length
      : lines <= maxLines && tipOk && !res.briefCut.length && !res.shows['#endXp .note'] && !res.shows['#endMastery'] && gapOk && !errs.length
        && (kind !== 'skill' || res.brief.some((l) => /New skill: Blink/.test(l)));
    if (!ok) bad++;
    if (kind === 'home') { console.log(`${ok ? 'ok  ' : 'FAIL'} ${tag}: "${res.title}" "${res.sub}" | ${res.homeLevel} | biggest gap ${gap.px} px (${Math.round(gap.share * 100)}%)${errs.length ? ` ERR ${errs[0]}` : ''}`); await ctx.close(); continue; }
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${tag}: gap ${gap.px} px (${Math.round(gap.share * 100)}%) | ${lines} lines (headline ${res.subLines} + ${res.brief.length}) "${res.sub}" | ${res.brief.join(' | ')}${res.briefCut.length ? ` CUT: ${res.briefCut}` : ''} | tip: ${res.tip ? `"${res.tip}" (${res.tipLines} lines${res.tipAbove ? '' : ', UNDER the buttons'})` : 'none'} | key pill (More): ${res.key} | ${JSON.stringify(res.shows)}${errs.length ? ` ERR ${errs[0]}` : ''}`);
    await ctx.close();
  }
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
