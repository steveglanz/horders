// Batch 16 step 5zzzzv (5zzzzt panel, 24 Dec 2026): the slips that panel found, in the real build.
//   party   a friend's skill never floats your own skill's name; your own still does
//   town    at Large text the Forge's and the Notice Board's signs stand apart, tags whole, with the longest tags
//   bis     "Best for you" never names a lower item level than the piece you wear
//   key     the Key line on the end screen wears a drawn key, not a font's fallback box
//   fell    the boss down: no "Finish the boss!", and her last mark is gone (3D)
//   ding    "Cleared!" never runs in under the Sealed Jar's banner
//   toast   a long name breaks between its words in the loot box
//   best    Equip best says why a higher-iLvl ring stays in the bag
//   vent    an empty vent's badge is gold, not red (3D)
// Usage: npm run build && node tools/smallthings5zzzzv.cjs <outDir>   (KINDS=  SIZES=320,430  DIST=<dir>). About a minute.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/smallthings5zzzzv');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const T4 = fs.readFileSync(path.join(__dirname, 'heroes/hero-t4.json'), 'utf8'), T8 = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const H15 = fs.readFileSync(path.join(__dirname, 'heroes/hero-h15-rings.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

const KINDS = (process.env.KINDS || 'party,town,bis,key,fell,ding,toast,best,vent').split(','), SIZES = (process.env.SIZES || '320,430').split(',');
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

async function open(b, [W, H], view, save, still) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +(process.env.DSF || 1), isMobile: true, hasTouch: true, reducedMotion: still ? 'reduce' : 'no-preference' });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([s, l]) => { localStorage.setItem('horders.hero.v1', s); localStorage.setItem('horders.display.v1', JSON.stringify(l ? { text: 'large' } : {})); }, [save, W < 390]);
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

/** A piece of the screen as [r, g, b] pixels. */
async function pixels(page, clip) {
  const shot = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (u) => { const im = new Image(); im.src = `data:image/png;base64,${u}`; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, o = []; for (let i = 0; i < d.length; i += 4) o.push([d[i], d[i + 1], d[i + 2]]); return o; }, shot);
}
/** The Kiln's or the Ashvents' map with every room won and your hero put down at `at`. */
const clearMap = (page) => page.evaluate(() => { const w = window.__ember.scene().world; for (const q of w.halls.packs) q.state = 'cleared'; w.enemies.forEach((e) => { e.alive = false; }); });

