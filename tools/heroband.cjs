// Full-build panel 13 Dec (320x568): the hero walked under the resource bar and the action buttons. This check plays the
// Kiln halls with the autopilot (invulnerable) on a small phone and, every rendered frame, records where the hero's
// middle is drawn against the action bar's top edge (resource bar included) and the top HUD.
// "under" = the hero's middle less than 30 px above the bar (the feet are then on it); "covered" = above the top HUD's
// bottom edge. GameScene.heroBand keeps the middle 48 px clear of both.
// Usage: npm run build && node tools/heroband.cjs [p320|se|phone] [2d|3d] [seed] (SECS=90, DIST=dist)
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const VIEW = { p320: { width: 320, height: 568 }, se: { width: 375, height: 667 }, phone: { width: 430, height: 932 } };
const size = Object.keys(VIEW).find((s) => process.argv.includes(s)) || 'p320';
const three = process.argv.includes('3d');
const seed = Number(process.argv.find((a) => /^\d+$/.test(a)) || 2);
const SECS = Number(process.env.SECS || 90);
const dist = process.env.DIST || 'dist';
const CLS = process.env.CLS || 'slagbinder';
const srv = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  const f = path.join(dist, p === '/hd2d.js' ? 'hd2d.js' : 'index.html');
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' });
  r.end(fs.readFileSync(path.resolve(f)));
}).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: VIEW[size], deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=${seed}&god=1&halls=1${three ? '&hd2d=1' : '&hd2d=0'}`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => { const h = window.__ember.hero(); h.maxTier = Math.max(h.maxTier, 12); h.runs = Math.max(h.runs, 3); });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
  await page.evaluate(([cls, seed]) => {
    const s = window.__ember.scene();
    s.scene.restart({ opts: { cls, dungeon: 'kiln', tier: 2, invulnerable: true, halls: true, seed }, hud: s.hud, onEnd: () => {} });
    const L = (window.__band = { frames: 0, under: 0, covered: 0, maxY: 0, gaps: [] });
    const step = () => {
      const sc = window.__ember.scene(); const w = sc?.world;
      if (w?.halls && !w.halls.done && w.tick > 2) {
        const p = w.player;
        const bar = document.getElementById('actionbar')?.getBoundingClientRect();
        const row = document.querySelector('#hud > .row')?.getBoundingClientRect();
        const c = sc.game.canvas.getBoundingClientRect();
        let y = null;
        if (sc.hd2d) { const q = sc.hd2d.project(p.x, p.y); if (q) y = c.top + q.y; } else {
          const cam = sc.cameras.main; const k = cam.zoom * (c.width / sc.game.canvas.width);
          y = c.top + (p.y - cam.worldView.y) * k;
        }
        if (y !== null && bar && bar.height) {
          L.frames++;
          const gap = bar.top - y;
          L.gaps.push(Math.round(gap));
          if (gap < 30) L.under++;
          if (row && y < row.bottom) L.covered++;
          L.maxY = Math.max(L.maxY, Math.round(y));
        }
      }
      if (window.__band === L) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [CLS, seed]);
  await page.waitForFunction(() => { const w = window.__ember.scene()?.world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return !!w?.halls && w.tick > 2; }, null, { timeout: 120000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; });
  await page.waitForFunction((secs) => { const w = window.__ember.scene()?.world; return !w?.halls || w.halls.done || w.time > secs; }, SECS, { timeout: 1500000, polling: 1000 }).catch(() => errs.push('timeout'));
  const r = await page.evaluate(() => {
    const L = window.__band; window.__band = null;
    const g = [...L.gaps].sort((a, b) => a - b);
    const barTop = Math.round(document.getElementById('actionbar').getBoundingClientRect().top);
    return { time: Math.round(window.__ember.scene().world.time), frames: L.frames, underPct: +(100 * L.under / (L.frames || 1)).toFixed(1), coveredPct: +(100 * L.covered / (L.frames || 1)).toFixed(1), barTop, heroMaxY: L.maxY, gapMin: g[0], gapP5: g[Math.floor(g.length * 0.05)], gapMed: g[Math.floor(g.length / 2)] };
  });
  console.log(JSON.stringify({ size, view: three ? '3d' : '2d', seed, cls: CLS, dist, ...r }));
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close(); srv.close();
})();
