// Batch 16 step 5zzo (5zzl panel, 3 of 8: the boss, the Crock and a "Stand here" circle each sat under the action bar or
// the top bars). In the real build, 2D and 3D, at 430x932 and 320x568: a boss or an elite is stood at 8 bearings and a
// few distances round your hero, the camera settles, and the share of its body under the HUD is measured.
//   boss    the Kiln Mother, alone with you       crock   a Crock (elite) in a room fight
//   circle  a gold "Stand here" circle round the boss's room, 170 away (TOGETHER / QUEEN_FURY ring distance)
//   fight   (2D) 25 s of a real party boss, played by the autopilot: how often he is over a third covered
//   hud     the resource words clear of their bar (calm and Overheat), no Omens chip in a fight (and back after it), and
//           a warning that names the cast on the cast bar says only what to do
// Usage: npm run build && node tools/bossclear5zzo.cjs [outDir]   (DIST=<dir>  VIEWS=2d,3d  SIZES=430x932,320x568  KINDS=...)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/bossclear5zzo'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const VIEWS = (process.env.VIEWS || '2d,3d').split(','), SIZES = (process.env.SIZES || '430x932,320x568').split(',');
const KINDS = (process.env.KINDS || 'boss,crock,circle,hud,fight').split(',');
const SAVE = fs.readFileSync(path.resolve('tools/heroes/hero-t8.json'), 'utf8');
/**
 * Worst share of a body the HUD may cover, by size. A 320x568 phone has ~180 px between its bars, less than your hero's
 * room and a boss a cast away need together, so there one straight above you (225 to 315 deg) may still go part under the
 * foe frame: your hero comes first. On its side (568x320, not in the default SIZES) only your hero is checked.
 */
const MAX = { '430x932': 0.1, '320x568': 0.1, '568x320': 1 }, MAX_UP = { '430x932': 0.1, '320x568': 0.7, '568x320': 1 };
const DIST_OUT = [110, 220];
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);

