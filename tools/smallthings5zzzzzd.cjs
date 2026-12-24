// Batch 16 step 5zzzzzd (5zzzzy panel, 24 Dec 2026): the slips that panel found, in the real build.
//   key     "New best Key here": it is that place's best
//   loot    "See the 2 pieces" on the end screen: the pieces come up above the buttons
//   foot    "Less" and "Town" are as big as the page's other words
//   list    the places' list is never cut mid-row over the tiers, and an arrow says there is more
//   map     under 360 px the chips step aside while the map is open
//   jar2/3  the Sealed Jar's sign never lies on your hero (2D, 3D)
//   icon    a weapon's picture is the thing its name says
//   lava    a Kiln channel has stone banks, dark while it is cold (3D)
//   chalk   a picture of the Coldmarrow's floor on a Quick Study delve (3D)
// Usage: npm run build && node tools/smallthings5zzzzzd.cjs <outDir>   (KINDS=  SIZES=320,430  DIST=<dir>  DSF=2). About a minute.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/smallthings5zzzzzd');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const T4 = fs.readFileSync(path.join(__dirname, 'heroes/hero-t4.json'), 'utf8'), T8 = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

const KINDS = (process.env.KINDS || 'key,loot,foot,list,map,jar2,jar3,icon,lava,chalk').split(','), SIZES = (process.env.SIZES || '320,430').split(',');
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

/** The Kiln's or the Ashvents' map with every room won and your hero put down at `at`. */
const clearMap = (page) => page.evaluate(() => { const w = window.__ember.scene().world; for (const q of w.halls.packs) q.state = 'cleared'; w.enemies.forEach((e) => { e.alive = false; }); });

/** The end screen's More page after a lost or won delve, over the win and loss screens. */
const END = async (page, q) => {
  await page.evaluate(async (q) => {
    const s = window.__ember.scene(), w = s.world, h = window.__ember.hero(); s.scene.pause(); w.victory = q.won; w.state = 'ended';
    const items = q.items.map((name, k) => ({ id: `zz${k}`, slot: 'weapon', rarity: 'common', ilvl: 1, name, stats: [{ stat: 'power', value: 0.001 }] }));
    s.hud.showEnd(w, { heroXp: 330, levelsGained: 0, items, embers: 0, carriedEmbers: 18, achievements: [], collectionNew: [], collectionRewards: [], ...q.more }, h);
    document.querySelectorAll('#winflow, #lossflow').forEach((e) => { e.hidden = true; });
    const end = document.getElementById('end'); end.hidden = false;
    if (!end.classList.contains('more')) document.getElementById('endMore').click();
    await new Promise((r) => setTimeout(r, 1200));
  }, q);
};
const T = { dungeon: 'kiln', tier: 3, halls: true };

/** The Sealed Jar's sign as your hero walks past it, every way: how much of it lies on your hero. */
async function jar(b, size, tag, shot, view) {
  const o = await open(b, size, view, T8); await delve(o.page, 'kiln', 5, view, { ...T, tier: 5 });
  await clearMap(o.page);
  await o.page.evaluate(() => {
    const s = window.__ember.scene(), w = s.world, was = s.jarSignLift.bind(s); w.jar.state = 'sealed';
    window.__pin = () => { w.jar.t = 0; };
    s.jarSignLift = (m, taken, hero, ...r) => { const d = was(m, taken, hero, ...r); window.__sign = { d, hit: d === undefined || !hero ? 0 : Math.max(0, Math.min(m.r, hero.r) - Math.max(m.l, hero.l)) * Math.max(0, Math.min(m.b + d, hero.b) - Math.max(m.t + d, hero.t)) }; return d; };
    s.hud.banner = () => {};
  });
  const seen = { shown: 0, on: [] };
  for (const [dx, dy] of [[0, 0], [0, -60], [0, -110], [0, -150], [0, -190], [40, -130], [-60, -130], [0, 90], [90, 0]]) {
    const r = await o.page.evaluate(async ([x, y]) => {
      const j = window.__ember.scene().world.jar; window.__at = { x: j.x + x, y: j.y + y };
      await new Promise((f) => setTimeout(f, 1100)); window.__ember.scene().hud.clearBanner(); await new Promise((f) => setTimeout(f, 700)); return window.__sign;
    }, [dx, dy]);
    if (r && r.d !== undefined) seen.shown++;
    if (r && r.hit > 1) seen.on.push(`${dx},${dy}`);
    if (dy === -130 && dx === 40) await shot(o.page, `jar${view}`);
  }
  ok(seen.shown >= 5 && !seen.on.length, `(${tag} ${view}) jar: ${JSON.stringify(seen)}`);
  return o;
}

