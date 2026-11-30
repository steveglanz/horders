// Coldmarrow foes as pixel art (HD-2D step 4e, 30 Nov; copy of docs/art/foundry-foes48/shots.cjs): a Coldmarrow pack round the hero in a real
// fight, a full phone frame, close crops of the pack over a few seconds (walk, wind-up, blow) and the draw count.
// Made from docs/art/hero48/shots.cjs. The world is stepped by hand, so "before" and "after" builds show the same moments.
// Usage: npm run build && node docs/art/coldmarrow-foes48/shots.cjs <dist> <outDir> <tag> [route]   (route: weaverSnuffers default)
//   Env: VW/VH (430x932, iPhone 15 Pro Max), DSF (2), PARTY=1 for 4 heroes (draw cost check).
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(process.argv[2] || 'dist'); const out = process.argv[3] || 'shots';
const tag = process.argv[4] || 'after'; const route = process.argv[5] || 'weaverSnuffers';
const party = !!process.env.PARTY;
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
  await page.evaluate(([route, party]) => { const s = window.__ember.scene(); s.warp = 1;
    const o = { cls: 'bulwark', dungeon: 'coldmarrow', tier: 10, invulnerable: true, seed: 3, route: [route] };
    if (party) Object.assign(o, { party: [{ cls: 'slagbinder' }, { cls: 'lumen' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3 });
    s.scene.restart({ opts: o, hud: s.hud, onEnd: () => {} }); }, [route, party]);
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 2 && window.__ember.scene().hd2d, null, { timeout: 300000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; s.autopilot = false; });
  await page.evaluate(() => { const w = window.__ember.scene().world;
    for (let n = 0; n < 3000 && !w.enemies.some((e) => e.alive && e.def.damage > 0); n++) { if (w.state === 'draft') { w.choose(0); continue; } w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); } });
  await page.evaluate(() => { window.__ember.scene().warp = 1; }); await page.waitForTimeout(2000); await page.evaluate(() => { window.__ember.scene().warp = 0; });
  // Pack in an arc above the hero, the same every run.
  const place = () => page.evaluate(() => { const w = window.__ember.scene().world, p = w.heroData(0).player;
    const foes = w.enemies.filter((e) => e.alive);
    foes.forEach((e, i) => { const a = -Math.PI / 2 + (i - (foes.length - 1) / 2) * 0.45; e.x = e.px = p.x + Math.cos(a) * 140; e.y = e.py = p.y + Math.sin(a) * 140; e.hp = e.maxHp; e.touchCd = 1; });
    for (let k = 0; k < 2; k++) w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); return foes.map((e) => `${e.kind}@${Math.round(e.x - p.x)},${Math.round(e.y - p.y)}`).join(' '); });
  console.log('foes', await place());
  const raf = () => page.evaluate(() => new Promise((r) => { let n = 0; const f = () => (++n > 3 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }));
  await raf();
  const stats = await page.evaluate(() => window.__ember.scene().hd2d.stats());
  const name = `${route}-${tag}${party ? '-party' : ''}-${VW}x${VH}`;
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  console.log(name, 'draws', stats.calls);
  const crop = async (label) => {
    await raf();
    const c = await page.evaluate(() => { const s = window.__ember.scene(), p = s.world.heroData(0).player; return s.hd2d.project(p.x, p.y - 110); });
    await page.screenshot({ path: path.join(out, `${name}-${label}.png`), clip: { x: Math.max(0, Math.min(VW - 220, c.x - 110)), y: Math.max(0, Math.min(VH - 150, c.y - 90)), width: 220, height: 150 } });
  };
  // The pack comes in and swings: 8 looks, 6 ticks apart.
  for (let n = 0; n < 8; n++) { await page.evaluate(() => { const w = window.__ember.scene().world; for (let k = 0; k < 6; k++) w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); }); await crop(`t${n}`); }
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
})();