/** In the page: put the thing at (dist, bearing), let the camera settle, and say how much of it the HUD covers. */
const place = async ([kind, d, deg]) => {
  const s = window.__ember.scene(), w = s.world, me = w.player;
  const x0 = window.__x0 ??= me.x, y0 = window.__y0 ??= me.y;
  const frames = (n) => new Promise((res) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : res()); f(); });
  me.x = me.px = x0; me.y = me.py = y0;
  const a = deg * Math.PI / 180, x = x0 + d * Math.cos(a), y = y0 + d * Math.sin(a);
  const key = kind === 'crock' ? 'cinderBrute' : 'kilnMother';
  let i = w.enemies.findIndex((e) => e.alive && e.kind === key);
  if (i < 0) i = w.spawn(key, x, y);
  const e = w.enemies[i];
  w.telegraphs.forEach((t) => { t.alive = false; });
  s.hud.clearBanner();
  let R = 0;
  const hold = () => {
    // Everyone else stands far off: killed, the room would count as cleared and the fight would be over.
    w.enemies.forEach((q, k) => { if (k !== i && q.alive) { q.x = q.px = x0 + 3000; q.stunT = 9; q.hp = q.maxHp; } });
    me.x = me.px = x0; me.y = me.py = y0; me.vx = me.vy = 0; me.hp = me.maxHp;
    const [ex, ey] = kind === 'circle' ? [x0, y0 - 60] : [x, y];
    e.x = e.px = ex; e.y = e.py = ey; e.stunT = 9; e.hp = e.maxHp; e.castId = ''; e.spawnedAt = Math.min(e.spawnedAt, w.time - 9);
    if (kind === 'circle') { const t = w.telegraphs.find((q) => q.alive && q.kind === 'soak'); if (t) t.t = 0.2; else w.addTelegraph('circle', x, y, 70, 0, 0, 9, 0, 'soak', -2); R = 70; }
  };
  clearInterval(window.__hold); window.__hold = setInterval(hold, 8); hold();
  // The slide is eased by scene time and a software GPU draws few 3D frames, so each frame eases by a whole second here.
  if (!s.__quick) { s.__quick = true; for (const m of ['bossInView', 'heroBand']) { const f = s[m]; s[m] = (dt, px, py) => f.call(s, 1, px, py); } }
  // (The camera's own spot too: a game tick that moves the pinned hero shows for one frame as a camera far off.)
  let last = '', same = 0;
  for (let n = 0; n < 24 && same < 2; n++) { hold(); s.hudCover.at = -1; await frames(1); const wv = s.cameras.main.worldView, now = [s.focusX, s.focusY, s.bandY, wv.x / 4, wv.y / 4].map((v) => v.toFixed(1)).join(); same = now === last ? same + 1 : 0; last = now; }
  const c = s.game.canvas.getBoundingClientRect(), v = s.hd2d, cam = s.cameras.main, k = cam.zoom * (c.width / s.game.canvas.width);
  const at = (X, Y) => { const q = v ? v.project(X, Y) : { x: (X - cam.worldView.x) * k, y: (Y - cam.worldView.y) * k }; return { x: q.x + c.left, y: q.y + c.top }; };
  let box;
  if (kind === 'circle') { const p = at(x, y), t = at(x, y - R), b = at(x, y + R), l = at(x - R, y); box = { l: l.x, r: 2 * p.x - l.x, t: t.y, b: b.y }; }
  else {
    const f = at(x, y), r = e.def.radius * 1.3, side = at(x + r, y), foot = at(x, y + r * 0.6), h = v && v.foeHead(i);
    const spr = s.enemySprites?.[i];
    box = { l: 2 * f.x - side.x, r: side.x, t: h ? h.y + c.top : f.y - (side.x - f.x) * 1.5, b: foot.y, spr: !!spr };
  }
  const covers = ['#hud > .row', '#target', '#actionbar', '#fxRow > *'].flatMap((q) => [...document.querySelectorAll(q)]).filter((el) => el.getClientRects().length).map((el) => el.getBoundingClientRect()).concat([{ left: -9e3, right: 9e3, top: -9e3, bottom: 0 }, { left: -9e3, right: 9e3, top: innerHeight, bottom: 9e3 }, { left: -9e3, right: 0, top: -9e3, bottom: 9e3 }, { left: innerWidth, right: 9e3, top: -9e3, bottom: 9e3 }]);
  let hit = 0, all = 0;
  for (let i1 = 0.5; i1 < 20; i1++) for (let j = 0.5; j < 20; j++) { const X = box.l + (box.r - box.l) * i1 / 20, Y = box.t + (box.b - box.t) * j / 20; all++; if (covers.some((q) => X > q.left && X < q.right && Y > q.top && Y < q.bottom)) hit++; }
  const me2 = at(me.x, me.y);
  const bar = document.getElementById('actionbar').getBoundingClientRect(), tb = document.getElementById('target').getBoundingClientRect();
  return { share: hit / all, box: [box.l, box.t, box.r, box.b].map(Math.round), hero: [Math.round(me2.x), Math.round(me2.y)], heroHid: covers.some((q) => me2.x > q.left && me2.x < q.right && me2.y - 20 > q.top && me2.y - 20 < q.bottom), bar: [Math.round(bar.left), Math.round(bar.top)], hud: Math.round(tb.bottom), focus: last, phase: w.phase };
};

