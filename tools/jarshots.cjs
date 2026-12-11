// Top ten step 5 (the Sealed Jar): the jar in the door guard's room with its sign and odds, then just broken, desk + phone.
// Usage: npm run build && node tools/jarshots.cjs <outDir>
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
      const w = window.__ember.scene().world; const m = w.halls; const j = w.jar;
      if (!m || !j) return false;
      for (const p of m.packs) p.state = 'cleared';
      w.player.relic = 'fireBrick'; // as if the door guard's Relic was taken, so a swap shows the held one
      w.player.x = j.x + 90; w.player.y = j.y + 90;
      return true;
    });
    if (!ok) { console.log(tag, 'no Sealed Jar on this run'); bad++; continue; }
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(out, `${tag}-jar-sealed.png`) });
    await page.evaluate(() => { const w = window.__ember.scene().world; w.player.x = w.jar.x; w.player.y = w.jar.y; });
    await page.waitForFunction(() => window.__ember.scene().world.jar.state === 'broken', null, { timeout: 90000 }).catch(() => {});
    // Headless software GL runs the sim at a few ticks a second, so the break can take a while.
    await page.waitForTimeout(400);
    const state = await page.evaluate(() => { const w = window.__ember.scene().world; return JSON.stringify({ jar: w.jar.state, result: w.jar.result, omens: w.omens, state: w.state }); });
    await page.screenshot({ path: path.join(out, `${tag}-jar-broken.png`) });
    console.log(tag, state, errs.length ? 'ERR ' + errs.join(' | ') : 'no errors');
    if (errs.length) bad++;
    await ctx.close();
  }
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
