// Batch 16 step 5zzzza (5zzzt panel, 23 Dec 2026): small things, checked in the real build on a phone.
//   doors  the run starts between the Kiln's two doors (step 5zzzzc), and the "Two doors" line says which side each is on, whole on the screen; the open Map names Hard and Easy
//   fade   a banner standing on the foe's name comes and goes at once: no half-faded words over the name
//   fell   once the run's boss has fallen no helper's bar takes the frame, and no helper wears a name or bar
//   heat   the Heat tip says what builds it
//   town   Large text makes every town sign's words at least 12% wider, no sign on another or off the screen; the
//          shut Journal wears its name, and a tap on it says when it opens
// The chest's line is in tests/smallthings-5zzzza.test.ts (its fit: tools/bestfind5zzn.cjs).
// Usage: npm run build && node tools/smallthings5zzzza.cjs <outDir>   (KINDS=doors,...  VIEWS=2d,3d  DIST=<dir>). About a minute.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/smallthings5zzzza');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const T4 = fs.readFileSync(path.join(__dirname, 'heroes/hero-t4.json'), 'utf8'), T8 = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const P320 = [320, 568], P390 = [390, 844], P430 = [430, 932];
// A run kind opens one delve and checks all of `kinds` in it, in order.
const RUNS = [
  [['doors'], P430, '3d'], [['fell'], P430, '3d'],
  [['doors'], P320, '2d'], [['doors'], P430, '2d'],
  [['fade', 'heat', 'fell'], P320, '2d'], [['fade', 'heat', 'fell'], P430, '2d'],
  [['town'], P320, '2d'], [['town'], P390, '2d'], [['town'], P430, '2d'],
];
const KINDS = process.env.KINDS?.split(','), VIEWS = process.env.VIEWS?.split(',');
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

async function open(b, [W, H], view, save, large) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([s, l]) => { localStorage.setItem('horders.hero.v1', s); localStorage.setItem('horders.display.v1', JSON.stringify(l ? { text: 'large' } : {})); }, [save, large]);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(600);
  return { ctx, page, errs };
}

