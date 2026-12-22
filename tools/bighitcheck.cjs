// Batch 16 step 5k: "name a big hit as it lands". On a phone (320x568 and 430x932), a real Kiln run: a scripted hit of
// 30% of max health with a named attack must float that name over the hero ("Ground Pound!") inside the view, and a
// scripted 5% hit must stay quiet. Step 5p adds damage that adds up: three 5% Lobs in one step float "Lob ×3!".
// Real build, no network.
// Usage: npx vite build && node tools/bighitcheck.cjs <outDir>   (~1 min)
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots/bighit');
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
const SIZES = [{ tag: 'w320', width: 320, height: 568 }, { tag: 'w430', width: 430, height: 932 }];
let failed = 0;
const fail = (m) => { console.log('FAIL', m); failed++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const z of SIZES) {
    const ctx = await b.newContext({ viewport: { width: z.width, height: z.height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const base = `http://127.0.0.1:${srv.address().port}/?seed=7`;
    await page.goto(base);
    await page.waitForFunction(() => !!window.__ember?.hero); await page.waitForTimeout(600);
    // A seasoned hero (past the opening), then the hub's start and a Kiln t3 run.
    await page.evaluate(() => {
      const h = window.__ember.hero();
      h.cls = 'emberwright'; h.runs = Math.max(h.runs ?? 0, 20); h.wins = Math.max(h.wins ?? 0, 12); h.maxTier = Math.max(h.maxTier ?? 1, 12); h.level = Math.max(h.level ?? 1, 14);
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
    });
    await page.goto(base);
    await page.waitForFunction(() => !!window.__ember?.hub); await page.waitForTimeout(800);
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 20000 });
    await page.evaluate(() => {
      const s = window.__ember.scene();
      s.scene.restart({ opts: { seed: 7, cls: 'emberwright', dungeon: 'kiln', tier: 3, heroName: 'Hero', party: [] }, hud: s.hud, onEnd: s.onEnd });
    });
    await page.waitForFunction(() => { const w = window.__ember.scene()?.world; return w && w.state === 'running' && w.time > 2; }, null, { timeout: 20000 });
    // Hit the hero: first a small named hit, then a big one. Lowest-level way in: World.hurtPlayer with a blow name.
    const hit = (share, blow, n = 1) => page.evaluate(({ share, blow, n }) => {
      const s = window.__ember.scene(); const w = s.world; const p = w.player;
      p.hp = p.maxHp; p.shieldT = 0; p.haloUsed = true; p.relicSpent = true;
      // Inside the next step, so the scene reads its event like any hit's (the world clears events as a step starts).
      window.__hit = null;
      const step = w.step;
      w.step = function (input) {
        step.call(this, input);
        w.step = step;
        const before = p.hp;
        this.burstLog = []; // only these hits count toward a burst (a Kiln floor's lava ticks would join them)
        for (let k = 0; k < n; k++) this.hurtPlayer(p.maxHp * share, -1, true, 'Cinder Brute', blow);
        window.__hit = { lost: before - p.hp, max: p.maxHp, names: this.events.filter((e) => e.type === 'playerHurt').map((e) => e.name || '') };
      };
    }, { share, blow, n }).then(() => page.waitForFunction(() => window.__hit, null, { timeout: 5000 })).then((h) => h.jsonValue());
    const floats = (word) => page.evaluate((word) => window.__ember.scene().floats.filter((f) => f.life > 0 && f.txt.text === word).map((f) => ({ x: f.txt.x, y: f.txt.y, w: f.txt.displayWidth, life: f.life })), word);
    const small = await hit(0.05, 'Tiny Tap');
    await page.waitForTimeout(250);
    const sf = await floats('Tiny Tap!');
    console.log(`${z.tag}: small hit ${Math.round(small.lost)} of ${small.max} -> named floats ${sf.length}`);
    if (sf.length) fail(`${z.tag}: a ${Math.round((small.lost / small.max) * 100)}% hit named itself`);
    const big = await hit(0.3, 'Ground Pound');
    await page.waitForTimeout(250);
    const bf = await floats('Ground Pound!');
    await page.screenshot({ path: path.join(out, `${z.tag}.png`) });
    // Its place on screen: the scene's own world-to-screen (2D) or the 3D view's projection.
    const onScreen = await page.evaluate(() => {
      const s = window.__ember.scene(); const f = s.floats.find((q) => q.life > 0 && q.txt.text === 'Ground Pound!');
      if (!f) return null;
      const cam = s.cameras.main; const v = cam.worldView;
      return { inView: f.txt.x - f.txt.displayWidth / 2 >= v.x - 1 && f.txt.x + f.txt.displayWidth / 2 <= v.right + 1, alpha: f.txt.alpha };
    });
    console.log(`${z.tag}: big hit ${Math.round(big.lost)} of ${big.max} -> named floats ${bf.length} ${JSON.stringify(onScreen)}`);
    if (!bf.length) fail(`${z.tag}: a ${Math.round((big.lost / big.max) * 100)}% hit did not name "Ground Pound"`);
    else if (!onScreen?.inView) fail(`${z.tag}: the name runs off the view`);
    // Step 5p: past the 2 s burst window of the hits above, three small hits in a row add up to 15% and name themselves.
    await page.evaluate(() => { const s = window.__ember.scene(); window.__t0 = s.world.time; s.warp = 1; });
    await page.waitForFunction(() => window.__ember.scene().world.time > window.__t0 + 2.5, null, { timeout: 30000 });
    const burst = await hit(0.05, 'Lob', 3);
    await page.waitForTimeout(250);
    const uf = await floats('Lob ×3!');
    await page.screenshot({ path: path.join(out, `${z.tag}-burst.png`) });
    console.log(`${z.tag}: three 5% Lobs ${Math.round(burst.lost)} of ${burst.max} (events ${JSON.stringify(burst.names)}) -> "Lob ×3!" floats ${uf.length}`);
    if (!uf.length) fail(`${z.tag}: damage that adds up (${Math.round((burst.lost / burst.max) * 100)}%) did not name "Lob ×3!"`);
    if (errs.length) fail(`${z.tag}: page errors ${errs.join(' / ')}`);
    await ctx.close();
  }
  console.log(failed ? `${failed} FAIL` : 'ALL PASS');
  process.exitCode = failed ? 1 : 0;
  await b.close(); srv.close();
})();
