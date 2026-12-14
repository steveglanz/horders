// The Kiln Mother's rush (BOSS_RUSH) drawn as a charge (14 Dec, renderer.ts RUSH_ART): brace, dash, skid. Puts the
// hero 340 units away (south-east) and forces a rush, then shoots the brace (40% and 95% of the wind-up), the dash (halfway)
// and the skid, with the draw count at each. Made from fork-leap/shots.cjs. The world is stepped by hand (scene frozen
// at warp 0), so a "before" build and an "after" build show the same moments.
// Usage: npm run build && node docs/art/boss-charge/shots.cjs <dist> <outDir> <tag>
//   Env: VW/VH (430x932), DSF (2), PARTY=1 for 4 heroes (draw cost check), FLAT=1 for the 2D view.
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(process.argv[2] || 'dist'); const out = process.argv[3] || 'shots';
const tag = process.argv[4] || 'after';
const party = !!process.env.PARTY, onMap = false, flat = !!process.env.FLAT;
const BOSS = 'kilnMother', PLACE = ['kiln', 2];
fs.mkdirSync(out, { recursive: true });
const srv = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  const f = path.join(dist, p === '/hd2d.js' ? 'hd2d.js' : 'index.html');
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' });
  r.end(fs.readFileSync(f));
}).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const VW = +(process.env.VW || 430), VH = +(process.env.VH || 932);
  const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: +(process.env.DSF || 2), isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.addInitScript(() => localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full' })));
  const hero = fs.readFileSync(path.resolve(__dirname, '../../../tools/heroes/hero-t8.json'), 'utf8');
  await ctx.addInitScript((h) => localStorage.setItem('horders.hero.v1', h), hero);
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=3&god=1&hd2d=${flat ? 0 : 1}`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
  await page.evaluate(([party, onMap, BOSS, PLACE]) => { const s = window.__ember.scene(); s.warp = 1;
    const o = { cls: 'slagbinder', dungeon: PLACE[0], tier: PLACE[1], invulnerable: true, seed: 3 };
    if (onMap) o.halls = true; else o.route = [BOSS];
    if (party) Object.assign(o, { party: [{ cls: 'bulwark' }, { cls: 'lumen' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3 });
    s.scene.restart({ opts: o, hud: s.hud, onEnd: () => {} }); }, [party, onMap, BOSS, PLACE]);
  await page.waitForTimeout(1500);
  await page.waitForFunction((flat) => window.__ember.scene()?.world?.tick > 2 && (flat || window.__ember.scene().hd2d), flat, { timeout: 300000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; s.autopilot = false; });
  console.log('loaded');
  const step = () => page.evaluate(() => { const w = window.__ember.scene().world; if (w.state === 'draft') w.choose(0); w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); });
  for (let k = 0; k < 600; k++) { const ok = await page.evaluate(() => { const w = window.__ember.scene().world; if (w.state === 'draft') w.choose(0); w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); const b = w.enemies[w.bossIndex]; return !!b && b.alive && b.kind === 'kilnMother' && w.time - b.spawnedAt > 2; }); if (ok) break; }
  // Heroes 340 units away (south-east), standing still; her far clock is full, so she rushes on the next step.
  const place = () => page.evaluate(() => { const w = window.__ember.scene().world; const b = w.enemies[w.bossIndex];
    b.castId = ''; b.castT = 0; b.swingT = 0; b.farT = 99; b.lungeT = 0;
    w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = b.x + 210 + 40 * i; p.y = p.py = b.y + 260; });
    return { lungeW: b.lungeW }; });
  const st0 = () => page.evaluate(() => { const b = window.__ember.scene().world.enemies[window.__ember.scene().world.bossIndex]; return { w: b.lungeW, d: b.lungeD }; });
  await place();
  let wind = 0;
  for (let k = 0; k < 20; k++) { await step(); const s = await st0(); if (s.w > 0) { wind = s.w; break; } await place(); }
  console.log('wind', wind);
  const frames = () => page.evaluate(() => new Promise((r) => { let n = 0; const f = () => (++n > 20 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }));
  const name = `${tag}${party ? '-party' : ''}${flat ? '-2d' : ''}-${VW}x${VH}`;
  const shoot = async (label) => {
    await frames();
    const st = flat ? { calls: '-' } : await page.evaluate(() => window.__ember.scene().hd2d.stats());
    await page.screenshot({ path: path.join(out, `${name}-${label}.png`) });
    console.log(name, label, 'draws', st.calls);
  };
  for (const [want, label] of [[0.4, 'brace40'], [0.95, 'brace95']]) {
    for (let k = 0; k < 400; k++) { const s = await st0(); if (s.w <= 0 || 1 - s.w / wind >= want) break; await step(); }
    await shoot(label);
  }
  let dash = 0;
  for (let k = 0; k < 100; k++) { const s = await st0(); if (s.d > 0) { dash = s.d; break; } await step(); }
  for (let k = 0; k < 100; k++) { const s = await st0(); if (s.d <= dash * 0.45) break; await step(); }
  await shoot('dash');
  for (let k = 0; k < 100; k++) { const s = await st0(); if (s.d <= 0) break; await step(); }
  await step(); await step(); await step();
  await shoot('skid');
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
})();
