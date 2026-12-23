// Batch 16 step 5zzzzh (5zzzzg panel, 23 Dec 2026): words over the fight on a small phone, in the real build, 2D and 3D.
//   line   a call, a banner and a big word with your chips up: the box is as tall as its words, the foe's health bar right
//          under it, no chip showing round it, and the frame back in its place after
//   hunt   "Snuffer Hunt!" lands beside the Banked Queen under the "Snuffer Tide!" call: never on her; with no call up it shows
//   map    no coach tip over the open Map; it comes back, with its time, when the Map shuts
//   cast   "Tap to cast" on an empty walk: not said; with a foe near in a fight: said
//   green  "Stand in the green!" on a small phone speaks from the top HUD: clear of the middle of the screen, where the Kiln
//          Mother's bellows stand, her health bar in sight under it, and the frame back in its place after (320 only)
//   jar    the Sealed Jar's sign, you walking away below it: never cut by the top edge or behind the top HUD
// Usage: npm run build && node tools/smallphone5zzzzh.cjs <outDir>   (KINDS=  VIEWS=2d,3d  SIZES=320,430  DIST=<dir>). About a minute.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/smallphone5zzzzh');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const T4 = fs.readFileSync(path.join(__dirname, 'heroes/hero-t4.json'), 'utf8'), T8 = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

const KINDS = (process.env.KINDS || 'cast,map,line,hunt,green,jar').split(','), VIEWS = (process.env.VIEWS || '2d,3d').split(','), SIZES = (process.env.SIZES || '320,430').split(',');
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

/** In the page: the 3D view's words are painted on a flat canvas, so note where each one lands (page px). */
const WATCH = () => {
  const P = CanvasRenderingContext2D.prototype, was = P.fillText;
  window.__said = [];
  P.fillText = function (t, x, y, ...a) {
    if (this.canvas.isConnected && /Jar|%|Hunt/.test(t)) {
      const m = this.getTransform(), q = this.canvas.getBoundingClientRect(), k = q.width / this.canvas.width;
      const w = this.measureText(t).width * m.a * k, h = parseFloat(/([\d.]+)px/.exec(this.font)[1]) * m.d * k;
      const X = q.left + (x * m.a + m.e) * k, Y = q.top + (y * m.d + m.f) * k;
      const top = this.textBaseline === 'bottom' ? Y - h : this.textBaseline === 'middle' ? Y - h / 2 : Y;
      window.__said.push({ t, l: X - w / 2, r: X + w / 2, t0: top, b: top + h, at: performance.now() });
    }
    return was.call(this, t, x, y, ...a);
  };
};
/** In the page: where the words of one scene text stand now (page px), or null when they aren't shown. */
const WORDS = (name, pattern) => {
  const s = window.__ember.scene(), t = s[name];
  if (window.__ember.look3d()) {
    const all = window.__said.filter((q) => new RegExp(pattern).test(q.t)), last = all.at(-1);
    if (!last || performance.now() - last.at > 400) return null;
    const m = all.filter((q) => last.at - q.at < 8);
    return { l: Math.min(...m.map((q) => q.l)), r: Math.max(...m.map((q) => q.r)), t: Math.min(...m.map((q) => q.t0)), b: Math.max(...m.map((q) => q.b)) };
  }
  if (!t.visible) return null;
  const v = s.cameras.main.worldView, c = s.game.canvas.getBoundingClientRect(), k = c.width / v.width;
  const l = t.x - t.displayWidth * t.originX, y = t.y - t.displayHeight * t.originY;
  return { l: c.left + (l - v.x) * k, r: c.left + (l + t.displayWidth - v.x) * k, t: c.top + (y - v.y) * k, b: c.top + (y + t.displayHeight - v.y) * k };
};

async function open(b, [W, H], view, save, god = true) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([s, l]) => { localStorage.setItem('horders.hero.v1', s); localStorage.setItem('horders.display.v1', JSON.stringify(l ? { text: 'large' } : {})); }, [save, W < 390]);
  if (view === '3d') await ctx.addInitScript(WATCH);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}${god ? '&god=1' : ''}&tips=1&coach=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.addScriptTag({ content: `window.__words = ${WORDS};` });
  await page.waitForTimeout(600);
  return { ctx, page, errs };
}
const go = (page, place, tier) => page.evaluate(([d, t]) => { const h = window.__ember.hub(); h.dungeon = d; h.tier = t; h.render(); document.getElementById('startBtn').click(); }, [place, tier]);

