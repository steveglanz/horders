// Batch 16 step 5zzzzn (5zzzzm panel, a small phone): "Open water!" was written on the hero with no water in sight. The
// Banked Queen's Thin Ice water faded out over its last 1.2 s while it still burned, and her frost washed out what was left.
// In the real build, the boss standing over the water and Chill full in the last two:
//   warn   the strip that is about to open
//   open   the water halfway through
//   frozen the same with your screen frosted over (the frost at its whitest)
//   late   0.1 s before it stops burning
// Read off the screenshot at points along both strips (not under the HUD, the boss or your hero, nor in the outer eighth of
// the screen's width, where the frost is meant to be thick): the water is darker than
// the floor beside it and each edge brighter than both (in 2D the floor is near black, so the edges alone). For the warning, the edge is brighter than the floor.
// Usage: npm run build && node tools/openwater5zzzzn.cjs [outDir]   (DIST=<dir> VIEWS=3d,2d SIZES=320x568,430x932 PALS=standard,colorblind DSF=1)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/openwater5zzzzn'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const list = (v, d) => (process.env[v] || d).split(','), VIEWS = list('VIEWS', '3d,2d'), SIZES = list('SIZES', '320x568,430x932'), PALS = list('PALS', 'standard,colorblind');
const DSF = Number(process.env.DSF || 1), HW = 34, GAP = 260; // COLD.crackHalfW, COLD.crackGap
const SAVE = fs.readFileSync(path.join(__dirname, 'heroes/hero-t4.json'), 'utf8');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
const CASES = [['warn', 2, 0], ['open', 6, 0], ['frozen', 6, 5], ['late', 11.4, 5]];
let bad = 0;

/** In the page: hold the Queen, your hero and two strips still, `t` s into the cracks' life, with `chill` on you. */
const HOLD = async ([t, chill, gap]) => {
  const s = window.__ember.scene(), w = s.world, i = w.bossIndex, e = w.enemies[i], me = w.player, ang = 0.5; s.autopilot = false;
  const step = (window.__step ??= w.step.bind(w));
  w.step = (...a) => {
    const q = step(...a);
    me.x = me.px = 0; me.y = me.py = 100; me.chill = chill; me.coal = 0.6; me.hp = me.maxHp;
    Object.assign(e, { x: 20, px: 20, y: 10, py: 10, castId: '', gcd: 9, hp: e.maxHp * 0.7 });
    w.enemies.forEach((o, k) => { if (k !== i) o.alive = false; });
    for (const l of [w.telegraphs, w.strikes, w.zones]) l.forEach((o) => { o.alive = false; });
    w.cracks.forEach((c, k) => { const o = (k - 0.5) * gap; Object.assign(c, { alive: k < 2, angle: ang, t, x: 20 - Math.sin(ang) * o, y: -80 + Math.cos(ang) * o }); });
    return q;
  };
  s.hud.clearBanner(); await new Promise((f) => setTimeout(f, 2200)); s.hud.clearBanner(); await new Promise((f) => setTimeout(f, 300));
  // Where to look: rows across each strip, from its middle to 70 units out, each side on its own.
  const c = s.game.canvas.getBoundingClientRect(), v = s.hd2d, cam = s.cameras.main, k = c.width / cam.worldView.width;
  const at = (X, Y) => { const q = v ? v.project(X, Y) : { x: (X - cam.worldView.x) * k, y: (Y - cam.worldView.y) * k }; return q && [q.x + c.left, q.y + c.top]; };
  const hud = ['#hud > .row', '#target', '#actionbar', '#buffs', '#fxRow'].flatMap((q) => [...document.querySelectorAll(q)]).filter((el) => el.getClientRects().length).map((el) => el.getBoundingClientRect());
  const heat = [...document.querySelectorAll('#hud *')].filter((el) => /^HEAT/.test(el.textContent) && el.getClientRects().length).map((el) => el.getBoundingClientRect()).filter((r) => r.height < 60);
  const rim = innerWidth / 8, hero = at(0, 100), ring = Math.abs(at(75, 100)[0] - hero[0]) /* a Cinder Mark round you, drawn over the water */, boss = at(20, 10), rows = [];
  for (const q of w.cracks.filter((o) => o.alive)) for (let d = -500; d <= 500; d += 10) for (const side of [-1, 1]) {
    const row = [];
    for (let o = 0; o <= 70; o += 2) row.push([o, ...(at(q.x + Math.cos(ang) * d - Math.sin(ang) * o * side, q.y + Math.sin(ang) * d + Math.cos(ang) * o * side) || [-1, -1])]);
    const clear = row.every(([, x, y]) => x > rim && y > 1 && x < innerWidth - rim && y < innerHeight - 1 && ![...hud, ...heat].some((r) => x > r.left - 4 && x < r.right + 4 && y > r.top - 4 && y < r.bottom + 4)
      && !(Math.abs(x - hero[0]) < 40 && y > hero[1] - 60 && y < hero[1] + 30) && Math.hypot(x - hero[0], y - hero[1]) > ring && !(Math.abs(x - boss[0]) < 55 && y > boss[1] - 110 && y < boss[1] + 25));
    if (clear) rows.push(row);
  }
  return { rows, calls: v?.stats?.().calls };
};
/** In the page: the light (0-255) at each point of each row, off the screenshot itself. */
const LIGHT = async ([src, rows, k]) => {
  const m = new Image(); m.src = src; await m.decode();
  const c = document.createElement('canvas'); c.width = m.width; c.height = m.height; const g = c.getContext('2d'); g.drawImage(m, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  return rows.map((r) => r.map(([o, x, y]) => { const i = 4 * (Math.floor(y * k) * c.width + Math.floor(x * k)); return [o, 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]]; }));
};
const median = (l) => l.slice().sort((a, b) => a - b)[l.length >> 1];

