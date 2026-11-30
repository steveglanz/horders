// Kiln foreground and fire light (HD-2D step 2b, 30 Nov): a full phone frame mid-fight in the Kiln, a close-up of the
// hero, and the draw count. Made from docs/art/kiln-light/shots.cjs. The world is stepped by hand (scene frozen at
// warp 0), so a "before" and an "after" build show the same sim moment.
// Usage: npm run build && node docs/art/kiln-foreground/shots.cjs <dist> <outDir> <cls> <tag>
//   Env: VW/VH (430x932, iPhone 15 Pro Max), DSF (2), PARTY=1 for 4 heroes (draw cost check),
//   MAP=1 for a Halls room on the map (the hero is set by the first pack, which wakes); else the boss room.
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(process.argv[2] || 'dist'); const out = process.argv[3] || 'shots';
const cls = process.argv[4] || 'slagbinder'; const tag = process.argv[5] || 'after';
const party = !!process.env.PARTY, onMap = !!process.env.MAP;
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
  await page.evaluate(([cls, party, onMap]) => { const s = window.__ember.scene(); s.warp = 1;
    const o = { cls, dungeon: 'kiln', tier: 2, invulnerable: true, seed: 3 };
    if (onMap) o.halls = true; else o.route = ['wardens'];
    if (party) Object.assign(o, { party: [{ cls: 'bulwark' }, { cls: 'lumen' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3 });
    s.scene.restart({ opts: o, hud: s.hud, onEnd: () => {} }); }, [cls, party, onMap]);
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 2 && window.__ember.scene().hd2d, null, { timeout: 300000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; s.autopilot = false; });
  if (onMap) await page.evaluate(() => { const w = window.__ember.scene().world, k = w.halls.packs[0];
    w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = k.x - 30 - i * 12; p.y = p.py = k.y + 40; }); });
  await page.evaluate(() => { const w = window.__ember.scene().world;
    for (let n = 0; n < 3000 && !w.enemies.some((e) => e.alive && e.def.damage > 0); n++) { if (w.state === 'draft') { w.choose(0); continue; } w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); } });
  await page.evaluate(() => { window.__ember.scene().warp = 1; }); await page.waitForTimeout(3000); await page.evaluate(() => { window.__ember.scene().warp = 0; });
  const ranged = cls === 'slagbinder' || cls === 'lumen' || cls === 'emberwright';
  const D = ranged ? 150 : 60;
  // Pack in an arc round the hero, the same every run.
  await page.evaluate((d) => { const w = window.__ember.scene().world, p = w.heroData(0).player;
    const foes = w.enemies.filter((e) => e.alive);
    foes.forEach((e, i) => { const a = -0.5 + (i - (foes.length - 1) / 2) * 0.55; e.x = e.px = p.x + Math.cos(a) * d; e.y = e.py = p.y + Math.sin(a) * d; e.hp = e.maxHp; });
    for (let k = 0; k < 2; k++) w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); }, D);
  await page.evaluate(() => new Promise((r) => { let n = 0; const f = () => (++n > 4 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }));
  const stats = await page.evaluate(() => window.__ember.scene().hd2d.stats());
  const name = `${cls}-${tag}${onMap ? '-map' : ''}${party ? '-party' : ''}-${VW}x${VH}`;
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  const c = await page.evaluate(() => { const s = window.__ember.scene(), p = s.world.heroData(0).player; return s.hd2d.project(p.x, p.y); });
  await page.screenshot({ path: path.join(out, `${name}-hero.png`), clip: { x: Math.max(0, Math.min(VW - 160, c.x - 80)), y: Math.max(0, Math.min(VH - 140, c.y - 105)), width: 160, height: 140 } });
  console.log(name, 'draws', stats.calls);
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
})();
