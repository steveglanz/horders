// A place's tiers start at its door (batch 16 step 5s, 20 Dec 2026).
//
// The 20 Dec panel's small phone tester loaded a tier-4 Emberwright (tools/heroes/matrix/emberwright/hero-t4.json, no
// lastTier, so the hub opened on tier 3) and the hub's new pick, the Coldmarrow, started at tier 3, below its door (4).
// Below its door a place has none of its door sizing: 10 s rooms and an 8-12 s Banked Queen that never hurt
// (tools/roomfeel.ts MODE=solo). This check loads that save, and checks the hub's pick starts at the place's door, its
// tier row has no tier under the door, the delve starts there, and the Kiln's row still starts at 1. 2D (hd2d=0).
//
//   npm run build && node tools/doortiercheck.cjs [hero.json]
// Prints ok/FAIL lines; exits 1 on any FAIL.
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');

const HERO_FILE = process.argv[2] || 'tools/heroes/matrix/emberwright/hero-t4.json';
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
    const row = () => page.evaluate(() => { const h = window.__ember.hub(); return { place: h.dungeon, tier: h.tier, row: [...document.querySelectorAll('#tiers [data-t]')].map((b) => Number(b.dataset.t)) }; });
    const pick = await row();
    console.log(`     the hub picks ${pick.place} tier ${pick.tier}; tier row ${pick.row.join(',')}`);
    check(pick.place === 'coldmarrow', 'the hub\'s new pick is the Coldmarrow');
    check(pick.tier === 4, `the pick starts at the Coldmarrow's door, tier 4 (was 3 before step 5s): ${pick.tier}`);
    check(pick.row.length > 0 && Math.min(...pick.row) === 4, `the Coldmarrow's tier row starts at 4: ${pick.row.join(',')}`);

    await page.evaluate(() => document.querySelector('#tiers [data-d="kiln"]')?.click());
    await page.waitForTimeout(300);
    const kiln = await row();
    check(kiln.place === 'kiln' && Math.min(...kiln.row) === 1, `the Kiln's tier row still starts at 1: ${kiln.row.join(',')}`);
    await page.evaluate(() => document.querySelector('#tiers [data-t="2"]')?.click());
    await page.waitForTimeout(200);
    await page.evaluate(() => document.querySelector('#tiers [data-d="coldmarrow"]')?.click());
    await page.waitForTimeout(300);
    const back = await row();
    check(back.place === 'coldmarrow' && back.tier === 4, `Kiln tier 2, then the Coldmarrow: tier moves up to its door: ${back.tier}`);

    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running', null, { timeout: 120000 });
    const run = await page.evaluate(() => { const w = window.__ember.scene().world; return { place: w.dungeonId, tier: w.tier }; });
    check(run.place === 'coldmarrow' && run.tier === 4, `the delve starts in ${run.place} tier ${run.tier}`);
    check(errs.length === 0, `no page errors${errs.length ? `: ${errs[0]}` : ''}`);
    await ctx.close();
  } finally {
    await browser.close();
    srv.close();
  }
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
