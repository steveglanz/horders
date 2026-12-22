// Batch 16 step 5zzt (5zzr panel, casual and small phone: "words over words on the fight screen"), in the real build at
// 430x932 and 320x568 with Large text, 2D and 3D:
//   doors    "Two doors: pick one" and the banner before it are never up together, and the banner has its turn after
//   rise     "You rise again!" is clear of the foe frame, the party frames, a banner and hit names, alone and in a party
//   warn     a boss's warning in a party is clear of the resource words, the party frames and the buttons
//   words    the resource bar's words are whole at 100 for every class (and in Overheat)
//   name     a tough foe's name is never drawn under the party frames, wherever it stands behind them
//   dimhorn  a Dimhorn mid Dark Call, beside the foe in the frame, is clear of the bars
//   pause    Resume and Quit run are on screen and take a tap with a Key's eight Omens listed, before and after scrolling
// Usage: npm run build && node tools/textover5zzt.cjs [outDir]   (DIST=<dir> VIEWS=2d,3d SIZES=430x932,320x568 KINDS=...)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/textover5zzt'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const VIEWS = (process.env.VIEWS || '2d,3d').split(','), SIZES = (process.env.SIZES || '430x932,320x568').split(',');
const KINDS = (process.env.KINDS || 'doors,rise,warn,words,name,dimhorn,pause').split(',');
const SAVE = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const PARTY = { cls: 'bulwark', dungeon: 'ashvents', tier: 9, fillBots: 3, party: [{ cls: 'lumen', name: 'Lumen (bot)' }, { cls: 'duskblade', name: 'Cutwick (bot)' }, { cls: 'emberwright', name: 'Emberwright (bot)' }] };

/** Helpers in the page: boxes of words as drawn, and a frame wait. */
const HELP = () => {
  const T = window.__t = {};
  T.frames = (n) => new Promise((res) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : res()); f(); });
  T.wait = (ms) => new Promise((res) => setTimeout(res, ms));
  T.up = (el) => { if (!el) return false; for (let q = el; q && q !== document.documentElement; q = q.parentElement) { const c = getComputedStyle(q); if (q.hidden || c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.06) return false; } return el.getClientRects().length > 0 && !!el.textContent.trim(); };
  T.text = (el) => { if (!T.up(el)) return null; const r = document.createRange(); r.selectNodeContents(el); const q = r.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom, s: el.textContent }; };
  T.box = (sel) => { const e = document.querySelector(sel); if (!e || e.hidden || !e.getClientRects().length) return null; const q = e.getBoundingClientRect(); return q.height ? { l: q.left, r: q.right, t: q.top, b: q.bottom, s: sel } : null; };
  T.over = (a, b) => !!a && !!b && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1.5;
  T.pop = () => ['#ipop b', '#ipop span'].map((s) => T.text(document.querySelector(s))).filter(Boolean);
  T.ban = () => ['#bannerTitle', '#bannerSub'].map((s) => T.text(document.querySelector(s))).filter(Boolean);
  // What the 3D view's overlay writes: every fillText, in page px (it draws in CSS px, its canvas over the game's).
  T.drawn = [];
  const ft = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (s, x, y, ...a) {
    if (this.canvas.isConnected && T.log) { const c = this.canvas.getBoundingClientRect(), w = this.measureText(s).width, h = parseFloat(/([\d.]+)px/.exec(this.font)?.[1] ?? 12), b = this.textBaseline === 'bottom' ? y : y + h / 2; T.drawn.push({ s, l: c.left + x - w / 2, r: c.left + x + w / 2, t: c.top + b - h, b: c.top + b }); }
    return ft.call(this, s, x, y, ...a);
  };
  /** Page boxes of the 2D scene's visible texts from a list. */
  T.canvasText = (list) => { const s = window.__ember.scene(), c = s.game.canvas.getBoundingClientRect(), v = s.cameras.main.worldView, k = c.width / v.width; return list.filter((t) => t.visible && t.alpha > 0.05).map((t) => { const q = t.getBounds(); return { s: t.text, l: c.left + (q.left - v.x) * k, r: c.left + (q.right - v.x) * k, t: c.top + (q.top - v.y) * k, b: c.top + (q.bottom - v.y) * k }; }); };
};

