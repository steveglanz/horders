// Batch 12 step 5 (gate G6, "a Quick Delve takes 3 to 5 minutes"): the REAL time of a Quick Delve, menus included.
// tools/quicklength.ts gives game time only (the sim clock, which stops while a draft is open and during hit-stop).
// This plays today's Quick Delve in the built game, in a real browser at normal speed (2D, warp 1, phone viewport),
// from the tap on Wick's Notice Board to the end screen, with the average-skill bot (GameScene.autoAverage) and
// a real hero file loaded as the save, and times it by the wall clock. What the wall clock can't hold is a player's
// reading: the bot answers the Notice Board sheet and each Spark draft at once. So:
//   - the sheet tap and each Spark pick WAIT their reading pace for real (PACE.sheet, PACE.draft, inside the wall time);
//   - the end screen's reading (PACE.end) is added after, since the run is over when it shows.
// Paces are tools/firsthour.cjs's (delveSheet 10 s, draft 4 s, end 15 s) so the two tools hold one player clock.
// real = wall (sheet pace + loading + fight + hit-stops + draft paces) + PACE.end.
// Played offline (every backend call refused): no request reaches the live game, and the time post just fails quietly.
// Env: RUNS (30), DAY0 (20800, the first day; run i plays day DAY0 + i), CLASSES (emberwright,bulwark,lumen),
//      FILES (r2-<cls>-hero-t4-0,r2-<cls>-hero-t10-0,r2-<cls>-hero-t13-0; run i takes hero i mod 9, the same 9 heroes
//      quicklength plays), HEROES (tests/fixtures/real-saves), ONLY (a run index list, e.g. 0,3), VP (390x844).
// Usage: npm run build && node tools/quickreal.cjs <outDir>     (writes <outDir>/runs.json; one line per run)
// Several processes with ONLY splitting the runs share the work (3 at once on 4 cores kept frame times normal).
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const out = path.resolve(process.argv[2] || '/tmp/quickreal');
fs.mkdirSync(out, { recursive: true });
const RUNS = Number(process.env.RUNS || 30);
const DAY0 = Number(process.env.DAY0 || 20800);
const classes = (process.env.CLASSES || 'emberwright,bulwark,lumen').split(',');
const files = (process.env.FILES || 'r2-<cls>-hero-t4-0,r2-<cls>-hero-t10-0,r2-<cls>-hero-t13-0').split(',');
const heroes = classes.flatMap((c) => files.map((f) => f.replace('<cls>', c)));
const dir = path.resolve(process.env.HEROES || 'tests/fixtures/real-saves');
const ONLY = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : null;
const [VW, VH] = (process.env.VP || '390x844').split('x').map(Number);
const PACE = { sheet: 10, draft: 4, end: 15 };
const DAY_MS = 24 * 3600 * 1000;

