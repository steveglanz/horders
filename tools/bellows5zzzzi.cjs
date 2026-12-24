// Batch 16 step 5zzzzi (5zzzzg panel, both veterans): in the Kiln Mother's kiln stage the bellows to break was cut by the
// screen's edge or stood behind the buttons, and it looked like a plain box. In the real build at 430x932 and 320x568:
//   spots  the bellows in each of the 4 quarters, your hero in 5 places: it is in the open (at most a third of it under the
//          HUD or off the screen), or a gold chevron in the clear part of the screen points at it
//   play   the autopilot plays the stage with the game's own easing: the same, for nearly all of its frames (a chevron or
//          the camera may be a few frames late)
//   draws  draw calls with the bellows in view, to compare two builds (printed, not judged)
// Usage: npm run build && node tools/bellows5zzzzi.cjs [outDir]   (DIST=<dir>  VIEWS=3d,2d  SIZES=430x932,320x568  KINDS=spots,play  DSF=1)
// Two builds side by side: DIST=<main's dist> KINDS=spots.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/bellows5zzzzi'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const VIEWS = (process.env.VIEWS || '3d').split(','), SIZES = (process.env.SIZES || '430x932,320x568').split(',');
const KINDS = (process.env.KINDS || 'spots,play').split(',');
const SAVE = fs.readFileSync(path.resolve('tools/heroes/hero-t8.json'), 'utf8');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);

/** In the page: window.__look() says how much of the live bellows is hidden and whether a chevron points at it. */
const install = () => {
  window.__look = () => {
    const s = window.__ember.scene(), w = s.world, i = w.enemies.findIndex((e) => e.alive && e.kind === 'kilnBellows');
    if (i < 0) return null;
    const e = w.enemies[i], me = w.player, c = s.game.canvas.getBoundingClientRect(), v = s.hd2d, cam = s.cameras.main, k = cam.zoom * (c.width / s.game.canvas.width);
    const at = (X, Y) => { const q = v ? v.project(X, Y) : { x: (X - cam.worldView.x) * k, y: (Y - cam.worldView.y) * k }; return q && { x: q.x + c.left, y: q.y + c.top }; };
    const f = at(e.x, e.y), side = at(e.x + (Math.abs(e.x) > Math.abs(e.y) ? 70 : 42), e.y) /* side on, it is as long as it is drawn */, foot = at(e.x, e.y + 24), h = v && v.foeHead(i), hero = at(me.x, me.y);
    const covers = ['#hud > .row', '#target', '#actionbar'].flatMap((q) => [...document.querySelectorAll(q)]).filter((el) => el.getClientRects().length).map((el) => el.getBoundingClientRect());
    const hid = (X, Y) => X < 0 || Y < 0 || X > innerWidth || Y > innerHeight || covers.some((q) => X > q.left && X < q.right && Y > q.top && Y < q.bottom);
    let share = 1;
    if (f && side && foot) {
      const half = side.x - f.x, l = f.x - half, t = h ? h.y + c.top : f.y - half; let n = 0;
      for (let a = 0.5; a < 12; a++) for (let b = 0.5; b < 12; b++) if (hid(l + (2 * half * a) / 12, t + ((foot.y - t) * b) / 12)) n++;
      share = n / 144;
    }
    let mark = null;
    for (const el of document.querySelectorAll('.bellowsMark')) {
      if (el.hidden || !el.getClientRects().length) continue;
      const m = /translate\((-?[\d.]+)px, (-?[\d.]+)px\) rotate\((-?[\d.]+)deg\)/.exec(el.style.transform); if (!m) continue;
      const x = +m[1], y = +m[2], a = +m[3], tx = f ? f.x : hero.x + (e.x - me.x), ty = f ? f.y - 20 : hero.y + (e.y - me.y);
      let off = Math.abs(a - (Math.atan2(ty - y, tx - x) * 180) / Math.PI) % 360; if (off > 180) off = 360 - off;
      mark = { x: Math.round(x), y: Math.round(y), off: Math.round(off), clear: !hid(x, y) && x > 10 && x < innerWidth - 10 };
    }
    return { share, mark, ok: share <= 0.34 || (!!mark && mark.clear && mark.off <= 30), hero: hero && [Math.round(hero.x), Math.round(hero.y)], heroHid: !hero || hid(hero.x, hero.y - 15), at: f && [Math.round(f.x), Math.round(f.y)] };
  };
};

const place = async ([q, name]) => {
  const s = window.__ember.scene(), w = s.world, me = w.player, a = (q * Math.PI) / 2, e = w.enemies.find((o) => o.alive && o.kind === 'kilnBellows');
  const [r, b] = { middle: [0, 0], across: [200, a + Math.PI], before: [220, a - Math.PI / 2], beside: [290, a], beyond: [480, a] }[name];
  s.hud.clearBanner();
  w.kmHeat.safe = q; w.kmHeat.warn = 0; w.kmHeat.on = true;
  e.x = e.px = 380 * Math.cos(a); e.y = e.py = 380 * Math.sin(a); e.hp = e.maxHp;
  me.x = me.px = r * Math.cos(b); me.y = me.py = r * Math.sin(b); me.vx = me.vy = 0; me.hp = me.maxHp;
  // Each frame eases by a whole second here (a software GPU draws few of them), as tools/bossclear5zzo.cjs.
  if (!s.__quick) { s.__quick = true; for (const m of ['bossInView', 'heroBand']) { const f = s[m]; s[m] = (dt, px, py) => f.call(s, 1, px, py); } }
  let last = '', same = 0;
  for (let n = 0; n < 24 && same < 2; n++) { s.hudCover.at = -1; await new Promise((g) => requestAnimationFrame(g)); const now = [s.focusX, s.focusY, s.bandY].map((v) => v.toFixed(1)).join(); same = now === last ? same + 1 : 0; last = now; }
  return { ...window.__look(), focus: last, calls: s.hd2d?.stats?.().calls };
};

