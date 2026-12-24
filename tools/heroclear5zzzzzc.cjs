// Batch 16 step 5zzzzzc (5zzzzy panel, 24 Dec 2026: both small phones lost their hero under the boss at 320x568): how much
// of a boss fight your hero spends more than half covered, in the real build, in 3D, with Large text on the small phone.
// The testers' own hands (tools/playdriver.cjs fightHands, casual) play each boss with a fixed seed. Two runs of one build
// still differ (one boss by up to 15 points, all five together by about 5), so judge by the line for all bosses.
// Every drawn frame, your figure's box (client/heroedge.ts, the one the green line uses) is a grid of points, and a point
// is covered when any of these lies on it:
//   boss, foes   what is painted of them, not their empty margins (also behind you: that is what you melt into)
//   bars, words  what the overlay prints
// Red marks are not counted: they are drawn under you and must stay. Prints each source alone, and all together (`half`:
// share of the fight's time with more than half of you covered; `mean`: the average share covered).
//   npm run build && node tools/heroclear5zzzzzc.cjs [outDir]
//   (DIST=<dir> SIZES=320x568,430x932 PLACES=kiln,foundry,glarewell,coldmarrow,wrackline SEEDS=1 CLS=emberwright SEC=30
//    MAX=<most `half` allowed at any size, over all fights, %>; writes <outDir>/cover.json; JOBS=3 at once; 2-3 minutes a size)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { fightHands, parseOrders } = require('./playdriver.cjs');
const out = path.resolve(process.argv[2] || '/tmp/heroclear5zzzzzc'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const list = (k, d) => (process.env[k] || d).split(',');
const SIZES = list('SIZES', '320x568,430x932'), SEEDS = list('SEEDS', '1').map(Number), CLASSES = list('CLS', 'emberwright');
/** Each solo place's boss, at the tier it is tuned for. */
const TIER = { kiln: 3, foundry: 4, glarewell: 7, coldmarrow: 10, wrackline: 13 }, PLACES = list('PLACES', Object.keys(TIER).join());
const SEC = +(process.env.SEC || 30), MAX = process.env.MAX ? +process.env.MAX : Infinity;
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

/** In the page: plays the fight and books what lies on your figure, frame by frame. */
const PLAY = async ([src, o, sec]) => {
  const s = window.__ember.scene(), w = s.world, v = s.hd2d, hands = (0, eval)(`(${src})`), st = {};
  const NX = 16, NY = 24, drawn = []; let log = false;
  // What the overlay writes and fills (names, numbers, foes' bars), in page px.
  const P = CanvasRenderingContext2D.prototype, ft = P.fillText, fr = P.fillRect;
  P.fillText = function (t, x, y, ...a) { if (log && this.canvas.isConnected) { const c = this.canvas.getBoundingClientRect(), tw = this.measureText(t).width, h = parseFloat(/([\d.]+)px/.exec(this.font)?.[1] ?? 12), b = this.textBaseline === 'bottom' ? y : this.textBaseline === 'top' ? y + h : y + h / 2; drawn.push({ k: 'words', t, l: c.left + x - tw / 2, r: c.left + x + tw / 2, t0: c.top + b - h, b: c.top + b }); } return ft.call(this, t, x, y, ...a); };
  P.fillRect = function (x, y, ww, h) { if (log && this.canvas.isConnected && h < 24 && ww < 200) { const c = this.canvas.getBoundingClientRect(); drawn.push({ k: 'bars', l: c.left + x, r: c.left + x + ww, t0: c.top + y, b: c.top + y + h }); } return fr.call(this, x, y, ww, h); };
  s.readInput = () => { st.stop = ''; const i = hands(w, o, st); st.stop = ''; if (i.cast !== undefined) s.cast(i.cast); else if (i.roll) s.cast(4); return { x: i.x, y: i.y, steer: true }; };
  const t0 = w.time, sum = {}, mean = {}, words = {}; let total = 0, frames = 0, last = w.time, worst = 0, dist = 0, calls = 0;
  const masks = {}, maskOf = (c, key, fr) => (masks[`${key}:${fr}`] ??= (() => { const a = key && c.art(key, fr); if (!a) return null; const k = document.createElement('canvas'); k.width = a.width; k.height = a.height; const g = k.getContext('2d'); g.drawImage(a, 0, 0); return { w: a.width, h: a.height, d: g.getImageData(0, 0, a.width, a.height).data }; })());
  const KEYS = ['boss', 'foes', 'bars', 'words', 'all'];
  for (const k of KEYS) sum[k] = mean[k] = 0;
  s.warp = 2; log = true;
  const wall = performance.now();
  while (w.time - t0 < sec && w.state === 'running' && performance.now() - wall < 150000) {
    drawn.length = 0;
    await new Promise((r) => requestAnimationFrame(r)); // (the game's own frame ran before this one)
    const c = v.inspect().cover, dt = w.time - last; last = w.time;
    // About a quarter of a second of the fight between two looks, however slowly this machine draws.
    if (dt > 0) s.warp = Math.max(1, Math.min(16, (s.warp * 0.25) / dt));
    if (!(dt > 0) || !c.me || !w.bossUp) continue;
    const me = c.me, rect = s.game.canvas.getBoundingClientRect(), f = v.project(s.player.x, s.player.y), k = (v.heroPx() * 0.85) / me.h;
    const px = { l: rect.left + f.x - (me.w * k) / 2, t: rect.top + f.y - me.h * k };
    const grid = Object.fromEntries(KEYS.map((q) => [q, new Uint8Array(NX * NY)]));
    const add = (key, l, r, t, b) => { for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { const gx = (x + 0.5) / NX, gy = (y + 0.5) / NY; if (gx > l && gx < r && gy > t && gy < b) grid[key][y * NX + x] = grid.all[y * NX + x] = 1; } };
    for (const { i, box: q, flip, key, fr } of c.foes) {
      const m = maskOf(c, key, fr); if (!m) continue;
      const g = i === w.bossIndex ? grid.boss : grid.foes;
      for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
        let u = (me.x - me.w / 2 + ((x + 0.5) / NX) * me.w - (q.x - q.w / 2)) / q.w; const t = (me.y - me.h / 2 + ((y + 0.5) / NY) * me.h - (q.y - q.h / 2)) / q.h;
        if (u < 0 || u >= 1 || t < 0 || t >= 1) continue; if (flip) u = 1 - u;
        if (m.d[(Math.floor(t * m.h) * m.w + Math.min(m.w - 1, Math.floor(u * m.w))) * 4 + 3] > 127) g[y * NX + x] = grid.all[y * NX + x] = 1;
      }
    }
    for (const q of drawn) { const n = grid[q.k].reduce((a, b) => a + b, 0); add(q.k, (q.l - px.l) / (me.w * k), (q.r - px.l) / (me.w * k), (q.t0 - px.t) / (me.h * k), (q.b - px.t) / (me.h * k)); if (q.t && grid.words.reduce((a, b) => a + b, 0) > n) words[q.t] = (words[q.t] ?? 0) + dt; }
    frames++; total += dt; const e = w.enemies[w.bossIndex]; if (e) dist += dt * Math.hypot(e.x - w.player.x, e.y - w.player.y);
    calls = Math.max(calls, v.stats().calls);
    for (const q of KEYS) { const share = grid[q].reduce((a, b) => a + b, 0) / (NX * NY); mean[q] += share * dt; if (share > 0.5) sum[q] += dt; if (q === 'all' && share > worst + 0.02 && w.time - t0 > 6) { worst = share; log = false; await window.__snap(); log = true; } }
  }
  s.warp = 0; P.fillText = ft; P.fillRect = fr; delete s.readInput;
  const pct = (o) => Object.fromEntries(KEYS.map((q) => [q, +((100 * o[q]) / total).toFixed(1)]));
  return { total: +total.toFixed(1), frames, away: Math.round(dist / total), calls, half: pct(sum), mean: pct(mean), words: Object.fromEntries(Object.entries(words).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, q]) => [k, +q.toFixed(1)])) };
};

