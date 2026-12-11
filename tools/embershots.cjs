// Top ten step 4 ("Carry the ember"): the Kiln fork's easy door with its embers, a carried ember and the brazier, desk + phone.
// Usage: npm run build && node tools/embershots.cjs <outDir>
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
      const e0 = pk.job.embers[0];
      w.player.x = e0.x; w.player.y = e0.y + 60;
      return true;
    });
    if (!ok) { console.log(tag, 'no ember job on this map'); bad++; continue; }
    // Walk up onto the first ember (wakes the room, picks it up), then a few seconds on toward the brazier.
    await page.waitForFunction(() => window.__ember.scene().world.emberJob, null, { timeout: 8000 }).catch(() => {});
    await page.evaluate(() => { const w = window.__ember.scene().world; const e = w.emberJob?.embers[0]; if (e) { w.player.x = e.x; w.player.y = e.y; } });
    await page.waitForTimeout(1500);
    const state = await page.evaluate(() => { const w = window.__ember.scene().world; return JSON.stringify(w.emberJob && { carrying: w.carrying(0), embers: w.emberJob.embers.length }); });
    await page.screenshot({ path: path.join(out, `${tag}-ember-room.png`) });
    console.log(tag, state, errs.length ? 'ERR ' + errs.join(' | ') : 'no errors');
    if (errs.length) bad++;
    await ctx.close();
  }
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