const RUNS = {
  async party(b, size, tag) {
    const o = await open(b, size, '2d', T8); await delve(o.page, 'kiln', 1, '2d', { dungeon: 'kiln', tier: 3, halls: true, cls: 'bulwark', party: [{ cls: 'duskblade' }] });
    const said = await o.page.evaluate(async () => {
      const s = window.__ember.scene(), w = s.world, name = w.abilities[2].name, out = { name };
      for (const who of [1, 0]) {
        const seen = []; const ft = s.floatText; s.floatText = function (...a) { seen.push(a[2]); return ft.apply(this, a); };
        let sent = false;
        window.__pin = () => { if (!sent) { sent = true; const p = w.heroData(who).player; w.events.push({ type: 'ability', hero: who, slot: 2, x: p.x, y: p.y, angle: 0, r: 70 }); } };
        for (let i = 0; i < 100 && !sent; i++) await new Promise((r) => setTimeout(r, 50));
        await new Promise((r) => setTimeout(r, 300));
        window.__pin = null; s.floatText = ft; out[who ? 'friend' : 'you'] = seen.filter((t) => t === name).length;
      }
      return out;
    });
    ok(said.friend === 0 && said.you === 1, `(${tag}) party: ${JSON.stringify(said)}`);
    return o;
  },

  async town(b, size, tag, shot) {
    const h = { ...JSON.parse(T4), runs: 12, wins: 9 };
    const o = await open(b, size, '2d', JSON.stringify(h), true);
    for (const [f, n, t] of [['New', '+48', ''], ['Equip', 'pick 1', 'New'], ['Upgrade', 'pick 3', '12 pts'], ['Refire', 'New', '2 pts']]) {
      const r = await o.page.evaluate(([forge, board, trade]) => {
        const hub = window.__ember.hub(); hub.go('town'); hub.render();
        for (const [k, v] of Object.entries({ forge, board, trade })) { const p = document.querySelector(`.town-plate[data-b="${k}"]`); if (!p) return { missing: k }; p.querySelector('.tb')?.remove(); if (v) p.insertAdjacentHTML('beforeend', `<b class="tb">${v}</b>`); }
        hub.nudgePlates();
        // Each sign and each tag, as its own box: none may lie on another sign's.
        const ps = [...document.querySelectorAll('.town-plate')].map((e) => ({ n: e.dataset.b || e.dataset.dark || 'hearth', rs: [e, e.querySelector('.tb')].filter(Boolean).map((q) => q.getBoundingClientRect()) }));
        const hits = [], off = [];
        ps.forEach((a, i) => { for (const q of a.rs) if (q.left < 0 || q.right > innerWidth) off.push(a.n); ps.slice(i + 1).forEach((c) => { for (const q of a.rs) for (const z of c.rs) if (q.left < z.right - 1 && z.left < q.right - 1 && q.top < z.bottom - 2 && z.top < q.bottom - 2) hits.push(`${a.n}/${c.n}`); }); });
        return { hits: [...new Set(hits)], off, up: [...document.querySelectorAll('.tagup')].map((e) => e.dataset.b) };
      }, [f, n, t]);
      await shot(o.page, `town-${f}`);
      ok(r.hits && !r.hits.length && !r.off.length, `(${tag}) town, ${f} / ${n} / ${t || '-'}: ${JSON.stringify(r)}`);
    }
    return o;
  },

  async bis(b, size, tag) {
    const o = await open(b, size, '2d', H15);
    const r = await o.page.evaluate(() => {
      const hub = window.__ember.hub(), me = hub.hero(); hub.render();
      return [...document.querySelectorAll('#heroCard .slot[data-slot]')].map((e) => { const it = me.inventory.find((i) => i.id === me.equipped[e.dataset.slot]); return { slot: e.dataset.slot, worn: it?.ilvl, best: e.querySelector('.bis')?.textContent.trim() }; });
    });
    ok(r.length === 6 && r.every((q) => { const n = /(\d+)$/.exec(q.best); return !n || +n[1] >= q.worn; }), `(${tag}) bis: ${JSON.stringify(r)}`);
    return o;
  },

  async key(b, size, tag, shot) {
    const o = await open(b, size, '2d', H15); await delve(o.page, 'kiln', 1, '2d', { dungeon: 'kiln', tier: 3, halls: true });
    const r = await o.page.evaluate(async () => {
      const s = window.__ember.scene(), w = s.world; s.scene.pause(); w.victory = true; w.state = 'ended';
      s.hud.showEnd(w, { heroXp: 330, levelsGained: 0, items: [], embers: 0, carriedEmbers: 18, achievements: [], collectionNew: [], collectionRewards: [], keyFrom: 19, keyTo: 20 }, window.__ember.hero());
      document.querySelectorAll('#winflow, #lossflow').forEach((e) => { e.hidden = true; });
      document.getElementById('end').classList.add('more');
      await new Promise((q) => setTimeout(q, 1200));
      const k = document.querySelector('.keynote'); k?.scrollIntoView({ block: 'center' }); return { text: k?.textContent, svg: !!k?.querySelector('svg') };
    });
    await shot(o.page, 'key');
    ok(r.svg && !/⚿/.test(r.text) && /Key/.test(r.text), `(${tag}) key: ${JSON.stringify(r)}`);
    return o;
  },

  async fell(b, size, tag, shot) {
    const o = await open(b, size, '3d', T8);
    await o.page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 1; h.render(); document.getElementById('startBtn').click(); });
    // The rooms go by fast: every foe but the boss has 1 health, until she is up.
    await o.page.waitForFunction(() => {
      const s = window.__ember.scene(), w = s?.world; if (!w) return false;
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      if (w.bossUp) { s.autopilot = false; s.warp = 1; return true; }
      s.autopilot = true; s.autoPick = true; s.warp = 8;
      for (const e of w.enemies) if (e.alive && e.hp > 1) e.hp = 1;
      return false;
    }, null, { timeout: 120000, polling: 100 });
    const box = await o.page.evaluate(async () => {
      const s = window.__ember.scene(), w = s.world, p = w.player, step = w.step.bind(w), at = { x: p.x, y: p.y };
      w.step = (...a) => {
        const r = step(...a); if (w.state !== 'running') return r;
        p.x = p.px = at.x; p.y = p.py = at.y; p.hp = p.maxHp;
        w.boilStart = w.time - 1; for (const l of [w.telegraphs, w.strikes, w.zones]) l.forEach((q) => { q.alive = false; });
        w.addTelegraph('circle', at.x, at.y + 60, 50, 0, 0, 3, 1, 'hit', -1, 'x'); w.telegraphs.forEach((q) => { if (q.alive) q.t = 1.5; });
        return r;
      };
      await new Promise((r) => setTimeout(r, 2500));
      const c = s.game.canvas.getBoundingClientRect(), q = s.hd2d.project(at.x, at.y + 60); return { x: Math.round(c.left + q.x - 30), y: Math.round(c.top + q.y - 12), width: 60, height: 24 };
    });
    const pink = async () => (await pixels(o.page, box)).filter(([r, g, bl]) => r > 150 && r > g * 1.8 && bl > g).length;
    const next = () => o.page.evaluate(() => document.getElementById('next').textContent);
    const before = { next: await next(), pink: await pink() };
    // A real kill: the scene holds its "falls" moment for 1.7 s before the end screen. Read as soon as she is down.
    await o.page.evaluate(() => { const w = window.__ember.scene().world; const n = w.step; w.step = (...a) => { const r = n(...a), e = w.enemies[w.bossIndex]; if (e?.alive) { e.hp = Math.min(e.hp, 1); w.damageEnemy(w.bossIndex, 1e6, true); } return r; }; });
    await o.page.waitForFunction(() => window.__ember.scene().bossFell, null, { timeout: 60000, polling: 50 });
    const read = await o.page.evaluate(async () => { await new Promise((r) => setTimeout(r, 450)); const s = window.__ember.scene(); s.onEnd = () => {}; return document.getElementById('next').textContent; });
    await shot(o.page, 'fell');
    const after = { next: read, pink: await pink() };
    ok(before.next === 'Finish the boss!' && before.pink > 50 && after.next === '' && after.pink < before.pink * 0.1, `(${tag} 3d) fell: ${JSON.stringify({ before, after })}`);
    return o;
  },

  async ding(b, size, tag, shot) {
    const o = await open(b, size, '2d', T8); await delve(o.page, 'kiln', 1, '2d', { dungeon: 'coldmarrow', tier: 4, halls: true });
    await clearMap(o.page); await o.page.waitForTimeout(3500);
    const r = await o.page.evaluate(async () => {
      const s = window.__ember.scene(), w = s.world, d = document.getElementById('ding'), bn = document.getElementById('banner');
      s.hud.clearBanner(); w.phase = 'intro';
      s.hud.ding('Cleared! +187 health'); s.hud.banner('A Sealed Jar', 'Stand on it to break it, or walk on.');
      const out = { frames: 0, under: 0, worst: 0 }, t0 = performance.now();
      while (performance.now() - t0 < 1500) {
        await new Promise((q) => requestAnimationFrame(q));
        if (+getComputedStyle(d).opacity < 0.1 || !d.classList.contains('show')) continue;
        const a = d.getBoundingClientRect(), z = bn.getBoundingClientRect(), over = Math.min(a.bottom, z.bottom) - Math.max(a.top, z.top);
        out.frames++; if (over > 1) { out.under++; out.worst = Math.max(out.worst, Math.round(over)); }
      }
      return out;
    });
    ok(r.frames > 5 && !r.under, `(${tag}) ding: ${JSON.stringify(r)}`);
    await o.page.evaluate(() => { const h = window.__ember.scene().hud; h.ding('Cleared! +187 health'); h.banner('A Sealed Jar', 'Stand on it to break it, or walk on.'); });
    await o.page.waitForTimeout(600); await shot(o.page, 'ding');
    return o;
  },

  async toast(b, size, tag, shot) {
    const o = await open(b, size, '2d', T8); await delve(o.page, 'kiln', 1, '2d', { dungeon: 'kiln', tier: 3, halls: true });
    const cut = [];
    for (const name of ["The Hearthkeeper's Tinderbox", "Lamplighter's Tunic", 'Clinkerhammer', 'Crackleglazed Greatshield', "Grandmother Slag's Wedding Ring", 'Coal Hod']) {
      const r = await o.page.evaluate((nm) => {
        const s = window.__ember.scene(); document.getElementById('toasts').innerHTML = '';
        s.hud.toast({ id: 'q', slot: 'trinket', rarity: 'epic', ilvl: 9, name: nm, stats: [] }, true, 18, 18);
        const el = document.querySelector('.toast'), t = el.querySelector('b').firstChild, z = el.getBoundingClientRect(), bad = [];
        // Every word on one line, inside the box.
        for (const m of nm.matchAll(/\S+/g)) { const g = document.createRange(); g.setStart(t, m.index); g.setEnd(t, m.index + m[0].length); const q = [...g.getClientRects()]; if ((q.length > 1 && !m[0].includes('-')) || q.some((c) => c.right > z.right + 0.5)) bad.push(m[0]); }
        return { bad, wide: el.classList.contains('wide') };
      }, name);
      if (name.includes('Tinderbox')) { await o.page.waitForTimeout(400); await shot(o.page, 'toast'); }
      cut.push(...r.bad); console.log(`     ${name}: ${JSON.stringify(r)}`);
    }
    ok(!cut.length, `(${tag}) toast: cut ${JSON.stringify(cut)}`);
    return o;
  },

  async best(b, size, tag, shot) {
    const o = await open(b, size, '2d', T4);
    const r = await o.page.evaluate(() => {
      const hub = window.__ember.hub(), me = hub.hero(), worn = me.inventory.find((i) => i.id === me.equipped.ring), helm = me.inventory.find((i) => i.id === me.equipped.head);
      me.inventory = me.inventory.filter((i) => Object.values(me.equipped).includes(i.id));
      me.inventory.push({ id: 'zr', slot: 'ring', rarity: 'common', ilvl: worn.ilvl + 5, name: 'Sulphur Ring', stats: [{ stat: 'power', value: 0.001 }] });
      me.inventory.push({ ...helm, id: 'zh', name: 'Better Helm', ilvl: helm.ilvl + 3, stats: helm.stats.map((s) => ({ ...s, value: s.value * 2 })) });
      hub.openBag(); const left = () => document.querySelector('.ebest-left')?.textContent ?? '', a = left(), up = document.querySelector('[data-ebest]')?.textContent;
      return { up, before: a };
    });
    await o.page.waitForTimeout(300); await shot(o.page, 'best');
    ok(/^Equip best\+/.test(r.up) && /^Sulphur Ring stays in the bag\. Higher iLvl, /.test(r.before), `(${tag}) best: ${JSON.stringify(r)}`);
    return o;
  },

  async vent(b, size, tag, shot) {
    const o = await open(b, size, '3d', T8); await delve(o.page, 'kiln', 1, '3d', { dungeon: 'ashvents', tier: 9, halls: true });
    await clearMap(o.page);
    const box = await o.page.evaluate(async () => {
      const s = window.__ember.scene(), w = s.world, r = w.halls.rooms[w.halls.packs[0].room]; window.__at = { x: r.x, y: r.y + 60 };
      window.__pin = () => { w.telegraphs.forEach((q) => { q.alive = false; }); w.addTelegraph('circle', r.x, r.y - 60, 60, 0, 0, 6, 1, 'soak', -2, 'x'); w.telegraphs.forEach((q) => { if (q.alive) q.t = 2; }); };
      await new Promise((q) => setTimeout(q, 1500)); s.hud.hidePop(); await new Promise((q) => setTimeout(q, 300));
      const c = s.game.canvas.getBoundingClientRect(), p = s.hd2d.project(r.x, r.y - 120); return { x: Math.round(c.left + p.x - 14), y: Math.round(c.top + p.y - 30), width: 28, height: 32 };
    });
    await shot(o.page, 'vent');
    const px = await pixels(o.page, box), red = px.filter(([r, g, bl]) => r > 150 && g < 110 && bl > 60).length, gold = px.filter(([r, g, bl]) => r > 200 && g > 150 && bl < 150).length;
    ok(gold > 40 && red < 10, `(${tag} 3d) vent: ${gold} gold px in the badge, ${red} red`);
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
