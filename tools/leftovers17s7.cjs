// Batch 17 step 7, the four small leftovers of a run on a phone, in the real build at 320x568 with Large text and 430x932:
//   doors  the Kiln fork's door signs ("Easy door / An extra Spark") are whole: not under the buttons, not off the screen
//   arrow  the way-on arrow stays off the Omens icons and the buff chips, whatever way it points
//   foe    a foe hidden behind the buttons has a red mark at their edge; a second tough foe near you is kept out from under them
//   loot   a loot line that drops as a Spark pick opens is still there to read once the pick is made
// Usage: npm run build && node tools/leftovers17s7.cjs [outDir]   (DIST=<dir> VIEWS=2d,3d SIZES=430x932,320x568 KINDS=...)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/leftovers17s7'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const VIEWS = (process.env.VIEWS || '2d,3d').split(','), SIZES = (process.env.SIZES || '430x932,320x568').split(',');
const KINDS = (process.env.KINDS || 'doors,arrow,foe,loot').split(',');
const SAVE = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

/** Helpers in the page. */
const HELP = () => {
  const T = window.__t = { signs: [], tris: [] };
  T.frames = (n) => new Promise((res) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : res()); f(); });
  T.wait = (ms) => new Promise((res) => setTimeout(res, ms));
  T.box = (e) => { if (!e || !e.getClientRects().length || getComputedStyle(e).visibility === 'hidden') return null; const q = e.getBoundingClientRect(); return q.width && q.height ? { l: q.left, r: q.right, t: q.top, b: q.bottom } : null; };
  T.over = (a, b) => !!a && !!b && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1.5;
  const page = (g) => g.canvas.getBoundingClientRect();
  // 3D: what the overlay writes (it draws in CSS px), and the red marks it fills.
  const ft = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (s, x, y, ...a) {
    if (T.log && this.canvas.className === 'hd2d-edge') { const c = page(this), w = this.measureText(s).width, h = parseFloat(/([\d.]+)px/.exec(this.font)[1]), b = this.textBaseline === 'bottom' ? y : this.textBaseline === 'top' ? y + h : y + h / 2; T.signs.push({ s, l: c.left + x - w / 2, r: c.left + x + w / 2, t: c.top + b - h, b: c.top + b }); }
    return ft.call(this, s, x, y, ...a);
  };
  let pts = []; const P = CanvasRenderingContext2D.prototype;
  for (const [m, n] of [['beginPath', 0], ['moveTo', 1], ['lineTo', 1]]) { const f = P[m]; P[m] = function (...a) { if (T.log && this.canvas.className === 'hd2d-edge') { if (n) pts.push(a); else pts = []; } return f.apply(this, a); }; }
  const fl = P.fill;
  P.fill = function (...a) { if (T.log && this.canvas.className === 'hd2d-edge' && pts.length === 3 && /ff4d3d/i.test(String(this.fillStyle))) { const c = page(this); T.tris.push({ x: c.left + (pts[0][0] + pts[1][0] + pts[2][0]) / 3, y: c.top + (pts[0][1] + pts[1][1] + pts[2][1]) / 3 }); } return fl.apply(this, a); };
  /** Page px of a world point, in either view. */
  T.at = (x, y) => { const s = window.__ember.scene(), c = s.game.canvas.getBoundingClientRect(), v = s.cameras.main.worldView; const q = s.hd2d ? s.hd2d.project(x, y) : { x: (x - v.x) * c.width / v.width, y: (y - v.y) * c.height / v.height }; return q && { x: q.x + c.left, y: q.y + c.top }; };
  /** Quick easing: the camera slides by scene time, and a software GPU draws few frames. */
  T.quick = () => { const s = window.__ember.scene(); if (s.__q) return; s.__q = true; for (const m of ['bossInView', 'heroBand']) { const f = s[m]; s[m] = (dt, px, py) => f.call(s, 1, px, py); } const mk = s.foeEdgeMarks; s.foeEdgeMarks = function (b, now) { const o = b.fillTriangle, fs = b.fillStyle; let col = 0; b.fillStyle = function (c, a) { col = c; return fs.call(this, c, a); }; b.fillTriangle = function (x1, y1, x2, y2, x3, y3) { if (T.log && col === 0xff4d3d) T.tris.push(T.at((x1 + x2 + x3) / 3, (y1 + y2 + y3) / 3)); return o.call(this, x1, y1, x2, y2, x3, y3); }; mk.call(this, b, now); delete b.fillTriangle; delete b.fillStyle; }; };
  /** Settle: frames until the camera stands still. */
  T.settle = async (hold) => { const s = window.__ember.scene(); let last = '', same = 0; for (let n = 0; n < 30 && same < 2; n++) { hold(); s.hudCover.at = -1; s.barCover.at = -1; await T.frames(1); const v = s.cameras.main.worldView, now = [s.focusX, s.focusY, s.bandY, v.x / 4, v.y / 4].map((q) => q.toFixed(1)).join(); same = now === last ? same + 1 : 0; last = now; } };
  T.stand = (x, y) => { const p = window.__ember.scene().world.player; p.x = p.px = x; p.y = p.py = y; p.vx = p.vy = 0; p.hp = p.maxHp; };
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
  const shot = (n) => page.screenshot({ path: path.join(out, `${tag}-${n}.png`) });
  const start = async (opts) => {
    await page.evaluate((o) => {
      const s = window.__ember.scene(); window.__old = s.world; clearInterval(window.__hold);
      s.scene.restart({ opts: { seed: 5, invulnerable: true, cls: 'emberwright', dungeon: 'kiln', tier: 9, omens: ['quickened', 'volatileGround', 'twiceFired'], halls: true, ...o }, hud: s.hud, onEnd: () => {} });
    }, opts);
    await page.waitForFunction(() => window.__ember.scene().world !== window.__old, null, { timeout: 30000 });
    await runStarted(page, { ticks: 3 });
    await page.evaluate(() => window.__t.quick());
  };
  for (const kind of KINDS) {
    if (kind === 'loot' && view === '3d') continue; // page elements, the same in both views
    try {
      if (kind === 'doors') {
        let bad = 0, n = 0, worst = null; const why = {};
        for (const seed of [5, 8, 11]) {
          await start({ seed });
          const r = await page.evaluate(async () => {
            const T = window.__t, s = window.__ember.scene(), w = s.world, rows = [];
            for (const p of w.halls.packs) if (!p.fork) p.state = 'cleared';
            const f = s.forkSigns(w); if (f.length !== 2) return { rows, none: true };
            s.forkSaidFor = w; s.forkPopUntil = -1; // the "Two doors" line has been and gone
            const room = w.halls.rooms.reduce((a, q) => (Math.hypot(q.x - f[0].x, q.y - f[0].y) < Math.hypot(a.x - f[0].x, a.y - f[0].y) ? q : a));
            // Round the room, then on up each door's way: there the signs fall behind, toward the buttons.
            const spots = [];
            for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) spots.push([room.x + room.r * 0.3 * i, room.y + room.r * 0.3 * k]);
            for (const q of f) for (let up = 0; up <= 280; up += 40) spots.push([q.x, q.y - up]);
            for (const [i, [x, y]] of spots.entries()) {
              const k = 0, hold = () => T.stand(x, y);
              const iv = setInterval(hold, 8); await T.settle(hold); await T.frames(3); T.log = true; T.signs.length = 0; await T.frames(1);
              const c = s.game.canvas.getBoundingClientRect(), v = s.cameras.main.worldView, z = c.width / v.width;
              const signs = s.hd2d ? T.signs.filter((q) => /door$|Rare loot|extra Spark/.test(q.s)) : s.gateTexts.filter((t) => t.visible).map((t) => { const q = t.getBounds(); return { s: t.text, l: c.left + (q.left - v.x) * z, r: c.left + (q.right - v.x) * z, t: c.top + (q.top - v.y) * z, b: c.top + (q.bottom - v.y) * z }; });
              T.log = false; clearInterval(iv);
              const bar = T.box(document.getElementById('actionbar'));
              for (const q of signs) {
                if (q.b < 0 || q.t > innerHeight || q.r < 0 || q.l > innerWidth) continue; // not in view at all
                rows.push({ x, y, i, k, s: q.s.replace('\n', ' / '), bar: T.over(q, bar), edge: q.l < -1 || q.r > innerWidth + 1 || q.b > innerHeight + 1, box: [q.l, q.t, q.r, q.b].map(Math.round) });
              }
              const [a, d] = signs; if (!s.hd2d && a && d && T.over(a, d)) rows.push({ x, y, i, k, s: 'both signs', pair: true, box: [] });
            }
            return { rows, room: [room.x, room.y], f: f.map((q) => [q.x, q.y].map(Math.round)) };
          });
          if (r.none) { ok(false, `doors: seed ${seed} has no fork`); continue; }
          fs.writeFileSync(path.join(out, `${tag}-doors-${seed}.json`), JSON.stringify(r, null, 1));
          for (const q of r.rows) { n++; for (const w of ['bar', 'edge', 'pair']) if (q[w]) why[w] = (why[w] || 0) + 1; if (q.bar || q.edge || q.pair) { bad++; if (!worst) { worst = q; await page.evaluate(async (q) => { const T = window.__t, h = () => T.stand(q.x, q.y); const iv = setInterval(h, 8); await T.settle(h); await T.frames(2); clearInterval(iv); }, q); await shot('doors'); } } }
        }
        if (!worst) await shot('doors');
        ok(n > 20 && !bad, `doors: ${bad} of ${n} signs in view are under the buttons or cut ${JSON.stringify(why)}${worst ? ` (${worst.s} at ${worst.box})` : ''}`);
      }
      if (kind === 'arrow') {
        await start({});
        const r = await page.evaluate(async () => {
          const T = window.__t, s = window.__ember.scene(), w = s.world, h = s.halls, bad = []; let n = 0, omens = false;
          for (const p of w.halls.packs) if (!p.fork) p.state = 'cleared';
          w.phase = 'cleared'; clearInterval(window.__hold);
          const x = w.player.x, y = w.player.y, real = h.frame;
          for (let deg = 0; deg < 360; deg += 5) {
            const a = deg * Math.PI / 180, hold = () => T.stand(x, y);
            // The way on, far off at this bearing: the arrow's own code places it.
            h.frame = function (f) { const p = f.project, gx = x + Math.cos(a) * 600, gy = y + Math.sin(a) * 600; const m = this.map; void m; return real.call(this, { ...f, project: (X, Y) => (X === f.px && Y === f.py ? p(X, Y) : p(gx, gy) ?? { x: f.rect.width / 2 + Math.cos(a) * 900, y: f.rect.height / 2 + Math.sin(a) * 900 }) }); };
            const iv = setInterval(hold, 8); await T.settle(hold); await T.frames(1); clearInterval(iv);
            const over = () => {
              const q = h.arrowAt; if (!q || document.getElementById('hallsArrow').hidden) return null;
              const c = s.game.canvas.getBoundingClientRect(), box = { l: q.l + c.left + 6, r: q.r + c.left - 6, t: q.t + c.top + 6, b: q.b + c.top - 6 };
              return ['#omenChips', '#buffs > *', '#hallsMapBtn', '#actionbar'].filter((sel) => [...document.querySelectorAll(sel)].some((e) => T.over(box, T.box(e))));
            };
            let hit = over(); if (!hit) continue;
            n++; omens ||= !!T.box(document.getElementById('omenChips'));
            // A chip that came up after the arrow was placed this frame: it steps down the next.
            if (hit.length) { await T.frames(2); hit = over() ?? []; }
            if (hit.length) { bad.push(`${deg}: ${hit}`); if (!window.__snapAt) { window.__snapAt = deg; } }
          }
          h.frame = real;
          return { n, bad, omens };
        });
        await shot('arrow');
        ok(r.omens, 'arrow: the Omens icons are up'); ok(r.n > 40 && !r.bad.length, `arrow: over the icons, chips or buttons at ${r.bad.length} of ${r.n} bearings ${r.bad.slice(0, 5).join(' | ')}`);
      }
      if (kind === 'foe') {
        await start({});
        const r = await page.evaluate(async () => {
          const T = window.__t, s = window.__ember.scene(), w = s.world;
          const k = w.halls.packs.findIndex((q) => q.state === 'asleep' && !q.guard), pack = w.halls.packs[k], room = w.halls.rooms[pack.room], X = room.x, Y = room.y;
          T.stand(X, Y); pack.state = 'awake'; w.phase = 'fight';
          const spawn = (kind) => { const e = w.enemies[w.spawn(kind, X, Y)]; Object.assign(e, { pack: k, maxHp: 1e9, hp: 1e9 }); return e; };
          const framed = spawn('cinderBrute'), tough = spawn('cinderBrute'), small = spawn('ashling');
          const L = { near: 0, small: 0, marked: 0, tough: 0, hid: 0, toughMarked: 0, framed: 0, rows: [], phase: '' };
          for (const who of ['small', 'tough']) for (const d of [90, 130, 170, 210, 250, 290]) for (const deg of [15, 30, 45, 60, 75, 90]) {
            const a = deg * Math.PI / 180, e = who === 'small' ? small : tough;
            const put = (q, x, y) => { q.x = q.px = x; q.y = q.py = y; q.stunT = 9; q.hp = q.maxHp; q.castId = ''; };
            const hold = () => { T.stand(X, Y); w.enemies.forEach((q) => { if (q.alive && q !== e && q !== framed) put(q, X + 3000, Y); }); put(framed, X - 70, Y - 30); put(e, X + Math.cos(a) * d, Y + Math.sin(a) * d); };
            const iv = setInterval(hold, 8); await T.settle(hold); T.log = true; T.tris.length = 0; await T.frames(1); T.log = false; clearInterval(iv);
            const at = T.at(e.x, e.y), bar = T.box(document.getElementById('actionbar'));
            const under = at.x > bar.l + 4 && at.y > bar.t + 4;
            const mark = T.tris.some((q) => q && Math.min(Math.hypot(q.x - bar.l, q.y - at.y), Math.hypot(q.x - at.x, q.y - bar.t)) < 40);
            L.phase = w.phase; if (s.hud.targetShown === w.enemies.indexOf(framed)) L.framed++;
            if (under) { L.hid++; if (who === 'small') { L.small++; if (mark) L.marked++; } else { L.tough++; if (d <= 210) L.near++; if (mark) L.toughMarked++; } L.rows.push(`${who} ${d}@${deg} at ${Math.round(at.x)},${Math.round(at.y)} ${mark ? 'marked' : 'NOT marked'}`); if (who === 'small') L.keep = [X + Math.cos(a) * d, Y + Math.sin(a) * d]; }
          }
          if (L.keep) { const hold = () => { T.stand(X, Y); for (const [q, x, y] of [[framed, X - 70, Y - 30], [small, ...L.keep], [tough, X + 3000, Y]]) { q.x = q.px = x; q.y = q.py = y; q.stunT = 9; q.castId = ''; } }; window.__hold = setInterval(hold, 8); await T.settle(hold); }
          return L;
        });
        await shot('foe'); await page.evaluate(() => clearInterval(window.__hold));
        fs.writeFileSync(path.join(out, `${tag}-foe.txt`), r.rows.join('\n'));
        ok(r.phase === 'fight' && r.framed > 60, `foe: in a fight, the frame on another foe (${r.framed} of 72)`);
        ok(r.small > 0 && r.marked === r.small, `foe: a small foe behind the buttons is marked at ${r.marked} of ${r.small} spots`);
// Your hero keeps its own room first, so on a small phone one far off (250 and more) may still go behind, with its mark.
        ok(r.near === 0 && r.toughMarked === r.tough, `foe: a second tough foe up to 210 away is behind the buttons at ${r.near} of 24 spots; further off at ${r.tough - r.near} of 12, ${r.toughMarked} of all ${r.tough} marked`);
      }
      if (kind === 'loot') {
        await start({});
        const r = await page.evaluate(async () => {
          const T = window.__t, s = window.__ember.scene(), w = s.world, found = (o) => (o && typeof o === 'object' ? (o.name && 'rarity' in o ? o : Object.values(o).map(found).find(Boolean)) : null), it = found(JSON.parse(localStorage.getItem('horders.hero.v1')));
          const box = document.getElementById('toasts'), dr = document.getElementById('draft'), seen = () => [...box.children].some((e) => T.box(e));
          const pick = async () => { for (let q = 0; q < 60 && (w.state === 'draft' || !dr.hidden); q++) { if (w.state === 'draft') w.choose(0); await T.wait(100); } };
          await pick(); clearInterval(window.__hold);
          s.hud.toast(it, false, 0); await T.wait(300); const before = seen();
          w.player.pendingLevels++; await T.wait(700); const up = !dr.hidden, during = seen();
          await T.wait(6000); await pick(); await T.wait(300); const after = seen();
          const cut = [...box.children].some((e) => { const q = e.getBoundingClientRect(), a = T.box(document.getElementById('actionbar')); return T.over({ l: q.left, r: q.right, t: q.top, b: q.bottom }, a) || q.right > innerWidth; });
          window.__loot = [...box.children].map((e) => e.innerText);
          await T.wait(5200); return { up, before, during, after, cut, gone: !box.children.length, name: it?.name };
        });
        ok(r.before && r.up && !r.during, `loot: "${r.name}" shows, and never through the Spark pick`);
        ok(r.after, 'loot: it is still there once a 6 s pick is made'); ok(r.gone && !r.cut, 'loot: whole, and gone a few seconds later');
      }
    } catch (e) { ok(false, `${kind}: ${e.message.split('\n')[0]}`); await shot(`${kind}-error`).catch(() => {}); }
  }
  ok(!errs.length, `no page error ${errs.join(' | ')}`);
  await ctx.close();
  return res;
}

(async () => {
  const b = await chromium.launch();
  let fails = 0;
  const jobs = VIEWS.flatMap((v) => SIZES.map((s) => [v, s]));
  for (const r of await Promise.all(jobs.map(([v, s]) => one(b, v, s).catch((e) => [[false, `(${v} ${s}) ${e.message}`]])))) for (const [c, m] of r) { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) fails++; }
  console.log(fails ? `${fails} FAIL` : 'ALL PASS');
  await b.close(); srv.close(); process.exit(fails ? 1 : 0);
})();
