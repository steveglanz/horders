// Coldmarrow HD-2D (30 Nov): the coal light shot. foundry-hd2d/shots.cjs, but the world steps until the fight has
// begun (the Hearthcoals are lit only then) and the living foes are pulled in beside the heroes; logs each coal.
// Was: Foundry HD-2D (30 Nov): the boss room's north rim and a map room's far wall, with the draw count. Made from
// docs/art/kiln-verticality/shots.cjs; PLACE/BOSS env pick the place (default foundry/maelra).
// The world is stepped by hand (scene frozen at warp 0), so a "before" and an "after" build show the same moment.
// Usage: npm run build && node docs/art/foundry-hd2d/shots.cjs <dist> <outDir> <tag>
//   Env: VW/VH (430x932, iPhone 15 Pro Max), DSF (2), PARTY=1 for 4 heroes (draw cost check),
//   MAP=<room index> for a Halls room on the map (hero near its north wall); else the boss room (hero near its north rim).
//   SPOT=x,y puts the hero at that world point instead (map or arena).
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(process.argv[2] || 'dist'); const out = process.argv[3] || 'shots';
const tag = process.argv[4] || 'after';
const party = !!process.env.PARTY, mapRoom = process.env.MAP, onMap = mapRoom !== undefined;
const place = process.env.PLACE || 'foundry', boss = process.env.BOSS || 'maelra';
const spot = process.env.SPOT ? process.env.SPOT.split(',').map(Number) : null;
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
  const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.text().startsWith('coal')) console.log(m.text()); if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=3&god=1&hd2d=1`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
  await page.evaluate(([party, onMap, place, boss]) => { const s = window.__ember.scene(); s.warp = 1;
    const o = { cls: 'slagbinder', dungeon: place, tier: 2, invulnerable: true, seed: 3 };
    if (onMap) o.halls = true; else o.route = [boss];
    if (party) Object.assign(o, { party: [{ cls: 'bulwark' }, { cls: 'lumen' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3 });
    s.scene.restart({ opts: o, hud: s.hud, onEnd: () => {} }); }, [party, onMap, place, boss]);
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 2 && window.__ember.scene().hd2d, null, { timeout: 300000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; s.autopilot = false; });
  await page.evaluate(([mapRoom, spot]) => { const w = window.__ember.scene().world;
    let x = 0, y = -(w.arenaR - 120);
    if (mapRoom !== undefined) { const r = w.halls.rooms[+mapRoom]; x = r.x; y = r.y - r.r + 110; }
    if (spot) [x, y] = spot;
    w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = x - 40 + i * 30; p.y = p.py = y + (i ? 50 : 0); });
    for (let k = 0; k < 3; k++) { if (w.state === 'draft') w.choose(0); w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); } }, [mapRoom, spot]);
  await page.evaluate(() => { window.__ember.scene().warp = 1; }); await page.waitForTimeout(2500); await page.evaluate(() => { window.__ember.scene().warp = 0; });
  await page.evaluate(([mapRoom, spot]) => { const w = window.__ember.scene().world;
    let x = 0, y = -(w.arenaR - 120);
    if (mapRoom !== undefined) { const r = w.halls.rooms[+mapRoom]; x = r.x; y = r.y - r.r + 110; }
    if (spot) [x, y] = spot;
    w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = x - 40 + i * 30; p.y = p.py = y + (i ? 50 : 0); });
    for (let k = 0; k < 900 && w.phase !== 'fight'; k++) { if (w.state === 'draft') w.choose(0); w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); }
    w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = x - 40 + i * 30; p.y = p.py = y + (i ? 50 : 0); });
    w.enemies.filter((e) => e.hp > 0).forEach((e, k) => { e.x = e.px = x + 110 * Math.cos(k * 1.3 - 0.3); e.y = e.py = y + 60 + 50 * Math.sin(k * 1.3 - 0.3); });
    for (let k = 0; k < 2; k++) w.step(w.heroes.map(() => ({ x: 0, y: 0 })));
    console.log('coal', w.heroes.map((_, i) => w.heroData(i).player.coal).join(','), 'foes', w.enemies.filter((e) => e.hp > 0).length, w.phase); }, [mapRoom, spot]);
  await page.evaluate(() => new Promise((r) => { let n = 0; const f = () => (++n > 30 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }));
  const stats = await page.evaluate(() => window.__ember.scene().hd2d.stats());
  const name = `${tag}${onMap ? '-map' + mapRoom : '-boss'}${spot ? '-' + spot.join('_') : ''}${party ? '-party' : ''}-${VW}x${VH}`;
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  console.log(name, 'draws', stats.calls);
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
})();
