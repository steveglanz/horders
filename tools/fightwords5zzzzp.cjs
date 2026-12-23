// Batch 16 step 5zzzzp (5zzzzm panel, 23 Dec 2026): words over the middle of the fight, in the real build, 2D and 3D.
//   quench  a foe's cast you can stop: while its cast bar says "tap Quench!" the coach says nothing over your hero (the button
//           is lit); with a boss in the frame and another foe casting, the bar can't say it, so the coach does
//   kiln    the Kiln Mother's kiln stage, played by the autopilot in each of her versions: never two orders on screen at
//           once, both "break the bellows" and "stand in the green" said, and her frame doesn't jump between them
//   jar     the Sealed Jar's odds on a dark plate; its first line only once its banner has gone; no new tip under the banner
//   note    "Ready in 4 s" over a button: at full strength for nearly all of its time, the tile's own count not behind it
// Usage: npm run build && node tools/fightwords5zzzzp.cjs <outDir>   (KINDS=  VIEWS=2d,3d  SIZES=320,430  DIST=<dir>). About a minute.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/fightwords5zzzzp');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const T4 = fs.readFileSync(path.join(__dirname, 'heroes/hero-t4.json'), 'utf8'), T8 = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

const KINDS = (process.env.KINDS || 'quench,note,jar,kiln').split(','), VIEWS = (process.env.VIEWS || '2d,3d').split(','), SIZES = (process.env.SIZES || '320,430').split(',');
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

/** In the page: what can be read now. */
const SEEN = () => {
  const up = (e) => !!e && !e.hidden && !!e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.3;
  window.__up = (id) => { const e = document.getElementById(id); return up(e) ? e.innerText.replace(/\s+/g, ' ').trim() : ''; };
  window.__wait = (n) => new Promise((f) => setTimeout(f, n));
};

async function open(b, [W, H], view, save) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([s, l]) => { localStorage.setItem('horders.hero.v1', s); localStorage.setItem('horders.display.v1', JSON.stringify(l ? { text: 'large' } : {})); }, [save, W < 390]);
  await ctx.addInitScript(SEEN);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}&god=1&tips=1&coach=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(600);
  return { ctx, page, errs };
}

