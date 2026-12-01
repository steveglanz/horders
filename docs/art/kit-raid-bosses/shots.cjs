// Raid and group bosses as free sprites (01 Dec 2026, tools/kit/kitbosses.py): a boss's room with the
// hero(es) 75 units south of it, at three moments (walking, a move winding up, the blow) plus the draw count. Made from
// kit-bosses/shots.cjs, with the boss picked by BOSS.
// The world is stepped by hand (scene frozen at warp 0), so a "before" and an "after" build show the same moment.
// Usage: npm run build && BOSS=colossus node docs/art/kit-raid-bosses/shots.cjs <dist> <outDir> <tag>
//   BOSS: colossus | regent | vorhulm | ysmeret (default colossus). Raids always take 4 heroes; PARTY=1 for the group bosses.
//   Env: VW/VH (430x932, iPhone 15 Pro Max), DSF (2), PARTY=1 for 4 heroes (draw cost check).
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(process.argv[2] || 'dist'); const out = process.argv[3] || 'shots';
const tag = process.argv[4] || 'after';
const BOSS = process.env.BOSS || 'colossus';
const RAID = ['colossus', 'regent', 'vorhulm'].includes(BOSS);
const party = RAID || !!process.env.PARTY, onMap = false;
const WHERE = { colossus: ['smeltery', 9], regent: ['flue', 9], vorhulm: ['hoard', 9], ysmeret: ['ashvents', 7] }[BOSS];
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
  const hero = fs.readFileSync(path.resolve('tools/heroes/hero-t8.json'), 'utf8');
  await ctx.addInitScript((h) => localStorage.setItem('horders.hero.v1', h), hero);
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=3&god=1&hd2d=1`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
  await page.evaluate(([party, onMap, BOSS, WHERE]) => { const s = window.__ember.scene(); s.warp = 1;
    const o = { cls: 'slagbinder', dungeon: WHERE[0], tier: WHERE[1], invulnerable: true, seed: 3 };
    if (onMap) o.halls = true; else o.route = [BOSS];
    if (party) Object.assign(o, { party: [{ cls: 'bulwark' }, { cls: 'lumen' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3 });
    s.scene.restart({ opts: o, hud: s.hud, onEnd: () => {} }); }, [party, onMap, BOSS, WHERE]);
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 2 && window.__ember.scene().hd2d, null, { timeout: 300000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; s.autopilot = false; });
  const place = () => page.evaluate(() => { const w = window.__ember.scene().world; const b = w.enemies[w.bossIndex];
    if (!b) return false;
    w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = b.x - 45 + i * 30; p.y = p.py = b.y + 75 + (i ? 30 : 0); });
    return true; });
  const frames = () => page.evaluate(() => new Promise((r) => { let n = 0; const f = () => (++n > 20 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }));
  console.log('loaded');
  // Step until she is in the room, then keep the heroes in front of her.
  for (let k = 0; k < 600; k++) { const ok = await page.evaluate((BOSS) => { const w = window.__ember.scene().world; if (w.state === 'draft') w.choose(0); w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); const b = w.enemies[w.bossIndex]; return !!b && b.alive && b.kind === BOSS && w.time - b.spawnedAt > 2; }, BOSS); if (ok) break; }
  console.log('boss in', await page.evaluate(() => { const w = window.__ember.scene().world; const b = w.enemies[w.bossIndex]; return b ? [b.kind, w.time, w.state] : null; }));
  await place();
  for (let k = 0; k < 3; k++) await page.evaluate(() => { const w = window.__ember.scene().world; w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); });
  await place(); await frames();
  const stats = await page.evaluate(() => window.__ember.scene().hd2d.stats());
  const name = `${tag}-${BOSS}${party ? '-party' : ''}-${VW}x${VH}`;
  await page.screenshot({ path: path.join(out, `${name}-walk.png`) });
  console.log(name, 'draws', stats.calls);
  // Her moves: step until one winds up (a cast bar, or a swing), shoot; then until one goes off, shoot.
  for (const [want, label] of [['wind', 'wind'], ['atk', 'atk']]) {
    const got = await page.evaluate((want) => { const w = window.__ember.scene().world; const b = w.enemies[w.bossIndex];
      for (let k = 0; k < 1200; k++) {
        if (k % 20 === 0) w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = b.x - 30 + i * 30; p.y = p.py = b.y + 75 + (i ? 30 : 0); });
        const t0 = b.touchCd, a0 = b.abilityT, c0 = !!b.castId; w.step(w.heroes.map(() => ({ x: 0, y: 0 })));
        // Bosses have no touch blow (NO_TOUCH): `wind` shows through a cast bar or a swing wind-up
        // and `atk` when one goes off (its cast bar ends, abilityT jumps or a swing lands); for a cast, the bar is rendered, then the world steps to its end and a few ticks into the blow.
        if (want === 'wind' ? !!b.castId || (b.swingT > 0 && b.swingT < 0.3) : b.touchCd > t0 + 0.05 || b.abilityT > a0 + 0.05 || (want === 'atk' && !c0 && b.castId)) return w.time;
      }
      return false; }, want);
    if (want === 'atk') { // the renderer must see the cast bar to know the cast went off: render it, then step to its end
      await frames();
      await page.evaluate(() => { const w = window.__ember.scene().world; const b = w.enemies[w.bossIndex];
        for (let k = 0; k < 300 && b.castId; k++) w.step(w.heroes.map(() => ({ x: 0, y: 0 })));
      });
      // The renderer stamps the blow when it sees the bar gone; a few ticks later the strike is at full reach.
      await frames();
      await page.evaluate(() => { const w = window.__ember.scene().world; for (let j = 0; j < 4; j++) w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); });
    }
    await frames();
    const s2 = await page.evaluate(() => window.__ember.scene().hd2d.stats());
    await page.screenshot({ path: path.join(out, `${name}-${label}.png`) });
    console.log(name, label, got ? 'caught at ' + got.toFixed(2) + ' s' : 'NOT caught', 'draws', s2.calls);
  }
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
})();
