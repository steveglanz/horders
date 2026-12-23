// Batch 16 step 5zzzzf (5zzzzb panel, 23 Dec 2026): small things, checked in the real build on a phone, in 2D and 3D.
//   quench  "Quench it, or the light round you shrinks" leaves with the Snuff it is about, and stays while that is still cast
//   jar     the Sealed Jar's sign keeps off the action bar and its Heat bar, and off the way-on arrow, wherever you stand
//   stand   "Stand here 3.4" is whole on the screen while its gold circle shows at the edge
//   less    "Show less" goes back to the win (or loss) screen "More about this delve" was tapped on
//   x       the X in Settings sits in the middle of its button
// The words are in tests/smallthings-5zzzzf.test.ts.
// Usage: npm run build && node tools/smallthings5zzzzf.cjs <outDir>   (KINDS=quench,...  VIEWS=2d,3d  DIST=<dir>). About a minute and a half.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/smallthings5zzzzf');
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
// A run opens one delve and checks all of its kinds in it, in order. 320 wears Large text.
const RUNS = [
  ...['3d', '2d'].flatMap((v) => [P320, P430].flatMap((p) => [[['jar'], p, v], [['stand', 'quench'], p, v]])),
  [['win'], P390, '2d'], [['loss'], P390, '2d'], [['x'], P320, '2d'],
];
const KINDS = process.env.KINDS?.split(','), VIEWS = process.env.VIEWS?.split(',');
const wanted = (k) => !KINDS || KINDS.includes(k === 'win' || k === 'loss' ? 'less' : k);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

