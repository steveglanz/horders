// Batch 16 step 5zzzy (5zzzt panel, 23 Dec 2026: the ember room's gold ring under the tip and the foe's frame, sp-014-r1e; the
// Banked Queen behind her own frame in 3D, sp-3d-005-q5; banners over Cousin Fork's name and health bar, cas-017-slam,
// cas-024-b3), in the real build at 430x932 and 320x568 with Large text, 2D and 3D, the same moments played again:
//   order   Cinder Mark's order with chips of your own up, the Queen a cast away straight above you: her name and health bar
//           in sight, and most of her clear of the top HUD (worst of 5 distances; UP below)
//   says    a boss's banners, a warning, "Felled by ..." and a big word, with and without her cast bar: her name, health bar
//           and cast bar in sight, but for up to 0.2 s (two HUD ticks) as a word or chip comes or goes; and all as it was once they are gone
//   ember   carrying an ember, your hero stood at 16 spots round the brazier: it is in sight, or the arrow is up
// Usage: npm run build && node tools/topclear5zzzy.cjs [outDir]   (DIST=<dir> VIEWS=2d,3d SIZES=430x932,320x568 KINDS=...; ~2 min, split it with them)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/topclear5zzzy'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const VIEWS = (process.env.VIEWS || '2d,3d').split(','), SIZES = (process.env.SIZES || '430x932,320x568').split(',');
const KINDS = (process.env.KINDS || 'order,says,ember').split(',');
/** Most of her body the top HUD may cover with an order up. A 320 phone has little room between its bars (bossclear5zzo.cjs): main hides all of her there. */
const UP = { '430x932': 0.1, '320x568': 0.6 };
const SAVE = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

