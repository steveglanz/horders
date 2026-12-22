// Batch 16 step 5zx (5zv panel, 6 testers): the run's own counts agree with the fights the map holds. A two-fight
// map's boss bar said "Fight 5 of 5", the end "Fights cleared: 5 of 5" and the chip "Rooms: 5" (they counted the
// route's old length) while the goal line said "2 rooms to the boss". For every place (the 8 dungeons and 4 raids,
// group places with Fill bots), at 390x844 and 320x568, 2D, god mode, the bot at high warp:
//   - the goal line at the entrance says "N rooms to the boss";
//   - the boss bar says "Boss fight" once the boss is up (batch 16 step 5zzd; it said "Fight N+1 of N+1");
//   - the end screen says "Fights cleared: N+1 of N+1" and its chip "Rooms: N+1".
// The loss line ("You fell in fight 2 of 3") and the opening's counts are covered by tests/fight-tally-5zx.test.ts.
//
//   npx vite build && node tools/fightcount.cjs          PLACES=kiln,flue SIZES=390 for a slice
// Prints ok/FAIL lines; exits 1 on any FAIL.
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');

const ALL = [
  { place: 'kiln', tier: 1, hero: 'emberwright/hero-t4' },
  { place: 'foundry', tier: 4, hero: 'bulwark/hero-t4' },
  { place: 'glarewell', tier: 7, hero: 'duskblade/hero-t6' },
  { place: 'coldmarrow', tier: 10, hero: 'slagbinder/hero-t10' },
  { place: 'wrackline', tier: 13, hero: 'emberwright/hero-t13' },
  { place: 'hammerdeep', tier: 4, hero: 'lumen/hero-t4', bots: true },
  { place: 'ashvents', tier: 7, hero: 'bulwark/hero-t10', bots: true },
  { place: 'pressworks', tier: 10, hero: 'lumen/hero-t10', bots: true },
  { place: 'crucible', tier: 12, hero: 'emberwright/hero-t13', bots: true },
  { place: 'hoard', tier: 12, hero: 'duskblade/hero-t13', bots: true },
  { place: 'smeltery', tier: 12, hero: 'bulwark/hero-t13', bots: true },
  { place: 'flue', tier: 12, hero: 'lumen/hero-t13', bots: true },
];
const want = (process.env.PLACES || '').split(',').filter(Boolean);
const places = want.length ? ALL.filter((p) => want.includes(p.place)) : ALL;
const SIZES = { 390: { width: 390, height: 844 }, 320: { width: 320, height: 568 } };
const sizes = (process.env.SIZES || '390,320').split(',').map((s) => SIZES[s]).filter(Boolean);

const dist = path.resolve('dist');
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);

let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; return ok; };

async function one(browser, p, vp) {
  const tag = `${p.place} t${p.tier} ${vp.width}px`;
  const hero = fs.readFileSync(path.resolve(`tools/heroes/matrix/${p.hero}.json`), 'utf8');
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  try {
    await page.goto(`http://127.0.0.1:${srv.address().port}/?hd2d=0&god=1&seed=3`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(500);
    await page.evaluate(([place, tier, bots]) => { const h = window.__ember.hub(); h.dungeon = place; h.tier = tier; if (bots) h.fillBots = true; h.render(); document.getElementById('startBtn').click(); }, [p.place, p.tier, !!p.bots]);
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
    // The entrance Sparks come first (the world waits in 'draft'); the goal line is up behind them.
    await page.evaluate(() => { const s = window.__ember.scene(); s.autoPick = true; });
    await page.waitForFunction(() => /rooms? to the boss/.test(document.getElementById('next')?.textContent ?? ''), null, { timeout: 30000 }).catch(() => {});
    const goal = await page.evaluate(() => document.getElementById('next')?.textContent ?? '');
    const n = Number((goal.match(/^(\d+) rooms? to the boss/) ?? [])[1] ?? 0);
    check(n >= 1, `${tag}: entrance goal line "${goal}"`);
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.warp = 40; });
    await page.waitForFunction(() => { const w = window.__ember.scene().world; return w.bossSpawned || w.state === 'ended'; }, null, { timeout: 400000, polling: 100 });
    // One frame for the HUD's line.
    await page.waitForTimeout(300);
    const bar = await page.evaluate(() => document.getElementById('next')?.textContent ?? '');
    // Batch 16 step 5zzd: the boss's own fight says "Boss fight" (fightWord in client/ui.ts).
    check(bar === 'Boss fight' || bar === 'Finish the boss!', `${tag}: boss bar "${bar}" (want "Boss fight")`);
    await page.waitForFunction(() => window.__ember.scene().world.state === 'ended' && !document.getElementById('end').hidden, null, { timeout: 400000, polling: 250 });
    await page.waitForTimeout(800);
    const end = await page.evaluate(() => ({
      won: window.__ember.scene().world.victory,
      text: document.getElementById('end').textContent ?? '',
      chip: document.querySelector('#endShape [data-shape="route"]')?.textContent ?? '',
    }));
    const cleared = (end.text.match(/Fights cleared: \d+ of \d+/) ?? [''])[0];
    check(end.won, `${tag}: won (god mode)`);
    check(cleared === `Fights cleared: ${n + 1} of ${n + 1}`, `${tag}: end "${cleared}"`);
    check(end.chip.replace(/\s+/g, ' ').trim() === `Rooms: ${n + 1}`, `${tag}: chip "${end.chip.trim()}"`);
  } catch (e) {
    check(false, `${tag}: ${e.message.split('\n')[0]}`);
  }
  check(!errs.length, `${tag}: no page errors${errs.length ? `: ${errs.slice(0, 3).join(' | ')}` : ''}`);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  const t0 = Date.now();
  for (const vp of sizes) for (const p of places) await one(browser, p, vp);
  await browser.close();
  srv.close();
  console.log(`${bad ? `${bad} FAIL` : 'ALL PASS'} in ${Math.round((Date.now() - t0) / 1000)} s`);
  process.exit(bad ? 1 : 0);
})();
