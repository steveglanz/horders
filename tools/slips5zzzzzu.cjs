// Batch 16 step 5zzzzzu (5zzzzzq panel, 25 Dec 2026): the slips that panel found, in the real build.
//   fire    Turning Fire: the floor in its cones is tinted evenly (no bare stripes that read as gaps) and the safe wedge is bare (3D)
//   marks   while the boss's name stands on her health bar, no mark for her next step crosses its letters (2D)
//   clear   "Cleared! +75 health" with the Sealed Jar's banner up: the two never touch while the word can be read (2D)
//   key     back from a Key the big button starts the next Key; picking a tier puts the plain delve back (2D)
//   class   the five class names on the Hero tab are in one hand, and none runs off its cloth (2D)
//   arena   your hero at the far wall of the Ashvents arena stands clear of the boss's bar (3D)
// The Taster's Ring line: tests/ring-score-5zzy.test.ts.
// Usage: npm run build && node tools/slips5zzzzzu.cjs <outDir>   (KINDS=  SIZES=320x568,430x932  DIST=<dir>  DSF=2). About a minute.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/slips5zzzzzu');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const hero = (f) => fs.readFileSync(path.join(__dirname, 'heroes', `${f}.json`), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const KINDS = (process.env.KINDS || 'fire,arena,marks,clear,key,class').split(','), SIZES = (process.env.SIZES || '320x568,430x932').split(',').map((s) => s.split('x').map(Number));
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

