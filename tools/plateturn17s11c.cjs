// Batch 17 step 11c: Cousin Stamp's plate says whose turn it is. In the real build at 320x568 with Large text and 430x932, in 2D
// and 3D, a plate is held at 16 bearings and 3 distances round your hero, on your turn, on a friend's and while you're Pressed,
// with the "Cracked!" banner up on every other spot. Each time:
//   the words by the plate say whose turn it is, whole on screen, clear of the foe frame, party list, buttons and banner;
//   a plate whose middle is off screen or behind one of those has an arrow, clear of them too.
// Usage: npm run build && node tools/plateturn17s11c.cjs [outDir]   (DIST=<dir> VIEWS=2d,3d SIZES=430x932,320x568)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/plateturn17s11c'); fs.mkdirSync(out, { recursive: true });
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
  const T = window.__t = { words: [] }, RE = /turn|Stand here|Stay out|One hero here/;
  T.frames = (n) => new Promise((res) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : res()); f(); });
  const ft = CanvasRenderingContext2D.prototype.fillText; // 3D: what the overlay writes
  CanvasRenderingContext2D.prototype.fillText = function (s, x, y, ...a) {
    if (T.log && this.canvas.className === 'hd2d-edge' && RE.test(s)) { const c = this.canvas.getBoundingClientRect(), w = this.measureText(s).width / 2, h = parseFloat(/([\d.]+)px/.exec(this.font)[1]), t = this.textBaseline === 'bottom' ? y - h : this.textBaseline === 'top' ? y : y - h / 2; T.words.push({ s, l: c.left + x - w, r: c.left + x + w, t: c.top + t, b: c.top + t + h }); }
    return ft.call(this, s, x, y, ...a);
  };
  T.box = (e) => { if (!e || !e.getClientRects().length) return null; const q = e.getBoundingClientRect(); return q.width && q.height ? { l: q.left, r: q.right, t: q.top, b: q.bottom } : null; };
  T.over = (a, b) => !!a && !!b && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2;
  /** Hold the plate `d` away at `deg`, `who`: 0 yours, 1 a friend's, 2 a friend's while you're Pressed. */
  T.put = async (d, deg, who, banner) => {
    const s = window.__ember.scene(), w = s.world, me = w.player, a = deg * Math.PI / 180;
    s.__at ??= [me.x, me.y]; const [X, Y] = s.__at;
    const boss = w.enemies[w.bossIndex];
    const hold = () => {
      me.x = me.px = X; me.y = me.py = Y; me.vx = me.vy = 0; me.hp = me.maxHp; me.pressedT = who === 2 ? 9 : 0;
      boss.x = boss.px = X + 60; boss.y = boss.py = Y - 90; boss.hp = boss.maxHp; boss.stunT = 9; w.downT = w.rivetT = w.stampT = 99;
      let t = w.telegraphs.find((q) => q.alive && q.owner === -3);
      for (const q of w.telegraphs) if (q !== t) q.alive = false;
      if (!t) t = w.addTelegraph('circle', 0, 0, 70, 0, 0, 5, 0, 'soak', -3);
      t.x = X + Math.cos(a) * d; t.y = Y + Math.sin(a) * d; t.t = 2; t.turn = who ? 3 : 0;
    };
    clearInterval(window.__hold); window.__hold = setInterval(hold, 8); hold();
    if (!s.__q) { s.__q = true; for (const m of ['bossInView', 'heroBand']) { const f = s[m]; s[m] = (dt, x, y) => f.call(s, 1, x, y); } }
    s.hud.clearBanner(); if (banner) s.hud.warn('Cracked! Hit him now', 'Double damage for 2 s, then his Fury: Through Stamp');
    let last = '', same = 0;
    for (let n = 0; n < 24 && same < 2; n++) { hold(); s.hudCover.at = -1; await T.frames(1); const v = s.cameras.main.worldView, now = [s.focusX, s.focusY, s.bandY, v.x / 4, v.y / 4].map((q) => q.toFixed(1)).join(); same = now === last ? same + 1 : 0; last = now; }
    for (let n = 0; n < 4; n++) { hold(); s.hudCover.at = -1; await T.frames(1); } // the order chip comes up a tick later and moves the foe frame
    hold(); s.hudCover.at = -1; T.words = []; T.log = true; await T.frames(2); T.log = false;
    const c = s.game.canvas.getBoundingClientRect(), v = s.cameras.main.worldView, z = c.width / v.width, st = s.soakText;
    const at = (x, y) => { const q = s.hd2d ? s.hd2d.project(x, y) : { x: (x - v.x) * z, y: (y - v.y) * z }; return q && { x: q.x + c.left, y: q.y + c.top }; };
    let word = T.words.at(-1);
    if (!s.hd2d && st.visible) { const q = st.getBounds(); word = { s: st.text, l: (q.left - v.x) * z + c.left, r: (q.right - v.x) * z + c.left, t: (q.top - v.y) * z + c.top, b: (q.bottom - v.y) * z + c.top }; }
    const hud = { top: T.box(document.querySelector('#hud > .row')), frame: T.box(document.getElementById('target')), party: T.box(document.getElementById('party')), bar: T.box(document.getElementById('actionbar')) };
    const bn = document.getElementById('banner'); if (bn.classList.contains('show') && !bn.classList.contains('hush')) hud.banner = T.box(bn);
    const p = at(X + Math.cos(a) * d, Y + Math.sin(a) * d);
    const under = !p || p.x < 0 || p.x > innerWidth || p.y < 0 || p.y > innerHeight ? 'off screen' : Object.keys(hud).find((k) => k !== 'banner' && !(k === 'party' && document.getElementById('party').classList.contains('under')) && hud[k] && p.x > hud[k].l && p.x < hud[k].r && p.y > hud[k].t && p.y < hud[k].b) || '';
    const pa = s.plateCall?.arrow, q = pa && (s.hd2d ? { x: pa.x + c.left, y: pa.y + c.top } : at(pa.x, pa.y));
    const arrow = q && { l: q.x - 18, r: q.x + 18, t: q.y - 18, b: q.y + 18 };
    const bad = [], hit = (b) => Object.keys(hud).filter((k) => T.over(b, hud[k])), off = (b) => b.l < -1 || b.r > innerWidth + 1 || b.t < -1 || b.b > innerHeight + 1;
    if (!word) bad.push('no words'); else {
      if (!(who ? /^Cutwick's turn \d/ : /^Your turn! \d/).test(word.s)) bad.push(`says "${word.s}"`);
      if (off(word)) bad.push('words cut'); if (hit(word).length) bad.push(`words under ${hit(word)}`);
    }
    if (under && !arrow) bad.push(`plate ${under}, no arrow`);
    if (arrow && (off(arrow) || hit(arrow).length)) bad.push(`arrow under ${off(arrow) ? 'the edge' : hit(arrow)}`);
    return { under, bad, phase: w.phase, banner: !!hud.banner, say: word?.s, word: word && [word.l, word.t, word.r, word.b].map(Math.round), plate: p && [p.x, p.y].map(Math.round) };
  };
};

async function one(b, view, size) {
  const res = [], ok = (c, m) => res.push([!!c, `(${view} ${size}) ${m}`]);
  const [W, H] = size.split('x').map(Number), tag = `${view}-${size}`;
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([h, large]) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify(large ? { text: 'large' } : {})); }, [SAVE, W < 400]);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(500);
  await page.evaluate(HELP);
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 90000 });
  await page.evaluate(() => {
    const s = window.__ember.scene(); window.__old = s.world;
    s.scene.restart({ opts: { seed: 5, invulnerable: true, cls: 'emberwright', dungeon: 'pressworks', tier: 10, route: ['oskel'], fillBots: 3, party: [{ cls: 'bulwark', name: 'Bulwark (bot)' }, { cls: 'lumen', name: 'Lumen (bot)' }, { cls: 'duskblade', name: 'Cutwick (bot)' }] }, hud: s.hud, onEnd: () => {} });
  });
  await page.waitForFunction(() => window.__ember.scene().world !== window.__old, null, { timeout: 30000 });
  await runStarted(page, { ticks: 3 });
  await page.waitForFunction(() => { const w = window.__ember.scene().world; return w.phase === 'fight' && w.enemies[w.bossIndex]?.alive; }, null, { timeout: 60000 });
  const rows = [], shots = {};
  let k = 0;
  for (const d of [110, 250, 430]) for (let deg = 0; deg < 360; deg += 22.5) {
    const who = k % 3, banner = k++ % 2 === 1;
    const r = await page.evaluate(([a, c, e, f]) => window.__t.put(a, c, e, f), [d, deg, who, banner]);
    rows.push({ d, deg, who, ...r });
    const kind = r.bad.length ? 'bad' : r.under ? `lost-${who ? 'friend' : 'you'}` : banner ? `cracked-${who ? 'friend' : 'you'}` : '';
    if (kind && !shots[kind]) { shots[kind] = 1; await page.screenshot({ path: path.join(out, `${tag}-${kind}.png`) }); }
  }
  fs.writeFileSync(path.join(out, `${tag}.json`), rows.map((r) => JSON.stringify(r)).join('\n'));
  const bad = rows.filter((r) => r.bad.length), lost = rows.filter((r) => r.under).length;
  ok(rows.every((r) => r.phase === 'fight') && rows.some((r) => r.banner) && lost > 3, `in the fight, the banner up at ${rows.filter((r) => r.banner).length} and the plate out of sight at ${lost} of ${rows.length} spots`);
  ok(!bad.length, `whose turn it is, and where: wrong at ${bad.length} of ${rows.length} ${bad.slice(0, 4).map((r) => `${r.d}@${r.deg}: ${r.bad.join(', ')}`).join(' | ')}`);
  ok(!errs.length, `no page error ${errs.join(' | ')}`);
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
