// Batch 16 step 5zzzp (5zzzm panel, 23 Dec 2026, small phone: "Tinderback falls!" and "Ember set · 2 left" over a hit's name on
// the hero, sp-015, sp-018; "The Long Night!" over the boss and the hero, sp-039), in the real build at 430x932 and 320x568
// with Large text, 2D and 3D, the same moments played again:
//   words   a hit's name, a call-out and "Tinderback falls!" / "Ember set · 2 left" together: one line of words near the hero
//           at a time (numbers aside), and the big word is read, whole, in the top HUD
//   banner  four of a boss's banners and a warning, with and without her cast bar: never on her body or yours, never on her
//           health bar's cast bar, words whole
//   pain    one death heals the foe in the frame: nothing floats, its frame says "Shared Pain: healed 15%"
// Usage: npm run build && node tools/herowords5zzzp.cjs [outDir]   (DIST=<dir> VIEWS=2d,3d SIZES=430x932,320x568 KINDS=...)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/herowords5zzzp'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const VIEWS = (process.env.VIEWS || '2d,3d').split(','), SIZES = (process.env.SIZES || '430x932,320x568').split(',');
const KINDS = (process.env.KINDS || 'words,banner,pain').split(',');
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
  T.foe = (v3, i) => {
    const s = window.__ember.scene(), c = s.game.canvas.getBoundingClientRect(), e = s.world.enemies[i], R = e.def.radius;
    if (v3) { const h = s.hd2d.foeHead(i), l = s.hd2d.project(e.x - R, e.y), r = s.hd2d.project(e.x + R, e.y); return { l: c.left + l.x, r: c.left + r.x, t: c.top + h.y, b: c.top + l.y }; }
    const v = s.cameras.main.worldView, k = c.width / v.width; return { l: c.left + (e.x - R - v.x) * k, r: c.left + (e.x + R - v.x) * k, t: c.top + (e.y - R * 1.5 - v.y) * k, b: c.top + (e.y + R - v.y) * k };
  };
  // The big word's own box (its words, not the strip), while it can be read.
  T.ding = () => { const d = document.getElementById('ding'), c = getComputedStyle(d); if (!d.classList.contains('show') || c.visibility === 'hidden' || +c.opacity < 0.05 || !d.textContent) return null; const g = document.createRange(); g.selectNodeContents(d); const q = g.getBoundingClientRect(); return { s: d.textContent, l: q.left, r: q.right, t: q.top, b: q.bottom }; };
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
    await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'coldmarrow'; h.tier = 4; h.fillBots = false; h.render(); document.getElementById('startBtn').click(); });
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
      await page.evaluate(() => { const s = window.__ember.scene(); window.__mine.length = 0; for (const f of s.floats) { f.life = 0; f.txt.setVisible(false); } s.hud.clearBanner(); });
      await page.waitForTimeout(300);
      if (kind === 'words') {
        const r = await page.evaluate(async (v3) => {
          const T = window.__t, s = window.__ember.scene(), w = s.world, p = w.player; window.__put('frostWarden', 10, -110);
          await T.wait(500);
          const hurt = (name, amount) => ({ type: 'playerHurt', amount, hero: 0, name });
          const falls = { type: 'namedKill', name: 'Tinderback, the Cold', x: p.x + 90, y: p.y - 60 }, set = { type: 'emberJob', stage: 'set', left: 2 };
          const plan = [[0, [hurt('Frost Jar!', 40)]], [0.15, [falls]], [2, [set]], [2.2, [hurt('Rimehound ×2!', 60)]], [3.2, [{ type: 'parry', x: p.x, y: p.y, hero: 0 }]], [3.4, [hurt('Ground Pound!', 60)]]];
          const t0 = w.time, seen = {}, both = {}; let most = 0, onHero = 0, inFight = 0, cut = 0, frames = 0;
          while (w.time - t0 < 5) {
            while (plan.length && w.time - t0 >= plan[0][0]) s.handleEvents(plan.shift()[1]);
            const me = T.hero(v3), near = { l: me.l - 60, r: me.r + 60, t: me.t - 70, b: me.b + 40 }, d = T.ding(); frames++;
            const all = (await T.words(v3)).filter((q) => !/^[+\d]/.test(q.s) && !/Warden/.test(q.s) && T.over(q, near));
            const frame = document.getElementById('target').getBoundingClientRect();
            if (d) { seen[d.s] = 1; if (T.over(d, near)) all.push(d); if (T.over(d, me)) onHero++; if (d.b > frame.bottom + 1) inFight++; if (d.l < 0 || d.r > innerWidth) cut++; }
            for (const q of all) seen[q.s] = 1;
            if (all.length > most) most = all.length;
            if (all.length > 1) both[all.map((q) => q.s).join(' + ')] = 1;
            if (d && !window['__s' + d.s[0]]) { window['__s' + d.s[0]] = 1; await window.__snap('words-' + d.s[0]); }
          }
          return { frames, most, onHero, inFight, cut, both: Object.keys(both), seen: Object.keys(seen) };
        }, v3);
        const want = ['Frost Jar!', 'Tinderback falls!', 'Ember set · 2 left', 'Rimehound ×2!', 'Ground Pound!'];
        ok(r.frames > 20 && r.most === 1 && !r.onHero && !r.inFight && !r.cut && want.every((q) => r.seen.includes(q)), `words: one line near the hero at a time, all of them seen ${JSON.stringify(r)}`);
      }
      if (kind === 'banner') {
        const r = await page.evaluate(async (v3) => {
          const T = window.__t, s = window.__ember.scene(), w = s.world, i = window.__put('nhevra', 10, -70, { hp: 1e6 }), e = w.enemies[i];
          w.bossIndex = i; w.player.coal = 0.4; await T.wait(900);
          const bad = {}, seen = [];
          const cases = {
            longNight: () => s.handleEvents([{ type: 'castStart', index: i, id: 'longNight', name: 'Long Night' }]),
            cracked: () => s.hud.banner('Cracked! Hit her now', 'Double damage for 2 s, then her Fury: Cold Floor'),
            taunt: () => s.hud.taunt('The Banked Queen', 'Sleep, little coal. The dark is kind.', {}),
            boil: () => s.hud.banner('She boils over in 20 s', 'Finish her before then, or she hits harder and harder'),
            warn: () => s.hud.warn('Snuffer Tide', 'Kill the Snuffers before they reach your coal'),
          };
          for (const cast of [false, true]) for (const k in cases) {
            s.hud.clearBanner(); await T.wait(120);
            const hold = setInterval(() => { if (cast) { e.castId = 'longNight'; e.castT = 1; e.castDur = 2; } else e.castId = ''; }, 8);
            await T.wait(150); cases[k](); await T.wait(700);
            const box = (z) => ({ l: z.left, r: z.right, t: z.top, b: z.bottom }), b = document.getElementById('banner'), q = b.getBoundingClientRect(), Q = box(q), tc = document.getElementById('tCast'), c = tc.hidden ? null : tc.getBoundingClientRect();
            const up = b.classList.contains('show') && getComputedStyle(b).visibility !== 'hidden', add = (n, v) => { if (v) (bad[n] ??= []).push(k + (cast ? '+cast' : '')); };
            add('not shown', !up); add('on boss', T.over(Q, T.foe(v3, i))); add('on hero', T.over(Q, T.hero(v3))); add('on cast bar', c && T.over(Q, box(c)));
            add('off screen', q.left < 0 || q.right > innerWidth);
            for (const id of ['bannerTitle', 'bannerSub']) { const z = document.getElementById(id), g = document.createRange(); g.selectNodeContents(z); const x = g.getBoundingClientRect(); if (z.offsetWidth) add('words cut', x.right > q.right + 1 || x.left < q.left - 1 || x.bottom > q.bottom + 1.5 || x.top < q.top - 1.5 || z.scrollHeight > z.clientHeight + 2); }
            seen.push(`${k}${cast ? '+cast' : ''} ${Math.round(q.top)}-${Math.round(q.bottom)}`);
            await window.__snap(`banner-${k}${cast ? '-cast' : ''}`);
            clearInterval(hold);
          }
          e.castId = ''; w.bossIndex = -1; s.hud.clearBanner();
          const f = T.foe(v3, i); return { bad, seen, boss: `${Math.round(f.t)}-${Math.round(f.b)}` };
        }, v3);
        ok(!Object.keys(r.bad).length, `banner: clear of the boss, the hero and her cast bar ${JSON.stringify(r)}`);
      }
      if (kind === 'pain') {
        const r = await page.evaluate(async (v3) => {
          const T = window.__t, s = window.__ember.scene(), w = s.world;
          const had = w.omens.includes('sharedPain'); if (!had) w.omens.push('sharedPain');
          const a = window.__put('frostWarden', 160, 90); window.__put('frostWarden', 10, -60); window.__put('frostWarden', -120, 130);
          await T.wait(400);
          w.events.length = 0; w.omensOnKill(w.enemies[a]); const ev = w.events.filter((q) => q.omen); w.events.length = 0; s.handleEvents(ev);
          const floats = {}, says = {}; const t0 = w.time;
          for (let n = 0; n < 200 && w.time - t0 < 1.5; n++) {
            for (const q of await T.words(v3)) if (/Shared|%/.test(q.s)) floats[q.s] = 1;
            const z = document.getElementById('tPhase'); if (z.textContent) says[z.textContent] = z.getBoundingClientRect().right <= innerWidth;
            if (n === 4) await window.__snap('pain');
          }
          if (!had) w.omens.splice(w.omens.indexOf('sharedPain'), 1);
          return { healed: ev.length, floats: Object.keys(floats), says };
        }, v3);
        ok(r.healed >= 2 && !r.floats.length && r.says['Shared Pain: healed 15%'], `pain: nothing floats, the frame says it ${JSON.stringify(r)}`);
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
