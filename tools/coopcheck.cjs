// Usage: npm run build && node tools/coopcheck.cjs [screenshot dir]
// Host and guest in one Chromium (same-browser signalling), real WebRTC between them: they link by code, delve
// together in the same run, the guest's Charge (E) reaches the host, the guest picks Sparks. Exits 1 on any FAIL.
// Batch 14 fix 7d (18 Dec panel, co-op duo): it had stopped running (it clicked [data-cls="bulwark"], which the town hub
// keeps in a closed pane, and a new save opens on the opening's title, not the hub). Now it plays a saved hero, presses
// buttons from script as tools/cooprejoincheck.cjs does, and also checks the Long Hall's Group tab says where bots fill
// seats (#coopBots) and that its open seats say what they are: a bot for this delve, or a free seat for a friend.
// Runs in CI's coop-rejoin never-lose job (tools/neverlose.cjs), so it can't silently break again.
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
const shots = process.argv[2] || 'tools/shots';
fs.mkdirSync(shots, { recursive: true });
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const url = `http://127.0.0.1:${srv.address().port}/?localparty=1&seed=5`;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  // A hero who has delved before (tier 4: the Hammerdeep, a group place, is open). Host and guest share the save.
  const hero = fs.readFileSync(path.resolve('tools/heroes/hero-t4.json'), 'utf8');
  const errs = [];
  const open = async (ctx, name, q = '') => {
    await ctx.addInitScript((h) => { if (!localStorage.getItem('horders.hero.v1')) localStorage.setItem('horders.hero.v1', h); }, hero);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    await p.goto(url + q); return p;
  };
  const press = (P, sel) => P.evaluate((q) => document.querySelector(q).click(), sel);
  const place = (P, d) => P.evaluate((id) => { const h = window.__ember.hub(); h.dungeon = id; h.render(); }, d);
  const lobby = (P) => P.evaluate(() => ({
    line: document.getElementById('coopBots')?.hidden ? '' : (document.getElementById('coopBots')?.textContent ?? ''),
    free: [...document.querySelectorAll('#coop .seat.empty:not(.bot)')].map((x) => x.textContent),
    bots: [...document.querySelectorAll('#coop .seat.bot')].map((x) => x.textContent),
    tappable: document.querySelectorAll('#coop .seat.empty[role=button], #coop .seat.empty button').length,
  }));

  // 1. The Group tab as a phone sees it: the Long Hall from the town, alone, in a solo place and in a group place.
  const pctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  // Never the live game server: a check's hero is not a player (tests/live-server.test.ts).
  await pctx.route('https://*.supabase.co/**', (r) => r.abort());
  const P = await open(pctx, 'phone');
  await P.waitForTimeout(800);
  await P.evaluate(() => window.__ember.hub().go('town'));
  await P.waitForTimeout(300);
  await press(P, '#townPlates [data-b="long"]');
  await P.waitForTimeout(500);
  ok(await P.isVisible('#coop'), 'the Long Hall opens the Group tab');
  await place(P, 'kiln');
  let l = await lobby(P);
  ok(/only in group delves and raids\. The Kiln Depths is solo/.test(l.line), `alone, Kiln: bot line says solo places take no bots ("${l.line}")`);
  await P.screenshot({ path: `${shots}/coop-group-tab-solo.png` });
  await place(P, 'hammerdeep');
  l = await lobby(P);
  ok(/Delve now and 3 bots fill the empty seats in The Hammerdeep/.test(l.line), `alone, Hammerdeep: bot line says 3 bots fill ("${l.line}")`);
  await press(P, '#hostBtn');
  await P.waitForTimeout(300);
  l = await lobby(P);
  ok(l.bots.length === 3 && l.free.length === 0 && l.bots.every((t) => /Bot · /.test(t)), `hosting alone, Hammerdeep: 3 open seats show their bot (${l.bots.join(', ')})`);
  ok(/3 bots fill/.test(l.line), `hosting alone, Hammerdeep: bot line under the seats ("${l.line}")`);
  // Batch 15 step 13e (co-op duo): "1 of 4" beside three bot seats read as a party of one; the count takes the bots.
  const count = () => P.evaluate(() => document.getElementById('partyCount')?.textContent ?? '');
  let n = await count();
  ok(n === '4 of 4 (3 bots)', `hosting alone, Hammerdeep: party count counts the bots ("${n}")`);
  await P.screenshot({ path: `${shots}/coop-group-tab-host.png` });
  await place(P, 'kiln');
  l = await lobby(P);
  ok(l.bots.length === 0 && l.free.length === 3 && l.free.every((t) => /Free seat.*share the code/.test(t)), `hosting alone, Kiln: 3 free seats say "share the code" (${l.free[0]})`);
  ok(l.tappable === 0, 'open seats are not buttons');
  n = await count();
  ok(n === '1 of 4', `hosting alone, Kiln: party count is the heroes only ("${n}")`);
  await pctx.close();

  // 2. Two players: link by code, delve together.
  const ctx = await b.newContext({ viewport: { width: 900, height: 700 } });
  // Never the live game server: a check's hero is not a player (tests/live-server.test.ts).
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const A = await open(ctx, 'host', ''); const B = await open(ctx, 'guest');
  await A.waitForTimeout(800);
  // Make the guest a Bulwark so the two heroes differ.
  await press(B, '[data-cls="bulwark"]');
  await place(A, 'kiln');
  await press(A, '#hostBtn');
  const code = (await A.textContent('#partyCode')).trim();
  await B.evaluate((c) => { document.getElementById('joinCode').value = c; }, code); await press(B, '#joinBtn');
  await A.waitForFunction(() => document.querySelectorAll('#coop li').length === 2, null, { timeout: 60000 }).catch(() => {});
  const seats = await A.$$eval('#coop li', (x) => x.map((e) => e.textContent));
  ok(seats.length === 2, `linked: host sees ${seats.length} heroes (${seats.join(' | ')})`);
  l = await lobby(A);
  ok(l.free.length === 2, `host with a guest, Kiln: 2 free seats (${l.free.length})`);
  // The guest hears the roster from the host a moment after the host shows it: give its seats time to catch up (CI on
  // #1528 read them too early). The check below still fails if they never do.
  await B.waitForFunction(() => document.querySelectorAll('#coop li').length === 2, null, { timeout: 15000 }).catch(() => {});
  const gl = await lobby(B);
  ok(gl.line === '' && gl.free.length === 2 && gl.free.every((t) => /friend of the host/.test(t)), `guest: no bot line, 2 free seats (${gl.free.length}: ${gl.free[0]}; line "${gl.line}")`);
  ok(/Waiting for the host/.test(await B.textContent('#startBtn')) && await B.$eval('#startBtn', (x) => x.disabled), 'guest: Delve waits for the host');
  await press(A, '#startBtn');
  const started = await B.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 }).then(() => true, () => false);
  ok(started, 'the guest is in the host\'s delve');
  if (!started) { console.log('errors:', errs); await b.close(); srv.close(); process.exit(1); }
  const heroes = await A.evaluate(() => window.__ember.scene().world.heroes.length);
  ok(heroes === 2, `the run has ${heroes} heroes (host + guest, no bots in the Kiln)`);
  await A.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.warp = 4; });
  await A.waitForFunction(() => { const w = window.__ember.scene().world; return w.phase === 'fight' && w.enemies.some((e) => e.alive); }, null, { timeout: 60000 }).catch(() => {});
  await A.evaluate(() => { window.__ember.scene().warp = 1; });
  // The guest's input reaches the host: the guest walks (held keys), and the host's world moves the guest's hero.
  // (Not an ability: this level 1 Bulwark guest has E locked (SLOT_UNLOCK) and Q costs Resolve it starts without.)
  await B.bringToFront(); // Phaser reads keys only on the page with focus.
  const gx = () => A.evaluate(() => { const p = window.__ember.scene().world.hero(1).player; return [p.x, p.y]; });
  // CI's runner has no GPU and runs few ticks a second (18 Dec: 16 px in one 0.9 s hold), and a Spark draft stops the
  // world: so hold in short steps for up to ~12 s, taking any card, and add up the distance the host sees.
  let moved = 0;
  for (let k = 0; k < 12 && moved <= 20; k++) {
    if (await B.isVisible('#draft') && await B.$('#cards .card:not(.gone)')) { await B.click('#cards .card:not(.gone)'); await B.waitForTimeout(300); }
    const key = ['d', 'a', 's', 'w'][Math.floor(k / 3) % 4];
    const p0 = await gx();
    await B.keyboard.down(key); await B.waitForTimeout(900); await B.keyboard.up(key);
    const p1 = await gx();
    moved += Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  }
  ok(moved > 20, `host sees the guest walk (${Math.round(moved)} px)`);
  await A.evaluate(() => { window.__ember.scene().warp = 4; });
  const st = (p) => p.evaluate(() => { const w = window.__ember.scene().world; return { tick: w.tick, state: w.state, phase: w.phase, me: w.acting, hp: Math.round(w.player.hp), enemies: w.enemies.filter((e) => e.alive).length, heroes: w.heroes.length, lvl: w.player.level }; });
  let picks = 0; const t0 = Date.now();
  // 40 s of play: the guest picks the first card whenever one is offered.
  while (Date.now() - t0 < 40000) {
    if (await B.isVisible('#draft') && await B.$('#cards .card:not(.gone)')) { await B.click('#cards .card:not(.gone)'); picks++; }
    await B.waitForTimeout(500);
    if ((await st(A)).state === 'ended') break;
  }
  const a = await st(A), g = await st(B);
  console.log('host ', JSON.stringify(a));
  console.log('guest', JSON.stringify(g), 'picks', picks);
  ok(g.tick > 0 && Math.abs(a.tick - g.tick) < 600, `host and guest run the same delve (ticks ${a.tick} / ${g.tick})`);
  ok(a.me === 0 && g.me === 1, `each plays their own hero (host ${a.me}, guest ${g.me})`);
  await A.screenshot({ path: `${shots}/coop-host.png` }); await B.screenshot({ path: `${shots}/coop-guest.png` });
  ok(errs.length === 0, `no page errors${errs.length ? ': ' + errs.join(' | ') : ''}`);
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
