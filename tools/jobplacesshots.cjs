// Top ten step 11 part 3: the job rooms in the other solo places (Foundry hearth, Glarewell seals, Coldmarrow embers,
// Wrackline hearth), one desk shot each a few seconds after the job starts, plus the start banner and page errors.
// Usage: npm run build && node tools/jobplacesshots.cjs <outDir>  (seeds from sim/halls.ts jobRoll: see the table below)
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(path.resolve('dist'), decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const CASES = [['foundry', 4, 1, 'hearth'], ['glarewell', 7, 2, 'seals'], ['coldmarrow', 10, 1, 'ember'], ['wrackline', 13, 2, 'hearth']];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let bad = 0;
  for (const [dungeon, tier, seed, want] of CASES) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=${seed}&god=1`);
    await page.waitForFunction(() => !!window.__ember, null, { timeout: 60000 });
    // A save that has delved (no "Tap to wake" title), as tools/sealshots.cjs.
    await page.evaluate(() => {
      const h = window.__ember.hero();
      h.runs = Math.max(h.runs, 5); h.wins = Math.max(h.wins ?? 0, 3); h.maxTier = Math.max(h.maxTier, 14); h.level = Math.max(h.level, 20);
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
    });
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=${seed}&god=1`);
    await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
    await page.evaluate(([d, t, s]) => { const sc = window.__ember.scene(); sc.warp = 1; sc.scene.restart({ opts: { cls: 'bulwark', dungeon: d, tier: t, invulnerable: true, halls: true, seed: s }, hud: sc.hud, onEnd: () => {} }); }, [dungeon, tier, seed]);
    await page.waitForFunction(() => window.__ember.scene()?.world?.halls && window.__ember.scene().world.tick > 2, null, { timeout: 120000 });
    await page.evaluate(() => { const hud = window.__ember.scene().hud; window.__banners = []; const orig = hud.banner.bind(hud); hud.banner = (t, sub, ...a) => { window.__banners.push(`${t} | ${sub}`); return orig(t, sub, ...a); }; });
    const kind = await page.evaluate(() => {
      const w = window.__ember.scene().world; const m = w.halls; const pk = m.packs.find((p) => p.job);
      if (!pk) return 'none';
      for (const p of m.packs) if (p !== pk && p.main && m.packs.indexOf(p) < m.packs.indexOf(pk)) p.state = 'cleared';
      const rm = m.rooms[pk.room]; w.player.x = rm.x; w.player.y = rm.y + 30;
      return pk.job.kind;
    });
    if (kind !== want) { console.log(dungeon, 'expected', want, 'got', kind); bad++; await ctx.close(); continue; }
    await page.waitForFunction(() => { const w = window.__ember.scene().world; return w.sealJob || w.hearthJob || w.emberJob; }, null, { timeout: 30000 }).catch(() => {});
    const t0 = await page.evaluate(() => window.__ember.scene().world.time);
    await page.waitForFunction((t) => window.__ember.scene().world.time > t + 4, t0, { timeout: 90000 }).catch(() => {});
    await page.screenshot({ path: path.join(out, `${dungeon}-${want}-room.png`) });
    const banners = await page.evaluate(() => window.__banners.join(' / '));
    console.log(dungeon, want, 'banners:', banners || '-', errs.length ? 'ERR ' + errs.join(' | ') : 'no errors');
    if (errs.length) bad++;
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? 'FAIL' : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
