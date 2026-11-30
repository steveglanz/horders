// Foe wind-ups on a phone (iPhone 15 Pro Max, 430x932, 3D): a small foe's swing from each side of the hero, and a
// wind-up in each raid boss fight with four heroes. The world is stepped by hand with the scene frozen (warp 0), so
// software GL only has to draw the frozen frame.
// Usage: npm run build && node docs/art/swing-readable/shots.cjs dist <outDir> [trash|raid|all]
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(process.argv[2] || 'dist'); const out = process.argv[3] || 'shots';
const which = process.argv[4] || 'all';
fs.mkdirSync(out, { recursive: true });
const srv = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  const f = path.join(dist, p === '/hd2d.js' ? 'hd2d.js' : 'index.html');
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' });
  r.end(fs.readFileSync(f));
}).listen(0);
// The Hoard's big blow is Uncle Glut's Chomp, a targeted cast with no floor mark, so it has no shot here.
const RAIDS = [['crucible', 'grandmotherSlag'], ['smeltery', 'colossus'], ['flue', 'regent']];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 430), height: +(process.env.VH || 932) }, deviceScaleFactor: +(process.env.DSF || 2), isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.addInitScript(() => localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full' })));
  // A hero past the opening (else the first-ever delve's "Tap to wake" screen comes up).
  const hero = fs.readFileSync(path.resolve(__dirname, '../../../tools/heroes/hero-t8.json'), 'utf8');
  await ctx.addInitScript((h) => localStorage.setItem('horders.hero.v1', h), hero);
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=3&god=1&hd2d=1`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
  const restart = async (opts) => {
    await page.evaluate((opts) => { const s = window.__ember.scene(); s.warp = 1; s.scene.restart({ opts, hud: s.hud, onEnd: () => {} }); }, opts);
    await page.waitForTimeout(1500);
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 2 && window.__ember.scene().hd2d, null, { timeout: 300000 });
    await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; s.autopilot = false; });
  };
  // Foes stepped in by hand get their sprites only once the scene runs a little (its pools grow as it plays).
  const settle = async () => { await page.evaluate(() => { window.__ember.scene().warp = 1; }); await page.waitForTimeout(3000); await page.evaluate(() => { window.__ember.scene().warp = 0; }); };
  if (which !== 'raid') {
    await restart({ cls: 'lumen', dungeon: 'kiln', tier: 2, invulnerable: true, seed: 3 });
    // Step until a pack is in, keep one small foe, and freeze it mid wind-up beside the hero.
    await page.evaluate(() => { const w = window.__ember.scene().world;
      for (let n = 0; n < 3000 && !w.enemies.some((e) => e.alive && e.def.rank === 'normal' && e.def.damage > 0); n++) { if (w.state === 'draft') { w.choose(0); continue; } w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); } });
    await settle();
    for (const [side, ang] of [['north', -Math.PI / 2], ['east', 0], ['south', Math.PI / 2]]) {
      const info = await page.evaluate(([ang, dist]) => { const s = window.__ember.scene(), w = s.world, p = w.heroData(0).player;
        const foes = w.enemies.filter((e) => e.alive && e.def.rank === 'normal' && e.def.damage > 0);
        w.enemies.forEach((e) => { if (e !== foes[0]) e.alive = false; });
        const e = foes[0], d = dist || e.def.radius + 12 + 8;
        e.x = e.px = p.x + Math.cos(ang) * d; e.y = e.py = p.y + Math.sin(ang) * d;
        e.swingA = Math.atan2(p.y - e.y, p.x - e.x); e.swingT = 0.15; e.touchCd = 0;
        return e.kind + ' r' + e.def.radius + ' state ' + w.state + ' alive ' + w.enemies.filter((q) => q.alive).length + ' hero ' + Math.round(p.x) + ',' + Math.round(p.y) + ' foe ' + Math.round(e.x) + ',' + Math.round(e.y) + ' t ' + w.time.toFixed(1); }, [ang, +(process.env.DIST || 0)]);
      await page.waitForTimeout(2500);
      await page.screenshot({ path: path.join(out, `trash-${side}.png`) });
      console.log('trash', side, info);
    }
  }
  if (which !== 'trash') {
    for (const [dungeon, boss] of RAIDS.filter(([d]) => !process.env.RAIDS || process.env.RAIDS.split(',').includes(d))) {
      await restart({ seed: 4, cls: 'bulwark', dungeon, route: [boss], tier: 10, invulnerable: true, party: [{ cls: 'lumen' }, { cls: 'emberwright' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3 });
      // Step the fight (heroes standing round the boss) until a hit mark or a boss swing is half wound up near the hero.
      await page.evaluate(() => { const w = window.__ember.scene().world;
        const zero = () => w.heroes.map(() => ({ x: 0, y: 0 }));
        for (let n = 0; n < 6000 && !w.bossSpawned; n++) { if (w.state === 'draft') { w.choose(0); continue; } w.step(zero()); }
      });
      await settle();
      const info = await page.evaluate(() => { const w = window.__ember.scene().world;
        const zero = () => w.heroes.map(() => ({ x: 0, y: 0 }));
        const bi = w.bossIndex, B = w.enemies[bi];
        const place = () => { for (let k = 0; k < w.heroes.length; k++) { const q = w.heroData(k).player; const a = Math.PI / 2 + (k - 1.5) * 0.5; const r = B.def.radius + 40 + 30 * (k % 2); q.x = q.px = B.x + Math.cos(a) * r; q.y = q.py = B.y + Math.sin(a) * r; } };
        place();
        const p = w.heroData(0).player;
        for (let n = 0; n < 8000; n++) {
          if (w.state === 'draft') { w.choose(0); continue; }
          w.step(zero()); if (n % 60 === 0) place();
          const g = w.telegraphs.find((t) => t.alive && t.kind === 'hit' && t.dmg > 0 && t.t / t.dur > 0.4 && t.t / t.dur < 0.7 && Math.hypot(t.x - B.x, t.y - B.y) < 400);
          // Then stand your own hero in it, so the shot shows the wind-up as the one it lands on sees it.
          const at = (x, y) => { p.x = p.px = x; p.y = p.py = y; };
          if (g) { if (g.shape === 'circle') at(g.x + 10, g.y + 10); else at(g.x + Math.cos(g.angle) * g.r * 0.45, g.y + Math.sin(g.angle) * g.r * 0.45);
            return `mark ${g.shape} r${Math.round(g.r)} dmg${Math.round(g.dmg)} t=${Math.round(w.time)}`; }
          if (B.swingT > 0 && B.swingT < 0.45) { const d = B.def.radius + 12 + 14 - 8; at(B.x + Math.cos(B.swingA) * d, B.y + Math.sin(B.swingA) * d);
            return `boss swing r${B.def.radius} t=${Math.round(w.time)}`; }
        }
        return 'nothing found';
      });
      await page.waitForTimeout(3000);
      const st = await page.evaluate(() => window.__ember.scene().hd2d?.stats() ?? {});
      await page.screenshot({ path: path.join(out, `raid-${dungeon}.png`) });
      console.log('raid', dungeon, info, 'calls', st.calls);
    }
  }
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
})();
