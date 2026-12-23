// Batch 16 step 5zzzzk (5zzzzg panel, 23 Dec 2026): small things from the panel played in 3D, in the real build.
//   light   the Coldmarrow's corridors: the coal's light reaches the floor and stops where the floor does (3D)
//   guard   the gold chevron over the door guard is not on the foe's name (3D)
//   stack   a named foe, and Cousin Fork's second flame, standing behind the Ashvents' vent stacks can be seen (3D)
//   name    with no call up, a hit's name keeps off a boss close above you where there is room (2D and 3D)
//   bag     the back arrow stays on the screen, and answers a tap, with Bags scrolled down
//   forge   "Better gear to wear" stays after Bags was opened and nothing put on, and goes once it is worn
//   journal the two boss sections each say what they are, and fit
// Usage: npm run build && node tools/smallthings5zzzzk.cjs <outDir>   (KINDS=  SIZES=320,430  DIST=<dir>). About a minute.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/smallthings5zzzzk');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const T4 = fs.readFileSync(path.join(__dirname, 'heroes/hero-t4.json'), 'utf8'), T8 = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

const KINDS = (process.env.KINDS || 'light,guard,stack,name,bag,forge,journal').split(','), SIZES = (process.env.SIZES || '320,430').split(',');
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

/** In the page: the 3D view's words are painted on a flat canvas, so note where each one lands (page px). */
const WATCH = () => {
  const P = CanvasRenderingContext2D.prototype, was = P.fillText;
  window.__said = [];
  P.fillText = function (t, x, y, ...a) {
    if (this.canvas.isConnected) {
      const m = this.getTransform(), q = this.canvas.getBoundingClientRect(), k = q.width / this.canvas.width;
      const w = this.measureText(t).width * m.a * k, h = parseFloat(/([\d.]+)px/.exec(this.font)[1]) * m.d * k;
      const X = q.left + (x * m.a + m.e) * k, Y = q.top + (y * m.d + m.f) * k;
      const top = this.textBaseline === 'bottom' ? Y - h : this.textBaseline === 'middle' ? Y - h / 2 : Y;
      window.__said.push({ s: t, l: X - w / 2, r: X + w / 2, t: top, b: top + h, at: performance.now() });
      if (window.__said.length > 600) window.__said.splice(0, 300);
    }
    return was.call(this, t, x, y, ...a);
  };
};

async function open(b, [W, H], view, save) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([s, l]) => { localStorage.setItem('horders.hero.v1', s); localStorage.setItem('horders.display.v1', JSON.stringify(l ? { text: 'large' } : {})); }, [save, W < 390]);
  if (view === '3d') await ctx.addInitScript(WATCH);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(600);
  return { ctx, page, errs };
}

/** A delve started, your hero held at `window.__at`, foes held by `window.__pin` after every step. */
async function delve(page, place, tier, view, opts) {
  await page.evaluate(([d, t]) => { const h = window.__ember.hub(); h.dungeon = d; h.tier = t; h.render(); document.getElementById('startBtn').click(); }, [place, tier]);
  await runStarted(page, { ticks: 3, timeout: 90000 });
  if (opts) {
    await page.evaluate(async (q) => {
      const s = window.__ember.scene(), was = s.world;
      s.scene.restart({ opts: { seed: 7, invulnerable: true, cls: 'emberwright', omens: [], heroLevel: 12, unlockLevel: 12, ...q }, hud: s.hud, onEnd: () => {} });
      while (window.__ember.scene()?.world === was) await new Promise((r) => setTimeout(r, 30));
    }, opts);
    await runStarted(page, { ticks: 3, timeout: 90000 });
  }
  if (view === '3d') await page.waitForFunction(() => window.__ember.look3d(), null, { timeout: 90000 });
  await page.evaluate(() => {
    const s = window.__ember.scene(), w = s.world; s.autopilot = false;
    const step = w.step.bind(w);
    w.step = (...a) => {
      const r = step(...a), at = window.__at;
      if (at) { w.player.x = w.player.px = at.x; w.player.y = w.player.py = at.y; }
      for (const l of [w.telegraphs, w.strikes, w.zones]) l.forEach((q) => { q.alive = false; });
      window.__pin?.(w);
      return r;
    };
  });
}