async function one(b, view, size) {
  const res = [], ok = (c, m) => res.push([!!c, `(${view} ${size}) ${m}`]);
  const [W, H] = size.split('x').map(Number), tag = `${view}-${size}`;
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([h, large]) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify(large ? { text: 'large' } : {})); }, [SAVE, W < 400]);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  // The page asks for a picture at the moment that matters.
  let kindNow = '', snapN = 0;
  await page.exposeFunction('__snap', () => page.screenshot({ path: path.join(out, `${tag}-${kindNow}${snapN++ || ''}.png`) }).then(() => true));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(500);
  await page.evaluate(HELP);
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 200000 });
  const shot = (n) => page.screenshot({ path: path.join(out, `${tag}-${n}.png`) });
  /** A fresh run, in a fight (`fight`) with its own foes sent far off, or between fights. */
  const start = async (opts, fight = true) => {
    await page.evaluate((o) => {
      const s = window.__ember.scene(); window.__old = s.world; clearInterval(window.__hold);
      s.scene.restart({ opts: { seed: 5, invulnerable: true, cls: 'emberwright', dungeon: 'kiln', tier: 4, ...o }, hud: s.hud, onEnd: () => {} });
      clearInterval(window.__pick); window.__pick = setInterval(() => { const w = s.world; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); }, 100);
      s.autopilot = true;
    }, opts);
    await page.waitForFunction((f) => { const s = window.__ember.scene(), w = s.world; if (w === window.__old || w.state !== 'running' || w.time < 0.3 || (f && (w.phase !== 'fight' || w.time <= 1))) return false; s.autopilot = false; return true; }, fight, { timeout: 90000, polling: 'raf' });
    await page.evaluate(() => { const w = window.__ember.scene().world; window.__hold = setInterval(() => { w.enemies.forEach((q) => { if (!q.keep && q.alive) { q.x = q.px = w.player.x + 3000; q.stunT = 9; q.hp = q.maxHp; } }); }, 8); });
  };
  for (const kind of KINDS) {
    if (view === '3d' && ['doors', 'words', 'pause'].includes(kind)) continue; // page elements, the same in both views
    kindNow = kind; snapN = 0;
    try {
      if (kind === 'doors') {
        await start({}, false);
        for (const first of ['banner', 'fading banner', 'pop']) {
          const r = await page.evaluate(async (first) => {
            const T = window.__t, s = window.__ember.scene(), h = s.hud, w = s.world; h.clearBanner(); h.hidePop?.(); w.phase = 'intro'; w.phaseT = 99; await T.wait(500);
            const ban = () => h.banner('Took Conflagration', 'Stronger cards: more "Burn groups" cards to pick from'), pop = () => h.midPop(w, 'Two doors: pick one', 'Hard: extra rare loot · Easy: Carry the ember + a Spark', 2, 'gold');
            const L = { both: 0, pop: 0, after: 0 };
            if (first === 'pop') { pop(); await T.wait(150); ban(); } else { ban(); await T.wait(700); if (first !== 'banner') document.getElementById('banner').classList.remove('show'); pop(); }
            const t0 = performance.now();
            while (performance.now() - t0 < 6500) { w.phase = 'intro'; w.phaseT = 99; const p = T.pop(), b = T.ban(); if (p.length) L.pop++; if (p.some((a) => b.some((q) => T.over(a, q)))) L.both++; if (!p.length && b.length) L.after++; await T.frames(1); if (L.after > 10) break; }
            return L;
          }, first);
          ok(r.pop > 5 && r.both === 0, `doors: ${first} first: "Two doors" is never printed over the banner (${r.both} of ${r.pop} frames)`);
          if (first !== 'fading banner') ok(r.after > 0, `doors: ${first} first: the banner has its turn after`);
        }
        await page.evaluate(async () => { const T = window.__t, s = window.__ember.scene(); s.hud.clearBanner(); s.hud.banner('Took Conflagration', 'Stronger cards: more "Burn groups" cards to pick from'); await T.wait(500); s.hud.midPop(s.world, 'Two doors: pick one', 'Hard: extra rare loot · Easy: Carry the ember + a Spark', 2, 'gold'); await T.wait(350); });
        await shot(kind);
      }
      if (kind === 'rise') for (const party of [false, true]) {
        await start(party ? PARTY : {});
        const r = await page.evaluate(async (v3) => {
          const T = window.__t, s = window.__ember.scene(), w = s.world, h = s.hud, p = w.player; h.clearBanner();
          const e = w.enemies[w.spawn('cinderBrute', p.x + 60, p.y)]; e.keep = true; e.stunT = 0;
          const own = () => { e.castId = 'test'; e.castName = 'Ground Pound'; e.castT = 0.1; e.castDur = 99; e.x = p.x + 90; e.y = p.y; };
          const iv = setInterval(own, 8); own(); await T.wait(700);
          for (const f of s.floats) { f.life = 0; f.txt.setVisible(false); }
          const bad = {}; let n = 0; const hit = (k) => { bad[k] = (bad[k] || 0) + 1; };
          for (const [title, sub, tone] of [['You rise again!', 'Phoenix Feather: once a run', 'gold'], ['Quenched!', 'Mirror Ward stopped', '']]) {
            h.midPop(w, title, sub, 1.6, tone); T.log = true;
            for (let i = 0; i < (v3 ? 14 : 45); i++) {
              // A hit name as a foe's swing floats one: just over the hero.
              if (i % (v3 ? 5 : 15) === 0) { const f = s.floatText(p.x, p.y - 70 - i * 2, "Rimehound's swing!", '#ff8a6a', 17, false, 0.9); f.name = true; }
              T.drawn.length = 0; await T.frames(i ? 1 : 3);
              const pop = T.pop(); if (!pop.length) continue; n++;
              for (const [k, q] of [['foe frame', T.box('#target')], ...[...document.querySelectorAll('#party > *')].map((el) => { const c = el.getBoundingClientRect(); return ['party frames', c.height ? { l: c.left, r: c.right, t: c.top, b: c.bottom } : null]; }), ['buttons', T.box('#actionbar')], ['route line', T.box('#quests')]]) if (pop.some((a) => T.over(a, q))) hit(k);
              const fl = v3 ? T.drawn.filter((q) => /swing/.test(q.s)) : T.canvasText(s.floats.filter((f) => f.life > 0).map((f) => f.txt)).filter((q) => /swing/.test(q.s));
              if (i > 3 && fl.some((q) => pop.some((a) => T.over(a, q)))) hit('hit name');
              if (i > 3 && fl.some((q) => [...document.querySelectorAll('#party > *')].some((el) => { const c = el.getBoundingClientRect(); return c.height && T.over(q, { l: c.left, r: c.right, t: c.top, b: c.bottom }); }))) hit('hit name under the party frames');
              if (pop.some((a) => a.l < 0 || a.r > innerWidth)) hit('screen edge');
            }
            T.log = false; if (tone) { h.midPop(w, title, sub, 9, tone); await T.wait(450); const f = s.floatText(p.x, p.y - 60, "Rimehound's swing!", '#ff8a6a', 17, false, 2); f.name = true; await T.wait(200); await window.__snap(); h.hidePop(); }
          }
          clearInterval(iv); return { bad, n };
        }, view === '3d');
        ok(r.n > 10 && !Object.keys(r.bad).length, `rise${party ? ' in a party' : ''}: the pop is clear of other words in ${r.n} frames ${JSON.stringify(r.bad)}`);
      }
      if (kind === 'warn') {
        await start(PARTY);
        const lines = [['Cracked! Hit her now', 'Double damage for 2 s, then her Fury: Fork Fire'], ['Split Flame!', 'Step off your red mark, away from allies'], ['Scatter Embers!', 'Spread out: keep your ring off everyone else']];
        for (const [t, sub] of lines) {
          const r = await page.evaluate(async ([t, sub]) => {
            const T = window.__t, s = window.__ember.scene(), w = s.world, h = s.hud; h.clearBanner(); h.hidePop?.(); w.player.heat = 99; await T.wait(200); h.warn(t, sub); await T.wait(550);
            const ban = T.ban(), box = T.box('#banner'), bad = [];
            for (const q of [T.box('#heatText'), T.box('#heat'), T.box('#abilities'), T.box('#target'), ...[...document.querySelectorAll('#party > *')].map((el) => { const c = el.getBoundingClientRect(); return c.height ? { l: c.left, r: c.right, t: c.top, b: c.bottom, s: el.className } : null; })]) if (T.over(box, q)) bad.push(q.s);
            const c = document.getElementById('bannerSub'); return { bad, lines: ban.length, cut: c.scrollWidth - c.clientWidth > 1 || c.scrollHeight - c.clientHeight > 2, in: box && box.l >= 0 && box.r <= innerWidth };
          }, [t, sub]);
          await shot(`warn-${t.slice(0, 5)}`);
          ok(r.lines === 2 && r.in && !r.cut && !r.bad.length, `warn: "${t}" is whole and clear of the bars ${JSON.stringify(r)}`);
        }
      }
      if (kind === 'words') {
        await start({ cls: 'bulwark' }); // (an Emberwright's Heat vents at 100)
        for (const word of ['Heat', 'Momentum', 'Resolve', 'Oil', 'Slag']) for (const heat of word === 'Heat' ? [100, 40] : [100]) {
          const r = await page.evaluate(async ([word, heat]) => {
            const T = window.__t, s = window.__ember.scene(), w = s.world, def = w.classDef, was = def.resource; def.resource = word;
            Object.defineProperty(w, 'overheated', { get: () => word === 'Heat' && heat >= 80, configurable: true });
            const t0 = performance.now(); while (performance.now() - t0 < 350) { w.player.heat = heat; await T.frames(1); }
            const q = document.querySelector('#heatText > span'), n = document.querySelector('#heatText b'), h = document.getElementById('heat').getBoundingClientRect(); def.resource = was;
            return { t: q.textContent + ' ' + n.textContent, cut: q.scrollWidth - q.clientWidth, past: Math.round(n.getBoundingClientRect().right - h.right) };
          }, [word, heat]);
          if (word === 'Resolve') await shot(kind);
          ok(r.cut <= 0 && r.past <= 0 && r.t.endsWith(` ${heat}`), `words: "${r.t}" is whole ${JSON.stringify(r)}`);
        }
      }
      if (kind === 'name') {
        await start(PARTY);
        const r = await page.evaluate(async (v3) => {
          const T = window.__t, s = window.__ember.scene(), w = s.world, p = w.player; s.hud.clearBanner();
          const near = w.enemies[w.spawn('cinderBrute', p.x + 20, p.y)], e = w.enemies[w.spawn('glassWarden', p.x - 60, p.y - 60)]; near.keep = e.keep = true;
          const name = e.def.name, x0 = p.x, y0 = p.y; let at = [0, 0], n = 0, seen = 0; const bad = [];
          const iv = setInterval(() => { p.x = p.px = x0; p.y = p.py = y0; near.x = near.px = x0 + 20; near.y = near.py = y0; near.stunT = e.stunT = 9; e.x = e.px = x0 + at[0]; e.y = e.py = y0 + at[1]; for (const q of [near, e]) { q.hp = q.maxHp; q.castId = ''; } }, 8);
          await T.wait(1200); T.log = true;
          const pr = T.box('#party'); let shot = 0;
          for (let dx = -40; dx >= -200; dx -= v3 ? 32 : 16) for (let dy = -40; dy >= -260; dy -= v3 ? 44 : 22) {
            at = [dx, dy]; await T.frames(2); T.drawn.length = 0; await T.frames(v3 ? 2 : 3); n++;
            const q = (v3 ? T.drawn : T.canvasText(s.plates)).filter((t) => t.s === name).pop(); if (!q) continue; seen++;
            if ([...document.querySelectorAll('#party > *')].some((el) => { const c = el.getBoundingClientRect(); return c.height && T.over(q, { l: c.left, r: c.right, t: c.top, b: c.bottom }); })) { bad.push([dx, dy]); if (!shot++) await window.__snap(); }
          }
          T.log = false; clearInterval(iv); return { bad: bad.length, first: bad[0], n, seen, name, party: pr };
        }, view === '3d');
        ok(r.seen > 2 && r.bad === 0, `name: "${r.name}" under the party frames in ${r.bad} of ${r.n} spots, drawn in ${r.seen} ${JSON.stringify(r.first ?? '')}`);
      }
      if (kind === 'dimhorn') {
        await start({ dungeon: 'coldmarrow' });
        const r = await page.evaluate(async () => {
          const T = window.__t, s = window.__ember.scene(), w = s.world, p = w.player; s.hud.clearBanner();
          const hound = w.enemies[w.spawn('cinderBrute', p.x + 20, p.y)], di = w.spawn('dimhorn', p.x + 140, p.y + 60), e = w.enemies[di]; hound.keep = e.keep = true;
          const x0 = p.x, y0 = p.y; let at = [140, 60]; const L = { worst: 0, at: null, n: 0, hero: 0 };
          const hold = () => { p.x = p.px = x0; p.y = p.py = y0; hound.x = hound.px = x0 + 20; hound.y = hound.py = y0; hound.stunT = 9; hound.hp = hound.maxHp; hound.castId = ''; e.x = e.px = x0 + at[0]; e.y = e.py = y0 + at[1]; e.hp = e.maxHp; e.castId = 'darkCall'; e.castName = 'Dark Call'; e.castDur = 9; e.castT = 0.5; };
          const iv = setInterval(hold, 8); hold();
          // A software GPU draws few 3D frames: each eases the slide by a whole second here (as bossclear5zzo.cjs).
          for (const m of ['bossInView', 'heroBand']) { const f = s[m]; s[m] = (dt, a, b) => f.call(s, 1, a, b); }
          for (const d of [110, 170]) for (let deg = 0; deg < 180; deg += 30) {
            at = [d * Math.cos(deg * Math.PI / 180), d * Math.sin(deg * Math.PI / 180)]; hold(); s.hudCover.at = -1; await T.frames(6);
            const c = s.game.canvas.getBoundingClientRect(), v = s.hd2d, cam = s.cameras.main, k = cam.zoom * (c.width / s.game.canvas.width);
            const pt = (X, Y) => { const q = v ? v.project(X, Y) : { x: (X - cam.worldView.x) * k, y: (Y - cam.worldView.y) * k }; return { x: q.x + c.left, y: q.y + c.top }; };
            const f = pt(e.x, e.y), R = e.def.radius, side = pt(e.x + R, e.y).x - f.x, foot = pt(e.x, e.y + R * 0.6).y, h = v?.foeHead?.(di), t = h ? h.y + c.top : f.y - side * 1.5;
            const bars = ['#target', '#actionbar', '#hud > .row'].map(T.box).filter(Boolean); let hit = 0;
            for (let i = 0.5; i < 10; i++) for (let j = 0.5; j < 10; j++) { const X = f.x - side + 2 * side * i / 10, Y = t + (foot - t) * j / 10; if (X < 0 || Y < 0 || X > innerWidth || Y > innerHeight || bars.some((q) => X > q.l && X < q.r && Y > q.t && Y < q.b)) hit++; }
            const me = pt(p.x, p.y); if (bars.some((q) => me.x > q.l && me.x < q.r && me.y - 15 > q.t && me.y - 15 < q.b)) L.hero++;
            L.n++; if (hit / 100 > L.worst) { L.worst = hit / 100; L.at = [d, deg]; }
          }
          at = [140, 60]; hold(); await T.frames(8); await window.__snap(); clearInterval(iv);
          return { ...L, frame: s.hud.targetShown !== di };
        });
        ok(r.n === 12 && r.frame && r.worst <= 0.1 && !r.hero, `dimhorn: at most ${Math.round(100 * r.worst)}% of it under the bars while it calls ${JSON.stringify(r)}`);
      }
      if (kind === 'pause') {
        await start({ omens: ['sharedPain', 'kindledDead', 'twiceFired', 'closeRanks', 'quickened', 'warded', 'volatileGround', 'offTheLeash'] });
        await page.evaluate(() => document.getElementById('pauseBtn').click());
        await page.waitForTimeout(500);
        for (const end of [false, true]) {
          const r = await page.evaluate((end) => {
            const o = document.getElementById('pause'); o.scrollTop = end ? 1e6 : 0;
            const btn = ['resumeBtn', 'quitBtn'].map((id) => { const e = document.getElementById(id), q = e.getBoundingClientRect(), at = document.elementFromPoint(q.left + q.width / 2, q.bottom - 4); return { t: Math.round(q.top), b: Math.round(q.bottom), tap: !!at && e.contains(at) }; });
            const set = document.querySelector('.psettings').getBoundingClientRect();
            return { btn, rows: document.querySelectorAll('#pauseOmens .po').length, long: o.scrollHeight - o.clientHeight, settings: Math.round(set.bottom), H: innerHeight };
          }, end);
          await shot(end ? 'pause-end' : 'pause');
          ok(r.rows >= 8 && r.long > 0 && r.btn.every((q) => q.t >= 0 && q.b <= r.H && q.tap), `pause${end ? ' scrolled to the end' : ''}: Resume and Quit run are on screen ${JSON.stringify(r)}`);
          if (end) ok(r.settings <= r.btn[0].t, 'pause scrolled to the end: the buttons cover nothing');
        }
        await page.evaluate(() => document.getElementById('resumeBtn').click());
      }
    } catch (e) { ok(false, `${kind}: ${e.message.split('\n')[0]}`); }
  }
  ok(!errs.length, `no page error ${errs.join(' | ')}`);
  await ctx.close();
  return res;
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
