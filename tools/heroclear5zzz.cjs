// Batch 16 step 5zzz (5zzw panel, 22 Dec 2026: all three testers lost their hero under words and numbers in the second room),
// in the real build at 430x932 and 320x568 with Large text, 2D and 3D:
//   crowd    a fight like the panel's (a named foe on your spot, a Crock, Censers, hounds, hits on all of them, a hit name):
//            no damage number and no foe's name is drawn over your figure, a hit name, a foe's name or another number
//   join     two hits on one foe in the same moment are one number, their sum
//   ward     a foe's shield says no word; a small foe's shows on a bar (checked in 3D, a picture in 2D)
//   restless "... grows restless" is a HUD line: never drawn over the fight, silent under "Cracked!", whole when alone,
//            gone as the move lands
//   quench   "No cast to stop" and the button's "Stops cast" tag are never up together, and the tag comes back
// Usage: npm run build && node tools/heroclear5zzz.cjs [outDir]   (DIST=<dir> VIEWS=2d,3d SIZES=430x932,320x568 KINDS=...)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/heroclear5zzz'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const VIEWS = (process.env.VIEWS || '2d,3d').split(','), SIZES = (process.env.SIZES || '430x932,320x568').split(',');
const KINDS = (process.env.KINDS || 'crowd,join,ward,restless,quench').split(',');
const SAVE = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