const dist = path.resolve('dist');
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`;

async function one(browser, i) {
  const file = heroes[i % heroes.length];
  const day = DAY0 + i;
  const save = JSON.parse(fs.readFileSync(path.join(dir, `${file}.json`), 'utf8'));
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errors = [];
  // Offline: every backend call is refused, so nothing reaches the live game (the run and its end screen don't wait on it).
  await ctx.route('https://*.supabase.co/**', (route) => route.abort());
  // Today = DAY0 + i (dayOf(Date.now()) picks the Quick Delve), keeping the clock's own pace.
  await ctx.addInitScript(([save, day, dayMs]) => {
    const off = day * dayMs + 12 * 3600 * 1000 - Date.now();
    const now = Date.now.bind(Date); Date.now = () => now() + off;
    if (!localStorage.getItem('horders.hero.v1')) localStorage.setItem('horders.hero.v1', JSON.stringify(save));
  }, [save, day, DAY_MS]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?hd2d=0`);
  await page.waitForFunction(() => !!window.__ember);
  await page.waitForTimeout(1500);
  // The player's way in: Wick's Notice Board plate (the Delve sheet's Board chip opens the same sheet).
  const chip = page.locator('.town-plate[data-b="board"], [data-prep="board"]').first();
  if (!(await chip.isVisible().catch(() => false))) { await page.screenshot({ path: path.join(out, `nochip-${i}.png`) }); await ctx.close(); return { i, file, day, error: 'no Notice Board chip' }; }
  const t0 = Date.now();
  await chip.click();
  try { await page.waitForSelector('#sheetBody [data-bounty]', { state: 'visible', timeout: 10000 }); } catch (e) { await page.screenshot({ path: path.join(out, `nosheet-${i}.png`) }); throw new Error(`no Quick Delve button ${errors.join('; ')}`); }
  await page.waitForTimeout(PACE.sheet * 1000);
  await page.click('#sheetBody [data-bounty]');
  await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running', null, { timeout: 60000 });
  const tRun = Date.now();
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = false; s.warp = 1; s.autoAverage = true; });
  let drafts = 0, draftWait = 0, slowFrames = 0, frames = 0;
  for (;;) {
    const st = await page.evaluate(() => {
      const s = window.__ember.scene(); const w = s?.world;
      return { end: !document.querySelector('#end').hidden, state: w?.state, fps: s?.fps?.() ?? 0 };
    });
    if (st.end) break;
    if (st.fps) { frames++; if (st.fps < 30) slowFrames++; }
    if (st.state === 'draft') {
      drafts++;
      const d0 = Date.now();
      await page.waitForTimeout(PACE.draft * 1000);
      await page.evaluate(() => { window.__ember.scene().autoPick = true; });
      await page.waitForFunction(() => window.__ember.scene().world.state !== 'draft', null, { timeout: 10000 });
      await page.evaluate(() => { window.__ember.scene().autoPick = false; });
      draftWait += (Date.now() - d0) / 1000;
      continue;
    }
    if (Date.now() - t0 > 20 * 60000) { errors.push('over 20 min'); break; }
    await page.waitForTimeout(100);
  }
  const tEnd = Date.now();
  const sim = await page.evaluate(() => { const w = window.__ember.scene().world; const s = w.summary(); return { time: w.time, victory: !!s.victory, dungeon: s.dungeon, tier: s.tier, bounty: s.bounty }; });
  await page.screenshot({ path: path.join(out, `end-${i}.png`) });
  await ctx.close();
  const wall = (tEnd - t0) / 1000;
  const row = {
    i, file, day, place: sim.dungeon, tier: sim.tier, bounty: sim.bounty, won: sim.victory, game: sim.time,
    toRun: (tRun - t0) / 1000, inRun: (tEnd - tRun) / 1000, drafts, draftWait, wall, real: wall + PACE.end,
    slowShare: frames ? slowFrames / frames : 0, errors,
  };
  console.log(`#${i} ${file} day ${day} ${sim.dungeon} t${sim.tier} ${sim.victory ? 'WIN ' : 'LOSS'} game ${mmss(sim.time)} drafts ${drafts} ` +
    `menus-to-fight ${row.toRun.toFixed(1)} s, in run ${mmss(row.inRun)} (hit-stop+other ${(row.inRun - sim.time - draftWait).toFixed(1)} s) REAL ${mmss(row.real)}` +
    `${row.slowShare > 0.1 ? ` SLOW ${Math.round(row.slowShare * 100)}%` : ''}${errors.length ? ` ERR ${errors.join('; ')}` : ''}`);
  return row;
}

(async () => {
  const browser = await chromium.launch();
  const rows = [];
  const idx = ONLY ?? [...Array(RUNS).keys()];
  for (const i of idx) {
    try { rows.push(await one(browser, i)); } catch (e) { console.log(`#${i} ERROR ${e.message.split('\n')[0]}`); rows.push({ i, error: e.message }); }
    fs.writeFileSync(path.join(out, 'runs.json'), JSON.stringify(rows, null, 1));
  }
  await browser.close();
  srv.close();
  const ok = rows.filter((r) => r.real);
  const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  if (ok.length) {
    console.log('--');
    console.log(`${ok.length} runs: REAL median ${mmss(median(ok.map((r) => r.real)))} (min ${mmss(Math.min(...ok.map((r) => r.real)))}, max ${mmss(Math.max(...ok.map((r) => r.real)))}); ` +
      `game median ${mmss(median(ok.map((r) => r.game)))}; won ${ok.filter((r) => r.won).length}/${ok.length}; in 3-5 min real ${ok.filter((r) => r.real >= 180 && r.real <= 300).length}/${ok.length}`);
  }
})();
