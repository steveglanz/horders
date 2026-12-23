// Batch 17 step 11l: swallowed by Uncle Glut, one order and no button that looks ready. In the real build at 430x932 and
// 320x568 with Large text, 2D and 3D, he swallows your hero for real, twice, then a friend:
//   first    left alone: only "Wait" is said, in the banner and then the chip, whole on screen
//   busy     Gorge being cast, the phase 3 banner and another warning come up while you are inside: still only "Wait"
//   both     every button dimmed, none lit; no "tap Quench!"; a tap says why; out again, the buttons and words are back at once
//   friend   a friend inside: "Break the Craw", your buttons as ever
// Usage: npm run build && node tools/swallowed17s11l.cjs [outDir]   (DIST=<dir> VIEWS=2d,3d SIZES=430x932,320x568)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/swallowed17s11l'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const VIEWS = (process.env.VIEWS || '2d,3d').split(','), SIZES = (process.env.SIZES || '430x932,320x568').split(',');
const SAVE = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

const HELP = () => {
  const T = window.__t = { drawn: [], next: [] };
  T.frames = (n) => new Promise((res) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : res()); f(); });
  const ft = CanvasRenderingContext2D.prototype.fillText; // 3D: what the overlay writes
  CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { if (T.log && this.canvas.isConnected) T.drawn.push(s); return ft.call(this, s, ...a); };
  /** Everything on screen now that tells you something about the swallow or gives an order, and how the buttons look. */
  T.look = async (v3) => {
    const s = window.__ember.scene(), w = s.world;
    T.drawn = []; T.log = true; await T.frames(1); T.log = false;
    const floats = (v3 ? T.drawn : s.floats.filter((f) => f.life > 0).map((f) => f.txt.text)).filter((t) => /[a-z]{3}/i.test(t) && /Craw$|Swallow|Hold|Wait/.test(t) && t !== 'Craw');
    const ban = document.getElementById('banner'), up = ban.classList.contains('show') && !ban.classList.contains('hush');
    const words = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
    const whole = (e) => { const q = words(e), b = e.getBoundingClientRect(); return q.left >= -0.5 && q.right <= innerWidth + 0.5 && q.right <= b.right + 1 && q.bottom <= b.bottom + 1; };
    const chips = [...document.querySelectorAll('#buffs .buff')], ord = chips.filter((c) => c.classList.contains('debuff'));
    const bs = [...document.querySelectorAll('#abilities .ab')].filter((b) => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden');
    const cast = document.getElementById('tCast');
    return {
      in: (w.player.swallowT ?? 0) > 0, phase: w.phase, floats, banner: up ? ban.innerText.replace(/\s+/g, ' ').trim() : '', order: ord.map((c) => c.textContent).join(' + '),
      ready: chips.some((c) => /ready$/.test(c.textContent)), cut: (up && !whole(document.getElementById('bannerSub'))) || ord.some((c) => !whole(c)),
      dim: bs.filter((b) => /brightness\(0\.5\)/.test(getComputedStyle(b).filter)).length, hot: bs.filter((b) => b.classList.contains('hot')).length, buttons: bs.length,
      cast: cast.hidden ? '' : document.getElementById('tCastName').textContent,
    };
  };
};

