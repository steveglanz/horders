// Hero batch (30 Nov): kiln-room-draws/shots.cjs plus POSE (hero 0's local pose: guard = Bulwark's Parry frame,
// cast = an ability's cast start, dead = the fallen frame) and a dump of the sim state at the shot (state-<tag>.json).
// Usage: npm run build && node docs/art/hero-batch/shots.cjs <dist> <outDir> <tag>
// For a pixel-exact look check see README.md (three's uuids also draw from Math.random).
//   Env: VW/VH (320x568), DSF (2), PARTY=1 for 4 heroes (0 solo), N extra Sherds (ashling, default 10), HIT=1 to hit them first (white flash).
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(process.argv[2] || 'dist'); const out = process.argv[3] || 'shots';
const tag = process.argv[4] || 'after';
const party = process.env.PARTY !== '0', N = +(process.env.N ?? 10), hit = process.env.HIT === '1';
fs.mkdirSync(out, { recursive: true });
const srv = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  const f = path.join(dist, p === '/hd2d.js' ? 'hd2d.js' : 'index.html');
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' });
  r.end(fs.readFileSync(f));
}).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const VW = +(process.env.VW || 320), VH = +(process.env.VH || 568);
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
  // Phaser's loop is stopped and stepped by hand at a fixed 1/30 s from here on, and Math.random is seeded, so the 3D
  // view's clock (it starts at 0 when the view mounts) and its motes are the same in a before and an after build.
  await page.evaluate(() => { const s = window.__ember.scene(); s.game.loop.sleep(); window.__T = performance.now();
    let r = 12345; Math.random = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648);
    window.__step = (n) => { const s = window.__ember.scene(); for (let k = 0; k < n; k++) { window.__T += 1000 / 30; s.game.step(window.__T, 1000 / 30); } }; });
  await page.evaluate((party) => { const s = window.__ember.scene();
    const o = { cls: 'bulwark', dungeon: 'kiln', route: ['wardens'], tier: 2, invulnerable: true, seed: 3 };
    if (party) Object.assign(o, { party: [{ cls: 'slagbinder' }, { cls: 'lumen' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3 });
    s.scene.restart({ opts: o, hud: s.hud, onEnd: () => {} }); }, party);
  // Step until the view is up (it loads between steps), then freeze the world (warp 0) and step on by hand only.
  for (let k = 0; k < 3000; k++) {
    const up = await page.evaluate(() => { window.__step(1); const s = window.__ember.scene(); return !!(s?.world?.tick > 2 && s.hd2d); });
    if (up) break;
    await page.waitForTimeout(20);
  }
  await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; s.autopilot = false; let r = 777; Math.random = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648); });
  const frames = () => page.evaluate(() => window.__step(20));
  // Step until the Urn Wardens are up, add N Sherds, then put everyone in rings round the heroes.
  await page.evaluate(([N, hit, POS]) => { const w = window.__ember.scene().world; const still = () => w.heroes.map(() => ({ x: 0, y: 0 }));
    for (let k = 0; k < 900 && !w.enemies.some((e) => e.alive); k++) { if (w.state === 'draft') w.choose(0); w.step(still()); }
    const p = w.heroData(0).player;
    if (POS) { const [px, py] = POS.split(',').map(Number); p.x = p.px = px * w.arenaR; p.y = p.py = py * w.arenaR; }
    w.heroes.forEach((_, i) => { const q = w.heroData(i).player; q.x = q.px = p.x - 30 + (i % 2) * 60; q.y = q.py = p.y + (i > 1 ? 30 : 0); });
    for (let k = 0; k < N; k++) w.spawn('ashling', p.x, p.y - 90);
    for (let k = 0; k < 2; k++) w.spawn('cinderhound', p.x, p.y - 90);
    w.enemies.filter((e) => e.alive).forEach((e, i, a) => { const ang = (i / a.length) * Math.PI * 2; const r = i % 2 ? 70 : 110; e.x = e.px = p.x + 15 + Math.cos(ang) * r; e.y = e.py = p.y + 15 + Math.sin(ang) * r * 0.8; });
    for (let k = 0; k < 4; k++) w.step(still());
    // HIT: every other foe mid white flash (the feel kit's knock, held), all with the sim's hit glow.
    const sc = window.__ember.scene();
    if (hit) w.enemies.forEach((e, i) => { if (!e.alive) return; e.flash = 0.1; if (i % 2 === 0) { sc.knocks = sc.knocks || []; sc.knocks[i] = { born: e.spawnedAt, at: sc.time.now, ms: 0, flashMs: 1e9, mix: e.def.rank === 'normal' ? 0.8 : 0.6, ux: 0, uy: 0, amp: 0 }; } });
  }, [N, hit, process.env.POS || '']);
  const pose = process.env.POSE || '';
  if (pose) await page.evaluate((pose) => { const w = window.__ember.scene().world;
    // Lumen ally (hero 2): an ability's cooldown starting plays its cast frames; hero 0 (Bulwark) holds Parry or falls.
    if (pose === 'guard') w.heroData(0).player.holdSlot = 1;
    if (pose === 'cast') { const q = w.heroData(2).player; q.cds = (q.cds || []).map((c, k) => (k === 0 ? 5 : c)); }
    if (pose === 'dead') w.heroData(1).player.hp = 0; }, pose);
  if (pose === 'cast') await page.evaluate(() => window.__step(3)); else await frames();
  const stats = await page.evaluate(() => ({ s: window.__ember.scene().hd2d.stats(), foes: window.__ember.scene().world.enemies.filter((e) => e.alive).map((e) => e.kind) }));
  const name = `${tag}-kiln-${party ? 'party' : 'solo'}-${VW}x${VH}${process.env.POS ? '-at' + process.env.POS.replace(',', '_') : ''}${pose ? '-' + pose : ''}`;
  // The sim at the shot: tick, rng, every hero's and foe's place and health (the renderer must not change any of it).
  const state = await page.evaluate(() => { const w = window.__ember.scene().world;
    return JSON.stringify({ tick: w.tick, rng: w.rng, heroes: w.heroes.map((_, i) => { const p = w.heroData(i).player; return [p.x, p.y, p.hp, p.facing]; }), foes: w.enemies.map((e) => [e.kind, e.x, e.y, e.hp, e.alive]) }); });
  fs.writeFileSync(path.join(out, `state-${name}.json`), state);
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  const tk = await page.evaluate(() => window.__ember.scene().world.tick); console.log('tick', tk); console.log(name, 'draws', stats.s.calls, 'foes', stats.foes.length, JSON.stringify(stats.foes.reduce((o, k) => ((o[k] = (o[k] || 0) + 1), o), {})));
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
})();
