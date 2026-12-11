// Batch step 9 (art for the together-or-apart moves): the stack ring (Foundry, the Dowager Bellows) and the spread
// mark (Coldmarrow, the Banked Queen) in the 3D build, paused while each is up, plus the 3D draw calls of that frame.
// Made from tools/togethershots.cjs. Usage: npm run build && node docs/art/together-moves/shots.cjs <outDir> [tag]
// Env: VW/VH (default 430x932, iPhone 15 Pro Max), PARTY=1 (4 heroes: 3 bots).
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
const tag = process.argv[3] || 'after';
const VW = +(process.env.VW || 430), VH = +(process.env.VH || 932), PARTY = process.env.PARTY === '1';
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(path.resolve('dist'), decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
// BOSSES=place:boss:tier:ring|mark,... picks other fights (e.g. wrackline:hessa:13:ring for Aunt Ebb's Spring Tide).
const BOSSES = process.env.BOSSES ? process.env.BOSSES.split(',').map((b) => { const [d, k, t, w] = b.split(':'); return [d, k, +t, w]; })
  : [['foundry', 'maelra', 5, 'ring'], ['coldmarrow', 'nhevra', 10, 'mark']];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.addInitScript(() => localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full' })));
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const url = `http://127.0.0.1:${srv.address().port}/?seed=5&god=1`;
  await page.goto(url);
  await page.waitForTimeout(600);
  // A hero past the opening, so Delve starts a plain run.
  await page.evaluate(() => {
    const h = window.__ember.hero();
    h.runs = Math.max(h.runs, 5); h.wins = Math.max(h.wins ?? 0, 3); h.maxTier = Math.max(h.maxTier, 10); h.level = Math.max(h.level, 12);
    localStorage.setItem('horders.hero.v1', JSON.stringify(h));
  });
  await page.goto(url);
  await page.waitForTimeout(800);
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 15000 });
  for (const [dungeon, boss, tier, what] of BOSSES) {
    await page.evaluate(({ dungeon, boss, tier, PARTY }) => {
      const s = window.__ember.scene();
      const party = PARTY ? { party: [{ cls: 'bulwark' }, { cls: 'lumen' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3 } : {};
      s.scene.restart({ opts: { seed: 5, cls: 'emberwright', dungeon, route: [boss], tier, invulnerable: true, ...party }, hud: s.hud, onEnd: () => {} });
    }, { dungeon, boss, tier, PARTY });
    await page.waitForTimeout(700);
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 4; });
    await page.waitForFunction(({ what }) => {
      const s = window.__ember.scene(); const w = s.world;
      const ok = what === 'ring' ? w.telegraphs.some((t) => t.alive && t.owner === -7 && t.t / t.dur > 0.45) : w.tgMarkT > 0 && w.tgMarkT < 2.2;
      return ok && !(s.warp = 0);
    }, { what }, { timeout: 480000, polling: 'raf' }).catch((e) => errs.push(`timeout ${boss}: ${String(e.message).slice(0, 200)}`));
    await page.evaluate(() => { const s = window.__ember.scene(); s.paused = true; });
    await page.waitForTimeout(300);
    const calls = await page.evaluate(() => window.__ember.scene().hd2d?.stats().calls ?? null);
    const name = `${tag}-${what}-${boss}${PARTY ? '-party' : ''}`;
    console.log(name, 'draws', calls);
    await page.screenshot({ path: path.join(out, `${name}.png`) });
  }
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
})();