async function one(b, view, size) {
  const res = [], ok = (c, m) => res.push([c, `(${view} ${size}) ${m}`]);
  const [W, H] = size.split('x').map(Number);
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: view === '3d' ? 1 : 2, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript((h) => localStorage.setItem('horders.hero.v1', h), SAVE);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(500);
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 200000 });
  for (const kind of KINDS) {
    if (kind === 'fight' && view === '3d') continue; // a software GPU draws too few frames to say
    const opts = kind === 'crock' ? { route: ['cinderBrute', 'kilnMother'] } : kind === 'fight' ? { cls: 'emberwright', dungeon: 'ashvents', tier: 9, route: ['ysmeret'], fillBots: 3, party: [{ cls: 'bulwark', name: 'Bulwark (bot)' }, { cls: 'lumen', name: 'Lumen (bot)' }, { cls: 'duskblade', name: 'Cutwick (bot)' }] } : { route: ['kilnMother'] };
    await page.evaluate(([o, k]) => {
      clearInterval(window.__hold); window.__x0 = window.__y0 = undefined;
      const s = window.__ember.scene();
      window.__old = s.world; // the restart lands a frame later: don't take the last fight for this one
      s.scene.restart({ opts: { seed: 5, invulnerable: true, cls: 'emberwright', dungeon: 'kiln', tier: 9, omens: ['quickened', 'volatileGround', 'twiceFired'], ...(k === 'crock' ? { halls: true } : o) }, hud: s.hud, onEnd: () => {} });
      clearInterval(window.__pick); window.__pick = setInterval(() => { const w = s.world; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); }, 100);
      s.autopilot = k === 'crock' || k === 'fight';
    }, [opts, kind]);
    const up = await page.waitForFunction(() => { const w = window.__ember.scene().world; if (w === window.__old || w.phase !== 'fight' || w.time <= 1) return false; window.__ember.scene().autopilot = false; return true; }, null, { timeout: 90000, polling: 'raf' }).then(() => true, () => false);
    if (!up) { ok(false, `${kind}: a fight started`); continue; }
    // (The autopilot walked to the fight; it stops in the frame the fight starts, before it can win it.)
    if (kind === 'hud') await page.waitForFunction(() => { const w = window.__ember.scene().world; return w.enemies[w.bossIndex]?.alive; }, null, { timeout: 60000 });
    if (kind === 'hud') { await hudCheck(page, ok, `${view}-${size}`); continue; }
    if (kind === 'fight') { await fightCheck(page, ok); continue; }
    let worst = { share: -1 }, up1 = { share: 0 }, hid = 0, n = 0; const rows = [];
    for (const d of kind === 'circle' ? [170] : DIST_OUT) for (let deg = 0; deg < 360; deg += 45) {
      const r = await page.evaluate(place, [kind, d, deg]); n++;
      rows.push(`${d}@${deg}: ${Math.round(100 * r.share)}% box ${r.box} hero ${r.hero} bar ${r.bar} hud ${r.hud} focus ${r.focus}`);
      if (r.phase !== 'fight') ok(false, `${kind}: the fight was over at ${d}@${deg}, so this spot says nothing`);
      if (r.heroHid) hid++;
      if (deg >= 225 && deg <= 315) { if (r.share > up1.share) up1 = { ...r, d, deg }; } else if (r.share > worst.share) worst = { ...r, d, deg };
    }
    fs.writeFileSync(path.join(out, `${view}-${size}-${kind}.txt`), rows.join('\n') + '\n');
    await page.evaluate(place, [kind, worst.d, worst.deg]);
    await page.screenshot({ path: path.join(out, `${view}-${size}-${kind}.png`) });
    // The spot the testers hit, the same on every build: straight below, a cast away.
    await page.evaluate(place, [kind, 170, 60]);
    await page.screenshot({ path: path.join(out, `${view}-${size}-${kind}-below.png`) });
    ok(worst.share <= MAX[size], `${kind}: at most ${Math.round(100 * worst.share)}% of it under the HUD in ${n} spots (worst ${worst.d} away at ${worst.deg} deg; allowed ${100 * MAX[size]}%)`);
    ok(up1.share <= MAX_UP[size], `${kind}: at most ${Math.round(100 * up1.share)}% above you (allowed ${100 * MAX_UP[size]}%)`);
    ok(hid === 0, `${kind}: your hero is never under the HUD (${hid})`);
  }
  ok(!errs.length, `no page error ${errs.join(' | ')}`);
  await ctx.close();
  return res;
}

async function fightCheck(page, ok) {
  const innerH = page.viewportSize().height;
  const r = await page.evaluate(async () => {
    const s = window.__ember.scene(), w = s.world; s.autopilot = true;
    if (s.__quick) { delete s.bossInView; delete s.heroBand; s.__quick = false; } // the game's own easing
    const L = { n: 0, bad: 0, move: 0, cov: 0 }; let last, t0 = w.time; const wall = performance.now();
    while (w.time - t0 < 25 && performance.now() - wall < 45000) {
      await new Promise((q) => requestAnimationFrame(q));
      const e = w.enemies[w.bossIndex], p = w.player; if (!e?.alive || w.phase !== 'fight' || w.state !== 'running') continue;
      const c = s.game.canvas.getBoundingClientRect(), cam = s.cameras.main, k = cam.zoom * (c.width / s.game.canvas.width);
      const o = [s.focusX * k, (s.focusY + s.bandY) * k]; if (last) L.move += Math.hypot(o[0] - last[0], o[1] - last[1]); last = o;
      if (Math.hypot(e.x - p.x, e.y - p.y) > 340) continue;
      const x = (e.x - cam.worldView.x) * k + c.left, y = (e.y - cam.worldView.y) * k + c.top, r = e.def.radius * 1.3 * k;
      const rs = ['#hud > .row', '#target', '#actionbar'].map((q) => document.querySelector(q)).filter((q) => q.getClientRects().length).map((q) => q.getBoundingClientRect());
      let hit = 0; for (let i = -0.9; i < 1; i += 0.2) for (let j = -0.9; j < 1; j += 0.2) { const X = x + i * r, Y = y + j * r; if (X < 0 || Y < 0 || X > innerWidth || Y > innerHeight || rs.some((q) => X > q.left && X < q.right && Y > q.top && Y < q.bottom)) hit++; }
      L.n++; L.cov += hit / 100; if (hit > 33) L.bad++;
    }
    return { ...L, secs: w.time - t0 };
  });
  ok(r.n > 100 && r.bad / r.n <= (innerH < 700 ? 0.25 : 0.05), `a real party boss: over a third covered in ${(100 * r.bad / r.n).toFixed(1)}% of ${r.n} frames, ${(100 * r.cov / r.n).toFixed(1)}% covered on average; camera slides ${(r.move / r.secs).toFixed(0)} px a second (${r.secs.toFixed(0)} s)`);
}

