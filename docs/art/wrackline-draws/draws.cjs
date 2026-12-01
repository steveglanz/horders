// Draw breakdown (01 Dec 2026, Wrackline over budget): kit-places/shots.cjs plus hd2d.draws(), per-object draws per frame.
// Foundry, Glarewell, Coldmarrow, Wrackline and Hammerdeep foes as free sprites (01 Dec 2026): one Halls room of the place with 4 heroes and every one of
// its trash foes spawned round the party, a few clock-stepped frames, the draw count. Copied from the free-kit mock tool.
// Usage: npm run build && DUNGEON=foundry node docs/art/kit-places/shots.cjs dist <outDir> <tag>
//   Env: DUNGEON (foundry | glarewell | coldmarrow | wrackline | hammerdeep), MAP (room index, default 1), PARTY=1 for 4 heroes, FRAMES (default 8).
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(process.argv[2] || 'dist'); const out = process.argv[3] || 'shots';
const tag = process.argv[4] || 'after';
const party = !!process.env.PARTY, mapRoom = process.env.MAP ?? '1', onMap = mapRoom !== undefined;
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
  const hero = fs.readFileSync(path.resolve('tools/heroes/hero-t8.json'), 'utf8');
  await ctx.addInitScript((h) => localStorage.setItem('horders.hero.v1', h), hero);
  const page = await ctx.newPage(); await page.clock.install();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=3&god=1&hd2d=1&pitch=40&look=${process.env.LOOK||''}`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
  await page.evaluate(([party, onMap, cls, dg]) => { const s = window.__ember.scene(); s.warp = 1;
    const o = { cls: cls, dungeon: dg, tier: 6, invulnerable: true, seed: 3 };
    if (onMap) o.halls = true; else o.route = ['kilnMother'];
    if (party) Object.assign(o, { party: [{ cls: 'lumen' }, { cls: 'duskblade' }, { cls: 'emberwright' }], partySize: 4, fillBots: 3 });
    s.scene.restart({ opts: o, hud: s.hud, onEnd: () => {} }); }, [party, onMap, process.env.CLS || 'bulwark', process.env.DUNGEON || 'foundry']);
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 2 && window.__ember.scene().hd2d, null, { timeout: 300000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; s.autopilot = false; });
  await page.evaluate(([mapRoom, spot]) => { const w = window.__ember.scene().world;
    let x = 0, y = -(w.arenaR - 120);
    if (mapRoom !== undefined) { const r = w.halls.rooms[+mapRoom]; x = r.x; y = r.y - r.r + 110; }
    if (spot) [x, y] = spot;
    w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = x - 40 + i * 30; p.y = p.py = y + (i ? 50 : 0); });
    for (let k = 0; k < 3; k++) { if (w.state === 'draft') w.choose(0); w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); } }, [mapRoom, spot]);
  await page.evaluate(() => { window.__ember.scene().warp = 1; }); await page.waitForTimeout(+(process.env.WAIT||2500)); await page.evaluate(() => { window.__ember.scene().warp = 0; });
  await page.evaluate(([mapRoom, spot, dg]) => { const w = window.__ember.scene().world;
    let x = 0, y = -(w.arenaR - 120);
    if (mapRoom !== undefined) { const r = w.halls.rooms[+mapRoom]; x = r.x; y = r.y - r.r + 110; }
    if (spot) [x, y] = spot;
    w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = x - 40 + i * 30; p.y = p.py = y + (i ? 50 : 0); });
    const FOES = { foundry: [['ashbuck',80,-10],['ballast',-110,10],['ashwall',150,-70],['glassWarden',-150,-80],['sluiceCrawler',40,-130],['emberTwin',-50,100],['emberTwin',30,110]],
      glarewell: [['shade',80,-10],['shade',100,50],['lensbearer',-120,0],['brandkeeper',150,-70],['twinLamp',-150,-80],['twinLamp',-40,110],['lampeye',40,-130]],
      coldmarrow: [['rimehound',80,-10],['snuffer',100,50],['snuffer',60,80],['frostWarden',-120,0],['hoarfrostWeaver',150,-70],['dimhorn',-150,-80]],
      wrackline: [['shoalLurker',80,-10],['bargeHauler',-120,0],['bilgePot',150,-70],['bollard',-150,-80],['conchblower',40,-130]],
      hammerdeep: [['andiron',80,-10],['anvilGuard',-120,10],['solderPot',150,-70],['bandedJar',-150,-80],['scrapBin',40,-140],['filings',-40,100],['filings',20,110],['filings',60,95]] };

    const p = w.heroData(0).player; if (!w.__h) { w.__h = 1; FOES[dg].forEach(([k,dx,dy]) => w.spawn(k, p.x + dx, p.y + dy)); }
    for (let k = 0; k < 2; k++) w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); }, [mapRoom, spot, process.env.DUNGEON || 'foundry']);
  const N = +(process.env.FRAMES || 8), WARP = +(process.env.WARPR || 0.25);
  const fdir = path.join(out, tag + '-frames'); fs.mkdirSync(fdir, { recursive: true });
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.warp = 1; });
  await page.clock.pauseAt(Date.now() + 120000);
  const FPS = +(process.env.FPS || 12);
  for (let k = 0; k < N; k++) { await page.clock.runFor(Math.round(1000 / FPS)); await page.screenshot({ path: path.join(fdir, String(k).padStart(4, '0') + '.png'), clip: { x: 60, y: 380, width: 320, height: 330 } }); }
  const tk = await page.evaluate(() => window.__ember.scene().world.tick); console.log('tick', tk);
  fs.writeFileSync(path.join(fdir, 'fps.txt'), String(FPS));
  await page.screenshot({ path: path.join(out, tag + '-full.png') }); console.log('draws', (await page.evaluate(() => window.__ember.scene().hd2d.stats())).calls);
  // Per-object breakdown: hook, run a few frames (hook again for objects made meanwhile), then read the average.
  await page.evaluate(() => window.__ember.scene().hd2d.draws()); await page.clock.runFor(200);
  await page.evaluate(() => window.__ember.scene().hd2d.draws()); await page.clock.runFor(400);
  const br = await page.evaluate(() => window.__ember.scene().hd2d.draws());
  const sum = br.list.reduce((a, x) => a + x.n, 0);
  console.log('breakdown (avg draws per frame), last frame calls', br.calls, 'scene sum', sum.toFixed(1), 'rest (post passes)', (br.calls - sum).toFixed(1));
  for (const x of br.list) console.log(String(x.n).padStart(5), x.name);
  fs.writeFileSync(path.join(out, tag + '-draws.txt'), br.list.map((x) => x.n + '\t' + x.name).join('\n') + '\n'); console.log(errs.filter(e => !e.includes('ERR_FAILED')).join('\n') || 'no errors');
  await b.close(); srv.close(); return;
  await page.evaluate(() => new Promise((r) => { let n = 0; const f = () => (++n > 30 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }));
  const stats = await page.evaluate(() => window.__ember.scene().hd2d.stats());
  const name = `${tag}${onMap ? '-map' + mapRoom : '-boss'}${spot ? '-' + spot.join('_') : ''}${party ? '-party' : ''}-${VW}x${VH}`;
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  console.log(name, 'draws', stats.calls);
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
})();
