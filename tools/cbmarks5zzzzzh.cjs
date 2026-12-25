// Batch 16 step 5zzzzzh (5zzzzze panel, small phone with Colour-blind on: "the Cinder Mark is an orange-red ring"): every
// hurting mark that has a look of its own is put on the floor of its boss's room, with the standard and then the
// colour-blind palette (switched in the pause menu's own setting, mid-fight). With it on, the pixels the mark adds must be
// the palette's magenta, and hardly any may be red or orange in both. Pictures <view>-<kind>-<palette>.png. The last kind, "m", draws
// "Smoldering Helm" as the item card does at 320 Large, for a look by eye.
// Usage: npm run build && node tools/cbmarks5zzzzzh.cjs <outDir>   (VIEWS=3d,2d KINDS=cinder,hot,...  DIST=<dir>  DSF=1). About a minute and a half.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/cbmarks5zzzzzh'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const list = (v, d) => (process.env[v] || d).split(',');
/** kind: [place, boss, tier, views]. */
const KINDS = {
  cinder: ['coldmarrow', 'nhevra', 10, '3d2d'], hot: ['kiln', 'kilnMother', 3, '3d2d'], quarters: ['kiln', 'kilnMother', 3, '3d2d'], rings: ['kiln', 'kilnMother', 3, '3d2d'],
  iron: ['hammerdeep', 'ondrel', 5, '3d2d'], slag: ['hammerdeep', 'ondrel', 5, '3d2d'], scatter: ['ashvents', 'ysmeret', 9, '3d2d'], slam: ['ashvents', 'ysmeret', 9, '3d2d'],
  flood: ['crucible', 'grandmotherSlag', 9, '3d2d'], inhale: ['hoard', 'vorhulm', 10, '2d'], scorch: ['flue', 'regent', 12, '3d2d'],
};
/** A magenta edge with something red that is no mark: molten slag inside it, or the Decree's red seal over your head. */
const STUFF = ['slag', 'flood', 'inhale', 'scorch'];
const want = list('KINDS', [...Object.keys(KINDS), 'm'].join(','));
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

// (A Bulwark walks in: the Emberwright's own orange glow would be counted.)
/** Puts mark `kind` on the floor, or takes every mark off it (kind ''). The world stands still, only the drawing moves. */
const setMark = (page, kind) => page.evaluate((kind) => {
  const s = window.__ember.scene(), w = s.world, me = w.player, e = w.enemies[w.bossIndex];
  s.warp = 0;
  for (const l of [w.telegraphs, w.strikes, w.zones]) l.forEach((q) => { q.alive = false; });
  w.enemies.forEach((f) => { if (f !== e) f.alive = false; });
  e.x = e.px = 0; e.y = e.py = -150; e.castId = ''; me.x = me.px = 0; me.y = me.py = 60;
  w.tgMarkT = 0; w.kmHeat = null; w.kmRings = []; w.kmEggs = []; w.kmStage = 0; w.slagPatches = []; w.regentDecree = []; w.flowStage = 0; w.inhaleStage = 0; w.millT = 0;
  if (kind === 'cinder' || kind === 'hot' || kind === 'iron') { w.tgMarkT = 1.6; w.tgPlanted = true; w.tgSpotX = -10; w.tgSpotY = 130; }
  if (kind === 'quarters') { w.kmStage = 1; w.kmHeat = { safe: 2, warn: 0, on: true }; }
  if (kind === 'rings') { w.kmStage = 1; w.kmRings = [{ x: 0, y: 0, r: 130, w: 26, gaps: [0.4, 0.7, 3.4, 0.7], alive: true }]; }
  if (kind === 'slag') w.slagPatches = [{ x: 0, y: 150, tick: 0, glow: 0 }];
  if (kind === 'scatter' || kind === 'slam') { e.castId = kind === 'slam' ? 'bellowSlam' : 'scatter'; e.castDur = 2; e.castT = 0.8; w.bellowSlamTarget = 0; }
  if (kind === 'flood') { w.flowStage = 1; w.flowT = 0.05; e.y = e.py = me.y = me.py = 330; }
  if (kind === 'inhale') w.inhaleStage = 2;
  if (kind === 'scorch') w.regentDecree = [{ hero: 0, t: 4, passes: 0, held: 0 }];
}, kind);
const frames = (page, n = 8) => page.evaluate((n) => new Promise((res) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : res()); f(); }), n);
const palette = (page, v) => page.evaluate((v) => document.querySelector(`#pauseOpts [data-v="${v}"]`).click(), v);
/**
 * Four pictures: the bare floor and the mark, in each palette. `red` and `magenta`: the pixels the mark turned that colour
 * (standard, colour-blind). `left`: the ones it makes red in both, so the setting missed them. (Sparks and flames move
 * between pictures; a pixel already red on either bare floor is not counted; a few that flicker are allowed.)
 */