/** In the page: the 3D view's words are painted on a flat canvas, so note where each one lands (page px). */
const WATCH = () => {
  const P = CanvasRenderingContext2D.prototype, was = P.fillText;
  window.__said = [];
  P.fillText = function (t, x, y, ...a) {
    if (this.canvas.isConnected && /Stand here|Jar|%/.test(t)) {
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
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([s, l]) => { localStorage.setItem('horders.hero.v1', s); localStorage.setItem('horders.display.v1', JSON.stringify(l ? { text: 'large' } : {})); }, [save, W < 390]);
  if (view === '3d') await ctx.addInitScript(WATCH);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}${god ? '&god=1' : ''}`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.addScriptTag({ content: `window.__words = ${WORDS};` });
  await page.waitForTimeout(600);
  return { ctx, page, errs };
}
const go = (page, place, tier) => page.evaluate(([d, t]) => { const h = window.__ember.hub(); h.dungeon = d; h.tier = t; h.render(); document.getElementById('startBtn').click(); }, [place, tier]);

const CHECKS = {
  /** The Queen casts Snuff beside you, twice: once stopped a second in, once left alone. */
  async quench({ page, tag, shot }) {
    const r = await page.evaluate(async () => {
      const s = window.__ember.scene(), w = s.world, X = w.player.x, Y = w.player.y, wait = (n) => new Promise((f) => setTimeout(f, n));
      s.autopilot = false;
      const i = w.spawn('nhevra', X, Y - 120), pin = { cast: '' };
      const hold = () => {
        w.bossIndex = i; w.player.x = w.player.px = X; w.player.y = w.player.py = Y; w.phase = 'fight';
        w.enemies.forEach((q, k) => { if (k !== i) q.alive = false; });
        const e = w.enemies[i];
        Object.assign(e, { alive: true, hp: e.maxHp * 0.9, x: X, px: X, y: Y - 120, py: Y - 120, gcd: 9, castId: pin.cast, castName: pin.cast ? 'Snuff' : '', castDur: 6, castT: pin.cast ? 1 : 0, interruptible: !!pin.cast });
        for (const l of [w.telegraphs, w.strikes, w.zones]) l.forEach((q) => { q.alive = false; });
      };
      const step = w.step.bind(w); w.step = (...a) => { const q = step(...a); hold(); return q; };
      hold(); await wait(400);
      const up = () => { const e = document.getElementById('banner'); return getComputedStyle(e).opacity > 0.5 && /or the light round you shrinks/.test(e.textContent); };
      const say = () => { s.hud.clearBanner(); pin.cast = 'snuff'; w.enemies[i].castId = 'snuff'; s.handleEvents([{ type: 'castStart', index: i, id: 'snuff', name: 'Snuff' }]); };
      say();
      // (Another line may still be speaking: a slow frame or two, and the warning waits its turn.)
      for (let n = 0; n < 40 && !up(); n++) await wait(100);
      const during = up();
      let still = false;
      for (let n = 0; n < 6; n++) { await wait(80); still ||= up(); }
      pin.cast = ''; await wait(700);
      return { during, still, after: up() };
    });
    await shot('quench');
    ok(r.during && r.still && !r.after, `(${tag}) quench: ${JSON.stringify(r)}`);
  },

  /** A gold circle whose middle is close by the screen's edge. */
  async stand({ page, tag, shot, W }) {
    for (const side of [-1, 1]) {
      await page.evaluate((sd) => {
        const s = window.__ember.scene(), w = s.world, v = s.cameras.main.worldView; s.autopilot = false;
        w.telegraphs.forEach((t) => { t.alive = false; });
        // (3D: walk out from the hero to the last spot still 8 px inside the edge.)
        let x = sd < 0 ? v.x + 14 : v.right - 14;
        if (window.__ember.look3d()) for (x = w.player.x; ; x += sd * 2) { const q = s.hd2d.project(x, w.player.y + 80).x; if (sd < 0 ? q < 8 : q > innerWidth - 8) break; }
        w.addTelegraph('circle', x, w.player.y + 20, 60, 0, 0, 30, 0, 'soak', -1);
      }, side);
      await page.waitForTimeout(900);
      const r = await page.evaluate(() => window.__words('soakText', 'Stand here'));
      await shot(`stand${side < 0 ? 'L' : 'R'}`);
      ok(r && r.l >= -0.5 && r.r <= W + 0.5, `(${tag}) stand, ${side < 0 ? 'left' : 'right'} edge: ${r ? `${Math.round(r.l)} to ${Math.round(r.r)} of ${W}` : 'not shown'}`);
    }
  },

  /** You stand at 19 places round the jar (the last three well above it, so it lies by the buttons): its sign is shown at most of them, and never on the buttons or the arrow. */
  async jar({ page, tag, shot, view }) {
    await page.evaluate(() => {
      const s = window.__ember.scene(), w = s.world; s.autopilot = false;
      for (const e of w.enemies) e.alive = false;
      for (const q of w.halls.packs) q.state = 'cleared';
      w.jar.state = 'sealed';
      const step = w.step.bind(w); w.step = (...a) => { const at = window.__at; if (at) { w.player.x = w.player.px = at.x; w.player.y = w.player.py = at.y; } w.jar.t = 0; return step(...a); };
    });
    const seen = { shown: 0, bar: [], arrow: [], arrows: 0, blinks: [] };
    for (let n = 0; n < 19; n++) {
      const r = await page.evaluate(async ([k, slow]) => {
        const s = window.__ember.scene(), j = s.world.jar, a = k < 16 ? (k % 8) * Math.PI / 4 : (k - 16 - 4) * 0.5 - 0.07, d = k < 8 ? 90 : k < 16 ? 165 : 250;
        window.__at = { x: j.x + Math.cos(a) * d, y: j.y + Math.sin(a) * d };
        await new Promise((f) => setTimeout(f, slow ? 1300 : 900));
        s.hud.clearBanner();
        await new Promise((f) => setTimeout(f, 250));
        const c = s.game.canvas.getBoundingClientRect(), q = s.halls.arrowAt, m = s.hudCover;
        // It must not blink: seen or not, the same for 25 frames.
        const was = !!window.__words('jarText', 'Jar|%'); let flips = 0, up = was;
        for (let f = 0; f < 25; f++) { await new Promise((r) => requestAnimationFrame(r)); const now = !!window.__words('jarText', 'Jar|%'); if (now !== up) flips++; up = now; }
        return { flips, sign: window.__words('jarText', 'Jar|%'), arrow: q && { l: c.left + q.l, r: c.left + q.r, t: c.top + q.t, b: c.top + q.b }, bar: { l: m.barL, r: m.barR, t: m.bar, b: innerHeight } };
      }, [n, view === '3d']);
      const on = (q) => r.sign && q && Math.min(r.sign.r, q.r) - Math.max(r.sign.l, q.l) > 2 && Math.min(r.sign.b, q.b) - Math.max(r.sign.t, q.t) > 2;
      if (r.sign) seen.shown++;
      if (r.arrow) seen.arrows++;
      if (r.flips > 1) seen.blinks.push(n);
      if (on(r.bar)) seen.bar.push(n);
      if (on(r.arrow)) seen.arrow.push(n);
      if (n === 6 || (on(r.bar) && seen.bar.length === 1) || (on(r.arrow) && seen.arrow.length === 1)) await shot(`jar${n}`);
    }
    ok(seen.shown >= 10 && !seen.blinks.length && !seen.bar.length && !seen.arrow.length, `(${tag}) jar: ${JSON.stringify(seen)}`);
  },
};

async function delve(b, kinds, size, view) {
  const tag = `${size.join('x')} ${view}${size[0] < 390 ? ' Large' : ''}`, jar = kinds[0] === 'jar';
  const { ctx, page, errs } = await open(b, size, view, jar ? T8 : T4);
  const shot = (n) => page.screenshot({ path: path.join(out, `${n}-${tag.replace(/ /g, '-')}.png`) });
  try {
    await go(page, jar ? 'kiln' : 'coldmarrow', jar ? 5 : 4);
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 90000 });
    if (view === '3d') await page.waitForFunction(() => window.__ember.look3d(), null, { timeout: 90000 });
    await runStarted(page, { ticks: 3, timeout: 90000 });
    for (const k of kinds) if (wanted(k)) await CHECKS[k]({ page, tag, shot, view, W: size[0] });
  } catch (e) { ok(false, `(${tag} ${kinds}) ${e.message.split('\n')[0]}`); await shot('error').catch(() => {}); }
  ok(!errs.length, `(${tag} ${kinds}) no page errors ${errs.slice(0, 2).join(' | ')}`);
  await ctx.close();
}

/** A real delve won, or lost, then More about this delve and Show less. */
async function less(b, won, size) {
  const tag = won ? 'win' : 'loss', layer = won ? '#winflow' : '#lossflow', more = won ? '.wf-more' : '.lf-more';
  const { ctx, page, errs } = await open(b, size, '2d', T4, won);
  const shot = (n) => page.screenshot({ path: path.join(out, `less-${tag}-${n}.png`) });
  try {
    await go(page, 'kiln', 1);
    await page.waitForFunction((win) => {
      const s = window.__ember.scene(), w = s?.world; if (!w) return false;
      s.autopilot = true; s.autoPick = true; s.warp = 10;
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      if (win) { for (const e of w.enemies) if (e.alive && e.hp > 1) e.hp = 1; } else if (w.time > 3) w.player.hp = Math.min(w.player.hp, 1);
      return !document.getElementById('end').hidden;
    }, won, { timeout: 120000, polling: 100 });
    if (won) {
      await page.waitForFunction(() => document.querySelector('#winflow .wf-chest')?.checkVisibility(), null, { timeout: 20000 });
      await page.waitForTimeout(700);
      await page.locator('#winflow .wf-chest').tap();
    }
    await page.waitForFunction(([l, m]) => { const e = document.querySelector(`${l}:not([hidden]) ${m}`); return !!e && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); }, [layer, more], { timeout: 20000 });
    await page.waitForTimeout(1500);
    const read = () => page.evaluate((l) => { const e = document.querySelector(l); return { up: !e.hidden, says: e.hidden ? '' : e.innerText.replace(/\s+/g, ' ').trim(), over: getComputedStyle(document.querySelector('#end .endwrap')).visibility }; }, layer);
    const before = await read(); await shot('1-before');
    for (const round of [1, 2]) {
      await page.locator(`${layer} ${more}`).tap();
      await page.waitForTimeout(500);
      const open = await read(); if (round === 1) await shot('2-more');
      await page.locator('#endMore').tap();
      await page.waitForTimeout(700);
      const after = await read(); if (round === 1) await shot('3-less');
      ok(before.up && !open.up && open.over === 'visible' && after.up && after.says === before.says && after.over === 'hidden', `(${tag}, time ${round}) less: back on it ${after.up}, same words ${after.says === before.says}`);
      if (!after.up) break;
    }
    if (!(await read()).up) return;
    await page.locator(`${layer} ${won ? '.wf-back' : '.lf-back'}`).tap();
    await page.waitForTimeout(700);
    const t = await page.evaluate((l) => ({ town: !document.getElementById('title').hidden, layer: !document.querySelector(l).hidden }), layer);
    ok(t.town && !t.layer, `(${tag}) less: Back to town still lands in town`);
  } catch (e) { ok(false, `(${tag}) ${e.message.split('\n')[0]}`); await shot('error').catch(() => {}); }
  finally { ok(!errs.length, `(${tag}) no page errors ${errs.slice(0, 2).join(' | ')}`); await ctx.close(); }
}

async function x(b, size) {
  const { ctx, page } = await open(b, size, '2d', T4);
  await page.evaluate(() => { document.getElementById('settings').hidden = false; });
  await page.waitForTimeout(400);
  // Where the X's ink lies in a picture of the button, against the button's middle.
  const q = await page.locator('#settings .sheet-x').boundingBox();
  const png = await page.screenshot({ path: path.join(out, 'x-settings.png'), clip: q });
  const r = await page.evaluate(async (u) => {
    const im = new Image(); im.src = u; await im.decode();
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data, box = { l: 1e9, r: 0, t: 1e9, b: 0 };
    for (let y = 8; y < c.height - 8; y++) for (let i = 8; i < c.width - 8; i++) { const k = (y * c.width + i) * 4; if (d[k] + d[k + 1] + d[k + 2] > 480) { box.l = Math.min(box.l, i); box.r = Math.max(box.r, i + 1); box.t = Math.min(box.t, y); box.b = Math.max(box.b, y + 1); } }
    return { dx: ((box.l + box.r) / 2 - c.width / 2) / 2, dy: ((box.t + box.b) / 2 - c.height / 2) / 2, w: c.width / 2, h: c.height / 2, ink: (box.r - box.l) / 2 };
  }, `data:image/png;base64,${png.toString('base64')}`);
  ok(r.ink > 4 && Math.abs(r.dx) <= 1.5 && Math.abs(r.dy) <= 2.5, `(${size.join('x')} Large) x: off its middle by ${JSON.stringify(r)}`);
  await ctx.close();
}

(async () => {
  const b = await chromium.launch();
  const todo = RUNS.filter(([k, , v]) => k.some(wanted) && (!VIEWS || VIEWS.includes(v)));
  await Promise.all([0, 1, 2, 3].map(async () => { while (todo.length) { const [k, size, v] = todo.shift(); if (k[0] === 'x') await x(b, size); else if (k[0] === 'win' || k[0] === 'loss') await less(b, k[0] === 'win', size); else await delve(b, k, size, v); } }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
