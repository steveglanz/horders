// The Hammerdeep's own foes (CP5): a 3D fight at 320x568 with 4 heroes (the Hammerdeep is a group dungeon), the six
// new kinds spawned in a ring round the hero, and the draw-call count. KINDS=a,b,c overrides the list.
// Usage: npm run build && node docs/art/hammerdeep-foes/shots.cjs <dist> <outDir> [dungeon] [tag]
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(process.argv[2] || 'dist'); const out = process.argv[3] || 'shots';
const dungeon = process.argv[4] || 'hammerdeep'; const tag = process.argv[5] || 'after';
const kinds = (process.env.KINDS || 'andiron,bandedJar,solderPot,anvilGuard,scrapBin,filings,andiron').split(',');
fs.mkdirSync(out, { recursive: true });
const srv = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  const f = path.join(dist, p === '/hd2d.js' ? 'hd2d.js' : 'index.html');
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' });
  r.end(fs.readFileSync(f));
}).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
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
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0 && window.__ember.scene().hd2d, null, { timeout: 120000 });
  await page.evaluate((dungeon) => { const s = window.__ember.scene(); s.warp = 1; s.scene.restart({ opts: { cls: 'bulwark', dungeon, tier: 2, invulnerable: true, seed: 3, halls: true, party: [{ cls: 'bulwark' }, { cls: 'lumen' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3 }, hud: s.hud, onEnd: () => {} }); }, dungeon);
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 2, null, { timeout: 300000 });
  await page.waitForTimeout(1500);
  // Clear whatever is near, then ring the hero with this batch (spawn is private in TS but plain at runtime).
  await page.evaluate((kinds) => { const s = window.__ember.scene(), w = s.world, p = w.heroData(0).player;
    w.enemies.forEach((e) => { if (e.alive) { e.x = e.px = p.x + 4000; e.y = e.py = p.y + 4000; } });
    kinds.forEach((k, i) => { const ang = -Math.PI / 2 + (i - (kinds.length - 1) / 2) * 0.8; w.spawn(k, p.x + Math.cos(ang) * 120, p.y + Math.sin(ang) * 120); }); }, kinds);
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(out, `${tag}-fight-${dungeon}.png`) });
  const calls = await page.evaluate(() => window.__ember.scene().hd2d?.stats()?.calls ?? null);
  console.log('draw calls', calls);
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
})();
