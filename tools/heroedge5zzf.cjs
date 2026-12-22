// Batch 16 step 5zzf (5zze panel, 5 of 8 testers lost sight of their hero): puts your hero in the Kiln Mother, in a Crock,
// and in a pile of four heroes with a Crock on them, in the 2D and 3D views, and counts the green line's pixels (heroedge.ts)
// round its body; alone there must be none. Shots of each spot go to <outDir>. Fails on a page error or a check.
//   npm run build && node tools/heroedge5zzf.cjs [outDir]     (DIST=<dir>; VIEWS=2d,3d)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/heroedge5zzf'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const views = (process.env.VIEWS || '2d,3d').split(',');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
// The pile needs a save that has opened the Ashvents at tier 9 (hero level 10).
const save = JSON.parse(fs.readFileSync(path.resolve('tools/heroes/hero-t8.json'), 'utf8'));
/** Green line pixels at 390x844 (measured: 2D 100-200, 3D 350-400 covered, 60-95 over the Ashvents' bright vents; 0 alone, and 0 everywhere before this step). */
const MIN = { '2d': 45, '3d': 30 }, BARE_MAX = 10;

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const run = async (view, tag, cls, place, tier, bots, spots) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    await ctx.addInitScript((h) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full' })); }, JSON.stringify({ ...save, cls, level: Math.max(save.level, bots ? 10 : 0), maxTier: Math.max(save.maxTier, tier) }));
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}&god=1`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(500);
    await page.evaluate(([d, t, f]) => { const h = window.__ember.hub(); h.dungeon = d; h.tier = t; h.fillBots = f; h.render(); document.getElementById('startBtn').click(); }, [place, tier, bots]);
    await page.waitForFunction(() => { const w = window.__ember.scene()?.world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w?.state === 'running' && w.tick > 5; }, null, { timeout: 200000, polling: 200 });
    const heroes = await page.evaluate(() => window.__ember.scene().world.heroes.length);
    if (bots) ok(heroes === 4, `${view} ${tag}: a party of four (${heroes})`);
    for (const [name, kind, dy] of spots) {
      await page.evaluate(([kind, dy]) => {
        const s = window.__ember.scene(), w = s.world, me = w.player; s.warp = 0;
        const bn = document.getElementById('banner'); if (bn) bn.style.opacity = 0;
        const y0 = window.__y0 ??= me.y, x0 = window.__x0 ??= me.x;
        w.enemies.forEach((q) => { if (q.alive) { q.x = q.px = x0 + 900; } });
        for (let i = 1; i < w.heroes.length; i++) { const q = w.heroData(i).player; q.x = q.px = kind ? x0 + [0, 14, -12, 4][i] : x0 + 900; q.y = q.py = y0 + [0, 8, 10, 18][i]; }
        if (!kind) return;
        const e = w.enemies.find((q) => q.alive && q.kind === kind) ?? w.enemies[w.spawn(kind, x0, y0)];
        e.x = e.px = x0; e.y = e.py = y0 + dy; e.spawnedAt = -9;
      }, [kind, dy]);
      // Some 3D frames for the line to fade in: a software GPU draws a few a second, and the scene clock is what fades it.
      await page.evaluate((n) => new Promise((res) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : res()); f(); }), 14);
      // Your hero's body on screen: feet to head, not the feet ring (green) nor the arrow and bars over the head.
      const box = await page.evaluate(() => {
        const s = window.__ember.scene(), w = s.world, p = w.player, v = s.hd2d;
        if (v) { const f = v.project(p.x, p.y), h = v.heroPx(); return { x: f.x, t: f.y - h * 0.85, b: f.y - h * 0.3, w: h * 0.75 }; }
        const c = s.cameras.main, k = c.zoom, r = s.game.canvas.getBoundingClientRect(), q = r.height / s.scale.height;
        return { x: r.left + (p.x - c.worldView.x) * k * q, t: r.top + (p.y - 16 - c.worldView.y) * k * q, b: r.top + (p.y + 16 - c.worldView.y) * k * q, w: 44 * k * q };
      });
      const clip = { x: Math.round(box.x - box.w / 2), y: Math.round(box.t), width: Math.round(box.w), height: Math.round(box.b - box.t) };
      const png = (await page.screenshot({ clip })).toString('base64');
      await page.screenshot({ path: path.join(out, `${view}-${tag}-${name}.png`), clip: { x: 45, y: 230, width: 300, height: 380 } });
      const n = await page.evaluate(async (b64) => {
        const im = new Image(); im.src = `data:image/png;base64,${b64}`; await im.decode();
        const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data; let k = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 180 && d[i + 1] - d[i] > 70 && d[i + 1] - d[i + 2] > 45) k++;
        return k;
      }, png);
      ok(kind ? n >= MIN[view] : n <= BARE_MAX, `${view} ${tag} ${name}: ${n} green line pixels round your hero (${kind ? `at least ${MIN[view]}` : `at most ${BARE_MAX}`})`);
    }
    ok(!errs.length, `${view} ${tag}: no page errors ${errs.join('; ')}`);
    await ctx.close();
  };
  try {
    for (const v of views) {
      await Promise.all([
        run(v, 'solo', 'emberwright', 'kiln', 3, false, [['alone', '', 0], ['mother-behind', 'kilnMother', 15], ['mother-front', 'kilnMother', -40], ['crock', 'cinderBrute', 0], ['alone-again', '', 0]]),
        run(v, 'party', 'lumen', 'ashvents', 9, true, [['alone', '', 0], ['pile', 'cinderBrute', 0]]),
      ]);
    }
  } catch (e) { ok(false, e.message); }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