async function hudCheck(page, ok, tag) {
  const label = (heat) => page.evaluate(async (heat) => {
    const s = window.__ember.scene(), w = s.world; const t0 = performance.now();
    while (performance.now() - t0 < 500) { w.player.heat = heat; await new Promise((r) => requestAnimationFrame(r)); }
    const t = document.querySelector('#heatText > span'), r = document.createRange(); r.selectNodeContents(t);
    const a = r.getBoundingClientRect(), h = document.getElementById('heat').getBoundingClientRect(), bar = document.getElementById('actionbar').getBoundingClientRect();
    const ring = document.getElementById('heat').classList.contains('over') ? 3 : 1;
    return { gap: h.top - ring - a.bottom, cut: t.scrollWidth - t.clientWidth, inBar: a.top - bar.top, text: t.textContent };
  }, heat);
  for (const [name, heat] of [['calm', 40], ['Overheat', 95]]) {
    const l = await label(heat);
    if (heat > 80) await page.screenshot({ path: `${out}/${tag}-heat.png` });
    ok(l.gap >= -1.5, `"${l.text}" (${name}) clear of its bar's frame: ${l.gap.toFixed(1)} px`);
    ok(l.inBar >= -1, `the words count as part of the action bar (${l.inBar.toFixed(1)} px)`);
  }
  const chips = () => page.evaluate(() => { const c = document.getElementById('omenChips'); return { n: c.childElementCount, up: c.getClientRects().length > 0 }; });
  const f = await chips();
  ok(f.n > 0 && !f.up, `no Omens chip in a fight (${JSON.stringify(f)})`);
  const cast = await page.evaluate(async () => {
    const s = window.__ember.scene(), w = s.world, e = w.enemies[w.bossIndex];
    s.hud.clearBanner();
    if (!e) return {}; e.stunT = 0; e.castId = 'scatterEmbers'; e.castName = 'Scatter Embers'; e.castDur = 9; e.castT = 0.1;
    s.hud.warn('Scatter Embers!', 'Spread out: keep your ring off everyone else');
    const t0 = performance.now(); while (performance.now() - t0 < 400) { e.castId = 'scatterEmbers'; e.castName = 'Scatter Embers'; e.castDur = 9; e.castT = 1; await new Promise((r) => requestAnimationFrame(r)); }
    const seen = (el) => el.getClientRects().length > 0;
    return { bar: seen(document.getElementById('tCast')) && document.getElementById('tCastName').textContent, title: seen(document.getElementById('bannerTitle')), sub: seen(document.getElementById('bannerSub')) && document.getElementById('bannerSub').textContent };
  });
  await page.screenshot({ path: `${out}/${tag}-cast.png` });
  ok(cast.bar === 'Scatter Embers' && !cast.title && /Spread out/.test(cast.sub || ''), `the warning leaves the cast's name to the cast bar ${JSON.stringify(cast)}`);
  const back = await page.evaluate(async () => { const s = window.__ember.scene(), w = s.world, was = w.phase; w.phase = 'intro'; w.phaseT = 9; const t0 = performance.now(); while (performance.now() - t0 < 400) { w.phase = 'intro'; w.phaseT = 9; await new Promise((r) => requestAnimationFrame(r)); } const up = document.getElementById('omenChips').getClientRects().length > 0; w.phase = was; return up; });
  ok(back, 'the Omens chip is back between fights');
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let bad = 0;
  const jobs = VIEWS.flatMap((v) => SIZES.map((s) => [v, s]));
  await Promise.all([0, 1].map(async () => {
    for (let j = jobs.shift(); j; j = jobs.shift()) {
      const r = await one(b, ...j).catch((e) => [[false, `(${j.join(' ')}) ${e.message.split('\n')[0]}`]]);
      for (const [c, m] of r) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
    }
  }));
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
