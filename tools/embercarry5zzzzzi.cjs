// Batch 16 step 5zzzzzi (5zzzzze panel, small phone 2: "nothing on my hero said so plainly"): the ember a hero carries is
// held up over their head. In the real build, in 3D (VIEWS=2d too), each class takes an ember and sets it down.
//   seen   the space over the hero's head is on fire in a still with the ember in hand, and not in the same one without it
//   gone   nothing is left there once it is set down
//   draws  what the picture costs (3D)
// Writes <view>-<size>-<class>-empty.png and -held.png: can you tell the carrier at a glance?
// Usage: npm run build && node tools/embercarry5zzzzzi.cjs [outDir]
//   (DIST=<dir> VIEWS=3d SIZES=320x568,430x932 CLS=<all five> PLACE=coldmarrow DSF=1 JOBS=2)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/embercarry5zzzzzi'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const list = (v, d) => (process.env[v] || d).split(',');
const DSF = +(process.env.DSF || 1), PLACE = process.env.PLACE || 'coldmarrow';
const SAVE = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(0);

async function one(b, view, size, classes) {
  const res = [], [W, H] = size.split('x').map(Number);
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, isMobile: true, hasTouch: true });
  await ctx.route(/supabase\.co|challenges\.cloudflare\.com/, (r) => r.abort());
  await ctx.addInitScript(([s, d]) => { localStorage.setItem('horders.hero.v1', s); localStorage.setItem('horders.display.v1', JSON.stringify(d)); }, [SAVE, W < 360 ? { text: 'large' } : {}]);
  const page = await ctx.newPage(), errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 60000 });
  for (const cls of classes) {
    const tag = `${view} ${size} ${cls}`, ok = (c, m) => res.push([!!c, `(${tag}) ${m}`]);
    let found = false;
    for (let seed = 2; seed < 30 && !found; seed++) {
      await page.evaluate(([seed, dungeon, cls]) => { const s = window.__ember.scene(); window.__old = s.world; s.warp = 1; s.scene.restart({ opts: { seed, dungeon, tier: 4, cls, halls: true, invulnerable: true }, hud: s.hud, onEnd: () => {} }); }, [seed, PLACE, cls]);
      await page.waitForFunction(() => { const w = window.__ember.scene().world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w && w.state === 'running' && w !== window.__old && w.tick > 0; }, null, { timeout: 60000 });
      found = await page.evaluate(() => window.__ember.scene().world.halls.packs.some((p) => p.job?.kind === 'ember'));
    }
    await page.evaluate(() => { const w = window.__ember.scene().world, pk = w.halls.packs.find((p) => p.job); for (const p of w.halls.packs) if (p !== pk && (p.role === 'A' || p.role === 'B')) p.state = 'cleared'; const e = pk.job.embers[0]; w.player.x = w.player.px = e.x; w.player.y = w.player.py = e.y + 70; });
    await page.waitForFunction(() => window.__ember.scene().world.emberJob, null, { timeout: 15000 });
    await page.waitForTimeout(3500);
    // The run stops here; the world is dressed by hand, so nothing but the ember differs between the stills.
    const pose = (hold) => page.evaluate(async (hold) => {
      const s = window.__ember.scene(), w = s.world, j = w.emberJob;
      s.warp = 0;
      // Foes right on the hero flash and flicker, which would count as a difference.
      for (const e of w.enemies) if (e.alive && Math.hypot(e.x - w.player.x, e.y - w.player.y) < 170) e.alive = false;
      j.embers.forEach((e, k) => { if (k) return; e.carrier = hold ? 0 : -1; if (!hold) { e.x = w.player.x - 150; e.y = w.player.y + 20; } });
      for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r));
    }, hold);
    const where = () => page.evaluate(() => {
      const s = window.__ember.scene(), w = s.world, v = s.hd2d, h = v?.heroHead?.(0), f = v?.project?.(w.player.x, w.player.y), c = s.game.canvas.getBoundingClientRect();
      return { head: h && { x: h.x + c.left, y: h.y + c.top }, feet: f && { x: f.x + c.left, y: f.y + c.top }, flat: { x: c.left + ((s.player.x - s.cameras.main.worldView.x) * c.width) / s.cameras.main.worldView.width, y: c.top + ((s.player.y - s.player.displayHeight / 2 - s.cameras.main.worldView.y) * c.height) / s.cameras.main.worldView.height }, px: v?.heroPx?.(), calls: v?.stats?.().calls };
    });
    const snap = async (n) => { await pose(n === 'held'); await page.waitForTimeout(500); const at = await where(), png = path.join(out, `${view}-${size}-${cls}-${n}.png`); await page.screenshot({ path: png }); return { ...at, png: fs.readFileSync(png).toString('base64') }; };
    const a = await snap('empty'), h = await snap('held'), z = await snap('after');
    fs.rmSync(path.join(out, `${view}-${size}-${cls}-after.png`));
// The space over the bare head, found from where the hero stands in each still (the camera eases on after the stop).
    const box = (q) => (a.head ? { x: q.feet.x + a.head.x - a.feet.x - 10, y: q.feet.y + a.head.y - a.feet.y - 14, w: 20, h: 14 } : { x: q.flat.x - 10, y: q.flat.y - 13, w: 20, h: 14 });
    // How much of that space is the burning coal's orange.
    const fire = (q) => page.evaluate(async ([p, b, k]) => {
      const i = new Image(); i.src = 'data:image/png;base64,' + p; await i.decode();
      const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0);
      const A = g.getImageData(b.x * k, b.y * k, b.w * k, b.h * k).data; let n = 0;
      for (let i = 0; i < A.length; i += 4) if (A[i] > 215 && A[i + 1] > 80 && A[i + 1] < 215 && A[i] - A[i + 2] > 105) n++;
      return Math.round((400 * n) / A.length);
    }, [q.png, box(q), DSF]);
    const none = await fire(a), seen = await fire(h), left = await fire(z);
    ok(seen >= 25 && seen - none >= 20, `seen: the space over the head is ${seen}% fire with an ember in hand, ${none}% without (hero ${Math.round(a.px || 0)} px)`);
    ok(left <= none + 5, `gone: ${left}% once it is out of hand`);
    if (view === '3d') ok(h.calls - a.calls <= 2, `draws: ${a.calls} -> ${h.calls}`);
  }
  res.push([!errs.length, `(${view} ${size}) no page error ${errs.join(' | ')}`]);
  await ctx.close();
  return res;
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const cls = list('CLS', 'emberwright,duskblade,bulwark,lumen,slagbinder');
  const jobs = list('VIEWS', '3d').flatMap((v) => list('SIZES', '320x568,430x932').map((s) => [v, s, cls]));
  let bad = 0;
  await Promise.all(Array.from({ length: +(process.env.JOBS || 2) }, async () => {
    for (let j = jobs.shift(); j; j = jobs.shift()) for (const [c, m] of await one(b, ...j).catch((e) => [[false, `(${j.join(' ')}) ${e.message.split('\n')[0]}`]])) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
  }));
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})();
