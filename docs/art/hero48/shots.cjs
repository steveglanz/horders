// 48 px heroes (HD-2D step 3, 30 Nov): the hero close up through a walk, a stand-and-shoot and a dodge roll in a real
// Kiln fight, plus a full phone frame and the draw count. Made from docs/art/kiln-foreground/shots.cjs. The world is
// stepped by hand (scene frozen at warp 0), so "before" and "after" builds show the same sim moments.
// Usage: npm run build && node docs/art/hero48/shots.cjs <dist> <outDir> <cls> <tag>   (writes <cls>-<tag>-*.png)
//   Env: VW/VH (430x932, iPhone 15 Pro Max), DSF (2), PARTY=1 for 4 heroes (draw cost check),
//   CAST=1 also presses abilities 1-3 (cast frames), MAP=1 for a Halls room on the map (the hero is set by the first pack, which wakes); else the boss room.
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
  console.log(name, 'draws', stats.calls);
  const raf = () => page.evaluate(() => new Promise((r) => { let n = 0; const f = () => (++n > 2 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }));
  const crop = async (label) => {
    await raf();
    const c = await page.evaluate(() => { const s = window.__ember.scene(), p = s.world.heroData(0).player; return s.hd2d.project(p.x, p.y); });
    await page.screenshot({ path: path.join(out, `${name}-${label}.png`), clip: { x: Math.max(0, Math.min(VW - 120, c.x - 60)), y: Math.max(0, Math.min(VH - 110, c.y - 85)), width: 120, height: 110 } });
  };
  const step = (inp, n) => page.evaluate(([inp, n]) => { const w = window.__ember.scene().world;
    for (let k = 0; k < n; k++) w.step(w.heroes.map((_, i) => (i === 0 ? inp : { x: 0, y: 0 }))); }, [inp, n]);
  // Stand and shoot: 10 looks, 3 ticks apart (wind-up, shot, smoke and settle land somewhere in them).
  for (let n = 0; n < 10; n++) { await step({ x: 0, y: 0 }, 3); await crop(`shoot${n}`); }
  // Walk down the screen and back up (away from the pack, so the hero faces it less): 6 looks, 2 ticks apart.
  for (let n = 0; n < 6; n++) { await step({ x: 0.2, y: 1 }, 2); await crop(`walk${n}`); }
  // A dodge roll: press roll once, then 4 looks through its 0.3 s.
  await step({ x: 0, y: -1, roll: true }, 1); await crop('roll0');
  for (let n = 1; n < 5; n++) { await step({ x: 0, y: -1 }, 4); await crop(`roll${n}`); }
  // Abilities (casters show cast frames): press each ability once, then 3 looks 4 ticks apart.
  if (process.env.CAST) for (const k of [1, 2, 3]) { await step({ x: 0, y: 0, cast: k }, 1); for (let n = 0; n < 3; n++) { await crop(`cast${k}-${n}`); await step({ x: 0, y: 0 }, 4); } }
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
})();
