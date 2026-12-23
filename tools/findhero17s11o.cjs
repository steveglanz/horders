// Batch 17 step 11o (two testers in two rounds, 23 Dec 2026): the 3D Emberwright's gold robe melted into the Strongroom's gold
// and into its own planted glow. Shoots your hero standing on a place's landmark (room) and before its boss (boss), walking
// (plain) and planted (the glow is up), and measures how far the figure's edge parts from what is just outside it:
//   edge   share of the figure's outline where the drawn picture parts by at least 20 (CIE Lab distance) from what is behind it, or a line between stands off both
//          (a new light or a paler robe moves it; fails under MIN_EDGE)
// The scene is frozen, so a before and an after build show the same moment. Also prints the draws.
//   npm run build && node tools/findhero17s11o.cjs [outDir]   (DIST=<dir> PLACES=hoard,pressworks,kiln CLS=emberwright SIZE=430x932 DSF=2 HUD=1; about a minute)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/findhero17s11o'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist'), CLS = process.env.CLS || 'emberwright';
const [VW, VH] = (process.env.SIZE || '430x932').split('x').map(Number);
const ALL = { hoard: ['vorhulm', 12], pressworks: ['oskel', 10], kiln: ['kilnMother', 2] };
/** HOWS=plain,planted: walking, or stood still with the full-power glow up. */
const HOWS = (process.env.HOWS || 'plain,planted').split(',');
const PLACES = (process.env.PLACES || 'hoard,pressworks,kiln').split(',');
const MIN_EDGE = 0.95;
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const three = path.resolve(path.dirname(require.resolve('three')));
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), p = path.join(dist, u);
  const f = u.startsWith('/__three/') ? path.join(three, path.basename(u)) : p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

/** In the page: draws the frozen moment (A), then again with the figure in flat magenta (B): that is its mask, without its bloom. */
const MEASURE = async ([x, y]) => {
  const T3 = await import('/__three/three.module.js');
  const v = window.__ember.scene().hd2d, S = 1 / 70, f3 = v.project(x, y), { scene } = v.inspect();
  const cv = [...document.querySelectorAll('canvas')].find((c) => c.getContext('webgl2')), r3 = cv.getBoundingClientRect(), d = cv.width / r3.width;
  const W = Math.round(130 * d), H = Math.round(130 * d), bx = Math.round(f3.x * d - W / 2), by = Math.round(f3.y * d - H * 0.85);
  const grab = () => { v.frame(0); const c = document.createElement('canvas'); c.width = W; c.height = H; const k = c.getContext('2d'); k.drawImage(cv, -bx, -by); return k.getImageData(0, 0, W, H).data; };
  let me = null, best = 1e9;
  scene.traverse((o) => { if (o.isMesh && o.visible && !Array.isArray(o.material) && o.material.customProgramCacheKey().startsWith('heroRim')) { const q = Math.hypot(o.position.x - x * S, o.position.z - y * S); if (q < best) { best = q; me = o; } } });
  const A = grab(); const skin = me.material, flat = new T3.MeshBasicMaterial({ map: skin.map, alphaTest: 0.5, side: T3.DoubleSide });
  flat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = vec3(0.7, 0.0, 0.7);'); };
  // frame() picks the pose's own material each time, so the swap is made as the figure is about to be drawn.
  let put = skin; Object.defineProperty(me, 'material', { configurable: true, get: () => flat, set: (m) => { put = m; } });
  const B = grab(); Object.defineProperty(me, 'material', { configurable: true, writable: true, enumerable: true, value: put }); flat.dispose();
  const f = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116), l = (v) => ((v /= 255) > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92);
  const lab = (d, i) => { const r = l(d[i]), g = l(d[i + 1]), q = l(d[i + 2]), X = f((0.4124 * r + 0.3576 * g + 0.1805 * q) / 0.9505), Y = f(0.2126 * r + 0.7152 * g + 0.0722 * q), Z = f((0.0193 * r + 0.1192 * g + 0.9505 * q) / 1.089); return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]; };
  // The body only: a spell's flame is part of its frame, and may melt into the room.
  const mag = (q, i) => q[i] + q[i + 2] - 2 * q[i + 1];
  const m = new Uint8Array(W * H), HALF = 20 * d;
  for (let i = 0; i < W * H; i++) m[i] = Math.abs((i % W) - W / 2) > HALF ? 0 : mag(B, i * 4) - mag(A, i * 4) > 60 ? 1 : 0;
  const R = 4 * Math.max(1, Math.round(d)); let n = 0, good = 0, area = 0;
  for (let y = R; y < H - R; y++) for (let x = R; x < W - R; x++) {
    if (!m[y * W + x]) continue; area++;
    if (Math.abs(x - W / 2) > HALF - 5 * d) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1]]) {
      let clear = true; for (let k = 1; k <= R; k++) if (m[(y + dy * k) * W + x + dx * k]) { clear = false; break; }
      if (!clear) continue;
      // The edge parts when the colours either side of it do, or when a line between them stands off both.
      const avg = (from, to) => { const o = [0, 0, 0]; for (let k = from; k <= to; k++) { const c = lab(A, ((y + dy * k) * W + x + dx * k) * 4); for (let j = 0; j < 3; j++) o[j] += c[j] / (to - from + 1); } return o; };
      const gap = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), T = Math.max(1, Math.round(d));
      const inside = avg(-3 * T, -T), beyond = avg(3 * T, 4 * T);
      let top = gap(inside, beyond); for (let k = -T; k <= 2 * T; k++) { const c = avg(k, k); top = Math.max(top, Math.min(gap(c, inside), gap(c, beyond))); }
      n++; if (top >= 20) good++;
    }
  }
  return { edge: +(good / Math.max(1, n)).toFixed(3), area };
};