const HELP = () => {
  const T = window.__t = {}, $ = (i) => document.getElementById(i);
  T.frames = (n) => new Promise((res) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : res()); f(); });
  T.wait = (ms) => new Promise((res) => setTimeout(res, ms));
  const over = (a, b) => !!a && !!b && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1.5;
  const box = (e) => (e && !e.hidden && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' ? e.getBoundingClientRect() : null);
  /** What speaks at the top now, as boxes: the banner, the big word, the chips. */
  T.said = () => ['banner', 'ding'].map($).filter((e) => e.classList.contains('show') && +getComputedStyle(e).opacity > 0.3).concat([...document.querySelectorAll('#fxRow .buff')]).map(box).filter(Boolean);
  /** What can't be seen of the foe in the frame: '' when its name, health bar and cast bar all can. */
  T.hid = () => {
    const said = T.said(), bad = [], bar = box($('tFill').parentElement), pct = $('tPct'), who = getComputedStyle(pct, '::before').content, q = pct.getBoundingClientRect();
    if (!bar || said.some((s) => over(s, bar))) bad.push('health bar');
    // Its name: in its own row, or on the bar, whole.
    const row = box($('tName')), own = row && !said.some((s) => over(s, row));
    const onBar = who.includes($('tName').textContent) && q.left >= bar.left - 1 && q.right <= bar.right + 1 && pct.scrollWidth <= pct.clientWidth + 1 && q.width > 60;
    if (!own && !onBar) bad.push('name');
    const cast = box($('tCast')); if (cast && said.some((s) => over(s, cast))) bad.push('cast bar');
    return bad.join('+');
  };
  /** The share of enemy i's body under the top HUD. */
  T.under = (v3, i) => {
    const s = window.__ember.scene(), c = s.game.canvas.getBoundingClientRect(), e = s.world.enemies[i], R = e.def.radius, v = s.cameras.main.worldView, k = c.width / v.width;
    let t, b, x; if (v3) { t = c.top + s.hd2d.foeHead(i).y; const f = s.hd2d.project(e.x, e.y); b = c.top + f.y; x = c.left + f.x; } else { t = c.top + (e.y - R * 1.5 - v.y) * k; b = c.top + (e.y + R - v.y) * k; x = c.left + (e.x - v.x) * k; }
    const bottom = Math.max(...['target', 'banner'].map($).filter((q) => q.id !== 'banner' || q.classList.contains('show')).concat([...document.querySelectorAll('#fxRow .buff')]).map(box).filter((q) => q && q.left < x && q.right > x && q.top < innerHeight * 0.5).map((q) => q.bottom), 0);
    return { share: Math.max(0, Math.min(1, (bottom - t) / (b - t))), t: Math.round(t), b: Math.round(b), hud: Math.round(bottom) };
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
  await page.exposeFunction('__snap', (n) => page.screenshot({ path: path.join(out, `${view}-${size}-${n}.png`) }).then(() => true));
  try {
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${v3 ? 1 : 0}&god=1`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(400);
    await page.evaluate(HELP);
    await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'coldmarrow'; h.tier = 4; h.fillBots = false; h.render(); document.getElementById('startBtn').click(); });
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 200000 });
    if (v3) await page.waitForFunction(() => window.__ember.look3d(), null, { timeout: 90000 });
    /** A fresh run, its opening cards picked. */
    const run = async (seed) => {
      await page.evaluate((seed) => { const s = window.__ember.scene(); window.__old = s.world; s.scene.restart({ opts: { seed, dungeon: 'coldmarrow', tier: 4, cls: 'emberwright', halls: true, invulnerable: true }, hud: s.hud, onEnd: () => {} }); }, seed);
      await page.waitForFunction(() => { const w = window.__ember.scene().world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w && w.state === 'running' && w !== window.__old && w.tick > 0; }, null, { timeout: 60000, polling: 100 });
    };
    if (KINDS.includes('order') || KINDS.includes('says')) {
      await run(2);
      // Her calm clock is held at 0, as a hit she lands would do: this hero can't be hit, so her own Restless lines ("Snuff!") at times spoke over the measuring.
      // The run's own foes away; the Queen stands `window.__dy` over your hero, in a fight put back after every step of the sim.
      await page.evaluate(() => {
        const s = window.__ember.scene(), w = s.world, X = w.player.x, Y = w.player.y, i = w.spawn('nhevra', X, Y - 110), e = w.enemies[i];
        window.__i = i; window.__dy = -110; e.maxHp = 1e6; e.spawnedAt -= 9;
        const pin = () => { w.phase = 'fight'; w.bossIndex = i; w.player.x = w.player.px = X; w.player.y = w.player.py = Y; w.player.coal = 0.4; w.enemies.forEach((q, k) => { if (k !== i) q.alive = false; }); e.alive = true; e.x = e.px = X + 10; e.y = e.py = Y + window.__dy; e.stunT = 0; e.gcd = 9; e.restCalm = 0; e.restN = 0; e.hp = 8.9e5; e.castId = window.__cast ? 'longNight' : ''; e.castT = 1; e.castDur = 2; w.strikes.forEach((q) => { q.alive = false; }); w.zones.forEach((q) => { q.alive = false; });
          w.telegraphs.forEach((q) => { q.alive = false; }); w.player.heat = 0; w.player.ward = window.__chip ? 40 : 0; w.player.shieldT = w.player.hasteT = window.__chip ? 9 : 0;
          w.tgMarkT = window.__order ? 1 : 0; w.tgName = 'Cinder Mark'; w.tgPlanted = true; };
        const step = w.step.bind(w); w.step = (...a) => { const r = step(...a); pin(); return r; };
        s.hud.clearBanner();
      });
    }
    for (const kind of KINDS) {
      if (kind === 'order') {
        const r = await page.evaluate(async (v3) => {
          const T = window.__t, s = window.__ember.scene(), rows = [], hid = {};
          window.__chip = window.__order = true; // chips of your own, and the order
          s.hud.warn = s.hud.banner = () => {}; s.hud.clearBanner(); // the order alone (her own moves speak too)
          for (let q = 0; q < 60 && !/Cinder Mark/.test(document.getElementById('buffs').innerText); q++) await T.wait(50);
          // The camera's slide eased by a whole second a frame: a software GPU draws few 3D frames (bossclear5zzo.cjs).
          for (const m of ['bossInView', 'heroBand']) { const f = s[m]; s[m] = (dt, px, py) => f.call(s, 1, px, py); }
          for (const dy of [-80, -110, -140, -170, -200]) {
            window.__dy = dy; await T.wait(250); s.hudCover.at = -1; await T.frames(8);
            rows.push({ dy, ...T.under(v3, window.__i) }); const h = T.hid(); if (h) hid[h] = 1;
            if (dy === -110) { s.handleEvents([{ type: 'playerHurt', amount: 40, hero: 0, name: 'Snuffer Hunt!' }]); await T.wait(250); await window.__snap('order'); }
          }
          const chips = document.getElementById('buffs').innerText; window.__chip = window.__order = false; window.__dy = -110; delete s.bossInView; delete s.heroBand; delete s.hud.warn; delete s.hud.banner;
          return { chips, hid: Object.keys(hid), worst: rows.reduce((a, q) => (q.share > a.share ? q : a)), rows: rows.map((q) => `${-q.dy}: ${Math.round(100 * q.share)}% (${q.t} under ${q.hud})`).join(', ') };
        }, v3);
        ok(/Cinder Mark/.test(r.chips), `order: it is up ${JSON.stringify(r.chips)}`);
        ok(!r.hid.length, `order: name and health bar in sight ${JSON.stringify(r.hid)}`);
        ok(r.worst.share <= UP[size], `order: at most ${Math.round(100 * r.worst.share)}% of her under the top HUD (${r.rows}; she stands ${r.worst.t}-${r.worst.b}, HUD to ${r.worst.hud}; allowed ${Math.round(100 * UP[size])}%)`);
      }
      if (kind === 'says') {
        const r = await page.evaluate(async () => {
          const T = window.__t, s = window.__ember.scene(), hid = {}, tops = {}, missed = []; let n = 0, shown = 0;
          const bar = () => Math.round(document.getElementById('tFill').parentElement.getBoundingClientRect().top);
          const cases = {
            longNight: () => s.handleEvents([{ type: 'castStart', index: window.__i, id: 'longNight', name: 'Long Night' }]),
            cracked: () => s.hud.banner('Cracked! Hit her now', 'Double damage for 2 s, then her Fury: Cold Floor'),
            taunt: () => s.hud.taunt('The Banked Queen', 'Sleep, little coal. The dark is kind.', {}),
            boil: () => s.hud.banner('She boils over in 20 s', 'Finish her before then, or she hits harder and harder'),
            onYou: () => s.hud.warn('Bellow Slam', "It's on you: stay near your healer"),
            felled: () => s.hud.banner('Felled by Bellow Slam', 'Stay put: Cutwick is on the way', false, undefined, { stack: true }),
            ding: () => s.hud.ding('Tinderback falls!'),
          };
          for (const cast of [false, true]) for (const chip of [false, true]) {
            window.__cast = cast; window.__chip = chip; s.hud.clearBanner(); await T.wait(700); for (let q = 0; q < 50 && document.getElementById('target').classList.contains('said'); q++) await T.wait(100); await T.wait(300); const calm = bar(); const k0 = `${cast ? '+cast' : ''}${chip ? '+chip' : ''}`;
            for (const k in cases) {
              s.hud.clearBanner(); await T.wait(150); document.getElementById('ding').classList.remove('show'); cases[k]();
              // (A big word waits its turn and is dropped when stale: on a slow machine it may need a second go.)
              const el = document.getElementById(k === 'ding' ? 'ding' : 'banner'); let up = false;
              for (let q = 0; q < 80 && !up; q++) { if (q === 40) cases[k](); await T.wait(50); up = el.classList.contains('show'); }
              await T.wait(150); const t0 = performance.now(); let since = 0;
              while (performance.now() - t0 < 400) { await T.frames(1); n++; const h = T.hid(); if (!h) since = 0; else if (!since) since = performance.now(); else if (performance.now() - since > 200) (hid[h] ??= {})[k + k0] = 1; }
              if (!up) missed.push(`${k}${k0}, the banner then: ${document.getElementById('banner').className} ${document.getElementById('bannerTitle').textContent}`);
              shown += up; tops[k + k0] = bar() - calm;
              if (k === 'felled' || k === 'onYou' || k === 'boil') await window.__snap(`says-${k}${k0}`);
            }
            s.hud.clearBanner();
            // At rest the frame stands right under the chip row, its name in its own row.
            const off = () => { const t = document.getElementById('target'); return t.classList.contains('said') ? 'said' : Math.round(t.getBoundingClientRect().top - document.getElementById('fxRow').getBoundingClientRect().bottom - 6); };
            for (let q = 0; q < 50 && off(); q++) await T.wait(100);
            if (off()) (hid['frame not back in its place'] ??= {})[`${k0} ${off()}`] = 1;
          }
          window.__cast = window.__chip = false;
          return { n, shown, missed, hid: Object.fromEntries(Object.entries(hid).map(([k, v]) => [k, Object.keys(v)])), down: Math.max(...Object.values(tops)) };
        });
        ok(r.n > 100 && r.shown === 28, `says: all ${r.shown} of 28 shown, ${r.n} frames ${r.missed.join('; ')}`);
        ok(!Object.keys(r.hid).length, `says: name, health bar and cast bar in sight ${JSON.stringify(r.hid)}`);
        ok(r.down <= 41, `says: her health bar steps down ${r.down} px at most`);
      }
      if (kind === 'ember') {
        let found = false;
        for (let seed = 2; seed < 40 && !found; seed++) { await run(seed); found = await page.evaluate(() => window.__ember.scene().world.halls.packs.some((p) => p.job?.kind === 'ember')); }
        await page.evaluate(() => { const w = window.__ember.scene().world, pk = w.halls.packs.find((p) => p.job); for (const p of w.halls.packs) if (p !== pk && (p.role === 'A' || p.role === 'B')) p.state = 'cleared'; const e = pk.job.embers[0]; w.player.x = w.player.px = e.x; w.player.y = w.player.py = e.y + 70; });
        await page.waitForFunction(() => window.__ember.scene().world.emberJob, null, { timeout: 20000 });
        await page.evaluate(() => { const w = window.__ember.scene().world, e = w.emberJob.embers[0]; w.player.x = e.x; w.player.y = e.y; });
        await page.waitForFunction(() => window.__ember.scene().world.carrying(0), null, { timeout: 30000 });
        const r = await page.evaluate(async (v3) => {
          const T = window.__t, s = window.__ember.scene(), w = s.world, p = w.player, j = w.emberJob, lost = []; let frame = 0, seen = 0, worst;
          // A Rimehound up close keeps the foe's frame on screen, as the tester had it.
          const i = w.spawn('cinderBrute', p.x, p.y), e = w.enemies[i]; e.maxHp = e.hp = 1e9; e.stunT = 1e9; let at = [0, 0];
          const pin = () => { p.x = p.px = at[0]; p.y = p.py = at[1]; e.x = e.px = at[0] + 90; e.y = e.py = at[1] + 60; p.hp = p.maxHp; };
          at = [p.x, p.y]; const step = w.step.bind(w); w.step = (...a) => { const q = step(...a); pin(); return q; };
          for (const d of [150, 200]) for (let deg = 0; deg < 360; deg += 45) {
            const a = deg * Math.PI / 180; at = [j.bx + d * Math.cos(a), j.by + d * Math.sin(a)]; await T.wait(v3 ? 1100 : 700); await T.frames(2);
            const c = s.game.canvas.getBoundingClientRect(), v = s.cameras.main.worldView, k = c.width / v.width, q = v3 ? s.hd2d.project(j.bx, j.by) : { x: (j.bx - v.x) * k, y: (j.by - v.y) * k }, x = c.left + q.x, y = c.top + q.y;
            const boxes = ['#target', '#actionbar', '#banner.show', '#buffs > .buff'].flatMap((z) => [...document.querySelectorAll(z)]).filter((z) => !z.hidden && z.getClientRects().length).map((z) => z.getBoundingClientRect());
            const hid = x < 10 || x > innerWidth - 10 || y < 50 || y > innerHeight - 10 || boxes.some((z) => x > z.left && x < z.right && y > z.top && y - 20 < z.bottom);
            const ar = document.getElementById('hallsArrow'), up = !!ar && !ar.hidden; if (!document.getElementById('target').hidden) frame++; if (!hid) seen++;
            if (hid && !up) lost.push(`${d}@${deg} (${Math.round(x)},${Math.round(y)})`);
            if (hid && !worst) { worst = 1; await window.__snap('ember'); }
            if (!w.carrying(0)) return { gone: `${d}@${deg}` };
          }
          return { frame, seen, lost };
        }, v3);
        ok(!r.gone && r.frame > 12 && (H > 700 || r.seen < 16) && !r.lost.length, `ember: the brazier is in sight or pointed at ${JSON.stringify(r)}`);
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
