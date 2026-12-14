// Censer + Sherds in clay (12 Dec 2026), copied from docs/art/kiln-glaze/shots.cjs: FOES=1 spawns 2 Censers and 4 Sherds
// close round the hero (no other foes added), so the two new sets read at phone size. Rest as below.
// From kiln-glaze: The Kiln room, round 4 (01 Dec 2026): a map room or the boss room with the draw count, optionally with a pack of
// Kiln foes round the hero. Made from docs/art/kiln-verticality/shots.cjs. The world is stepped by hand (scene frozen
// at warp 0), so a "before" and an "after" build show the same moment.
// Usage: npm run build && node docs/art/kiln-glaze/shots.cjs <dist> <outDir> <tag>
//   Env: VW/VH (430x932, iPhone 15 Pro Max), DSF (2), PARTY=1 for 4 heroes (draw cost check), FOES=1 for 8 Kiln foes,
//   MAP=<room index> for a Halls room on the map (hero DY world units in from its north wall, default 110);
//   else the boss room (hero near its north rim). SPOT=x,y puts the hero at that world point instead. CLS (slagbinder).
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(process.argv[2] || 'dist'); const out = process.argv[3] || 'shots';
const tag = process.argv[4] || 'after';
const party = !!process.env.PARTY, mapRoom = process.env.MAP, onMap = mapRoom !== undefined;
const dy = +(process.env.DY || 110), foes = !!process.env.FOES;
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
  const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=3&god=1&hd2d=1`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
  await page.evaluate(([party, onMap, cls]) => { const s = window.__ember.scene(); s.warp = 1;
    const o = { cls: cls, dungeon: 'kiln', tier: 2, invulnerable: true, seed: 3 };
    if (onMap) o.halls = true; else o.route = ['kilnMother'];
    if (party) Object.assign(o, { party: [{ cls: 'bulwark' }, { cls: 'lumen' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3 });
    s.scene.restart({ opts: o, hud: s.hud, onEnd: () => {} }); }, [party, onMap, process.env.CLS || 'slagbinder']);
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 2 && window.__ember.scene().hd2d, null, { timeout: 300000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; s.autopilot = false; });
  await page.evaluate(([mapRoom, spot, dy, foes]) => { const w = window.__ember.scene().world;
    let x = 0, y = -(w.arenaR - 120);
    if (mapRoom !== undefined) { const r = w.halls.rooms[+mapRoom]; x = r.x; y = r.y - r.r + dy; }
    if (spot) [x, y] = spot;
    w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = x - 40 + i * 30; p.y = p.py = y + (i ? 50 : 0); });
    for (let k = 0; k < 3; k++) { if (w.state === 'draft') w.choose(0); w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); } }, [mapRoom, spot, dy, foes]);
  await page.evaluate(() => { window.__ember.scene().warp = 1; }); await page.waitForTimeout(2500); await page.evaluate(() => { window.__ember.scene().warp = 0; });
  await page.evaluate(([mapRoom, spot, dy, foes]) => { const w = window.__ember.scene().world;
    let x = 0, y = -(w.arenaR - 120);
    if (mapRoom !== undefined) { const r = w.halls.rooms[+mapRoom]; x = r.x; y = r.y - r.r + dy; }
    if (spot) [x, y] = spot;
    w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = x - 40 + i * 30; p.y = p.py = y + (i ? 50 : 0); });
    const p = w.heroData(0).player;
    if (foes && !w.__foes) { w.__foes = 1; [['acolyte', 90, 70], ['acolyte', -90, 90], ['ashling', 40, 130], ['ashling', -30, 150], ['ashling', 100, 160], ['ashling', -110, 170]].forEach(([k, dx, ddy]) => w.spawn(k, p.x + dx, p.y + ddy));
      // a Censer circles its ward (the Kiln Mother here, e.aux2): free the two and stand them beside the hero for the shot
      w.enemies.filter((e) => (e.kind || e.def?.id) === 'acolyte').forEach((e, i) => { e.x = p.x + (i ? -90 : 90); e.y = p.y + (i ? 90 : 70); e.aux2 = -1; if ('px' in e) { e.px = e.x; e.py = e.y; } }); }
    for (let k = 0; k < 2; k++) w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); }, [mapRoom, spot, dy, foes]);
  await page.evaluate(() => new Promise((r) => { let n = 0; const f = () => (++n > 30 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }));
  const stats = await page.evaluate(() => window.__ember.scene().hd2d.stats());
  const name = `${tag}${onMap ? '-map' + mapRoom : '-boss'}${spot ? '-' + spot.join('_') : ''}${party ? '-party' : ''}${foes ? '-foes' : ''}-${VW}x${VH}`;
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  console.log(name, 'draws', stats.calls);
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
})();
