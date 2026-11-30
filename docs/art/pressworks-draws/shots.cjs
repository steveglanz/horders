// Pressworks draws (30 Nov): Cousin Stamp's room with four heroes, at his first wind-up (the eleven Rivets rings on the
// floor, the 107-draw peak) and two more moments, plus the draw count and a dump of the sim at each shot.
// Made from cousins48/shots.cjs (the boss moments) and kiln-room-draws/shots.cjs (Phaser's loop stepped by hand at a
// fixed 1/30 s and Math.random seeded, so the 3D view's clock and motes match in a before and an after build).
// For a pixel-exact look check also swap Math.random out of three's uuid maker in both builds (README.md).
// Usage: npm run build && node docs/art/pressworks-draws/shots.cjs <dist> <outDir> <tag>
//   Env: VW/VH (430x932, iPhone 15 Pro Max), DSF (2), PARTY=0 for solo (default 4 heroes).
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(process.argv[2] || 'dist'); const out = process.argv[3] || 'shots';
const tag = process.argv[4] || 'after';
const party = process.env.PARTY !== '0';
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
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=3&god=1&hd2d=1`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.game.loop.sleep(); window.__T = performance.now();
    let r = 12345; Math.random = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648);
    window.__step = (n) => { const s = window.__ember.scene(); for (let k = 0; k < n; k++) { window.__T += 1000 / 30; s.game.step(window.__T, 1000 / 30); } }; });
  await page.evaluate((party) => { const s = window.__ember.scene();
    const o = { cls: 'slagbinder', dungeon: 'pressworks', tier: 10, route: ['oskel'], invulnerable: true, seed: 3 };
    if (party) Object.assign(o, { party: [{ cls: 'bulwark' }, { cls: 'lumen' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3 });
    s.scene.restart({ opts: o, hud: s.hud, onEnd: () => {} }); }, party);
  for (let k = 0; k < 3000; k++) {
    const up = await page.evaluate(() => { window.__step(1); const s = window.__ember.scene(); return !!(s?.world?.tick > 2 && s.hd2d); });
    if (up) break;
    await page.waitForTimeout(20);
  }
  await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; s.autopilot = false; let r = 777; Math.random = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648); });
  const frames = () => page.evaluate(() => window.__step(20));
  // Step until he is in the room, then keep the heroes 75 units in front of him (as cousins48).
  await page.evaluate(() => { const w = window.__ember.scene().world; const still = () => w.heroes.map(() => ({ x: 0, y: 0 }));
    for (let k = 0; k < 600; k++) { if (w.state === 'draft') w.choose(0); w.step(still()); const b = w.enemies[w.bossIndex]; if (b && b.alive && b.kind === 'oskel' && w.time - b.spawnedAt > 2) break; } });
  const place = () => page.evaluate(() => { const w = window.__ember.scene().world; const b = w.enemies[w.bossIndex];
    w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = b.x - 45 + i * 30; p.y = p.py = b.y + 75 + (i ? 30 : 0); }); });
  await place();
  await page.evaluate(() => { const w = window.__ember.scene().world; for (let k = 0; k < 3; k++) w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); });
  await place(); await frames();
  // The sim at each shot: tick, rng state, every live foe's and hero's position and health, every telegraph.
  const dump = () => page.evaluate(() => { const w = window.__ember.scene().world;
    return JSON.stringify({ tick: w.tick, time: w.time, rng: JSON.stringify(w.rng ?? null),
      foes: w.enemies.filter((e) => e.alive).map((e) => [e.kind, e.x, e.y, e.hp, e.castId ?? '']),
      heroes: w.heroes.map((_, i) => { const p = w.heroData(i).player; return [p.x, p.y, p.hp]; }),
      tels: w.telegraphs.filter((t) => t.alive).map((t) => [t.kind, t.shape ?? '', t.x, t.y, t.r, t.t, t.dur]) }); });
  const shot = async (label) => {
    const s = await page.evaluate(() => window.__ember.scene().hd2d.stats());
    const tels = await page.evaluate(() => window.__ember.scene().world.telegraphs.filter((t) => t.alive).length);
    const name = `${tag}-pressworks-${party ? 'party' : 'solo'}-${VW}x${VH}-${label}`;
    await page.screenshot({ path: path.join(out, `${name}.png`) });
    fs.writeFileSync(path.join(out, `${name}.sim.json`), await dump());
    console.log(name, 'draws', s.calls, 'telegraphs', tels);
  };
  await shot('walk');
  // His first wind-up (a cast bar): the Rivets rings are on the floor.
  await page.evaluate(() => { const w = window.__ember.scene().world; const b = w.enemies[w.bossIndex];
    for (let k = 0; k < 1200 && !b.castId; k++) { if (k % 20 === 0) w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = b.x - 30 + i * 30; p.y = p.py = b.y + 75 + (i ? 30 : 0); }); w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); } });
  await frames(); await shot('wind');
  // Half a second on: the rings' fills have grown.
  await page.evaluate(() => { const w = window.__ember.scene().world; for (let k = 0; k < 15; k++) w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); });
  await frames(); await shot('wind-late');
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
})();