async function one(b, view, size) {
  const res = [], ok = (c, m) => res.push([!!c, `(${view} ${size}) ${m}`]);
  const [W, H] = size.split('x').map(Number), v3 = view === '3d';
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([h, large]) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify(large ? { text: 'large' } : {})); }, [SAVE, W < 400]);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const shot = (n) => page.screenshot({ path: path.join(out, `${view}-${size}-${n}.png`) });
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${v3 ? 1 : 0}&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(500);
  await page.evaluate(HELP);
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 90000 });
  await page.evaluate(() => {
    const s = window.__ember.scene(); window.__old = s.world;
    s.scene.restart({ opts: { seed: 5, invulnerable: true, cls: 'emberwright', dungeon: 'hoard', tier: 12, route: ['vorhulm'], fillBots: 3, party: [{ cls: 'bulwark', name: 'Bulwark (bot)' }, { cls: 'lumen', name: 'Lumen (bot)' }, { cls: 'duskblade', name: 'Cutwick (bot)' }] }, hud: s.hud, onEnd: () => {} });
  });
  await page.waitForFunction(() => window.__ember.scene().world !== window.__old, null, { timeout: 30000 });
  await runStarted(page, { ticks: 3 });
  await page.waitForFunction(() => { const w = window.__ember.scene().world; return w.phase === 'fight' && w.enemies[w.bossIndex]?.alive; }, null, { timeout: 60000 });
  if (v3) await page.waitForFunction(() => window.__ember.look3d(), null, { timeout: 90000 });
  // His own clocks held; the Craw stands until the check breaks it. What the check asks for happens inside a step, so its events are the step's.
  await page.evaluate(() => {
    const s = window.__ember.scene(), w = s.world, T = window.__t, step = w.step.bind(w);
    s.hud.clearBanner();
    w.step = (...a) => {
      const e = w.enemies[w.bossIndex]; e.hp = e.maxHp * 0.5; w.gorgeT = w.swallowT = w.spillT = 99; w.player.pendingLevels = 0; w.player.xp = 0; w.player.heat = 60; // enough Heat, not white-hot
      w.heroes.forEach((h, j) => { if (j) h.player.cds[3] = 9; }); // no friend Quenches it before you see it
      const c = w.enemies[w.crawIndex]; if (c?.alive) c.hp = c.maxHp;
      if (w.player.swallowT > 0) w.player.swallowT = Math.max(2, w.player.swallowT); // a slow machine must not see it run out
      const r = step(...a); while (T.next.length) T.next.shift()(w); return r;
    };
  });
  const until = (f) => page.waitForFunction(f, null, { timeout: 20000, polling: 'raf' });
  const gulp = (k) => page.evaluate((k) => { window.__t.next.push((w) => { w.heroes.forEach((h, j) => { h.damageDealt = j === k ? 1e9 : 1; }); w.damageDealt = k ? 1 : 1e9; w.swallow(w.bossIndex); }); }, k);
  const inside = () => until(() => (window.__ember.scene().world.player.swallowT ?? 0) > 0);
  const free = () => page.evaluate(() => { window.__t.next.push((w) => w.crawBroken()); });
  const look = () => page.evaluate((v) => window.__t.look(v), v3);
  const watch = async (ms) => { const rows = []; for (const t0 = Date.now(); Date.now() - t0 < ms;) { const q = await look(); if (!q.in) break; rows.push(q); await page.waitForTimeout(80); } return rows; };
  const WAIT = /^Swallowed!? ?(\d+s: wait for your party|Wait: your party is breaking you out)$/;
  /** One line, and it says to wait. */
  const bad = (q) => [
    [q.banner, q.order, ...q.floats].filter(Boolean).length > 1 && 'two lines', ![q.banner, q.order, ...q.floats].filter(Boolean).every((t) => WAIT.test(t)) && 'another order',
    q.cut && 'cut', q.dim !== q.buttons && 'lit buttons', q.hot && 'a hot button', q.ready && 'a "ready" chip', /tap|press/.test(q.cast) && 'tap Quench'].filter(Boolean);
  const judge = (name, rows, more, note = '') => { const w = rows.filter((q) => bad(q).length), mute = rows.filter((q) => !q.banner && !q.order).length; ok(rows.length > 5 && !w.length && mute < 2 && more, `${name}: ${w.length} of ${rows.length} looks wrong${w.length ? ` ${[...new Set(w.flatMap(bad))].join(', ')} ${JSON.stringify(w[0])}` : ''}, ${mute} silent (one HUD tick may pass between banner and chip) ${note}`); };
  try {
    await gulp(0); await inside(); await page.waitForTimeout(250);
    await shot('first');
    const a = await watch(6000); await shot('first-chip');
    judge('first', a, a.some((q) => q.banner) && a.some((q) => q.order), 'banner, then chip');
    await free(); await until(() => !(window.__ember.scene().world.player.swallowT > 0)); await page.waitForTimeout(250);
    const o = await look(); await shot('out');
    ok(!o.dim && !WAIT.test(o.banner) && !WAIT.test(o.order) && !/Swallow/.test(o.banner), `out: buttons and words back at once ${JSON.stringify(o)}`);

    await page.waitForTimeout(1600);
    await gulp(0); await inside();
    await page.evaluate(() => {
      const w = window.__ember.scene().world;
      window.__t.next.push(() => Object.assign(w.enemies[w.bossIndex], { castId: 'coalGorge', castName: 'Gorge', castT: 0, castDur: 6, interruptible: true })); // over a Chomp too
    });
    await page.waitForTimeout(500);
    await page.evaluate(() => { const s = window.__ember.scene(), w = s.world; s.handleEvents([{ type: 'phase', index: w.bossIndex, phase: 3 }]); });
    const c1 = await watch(900);
    await page.evaluate(() => { const s = window.__ember.scene(); s.hud.warn('Spat Coals!', 'Step off your red mark, away from allies'); });
    const c2 = await watch(900);
    const btn = await page.locator('#abilities .ab').first().boundingBox();
    await page.touchscreen.tap(btn.x + btn.width / 2, btn.y + btn.height / 2); await page.waitForTimeout(200);
    const note = await page.evaluate(() => { const n = document.querySelector('.abnote'), q = n?.getBoundingClientRect(); return n && { s: n.textContent, on: q.left >= 0 && q.right <= innerWidth }; });
    await shot('busy');
    judge('busy', [...c1, ...c2], c1.some((q) => /Gorge/.test(q.cast)), `Gorge seen ${c1.some((q) => /Gorge/.test(q.cast))}`);
    ok(note?.s === 'Swallowed: wait' && note.on, `a tap says why ${JSON.stringify(note)}`);
    await free(); await until(() => !(window.__ember.scene().world.player.swallowT > 0)); await page.waitForTimeout(3800);

    await gulp(3); await until(() => window.__ember.scene().world.heroes.some((h) => (h.player.swallowT ?? 0) > 0)); await page.waitForTimeout(250);
    const f = await look(); await shot('friend');
    ok(/Break the Craw/.test(f.banner || f.order) && !f.dim && !f.cut && !/Wait/i.test(f.banner + f.order), `friend: you are told to break the Craw, buttons lit ${JSON.stringify(f)}`);
    await free(); await until(() => !window.__ember.scene().world.heroes.some((h) => (h.player.swallowT ?? 0) > 0)); await page.waitForTimeout(250);
    const g = await look();
    ok(!/Break the Craw/.test(g.banner + g.order), `friend out: the order goes with the Craw ${JSON.stringify([g.banner, g.order])}`);
  } catch (e) { await shot('error'); ok(false, e.message.split('\n').slice(0, 2).join(' ')); }
  ok(!errs.length, `no page errors ${errs.slice(0, 2).join(' | ')}`);
  await ctx.close();
  return res;
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let fail = 0;
  for (const v of VIEWS) for (const s of SIZES) for (const [c, m] of await one(b, v, s).catch((e) => [[false, `(${v} ${s}) ${e.message.split('\n')[0]}`]])) { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fail++; }
  console.log(fail ? `${fail} FAILED` : 'ALL PASS');
  await b.close(); srv.close(); process.exit(fail ? 1 : 0);
})();
