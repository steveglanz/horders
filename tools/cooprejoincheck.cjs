// Usage: npm run build && node tools/cooprejoincheck.cjs [--host-gone | --at-boss]
// --at-boss (top ten step 7, run in CI): the guest drops during the boss fight, comes back, and the party kills the boss;
// both see the end screen and the guest's hero banks the delve.
// --host-gone: instead, the host's page just closes; the guest retries, gives up (about 35 s) and keeps the delve's credit.
// The host runs ?god=1 so the party can't wipe while the guest is away.
// A guest whose link to the host drops mid-delve reconnects and gets their own hero back;
// a host who closes the party on purpose ends it at once (no retries).
// Host and guest in one Chromium (same-browser signalling), real WebRTC between them.
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const url = `http://127.0.0.1:${srv.address().port}/?localparty=1&seed=5`;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 900, height: 700 } });
  // Never the live game server: a check's hero is not a player (tests/live-server.test.ts).
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  // A hero who has delved before (a new save opens on the opening's title, not the hub). Host and guest share it.
  const hero = fs.readFileSync(path.resolve('tools/heroes/hero-t4.json'), 'utf8');
  await ctx.addInitScript((h) => { if (!localStorage.getItem('horders.hero.v1')) localStorage.setItem('horders.hero.v1', h); }, hero);
  const errs = [];
  const A = await ctx.newPage(); const B = await ctx.newPage();
  for (const [n, p] of [['host', A], ['guest', B]]) p.on('pageerror', (e) => errs.push(n + ': ' + e.message));
  await A.goto(url + '&god=1'); await B.goto(url); await A.waitForTimeout(800);
  // The town hub (#1112) keeps these buttons in panes that start closed, so they're pressed from script, not by sight.
  const press = (P, sel) => P.evaluate((q) => document.querySelector(q).click(), sel);
  await press(B, '[data-cls="bulwark"]');
  await press(A, '#hostBtn');
  const code = (await A.textContent('#partyCode')).trim();
  await B.evaluate((c) => { document.getElementById('joinCode').value = c; }, code); await press(B, '#joinBtn');
  await A.waitForFunction(() => document.querySelectorAll('#coop li').length === 2, null, { timeout: 60000 });
  await press(A, '#startBtn');
  await B.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
  await A.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.warp = 4; });
  // Play a little: the guest takes the first card whenever a draft is up.
  for (let k = 0; k < 120; k++) {
    if (await B.isVisible('#draft') && await B.$('#cards .card:not(.gone)')) await B.click('#cards .card:not(.gone)');
    const w = await A.evaluate(() => { const w = window.__ember.scene().world; return { tick: w.tick, state: w.state, phase: w.phase }; });
    if (w.tick > 1500 && w.state === 'running' && w.phase === 'fight') break;
    await B.waitForTimeout(400);
  }
  const atBoss = process.argv.includes('--at-boss');
  if (atBoss) {
    // On to the boss: the host's bot (?god=1) takes the party there; the guest only picks its Sparks.
    await A.evaluate(() => { window.__ember.scene().warp = 8; });
    for (let k = 0; k < 600; k++) {
      if (await B.isVisible('#draft') && await B.$('#cards .card:not(.gone)')) await B.click('#cards .card:not(.gone)');
      const w = await A.evaluate(() => { const w = window.__ember.scene().world; const b = w.bossIndex >= 0 ? w.enemies[w.bossIndex] : null; return { state: w.state, boss: w.bossSpawned && !!b?.alive && b.hp < b.maxHp }; });
      if (w.boss && w.state === 'running') break;
      if (w.state === 'ended') { ok(false, 'the party reaches the boss'); await b.close(); srv.close(); process.exit(1); }
      await B.waitForTimeout(300);
    }
    await A.evaluate(() => { window.__ember.scene().warp = 2; });
    console.log('at the boss:', JSON.stringify(await A.evaluate(() => { const w = window.__ember.scene().world; const b = w.enemies[w.bossIndex]; return { t: Math.round(w.time), boss: b.kind, hp: Math.round(100 * b.hp / b.maxHp) + '%' }; })));
  }
  const before = await A.evaluate(() => { const w = window.__ember.scene().world; return { tick: w.tick, lvl: w.hero(1).player.level, cls: w.hero(1).cls }; });
  const oldId = await B.evaluate(() => window.__ember.coop().party.id);

  if (process.argv.includes('--host-gone')) {
    const runsBefore = await B.evaluate(() => window.__ember.hero().runs);
    await A.close();
    const t0 = Date.now();
    const gaveUp = await B.waitForFunction(() => !document.getElementById('title').hidden, null, { timeout: 45000 }).then(() => true, () => false);
    ok(gaveUp, `the guest gave up and is back at the menu after ${Date.now() - t0} ms`);
    ok(await B.evaluate(() => document.querySelector('#coop .cnote')?.textContent) === 'Lost the connection to the party.', 'the party box says the connection was lost');
    ok(await B.evaluate(() => window.__ember.hero().runs) === runsBefore + 1, 'the delve so far is credited to the guest');
    ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs));
    await b.close(); srv.close();
    process.exit(bad ? 1 : 0);
  }

  // Every text the guest's banner is given from here on. A rejoin can land in a few ms and the next banner (a boss
  // move, the room) then replaces "Reconnecting" before a poll sees it, so the check reads what was put up, not what is
  // still up (CI flake, 12 Dec: "rejoined in 3 ms", banner never polled). Each textContent write adds a new text node.
  await B.evaluate(() => {
    const seen = (window.__bannerTexts = []);
    new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) seen.push(n.textContent); })
      .observe(document.getElementById('banner'), { childList: true, subtree: true });
  });
  // Cut the guest's link (as a phone losing signal would): its data channels close, nobody says goodbye.
  await B.evaluate(() => { for (const l of window.__ember.coop().party.links.values()) { l.rel.close(); l.fast.close(); } });
  const shown = await B.waitForFunction(() => window.__bannerTexts.some((t) => t.includes('Reconnecting')), null, { timeout: 5000 }).then(() => true, () => false);
  ok(shown, 'the guest sees "Reconnecting"' + (shown ? '' : ' (banner texts: ' + JSON.stringify(await B.evaluate(() => window.__bannerTexts)) + ')'));
  ok(await B.evaluate(() => document.getElementById('title').hidden), 'the guest stays in the delve while reconnecting');

  const t0 = Date.now();
  const back = await B.waitForFunction((id) => { const c = window.__ember.coop(); return c && c.party.id !== id && c.me > 0 && window.__ember.scene()?.world?.tick > 0 ? c.me : 0; }, oldId, { timeout: 30000 }).then((h) => h.jsonValue(), () => 0);
  ok(back === 1, `the guest rejoined as hero ${back} in ${Date.now() - t0} ms`);
  await B.waitForTimeout(1500);
  const after = await A.evaluate(() => { const w = window.__ember.scene().world; return { tick: w.tick, lvl: w.hero(1).player.level, cls: w.hero(1).cls, state: w.state, heroes: w.heroes.length }; });
  const g = await B.evaluate(() => { const w = window.__ember.scene().world; return { tick: w.tick, lvl: w.player.level, cls: w.cls, me: w.acting }; });
  console.log('host', JSON.stringify(after), '| guest', JSON.stringify(g));
  ok(after.tick > before.tick && after.state !== 'ended', 'the host kept the delve running');
  ok(after.heroes === 2 && after.cls === 'bulwark' && after.lvl >= before.lvl, "the host's hero 1 is still the guest's Bulwark, level kept");
  ok(g.cls === 'bulwark' && g.lvl === after.lvl && Math.abs(g.tick - after.tick) < 200, "the guest's mirror caught up with the host's delve");
  if (atBoss) {
    const boss = await A.evaluate(() => { const w = window.__ember.scene().world; const b = w.enemies[w.bossIndex]; return { alive: !!b?.alive, inFight: w.bossSpawned }; });
    ok(boss.inFight && boss.alive, 'the guest came back into the same boss fight');
    // Finish him: both pages show the end screen, a win, and the guest's hero banks the delve.
    const runsBefore = await B.evaluate(() => window.__ember.hero().runs);
    await A.evaluate(() => { window.__ember.scene().warp = 4; });
    let endA = false;
    for (let k = 0; k < 600 && !endA; k++) {
      if (await B.isVisible('#draft') && await B.$('#cards .card:not(.gone)')) await B.click('#cards .card:not(.gone)');
      endA = await A.evaluate(() => !document.getElementById('end').hidden);
      if (!endA) await A.waitForTimeout(500);
    }
    const endB = await B.waitForFunction(() => !document.getElementById('end').hidden, null, { timeout: 30000, polling: 500 }).then(() => true, () => false);
    ok(endA && endB, 'host and guest both reach the end screen');
    const won = await A.evaluate(() => window.__ember.scene().world.summary().victory);
    const gWon = await B.evaluate(() => window.__ember.scene().world.summary().victory);
    ok(won && gWon, 'the boss is dead on both screens');
    await B.waitForTimeout(1500);
    // Host and guest share one browser here, so one save: the host banks a run and the guest banks one.
    ok(await B.evaluate(() => window.__ember.hero().runs) > runsBefore, 'the guest banked the delve');
    ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs));
    await b.close(); srv.close();
    process.exit(bad ? 1 : 0);
  }
  // The rejoined guest steers hero 1 again.
  await A.evaluate(() => { window.__ember.scene().warp = 1; });
  // The rejoin can land on an open card screen, where nobody walks: the guest answers it first, as a player would.
  const running = () => A.evaluate(() => window.__ember.scene().world.state === 'running');
  for (let k = 0; k < 40 && !(await running()); k++) {
    if (await B.isVisible('#draft') && await B.$('#cards .card:not(.gone)')) await B.click('#cards .card:not(.gone)');
    await B.waitForTimeout(300);
  }
  ok(await running(), 'no card screen is left stuck after the rejoin');
  const x0 = await A.evaluate(() => window.__ember.scene().world.hero(1).player.x);
  await B.bringToFront(); await B.keyboard.down('d'); await B.waitForTimeout(1500); await B.keyboard.up('d');
  const x1 = await A.evaluate(() => window.__ember.scene().world.hero(1).player.x);
  ok(x1 - x0 > 20, `the guest's input moves hero 1 on the host again (${Math.round(x0)} -> ${Math.round(x1)})`);

  // The host leaves on purpose: the guest goes to the menu at once, with no retries.
  await A.evaluate(() => window.__ember.coop().close());
  const ended = await B.waitForFunction(() => !document.getElementById('title').hidden, null, { timeout: 5000 }).then(() => true, () => false);
  ok(ended, 'when the host closes the party, the guest is back at the menu within 5 s');
  ok(await B.evaluate(() => window.__ember.coop() === null), 'and no rejoin is attempted');
  ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs));
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
