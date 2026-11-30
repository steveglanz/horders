// Hero and foe animation (30 Nov): strips of close-ups across one blow and one stretch of walking, plus a full phone
// frame mid-fight with the draw count. The world is stepped by hand (scene frozen at warp 0), so each strip frame is a
// fixed sim moment, the same in a "before" and an "after" build.
// Usage: npm run build && node docs/art/hero-anim/shots.cjs <dist> <outDir> <cls> <tag>
//   cls: slagbinder | bulwark | duskblade | lumen | emberwright. Env: VW/VH (430x932), DSF (2).
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(process.argv[2] || 'dist'); const out = process.argv[3] || 'shots';
const cls = process.argv[4] || 'slagbinder'; const tag = process.argv[5] || 'after';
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
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=3&god=1&hd2d=1`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
  await page.evaluate((cls) => { const s = window.__ember.scene(); s.warp = 1; s.scene.restart({ opts: { cls, dungeon: 'kiln', route: ['wardens'], tier: 2, invulnerable: true, seed: 3 }, hud: s.hud, onEnd: () => {} }); }, cls);
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 2 && window.__ember.scene().hd2d, null, { timeout: 300000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; s.autopilot = false; });
  await page.evaluate(() => { const w = window.__ember.scene().world;
    for (let n = 0; n < 3000 && !w.enemies.some((e) => e.alive && e.def.damage > 0); n++) { if (w.state === 'draft') { w.choose(0); continue; } w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); } });
  await page.evaluate(() => { window.__ember.scene().warp = 1; }); await page.waitForTimeout(3000); await page.evaluate(() => { window.__ember.scene().warp = 0; });
  const ranged = cls === 'slagbinder' || cls === 'lumen' || cls === 'emberwright';
  // Pack in a ring round the hero: melee classes get it in swing reach, ranged ones a little out.
  const ring = (d) => page.evaluate((d) => { const w = window.__ember.scene().world, p = w.heroData(0).player;
    const foes = w.enemies.filter((e) => e.alive);
    foes.forEach((e, i) => { const a = -0.5 + (i - (foes.length - 1) / 2) * 0.55; e.x = e.px = p.x + Math.cos(a) * d; e.y = e.py = p.y + Math.sin(a) * d; e.hp = e.maxHp; }); }, d);
  const paint = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  const step = (n, mx = 0, my = 0) => page.evaluate(([n, mx, my]) => { const w = window.__ember.scene().world;
    for (let k = 0; k < n; k++) { if (w.state === 'draft') w.choose(0); w.step(w.heroes.map(() => ({ x: mx, y: my }))); } }, [n, mx, my]);
  const heroAt = () => page.evaluate(() => { const s = window.__ember.scene(), p = s.world.heroData(0).player; return s.hd2d.project(p.x, p.y); });
  const clip = async (file, c) => page.screenshot({ path: file, clip: { x: Math.max(0, Math.min(VW - 200, c.x - 100)), y: Math.max(0, Math.min(VH - 170, c.y - 120)), width: 200, height: 170 } });
  const D = ranged ? 150 : 60;
  await ring(D); await step(2); await paint();
  // Blow strip: step until the next auto-attack is about to come due (or for melee, a little before a swing), then
  // grab a close-up every 2 ticks through the blow.
  const blowFrames = [];
  await page.evaluate(() => { const w = window.__ember.scene().world; const p = w.heroData(0).player; let last = p.swings, lv = p.volleyT;
    for (let n = 0; n < 600; n++) { w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); if (p.swings > last || p.volleyT > lv + 0.05) break; last = p.swings; lv = p.volleyT; }
    // Now right after one blow; walk on until the next is 0.2 s away.
    for (let n = 0; n < 600; n++) { const v = p.volleyT; if (v > 0 && v < 0.2) break; w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); } });
  await ring(D);
  const c0 = await heroAt();
  for (let k = 0; k < 8; k++) { await paint(); const f = path.join(out, `${cls}-${tag}-blow${k}.png`); await clip(f, c0); blowFrames.push(f); await step(3); }
  // Full phone frame mid-fight, with the draw count.
  await ring(D); await step(1); await paint();
  const stats = await page.evaluate(() => window.__ember.scene().hd2d.stats());
  await page.screenshot({ path: path.join(out, `${cls}-${tag}-phone.png`) });
  // Walk strip: foes moved far off, the hero walks right, a close-up every 3 ticks.
  await page.evaluate(() => { const w = window.__ember.scene().world, p = w.heroData(0).player; w.enemies.forEach((e) => { e.x = e.px = p.x - 900; e.y = e.py = p.y; }); });
  await step(20, 1, 0); await paint();
  const walkFrames = [];
  for (let k = 0; k < 8; k++) { const c = await heroAt(); const f = path.join(out, `${cls}-${tag}-walk${k}.png`); await clip(f, c); walkFrames.push(f); await step(3, 1, 0); await paint(); }
  // Strips: 8 frames side by side, labelled.
  const strip = async (files, name, label) => {
    const p2 = await b.newPage({ viewport: { width: 8 * 200 + 20, height: 230 } });
    const imgs = files.map((f) => `<img src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}" style="width:200px;height:170px">`).join('');
    await p2.setContent(`<body style="margin:0;background:#120c0a;color:#e8d6c2;font:15px system-ui;padding:10px"><div style="margin-bottom:6px">${label}</div><div style="display:flex">${imgs}</div></body>`);
    await p2.screenshot({ path: path.join(out, name) }); await p2.close();
    files.forEach((f) => fs.unlinkSync(f));
  };
  await strip(blowFrames, `${cls}-${tag}-blow.png`, `${cls}, ${tag}: one blow, 3 sim ticks (50 ms) apart`);
  await strip(walkFrames, `${cls}-${tag}-walk.png`, `${cls}, ${tag}: walking right, 3 sim ticks (50 ms) apart`);
  console.log(cls, tag, 'draws', stats.calls, 'attacks', stats.attacks, 'foeAttacks', stats.foeAttacks, 'smears', stats.smears);
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
})();