const CHECKS = {
  async quench({ page, tag }) {
    const r = await page.evaluate(async () => {
      const s = window.__ember.scene(), w = s.world, X = w.player.x, Y = w.player.y; s.autopilot = false;
      for (const id of ['heat', 'omens', 'twist', 'gear', 'red', 'stopsCast']) s.hud.coach.seenTips.add(id);
      const caster = w.spawn('cinderBrute', X + 70, Y - 70); let boss = -1;
      const step = w.step.bind(w);
      w.step = (...a) => {
        const q = step(...a); w.phase = 'fight'; w.player.x = w.player.px = X; w.player.y = w.player.py = Y; w.player.cds.fill(0); w.player.heat = 60; w.player.gcd = 9;
        w.enemies.forEach((e, k) => { if (k !== caster && k !== boss) e.alive = false; });
        for (const l of [w.telegraphs, w.strikes, w.zones]) l.forEach((t) => { t.alive = false; });
        const c = w.enemies[caster]; Object.assign(c, { alive: true, hp: c.maxHp, x: X + 70, px: X + 70, y: Y - 70, py: Y - 70, castId: 'frostLace', castName: 'Frost Lace', castT: 0.8, castDur: 2.5, interruptible: true, ward: 0 });
        if (boss >= 0) { const e = w.enemies[boss]; w.bossIndex = boss; Object.assign(e, { alive: true, hp: e.maxHp, x: X - 90, px: X - 90, y: Y - 120, py: Y - 120, castId: '', gcd: 9, restCalm: 0 }); }
        return q;
      };
      const look = async () => {
        Object.assign(s.hud.coach, { step: 'kick', stepAt: w.time, kickSince: 0, tip: '' });
        let bar = 0, words = 0, both = 0, lit = 0;
        for (let n = 0; n < 25; n++) {
          await window.__wait(80); s.hud.clearBanner();
          const b = /tap Quench!/.test(window.__up('tCast')), c = /Quench that cast/.test(window.__up('coach'));
          bar += b; words += c; both += b && c; lit += s.hud.abButtons[3].classList.contains('coach');
        }
        return { bar, words, both, lit };
      };
      await window.__wait(400);
      const one = await look(); await window.__snap('quench');
      boss = w.spawn('nhevra', X - 90, Y - 120); await window.__wait(400);
      const two = await look();
      w.step = step; w.bossIndex = -1; w.enemies.forEach((e) => { e.alive = false; }); w.phase = 'cleared'; s.hud.coach.step = 'done';
      return { one, two };
    });
    ok(r.one.bar > 15 && !r.one.both && r.one.lit > 15, `(${tag}) quench: of 25 looks the bar asks in ${r.one.bar}, the coach too in ${r.one.both}, button lit in ${r.one.lit}`);
    ok(!r.two.bar && r.two.words > 15, `(${tag}) quench: a boss in the frame, another foe casting: the coach asks in ${r.two.words} of 25`);
  },

  async note({ page, tag }) {
    const r = await page.evaluate(async () => {
      const s = window.__ember.scene(), w = s.world, step = w.step.bind(w);
      w.step = (...a) => { const q = step(...a); w.player.cds[0] = 3.6; return q; };
      await window.__wait(300);
      s.hud.abNote(0, 'Ready in 4 s');
      const n = document.querySelector('.abnote[data-slot="0"]'), cd = s.hud.abButtons[0].querySelector('.cd'), a = n.getAnimations()[0];
      a.pause(); let full = 0;
      for (let k = 0; k < 100; k++) { a.currentTime = 14 * k + 7; full += +getComputedStyle(n).opacity > 0.95; }
      a.currentTime = 1300; const count = cd.textContent, behind = !/, 0\)$|transparent/.test(getComputedStyle(cd).color);
      await window.__snap('note'); await window.__wait(1300);
      const back = !document.querySelector('.abnote') && !/, 0\)$|transparent/.test(getComputedStyle(cd).color);
      w.step = step; return { full, count, behind, back };
    });
    ok(r.full >= 80 && r.count === '4' && !r.behind && r.back, `(${tag}) note: at full strength ${r.full}% of its time, the tile's ${r.count} behind it: ${r.behind}, back after: ${r.back}`);
  },

  async jar({ page, tag, view }) {
    const r = await page.evaluate(async (v3) => {
      const s = window.__ember.scene(), w = s.world, c = s.hud.coach, wait = window.__wait; s.autopilot = false;
      const ban = document.getElementById('banner'), up = () => ban.classList.contains('show') && /Sealed Jar/.test(ban.textContent);
      for (const e of w.enemies) e.alive = false; for (const q of w.halls.packs) q.state = 'cleared'; w.jar.state = 'sealed';
      w.pushers?.forEach?.((q) => { q.alive = false; });
      const step = w.step.bind(w);
      w.step = (...a) => { const q = step(...a); w.phase = 'cleared'; w.enemies.forEach((e) => { e.alive = false; }); w.player.x = w.player.px = w.jar.x - 70; w.player.y = w.player.py = w.jar.y + 60; w.jar.t = 0; return q; };
      c.step = 'done'; c.tip = ''; c.queue = []; c.gapTips = 9; await wait(1800); s.hud.clearBanner(); await wait(900);
      // Both views: the sign's own words, and in 3D the plate as it is painted under them.
      let plate = 0; const P = CanvasRenderingContext2D.prototype, rect = P.fillRect;
      P.fillRect = function (...a) { if (this.canvas.isConnected && /20, 12, 10, 0\.88/.test(String(this.fillStyle))) plate++; return rect.apply(this, a); };
      c.gapTips = 0; c.seenTips.delete('heat');
      let looks = 0, twice = 0, tip = 0;
      for (let n = 0; n < 60 && !up(); n++) { if (n % 15 === 0) { s.hud.clearBanner(); s.handleEvents([{ type: 'sealedJar', stage: 'ready', x: w.jar.x, y: w.jar.y }]); } await wait(60); }
      for (let n = 0; n < 60 && up(); n++) { looks++; if (n > 2 && up()) { twice += /stand on it/.test(s.jarText.text); tip += !!window.__up('coach'); } if (n === 8) await window.__snap('jar-banner'); await wait(80); }
      for (let n = 0; n < 40 && !window.__up('coach'); n++) await wait(80);
      const after = { sign: s.jarText.text.split('\n').length, tip: !!window.__up('coach') };
      await window.__snap('jar'); P.fillRect = rect;
      const bg = v3 ? plate > 0 : !!s.jarText.style.backgroundColor;
      w.step = step; return { looks, twice, tip, after, bg };
    }, view === '3d');
    ok(r.looks > 5 && !r.twice && !r.tip && r.after.sign === 3 && r.after.tip && r.bg, `(${tag}) jar: ${JSON.stringify(r)}`);
  },

  async kiln({ page, tag, W, view }) {
    for (const variant of W === 320 && view === '2d' ? ['draw', 'turning', 'cataclysm'] : ['draw']) {
      const r = await page.evaluate(async (v) => {
        const s = window.__ember.scene(), old = s.world, wait = window.__wait;
        s.scene.restart({ opts: { seed: 5, invulnerable: true, cls: 'emberwright', dungeon: 'kiln', tier: 9, route: ['kilnMother'] }, hud: s.hud, onEnd: () => {} });
        const timer = setInterval(() => { const w = s.world; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); }, 100);
        for (let n = 0; n < 400; n++) { await wait(50); const w = s.world, e = w !== old && w.enemies[w.bossIndex]; if (e && e.alive && w.kmStage === 1) break; }
        const w = s.world, e = w.enemies[w.bossIndex]; w.bossVariant = v; e.hp = e.maxHp * 0.59; s.autopilot = false; s.warp = 2;
        const L = { n: 0, two: 0, green: 0, bellows: 0, stale: 0, wide: 0 }, eg = new Set(), tall = new Set(), t0 = performance.now(); let shot = 0, steps = 0, safe = -1;
        while (performance.now() - t0 < 24000 && w.kmStage < 3 && !(shot === 2 && steps > 2)) {
          await new Promise((g) => requestAnimationFrame(g));
          if (w.kmStage !== 2 || !w.kmInKiln) continue;
          if (w.kmHeat.safe !== safe) { safe = w.kmHeat.safe; steps++; }
          const q = w.enemies.find((o) => o.alive && o.kind === 'kilnBellows'); if (q) q.hp = q.maxHp; w.player.hp = w.player.maxHp;
          const all = [...['tName', 'tTitle', 'tPhase', 'tNext', 'banner', 'ipop', 'fxRow'].map(window.__up), ...s.floats.filter((f) => f.life > 0).map((f) => f.txt.text)].join(' | ');
          const says = { stale: /get behind|follow (it|the fire)|stamp her/i.test(all), bellows: /break .*bellows/i.test(all), green: /in the (green|cool)|to the green/i.test(all) };
          L.n++; for (const k in says) L[k] += says[k];
          if (says.stale + says.bellows + says.green > 1) { L.two++; if (eg.size < 1) eg.add(all); }
          const x = document.getElementById('tNext'); if (window.__up('tNext')) { tall.add(Math.round(x.getBoundingClientRect().height)); if (x.scrollWidth > x.clientWidth + 1) L.wide++; }
          if (says.green && shot === 0) { shot = 1; s.warp = 0; await window.__snap(`kiln-${v}-green`); s.warp = 2; }
          if (says.bellows && !says.green && shot === 1 && !window.__up('banner')) { shot = 2; s.warp = 0; await window.__snap(`kiln-${v}-bellows`); s.warp = 2; }
        }
        clearInterval(timer); s.warp = 1;
        return { ...L, tall: [...tall], eg: [...eg] };
      }, variant);
      ok(r.n > 40 && !r.two && !r.wide && r.tall.length === 1 && r.green > 5 && r.bellows > 5, `(${tag}) kiln ${variant}: ${JSON.stringify(r)}`);
    }
  },
};

