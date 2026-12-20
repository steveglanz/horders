// "Delve again" goes back to the place just played (batch 16 step 4a, 19 Dec 2026).
//
// The 19 Dec panel's survivors fan won a bot-filled Ashvents delve and "Delve again" started the Kiln. The hub picks a
// newly opened place once ("New", hub.tellNewPlace) and hands the Delve button back to the player's own pick as soon as
// the hero has been there; the run's end writes the Seen log, so the pick went back to the Kiln before the button was
// tapped. This check plays that: a save that has never been past the Kiln (the panel's Emberwright, level 9, tier 10),
// the hub's new pick, a delve there that is won (the world is told it ended in a win after a few seconds of autopilot),
// then "Delve again", and checks the new delve is in the same place and tier. 2D (hd2d=0), god mode.
// Batch 16 step 5g (19 Dec panel, small phone Q4): the same rule the other way home. A second pass takes "Main menu"
// after the win and checks the hub still picks the place just played, and that its Delve button starts it.
//
//   npm run build && node tools/againcheck.cjs [hero.json]
// Prints ok/FAIL lines; exits 1 on any FAIL.
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');

const HERO_FILE = process.argv[2] || '/mnt/project-files/horders/playtesters/reports/2026-12-19-batch15/heroes/kid-ember-l9.json';
const HERO = fs.readFileSync(HERO_FILE, 'utf8');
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

(async () => {
  const browser = await chromium.launch();
  try {
   for (const way of ['again', 'menu']) {
    console.log(`-- ${way === 'again' ? '"Delve again"' : '"Main menu", then Delve'}`);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, HERO);
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?hd2d=0&god=1&seed=7`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(1500);
    const pick = await page.evaluate(() => { const h = window.__ember.hub(); return { place: h.dungeon, tier: h.tier }; });
    check(pick.place !== 'kiln', `the hub picks a newly opened place: ${pick.place} tier ${pick.tier}`);

    // Delve, play a few seconds on autopilot (so the run meets the place's foes), then mark it won (the next step ends it, as a boss kill does).
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running', null, { timeout: 120000 });
    const first = await page.evaluate(() => { const w = window.__ember.scene().world; return { place: w.dungeonId, tier: w.tier }; });
    check(first.place === pick.place && first.tier === pick.tier, `delve 1 is in ${first.place} tier ${first.tier}`);
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; });
    await page.waitForTimeout(8000);
    await page.evaluate(() => { const w = window.__ember.scene().world; w.victory = true; });
    const won = await page.waitForSelector('#end:not([hidden])', { timeout: 60000 }).then(() => true, () => false);
    check(won, 'the win\'s end screen shows');
    const after = await page.evaluate(() => ({ hub: window.__ember.hub().dungeon, label: document.getElementById('againBtn').textContent }));
    console.log(`     after the win the hub's pick is ${after.hub}; the button says "${after.label}"`);

    if (way === 'menu') {
      await page.evaluate(() => document.getElementById('menuBtn').click());
      await page.waitForTimeout(800);
      const hub = await page.evaluate(() => ({ place: window.__ember.hub().dungeon, pill: document.getElementById('placePill').textContent }));
      check(hub.place === first.place, `back in town the hub picks ${hub.place} (delve 1 was ${first.place}); the pill says "${hub.pill}"`);
      await page.evaluate(() => document.getElementById('startBtn').click());
    } else {
      // Delve again.
      await page.evaluate(() => document.getElementById('againBtn').click());
    }
    await page.waitForFunction(() => { const w = window.__ember.scene()?.world; return w && w.state === 'running' && w.time < 3; }, null, { timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(500);
    const second = await page.evaluate(() => { const w = window.__ember.scene().world; return { place: w.dungeonId, tier: w.tier }; });
    check(second.place === first.place, `${way === 'again' ? '"Delve again"' : 'the hub\'s Delve'} starts ${second.place} (delve 1 was ${first.place})`);
    check(second.tier >= first.tier, `at tier ${second.tier} (delve 1 tier ${first.tier}; a win on the top tier may move it up)`);
    check(!errs.length, `no page errors ${errs.length ? JSON.stringify(errs.slice(0, 3)) : ''}`);
    await ctx.close();
   }
  } finally { await browser.close(); srv.close(); }
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
