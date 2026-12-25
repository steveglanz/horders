// Batch 20 step 8: does a player's browser storage from the live site open in this build with nothing lost?
//   node -r ./tools/webkit.cjs tools/livesave.cjs <outDir> <storage.json>...   (PLACE=kiln TIER=2 VP=393x659)
// storage.json: every localStorage key of a page that played the LIVE commit's own build (project files
// horders/engineering/batch20-step8/ has how). Opens it in 3D at iPhone size and checks: every field of the saved hero is
// still there (a list keeps every entry; a changed value is printed and fails), no other key is lost, no page error; then a
// delve is played by the bot, the chest is tapped open, and a reload finds the same hero one run on.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { pastWin, runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/livesave'), dist = path.resolve(process.env.DIST || 'dist');
fs.mkdirSync(out, { recursive: true });
const [W, H] = (process.env.VP || '393x659').split('x').map(Number);
const srv = http.createServer((q, r) => {
  const p = path.join(dist, new URL(q.url, 'http://x').pathname);
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.html': 'text/html', '.mp3': 'audio/mpeg' }[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
// Titles this build renames on purpose (sim/hero.ts TITLE_RENAMES) count as kept.
const RENAMES = Object.fromEntries([...fs.readFileSync(path.join(__dirname, '../sim/hero.ts'), 'utf8').match(/TITLE_RENAMES[^{]*\{([\s\S]*?)\n\};/)[1].matchAll(/^\s*(?:'([^']+)'|(\w+)): '([^']+)'/gm)].map((m) => [m[1] ?? m[2], m[3]]));
let bad = 0;
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; };
/** Every place `now` differs from what was saved. Keys that are new in `now` are fine. */
const lost = (was, now, at = '') => {
  if (was === null || typeof was !== 'object') return Object.is(was, now) ? [] : [`${at}: ${JSON.stringify(was)} -> ${JSON.stringify(now)}`];
  if (now === null || typeof now !== 'object') return [`${at}: gone`];
  if (Array.isArray(was) && was.every((x) => typeof x !== 'object')) return was.filter((x) => !now.includes(x)).map((x) => `${at}: ${x} gone`);
  return Object.keys(was).flatMap((k) => lost(was[k], now[k], `${at}.${k}`));
};
(async () => {
  const b = await chromium.launch();
  for (const file of process.argv.slice(3)) {
    const tag = path.basename(file, '.json'), store = JSON.parse(fs.readFileSync(file, 'utf8')), was = JSON.parse(store['horders.hero.v1']);
    if (was.titles) was.titles = was.titles.map((t) => RENAMES[t] ?? t);
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await ctx.newPage(), errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.route('https://*.supabase.co/**', (r) => r.abort()); // offline, never the live server
    await page.addInitScript((s) => { if (sessionStorage.getItem('put')) return; for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); sessionStorage.setItem('put', '1'); }, store);
    const open = async () => { await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=4`); await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 }); await page.waitForTimeout(1500); };
    const hero = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__ember.hero())));
    await open();
    const now = await hero(), diff = lost(was, now);
    ok(!diff.length, `${tag} level ${was.level} ${was.cls ?? 'emberwright'}, ${was.inventory.length} items, ${was.runs} runs: nothing lost ${diff.slice(0, 12).join(' ; ')}`);
    const gone = await page.evaluate((ks) => ks.filter((k) => localStorage.getItem(k) === null), Object.keys(store));
    ok(!gone.length, `${tag} all ${Object.keys(store).length} stored keys kept ${gone}`);
    ok(await page.evaluate(() => document.getElementById('wake')?.hidden !== false && !document.getElementById('title').hidden), `${tag} opens in the town, not the opening`);
    await page.screenshot({ path: `${out}/${tag}-1-town.png` });
    await page.evaluate(([d, t]) => { const h = window.__ember.hub(); h.dungeon = d; h.tier = t; h.render(); document.getElementById('startBtn').click(); }, [process.env.PLACE || 'kiln', Number(process.env.TIER || 2)]);
    await page.evaluate(() => { const t = setInterval(() => { const s = window.__ember.scene(); if (s?.world) { s.autopilot = true; s.autoPick = true; clearInterval(t); } }, 50); });
    await runStarted(page, { timeout: 90000 });
    await page.waitForTimeout(2000);
    ok(await page.evaluate(() => window.__ember.look3d()), `${tag} the delve is in 3D`);
    await page.screenshot({ path: `${out}/${tag}-2-delve.png` });
    await page.evaluate(() => { window.__ember.scene().warp = 8; });
    await page.waitForFunction(() => !document.getElementById('end').hidden, null, { timeout: 240000 });
    const won = await page.evaluate(() => window.__ember.scene().world.victory);
    const met = await pastWin(page);
    ok(won && met.includes('chest'), `${tag} won, and the chest opened by tap (${met.join(' > ')})`);
    await page.screenshot({ path: `${out}/${tag}-3-end.png` });
    const after = await hero();
    await open();
    const again = await hero(), d2 = lost(after, again);
    ok(again.runs === was.runs + 1 && !d2.length, `${tag} a reload keeps the run just played (${was.runs} -> ${again.runs} runs) ${d2.slice(0, 8).join(' ; ')}`);
    ok(!errs.length, `${tag} no page error ${[...new Set(errs)].join(' ; ')}`);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
