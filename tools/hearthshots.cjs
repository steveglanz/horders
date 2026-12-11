// Top ten step 11 ("Hold the hearth"): the Kiln fork's easy door with its brazier, the hold ring and a Douser at the bowl, desk + phone.
// Usage: npm run build && node tools/hearthshots.cjs <outDir>  (seed 4 rolls the hearth: sim/halls.ts jobRoll)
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
    const url = `http://127.0.0.1:${srv.address().port}/?seed=4&god=1`;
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
      if (pk.job.kind !== 'hearth') return false;
      w.player.x = pk.job.brazier.x; w.player.y = pk.job.brazier.y + 70;
      return true;
    });
    if (!ok) { console.log(tag, 'no hearth job on this map'); bad++; continue; }
    // Stand by the bowl (wakes the room), then let the clock and the Dousers run a few seconds.
    await page.waitForFunction(() => window.__ember.scene().world.hearthJob, null, { timeout: 8000 }).catch(() => {});
    await page.waitForFunction(() => (window.__ember.scene().world.hearthJob?.held ?? 0) > 6, null, { timeout: 90000 }).catch(() => {});
    const state = await page.evaluate(() => { const j = window.__ember.scene().world.hearthJob; return JSON.stringify(j && { heat: +j.heat.toFixed(2), held: +j.held.toFixed(1), dousers: j.dousers.length }); });
    await page.screenshot({ path: path.join(out, `${tag}-hearth-room.png`) });
    console.log(tag, state, errs.length ? 'ERR ' + errs.join(' | ') : 'no errors');
    if (errs.length) bad++;
    await ctx.close();
  }
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
