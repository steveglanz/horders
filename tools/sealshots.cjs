// Top ten step 11 part 2 ("Break the seals"): the Kiln fork's easy door with its three Court Seals casting their Ward, desk + phone.
// Usage: npm run build && node tools/sealshots.cjs <outDir>  (seed 6 rolls the seals: sim/halls.ts jobRoll)
const { chromium, devices } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(path.resolve('dist'), decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let bad = 0;
  for (const [tag, opt] of [['desk', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }], ['phone', { ...devices['iPhone 13'] }]]) {
    const ctx = await b.newContext(opt);
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const url = `http://127.0.0.1:${srv.address().port}/?seed=6&god=1`;
    await page.goto(url);
    await page.waitForTimeout(600);
    await page.evaluate(() => {
      const h = window.__ember.hero();
      h.runs = Math.max(h.runs, 5); h.wins = Math.max(h.wins ?? 0, 3); h.maxTier = Math.max(h.maxTier, 3); h.level = Math.max(h.level, 6);
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
    });
    await page.goto(url);
    await page.waitForTimeout(800);
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 15000 });
    const ok = await page.evaluate(() => {
      const s = window.__ember.scene(); const w = s.world; const m = w.halls;
      const pk = m?.packs.find((p) => p.job);
      if (!pk) return false;
      for (const p of m.packs) if (p.role === 'A' || p.role === 'B') p.state = 'cleared';
      if (pk.job.kind !== 'seals') return false;
      w.player.x = pk.x; w.player.y = pk.y + 40;
      return true;
    });
    if (!ok) { console.log(tag, 'no seals job on this map'); bad++; continue; }
    // Stand in the room's middle (wakes it), then let the Wards run a few seconds so the floor circles show.
    await page.waitForFunction(() => window.__ember.scene().world.sealJob, null, { timeout: 8000 }).catch(() => {});
    await page.waitForFunction(() => { const w = window.__ember.scene().world; const j = w.sealJob; return j && j.seals.some((i) => w.enemies[i].castT > 8); }, null, { timeout: 90000 }).catch(() => {});
    const state = await page.evaluate(() => { const w = window.__ember.scene().world; const j = w.sealJob; return JSON.stringify(j && { left: j.left, wards: j.wards, cast: j.seals.map((i) => +w.enemies[i].castT.toFixed(1)) }); });
    await page.screenshot({ path: path.join(out, `${tag}-seal-room.png`) });
    console.log(tag, state, errs.length ? 'ERR ' + errs.join(' | ') : 'no errors');
    if (errs.length) bad++;
    await ctx.close();
  }
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