async function one(b, view, size, kind) {
  const res = [], ok = (c, m) => res.push([c, `(${view} ${size}) ${m}`]);
  const [W, H] = size.split('x').map(Number);
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: Number(process.env.DSF || 1), isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript((h) => localStorage.setItem('horders.hero.v1', h), SAVE);
  await ctx.addInitScript(install);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(500);
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 200000 });
  await page.evaluate(() => {
    const s = window.__ember.scene(); window.__old = s.world;
    s.scene.restart({ opts: { seed: 5, invulnerable: true, cls: 'emberwright', dungeon: 'kiln', tier: 9, route: ['kilnMother'] }, hud: s.hud, onEnd: () => {} });
    setInterval(() => { const w = s.world; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); }, 100);
  });
  await page.waitForFunction(() => { const s = window.__ember.scene(), w = s.world; if (w === window.__old) return false; const e = w.enemies[w.bossIndex]; if (!e?.alive || w.kmStage !== 1) return false; e.hp = e.maxHp * 0.59; s.autopilot = true; s.warp = 1; return true; }, null, { timeout: 90000, polling: 'raf' });
  if (kind === 'play') {
  // play: every frame of the stage from the first bellows until she falls out.
  const play = await page.evaluate(async () => {
    const s = window.__ember.scene(), w = s.world, L = { n: 0, bad: 0, hid: 0, share: 0 }, t0 = performance.now(); let first = -1;
    while (performance.now() - t0 < 45000 && w.kmStage < 3) {
      await new Promise((g) => requestAnimationFrame(g));
      const r = window.__look(); if (!r) { first = -1; continue; }
      if (first < 0) first = w.time;
      if (w.time - first < 0.6) continue; // the camera turns to a new bellows
      L.n++; L.share += r.share; if (!r.ok) L.bad++; if (r.heroHid) L.hid++;
      const e = w.enemies.find((o) => o.alive && o.kind === 'kilnBellows'); if (e.hp < e.maxHp * 0.5 && w.time - first < 5) e.hp = e.maxHp; // stands long enough to look at
    }
    return { ...L, stage: w.kmStage };
  });
  ok(play.n > 20 && play.bad / play.n <= 0.05, `play: neither in the open nor pointed at in ${((100 * play.bad) / play.n).toFixed(1)}% of ${play.n} frames (${((100 * play.share) / play.n).toFixed(0)}% of it hidden on average)`);
  ok(play.hid === 0, `play: your hero is never under the HUD (${play.hid})`);
  } else {
  // spots: into the kiln, the run held.
  await page.evaluate(() => { const s = window.__ember.scene(), w = s.world; s.autopilot = false; w.kmStage = 2; w.kmInKiln = true; const e = w.enemies[w.bossIndex]; e.stunT = 0; e.y = -480; e.x = 0; if (e.castId) w.cancelCast(w.bossIndex); w.telegraphs.forEach((t) => { t.alive = false; }); w.enemies.forEach((o) => { if (o.kind === 'kilnBellows') o.alive = false; }); w.spawn('kilnBellows', 380, 0); });
  await page.waitForFunction((t) => { const s = window.__ember.scene(), w = s.world; w.kmClock.kiln = 1; w.kmClock.heat = 9; if (w.time < t) return false; s.warp = 0; return true; }, (await page.evaluate(() => window.__ember.scene().world.time)) + 0.5, { polling: 'raf' });
  const rows = []; let bad = 0, open = 0, hid = 0, calls = 0;
  for (let q = 0; q < 4; q++) for (const name of ['middle', 'across', 'before', 'beside', 'beyond']) {
    const r = await page.evaluate(place, [q, name]);
    rows.push(`${['east', 'south', 'west', 'north'][q]} ${name}: ${r.ok ? 'ok ' : 'BAD'} ${Math.round(100 * r.share)}% hidden at ${r.at} hero ${r.hero} mark ${JSON.stringify(r.mark)} focus ${r.focus} calls ${r.calls}`);
    if (!r.ok) bad++; if (r.share <= 0.34) open++; if (r.heroHid) hid++; calls = Math.max(calls, r.calls || 0);
    if (name === 'middle' || name === 'beside' || !r.ok || (process.env.ALL && r.share > 0.34)) await page.screenshot({ path: path.join(out, `${view}-${size}-${q}-${name}.png`) });
  }
  fs.writeFileSync(path.join(out, `${view}-${size}.txt`), rows.join('\n') + '\n');
  ok(bad === 0, `spots: in the open or pointed at in ${20 - bad} of 20 (in the open in ${open})`);
  ok(hid === 0, `spots: your hero is never under the HUD (${hid})`);
  if (view === '3d') console.log(`      (${view} ${size}) most draw calls ${calls}`);
  }
  ok(!errs.length, `${kind}: no page error ${errs.join(' | ')}`);
  await ctx.close();
  return res;
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const all = (await Promise.all(VIEWS.flatMap((v) => SIZES.flatMap((z) => KINDS.map((k) => one(b, v, z, k).catch((e) => [[false, `(${v} ${z}) ${k}: ${e.message.split('\n')[0]}`]])))))).flat();
  await b.close(); srv.close();
  for (const [c, m] of all) console.log(c ? 'ok  ' : 'FAIL', m);
  const n = all.filter(([c]) => !c).length; console.log(n ? `${n} FAILED` : 'ALL PASS'); process.exitCode = n ? 1 : 0;
})();