/** In the page: the Banked Queen `window.__dx`, `window.__dy` from your hero, in a fight that stays still. */
const QUEEN = () => {
  const s = window.__ember.scene(), w = s.world, X = w.player.x, Y = w.player.y; s.autopilot = false;
  const i = w.spawn('nhevra', X, Y - 110), e = w.enemies[i]; window.__i = i; window.__dx = 10; window.__dy = -110; e.maxHp = 1e6; e.spawnedAt -= 9;
  const pin = () => {
    w.phase = 'fight'; w.bossIndex = i; w.player.x = w.player.px = X; w.player.y = w.player.py = Y; w.player.ward = 40; w.player.hasteT = 9;
    w.enemies.forEach((q, k) => { if (k !== i) q.alive = false; });
    Object.assign(e, { alive: true, x: X + window.__dx, px: X + window.__dx, y: Y + window.__dy, py: Y + window.__dy, gcd: 9, restCalm: 0, restN: 0, hp: 8.9e5, castId: '' });
    for (const l of [w.telegraphs, w.strikes, w.zones]) l.forEach((q) => { q.alive = false; });
  };
  const step = w.step.bind(w); w.step = (...a) => { const r = step(...a); pin(); return r; };
  pin(); s.hud.clearBanner();
};

const innerWide = (tag) => parseInt(tag, 10);

