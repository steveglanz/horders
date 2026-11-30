// STRIKE HOLD (crucible-draws, 30 Nov): a boss cast that chains straight into the next move (BOSS=slag: Ladle Pour into her tank swing; BOSS=glut: Gorge into Chomp), shot as it chains. Made from grandmother-slag48/shots.cjs. Grandmother Slag as pixel art (HD-2D, slag48.ts, 30 Nov): her Crucible boss room (always 4 heroes: a raid) with the hero(es) 75 units south of her,
// at three moments (breathing, Ladle Pour winding up, the pour going off) plus the draw count. Made from kiln-verticality/shots.cjs.
// The world is stepped by hand (scene frozen at warp 0), so a "before" and an "after" build show the same moment.
// Usage: npm run build && node docs/art/grandmother-slag48/shots.cjs <dist> <outDir> <tag>
//   Env: VW/VH (430x932, iPhone 15 Pro Max), DSF (2), PARTY=1 for 4 heroes (draw cost check).
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(process.argv[2] || 'dist'); const out = process.argv[3] || 'shots';
const tag = process.argv[4] || 'after';
const party = true; const B = process.env.BOSS === 'glut' ? { glut: true, kind: 'vorhulm', first: 'coalGorge' } : { glut: false, kind: 'grandmotherSlag', first: 'ladlePour' }; // a raid always takes four heroes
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
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=3&god=1&hd2d=1`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
  await page.evaluate(([party, B]) => { const s = window.__ember.scene(); s.warp = 1;
    const o = B.glut ? { cls: 'slagbinder', dungeon: 'hoard', tier: 9, invulnerable: true, seed: 3 } : { cls: 'slagbinder', dungeon: 'crucible', tier: 9, invulnerable: true, seed: 3 };
    o.route = [B.kind];
    if (party) Object.assign(o, { party: [{ cls: 'bulwark' }, { cls: 'lumen' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3 });
    s.scene.restart({ opts: o, hud: s.hud, onEnd: () => {} }); }, [party, B]);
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
  for (let k = 0; k < 600; k++) { const ok = await page.evaluate(() => { const w = window.__ember.scene().world; if (w.state === 'draft') w.choose(0); w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); const b = w.enemies[w.bossIndex]; return !!b && b.alive && w.time - b.spawnedAt > 2; }); if (ok) break; }
  console.log('boss in', await page.evaluate(() => { const w = window.__ember.scene().world; const b = w.enemies[w.bossIndex]; return b ? [b.kind, w.time, w.state] : null; }));
  // The chain: render her first cast's bar, step to the tick it ends (the next move winds up at once), render (the
  // renderer stamps the blow), then 3 more ticks and shoot: main shows the next wind-up, this branch the blow.
  const name = `${tag}-${B.kind}-${VW}x${VH}`;
  const r1 = await page.evaluate((first) => { const w = window.__ember.scene().world; const b = w.enemies[w.bossIndex];
    for (let k = 0; k < 6000 && b.castId !== first; k++) { if (k % 20 === 0) w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = b.x - 30 + i * 30; p.y = p.py = b.y + 75 + (i ? 30 : 0); }); w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); }
    return b.castId + ' at ' + w.time.toFixed(2); }, B.first);
  console.log('first cast', r1); await frames();
  await page.screenshot({ path: path.join(out, `${name}-1-wind.png`) });
  const r2 = await page.evaluate(() => { const w = window.__ember.scene().world; const b = w.enemies[w.bossIndex]; const id = b.castId;
    for (let k = 0; k < 600 && b.castId === id; k++) w.step(w.heroes.map(() => ({ x: 0, y: 0 })));
    return `ended ${w.time.toFixed(2)}, now cast '${b.castId}' swingT ${b.swingT.toFixed(2)}`; });
  console.log(r2); await frames();
  console.log('3 ticks on:', await page.evaluate(() => { const w = window.__ember.scene().world; const b = w.enemies[w.bossIndex]; for (let j = 0; j < 3; j++) w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); return `cast '${b.castId}' swingT ${b.swingT.toFixed(2)}`; }));
  await frames();
  await page.screenshot({ path: path.join(out, `${name}-2-after-chain.png`) });
  // And 0.3 s later the next move's wind-up shows on both.
  await page.evaluate(() => { const w = window.__ember.scene().world; for (let j = 0; j < 18; j++) w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); });
  await frames();
  await page.screenshot({ path: path.join(out, `${name}-3-next-wind.png`) });
  console.log(name, 'draws', await page.evaluate(() => window.__ember.scene().hd2d.stats().calls));
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
})();