const RUNS = {
  async key(b, size, tag) {
    const o = await open(b, size, '2d', T8); await delve(o.page, 'kiln', 1, '2d', T);
    await END(o.page, { won: true, items: [], more: { keyFrom: 19, keyTo: 20, keyCapUp: 1 } });
    const said = await o.page.evaluate(() => document.getElementById('endAll').textContent);
    ok(/New best Key here: the Forge/.test(said), `(${tag}) key: ${said.slice(0, 200)}`);
    return o;
  },

  async loot(b, size, tag, shot) {
    const o = await open(b, size, '2d', T8); await delve(o.page, 'kiln', 1, '2d', T);
    await END(o.page, { won: true, items: ['Pot Lamp', 'Short Bore'], more: {} });
    const line = o.page.locator('#rewards .lootRest > summary');
    // As the tester left it: the line just above the buttons.
    await line.evaluate((e) => {
      const f = document.querySelector('#end .end-foot').getBoundingClientRect().top, sc = [...document.querySelectorAll('#end, #end *')].find((p) => p.contains(e) && /auto|scroll/.test(getComputedStyle(p).overflowY));
      // (A page that is short on this screen gets some room above, so the line can stand there.)
      const room = f - 8 - e.getBoundingClientRect().bottom; if (room > 0) document.getElementById('rewards').style.marginTop = `${room}px`; else sc.scrollTop -= room;
    });
    await o.page.waitForTimeout(300);
    await line.evaluate((e) => e.click()); await o.page.waitForTimeout(1200); await shot(o.page, 'loot');
    const r = await o.page.evaluate(() => { const f = document.querySelector('#end .end-foot').getBoundingClientRect().top; return { foot: Math.round(f), rows: [...document.querySelectorAll('#rewards .lootRest .item')].map((e) => Math.round(e.getBoundingClientRect().bottom)) }; });
    ok(r.rows.length === 2 && r.rows.every((y) => y > 0 && y <= r.foot), `(${tag}) loot: ${JSON.stringify(r)}`);
    return o;
  },

  async foot(b, size, tag, shot) {
    const o = await open(b, size, '2d', T8); await delve(o.page, 'kiln', 1, '2d', T);
    await END(o.page, { won: true, items: ['Pot Lamp'], more: {} }); await shot(o.page, 'foot');
    const r = await o.page.evaluate(() => { const f = document.querySelector('#end .end-foot').getBoundingClientRect(); return ['endMore', 'menuBtn', 'againBtn'].map((id) => { const e = document.getElementById(id), q = e.getBoundingClientRect(), own = parseFloat(getComputedStyle(e).fontSize); return { id, px: own || parseFloat(getComputedStyle(e, '::after').fontSize), in: q.left >= f.left - 1 && q.right <= innerWidth && e.scrollWidth <= e.clientWidth + 1 }; }); });
    ok(r.every((q) => q.px >= 20 && q.in), `(${tag}) foot: ${JSON.stringify(r)}`);
    return o;
  },

  async list(b, size, tag, shot) {
    const o = await open(b, size, '2d', T4);
    await o.page.evaluate(() => { const h = window.__ember.hub(); h.go('delve'); }); await o.page.waitForTimeout(900); await shot(o.page, 'list');
    // What shows on the line just above the tiers' bar and its cover: nothing of a row it cuts.
    const r = await o.page.evaluate(() => {
      const bar = document.querySelector('.tierbar').getBoundingClientRect(), c = document.querySelector('.tiercut:not([hidden])')?.getBoundingClientRect(), top = c ? c.top : bar.top;
      return { top: Math.round(top), bar: Math.round(bar.top), arrow: !!c, cut: [...document.querySelectorAll('.dungeons.rows .dg')].filter((e) => { const q = e.getBoundingClientRect(); return q.height && q.top - 3 < top && q.bottom > top + 1; }).map((e) => e.textContent), below: [...document.querySelectorAll('.dungeons.rows .dg')].some((e) => e.getBoundingClientRect().bottom > bar.top + 1) };
    });
    ok(!r.cut.length && r.arrow === r.below, `(${tag}) list: ${JSON.stringify(r)}`);
    await o.page.evaluate(() => { document.querySelector('.hub-grid').scrollTop = 40; }); 
    ok(!r.below || await o.page.waitForFunction(() => getComputedStyle(document.querySelector('.tiercut')).opacity === '0', null, { timeout: 5000 }).then(() => true, () => false), `(${tag}) list: the cover goes once it is scrolled`);
    return o;
  },

  async map(b, size, tag, shot) {
    const o = await open(b, size, '2d', T4); await delve(o.page, 'coldmarrow', 4, '2d', null);
    await clearMap(o.page); await o.page.waitForTimeout(1500);
    const seen = () => o.page.evaluate(() => { const c = document.getElementById('hallsMapBtn').getBoundingClientRect(), v = [...document.querySelectorAll('#omenChips button, #buffs > .buff')].filter((e) => getComputedStyle(e).visibility === 'visible' && e.getBoundingClientRect().width).map((e) => Math.round(c.left - e.getBoundingClientRect().right)); return { label: document.getElementById('hallsMapBtn').textContent, gaps: v }; });
    const tap = async () => { await o.page.locator('#hallsMapBtn').tap(); await o.page.waitForTimeout(500); };
    const a = await seen(); await tap(); const open_ = await seen(); await shot(o.page, 'map'); await tap(); const z = await seen();
    ok(a.gaps.length && open_.label === 'Close' && (size[0] >= 360 ? open_.gaps.every((g) => g >= 5) : !open_.gaps.length) && z.gaps.length === a.gaps.length, `(${tag}) map: ${JSON.stringify([a, open_, z])}`);
    return o;
  },

  jar2: (b, size, tag, shot) => jar(b, size, tag, shot, '2d'),
  jar3: (b, size, tag, shot) => jar(b, size, tag, shot, '3d'),

  async icon(b, size, tag, shot) {
    const o = await open(b, size, '2d', T8);
    const r = await o.page.evaluate(() => {
      const hub = window.__ember.hub(), me = hub.hero(), names = ['Old Sword Of No Kind', 'Grate Shield', 'Wedging Mallet', 'Glaze Scraper', 'Pot Lamp', 'Short Bore', 'Kiln Rake', 'Fire Shovel', 'Coal Bucket', 'The Burning Glass'];
      names.forEach((name, k) => me.inventory.push({ id: `zi${k}`, slot: 'weapon', rarity: 'common', ilvl: 90 - k, name, stats: [{ stat: 'power', value: 0.001 }] }));
      hub.openBag(); return names.map((_, k) => document.querySelector(`[data-i="zi${k}"] .ig svg, [data-it="zi${k}"] .it-pic svg`)?.innerHTML ?? '');
    });
    await o.page.waitForTimeout(300); await shot(o.page, 'icon');
    ok(r.every(Boolean) && new Set(r).size === r.length, `(${tag}) icon: ${new Set(r).size} pictures for ${r.length} kinds of weapon`);
    return o;
  },

  async lava(b, size, tag, shot) {
    const o = await open(b, size, '3d', T8); await delve(o.page, 'kiln', 1, '3d', { ...T, seed: 1 }); await clearMap(o.page);
    const r = await o.page.evaluate(async () => {
      const s = window.__ember.scene(), w = s.world, l = w.lava[0]; if (!l) return { none: true };
      const q = w.halls.rooms[l.room]; window.__at = { x: q.x + 70, y: q.y + 90 }; w.jar.state = 'gone';
      const out = {};
      for (const heat of [0, 1]) { window.__pin = () => { w.lava.forEach((c) => { c.heat = heat; }); }; await new Promise((f) => setTimeout(f, 2500)); s.hud.hidePop?.(); const im = s.lavaBankImgs?.[0]; out[heat] = im && { stone: im.stone.visible, hot: +im.hot.alpha.toFixed(2) }; }
      return out;
    });
    await shot(o.page, 'lava');
    ok(r[0]?.stone && r[0].hot === 0 && r[1].hot > 0.7, `(${tag} 3d) lava: ${JSON.stringify(r)}`);
    return o;
  },

  /** Picture only: tests/slips-5zzzzzd.test.ts reads the marks themselves. */
  async chalk(b, size, tag, shot) {
    const o = await open(b, size, '3d', T4); await delve(o.page, 'coldmarrow', 4, '3d', { ...T, dungeon: 'coldmarrow', tier: 4, heat: 'quickStudy' });
    await clearMap(o.page); await o.page.waitForTimeout(3500); await shot(o.page, 'chalk');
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
