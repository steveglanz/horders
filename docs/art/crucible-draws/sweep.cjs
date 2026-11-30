// SWEEP: Crucible draws through phase 1 (crucible-draws, 30 Nov). Made from grandmother-slag48/shots.cjs. Grandmother Slag as pixel art (HD-2D, slag48.ts, 30 Nov): her Crucible boss room (always 4 heroes: a raid) with the hero(es) 75 units south of her,
// at three moments (breathing, Ladle Pour winding up, the pour going off) plus the draw count. Made from kiln-verticality/shots.cjs.
// The world is stepped by hand (scene frozen at warp 0), so a "before" and an "after" build show the same moment.
// Usage: npm run build && node docs/art/grandmother-slag48/shots.cjs <dist> <outDir> <tag>
//   Env: VW/VH (430x932, iPhone 15 Pro Max), DSF (2), PARTY=1 for 4 heroes (draw cost check).
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(process.argv[2] || 'dist'); const out = process.argv[3] || 'shots';
const tag = process.argv[4] || 'after';
const party = true, onMap = false; // a raid always takes four heroes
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
  await page.evaluate(([party, onMap]) => { const s = window.__ember.scene(); s.warp = 1;
    const o = { cls: 'slagbinder', dungeon: 'crucible', tier: 9, invulnerable: true, seed: 3 };
    if (onMap) o.halls = true; else o.route = ['grandmotherSlag'];
    if (party) Object.assign(o, { party: [{ cls: 'bulwark' }, { cls: 'lumen' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3 });
    s.scene.restart({ opts: o, hud: s.hud, onEnd: () => {} }); }, [party, onMap]);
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
  for (let k = 0; k < 600; k++) { const ok = await page.evaluate(() => { const w = window.__ember.scene().world; if (w.state === 'draft') w.choose(0); w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); const b = w.enemies[w.bossIndex]; return !!b && b.alive && b.kind === 'grandmotherSlag' && w.time - b.spawnedAt > 2; }); if (ok) break; }
  console.log('boss in', await page.evaluate(() => { const w = window.__ember.scene().world; const b = w.enemies[w.bossIndex]; return b ? [b.kind, w.time, w.state] : null; }));
  // Phase 1 as it plays: all four heroes run on the bots (the scene's botAllies from hero 0); draws sampled every 6 ticks for SECS s.
  const SECS = +(process.env.SECS || 40); let max = 0, at = 0, sum = 0, n = 0, hist = {};
  for (let k = 0; k < SECS * 10; k++) {
    const r = await page.evaluate(() => { const w = window.__ember.scene().world; const b = w.enemies[w.bossIndex];
      const s = window.__ember.scene(); for (let j = 0; j < 6; j++) w.step(s.botAllies(w, 0));
      return new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => res({ c: window.__ember.scene().hd2d.stats().calls, t: w.time, foes: w.enemies.filter((e) => e.alive).length, hp: b ? b.hp / b.maxHp : 0 })))); });
    sum += r.c; n++; hist[r.c] = (hist[r.c] || 0) + 1;
    if (r.c > max) { max = r.c; at = r.t; await page.screenshot({ path: path.join(out, `${tag}-sweep-max-${VW}x${VH}.png`) }); console.log('new max', r.c, 'at', r.t.toFixed(1), 's, foes alive', r.foes, 'boss hp', r.hp.toFixed(2)); }
  }
  console.log(`${tag} ${VW}x${VH} sweep ${SECS}s: max ${max} at ${at.toFixed(1)} s, mean ${(sum / n).toFixed(1)}, over 95: ${Object.entries(hist).filter(([c]) => +c > 95).reduce((x, [, v]) => x + v, 0)} of ${n}`);
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
})();