const CHECKS = {
  async cast({ page, tag, shot }) {
    const r = await page.evaluate(async () => {
      const s = window.__ember.scene(), w = s.world, wait = (n) => new Promise((f) => setTimeout(f, n)); s.autopilot = false;
      const up = () => { const e = document.getElementById('coach'); return !!e && !e.hidden && !e.classList.contains('mute') && e.dataset.kind === 'cast'; };
      // (Its turn has come, with the other tips said: on a fresh browser they take it first.)
      const c = s.hud.coach; Object.assign(c, { step: 'cast', stepAt: w.time, tip: '' }); for (const id of ['heat', 'omens', 'twist', 'gear']) c.seenTips.add(id);
      const step = w.step.bind(w); let foe = -1; const X = w.player.x, Y = w.player.y; let gone = 0;
      window.__stop = () => { w.step = step; w.enemies.forEach((q) => { q.alive = false; }); w.phase = 'cleared'; };
      w.step = (...a) => {
        const q = step(...a); w.player.heat = 60; gone = Math.min(120, gone + 4); w.player.x = w.player.px = X + gone; w.player.y = w.player.py = Y; w.player.cds.fill(0);
        w.phase = foe < 0 ? 'cleared' : 'fight'; w.enemies.forEach((e, k) => { if (k !== foe) e.alive = false; });
        if (foe >= 0) { const e = w.enemies[foe]; Object.assign(e, { alive: true, hp: e.maxHp, x: X + 220, px: X + 220, y: Y - 60, py: Y - 60, stunT: 9 }); }
        return q;
      };
      let empty = 0; for (let n = 0; n < 70; n++) { await wait(80); if (n % 10 === 0) s.hud.clearBanner(); empty += up(); }
      if (empty) await window.__snap('cast-empty');
      foe = w.spawn('cinderBrute', X + 220, Y - 60); let near = 0;
      for (let n = 0; n < 60; n++) { await wait(80); s.hud.clearBanner(); near += up(); }
      const words = document.getElementById('coach')?.textContent;
      window.__stop();
      return { empty, near, words };
    });
    ok(!r.empty && r.near > 5, `(${tag}) cast: looks with it up, no foe ${r.empty} of 70, foe near ${r.near} of 60`);
  },

  async map({ page, tag }) {
    const r = await page.evaluate(async () => {
      const s = window.__ember.scene(), w = s.world, wait = (n) => new Promise((f) => setTimeout(f, n)), c = s.hud.coach;
      w.phase = 'cleared'; const step = w.step.bind(w); w.step = (...a) => { const q = step(...a); w.phase = 'cleared'; w.enemies.forEach((e) => { e.alive = false; }); return q; };
      c.step = 'done'; c.gapTips = 0; c.seenTips.delete('heat'); c.tip = '';
      const el = () => document.getElementById('coach'), up = () => !!el() && !el().hidden && getComputedStyle(el()).visibility !== 'hidden' && /is fuel/.test(el().textContent);
      for (let n = 0; n < 60 && !up(); n++) await wait(80);
      const before = up(), left = () => c.tipUntil - w.time, l0 = left();
      const tap = () => document.getElementById('hallsMapBtn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
      tap(); await wait(300); if (!document.body.classList.contains('hallsMapOpen')) document.getElementById('hallsMapBtn').click();
      let over = 0; await wait(300); const open = document.body.classList.contains('hallsMapOpen');
      for (let n = 0; n < 25; n++) { await wait(80); over += up(); }
      await window.__snap('map');
      tap(); await wait(300); if (document.body.classList.contains('hallsMapOpen')) document.getElementById('hallsMapBtn').click();
      await wait(300);
      const res = { before, open, over, after: up(), lost: +(l0 - left()).toFixed(1) };
      w.step = step; c.tipUntil = 0; return res;
    });
    ok(r.before && r.open && !r.over && r.after && r.lost < 1.8, `(${tag}) map: ${JSON.stringify(r)}`);
  },

  async line({ page, tag }) {
    const r = await page.evaluate(async () => {
      const s = window.__ember.scene(), wait = (n) => new Promise((f) => setTimeout(f, n)), $ = (i) => document.getElementById(i);
      const words = (e) => { const g = document.createRange(); g.selectNodeContents(e); const q = [...g.getClientRects()].filter((z) => z.width && z.height); return Math.max(...q.map((z) => z.bottom)) - Math.min(...q.map((z) => z.top)); };
      const cases = {
        ring: ['banner', () => s.hud.warn('Frost Lace!', 'Step out of the ring, or Quench the Weaver')],
        tide: ['banner', () => s.hud.warn('Snuffer Tide!', 'Kill the Snuffers before they drink your light')],
        title: ['banner', () => s.hud.banner('She is close to boiling', '')],
        felled: ['banner', () => s.hud.banner('Felled by Bellow Slam', 'Stay put: Cutwick is on the way', false, undefined, { stack: true })],
        ding: ['ding', () => s.hud.ding('Tinderback falls!')],
      };
      await wait(600); s.hud.clearBanner(); await wait(700);
      const rest = Math.round($('target').getBoundingClientRect().bottom), out = {}, wrong = [];
      for (const k in cases) {
        const [id, say] = cases[k], e = $(id);
        s.hud.clearBanner(); await wait(400); say(); for (let n = 0; n < 40 && !e.classList.contains('show'); n++) { if (n === 20) say(); await wait(50); }
        await wait(350);
        const b = e.getBoundingClientRect(), bar = $('tFill').parentElement.getBoundingClientRect(), h = Math.round(b.height), t = Math.round(words(e));
        const chips = [...document.querySelectorAll('#buffs > *, #omenChips:not([hidden])')].filter((c) => c.getClientRects().length && getComputedStyle(c).visibility !== 'hidden' && c.getBoundingClientRect().bottom > b.bottom + 1).length;
        out[k] = `${h}/${t} to ${Math.round($('target').getBoundingClientRect().bottom)}`;
        if (!e.classList.contains('show') || !e.classList.contains('head')) wrong.push(`${k} not up there: ${e.className}`);
        if (h > t + 14) wrong.push(`${k} box ${h} for ${t} of words`);
        if (bar.top < b.bottom - 0.6 || bar.top > b.bottom + 6) wrong.push(`${k} health bar ${Math.round(bar.top - b.bottom)} from the box`);
        if ($('target').getBoundingClientRect().top < b.top - 1) wrong.push(`${k} frame peeps out over the box`);
        if (chips) wrong.push(`${k} ${chips} chips under it`);
        await window.__snap(`line-${k}`);
        if (id === 'ding') await wait(1500);
      }
      s.hud.clearBanner(); await wait(1200);
      const back = Math.round($('target').getBoundingClientRect().bottom);
      if (back !== rest || getComputedStyle($('fxRow')).visibility === 'hidden') wrong.push(`frame at ${back}, was ${rest}`);
      return { rest, out, wrong };
    });
    ok(!r.wrong.length, `(${tag}) line: box/words, HUD's end (at rest ${r.rest}) ${JSON.stringify(r.out)} ${r.wrong.join('; ')}`);
  },

  async hunt({ page, tag, view }) {
    const r = await page.evaluate(async (v3) => {
      const s = window.__ember.scene(), wait = (n) => new Promise((f) => setTimeout(f, n)), rows = [], hits = []; let quiet = 0;
      const hit = () => { s.bigHitAt = -99; s.handleEvents([{ type: 'playerHurt', amount: 40, hero: 0, name: 'Snuffer Hunt!' }]); };
      const at = () => {
        const f = s.floats.find((q) => q.life > 0 && q.name); if (!f) return null;
        if (v3) return window.__words('', 'Hunt');
        const v = s.cameras.main.worldView, c = s.game.canvas.getBoundingClientRect(), k = c.width / v.width, t = f.txt;
        return { l: c.left + (t.x - t.displayWidth / 2 - v.x) * k, r: c.left + (t.x + t.displayWidth / 2 - v.x) * k, t: c.top + (t.y - t.displayHeight / 2 - v.y) * k, b: c.top + (t.y + t.displayHeight / 2 - v.y) * k };
      };
      const her = () => {
        const e = s.world.enemies[window.__i], R = e.def.radius, v = s.cameras.main.worldView, c = s.game.canvas.getBoundingClientRect(), k = c.width / v.width;
        if (v3) { const h = s.hd2d.foeHead(window.__i), p = s.hd2d.project(e.x, e.y); return h && p && { l: c.left + p.x - R * k, r: c.left + p.x + R * k, t: c.top + h.y, b: c.top + p.y }; }
        return { l: c.left + (e.x - R - v.x) * k, r: c.left + (e.x + R - v.x) * k, t: c.top + (e.y - R * 1.5 - v.y) * k, b: c.top + (e.y + R - v.y) * k };
      };
      for (const [dx, dy] of [[-60, -60], [10, -90], [60, -40]]) {
        window.__dx = dx; window.__dy = dy; s.hud.clearBanner(); await wait(1500);
        hit(); for (let n = 0; n < 12 && !at(); n++) await wait(60); if (at()) quiet++;
        await wait(1700);
        s.hud.warn('Snuffer Tide!', 'Kill the Snuffers before they drink your light');
        for (let n = 0; n < 40 && !document.getElementById('banner').classList.contains('show'); n++) await wait(50);
        hit(); let on = 0, seen = 0;
        for (let n = 0; n < 12; n++) { await wait(70); const m = at(), h = her(); if (!m || !h) continue; seen++; if (Math.min(m.r, h.r) - Math.max(m.l, h.l) > 3 && Math.min(m.b, h.b) - Math.max(m.t, h.t) > 3) on++; }
        if (dx === -60) await window.__snap('hunt');
        rows.push(`${dx},${dy}: on her ${on}, seen ${seen}`); if (on) hits.push(dx);
        await wait(600);
      }
      return { quiet, rows, bad: hits.length };
    }, view === '3d');
    ok(!r.bad && r.quiet === 3, `(${tag}) hunt: ${r.rows.join('; ')}; shown with no call up ${r.quiet} of 3`);
  },

  async green({ page, tag }) {
    if (innerWide(tag) > 360) return;
    const r = await page.evaluate(async () => {
      const s = window.__ember.scene(), wait = (n) => new Promise((f) => setTimeout(f, n)), $ = (i) => document.getElementById(i);
      s.hud.clearBanner(); await wait(1200);
      const end = () => Math.round($('target').getBoundingClientRect().bottom), rest = end(), wrong = [];
      let low = 0;
      for (const [t, sub] of [['Stand in the green!', 'Only the green quarter is safe from the heat'], ['Get to the green!', 'Low health: the heat burns outside the green quarter']]) {
        s.hud.midPop(s.world, t, sub, 1.2, 'good'); await wait(350);
        const p = $('ipop'), q = p.getBoundingClientRect(), bar = $('tFill').parentElement.getBoundingClientRect();
        if (p.hidden) wrong.push('not shown');
        for (const e of p.children) { const z = e.getBoundingClientRect(); low = Math.max(low, Math.round(z.bottom)); if (z.left < q.left - 1 || z.right > q.right + 1 || z.bottom > q.bottom + 1) wrong.push(`"${e.textContent}" runs out of its box`); }
        if (bar.top < low) wrong.push(`health bar at ${Math.round(bar.top)} under the words`);
        await window.__snap(t[0] === 'S' ? 'green' : 'green-low'); await wait(1600);
      }
      await wait(500); if (!$('ipop').hidden) wrong.push('still up'); if (end() !== rest) wrong.push(`frame at ${end()}, was ${rest}`);
      return { low, rest, wrong };
    });
    ok(r.low < 568 * 0.25 && !r.wrong.length, `(${tag}) green: words end at ${r.low} of 568 px ${r.wrong.join('; ')}`);
  },

  async jar({ page, tag, view }) {
    const r = await page.evaluate(async (v3) => {
      const s = window.__ember.scene(), w = s.world, wait = (n) => new Promise((f) => setTimeout(f, n)); s.autopilot = false;
      for (const e of w.enemies) e.alive = false; for (const q of w.halls.packs) q.state = 'cleared'; w.jar.state = 'sealed';
      const step = w.step.bind(w); w.step = (...a) => { const at = window.__at; if (at) { w.player.x = w.player.px = at.x; w.player.y = w.player.py = at.y; } w.jar.t = 0; return step(...a); };
      const cut = [], seen = [];
      for (let d = 60; d <= 420; d += 30) {
        window.__at = { x: w.jar.x + 20, y: w.jar.y + d }; await wait(v3 ? 1000 : 700); s.hud.clearBanner(); await wait(200);
        const m = window.__words('jarText', 'Jar|%'); if (!m) continue; seen.push(d);
        const row = document.querySelector('#hud > .row').getBoundingClientRect().bottom;
        if (m.t < row - 1) { cut.push(`${d}: ${Math.round(m.t)}`); if (cut.length === 1) await window.__snap('jar'); }
      }
      return { seen: seen.length, cut };
    }, view === '3d');
    ok(r.seen > 1 && !r.cut.length, `(${tag}) jar: shown at ${r.seen} of 13 spots, over the top HUD or the edge at ${JSON.stringify(r.cut)}`);
  },
};

async function run(b, W, view) {
  const size = [W, W === 320 ? 568 : 932], tag = `${size.join('x')} ${view}${W === 320 ? ' Large' : ''}`;
  for (const [place, tier, kinds, save] of [['coldmarrow', 4, ['cast', 'map', 'line', 'hunt', 'green'], T4], ['kiln', 5, ['jar'], T8]]) {
    if (!kinds.some((k) => KINDS.includes(k))) continue;
    const { ctx, page, errs } = await open(b, size, view, save);
    await page.exposeFunction('__snap', (n) => page.screenshot({ path: path.join(out, `${n}-${W}-${view}.png`) }).then(() => true));
    try {
      await go(page, place, tier);
      await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 90000 });
      if (view === '3d') await page.waitForFunction(() => window.__ember.look3d(), null, { timeout: 90000 });
      await runStarted(page, { ticks: 3, timeout: 90000 });
      for (const k of kinds) if (KINDS.includes(k)) {
        if (k === 'line' || (k === 'hunt' && !KINDS.includes('line')) || (k === 'green' && !KINDS.includes('line') && !KINDS.includes('hunt'))) await page.evaluate(QUEEN);
        await CHECKS[k]({ page, tag, view });
      }
    } catch (e) { ok(false, `(${tag} ${place}) ${e.message.split('\n').slice(0, 2).join(' ')}`); }
    ok(!errs.length, `(${tag} ${place}) no page errors ${errs.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }
}

(async () => {
  const b = await chromium.launch();
  await Promise.all(VIEWS.flatMap((v) => SIZES.map((s) => run(b, +s, v))));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