async function one(b, view, size, pal) {
  const [W, H] = size.split('x').map(Number), tag = `${view} ${size} ${pal}`;
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, isMobile: true, hasTouch: true });
  await ctx.route(/supabase\.co|cloudflare\.com/, (r) => r.abort());
  await ctx.addInitScript(([h, d]) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify(d)); }, [SAVE, { palette: pal, ...(W < 390 ? { text: 'large' } : {}) }]);
  const page = await ctx.newPage(), errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(500);
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 90000 });
  await page.evaluate(() => { const s = window.__ember.scene(); window.__old = s.world; s.scene.restart({ opts: { seed: 5, invulnerable: true, cls: 'emberwright', dungeon: 'coldmarrow', tier: 4, route: ['nhevra'] }, hud: s.hud, onEnd: () => {} }); });
  await page.waitForFunction(() => { const w = window.__ember.scene().world; if (w === window.__old) return false; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w.enemies[w.bossIndex]?.alive && w.time > 1; }, null, { timeout: 90000 });
  // The frost pulses: hold it at the end of its pulse, its whitest, so the shot isn't luck.
  await page.addStyleTag({ content: '#frost.frozen::after { animation-duration: 0.01s !important; animation-iteration-count: 1 !important; animation-fill-mode: forwards !important; }' });
  for (const [name, t, chill] of CASES) {
    const { rows, calls } = await page.evaluate(HOLD, [t, chill, GAP]);
    const shot = await page.screenshot({ path: path.join(out, `${tag.replace(/ /g, '-')}-${name}.png`) });
    const light = await page.evaluate(LIGHT, [`data:image/png;base64,${shot.toString('base64')}`, rows, DSF]);
    let good = 0; const sums = [0, 0, 0];
    for (const r of light) {
      const pick = (f) => r.filter(([o]) => f(o)).map(([, l]) => l);
      const water = median(pick((o) => o < 20)), floor = median(pick((o) => o > 50)), edge = Math.max(...pick((o) => Math.abs(o - HW) <= 8));
      [water, floor, edge].forEach((v, k) => { sums[k] += v / light.length; });
      if (name === 'warn' ? edge - floor >= 35 : (view === '2d' || floor - water >= 12) && edge - floor >= 50) good++;
    }
    const pass = rows.length >= 6 && good / rows.length >= 0.85; if (!pass) bad++;
    console.log(`${pass ? 'ok  ' : 'FAIL'} (${tag}) ${name}: stands out at ${good} of ${rows.length} places (light: water ${sums.map(Math.round).join(', floor ').replace(/, floor (\d+)$/, ', edge $1')})${calls ? ` draws ${calls}` : ''}`);
  }
  if (errs.length) { bad++; console.log(`FAIL (${tag}) page errors ${errs.slice(0, 2).join(' | ')}`); }
  await ctx.close();
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await Promise.all(VIEWS.flatMap((v) => SIZES.flatMap((z) => PALS.map((p) => one(b, v, z, p).catch((e) => { bad++; console.log(`FAIL (${v} ${z} ${p}) ${e.message.split('\n')[0]}`); })))));
  await b.close(); srv.close(); console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exitCode = bad ? 1 : 0;
})();