async function run(b, place) {
  const [boss, tier] = ALL[place];
  const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: +(process.env.DSF || 1), isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript((h) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full' })); }, fs.readFileSync(path.resolve(__dirname, 'heroes/hero-t8.json'), 'utf8'));
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=1&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => { const s = window.__ember.scene(), w = s?.world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w?.tick > 2 && !!s.hd2d; }, null, { timeout: 120000, polling: 200 });
  for (const kind of ['room', 'boss']) await shoot(page, place, boss, tier, kind);
  ok(!errs.length, `${place}: no page errors ${errs.join('; ')}`);
  await ctx.close();
}

async function shoot(page, place, boss, tier, kind) {
  const tag = `${place}-${kind}`;
  await page.evaluate(([cls, dungeon, boss, tier, kind]) => {
    const s = window.__ember.scene(); window.__old = s.world; s.warp = 1;
    const o = { seed: 7, cls, dungeon, tier, invulnerable: true };
    if (kind === 'boss') Object.assign(o, { halls: false, route: [boss] }); else o.halls = true;
    if (dungeon !== 'kiln') Object.assign(o, { party: ['bulwark', 'lumen', 'duskblade'].map((c) => ({ cls: c })), partySize: 4, fillBots: 3 });
    s.scene.restart({ opts: o, hud: s.hud, onEnd: () => {} });
  }, [CLS, place, boss, tier, kind]);
  await page.waitForFunction(() => { const s = window.__ember.scene(), w = s?.world; if (!w || w === window.__old || !s.hd2d) return false; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w.tick > 5; }, null, { timeout: 60000, polling: 100 });
  const at = await page.evaluate((kind) => {
    const s = window.__ember.scene(), w = s.world; s.warp = 0; s.autopilot = false;
    const still = w.heroes.map(() => ({ x: 0, y: 0 }));
    const put = (x, y) => w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = x + (i ? (i - 2) * 90 : 0); p.y = p.py = y - (i ? 170 : 0); });
    const step = (n, stop) => { for (let k = 0; k < n && !stop?.(); k++) { if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); w.step(still); } };
    const live = () => w.enemies.filter((e) => e.alive && e.hp > 0);
    let x = 0, y = 0;
    if (kind === 'boss') {
      step(1500, () => live().some((e) => e.def.rank === 'boss'));
      const e = live().find((q) => q.def.rank === 'boss'); if (!e) return null;
      e.x = e.px = 0; e.y = e.py = -120; y = 130; put(x, y); step(3); e.x = e.px = 0; e.y = e.py = -120;
    } else {
      // The first room with a fight in it: stand on its middle, where the place's landmark lies.
      const pk = w.halls.packs[0], r = w.halls.rooms.reduce((a, q) => (Math.hypot(q.x - pk.x, q.y - pk.y) < Math.hypot(a.x - pk.x, a.y - pk.y) ? q : a));
      x = r.x; y = r.y; put(x, y); step(40, () => live().length > 0); put(x, y); step(2);
      live().forEach((e, i) => { e.x = e.px = x + (i % 2 ? 1 : -1) * (110 + 25 * (i >> 1)); e.y = e.py = y - 120 - 30 * (i % 3); });
    }
    for (const t of w.telegraphs) t.alive = false;
    w.player.x = w.player.px = x; w.player.y = w.player.py = y; w.player.flash = 0;
    return { x, y };
  }, kind);
  if (!at) { ok(false, `${tag}: no boss came`); return; }
  const frames = (n) => page.evaluate((n) => new Promise((res) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : res()); f(); }), n);
  if (!process.env.HUD) await page.addStyleTag({ content: 'body *{visibility:hidden !important} canvas{visibility:visible !important}' });
  for (const how of HOWS) {
    await page.evaluate((how) => { window.__ember.scene().world.player.standT = how === 'plain' ? 0 : 9; }, how);
    await frames(8);
    const calls = await page.evaluate(() => window.__ember.scene().hd2d.stats().calls);
    const name = `${tag}-${how}`; await page.screenshot({ path: path.join(out, `${name}.png`) });
    const m = await page.evaluate(MEASURE, [at.x, at.y]);
    ok(m.edge >= MIN_EDGE, `${name}: ${Math.round(m.edge * 100)}% of the figure's edge parts from what is round it (figure ${m.area} px, draws ${calls})`);
  }
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const jobs = [...PLACES];
  const worker = async () => { for (let j; (j = jobs.shift());) await run(b, j).catch((e) => ok(false, `${j}: ${e.message}`)); };
  await Promise.all([worker(), worker(), worker()]);
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