async function town(b, size) {
  const seen = {};
  for (const large of [false, true]) {
    const { ctx, page, errs } = await open(b, size, '2d', T4, large);
    const tag = `town ${size.join('x')}${large ? ' Large' : ''}`;
    const r = await page.evaluate(() => {
      const ps = [...document.querySelectorAll('#townPlates .town-plate')].map((e) => ({ n: e.dataset.b || e.dataset.dark || 'hearth', q: e.getBoundingClientRect(), px: parseFloat(getComputedStyle(e).fontSize), t: e.querySelector('.tn').getBoundingClientRect().width }));
      const on = [];
      ps.forEach((a, i) => ps.slice(i + 1).forEach((c) => { if (Math.min(a.q.right, c.q.right) - Math.max(a.q.left, c.q.left) > 1 && Math.min(a.q.bottom, c.q.bottom) - Math.max(a.q.top, c.q.top) > 1) on.push(`${a.n}/${c.n}`); }));
      return { w: Object.fromEntries(ps.map((p) => [p.n, Math.round(p.q.width)])), t: Object.fromEntries(ps.map((p) => [p.n, Math.round(p.t)])), px: ps[0].px, on, off: ps.filter((p) => p.q.left < 0 || p.q.right > innerWidth).map((p) => p.n), scale: document.getElementById('townScene').getBoundingClientRect().width / 192, delve: document.getElementById('startBtn').getBoundingClientRect().bottom <= innerHeight };
    });
    await page.screenshot({ path: path.join(out, `${tag.replace(/ /g, '-')}.png`) });
    seen[large] = r;
    ok(!r.on.length && !r.off.length && r.delve && r.scale === (size[0] < 375 ? 1.5 : 2), `(${tag}) no sign on another or off the screen ${JSON.stringify(r)}`);
    const said = await page.evaluate(() => { const e = document.querySelector('[data-dark="journal"]'); if (!e) return 'no sign'; e.click(); return `${e.innerText.split('\n')[0]}: ${document.getElementById('townSay').textContent}`; });
    ok(/^Journal: .*The Journal opens when you fell/.test(said), `(${tag}) the shut Journal: ${said}`);
    ok(!errs.length, `(${tag}) no page errors ${errs.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }
  const wide = Object.keys(seen.false.t).map((k) => [k, seen.true.t[k] / seen.false.t[k]]);
  ok(wide.every(([, k]) => k >= 1.12) && seen.true.px >= seen.false.px + 4, `(town ${size.join('x')}) Large grows the signs' words: ${wide.map(([n, k]) => `${n} ${k.toFixed(2)}`).join(', ')}`);
}

async function delve(b, kinds, size, view) {
  const tag = `${size.join('x')} ${view}${size[0] < 400 ? ' Large' : ''}`, doors = kinds[0] === 'doors';
  const { ctx, page, errs } = await open(b, size, view, doors ? T8 : T4, size[0] < 400);
  const shot = (n) => page.screenshot({ path: path.join(out, `${n}-${tag.replace(/ /g, '-')}.png`) });
  try {
    await page.evaluate((d) => { const h = window.__ember.hub(); h.dungeon = d ? 'kiln' : 'coldmarrow'; h.tier = d ? 5 : 4; h.render(); document.getElementById('startBtn').click(); }, doors);
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 90000 });
    if (view === '3d') await page.waitForFunction(() => window.__ember.look3d(), null, { timeout: 90000 });
    await runStarted(page, { ticks: 3, timeout: 90000 });
    for (const kind of kinds) {
      if (KINDS && !KINDS.includes(kind)) continue;
      if (kind === 'doors') {
        const r = await page.evaluate(() => {
          const s = window.__ember.scene(), w = s.world, e = document.getElementById('ipop'), [t, u] = e ? [...e.children] : [];
          const at = (role) => { const p = w.halls.packs.find((q) => q.fork === role); return p.x; };
          const wide = t && Math.max(t.scrollWidth, u.offsetWidth);
          return { up: !!e && !e.hidden, title: t?.textContent, sub: u?.textContent, arrow: !document.getElementById('hallsArrow').hidden, lines: Math.round(u.offsetHeight / 18), side: at('easy') < at('hard') ? 'left' : 'right', fits: wide <= innerWidth && t.offsetHeight < 60 };
        });
        await shot('doors');
        ok(r.up && r.title === 'Two doors: pick one' && r.sub.startsWith(r.side === 'left' ? 'Left is Easy: ' : 'Left is Hard: ') && !r.arrow && r.fits, `(${tag}) doors: ${JSON.stringify(r)}`);
        await page.locator('#hallsMapBtn').tap();
        await page.waitForTimeout(500);
        const marks = await page.evaluate(() => [...document.querySelectorAll('[data-marks]')].map((e) => e.dataset.marks).join());
        await shot('map');
        ok(/Hard/.test(marks) && /Easy/.test(marks), `(${tag}) map: ${marks}`);
      } else if (kind === 'heat') {
        const q = await page.locator('#heat').boundingBox(), cdp = await ctx.newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: q.x + q.width / 2, y: q.y + q.height / 2 }] });
        await page.waitForTimeout(600);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        const t = await page.evaluate(() => document.getElementById('tip')?.textContent ?? '');
        ok(/It fills on its own/.test(t), `(${tag}) heat: ${t}`);
      } else {
        // The run's own foes away; the Queen and two Snuffers stand by your hero, put back after every step of the sim.
        await page.evaluate(() => {
          const s = window.__ember.scene(), w = s.world;
          if (window.__pin) return;
          const X = w.player.x, Y = w.player.y, i = w.spawn('nhevra', X, Y - 130), sn = [w.spawn('snuffer', X - 70, Y - 60), w.spawn('snuffer', X + 70, Y - 60)];
          window.__pin = { i, sn, down: false };
          const pin = () => {
            w.bossIndex = i; w.player.x = w.player.px = X; w.player.y = w.player.py = Y; w.phase = 'fight';
            w.enemies.forEach((q, k) => { if (k !== i && !sn.includes(k)) q.alive = false; });
            const e = w.enemies[i]; e.alive = !window.__pin.down; e.hp = e.maxHp * 0.9; e.x = e.px = X; e.y = e.py = Y - 130; e.gcd = 9; e.castId = '';
            sn.forEach((k, n) => { const q = w.enemies[k]; q.alive = true; q.hp = q.maxHp * 0.63; q.ward = 0; q.x = q.px = X + (n ? 70 : -70); q.y = q.py = Y - 60; q.castId = ''; });
            for (const l of [w.telegraphs, w.strikes, w.zones]) l.forEach((q) => { q.alive = false; });
          };
          const step = w.step.bind(w); w.step = (...a) => { const r = step(...a); pin(); return r; };
          pin();
        });
        await page.waitForFunction(() => !document.getElementById('target').hidden, null, { timeout: 20000 });
        if (kind === 'fade') {
          const r = await page.evaluate(async () => {
            const h = window.__ember.scene().hud, b = document.getElementById('banner'), f = () => new Promise((res) => requestAnimationFrame(res));
            h.clearBanner(); for (let n = 0; n < 40; n++) await f();
            h.banner('The Banked Queen', 'Someone in each gold vent.');
            let half = 0, full = 0;
            const t0 = performance.now(); let shut = false;
            while (performance.now() - t0 < 2400) {
              await f();
              if (!shut && performance.now() - t0 > 1200) { shut = true; h.bannerNext = undefined; h.bannerTimer = 1; }
              const o = +getComputedStyle(b).opacity, a = b.getBoundingClientRect(), q = document.getElementById('tName').getBoundingClientRect();
              if (!b.classList.contains('head') || Math.min(a.bottom, q.bottom) - Math.max(a.top, q.top) < 2) continue;
              if (o > 0.97) full++; else if (o > 0.03) half++;
            }
            return { full, half };
          });
          ok(r.full > 3 && !r.half, `(${tag}) fade: frames whole ${r.full}, half-faded over the name ${r.half}`);
        } else {
          const look = () => page.evaluate(() => {
            const s = window.__ember.scene(), t = document.getElementById('target');
            return { frame: t.hidden ? '' : document.getElementById('tName').textContent, names: (s.hd2d ? s.barRecs.filter((p) => p.named && /Snuffer/.test(p.name)) : s.plates.filter((p) => p.visible && /Snuffer/.test(p.text))).length, bars: s.barRecs.length };
          });
          const before = await look();
          await page.evaluate(() => { const s = window.__ember.scene(), e = s.world.enemies[window.__pin.i]; window.__pin.down = true; e.alive = false; s.handleEvents([{ type: 'kill', x: e.x, y: e.y, kind: 'nhevra' }]); });
          await page.waitForTimeout(view === '3d' ? 1500 : 700);
          const after = await look();
          await shot('fell');
          ok(before.frame && !after.frame && !after.names && !after.bars, `(${tag}) fell: ${JSON.stringify({ before, after })}`);
        }
      }
    }
  } catch (e) { ok(false, `(${tag} ${kinds}) ${e.message.split('\n')[0]}`); await shot('error').catch(() => {}); }
  ok(!errs.length, `(${tag}) no page errors ${errs.slice(0, 2).join(' | ')}`);
  await ctx.close();
}
(async () => {
  const b = await chromium.launch();
  const todo = RUNS.filter(([k, , v]) => (!KINDS || k.some((q) => KINDS.includes(q))) && (!VIEWS || VIEWS.includes(v)));
  await Promise.all([0, 1, 2].map(async () => { while (todo.length) { const [k, size, v] = todo.shift(); if (k[0] === 'town') await town(b, size); else await delve(b, k, size, v); } }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
