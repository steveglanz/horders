// Top ten step 16, "Look at your party" (client/inspect.ts): shots at 390x844 (iPhone 15-ish, dpr 2) of
// 1. the co-op lobby (two linked pages, ?localparty=1) and the sheet a tap on the other hero's seat opens (a real hero),
// 2. a Fill with bots end screen (the hub's picked group place) and the sheet a tap on a bot opens (gear + this delve's Sparks).
// Checks: the sheet opens, shows gear score + 6 slots, a Treasure is marked, the bot sheet lists Sparks, no page errors.
// Usage: npm run build && node tools/partyshots.cjs <outDir>
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve('dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
let bad = 0;
const check = (what, ok) => { console.log(what, ok ? 'ok' : 'FAIL'); if (!ok) bad++; };
const VP = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
// A seasoned hero with a worn Treasure, so the sheet has something to show.
const seed = () => {
  const h = window.__ember.hero();
  h.runs = Math.max(h.runs, 12); h.wins = Math.max(h.wins ?? 0, 8); h.maxTier = Math.max(h.maxTier, 6); h.level = Math.max(h.level, 12);
  const mk = (slot, rarity, ilvl, name, extra) => ({ id: 'ps-' + slot, slot, rarity, ilvl, name, stats: [{ stat: 'power', value: 4 }], ...extra });
  const items = [mk('weapon', 'epic', 34, "Taster's Ring", { treasure: 'tastersRing', rank: 2, slot: 'ring', id: 'ps-ring' }), mk('weapon', 'rare', 30, 'Banked Hammer'), mk('chest', 'uncommon', 24, 'Glazed Apron'), mk('head', 'common', 18, 'Kiln Cap')];
  for (const it of items) { h.inventory = h.inventory.filter((i) => i.id !== it.id); h.inventory.push(it); h.equipped[it.slot] = it.id; }
  localStorage.setItem('horders.hero.v1', JSON.stringify(h));
};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const errs = [];
  // ---- 1. lobby
  {
    const ctx = await b.newContext(VP);
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const A = await ctx.newPage(), B = await ctx.newPage();
    for (const [n, p] of [['A', A], ['B', B]]) p.on('pageerror', (e) => errs.push(n + ': ' + e.message));
    await A.goto(base + '?localparty=1&seed=5'); await A.waitForTimeout(600);
    await A.evaluate(seed);
    await A.goto(base + '?localparty=1&seed=5'); await B.goto(base + '?localparty=1&seed=5');
    await A.waitForTimeout(900);
    // The party box lives in the Group pane on phones (town hub); open whatever holds #hostBtn.
    const reveal = (p) => p.evaluate(() => {
      const host = document.getElementById('hostBtn') || document.getElementById('coop');
      if (host && host.offsetParent) return true;
      const plate = document.querySelector('[data-town="group"], [data-plate="group"], [data-tab="group"]');
      if (plate) plate.click();
      return !!plate;
    });
    await reveal(A); await reveal(B); await A.waitForTimeout(400);
    await A.evaluate(() => document.getElementById('hostBtn').click());
    const code = (await A.textContent('#partyCode')).trim();
    await B.evaluate((c) => { document.getElementById('joinCode').value = c; document.getElementById('joinBtn').click(); }, code);
    await A.waitForFunction(() => document.querySelectorAll('#coop li').length === 2, null, { timeout: 15000 }).catch(() => errs.push('link timeout'));
    await A.evaluate(() => document.getElementById('coop').scrollIntoView({ block: 'center' }));
    await A.waitForTimeout(200);
    await A.screenshot({ path: path.join(out, 'lobby-1-seats.png') });
    await A.evaluate(() => document.querySelectorAll('#coop li.seat')[1].click());
    await A.waitForTimeout(250);
    const s = await A.evaluate(() => ({ open: !document.getElementById('sheet').hidden, title: document.getElementById('sheetTitle').textContent, rows: document.querySelectorAll('#sheetBody .ins-row').length, text: document.getElementById('sheetBody').innerText }));
    check('lobby sheet opens on the guest (' + s.title + ')', s.open && s.rows === 6);
    check('lobby sheet marks the Treasure', /Treasure · rank 2/.test(s.text));
    check('lobby sheet says Sparks come in the delve', /Sparks are picked in the delve/.test(s.text));
    await A.screenshot({ path: path.join(out, 'lobby-2-sheet-real-hero.png') });
    await ctx.close();
  }
  // ---- 2. bot party end screen
  {
    const ctx = await b.newContext(VP);
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push('end: ' + e.message));
    const url = base + '?seed=3&hd2d=0';
    await page.goto(url); await page.waitForTimeout(600);
    await page.evaluate(seed);
    await page.goto(url); await page.waitForTimeout(900);
    const C = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (e) e.click(); return !!e; }, sel);
    await C('[data-d="hammerdeep"]'); await page.waitForTimeout(300);
    const fill = await page.evaluate(() => { const e = document.querySelector('[data-fill]'); return e ? e.getAttribute('aria-pressed') ?? e.className : null; });
    if (fill !== null && !/true|on/.test(fill)) await C('[data-fill]');
    await page.waitForTimeout(300);
    await page.evaluate(() => document.getElementById('startBtn').click());
    // A delve opens on its first Spark picks: take them, or the world never ticks.
    await page.waitForFunction(() => { const s = window.__ember.scene(); if (!s?.world) return false; s.autopilot = true; s.autoPick = true; return s.world.tick > 3; }, null, { timeout: 60000, polling: 300 });
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 4; });
    // Play until a bot has drafted a Spark or two.
    await page.waitForFunction(() => { const w = window.__ember.scene().world; const k = w.heroes.length - w.fillBots; return w.fillBots > 0 && Object.keys(w.heroData(k).talents).length >= 2; }, null, { timeout: 120000 }).catch(() => errs.push('bots drafted no Sparks'));
    await page.evaluate(() => { const w = window.__ember.scene().world; for (let j = 0; j < w.heroes.length; j++) w.heroData(j).player.hp = 0; });
    await page.waitForFunction(() => !document.getElementById('end').hidden, null, { timeout: 30000 }).catch(() => errs.push('no end screen'));
    await page.waitForTimeout(600);
    // The party row stands behind the loss card's See more.
    await page.evaluate(() => [...document.querySelectorAll('#lossflow button, #winflow button')].find((e) => /See more/.test(e.textContent))?.click());
    await page.waitForTimeout(400);
    const n = await page.evaluate(() => document.querySelectorAll('#endParty .ep').length);
    check(`end screen lists the other heroes (${n})`, n >= 1);
    await page.evaluate(() => { document.getElementById('endAll').open = true; document.getElementById('endParty').scrollIntoView({ block: 'center' }); });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(out, 'end-1-party-row.png') });
    await page.evaluate(() => document.querySelector('#endParty .ep:has(.pfbot)')?.click());
    await page.waitForTimeout(250);
    const s = await page.evaluate(() => ({ open: !document.getElementById('sheet').hidden, title: document.getElementById('sheetTitle').textContent, rows: document.querySelectorAll('#sheetBody .ins-row').length, sparks: document.querySelectorAll('#sheetBody .ins-sparks .chip').length, text: document.getElementById('sheetBody').innerText, z: (() => { const r = document.querySelector('#sheet .sheet-panel').getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + 30); return !!e?.closest('#sheet'); })() }));
    check('bot sheet opens over the end screen (' + s.title + ')', s.open && s.rows === 6 && s.z);
    check(`bot sheet lists this delve's Sparks (${s.sparks})`, s.sparks >= 1);
    check('bot sheet says it is a bot', /A bot ally/.test(s.text));
    await page.screenshot({ path: path.join(out, 'end-2-sheet-bot.png') });
    await ctx.close();
  }
  check('no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''), errs.length === 0);
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