const RUNS = {
  async light(b, size, tag, shot) {
    const o = await open(b, size, '3d', T4); await delve(o.page, 'coldmarrow', 4, '3d');
    const spot = await o.page.evaluate(() => {
      const w = window.__ember.scene().world, m = w.halls, c = m.corridors[0], a = m.rooms[c.a], z = m.rooms[c.b];
      const e = [c.ax ?? a.x, c.ay ?? a.y, c.bx ?? z.x, c.by ?? z.y], d = Math.hypot(e[2] - e[0], e[3] - e[1]);
      for (const q of m.packs) q.state = 'cleared';
      window.__pin = () => { w.player.coal = 1; w.enemies.forEach((q) => { q.alive = false; }); };
      window.__at = { x: (e[0] + e[2]) / 2, y: (e[1] + e[3]) / 2 };
      return { ux: (e[2] - e[0]) / d, uy: (e[3] - e[1]) / d };
    });
    await o.page.waitForTimeout(1500);
    // How bright the floor layer the 3D view lays down is, across the corridor: on its floor, and in the dark beside it.
    const r = await o.page.evaluate(({ ux, uy }) => {
      const s = window.__ember.scene(), f = s.bridge, p = s.world.player, rad = p.coalR ?? s.world.coalMaxR;
      const lit = (off) => { const x = p.x - uy * off, y = p.y + ux * off, k = f.n / f.span; return f.ctx.getImageData(Math.round((x - f.cx) * k + f.n / 2), Math.round((y - f.cy) * k + f.n / 2), 1, 1).data[3]; };
      return { rad: Math.round(rad), floor: [-60, 60].map(lit), dark: [-0.9 * rad, -95, 95, 0.9 * rad].map(lit) };
    }, spot);
    await shot(o.page, 'light');
    ok(r.rad > 100 && r.floor.every((v) => v > 20) && r.dark.every((v) => v === 0), `(${tag} 3d) light: ${JSON.stringify(r)}`);
    return o;
  },

  async guard(b, size, tag, shot) {
    const o = await open(b, size, '3d', T8); await delve(o.page, 'kiln', 1, '3d', { dungeon: 'ashvents', tier: 9, halls: true });
    // (On the small phone your hero stands above the guard: from below it the guard is close under the top boxes, and the chevron points up from under it.)
    await o.page.evaluate((small) => {
      const w = window.__ember.scene().world, m = w.halls, k = m.packs.findIndex((p) => p.guard), rm = m.rooms[m.packs[k].room];
      window.__at = small ? { x: rm.x + 110, y: rm.y - 110 } : { x: rm.x + 20, y: rm.y + 130 };
      w.enemies.forEach((q) => { q.alive = false; });
      const i = w.spawn('cinderBrute', rm.x, rm.y - 20), e = w.enemies[i]; e.pack = k; e.named = 0; m.packs[k].state = 'awake';
      // (A tough foe by you takes the frame at the top, so the guard's own name stands over it.)
      const X = window.__at.x + (small ? 60 : 130), Y = window.__at.y, n = w.spawn('cinderBrute', X, Y), f = w.enemies[n]; f.pack = k; f.named = 1; f.maxHp = e.maxHp / 2;
      window.__pin = () => { w.phase = 'fight'; w.enemies.forEach((q, j) => { if (j !== i && j !== n) q.alive = false; }); Object.assign(f, { alive: true, hp: f.maxHp, x: X, px: X, y: Y, py: Y, castId: '', gcd: 9 }); Object.assign(e, { alive: true, x: rm.x + (window.__dx ?? 0), px: rm.x + (window.__dx ?? 0), y: rm.y - 20, py: rm.y - 20, hp: e.maxHp * 0.9, castId: '', stunT: 0, gcd: 9 }); };
    }, size[0] < 390);
    const seen = { looks: 0, on: 0 };
    for (const dx of [0, -70, 70, -110]) {
      await o.page.evaluate((d) => { window.__dx = d; window.__ember.scene().hud.clearBanner(); }, dx);
      // (The camera still glides to the held hero at first, about 5 px a frame on a slow machine: look once it stands.)
      await o.page.evaluate(() => { window.__was = null; });
      await o.page.waitForFunction(() => { const g = window.__ember.scene().halls.guardAt, was = window.__was; window.__was = g && { t: g.t, l: g.l }; return !!g && !!was && Math.hypot(g.t - was.t, g.l - was.l) < 0.5; }, null, { timeout: 30000, polling: 200 });
      for (let n = 0; n < 5; n++) { await o.page.waitForTimeout(150);
      const r = await o.page.evaluate(() => {
        const el = document.getElementById('hallsGuard'), now = performance.now(), g = window.__ember.scene().halls.guardAt, c = window.__ember.scene().game.canvas.getBoundingClientRect();
        if (el.hidden || !g) return null;
        const last = window.__said.at(-1)?.at ?? 0, names = window.__said.filter((q) => now - last < 1000 && last - q.at < 40 && !/^[+\d]|!$/.test(q.s) && q.t < c.top + g.b + 80 && q.b > c.top + g.t - 80 && Math.abs((q.l + q.r) / 2 - c.left - (g.l + g.r) / 2) < 90);
        return { n: names.length, on: names.some((q) => q.l < c.left + g.r && q.r > c.left + g.l && q.t < c.top + g.b && q.b > c.top + g.t), s: names.at(-1)?.s };
      });
      if (r?.n) { seen.looks++; seen.on += r.on; seen.name = r.s; } }
      if (dx === 0) await shot(o.page, 'guard');
    }
    ok(seen.looks >= 8 && !seen.on, `(${tag} 3d) guard: ${JSON.stringify(seen)}`);
    return o;
  },

  async stack(b, size, tag, shot) {
    const o = await open(b, size, '3d', T8); await delve(o.page, 'kiln', 1, '3d', { dungeon: 'ashvents', tier: 9, halls: true });
    // How much of a figure shows: the picture with it there against the picture without it.
    const share = async (name) => {
      const box = await o.page.evaluate(() => { const s = window.__ember.scene(), e = s.world.enemies[window.__who], v = s.hd2d, h = v.foeHead(window.__who), p = v.project(e.x, e.y), c = s.game.canvas.getBoundingClientRect(), t = p.y - h.y; return { x: Math.round(c.left + p.x - t * 0.25), y: Math.round(c.top + h.y + t * 0.15), width: Math.round(t * 0.5), height: Math.round(t * 0.7) }; });
      const a = await o.page.screenshot({ clip: box }); await shot(o.page, name);
      await o.page.evaluate(() => { window.__hide = true; }); await o.page.waitForTimeout(700);
      const z = await o.page.screenshot({ clip: box });
      await o.page.evaluate(() => { window.__hide = false; }); await o.page.waitForTimeout(700);
      return o.page.evaluate(async ([p, q]) => {
        const px = async (u) => { const im = new Image(); im.src = `data:image/png;base64,${u}`; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
        const A = await px(p), Z = await px(q); let n = 0;
        for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - Z[i]) + Math.abs(A[i + 1] - Z[i + 1]) + Math.abs(A[i + 2] - Z[i + 2]) > 60) n++;
        return +(n / (A.length / 4)).toFixed(2);
      }, [a.toString('base64'), z.toString('base64')]);
    };
    const room = async (dx, dy) => { await o.page.evaluate(([x, y]) => { window.__off = { x, y }; window.__ember.scene().hud.clearBanner(); }, [dx, dy]); await o.page.waitForTimeout(900); };
    await o.page.evaluate(() => {
      const w = window.__ember.scene().world, m = w.halls, k = m.packs.findIndex((p) => p.guard), rm = m.rooms[m.packs[k].room];
      window.__off = { x: 0, y: 0 }; window.__rm = { x: rm.x, y: rm.y, r: rm.r };
      w.enemies.forEach((q) => { q.alive = false; });
      const i = w.spawn('cinderBrute', rm.x, rm.y); window.__who = i; const e = w.enemies[i]; e.pack = k; m.packs[k].state = 'awake';
      window.__at = { x: rm.x + 150, y: rm.y + 40 };
      window.__pin = () => { w.phase = 'fight'; w.enemies.forEach((q, j) => { if (j !== i) q.alive = false; }); const x = rm.x + window.__off.x + (window.__hide ? 900 : 0), y = rm.y + window.__off.y; Object.assign(e, { alive: true, x, px: x, y, py: y, hp: e.maxHp * 0.9, castId: '', stunT: 0, gcd: 9 }); };
    });
    { const seen = []; for (const dy of [-120, -160, -200, -240, -280]) { await room(0, dy); seen.push([dy, await share(`stack-room${dy}`)]); } console.log(`     (${tag}) room, share of the foe seen by how far back: ${JSON.stringify(seen)}`); ok(Math.min(...seen.map((q) => q[1])) >= 0.3, `(${tag} 3d) stack, room: least ${Math.min(...seen.map((q) => q[1]))}`); }
    await o.ctx.close();
    // The boss room's far stacks, with Cousin Fork's first flame out in the open and the second just behind one.
    const p = await open(b, size, '3d', T8); o.page = p.page; o.ctx = p.ctx; o.errs.push(...p.errs);
    await delve(o.page, 'kiln', 1, '3d', { dungeon: 'ashvents', tier: 9, halls: false, route: ['ysmeret'] });
    await o.page.evaluate(() => {
      const w = window.__ember.scene().world, R = w.arenaR * 0.55; window.__off = { x: 0, y: 0 }; w.enemies.forEach((q) => { q.alive = false; });
      const [i, j] = [w.spawn('ysmeret', R, 0), w.spawn('ysmeret', 0, -R)]; window.__who = j; window.__at = { x: 110, y: -R + 120 };
      window.__pin = () => {
        w.phase = 'fight'; w.bossIndex = i; w.enemies.forEach((q, k) => { if (k !== i && k !== j) q.alive = false; });
        const put = (k, x, y) => Object.assign(w.enemies[k], { alive: true, x, px: x, y, py: y, hp: w.enemies[k].maxHp * 0.9, castId: '', gcd: 9, restCalm: 0, restN: 0 });
        put(i, -150, -R + 160); put(j, window.__off.x + (window.__hide ? 5000 : 0), -R + window.__off.y);
      };
    });
    { const seen = []; for (const dy of [0, -40]) { await room(0, dy); seen.push([dy, await share(`stack-boss${dy}`)]); } console.log(`     (${tag}) boss room, share of the second flame seen: ${JSON.stringify(seen)}`); ok(Math.min(...seen.map((q) => q[1])) >= 0.3, `(${tag} 3d) stack, boss room: least ${Math.min(...seen.map((q) => q[1]))}`); }
    return o;
  },

  async name(b, size, tag, shot) {
    let first;
    for (const view of ['2d', '3d']) {
      const o = await open(b, size, view, T4); await delve(o.page, 'coldmarrow', 4, view);
      await o.page.evaluate(() => {
        const s = window.__ember.scene(), w = s.world, X = w.player.x, Y = w.player.y; window.__at = { x: X, y: Y };
        const i = w.spawn('nhevra', X, Y - 100), e = w.enemies[i]; window.__who = i; e.maxHp = 1e6; e.spawnedAt -= 9;
        window.__pin = () => { w.phase = 'fight'; w.bossIndex = i; w.enemies.forEach((q, k) => { if (k !== i) q.alive = false; }); Object.assign(e, { alive: true, x: X + (window.__dx ?? 0), px: X + (window.__dx ?? 0), y: Y - 90, py: Y - 90, gcd: 9, restCalm: 0, restN: 0, hp: 8.9e5, castId: '' }); };
      });
      await o.page.waitForTimeout(1500);
      const seen = { looks: 0, on: 0, calls: 0 };
      for (const [dx, word] of [[0, 'Cinder Mark!'], [15, 'Snuffer Hunt!'], [-15, 'Lunge!']]) {
        const r = await o.page.evaluate(async ([d, word, v3, snap]) => {
          window.__dx = d; const s = window.__ember.scene(), w = s.world, wait = (n) => new Promise((f) => setTimeout(f, n));
          s.hud.clearBanner(); await wait(500);
          s.floats.forEach((f) => { f.life = 0; f.txt.setVisible(false); });
          const f = s.floatText(w.player.x, w.player.y - 60, word, '#ff8a7a', 18); f.name = true; f.life = 1.6;
          await wait(500); s.hud.clearBanner(); await wait(120);
          const c = s.game.canvas.getBoundingClientRect(); let on = 0, looks = 0, calls = 0, at;
          for (let n = 0; n < 5; n++) {
            await wait(60); if (s.hud.topSpeaks) { calls++; continue; }
            let q, B;
            if (v3) { const l = window.__said.filter((z) => z.s === word).at(-1); q = l && performance.now() - l.at < 300 ? l : null; B = s.bossBox3d(s.hd2d, 1); if (B) B = { l: c.left + B.l, r: c.left + B.r, t: c.top + B.t, b: c.top + B.b }; }
            else { const t = f.txt; q = f.life > 0 && t.visible ? { l: t.x - t.displayWidth / 2, r: t.x + t.displayWidth / 2, t: t.y - t.displayHeight / 2, b: t.y + t.displayHeight / 2 } : null; B = s.bossBox2d(); }
            if (!q || !B) continue; looks++; at = [q, B].map((z) => [z.l, z.r, z.t, z.b].map(Math.round));
            if (q.l < B.r - 1 && q.r > B.l + 1 && q.t < B.b - 1 && q.b > B.t + 1) on++;
          }
          return { on, looks, calls, at };
        }, [dx, word, view === '3d']);
        await shot(o.page, `name-${view}${dx}`);
        seen.looks += r.looks; seen.on += r.on; seen.calls += r.calls; (seen.at ??= []).push(r.at);
      }
      ok(seen.looks >= 6 && !seen.on, `(${tag} ${view}) name: ${JSON.stringify(seen)}`);
      ok(!o.errs.length, `(${tag} ${view}) name: no page errors ${o.errs.slice(0, 2).join(' | ')}`);
      if (view === '2d') await o.ctx.close(); else first = o;
    }
    return first;
  },

  async bag(b, size, tag, shot) {
    // (Enough spare pieces that both phones have something to scroll.)
    const h = JSON.parse(T8), it = h.inventory[0]; for (let k = 0; k < 40; k++) h.inventory.push({ ...it, id: `x${k}`, ilvl: 1, rarity: 'common', mythic: undefined, stats: [{ stat: 'power', value: 0.1 }] });
    const o = await open(b, size, '2d', JSON.stringify(h));
    await o.page.evaluate(() => window.__ember.hub().go('bags')); await o.page.waitForTimeout(500);
    const r = await o.page.evaluate(async () => {
      const g = document.getElementById('bag'), was = g.scrollTop; g.scrollTop = 500; await new Promise((f) => setTimeout(f, 300));
      const e = document.getElementById('bagBack'), q = e.getBoundingClientRect(), at = document.elementFromPoint(q.left + q.width / 2, Math.max(0, q.top + q.height / 2));
      return { scrolled: Math.round(g.scrollTop - was), top: Math.round(q.top), hit: !!at && e.contains(at) };
    });
    await shot(o.page, 'bag');
    if (r.hit) { await o.page.locator('#bagBack').tap(); await o.page.waitForTimeout(300); r.shut = await o.page.evaluate(() => document.getElementById('bag').hidden); }
    ok(r.scrolled > 100 && r.top >= 0 && r.hit && r.shut, `(${tag}) bag: ${JSON.stringify(r)}`);
    return o;
  },

  async forge(b, size, tag, shot) {
    // The better helm: the worn one again, thirty levels up and twice as strong.
    const h = JSON.parse(T8), c = h.heroes ? h.heroes[h.cls] ?? h : h, worn = c.inventory.find((i) => i.id === c.equipped.head);
    c.inventory.push({ ...worn, id: worn.id + 90000, ilvl: worn.ilvl + 30, stats: worn.stats.map((s) => ({ ...s, value: s.value * 2 })) });
    const o = await open(b, size, '2d', JSON.stringify(h));
    const plate = () => o.page.evaluate(() => { const e = document.querySelector('.town-plate[data-b="forge"]'); return e ? e.innerText.replace(/\s+/g, ' ') : ''; });
    const visit = async (wear) => {
      await o.page.evaluate(() => window.__ember.hub().go('bags')); await o.page.waitForTimeout(400);
      if (wear) { await o.page.locator('[data-ebest]').first().tap(); await o.page.waitForTimeout(500); }
      await o.page.evaluate(() => { document.getElementById('sheet').hidden = true; document.getElementById('bagBack').click(); }); await o.page.waitForTimeout(500);
      return plate();
    };
    const looked = await visit(false); await shot(o.page, 'forge'); const wore = await visit(true);
    ok(/Equip/.test(looked) && wore && !/Equip/.test(wore), `(${tag}) forge: opened and nothing put on "${looked}", put on "${wore}"`);
    return o;
  },

  async journal(b, size, tag, shot) {
    const o = await open(b, size, '2d', T8);
    await o.page.evaluate(() => window.__ember.hub().openJournal?.()); await o.page.waitForTimeout(600);
    const r = await o.page.evaluate(() => {
      const n = [...document.querySelectorAll('#sheet .seen-n')]; n[0]?.scrollIntoView({ block: 'center' });
      return n.map((e) => ({ of: e.previousElementSibling.textContent, says: e.textContent, fits: e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= innerWidth }));
    });
    await shot(o.page, 'journal');
    ok(r.length === 2 && r[0].says !== r[1].says && r.every((q) => q.fits), `(${tag}) journal: ${JSON.stringify(r)}`);
    return o;
  },
};

(async () => {
  const b = await chromium.launch();
  const todo = KINDS.flatMap((k) => SIZES.map((s) => [k, s === '320' ? [320, 568] : [430, 932]]));
  await Promise.all([0, 1, 2, 3].map(async () => {
    while (todo.length) {
      const [k, size] = todo.shift(), tag = `${size.join('x')}${size[0] < 390 ? ' Large' : ''}`;
      try {
        const o = await RUNS[k](b, size, tag, (page, n) => page.screenshot({ path: path.join(out, `${n}-${size[0]}.png`) }));
        ok(!o.errs.length, `(${tag}) ${k}: no page errors ${o.errs.slice(0, 2).join(' | ')}`);
        await o.ctx.close();
      } catch (e) { ok(false, `(${tag} ${k}) ${e.message.split('\n')[0]}`); }
    }
  }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
