// Your own mark in a party (batch 6 step 4, 15 Dec 2026): a four-hero Cousin Fork fight (the Ashvents, tier 7, 3D) at two
// moments: walking up to him, and his Split Flame spread mark round every hero (TOGETHER, every 30 s). Prints draw calls.
// Made from docs/art/cousins48/shots.cjs. The world is stepped by hand (scene frozen at warp 0), so a "before" and an
// "after" build show the same moment.
// Usage: npm run build && node docs/art/own-hero/shots.cjs <dist> <outDir> <tag>
//   Env: VW/VH (390x844), DSF (2).
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(process.argv[2] || 'dist'); const out = process.argv[3] || 'shots';
const tag = process.argv[4] || 'after';
fs.mkdirSync(out, { recursive: true });
const srv = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  const f = path.join(dist, p === '/hd2d.js' ? 'hd2d.js' : 'index.html');
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' });
  r.end(fs.readFileSync(f));
}).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const VW = +(process.env.VW || 390), VH = +(process.env.VH || 844);
  const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: +(process.env.DSF || 2), isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.addInitScript(() => localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full' })));
  const hero = fs.readFileSync(path.resolve(__dirname, '../../../tools/heroes/hero-t8.json'), 'utf8');
  await ctx.addInitScript((h) => localStorage.setItem('horders.hero.v1', h), hero);
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=3&god=1&hd2d=1`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 1;
    const o = { cls: 'slagbinder', dungeon: 'ashvents', tier: 7, invulnerable: true, seed: 3, route: ['ysmeret'],
      party: [{ cls: 'bulwark' }, { cls: 'lumen' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3 };
    s.scene.restart({ opts: o, hud: s.hud, onEnd: () => {} }); });
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 2 && window.__ember.scene().hd2d, null, { timeout: 300000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; s.autopilot = false; });
  // The four heroes in a tight row in front of him (the crowd the kid could not read), you second from the left.
  const place = () => page.evaluate(() => { const w = window.__ember.scene().world; const b = w.enemies[w.bossIndex];
    if (!b) return false;
    const spots = [[-20, 95], [-70, 110], [30, 115], [75, 95]];
    w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = b.x + spots[i][0]; p.y = p.py = b.y + spots[i][1]; });
    return true; });
  const frames = () => page.evaluate(() => new Promise((r) => { let n = 0; const f = () => (++n > 20 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }));
  for (let k = 0; k < 600; k++) { const ok = await page.evaluate(() => { const w = window.__ember.scene().world; if (w.state === 'draft') w.choose(0); w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); const b = w.enemies[w.bossIndex]; return !!b && b.alive && b.kind === 'ysmeret' && w.time - b.spawnedAt > 2; }); if (ok) break; }
  console.log('boss in', await page.evaluate(() => { const w = window.__ember.scene().world; const b = w.enemies[w.bossIndex]; return b ? [b.kind, w.time, w.state] : null; }));
  await place();
  for (let k = 0; k < 3; k++) await page.evaluate(() => { const w = window.__ember.scene().world; w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); });
  await place(); await frames();
  const name = `${tag}-fork-party-${VW}x${VH}`;
  let st = await page.evaluate(() => window.__ember.scene().hd2d.stats());
  await page.screenshot({ path: path.join(out, `${name}-walk.png`) });
  console.log(name, 'walk draws', st.calls);
  // Step to his Split Flame (a red mark round every hero), keeping the heroes in their row, and shoot it 2 s in.
  const got = await page.evaluate(() => { const w = window.__ember.scene().world;
    for (let k = 0; k < 4000; k++) {
      if (k % 10 === 0) { const b = w.enemies[w.bossIndex]; const spots = [[-20, 95], [-70, 110], [30, 115], [75, 95]];
        if (b) w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = b.x + spots[i][0]; p.y = p.py = b.y + spots[i][1]; }); }
      w.step(w.heroes.map(() => ({ x: 0, y: 0 })));
      if (w.tgMarkT > 0 && w.tgMarkT < 2.2) return w.time;
    }
    return false; });
  await place(); await frames();
  st = await page.evaluate(() => window.__ember.scene().hd2d.stats());
  await page.screenshot({ path: path.join(out, `${name}-mark.png`) });
  console.log(name, 'mark', got ? 'caught at ' + got.toFixed(2) + ' s' : 'NOT caught', 'draws', st.calls);
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
})();