async function open(b, [W, H], view, save = 'hero-t8', large = W < 390) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +(process.env.DSF || 1), isMobile: true, hasTouch: true });
  await ctx.route(/supabase\.co|challenges\.cloudflare\.com/, (r) => r.abort());
  await ctx.addInitScript(([s, l]) => { localStorage.setItem('horders.hero.v1', s); localStorage.setItem('horders.display.v1', JSON.stringify(l ? { text: 'large' } : {})); }, [hero(save), large]);
  const page = await ctx.newPage(); page.on('pageerror', (e) => ok(false, `page error ${e.message}`));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&god=1&hd2d=${view === '3d' ? 1 : 0}`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  return { ctx, page };
}
/** A delve in play; `boss`: straight into that boss's arena, with her up. */
async function run(b, size, view, boss, dungeon = 'kiln', tier = 3, party) {
  const o = await open(b, size, view), page = o.page;
  await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 3; h.render(); document.getElementById('startBtn').click(); });
  await runStarted(page, { ticks: 3, timeout: 90000 });
  if (!boss) return o;
  await page.evaluate(([route, d, t, p]) => {
    const s = window.__ember.scene(); window.__old = s.world;
    s.scene.restart({ opts: { seed: 7, cls: 'emberwright', dungeon: d, tier: t, heroLevel: 8, unlockLevel: 12, runsDone: 30, route: [route], ...(p ? { party: p, partySize: 1 + p.length, fillBots: p.length } : {}), invulnerable: true }, hud: s.hud, onEnd: () => {} });
  }, [boss, dungeon, tier, party]);
  await page.waitForFunction(([v3, k]) => {
    const s = window.__ember.scene(), w = s?.world; if (!w || w === window.__old || (v3 && !s.hd2d)) return false;
    if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0);
    s.autopilot = false; return w.enemies.some((e) => e.alive && e.kind === k);
  }, [view === '3d', boss], { timeout: 90000, polling: 50 });
  return o;
}

const RUNS = {
  async fire(b, size, tag) {
    const o = await run(b, size, '3d', 'kilnMother'), page = o.page;
    // Her four cones, as World lays them (KILN_TURN), held 0.9 s in, with her and your hero mid-room.
    await page.evaluate(() => {
      const s = window.__ember.scene(), w = s.world, e = w.enemies.find((q) => q.kind === 'kilnMother'), i = w.enemies.indexOf(e), p = w.player;
      const arc = (70 * Math.PI) / 180;
      w.bossVariant = 'turning'; w.telegraphs.forEach((t) => { t.alive = false; });
      p.x = p.px = 40; p.y = p.py = 70; e.x = e.px = 0; e.y = e.py = 0; w.turnDir = 1;
      for (let k = 0; k < 4; k++) w.addTelegraph('cone', 0, 0, 900, Math.PI / 2 + k * arc, arc, 2.2 + k * 0.7, 0, 'hit', i);
      w.telegraphs.filter((t) => t.alive).forEach((t) => { t.t = 0.9; });
      w.step = () => {}; w.enemies.forEach((q) => { if (q !== e && q.alive) q.alive = false; });
    });
    await page.waitForTimeout(1500);
    const shot = async (name) => (await page.screenshot(name ? { path: `${out}/${name}.png` } : {})).toString('base64');
    const on = await shot(`${tag}-fire`);
    await page.evaluate(() => { const seen = new Set(); window.__ember.scene().hd2d.inspect().scene.traverse((m) => { if (m.material?.map?.image?.width >= 512 && m.material.polygonOffset && m.visible) seen.add(m.material); }); for (const m of seen) { Object.defineProperty(m, 'opacity', { get: () => 0, set() {} }); } });
    await page.waitForTimeout(700);
    const off = await shot();
    const r = await page.evaluate(async ([a, z]) => {
      const px = async (d) => { const m = new Image(); m.src = `data:image/png;base64,${d}`; await m.decode(); const c = document.createElement('canvas'); c.width = m.width; c.height = m.height; const k = c.getContext('2d', { willReadFrequently: true }); k.drawImage(m, 0, 0); return k.getImageData(0, 0, c.width, c.height); };
      const A = await px(a), Z = await px(z), v = window.__ember.scene().hd2d, bar = document.getElementById('actionbar').getBoundingClientRect(), dpr = A.width / innerWidth;
      const pink = [], safe = [];
      for (let ang = 0; ang < 360; ang += 4) for (let d = 110; d < 240; d += 7) {
        const from = (((ang - 90 + 35) % 360) + 360) % 360, edge = Math.min(from % 70, 70 - (from % 70)); // cones run 70 degrees each from 55 on
        if (from < 280 ? edge < 5 : from < 288 || from > 352) continue;
        const q = v.project(d * Math.cos((ang * Math.PI) / 180), d * Math.sin((ang * Math.PI) / 180));
        if (!q || q.x < 4 || q.x > innerWidth - 4 || q.y < 170 || q.y > innerHeight - 4 || (q.x > bar.left - 6 && q.y > bar.top - 30)) continue;
        const i = 4 * (Math.round(q.y * dpr) * A.width + Math.round(q.x * dpr));
        (from < 280 ? pink : safe).push(A.data[i + 2] - Z.data[i + 2]); // blue: the brick has least of it, the mark most
      }
      const at = (l, f) => l.sort((x, y) => x - y)[Math.floor(l.length * f)];
      const high = at(pink, 0.8);
      return { n: [pink.length, safe.length], bare: Math.round((100 * pink.filter((q) => q < 0.4 * high).length) / pink.length), mid: at(pink, 0.5), high, safe: at(safe, 0.5) };
    }, [on, off]);
    // (Eggs, the boss and your hero stand in the cones, and fires flicker: some looks land on those in any build.)
    ok(r.n[0] > 60 && r.n[1] > 10 && r.bare < 35 && r.safe < 0.4 * r.mid, `(${tag}) fire: ${r.bare}% of the floor in the cones looks bare; tint mid ${r.mid}, high ${r.high}, safe floor ${r.safe} (${r.n} looks)`);
    return o;
  },
  async arena(b, size, tag) {
    const o = await run(b, size, '3d', 'ysmeret', 'ashvents', 9, [{ cls: 'bulwark', name: 'Bulwark' }, { cls: 'lumen', name: 'Lumen' }, { cls: 'duskblade', name: 'Cutwick' }]), page = o.page;
    const r = [];
    for (const [n, spot] of [[0, -1, 0.55, 0.05], [0, -1, 0, -0.6], [-0.5, -0.84, 0.4, 0.2]].entries()) {
      r.push(await page.evaluate(async ([x, y, bx, by]) => {
        const s = window.__ember.scene(), w = s.world, e = w.enemies.find((q) => q.kind === 'ysmeret'), p = w.player, R = w.arenaR - 30;
        const step = (w.__step ??= w.step.bind(w));
        w.step = (...a) => { const q = step(...a); p.x = p.px = x * R; p.y = p.py = y * R; e.x = e.px = bx * R; e.y = e.py = by * R; return q; };
        await new Promise((f) => setTimeout(f, 2600));
        const q = s.hd2d.project(p.x, p.y), t = document.getElementById('target').getBoundingClientRect(), c = s.game.canvas.getBoundingClientRect();
        const feet = q.y + c.top, tall = s.hd2d.heroPx?.(); // project gives the feet
        return { feet: Math.round(feet), head: Math.round(feet - (tall ?? 64)), tall, bar: Math.round(t.bottom) };
      }, spot));
      await page.screenshot({ path: `${out}/${tag}-arena${n}.png` });
    }
    // (The camera may give up 16 px of your hero's room for the boss: WATCH.give, client/GameScene.ts.)
    ok(r.every((q) => q.head >= q.bar - 16), `(${tag}) arena: ${JSON.stringify(r)}`);
    return o;
  },
  async marks(b, size, tag) {
    const o = await run(b, size, '2d', 'kilnMother'), page = o.page;
    await page.waitForTimeout(3500);
    const r = await page.evaluate(async () => {
      const s = window.__ember.scene(), hud = s.hud; hud.clearBanner?.();
      hud.banner('The Kiln Mother', 'Mind the pots.'); await new Promise((f) => setTimeout(f, 500));
      const t = document.getElementById('target'), who = document.getElementById('tPct').getBoundingClientRect(), bar = document.getElementById('tFill').parentElement.getBoundingClientRect();
      const mid = (bar.top + bar.bottom) / 2, marks = [...document.querySelectorAll('#tNotches i')].map((i) => i.getBoundingClientRect());
      // The letters stand about 5 px each side of the bar's middle.
      return { said: t.classList.contains('said'), marks: marks.length, cross: marks.filter((m) => m.top < mid + 4 && m.bottom > mid - 5).length, tall: marks.map((m) => Math.round(m.height)), w: Math.round(who.width) };
    });
    await page.screenshot({ path: `${out}/${tag}-marks.png` });
    ok(r.said && r.marks > 1 && r.cross === 0, `(${tag}) marks: ${JSON.stringify(r)}`);
    return o;
  },
  async clear(b, size, tag) {
    const o = await run(b, size, '2d'), page = o.page;
    await page.waitForTimeout(3500);
    let worst = { gap: 999 };
    for (const [first, wait] of [['word', 0], ['word', 500], ['word', 1100], ['banner', 300]]) {
      const r = await page.evaluate(async ([first, wait]) => {
        const s = window.__ember.scene(), hud = s.hud, d = document.getElementById('ding'), n = document.getElementById('banner'); s.warp = 0;
        hud.clearBanner(); await new Promise((f) => setTimeout(f, 1600));
        const word = () => hud.ding('Cleared! +75 health'), jar = () => hud.banner('A Sealed Jar', 'Stand on it to break it, or walk on.');
        (first === 'word' ? word : jar)(); await new Promise((f) => setTimeout(f, wait)); (first === 'word' ? jar : word)();
        let gap = 999, at = 0; const t0 = performance.now();
        while (performance.now() - t0 < 1700) {
          await new Promise((f) => requestAnimationFrame(f));
          const a = d.getBoundingClientRect(), b = n.getBoundingClientRect();
          if (+getComputedStyle(d).opacity < 0.15 || +getComputedStyle(n).opacity < 0.15) continue;
          const g = Math.max(a.top - b.bottom, b.top - a.bottom); if (g < gap) { gap = Math.round(g); at = Math.round(performance.now() - t0); }
        }
        return { gap, at, first, wait };
      }, [first, wait]);
      if (r.gap < worst.gap) worst = r;
    }
    // Boxes, not letters: each line has a few px of its own over and under its words.
    ok(worst.gap >= -4, `(${tag}) clear: least room between them ${JSON.stringify(worst)}`);
    return o;
  },
  async key(b, size, tag) {
    const o = await open(b, size, '2d', 'hero-h10-keys'), page = o.page;
    const say = () => page.evaluate(() => { const e = document.getElementById('startBtn'), g = e.querySelector('.go-at'); return { text: e.textContent, fits: g.scrollWidth <= g.clientWidth + 1 && e.scrollWidth <= e.clientWidth + 1 }; });
    const before = await say();
    await page.evaluate(() => { const h = window.__ember.hub(); h.onKey(); });
    await runStarted(page, { ticks: 3, timeout: 90000 });
    const back = async () => { await page.evaluate(() => document.getElementById('menuBtn').click()); await page.waitForTimeout(600); };
    await back(); const after = await say();
    await page.screenshot({ path: `${out}/${tag}-key.png` });
    await page.locator('#startBtn').tap(); await runStarted(page, { ticks: 3, timeout: 90000 });
    const lvl = await page.evaluate(() => window.__ember.scene().world.summary().keyLevel ?? 0);
    await back();
    await page.evaluate(() => { const t = document.querySelector('#tiers [data-t].on') ?? document.querySelector('#tiers [data-t]'); t.click(); });
    const plain = await say();
    ok(!/Key/.test(before.text) && /Key \+\d+$/.test(after.text) && after.fits && lvl === Number(/\+(\d+)$/.exec(after.text)?.[1]) && !/Key/.test(plain.text), `(${tag}) key: "${before.text}", then "${after.text}" (fits ${after.fits}) starts Key +${lvl}, after a tier "${plain.text}"`);
    return o;
  },
  async class(b, size, tag) {
    const said = []; let o, good = true;
    for (const large of [false, true]) {
      if (o) await o.ctx.close();
      o = await open(b, size, '2d', 'hero-t8', large);
      await o.page.evaluate(async () => { window.__ember.hub().go('hero'); await document.fonts.ready; }); await o.page.waitForTimeout(500);
      const r = await o.page.evaluate(() => [...document.querySelectorAll('#classes .cls b')].map((e) => { const c = getComputedStyle(e), q = e.getBoundingClientRect(), p = e.closest('.cls').getBoundingClientRect(); return { hand: `${c.fontFamily.split(',')[0]} ${c.fontSize}`, in: q.left >= p.left && q.right <= p.right }; }));
      await o.page.screenshot({ path: `${out}/${tag}-class${large ? '-large' : ''}.png` });
      const hands = [...new Set(r.map((q) => q.hand))]; good &&= r.length === 5 && hands.length === 1 && r.every((q) => q.in);
      said.push(`${large ? 'Large' : 'normal'} ${hands.join(' + ')}${r.every((q) => q.in) ? '' : ', one runs off'}`);
    }
    ok(good, `(${tag}) class: ${said.join('; ')}`);
    return o;
  },
};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const jobs = KINDS.flatMap((k) => SIZES.map((s) => [s, k]));
  await Promise.all([0, 1, 2].map(async () => {
    for (let j; (j = jobs.shift());) {
      const tag = `${j[0][0]}`;
      try { await (await RUNS[j[1]](b, j[0], tag)).ctx.close(); } catch (e) { ok(false, `(${tag}) ${j[1]}: ${e.message.split('\n')[0]}`); }
    }
  }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
