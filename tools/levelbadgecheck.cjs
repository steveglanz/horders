// Batch 15 step 13b (19 Dec panel: 6 of 6 read the run badge as the hero's level; two tapped it and nothing happened).
// Batch 16 step 5a (19 Dec panel: 7 of 8 read "DELVE n" as the floor): "Run Lv" over the number, and it fills with XP.
// Starts a delve on a fake backend at 320x568 and 430x932, then checks the run HUD's level badge: it says "Run Lv" over
// the number, nothing in it is cut, its tap box is at least 44 px, a real touch tap shows its tip (HELP.runLevel), a
// second tap hides it, and the tip goes by itself. Prints ok/FAIL lines and exits 1 on any FAIL.
//   npm run build && node tools/levelbadgecheck.cjs [outDir]   (shots of the HUD top and the open tip go to outDir)
const { chromium } = require('playwright');
const { runStarted } = require('./runlib.cjs');
const http = require('http'), fs = require('fs'), path = require('path');
const dist = path.resolve('dist');
const OUT = process.argv[2] || '/tmp/levelbadge';
fs.mkdirSync(OUT, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0);
const base = `http://127.0.0.1:${srv.address().port}/`;
async function fake(page) {
  await page.route('https://*.supabase.co/**', async (route) => {
    const req = route.request(); const u = new URL(req.url());
    const json = (b, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.pathname === '/auth/v1/signup') return json({ access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'u1' } });
    if (u.pathname === '/rest/v1/hero_saves' && req.method() === 'GET') return json([]);
    if (u.pathname === '/rest/v1/hero_saves') return route.fulfill({ status: 201, body: '' });
    return json([], 200);
  });
}
let fails = 0;
const check = (good, line) => { if (!good) fails++; console.log(`${good ? 'ok  ' : 'FAIL'} ${line}`); };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [W, H] of [[320, 568], [430, 932]]) {
    const hero = fs.readFileSync('tools/heroes/hero-t6.json', 'utf8');
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
    const page = await ctx.newPage();
    await fake(page);
    await page.goto(base + '?seed=3&hd2d=0'); // the badge is page, not scene: in 3D a CI runner's software GPU stalls for seconds at a time
    await page.waitForFunction(() => !!window.__ember, null, { timeout: 120000 });
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => window.__ember.scene()?.world && document.getElementById('hd2dLoad').hidden, null, { timeout: 180000 });
    await runStarted(page, { ticks: 1 }); // the entrance's Spark picks first
    await page.waitForTimeout(1200);
    // Hold the fight still so nothing else (a draft, a banner) moves the badge while it is checked.
    // The badge says "Run Lv" on a hero's first delves only (batch 18 step 5).
    await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; s.hud.heroRuns = () => 2; });
    // Drawn on the HUD's next tick.
    await page.waitForFunction(() => document.querySelector('#level small')?.getClientRects().length > 0, null, { timeout: 10000, polling: 50 }).catch(() => {});
    const b = await page.evaluate(() => {
      const el = document.getElementById('level'), r = el.getBoundingClientRect();
      const be = getComputedStyle(el, '::before'), ins = parseFloat(be.top) || 0;
      const small = el.querySelector('small');
      return { fill: el.style.getPropertyValue('--fill'), bg: getComputedStyle(el).backgroundImage, tag: el.tagName, text: el.innerText.replace(/\s+/g, ' ').trim(), aria: el.getAttribute('aria-label'), w: r.width, h: r.height,
        tapW: r.width - 2 * ins, tapH: r.height - 2 * ins, cx: r.left + r.width / 2, cy: r.top + r.height / 2,
        smallW: small.getBoundingClientRect().width, smallL: small.getBoundingClientRect().left, smallR: small.getBoundingClientRect().right, l: r.left, r: r.right };
    });
    check(b.tag === 'BUTTON', `${W} badge is a button`);
    check(/^Run Lv \d+$/i.test(b.text), `${W} badge reads "${b.text}"`);
    check(b.aria === `Run level ${b.text.match(/\d+/)?.[0]}`, `${W} aria "${b.aria}"`);
    check(b.smallL >= b.l + 2 && b.smallR <= b.r - 2, `${W} "Run Lv" fits inside the badge (${Math.round(b.smallW)} of ${Math.round(b.w)} px)`);
    check(/^\d+%$/.test(b.fill) && /linear-gradient/.test(b.bg), `${W} the badge fills with XP (--fill ${b.fill || 'unset'})`);
    check(b.tapW >= 44 && b.tapH >= 44, `${W} tap box ${Math.round(b.tapW)}x${Math.round(b.tapH)}`);
    await page.screenshot({ path: `${OUT}/hud-top-${W}x${H}.png`, clip: { x: 0, y: 0, width: W, height: 90 } });
    const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('#level') ? 'level' : document.elementFromPoint(x, y)?.id, [b.cx, b.cy]);
    check(hit === 'level', `${W} the badge's middle hits the badge (${hit})`);
    // A tap is handled a frame or two later, and a slow machine's frames are long.
    // Well under the 6 s after which the tip goes by itself, so a hidden tip is the tap's doing.
    const tipIs = (up) => page.waitForFunction((up) => { const t = document.getElementById('tip'); return (!!t && !t.hidden) === up; }, up, { timeout: 2500, polling: 50 }).catch(() => {});
    const tip = () => page.evaluate(() => { const t = document.getElementById('tip'); return t && !t.hidden ? t.textContent : ''; });
    await page.touchscreen.tap(b.cx, b.cy);
    await tipIs(true);
    const t1 = await tip();
    check(/^Run level: your level for this run only/.test(t1), `${W} tap shows the tip: "${t1.slice(0, 60)}..."`);
    await page.touchscreen.tap(b.cx, b.cy);
    await tipIs(false);
    check((await tip()) === '', `${W} a second tap hides it`);
    await page.touchscreen.tap(b.cx, b.cy);
    await tipIs(true);
    // Shot here, not before the second tap: a shot slower than the tip's own 6 s made that tap open it again (CI, 25 Dec).
    await page.screenshot({ path: `${OUT}/tip-${W}x${H}.png`, clip: { x: 0, y: 0, width: W, height: Math.min(H, 220) } });
    await page.waitForTimeout(6500);
    check((await tip()) === '', `${W} the tip goes by itself after 6 s`);
    const still = await page.evaluate(() => { const sc = window.__ember.scene(); return !!sc && !sc.paused && !!sc.world && !sc.world.over; });
    check(still, `${W} the delve is still on (the tap did not pause or end it)`);
    await ctx.close();
  }
  console.log(fails ? `${fails} FAIL` : 'ALL PASS');
  await browser.close(); srv.close();
  process.exit(fails ? 1 : 0);
})();
