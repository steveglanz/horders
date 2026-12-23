// Batch 16 step 5zzzh (5zzzb panel, 23 Dec 2026, sp-045-pileup.png: at the Banked Queen a banner, "Cinder Mark!", "Long
// Night!", "Being Frozen!" and two heals sat on the hero at once), in the real build at 430x932 and 320x568 with Large
// text, 2D and 3D, the same moment played again:
//   names  three named hits within a second and three heals under the Long Night warning: never two hit names at once,
//          never two heals of yours, neither on your figure, on each other or on the banner; the worst hit is named first
//   pain   one death heals three tough foes round you: one "Shared Pain +15%", clear of your figure
//   coal   the Long Night line says what your coal is and what widens it now (embers, Snuffers), whole, in 2 lines
// Usage: npm run build && node tools/bosswords5zzzh.cjs [outDir]   (DIST=<dir> VIEWS=2d,3d SIZES=430x932,320x568 KINDS=...)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/bosswords5zzzh'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const VIEWS = (process.env.VIEWS || '2d,3d').split(','), SIZES = (process.env.SIZES || '430x932,320x568').split(',');
const KINDS = (process.env.KINDS || 'names,pain,coal').split(',');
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
      if (kind === 'coal' && v3) continue; // a page element, the same in both views
      await page.evaluate(() => { const s = window.__ember.scene(); window.__mine.length = 0; for (const f of s.floats) { f.life = 0; f.txt.setVisible(false); } s.hud.clearBanner(); });
      await page.waitForTimeout(300);
      if (kind === 'names') {
        const r = await page.evaluate(async (v3) => {
          const T = window.__t, s = window.__ember.scene(), w = s.world, p = w.player, i = window.__put('nhevra', 10, -110, { hp: 1e6 });
          await T.wait(500);
          const HITS = /^(Cinder Mark|Long Night|Being Frozen|Feather Cut)!$/, bad = {}, seen = {}, said = [];
          const hurt = (name, amount) => ({ type: 'playerHurt', amount, hero: 0, name }), heal = (amount) => ({ type: 'heal', x: p.x, y: p.y, amount });
          const warn = () => { const e = document.getElementById('banner'); if (!e.classList.contains('show')) s.handleEvents([{ type: 'castStart', index: i, id: 'longNight', name: 'Long Night' }]); s.hud.bannerTimer = performance.now() + 60000; };
          // [game seconds in, what lands]: the panel's three names and heals, then a lighter hit right after a worse one.
          const plan = [[0, [hurt('Cinder Mark!', 40)]], [0.2, [heal(43)]], [0.35, [hurt('Long Night!', 90)]], [0.8, [heal(87)]], [0.95, [hurt('Being Frozen!', 3)]], [1.3, [hurt('Being Frozen!', 3)]], [1.5, [heal(20)]], [2.4, [hurt('Feather Cut!', 30)]]];
          warn(); await T.frames(2);
          const t0 = w.time; let frames = 0, settled = 0, mostNames = 0, mostHeals = 0, shot = false, popped = 0;
          for (let n = 0; n < 400 && w.time - t0 < 3.6; n++) {
            while (plan.length && w.time - t0 >= plan[0][0]) { s.handleEvents(plan.shift()[1]); popped = w.time; }
            warn();
            const all = await T.words(v3), me = T.hero(v3), q = document.getElementById('banner').getBoundingClientRect(), ban = { l: q.left, r: q.right, t: q.top, b: q.bottom };
            const hits = all.filter((o) => HITS.test(o.s)), heals = all.filter((o) => /^\+\d+$/.test(o.s)); frames++;
            mostNames = Math.max(mostNames, hits.length); mostHeals = Math.max(mostHeals, heals.length);
            for (const h of hits) { seen[h.s] = 1; if (said[said.length - 1] !== h.s) said.push(h.s); }
            const add = (k, c) => { if (c) bad[k] = (bad[k] || 0) + 1; };
            // (A word pops in at 1.7 times its size for 0.14 s: where it stands is read once it has settled.)
            if (w.time - popped < 0.2) continue; settled++;
            add('name on hero', hits.some((o) => T.over(o, me))); add('heal on hero', heals.some((o) => T.over(o, me)));
            add('on banner', [...hits, ...heals].some((o) => T.over(o, ban))); add('name on heal', hits.some((o) => heals.some((z) => T.over(o, z))));
            if (!shot && w.time - t0 > 1.05) { shot = true; await window.__snap('names'); }
          }
          return { frames, settled, mostNames, mostHeals, said, bad };
        }, v3);
        ok(r.settled > 10 && r.mostNames === 1 && r.mostHeals === 1 && !Object.keys(r.bad).length && r.said.join() === 'Cinder Mark!,Long Night!,Being Frozen!,Feather Cut!', `names: one hit name and one heal at a time, off the hero ${JSON.stringify(r)}`);
      }
      if (kind === 'pain') {
        const r = await page.evaluate(async (v3) => {
          const T = window.__t, s = window.__ember.scene(), w = s.world;
          if (!w.omens.includes('sharedPain')) w.omens.push('sharedPain');
          const a = window.__put('frostWarden', 60, 60), foes = [window.__put('frostWarden', 10, -14), window.__put('frostWarden', 150, 40), window.__put('frostWarden', -120, 130)];
          await T.wait(300);
          w.events.length = 0; w.omensOnKill(w.enemies[a]); const ev = w.events.filter((e) => e.omen); w.events.length = 0; s.handleEvents(ev);
          let most = 0, on = 0, frames = 0; const t0 = w.time;
          for (let n = 0; n < 200 && w.time - t0 < 1.5; n++) {
            const all = (await T.words(v3)).filter((q) => /^Shared Pain/.test(q.s)), me = T.hero(v3); frames++;
            most = Math.max(most, all.length); if (all.some((q) => T.over(q, me))) on++;
            if (n === 4) await window.__snap('pain');
          }
          w.omens.splice(w.omens.indexOf('sharedPain'), 1);
          return { healed: ev.length, tough: foes.map((k) => w.enemies[k].def.rank), frames, most, on };
        }, v3);
        ok(r.healed === 3 && r.most === 1 && r.on === 0, `pain: one death, three foes healed, said once, off the hero ${JSON.stringify(r)}`);
      }
      if (kind === 'coal') {
        const r = await page.evaluate(async () => {
          const T = window.__t, s = window.__ember.scene(), w = s.world, i = window.__put('nhevra', 10, -110, { hp: 1e6 }), out = {};
          const say = async (k) => {
            s.hud.clearBanner(); await T.wait(300); w.player.coal = 0.4;
            s.handleEvents([{ type: 'castStart', index: i, id: 'longNight', name: 'Long Night' }]); await T.wait(400);
            const e = document.getElementById('bannerSub'), z = document.createRange(); z.selectNodeContents(e);
            const q = z.getBoundingClientRect(), b = document.getElementById('banner').getBoundingClientRect(), lh = parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.2;
            out[k] = { says: e.textContent, lines: Math.round(q.height / lh), whole: q.left >= 0 && q.right <= innerWidth && q.right <= b.right + 1 && q.bottom <= b.bottom + 1 && e.scrollWidth <= e.clientWidth + 1 };
            await window.__snap('coal-' + k);
          };
          await say('none');
          window.__put('snuffer', 120, 60); await say('snuffer');
          w.driftEmbers = [{ x: w.player.x + 150, y: w.player.y }]; await say('embers'); w.driftEmbers = [];
          return out;
        });
        ok(Object.values(r).every((q) => /light round you/.test(q.says) && q.whole && q.lines <= 2) && /Kill Snuffers/.test(r.snuffer.says) && /over embers/.test(r.embers.says), `coal: the line says what your coal is and what widens it ${JSON.stringify(r)}`);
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
