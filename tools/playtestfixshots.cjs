// Playtest fixes from the 29 Nov CP4-CP6 panel (playtesters/reports/2026-11-29-cp4-cp6/SUMMARY.md): Treasure rank pips
// on Bags tiles, the Notice Board's "Your best" line, the Weekly Cache "Taken:" confirmation (cleared on reopen), the
// sheet close button staying on screen after scrolling the Journal's Treasures page, and the Quick Delve end line
// (time, today's best, rank from a stubbed submit_bounty reply) after an autopilot run. 320 px phone and Pro Max.
// Usage: npm run build && node tools/playtestfixshots.cjs <outDir>
const { chromium, devices } = require('playwright');
const http = require('http'); const fs = require('fs');
const html = fs.readFileSync(require('path').resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
const OUT = process.argv[2] || 'tools/shots'; fs.mkdirSync(OUT, { recursive: true });
const SIZES = [['se', { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], ['pro', { ...devices['iPhone 15 Pro Max'] }]];
const WEEK = Math.floor(Date.now() / (7 * 24 * 3600 * 1000));
const DAY = Math.floor(Date.now() / 864e5);
let bad = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [tag, opt] of SIZES) {
    const ctx = await b.newContext(opt);
    await ctx.route('https://*.supabase.co/**', (r) => {
      const u = r.request().url();
      if (u.includes('/auth/v1/signup')) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ access_token: 'a', refresh_token: 'r', expires_in: 3600, user: { id: 'u1' } }) });
      if (u.includes('/rpc/submit_bounty')) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, best: true, seconds: 100, rank: 3 }) });
      if (u.includes('/rpc/top_bounty')) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ day: DAY, tier: 1, top: [], me: null }) });
      return r.abort();
    });
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    const url = `http://127.0.0.1:${srv.address().port}/?seed=2&god=1&hd2d=0`;
    await page.goto(url); await page.waitForTimeout(700);
    // Hero: board open, a pick waiting, three Treasures at ranks 1-3 in the bags.
    await page.evaluate(([WEEK, DAY]) => {
      const h = window.__ember.hero();
      h.runs = 12; h.maxTier = 12; h.cache = { week: WEEK, wins: 1, pending: 1, taken: 1 };
      h.bountyDay = DAY; h.bountyBest = { day: DAY, seconds: 214 };
      const base = { slot: 'hands', ilvl: 14, rarity: 'legendary', stats: [{ stat: 'power', value: 8 }] };
      h.inventory = [...h.inventory,
        { ...base, id: 'tA', name: "Kiln Mother's Mitts", treasure: 'kilnMothersMitts', rank: 2, set: 'kilnbreaker' },
        { ...base, id: 'tB', slot: 'ring', name: "Taster's Ring", treasure: 'tastersRing', rank: 3, rarity: 'mythic', mythic: 'gluttonsGem' },
        { ...base, id: 'tC', slot: 'chest', name: 'Cork Ring', treasure: 'corkRing', rank: 1, rarity: 'epic' }];
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
      localStorage.setItem('horders.ui.board', '1'); localStorage.setItem('horders.ui.cache', '1');
    }, [WEEK, DAY]);
    await page.goto(url); await page.waitForTimeout(900);
    // 1. Bags: rank pips.
    await page.click('#tabbar [data-tab="bags"]'); await page.waitForTimeout(400);
    const pips = await page.evaluate(() => ['tA', 'tB', 'tC'].map((id) => { const t = document.querySelector(`[data-i="${id}"]`); return t ? [t.querySelectorAll('.itr i').length, t.querySelectorAll('.itr i.on').length, /Treasure rank/.test(t.getAttribute('aria-label'))] : null; }));
    ok(JSON.stringify(pips) === JSON.stringify([[3, 2, true], [3, 3, true], [3, 1, true]]), `${tag} bag pips ${JSON.stringify(pips)}`);
    const ov = await page.evaluate(() => { const t = document.querySelector('[data-i="tA"]'); const p = t.querySelector('.itr').getBoundingClientRect(); const r = t.getBoundingClientRect(); const n = t.querySelector('.inew')?.getBoundingClientRect(); const e = t.querySelector('.ie')?.getBoundingClientRect(); const hit = (a) => a && !(a.right <= p.left || a.left >= p.right || a.bottom <= p.top || a.top >= p.bottom); return p.left >= r.left && p.right <= r.right && !hit(n) && !hit(e); });
    ok(ov, `${tag} pips inside tile, clear of E and new dot`);
    await page.evaluate(() => document.querySelector('[data-i="tA"]').scrollIntoView({ block: 'center' }));
    await page.screenshot({ path: `${OUT}/${tag}-bags.png` });
    // 2. Notice Board: Quick Delve best + take a pick -> confirmation.
    await page.click('#tabbar [data-tab="delve"]'); await page.waitForTimeout(300);
    await page.evaluate(() => document.querySelector('[data-prep="board"]').click()); await page.waitForTimeout(400);
    const bestTxt = await page.evaluate(() => document.querySelector('#sheetBody .quick .row2')?.textContent);
    ok(/Your best 3:34/.test(bestTxt || ''), `${tag} board best: ${bestTxt}`);
    await page.evaluate(() => document.querySelector('#sheetBody [data-cache="embers"]').click()); await page.waitForTimeout(400);
    const done = await page.evaluate(() => document.querySelector('#sheetBody .cache-done')?.textContent);
    ok(/Taken: \+\d+ embers, in your purse/.test(done || ''), `${tag} cache confirm: ${done}`);
    await page.screenshot({ path: `${OUT}/${tag}-cache.png` });
    // Reopen: the line is gone.
    await page.evaluate(() => { document.querySelector('#sheet .sheet-x').click(); document.querySelector('[data-prep="board"]').click(); }); await page.waitForTimeout(300);
    ok(!(await page.$('#sheetBody .cache-done')), `${tag} confirm cleared on reopen`);
    await page.evaluate(() => document.querySelector('#sheet .sheet-x').click());
    // 3. Journal Treasures: scroll to the bottom, the close button stays on screen and closes.
    await page.evaluate(() => window.__ember.hub().openJournal('treasures')); await page.waitForTimeout(400);
    await page.evaluate(() => { const p = document.querySelector('#sheet .sheet-panel'); p.scrollTop = p.scrollHeight; }); await page.waitForTimeout(300);
    const xr = await page.evaluate(() => { const p = document.querySelector('#sheet .sheet-panel'); const x = document.querySelector('#sheet .sheet-x').getBoundingClientRect(); const r = p.getBoundingClientRect(); return { scrolled: p.scrollTop, inView: x.top >= r.top - 1 && x.bottom <= r.bottom, top: Math.round(x.top) }; });
    ok(xr.scrolled > 100 && xr.inView, `${tag} journal x in view after scroll ${JSON.stringify(xr)}`);
    await page.screenshot({ path: `${OUT}/${tag}-journal.png` });
    const xb = await page.$('#sheet .sheet-x'); const bb = await xb.boundingBox();
    await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.waitForTimeout(300);
    ok(await page.evaluate(() => document.getElementById('sheet').hidden), `${tag} tap x closes the sheet`);
    // 4. Quick Delve end screen: play today's run on autopilot.
    await page.evaluate(() => document.querySelector('[data-prep="board"]').click()); await page.waitForTimeout(300);
    await page.evaluate(() => document.querySelector('#sheetBody [data-bounty]').click()); await page.waitForTimeout(1500);
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.warp = 6; });
    const t0 = Date.now(); let shown = false;
    while (Date.now() - t0 < 240000) { shown = await page.evaluate(() => !document.getElementById('end').hidden); if (shown) break; await page.waitForTimeout(1000); }
    await page.waitForTimeout(1200);
    const end = await page.evaluate(() => document.getElementById('endXp')?.textContent || '');
    const win = await page.evaluate(() => document.getElementById('end').classList.contains('win'));
    ok(shown && (!win || /Quick Delve time \d+:\d\d/.test(end)), `${tag} end win=${win}: ${(end.match(/Quick Delve[^·]*(· \d+\w\w on today's board)?/) || [''])[0]}`);
    ok(!win || /3rd on today's board/.test(end), `${tag} rank line from board reply`);
    await page.screenshot({ path: `${OUT}/${tag}-end.png` });
    ok(!errs.length, `${tag} page errors ${errs.join(' | ')}`);
    const sw = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    ok(sw, `${tag} no sideways scroll`);
    await ctx.close();
  }
  await b.close(); srv.close(); console.log(bad ? `FAILED ${bad}` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
