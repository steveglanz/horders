// Top ten step 14 (Boss Rush): the Notice Board's Boss Rush box, a Rush door's Spark pick ("boss 1 of 3"), the next
// legs' doors (the third, the Iron Uncle, with a bot party: step 12), and the Rush's end screen, on desktop and an iPhone 15 Pro Max. The bosses are cut to 1 health in the page
// (a headless 3D tick is slow), so this checks the flow and the screens, not balance (tools/bossrush.ts does that).
// Checks: the box and its button, each leg starts at the door with its picks, the end screen says "Boss Rush done" with a
// best time, Rush again is the button, no page errors.
// Usage: npm run build && node tools/rushshots.cjs <outDir>
const { chromium, devices } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(path.resolve('dist'), decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let bad = 0;
  const check = (tag, what, ok) => { console.log(tag, what, ok ? 'ok' : 'FAIL'); if (!ok) bad++; };
  for (const [tag, opt] of [['desk', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }], ['pro', { ...devices['iPhone 15 Pro Max'] }]]) {
    const ctx = await b.newContext(opt);
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const url = `http://127.0.0.1:${srv.address().port}/?seed=4&god=1`;
    await page.goto(url);
    await page.waitForTimeout(600);
    await page.evaluate(() => {
      const h = window.__ember.hero();
      h.runs = Math.max(h.runs, 8); h.wins = Math.max(h.wins ?? 0, 5); h.maxTier = 4; h.level = Math.max(h.level, 8);
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
      localStorage.setItem('horders.ui.board', '1');
    });
    await page.goto(url);
    await page.waitForTimeout(900);
    // The board: a chip that opens a sheet on phones, a section on desktop.
    await page.evaluate(() => document.querySelector('[data-prep="board"]')?.click());
    await page.waitForTimeout(400);
    const box = await page.evaluate(() => { const r = document.querySelector('[data-rush]'); r?.scrollIntoView({ block: 'center' }); return r?.closest('.box')?.textContent ?? null; });
    check(tag, `board box: ${box}`, !!box && /\d bosses back to back, tier 4/.test(box));
    const N = Number(box?.match(/(\d) bosses/)?.[1] ?? 3); // the places open at tier 4 (three when this was written, five since)
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/${tag}-1-board.png` });
    await page.evaluate(() => document.querySelector('[data-rush]').click());
    for (let leg = 0; leg < N; leg++) {
      await page.waitForFunction((leg) => { const w = window.__ember.scene()?.world; return w?.rush?.leg === leg && w.state === 'draft'; }, leg, { timeout: 60000 }).catch(async (e) => {
        console.log(await page.evaluate(() => { const w = window.__ember.scene()?.world; return JSON.stringify({ st: w?.state, ph: w?.phase, t: w?.time, leg: w?.rush?.leg, v: w?.victory, end: !document.getElementById('end').hidden, cls: document.getElementById('end').className }); }));
        throw e; });
      await page.waitForTimeout(700);
      const head = await page.evaluate(() => document.getElementById('draftLevel')?.textContent);
      check(tag, `leg ${leg + 1} door: ${head}`, head?.startsWith(`Boss Rush · boss ${leg + 1} of ${N}`));
      await page.screenshot({ path: `${out}/${tag}-${leg + 2}-door.png` });
      // Take the picks, then cut the boss to 1 health once it is up.
      await page.evaluate((leg) => { const s = window.__ember.scene(); s.autopilot = true; s.warp = 3; window.__rushLeg = leg; }, leg);
      await page.waitForFunction(() => { const w = window.__ember.scene()?.world; const s = window.__ember.scene();
        if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
        const i = w.enemies.findIndex((e) => e.alive && e.def.rank === 'boss');
        if (i >= 0 && w.state === 'running') { w.enemies[i].hp = Math.min(w.enemies[i].hp, 1); w.damageEnemy(i, 50, false); }
        const done = w.state === 'ended' || w.rush?.leg !== window.__rushLeg; if (done) { s.autopilot = false; s.warp = 1; } return done; }, null, { timeout: 120000, polling: 200 }).catch(async (e) => {
        console.log(await page.evaluate(() => { const w = window.__ember.scene()?.world; const e = w.enemies.filter((x) => x.alive).map((x) => `${x.kind}:${Math.round(x.hp)}`); return JSON.stringify({ st: w.state, ph: w.phase, t: w.time, leg: w.rush?.leg, e, enc: w.encounter }); }));
        throw e; });
    }
    await page.waitForFunction(() => !document.getElementById('end').hidden && document.getElementById('end').classList.contains('rush'), null, { timeout: 30000 });
    await page.waitForTimeout(800);
    const end = await page.evaluate(() => ({ t: document.getElementById('endTitle').textContent, sub: document.getElementById('endSub').textContent, m: document.getElementById('endMastery').textContent, again: document.getElementById('againBtn').textContent, best: window.__ember.hero().rushBest }));
    check(tag, `end: ${JSON.stringify(end)}`, end.t === 'Boss Rush done' && end.again === 'Rush again' && end.best?.[String(N)] > 0);
    check(tag, 'the end is in the hand-made look', await page.evaluate(() => !document.getElementById('lossflow').hidden && document.getElementById('lossflow').classList.contains('won')));
    await page.screenshot({ path: `${out}/${tag}-4-end.png` });
    // QA 11 Dec: a plain delve after a Rush ended on "Rush again" (the label stuck from the Rush's end screen).
    await page.evaluate(() => document.getElementById('menuBtn').click());
    await page.waitForTimeout(500);
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => { const w = window.__ember.scene()?.world; return w && !w.rush && w.state !== 'ended'; }, null, { timeout: 30000 });
    // Walking a whole delve in headless 3D is slow: the hero falls instead (any end screen labels the button).
    await page.waitForFunction(() => { const w = window.__ember.scene()?.world;
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      if (w.state === 'running') { w.invulnerable = false; w.hurtPlayer(1e9, -1, true, 'QA'); }
      return w.state === 'ended'; }, null, { timeout: 60000, polling: 200 });
    await page.waitForFunction(() => !document.getElementById('end').hidden, null, { timeout: 30000 });
    await page.waitForTimeout(500);
    const again = await page.evaluate(() => document.getElementById('againBtn').textContent);
    check(tag, `plain delve after a Rush: button "${again}"`, again !== 'Rush again');
    check(tag, `page errors ${errs.join(' | ')}`, !errs.length);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
