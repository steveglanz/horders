// Batch 16 step 5zzzzu (docs/design/mystery.md): a hero past their first 5 delves is told nothing about how to play. Plays
// the hour-10 save as it is (`past`, 150 delves) and as a newcomer (`new`, 2 delves, no tip seen), and reads:
//   bags    the Bags and Forge, an item's card and the Hero page: no explainer for `past`, all of them for `new`
//   draft   a Spark stop: nothing under the cards for `past`, how to pick for `new`
//   loss, win  the end screen with More open: no lesson for `past`, only what hurt most
// Usage: npm run build && node tools/noanswers5zzzzu.cjs <outDir>     (VPS=390x844,320x568 WHO=past,new)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots/noanswers');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve('dist');
const VPS = (process.env.VPS || '390x844,320x568').split(',').map((v) => v.split('x').map(Number));
const WHO = (process.env.WHO || 'past,new').split(',');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png', '.css': 'text/css' };
const srv = http.createServer((q, r) => {
  const f = path.join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
let bad = 0;
const check = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) bad++; };
const save = JSON.parse(fs.readFileSync(path.resolve('tools/heroes/hero-h10-keys.json'), 'utf8'));
/** The explainers a newcomer gets and nobody else does. */
const EXPLAINS = /how hard a place is|is the average (iLvl|item level)|buttons are embers|Upgrade raises|weakest bonus stat|past your Forge cap|gear score counts|is permanent|Tap a piece|Tap an item|Tap a card|Hold it for details|iLvl is item level|A Key is|Sparks are power-ups/;
const ORDERS = /Stop blue casts|Walk out|Stand in gold|step back|Watch |Save |Win the next|Win a higher|get into/;

(async () => {
  const b = await chromium.launch();
  await Promise.all(VPS.flatMap((vp) => WHO.map((who) => [vp, who])).map(async ([[W, H], who]) => {
    const past = who === 'past', tag = `${W}-${who}`;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const hero = past ? { ...save, tipsSeen: [] } : { ...save, runs: 2, wins: 2, tipsSeen: [] };
    await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(hero));
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.route('https://*.supabase.co/**', (r) => r.abort());
    const shot = (n) => page.screenshot({ path: `${out}/${tag}-${n}.png` });
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=4&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub() && document.getElementById('wake')?.hidden !== false, null, { timeout: 60000 });

    const bags = await page.evaluate(() => { const h = window.__ember.hub(); h.render(); h.openBag(); document.getElementById('bag').hidden = false; return document.getElementById('bagList').innerText; });
    await page.waitForTimeout(500);
    await shot('bags');
    const [card, cardAll] = await page.evaluate(() => { document.querySelector('#bagList [data-i]').click(); const s = document.getElementById('sheet'); return [s.innerText, s.textContent]; });
    await page.waitForTimeout(500);
    await shot('item');
    const heroPage = await page.evaluate(() => document.getElementById('heroCard').textContent);
    for (const [n, t] of [['Bags', bags], ['item card', card], ['Hero page', heroPage]]) check(EXPLAINS.test(t) !== past, `${tag} ${n}: ${past ? 'no explainer' : 'explains'} (${EXPLAINS.exec(t)?.[0] ?? 'none'})`);
    check(/Temper swaps|Temper rerolls|Temper gives|Refire to|Upgrade to/.test(cardAll), `${tag} the item card still says what its buttons do now`);

    for (const end of ['loss', 'win']) {
      await page.reload();
      await page.waitForFunction(() => !!window.__ember?.hub() && document.getElementById('wake')?.hidden !== false, null, { timeout: 60000 });
      await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 9; h.render(); document.getElementById('startBtn').click(); });
      await page.waitForFunction(() => { const w = window.__ember.scene()?.world; return w && w.state !== 'ready' && w.time >= 0; }, null, { timeout: 120000 });
      if (end === 'loss') {
        await page.waitForFunction(() => { const w = window.__ember.scene().world; if (w.state === 'draft') return !document.getElementById('draft').hidden; if (w.state === 'running') { w.player.level++; w.player.pendingLevels = 1; w.openDraft(); } return false; }, null, { timeout: 60000, polling: 300 });
        await page.waitForTimeout(600);
        const d = await page.evaluate(() => `${document.getElementById('draftLevel').innerText} ${document.getElementById('draftHint').innerText}`);
        await shot('draft');
        check(EXPLAINS.test(d) !== past, `${tag} Spark stop: "${d.replace(/\s+/g, ' ')}"`);
      }
      // A run that earns a lesson: red marks not dodged, casts not stopped, most health lost to one boss's move.
      await page.waitForFunction((won) => {
        const w = window.__ember.scene().world;
        if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
        if (w.state === 'running') {
          Object.assign(w.player, { tells: 10, dodges: 2, castsMissed: 5, interrupts: 2, lastHurtBy: 'Ashbuck', hurtBy: { Ashbuck: 80, Crock: 20 }, hurtMoves: { Ashbuck: { 'Ground Pound': 70 } } });
          if (won) { w.victory = true; w.time = 100; } else w.player.hp = 0;
        }
        return !document.getElementById('end').hidden;
      }, end === 'win', { timeout: 120000, polling: 200 });
      await page.waitForTimeout(1500);
      if (end === 'win') {
        const splash = await page.evaluate(() => [...document.querySelectorAll('#winflow .wf-hint')].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => e.textContent).join());
        await shot('win-splash');
        check((splash === '') === past, `${tag} win: tap words "${splash}"`);
      }
      const r = await page.evaluate((end) => {
        document.querySelector('#winflow:not([hidden]) .wf-more, #lossflow:not([hidden]) .lf-more')?.click();
        document.getElementById('endAll').open = true; document.getElementById('endTiles').scrollIntoView({ block: 'center' });
        return { lesson: document.querySelector(end === 'win' ? '#endTiles .m-lesson' : '#endMastery .m-lesson')?.textContent ?? '', cause: document.getElementById('endCause').textContent, open: document.getElementById('endTiles').checkVisibility(), all: document.getElementById('end').textContent };
      }, end);
      await page.waitForTimeout(400);
      await shot(end);
      check(r.open, `${tag} ${end}: More opens the card`);
      check(past ? (end === 'win' ? /^In the last fight, hurt most by Ashbuck/.test(r.lesson) : r.lesson === '') && !ORDERS.test(r.all) && !EXPLAINS.test(r.all) : r.lesson !== '', `${tag} ${end}: lesson "${r.lesson}" (${ORDERS.exec(r.all)?.[0] ?? ''}${EXPLAINS.exec(r.all)?.[0] ?? ''})`);
      if (end === 'loss') check(/^Hurt most by Ashbuck/.test(r.cause), `${tag} ${end}: still says what happened ("${r.cause}")`);
    }
    check(!errs.length, `${tag} no page errors ${errs.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