const count = (page, shots) => page.evaluate(async (shots) => {
  const px = async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
  const [s0, s1, c0, c1] = await Promise.all(shots.map(px));
  const hue = (D, i) => { const r = D[i], g = D[i + 1], b = D[i + 2], hi = Math.max(r, g, b), d = hi - Math.min(r, g, b); if (hi < 120 || d / hi < 0.4) return ''; const h = (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60; return h > 340 || h < 32 ? 'red' : h > 280 && h < 335 ? 'magenta' : ''; };
  const same = (A, B, i) => Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) < 60;
  const n = { red: 0, magenta: 0, left: 0 };
  for (let i = 0; i < s0.length; i += 4) {
    const std = !same(s0, s1, i) && hue(s1, i) === 'red', cb = same(c0, c1, i) ? '' : hue(c1, i);
    if (std) n.red++;
    if (cb === 'magenta') n.magenta++;
    if (std && cb === 'red' && hue(s0, i) !== 'red' && hue(c0, i) !== 'red') n.left++;
  }
  return n;
}, shots.map((b) => b.toString('base64')));

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (view) => {
    const ctx = await b.newContext({ viewport: { width: 320, height: 568 }, deviceScaleFactor: +(process.env.DSF || 1), isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    await ctx.addInitScript((h) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify({ text: 'large', graphics: 'full' })); }, fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8'));
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}&god=1`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    return { ctx, page, errs };
  };
  const rooms = [];
  for (const view of list('VIEWS', '3d,2d')) for (const k of Object.keys(KINDS)) {
    if (!want.includes(k) || !KINDS[k][3].includes(view)) continue;
    const at = rooms.find((r) => r.view === view && r.room[0] === KINDS[k][0]);
    if (at) at.kinds.push(k); else rooms.push({ view, room: KINDS[k], kinds: [k] });
  }
  const worker = async (view, half = 0, of = 1) => {
    const mine = rooms.filter((r) => r.view === view).filter((_, k) => k % of === half); if (!mine.length) return;
    const { ctx, page, errs } = await open(view);
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => { const s = window.__ember.scene(), w = s?.world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w?.tick > 2; }, null, { timeout: 90000, polling: 100 });
    if (view === '3d') await page.waitForFunction(() => window.__ember.look3d(), null, { timeout: 90000 });
    for (const { room: [dungeon, boss, tier], kinds } of mine) {
      await page.evaluate(([dungeon, boss, tier]) => {
        const s = window.__ember.scene(); window.__old = s.world; s.warp = 1;
        s.scene.restart({ opts: { seed: 7, cls: 'bulwark', dungeon, route: [boss], tier, invulnerable: true, halls: false }, hud: s.hud, onEnd: () => {} });
      }, [dungeon, boss, tier]);
      await page.waitForFunction(([boss, d3]) => { const s = window.__ember.scene(), w = s?.world; if (!w || w === window.__old || (d3 && !s.hd2d)) return false; s.warp = 6; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w.enemies.some((e) => e.alive && e.kind === boss); }, [boss, view === '3d'], { timeout: 60000, polling: 100 });
      await setMark(page, ''); await page.waitForTimeout(1500);
      // The page's own words and buttons off the picture: only the fight is counted.
      await page.addStyleTag({ content: 'body.cbm > *:not(:has(canvas)):not(canvas) { visibility: hidden !important; }' });
      await page.evaluate(() => document.body.classList.add('cbm'));
      for (const kind of kinds) {
        const shots = [];
        for (const pal of ['standard', 'colorblind']) {
          await palette(page, pal); await setMark(page, ''); await frames(page, 6); shots.push(await page.screenshot());
          await setMark(page, kind); await frames(page, 6); shots.push(await page.screenshot({ path: path.join(out, `${view}-${kind}-${pal}.png`) }));
        }
        const n = await count(page, shots);
        ok(n.magenta > 100 && (STUFF.includes(kind) || n.left < n.magenta * 0.25), `(${view}) ${kind}: ${JSON.stringify(n)}`);
      }
    }
    ok(!errs.length, `(${view}) no page errors ${errs.join('; ')}`);
    await ctx.close();
  };
  try {
    // Two pages share the 3D rooms: they are the slow ones.
    await Promise.all(list('VIEWS', '3d,2d').flatMap((v) => (v === '3d' ? [worker(v, 0, 2), worker(v, 1, 2)] : [worker(v)])));
    if (want.includes('m')) {
      const { ctx, page } = await open('2d');
      await page.evaluate(async () => { await document.fonts.load("20px 'Wick Sign'"); await document.fonts.load("20px 'Wick Head'"); document.body.innerHTML = '<div style="background:#1c1517;color:#5aa9ff;padding:12px;height:100vh">' + ['Wick Sign', 'Wick Head'].map((f) => [16, 20, 22, 25].map((z) => `<p style="margin:8px 0;font:${z}px '${f}'">Smoldering Helm now</p>`).join('')).join('') + '</div>'; });
      await page.screenshot({ path: path.join(out, 'm.png') }); console.log('look at m.png'); await ctx.close();
    }
  } catch (e) { ok(false, e.message); }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