async function run(b, W, view, group) {
  const size = [W, W === 320 ? 568 : 932], tag = `${size.join('x')} ${view}${W === 320 ? ' Large' : ''}`;
  const [place, tier, kinds, save] = group;
  if (!kinds.some((k) => KINDS.includes(k))) return;
  const { ctx, page, errs } = await open(b, size, view, save);
  await page.exposeFunction('__snap', (n) => page.screenshot({ path: path.join(out, `${n}-${W}-${view}.png`) }).then(() => true));
  try {
    await page.evaluate(([d, t]) => { const h = window.__ember.hub(); h.dungeon = d; h.tier = t; h.render(); document.getElementById('startBtn').click(); }, [place, tier]);
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 90000 });
    if (view === '3d') await page.waitForFunction(() => window.__ember.look3d(), null, { timeout: 90000 });
    await runStarted(page, { ticks: 3, timeout: 90000 });
    for (const k of kinds) if (KINDS.includes(k)) await CHECKS[k]({ page, tag, view, W });
  } catch (e) { ok(false, `(${tag} ${place}) ${e.message.split('\n').slice(0, 2).join(' ')}`); }
  ok(!errs.length, `(${tag} ${place}) no page errors ${errs.slice(0, 2).join(' | ')}`);
  await ctx.close();
}

(async () => {
  const b = await chromium.launch();
  const groups = [['coldmarrow', 4, ['quench', 'note'], T4], ['kiln', 5, ['jar', 'kiln'], T8]];
  await Promise.all(VIEWS.flatMap((v) => SIZES.map(async (s) => { for (const g of groups) await run(b, +s, v, g); })));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