async function one(b, { place, size, seed, cls }) {
  const [W, H] = size.split('x').map(Number), tag = `${place}-${cls}-${size}-s${seed}`;
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  try {
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    await ctx.addInitScript(([h, large]) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full', ...(large ? { text: 'large' } : {}) })); }, [fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8'), W < 400]);
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.exposeFunction('__snap', () => page.screenshot({ path: path.join(out, `${tag}.png`) }).then(() => true));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=1&god=1`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => { const s = window.__ember.scene(), w = s?.world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w?.tick > 2 && !!s.hd2d; }, null, { timeout: 120000, polling: 100 });
    await page.evaluate(([cls, dungeon, tier, seed]) => {
      const s = window.__ember.scene(); window.__old = s.world; s.warp = 1;
      const boss = { kiln: 'kilnMother', foundry: 'maelra', glarewell: 'lensmother', coldmarrow: 'nhevra', wrackline: 'hessa' }[dungeon];
      s.scene.restart({ opts: { seed, cls, dungeon, tier, heroLevel: 8, unlockLevel: 12, runsDone: 30, halls: false, route: [boss], invulnerable: true }, hud: s.hud, onEnd: () => {} });
    }, [cls, place, TIER[place], seed]);
    // To the boss's door; the fight is played from the moment she is up.
    await page.waitForFunction(() => { const s = window.__ember.scene(), w = s?.world; if (!w || w === window.__old || !s.hd2d) return false; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); s.warp = 0; for (let k = 0; k < 90 && !w.bossUp && w.state === 'running'; k++) w.step({ x: 0, y: 0 }); if (w.bossUp) { const p = w.player; p.x = p.px = 0; p.y = p.py = 230; return true; } return false; }, null, { timeout: 60000, polling: 30 });
    const r = await page.evaluate(PLAY, [fightHands.toString(), { ...parseOrders([], cls), hp: 0, stops: 'low' }, SEC]);
    return { place, size, seed, cls, ...r, errs };
  } finally { await ctx.close(); }
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const jobs = SIZES.flatMap((size) => SEEDS.flatMap((seed) => CLASSES.flatMap((cls) => PLACES.map((place) => ({ place, size, seed, cls }))))), all = [];
  let bad = 0;
  const worker = async () => { for (let j; (j = jobs.shift());) await one(b, j).then((r) => { all.push(r); console.log(`${r.size} ${r.place} ${r.cls} s${r.seed}: half ${JSON.stringify(r.half)} mean ${JSON.stringify(r.mean)} (${r.total} s, ${r.frames} frames, boss ${r.away} away, draws ${r.calls}) ${JSON.stringify(r.words)}`); if (r.errs.length || r.frames < 40) { bad++; console.log(`FAIL ${r.place}: ${r.frames} frames, page errors ${r.errs.join('; ')}`); } }, (e) => { bad++; console.log(`FAIL ${j.place} ${j.size}: ${e.message}`); }); };
  await Promise.all(Array.from({ length: +(process.env.JOBS || 3) }, worker));
  await b.close(); srv.close();
  fs.writeFileSync(path.join(out, 'cover.json'), JSON.stringify(all, null, 1));
  for (const size of SIZES) {
    const q = all.filter((r) => r.size === size), t = q.reduce((a, r) => a + r.total, 0), avg = (o, k) => q.reduce((a, r) => a + r[o][k] * r.total, 0) / t;
    if (!q.length) continue;
    const half = avg('half', 'all'), ok = half <= MAX; if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${size}: more than half covered ${half.toFixed(1)}% of ${Math.round(t)} s (boss alone ${avg('half', 'boss').toFixed(1)}, foes ${avg('half', 'foes').toFixed(1)}, bars ${avg('half', 'bars').toFixed(1)}, words ${avg('half', 'words').toFixed(1)}); covered on average ${avg('mean', 'all').toFixed(1)}%${MAX < Infinity ? `, at most ${MAX}` : ''}`);
  }
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
