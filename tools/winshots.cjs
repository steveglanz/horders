// Kid playtest 13 Dec (issue 5): the win screen was a wall of rows on a phone. Plays a Kiln tier 1 delve (seeded
// hero-t4 save, autopilot, fake cloud with a world boss strike) to a win, then on each phone size checks:
//  - short screen: Victory, Hero XP and Loot show; stats, world boss, run chips, Sparks and mastery tiles are hidden;
//  - the "More about this delve" button shows them, "Show less" hides them again;
//  - nothing runs off the screen, no page errors.
// Wide screens: everything shows and there is no button.
//  - the button shows on the first screen, without a scroll (13 Dec), and opening scrolls to the new rows.
// Usage: npm run build && node tools/winshots.cjs <outDir>      (VPS=430x932,320x568,1280x800 SEED=4)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve('dist');
const VPS = (process.env.VPS || '430x932,320x568,1280x800').split(',').map((v) => v.split('x').map(Number));
const SEED = process.env.SEED || '4';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png', '.css': 'text/css' };
const srv = http.createServer((q, r) => {
  const f = path.join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
let bad = 0;
const check = (what, ok) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) bad++; };
const ROWS = ['#stats', '#endBoss', '#endShape', '#endTalents', '#endMastery .m-tiles'];
const look = (page) => page.evaluate((rows) => {
  const shown = (sel) => { const e = document.querySelector(sel); return !!e && !!e.offsetParent && e.getBoundingClientRect().height > 0; };
  const end = document.querySelector('#end');
  const off = [...end.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && e.offsetParent && (r.left < -1 || r.right > innerWidth + 1); }).map((e) => e.id || e.className);
  const more = document.querySelector('#endMore');
  return {
    title: document.querySelector('#endTitle').textContent, xp: shown('#endXp'), loot: shown('#rewards'),
    rows: Object.fromEntries(rows.map((s) => [s, shown(s)])), filled: Object.fromEntries(rows.map((s) => [s, !!document.querySelector(s)?.innerHTML.trim()])),
    more: shown('#endMore') ? more.textContent : '', off,
    // 13 Dec: the button must show without a scroll (it sits in the sticky button row) and nothing may cover it.
    moreInView: (() => { const r = more.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && more.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); })(),
    endTop: document.querySelector('#end').scrollTop,
    firstOpened: (() => { const e = [...document.querySelectorAll('#stats, #endBoss, #endShape, #endTalents')].find((x) => x.offsetHeight); if (!e) return null; const r = e.getBoundingClientRect(); return { id: e.id, top: Math.round(r.top) }; })(), scrollH: document.querySelector('#end').scrollHeight, h: innerHeight,
  };
}, ROWS);
(async () => {
  const b = await chromium.launch();
  const hero = fs.readFileSync(path.resolve('tools/heroes/matrix/emberwright/hero-t4.json'), 'utf8');
  for (const [W, H] of VPS) {
    const phone = W <= 560 || H <= 520;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: phone, hasTouch: phone });
    await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.route('https://*.supabase.co/**', async (route) => {
      const req = route.request(); const u = new URL(req.url());
      const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
      if (u.pathname === '/auth/v1/signup') return json({ access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'u1' } });
      if (u.pathname === '/rest/v1/hero_saves' && req.method() !== 'GET') return route.fulfill({ status: 201, body: '' });
      if (u.pathname.endsWith('/world_boss_status')) return json({ id: 1, name: 'Old Vorhulm', title: 'the Glutton', hp: 312000, max_hp: 500000, omen: 'warded', fighters: 41, my_damage: 0, unclaimed: [] });
      if (u.pathname.endsWith('/strike_world_boss')) return json({ ok: true, dealt: 4200, hp: 307800, max_hp: 500000, name: 'Old Vorhulm' });
      return json([]);
    });
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=${SEED}&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub() && document.getElementById('wake')?.hidden !== false, null, { timeout: 30000 });
    await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 1; h.render(); document.getElementById('startBtn').click(); });
    await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running', null, { timeout: 60000 });
    await page.waitForFunction(() => {
      const s = window.__ember.scene(); const w = s?.world; if (!w) return false;
      s.autopilot = true; s.autoPick = true; s.warp = 10;
      for (const h of w.heroes) h.player.hp = Math.max(h.player.hp, h.player.maxHp * 0.5);
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      return !document.querySelector('#end').hidden;
    }, null, { timeout: 400000, polling: 250 });
    await page.waitForTimeout(2500);
    const tag = `${W}x${H}`;
    const A = await look(page);
    console.log(tag, 'short:', JSON.stringify(A));
    check(`${tag} won`, A.title === 'Victory');
    check(`${tag} Hero XP and Loot show`, A.xp && A.loot);
    check(`${tag} rows filled (stats, world boss, chips, Sparks, tiles)`, Object.values(A.filled).every(Boolean));
    if (phone) {
      check(`${tag} short screen hides ${ROWS.join(', ')}`, Object.values(A.rows).every((v) => !v));
      check(`${tag} More button shows`, A.more === 'More about this delve');
      check(`${tag} More button on screen without a scroll`, A.endTop === 0 && A.moreInView);
    } else {
      check(`${tag} wide screen shows every row`, Object.values(A.rows).every(Boolean));
      check(`${tag} no More button`, !A.more);
    }
    check(`${tag} nothing off screen`, !A.off.length);
    await page.screenshot({ path: `${out}/win-${tag}${phone ? '-short' : ''}.png` });
    if (phone) {
      await page.evaluate(() => document.getElementById('endMore').click());
      await page.waitForTimeout(900);
      const B = await look(page);
      check(`${tag} More scrolls the opened rows into view (${JSON.stringify(B.firstOpened)})`, !!B.firstOpened && B.firstOpened.top >= -2 && B.firstOpened.top < B.h / 2);
      check(`${tag} Show less stays on screen`, B.moreInView);
      check(`${tag} More shows every row`, Object.values(B.rows).every(Boolean) && B.more === 'Show less');
      check(`${tag} nothing off screen (more)`, !B.off.length);
      await page.screenshot({ path: `${out}/win-${tag}-more.png`, fullPage: false });
      await page.evaluate(() => document.querySelector('#end').scrollTo(0, 99999));
      await page.screenshot({ path: `${out}/win-${tag}-more-bottom.png` });
      await page.evaluate(() => document.getElementById('endMore').click());
      const C = await look(page);
      check(`${tag} Show less hides them again`, Object.values(C.rows).every((v) => !v));
      console.log(tag, `page height short ${A.scrollH} vs more ${B.scrollH} (screen ${A.h})`);
    }
    check(`${tag} page errors ${errs.join('; ')}`, !errs.length);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
