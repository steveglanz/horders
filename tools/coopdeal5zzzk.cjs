// Usage: npm run build && node tools/coopdeal5zzzk.cjs [screenshot dir]
// Batch 16 step 5zzzk in co-op: host and guest in one Chromium over real WebRTC, both picking two Sparks from one deal at
// the same time (the Glarewell's entrance), then a fight's second chest raising a Spark for each with no card.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
const shots = process.argv[2] || '/tmp/coopdeal5zzzk'; fs.mkdirSync(shots, { recursive: true });
let bad = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 430, height: 932 } });
  // Never the live game server: a check's hero is not a player (tests/live-server.test.ts).
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.addInitScript((h) => { if (!localStorage.getItem('horders.hero.v1')) localStorage.setItem('horders.hero.v1', h); }, fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8'));
  const errs = [], url = `http://127.0.0.1:${srv.address().port}/?localparty=1&seed=5&hd2d=0`;
  const A = await ctx.newPage(), B = await ctx.newPage();
  for (const [n, p] of [['host', A], ['guest', B]]) p.on('pageerror', (e) => errs.push(`${n}: ${e.message}`));
  await A.goto(`${url}&god=1`); await B.goto(url); await A.waitForTimeout(800);
  const press = (P, sel) => P.evaluate((q) => document.querySelector(q).click(), sel);
  await press(B, '[data-cls="bulwark"]');
  await A.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'glarewell'; h.render(); });
  await press(A, '#hostBtn');
  const code = (await A.textContent('#partyCode')).trim();
  await B.evaluate((c) => { document.getElementById('joinCode').value = c; }, code); await press(B, '#joinBtn');
  await A.waitForFunction(() => document.querySelectorAll('#coop li').length === 2, null, { timeout: 60000 });
  await press(A, '#startBtn');
  const view = (P) => P.evaluate(() => {
    const w = window.__ember.scene().world;
    return { me: w.acting, state: w.state, up: !document.getElementById('draft').hidden, title: document.getElementById('draftTitle').textContent, level: document.getElementById('draftLevel').innerText.replace(/\n/g, ' / '),
      cards: [...document.querySelectorAll('#cards .card')].map((c) => ({ name: c.querySelector('.name').firstChild.textContent, rank: c.querySelector('.rank')?.textContent ?? '', taken: c.classList.contains('taken') })), talents: { ...w.talents }, pending: w.player.pendingLevels };
  });
  const titled = (P, t) => P.waitForFunction((x) => window.__ember.scene()?.world?.tick >= 0 && !document.getElementById('draft').hidden && document.getElementById('draftTitle').textContent === x, t, { timeout: 60000 }).then(() => true, () => false);
  const tap = (P, i) => P.evaluate((k) => document.querySelectorAll('#cards .card')[k].click(), i);
  ok((await Promise.all([titled(A, 'Catch two Sparks'), titled(B, 'Catch two Sparks')])).every(Boolean), 'both see "Catch two Sparks" at the entrance');
  const a0 = await view(A), b0 = await view(B);
  ok(a0.me === 0 && b0.me === 1 && a0.cards.length === 3 && b0.cards.length === 3 && a0.cards.map((c) => c.name).join() !== b0.cards.map((c) => c.name).join(), `each has cards of their own (${a0.cards.map((c) => c.name)} | ${b0.cards.map((c) => c.name)})`);
  // The first pick, at the same moment; the guest taps twice, as a thumb does.
  await Promise.all([tap(A, 1), B.evaluate(() => { const c = document.querySelectorAll('#cards .card')[1]; c.click(); c.click(); })]);
  ok((await Promise.all([titled(A, 'Now one more'), titled(B, 'Now one more')])).every(Boolean), 'both see "Now one more"');
  await A.waitForTimeout(700);
  const a1 = await view(A), b1 = await view(B);
  await A.screenshot({ path: `${shots}/host-second.png` }); await B.screenshot({ path: `${shots}/guest-second.png` });
  for (const [n, v0, v1] of [['host', a0, a1], ['guest', b0, b1]]) {
    ok(v1.cards.map((c) => c.name).join() === v0.cards.map((c) => c.name).join() && v1.cards.filter((c) => c.taken).map((c) => c.name).join() === v0.cards[1].name, `${n}: the same cards, the one tapped marked (${JSON.stringify(v1.cards.map((c) => [c.name, c.rank]))})`);
    ok(v1.pending === 1 && Object.values(v1.talents).join() === '1', `${n}: one Spark taken, one to go (${JSON.stringify(v1.talents)}, ${v1.level})`);
  }
  // The guest finishes first and waits; the host's cards don't change under them.
  await tap(B, 1);
  ok(await titled(B, 'Waiting for your party'), 'guest: done first, waits for the party');
  const a2 = await view(A);
  ok(a2.title === 'Now one more' && a2.cards.map((c) => c.name).join() === a1.cards.map((c) => c.name).join() && a2.state === 'draft', "host: still on their second pick, cards unchanged");
  await tap(A, 2);
  const ran = (P) => P.waitForFunction(() => window.__ember.scene().world.state === 'running' && document.getElementById('draft').hidden, null, { timeout: 20000 }).then(() => true, () => false);
  ok((await Promise.all([ran(A), ran(B)])).every(Boolean), 'the run starts for both once the last pick is in');
  const hostSees = await A.evaluate(() => [0, 1].map((i) => ({ ...window.__ember.scene().world.heroData(i).talents })));
  const guestHas = (await view(B)).talents;
  ok(Object.keys(hostSees[0]).length === 2, `host holds two Sparks (${JSON.stringify(hostSees[0])})`);
  ok(Object.values(hostSees[1]).join() === '2' && JSON.stringify(hostSees[1]) === JSON.stringify(guestHas), `guest took the same card twice: rank 2 on both screens (${JSON.stringify(guestHas)})`);

  // Two chests in one fight: the first leaves a pick each, the second raises a Spark each, with a line and no card.
  const saw = (P) => P.waitForFunction(() => { const t = document.getElementById('ding').textContent; return /^Chest: /.test(t) ? t : null; }, null, { timeout: 20000 }).then((h) => h.jsonValue(), () => '');
  const dings = [saw(A), saw(B)];
  await A.evaluate(() => {
    const w = window.__ember.scene().world, step = w.step.bind(w); let n = 0;
    w.step = (...x) => { const r = step(...x); if (n < 2) { w.killEnemy(w.spawn('cinderBrute', w.player.x + 80, w.player.y)); n++; } return r; };
  });
  const [da, db] = await Promise.all(dings);
  ok(/^Chest: \S/.test(da) && /^Chest: \S/.test(db), `each reads their own raised Spark (host "${da}", guest "${db}")`);
  const later = await A.evaluate(() => [0, 1].map((i) => { const h = window.__ember.scene().world.heroData(i); return { ranks: Object.values(h.talents).reduce((x, y) => x + y, 0), pending: h.player.pendingLevels }; }));
  ok(later.every((h) => h.ranks === 3 && h.pending === 1), `a rank up and one pick waiting for each (${JSON.stringify(later)})`);
  // That one pick, both at the same moment.
  ok((await Promise.all([titled(A, 'Catch a Spark'), titled(B, 'Catch a Spark')])).every(Boolean), 'both get the first chest\'s one card pick');
  const lv = [(await view(A)).level, (await view(B)).level];
  ok(lv.every((t) => !/spark \d of/i.test(t)), `a single pick isn't counted as part of the last pair (${lv.join(' | ')})`);
  await Promise.all([tap(A, 2), tap(B, 2)]);
  ok((await Promise.all([ran(A), ran(B)])).every(Boolean), 'and the run goes on for both');
  ok(!errs.length, `no page errors ${errs.slice(0, 3).join(' | ')}`);
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