/** In the page: what the canvas writes this frame, as boxes in page px, in either view. */
const HELP = () => {
  const T = window.__t = { drawn: [], log: false };
  T.frames = (n) => new Promise((res) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : res()); f(); });
  T.wait = (ms) => new Promise((res) => setTimeout(res, ms));
  T.over = (a, b) => !!a && !!b && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1.5 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1.5;
  const ft = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (s, x, y, ...a) {
    if (this.canvas.isConnected && T.log) { const c = this.canvas.getBoundingClientRect(), w = this.measureText(s).width, h = parseFloat(/([\d.]+)px/.exec(this.font)?.[1] ?? 12), b = this.textBaseline === 'bottom' ? y : y + h / 2; T.drawn.push({ s, l: c.left + x - w / 2, r: c.left + x + w / 2, t: c.top + b - h, b: c.top + b }); }
    return ft.call(this, s, x, y, ...a);
  };
  T.words = async (v3) => {
    const s = window.__ember.scene();
    if (v3) { T.drawn.length = 0; T.log = true; await T.frames(1); T.log = false; return T.drawn.slice(); }
    await T.frames(1);
    const c = s.game.canvas.getBoundingClientRect(), v = s.cameras.main.worldView, k = c.width / v.width;
    return [...s.floats.filter((f) => f.life > 0 && f.age > 0).map((f) => f.txt), ...s.plates].filter((t) => t.visible && t.alpha > 0.05).map((t) => { const q = t.getBounds(); return { s: t.text, l: c.left + (q.left - v.x) * k, r: c.left + (q.right - v.x) * k, t: c.top + (q.top - v.y) * k, b: c.top + (q.bottom - v.y) * k }; });
  };
  T.hero = (v3) => {
    const s = window.__ember.scene(), c = s.game.canvas.getBoundingClientRect(), p = s.player;
    if (v3) { const h = s.hd2d.heroHead(s.world.acting), f = s.hd2d.project(p.x, p.y), tall = f.y - h.y; return { l: c.left + h.x - tall * 0.3, r: c.left + h.x + tall * 0.3, t: c.top + h.y, b: c.top + h.y + tall }; }
    const v = s.cameras.main.worldView, k = c.width / v.width, w = p.displayWidth * 0.35, h = p.displayHeight * 0.425;
    return { l: c.left + (p.x - w - v.x) * k, r: c.left + (p.x + w - v.x) * k, t: c.top + (p.y - h - v.y) * k, b: c.top + (p.y + h - v.y) * k };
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
  await page.exposeFunction('__snap', (n) => shot(n).then(() => true));
  try {
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${v3 ? 1 : 0}&god=1`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(400);
    await page.evaluate(HELP);
    await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 3; h.fillBots = false; h.render(); document.getElementById('startBtn').click(); });
    await page.waitForFunction(() => { const w = window.__ember.scene()?.world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w?.state === 'running' && w.tick > 5; }, null, { timeout: 200000, polling: 100 });
    if (v3) await page.waitForFunction(() => window.__ember.look3d(), null, { timeout: 90000 });
    // The run's own foes away, the hero held in a fight.
    await page.evaluate(() => {
      const s = window.__ember.scene(), w = s.world;
      const X = w.player.x, Y = w.player.y; window.__mine = [];
      // No room of the map is awake, so each step of the sim ends the fight again: put it back after every step, before the
      // HUD looks (on a timer alone the HUD saw the fight stop and start, 22 Dec 2026).
      const pin = () => { w.phase = 'fight'; w.player.x = w.player.px = X; w.player.y = w.player.py = Y; w.enemies.forEach((q, i) => { const m = window.__mine.find((o) => o.i === i); if (m) { q.x = q.px = X + m.dx; q.y = q.py = Y + m.dy; q.stunT = 9; q.hp = m.hp ?? q.hp; } else if (q.alive) q.alive = false; }); };
      const step = w.step.bind(w); w.step = (...a) => { const r = step(...a); pin(); return r; };
      window.__hold = setInterval(pin, 8);
      window.__put = (kind, dx, dy, o = {}) => { const i = w.spawn(kind, X + dx, Y + dy), e = w.enemies[i]; e.maxHp = 1e6; e.spawnedAt -= 9; Object.assign(e, o); window.__mine.push({ i, dx, dy, hp: o.hp ?? 7e5 }); return i; };
      s.hud.clearBanner();
    });
    for (const kind of KINDS) {
      if (kind === 'quench' && v3) continue; // a page element, the same in both views
      await page.evaluate(() => { const s = window.__ember.scene(); window.__mine.length = 0; for (const f of s.floats) { f.life = 0; f.txt.setVisible(false); } s.hud.clearBanner(); });
      await page.waitForTimeout(300);
      if (kind === 'crowd') {
        await page.evaluate(() => {
          window.__put('cinderBrute', 6, 14, { named: 0, affix: 1 }); window.__put('cinderBrute', 30, 34); window.__put('acolyte', 48, -30);
          window.__put('acolyte', -40, 90); window.__put('cinderhound', -28, 6); window.__put('cinderhound', 20, -22);
        });
        await page.waitForTimeout(700);
        const r = await page.evaluate(async (v3) => {
          const T = window.__t, s = window.__ember.scene(), w = s.world, p = w.player, bad = {}; let nums = 0, names = 0, frames = 0, most = 0, n = 0, next = 0, named = 0;
          const t0 = performance.now();
          // (A slow machine draws few frames in that time: go on until there are 20 to judge.)
          while ((performance.now() - t0 < (v3 ? 9000 : 6000) || (frames < 20 && performance.now() - t0 < 40000)) && frames < 90) {
            const now = performance.now() - t0;
            // About 14 hits a second over six foes, a crit in four.
            if (now >= next && (next = now + 140)) for (const m of [window.__mine[n % 6], window.__mine[(n + 1) % 6]]) { const e = w.enemies[m.i]; s.feelHit(w, e.x, e.y, n % 4 ? 'tap' : 'crit', true, 200 + n * 7, m.i); }
            if (now >= named && !s.floats.some((f) => f.name && f.life > 0) && (named = now + 2000)) { const f = s.floatText(p.x, p.y - 72, 'Twin Flare!', '#ff8a6a', 17, false, 1.2); f.name = true; }
            n++;
            const all = await T.words(v3), me = T.hero(v3); if (n < 3) continue; frames++;
            const num = all.filter((q) => /^\d+$/.test(q.s)), hit = all.filter((q) => /Twin Flare/.test(q.s)), name = all.filter((q) => !/^\d+$/.test(q.s) && !/Twin Flare|\+/.test(q.s));
            nums += num.length; names += name.length; most = Math.max(most, num.length);
            const add = (k, c) => { if (c) bad[k] = (bad[k] || 0) + 1; };
            add('number on hero', num.some((q) => T.over(q, me))); add('hit name on hero', v3 && hit.some((q) => T.over(q, me))); add('name on hero', name.some((q) => T.over(q, me)));
            add('name on hit name', name.some((q) => hit.some((o) => T.over(q, o)))); add('number on name', num.some((q) => [...name, ...hit].some((o) => T.over(q, o))));
            add('number on number', num.some((q, i) => num.some((o, j) => j > i && T.over(q, o))));
          }
          return { frames, ms: Math.round((performance.now() - t0) / n), nums, names, most, bad };
        }, v3);
        await shot(kind);
        // A crowded moment can leave one with no clear spot for a frame or two; more than 1 frame in 20 is a pile.
        const worst = Math.max(0, ...Object.values(r.bad));
        ok(r.frames >= 8 && r.nums > r.frames && !r.bad['number on hero'] && !r.bad['name on hero'] && worst <= r.frames / 20, `crowd: nothing written over your hero or over other words ${JSON.stringify(r)}`);
      }
      if (kind === 'join') {
        const r = await page.evaluate(async (v3) => {
          const T = window.__t, s = window.__ember.scene(), w = s.world, i = window.__put('cinderBrute', 110, 40), j = window.__put('cinderBrute', -110, 40); await T.wait(300);
          for (const [k, n] of [[i, 100], [j, 7], [i, 23]]) s.feelHit(w, w.enemies[k].x, w.enemies[k].y, 'tap', true, n, k);
          await T.frames(3); return (await T.words(v3)).map((q) => q.s).filter((q) => /^\d+$/.test(q)).sort();
        }, v3);
        ok(r.join() === '123,7', `join: hits of 100 and 23 on one foe and 7 on another read ${r.join(' and ')}`);
      }
      if (kind === 'ward') {
        const r = await page.evaluate(async (v3) => {
          const T = window.__t, s = window.__ember.scene(), w = s.world, a = window.__put('cinderBrute', 90, 20), h = window.__put('cinderhound', -70, 20), n = window.__put('ashling', 0, 80);
          for (const i of [a, h, n]) w.enemies[i].ward = 2e5;
          await T.wait(400);
          s.handleEvents([{ type: 'ward', index: a, amount: 2e5 }, { type: 'ward', index: h, amount: 2e5 }]);
          const seen = new Set(); for (let k = 0; k < 6; k++) for (const q of await T.words(v3)) seen.add(q.s);
          return { said: [...seen], small: s.barRecs.length ? s.barRecs.some((q) => q.i === n && q.ward > 0) : 'n/a (2D)' };
        }, v3);
        await page.waitForTimeout(500); await shot(kind);
        ok(!r.said.some((t) => /Ward/.test(t)) && r.small, `ward: no word floats up, and a small foe's shield shows on a bar ${JSON.stringify(r)}`);
      }
      if (kind === 'restless') {
        const r = await page.evaluate(async (v3) => {
          const T = window.__t, s = window.__ember.scene(), h = s.hud, i = window.__put('nhevra', 40, -90, { hp: 1e6 }); // full health: at 70% she Cracks for real, a second banner in the middle of this one
          const ban = () => { const e = document.getElementById('banner'), t = document.getElementById('bannerTitle'); if (!e.classList.contains('show') || e.classList.contains('hush')) return ''; const q = t.getBoundingClientRect(), c = document.createRange(); c.selectNodeContents(t); const z = c.getBoundingClientRect(); return { s: t.textContent, whole: z.width <= q.width + 1 && z.left >= 0 && z.right <= innerWidth, h: Math.round(q.height) }; };
          const ev = (stage) => s.handleEvents([{ type: 'bossRestless', index: i, name: 'Coal Brood', stage, count: 1 }]);
          await T.wait(500); h.clearBanner(); h.warn('Cracked! Hit her now', 'Double damage for 2 s, then her Fury: Coal Brood'); h.bannerTimer = performance.now() + 60000; await T.frames(3); // held up: it runs on the real clock, and a slow machine took longer than its few seconds to get to the reads below
          ev('warn'); let drawn = 0; for (let k = 0; k < 5; k++) if ((await T.words(v3)).some((q) => /restless/.test(q.s))) drawn++;
          const under = ban(); await window.__snap('restless-cracked'); await T.wait(800); await T.frames(2); ev('go'); // (the game reads where the banner is twice a second)
          // Its name as the move lands is a float: clear of the warning.
          const e = document.getElementById('banner').getBoundingClientRect(), go = []; for (let k = 0; k < 40 && go.length < 4; k++) { await T.wait(60); go.push(...(await T.words(v3)).filter((q) => /Coal Brood/.test(q.s))); }
          const onBanner = go.filter((q) => T.over(q, { l: e.left, r: e.right, t: e.top, b: e.bottom })).length;
          h.clearBanner(); for (const f of s.floats) { f.life = 0; f.txt.setVisible(false); } for (let k = 0; k < 40 && (k < 4 || h.speaking); k++) await T.wait(100);
          ev('warn'); await T.wait(350); const alone = ban(); await window.__snap('restless-alone'); ev('go'); await T.wait(700); const after = ban();
          return { drawn, under, go: go.length, onBanner, at: go.map((q) => [Math.round(q.t), Math.round(q.b)].join('-')), banner: [Math.round(e.top), Math.round(e.bottom)], alone, after };
        }, v3);
        ok(r.drawn === 0 && /Cracked/.test(r.under.s) && r.go > 0 && r.onBanner === 0, `restless: silent while "Cracked!" is up, the move's name clear of it ${JSON.stringify(r)}`);
        ok(/grows restless/.test(r.alone.s) && r.alone.whole && !/restless/.test(r.after.s ?? ''), `restless: alone it is a whole HUD line, gone as the move lands`);
      }
      if (kind === 'quench') {
        const r = await page.evaluate(async () => {
          const T = window.__t, s = window.__ember.scene(), tag = document.querySelector('.ab .ftag');
          const box = (e) => { const q = e.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom }; };
          const vis = () => getComputedStyle(tag).visibility === 'visible';
          const idx = s.hud.abButtons.findIndex((q) => q.contains(tag));
          s.hud.abNote(idx, 'No cast to stop'); await T.wait(200);
          const n = document.querySelector('.abnote'), both = vis() && T.over(box(n), box(tag)); await window.__snap('quench');
          s.hud.abNote(idx, 'No cast to stop'); await T.wait(900); const second = vis() && !!document.querySelector('.abnote');
          await T.wait(1000); return { both, second, back: vis(), gone: !document.querySelector('.abnote') };
        });
        ok(!r.both && !r.second && r.back && r.gone, `quench: the note never covers "Stops cast", which comes back ${JSON.stringify(r)}`);
      }
    }
  } catch (e) { ok(false, e.message.split('\n').slice(0, 2).join(' ')); }
  ok(!errs.length, `no page errors ${errs.slice(0, 2).join(' | ')}`);
  await ctx.close();
  return res;
}
(async () => {
  const b = await chromium.launch();
  const all = await Promise.all(VIEWS.flatMap((v) => SIZES.map((s) => one(b, v, s))));
  await b.close(); srv.close();
  let bad = 0;
  for (const [c, m] of all.flat()) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
