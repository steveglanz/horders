// Four bosses out of their stock sprites (batch 17 row 11a, 23 Dec 2026), copied from docs/art/place-polish/shots.cjs; adds CAST=1|2.
// Every place against the Kiln (batch 14 step 6, 18 Dec 2026), copied from docs/art/place-names/shots.cjs; adds ROLE=<pack role, or "named" for the named gate (else pack C)>
// (hero 160 south of that pack on the map, e.g. ROLE=C = the named fight) and prints the map's packs.
// Name the place from one picture (batch 6 step 7, 15 Dec 2026), copied from docs/art/later-places-clay/shots.cjs.
// Adds FOCUS=1 (boss room: wait for the boss, move it to the centre, hero 200 south; map room: hero 120 south of the
// nearest live foe), NOHUD=1 (hide every DOM element, canvas only) and NAME (file name). run.sh makes all 24 shots.
// Clay rooms for the six later places (batch 5 step 4, 15 Dec 2026), copied from docs/art/foundry-boss-clay/shots.cjs.
// (DUNGEON, default foundry; BOSS, default maelra; TIER, default 5). Original header:
// Kiln glaze pass (11 Dec 2026), copied from docs/art/kiln-round4. The Kiln room, round 4 (01 Dec 2026): a map room or the boss room with the draw count, optionally with a pack of
// Kiln foes round the hero. Made from docs/art/kiln-verticality/shots.cjs. The world is stepped by hand (scene frozen
// at warp 0), so a "before" and an "after" build show the same moment.
// Usage: npm run build && node docs/art/later-places-clay/shots.cjs <dist> <outDir> <tag>
//   Env: VW/VH (430x932, iPhone 15 Pro Max), DSF (2), PARTY=1 for 4 heroes (draw cost check), FOES=1 for 8 Kiln foes,
//   MAP=<room index> for a Halls room on the map (hero DY world units in from its north wall, default 110);
//   else the boss room (hero near its north rim). SPOT=x,y puts the hero at that world point instead. CLS (slagbinder).
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(process.argv[2] || 'dist'); const out = process.argv[3] || 'shots';
const tag = process.argv[4] || 'after';
const party = !!process.env.PARTY, role = process.env.ROLE, mapRoom = process.env.MAP ?? (role ? '0' : undefined), onMap = mapRoom !== undefined;
const dy = +(process.env.DY || 110), foes = !!process.env.FOES, focus = !!process.env.FOCUS;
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
  const role_ = role;
  await ctx.addInitScript((h) => localStorage.setItem('horders.hero.v1', h), hero);
  const page = await ctx.newPage();
  if (role_) await page.addInitScript((r) => { window.__role = r; }, role_);
  const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=3&god=1&hd2d=1`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
  await page.evaluate(([party, onMap, cls, dungeon, tier, boss]) => { const s = window.__ember.scene(); s.warp = 1;
    const o = { cls: cls, dungeon, tier, invulnerable: true, seed: 3 };
    if (onMap) o.halls = true; else o.route = [boss];
    if (party) Object.assign(o, { party: [{ cls: 'bulwark' }, { cls: 'lumen' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3 });
    s.scene.restart({ opts: o, hud: s.hud, onEnd: () => {} }); }, [party, onMap, process.env.CLS || 'slagbinder', process.env.DUNGEON || 'foundry', +(process.env.TIER || 5), process.env.BOSS || 'maelra']);
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 2 && window.__ember.scene().hd2d, null, { timeout: 300000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; s.autopilot = false; });
  await page.evaluate(([mapRoom, spot, dy, foes]) => { const w = window.__ember.scene().world;
    let x = 0, y = -(w.arenaR - 120);
    if (mapRoom !== undefined) { const r = w.halls.rooms[+mapRoom]; x = r.x; y = r.y - r.r + dy; }
    if (spot) [x, y] = spot;
    if (window.__role) { const pk = window.__role === 'named' ? (w.halls.packs.find((q) => q.gate === 'named') || w.halls.packs.find((q) => q.role === 'C')) : w.halls.packs.find((q) => q.role === window.__role); if (pk) { x = pk.x; y = pk.y + 160; } }
    w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = x - 40 + i * 30; p.y = p.py = y + (i ? 50 : 0); });
    for (let k = 0; k < 3; k++) { if (w.state === 'draft') w.choose(0); w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); } }, [mapRoom, spot, dy, foes]);
  await page.evaluate(() => { window.__ember.scene().warp = 1; }); await page.waitForTimeout(2500); await page.evaluate(() => { window.__ember.scene().warp = 0; });
  await page.evaluate(([mapRoom, spot, dy, foes, focus]) => { const w = window.__ember.scene().world;
    let x = 0, y = -(w.arenaR - 120);
    if (mapRoom !== undefined) { const r = w.halls.rooms[+mapRoom]; x = r.x; y = r.y - r.r + dy; }
    if (spot) [x, y] = spot;
    if (window.__role) { const pk = window.__role === 'named' ? (w.halls.packs.find((q) => q.gate === 'named') || w.halls.packs.find((q) => q.role === 'C')) : w.halls.packs.find((q) => q.role === window.__role); if (pk) { x = pk.x; y = pk.y + 160; } }
    // Boss rooms: the boss comes in after a short wait, so step (heroes still) until a foe is live.
    if (focus) for (let k = 0; k < 1200 && !w.enemies.some((e) => e.alive !== false && e.hp > 0); k++) { if (w.state === 'draft') w.choose(0); w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); }
    // FOCUS=1: stand just south of the boss (boss room) or of the nearest live pack (map room), so it is on screen.
    const live = w.enemies.filter((e) => e.alive !== false && e.hp > 0);
    window.__pnFoes = live.map((e) => [e.kind, Math.round(e.x), Math.round(e.y)]);
    if (focus && live.length) {
      const boss = live.find((e) => e.def && e.def.rank === 'boss');
      const t = boss || live.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
      if (boss) { boss.x = boss.px = 0; boss.y = boss.py = -60; }
      x = t.x; y = t.y + (boss ? 200 : 120);
    }
    w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = x - 40 + i * 30; p.y = p.py = y + (i ? 50 : 0); });
    const p = w.heroData(0).player;
    if (foes && !w.__foes) { w.__foes = 1; [['cinderhound', 70, 60], ['cinderhound', 120, 140], ['husk', -90, 120], ['cinderBrute', 150, 20], ['emberSpitter', -150, 40], ['acolyte', 40, 200], ['ashling', -40, 190], ['ashling', 120, 230]].forEach(([k, dx, ddy]) => w.spawn(k, p.x + dx, p.y + ddy)); }
    for (let k = 0; k < 2; k++) w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); }, [mapRoom, spot, dy, foes, focus]);
  // CAST=1: step on (heroes still) until the boss is well into a cast, so its `wind` frame shows; CAST=2: until that cast has just gone off (`atk`).
  if (process.env.CAST) console.log('cast', await page.evaluate((c) => { const w = window.__ember.scene().world; const still = w.heroes.map(() => ({ x: 0, y: 0 }));
    const boss = () => w.enemies.find((e) => e.alive && e.def && e.def.rank === 'boss');
    let n = 0; const cast = () => !!boss()?.castId;
    for (let k = 0; k < 3000; k++) { w.step(still); n = cast() ? n + 1 : 0; if (n > 12) break; }
    const id = boss()?.castId; if (c === 2) for (let k = 0; k < 600 && cast(); k++) w.step(still);
    return id; }, +process.env.CAST));
  await page.evaluate(() => new Promise((r) => { let n = 0; const f = () => (++n > 30 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }));
  if (process.env.NOHUD) await page.addStyleTag({ content: '*{visibility:hidden !important} canvas{visibility:visible !important}' });
  await page.evaluate(() => new Promise((r) => { let n = 0; const f = () => (++n > 5 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }));
  const stats = await page.evaluate(() => window.__ember.scene().hd2d.stats());
  const name = process.env.NAME || `${process.env.DUNGEON || 'foundry'}-${tag}${onMap ? '-map' + mapRoom : '-boss'}${spot ? '-' + spot.join('_') : ''}${party ? '-party' : ''}${foes ? '-foes' : ''}-${VW}x${VH}`;
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  console.log(name, 'draws', stats.calls, JSON.stringify(await page.evaluate(() => window.__pnFoes)), JSON.stringify(await page.evaluate(() => (window.__ember.scene().world.halls?.packs || []).map((q) => [q.role, q.enc, q.gate || ''])))) ;
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
})();
