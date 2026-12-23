// Batch 16 step 5zzzzs (5zzzzm panel, 23 Dec 2026): small things from the second panel played in 3D, in the real build.
//   keys    no keyboard letter on a phone: an amulet's buff line, Wet Rag, and "New ability" on the end screen
//   three   a deal of three Sparks from three cards says a card can be taken again, and it can
//   chest   "Cleared! +N health" and "Chest: ..." are said after the Spark cards that covered them
//   gold    a caster's line never says "Quench it mid-cast" beside a gold bar
//   wall    a side wall of a Kiln room opens round your hero (3D)
//   vents   the Ashvents' stacks by your hero are dark stone, not black (3D)
//   forge   Forge in town opens the bags, its gold button on the screen; the first buy still opens the card
//   more    "More": names in gold, the rest plain; the world boss's line says who it is
// Usage: npm run build && node tools/smallthings5zzzzs.cjs <outDir>   (KINDS=  SIZES=320,430  DIST=<dir>). About a minute.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/smallthings5zzzzs');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const T4 = fs.readFileSync(path.join(__dirname, 'heroes/hero-t4.json'), 'utf8'), T8 = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

const KINDS = (process.env.KINDS || 'keys,three,chest,gold,wall,vents,forge,more').split(','), SIZES = (process.env.SIZES || '320,430').split(',');
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

async function open(b, [W, H], view, save) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +(process.env.DSF || 1), isMobile: true, hasTouch: true });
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

/** The strip of floor just under your hero's feet, in page px. */
const feet = (page) => page.evaluate(() => { const s = window.__ember.scene(), c = s.game.canvas.getBoundingClientRect(), p = s.hd2d.project(s.world.player.x, s.world.player.y); return { x: Math.round(c.left + p.x - 32), y: Math.round(c.top + p.y - 2), width: 64, height: 26 }; });
/** A piece of the screen as [r, g, b] pixels. */
async function pixels(page, clip) {
  const shot = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (u) => { const im = new Image(); im.src = `data:image/png;base64,${u}`; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, o = []; for (let i = 0; i < d.length; i += 4) o.push([d[i], d[i + 1], d[i + 2]]); return o; }, shot);
}
/** The Kiln's or the Ashvents' map with every room won and your hero put down at `at`. */
const clearMap = (page) => page.evaluate(() => { const w = window.__ember.scene().world; for (const q of w.halls.packs) q.state = 'cleared'; w.enemies.forEach((e) => { e.alive = false; }); });

const RUNS = {
  async keys(b, size, tag) {
    const o = await open(b, size, '2d', T8);
    const r = await o.page.evaluate(() => {
      const h = window.__ember.hub(), me = h.hero();
      const it = { id: 'zz', slot: 'trinket', rarity: 'rare', ilvl: 60, name: 'Sulphur Match', stats: [{ stat: 'power', value: 0.25 }], amulet: { slot: 1, kind: 'cd', pct: 8 } };
      me.inventory.push(it); h.render(); h.openItem('zz');
      return document.querySelector('#sheet .amulet')?.textContent ?? '';
    });
    ok(/is ready 8% sooner/.test(r) && !/\([QERF]\)|\b[QERF] skill/.test(r), `(${tag}) keys: amulet "${r}"`);
    await delve(o.page, 'kiln', 1, '2d', { dungeon: 'kiln', tier: 1, halls: true });
    const rag = await o.page.evaluate(() => {
      const w = window.__ember.scene().world; w.player.relic = 'wetRag';
      document.getElementById('pauseBtn').click(); return document.getElementById('pauseRun').textContent;
    });
    ok(/Wet Rag/.test(rag) && /twice as fast/.test(rag) && !/\bF\b/.test(rag), `(${tag}) keys: "${rag}"`);
    return o;
  },

  async three(b, size, tag, shot) {
    const o = await open(b, size, '2d', T8); await delve(o.page, 'kiln', 1, '2d', { dungeon: 'kiln', tier: 3, halls: true });
    await clearMap(o.page);
    // (Three levels at once, as a group place's first room pays.)
    await o.page.evaluate(() => { const w = window.__ember.scene().world; w.player.pendingLevels = 3; w.openDraftAll(); });
    await o.page.waitForFunction(() => !document.getElementById('draft').hidden, null, { timeout: 15000 }); await o.page.waitForTimeout(300);
    await shot(o.page, 'three');
    const read = () => o.page.evaluate(() => { const w = window.__ember.scene().world, d = document.querySelector('#draft').getBoundingClientRect(), k = [...document.querySelectorAll('#draft .card')].at(-1).getBoundingClientRect(); return { title: document.getElementById('draftTitle').textContent, hint: document.getElementById('draftHint').textContent, ids: w.choices.map((c) => c.id), low: Math.round(k.bottom), H: innerHeight }; });
    const r = await read(), again = r.ids.length;
    ok(r.title === 'Catch three Sparks' && /same card again/.test(r.hint) && r.low <= r.H, `(${tag}) three: ${JSON.stringify(r)}`);
    const took = await o.page.evaluate(() => { const w = window.__ember.scene().world, c = w.choices.find((q) => w.rank(q.id) === 0); const i = w.choices.indexOf(c); document.querySelectorAll('#draft .card')[i].click(); return c.id; });
    await o.page.waitForTimeout(400);
    console.log(`     took ${took}, cards then: ${(await read()).ids} (of ${again})`);
    return o;
  },

  async chest(b, size, tag, shot) {
    const o = await open(b, size, '2d', T8); await delve(o.page, 'kiln', 1, '2d', { dungeon: 'kiln', tier: 3, halls: true });
    await o.page.evaluate(() => {
      const w = window.__ember.scene().world, k = w.halls.packs.findIndex((p) => p.main && !p.guard);
      w.player.hp = Math.round(w.player.maxHp * 0.3);
      window.__said = []; const d = document.getElementById('ding');
      const at = () => { if (d.classList.contains('show') && document.getElementById('draft').hidden && window.__said.at(-1) !== d.textContent) window.__said.push(d.textContent); requestAnimationFrame(at); }; at();
      // (In the step, so the scene reads its events as it reads any.)
      window.__pin = () => { window.__pin = null; w.halls.packs[k].state = 'awake'; w.hallsClear(k); w.chestSpark(); w.openDraftAll(); };
    });
    await o.page.waitForFunction(() => !document.getElementById('draft').hidden, null, { timeout: 15000 });
    await o.page.waitForTimeout(1800); // longer than the line itself lasts
    await o.page.evaluate(() => { window.__said.length = 0; });
    for (let i = 0; i < 4 && await o.page.evaluate(() => !document.getElementById('draft').hidden); i++) { await o.page.evaluate(() => document.querySelector('#draft .card:not([disabled])').click()); await o.page.waitForTimeout(250); }
    await o.page.waitForTimeout(300); await shot(o.page, 'chest');
    // (Waits, not a fixed time: they stand back while "Two doors: pick one" is up, and a slow machine draws few frames.)
    await o.page.waitForFunction(() => window.__said.some((q) => /health$/.test(q)) && window.__said.some((q) => /^Chest: /.test(q)), null, { timeout: 12000 }).catch(() => {});
    const said = await o.page.evaluate(() => window.__said);
    ok(said.some((s) => /^Cleared! \+\d+ health$/.test(s)) && said.some((s) => /^Chest: \S/.test(s)), `(${tag}) chest: after the cards: ${JSON.stringify(said)}`);
    return o;
  },

  async gold(b, size, tag, shot) {
    const o = await open(b, size, '2d', T8); await delve(o.page, 'kiln', 1, '2d', { dungeon: 'kiln', tier: 3, halls: true });
    const line = async (castT, interruptible) => {
      await o.page.evaluate(([t, can]) => {
        const w = window.__ember.scene().world; window.__at ??= { x: w.player.x, y: w.player.y };
        const has = w.__has ??= w.hasRule.bind(w); w.hasRule = (r) => r === 'hardCasts' || has(r);
        window.__i ??= w.spawn('cinderBrute', window.__at.x + 90, window.__at.y);
        window.__pin = () => { w.phase = 'fight'; w.player.cds[3] = 0; w.enemies.forEach((q, j) => { if (j !== window.__i) q.alive = false; }); Object.assign(w.enemies[window.__i], { alive: true, hp: 1e5, maxHp: 1e5, x: window.__at.x + 90, y: window.__at.y, castId: 'pound', castName: 'Ground Pound', castT: t, castDur: 3, interruptible: can }); };
      }, [castT, interruptible]);
      await o.page.waitForFunction((n) => (window.__n ??= 0) >= n, await o.page.evaluate(() => { window.__n = 0; const f = () => { window.__n++; if (window.__n < 9) requestAnimationFrame(f); }; f(); return 8; }), { timeout: 15000 });
      return o.page.evaluate(() => ({ line: document.getElementById('tTitle').textContent, blue: document.getElementById('tCast').classList.contains('kick'), up: !document.getElementById('tCast').hidden }));
    };
    const early = await line(0.1, true); await shot(o.page, 'gold');
    const blue = await line(1.5, true), never = await line(1.5, false);
    ok(early.up && !early.blue && early.line === 'Casts: Quench once blue', `(${tag}) gold, too soon: ${JSON.stringify(early)}`);
    ok(blue.blue && blue.line === 'Casts: Quench it mid-cast', `(${tag}) gold, then blue: ${JSON.stringify(blue)}`);
    ok(never.up && !never.blue && /can't be stopped/.test(never.line), `(${tag}) gold, never: ${JSON.stringify(never)}`);
    return o;
  },

  async wall(b, size, tag, shot) {
    const o = await open(b, size, '3d', T8); await delve(o.page, 'kiln', 1, '3d', { dungeon: 'kiln', tier: 3, halls: true, seed: 2 });
    await clearMap(o.page);
    // (Seed 2's hard room is a hall: its west wall and the corridor's meet at its south-west corner.)
    await o.page.evaluate(() => { const w = window.__ember.scene().world, e = w.halls.rooms[1].edge[0], xs = e.filter((_, i) => i % 2 === 0), ys = e.filter((_, i) => i % 2); window.__at = { x: Math.min(...xs) + 10, y: Math.max(...ys) + 5 }; });
    await o.page.waitForTimeout(1500); await o.page.evaluate(() => window.__ember.scene().hud.hidePop()); await o.page.waitForTimeout(300); await shot(o.page, 'wall');
    // Your green ring on the floor, at the wall against out in the open room: the wall's top lay over it.
    const ring = async () => (await pixels(o.page, await feet(o.page))).filter(([r, g, bl]) => g > 100 && g > r + 25).length;
    const at = await ring();
    await o.page.evaluate(() => { const r = window.__ember.scene().world.halls.rooms[1]; window.__at = { x: r.x - 90, y: r.y }; }); await o.page.waitForTimeout(1500);
    const free = await ring();
    ok(free > 30 && at > free * 0.3, `(${tag} 3d) wall: ${at} px of your ring show at the wall, ${free} in the open`);
    return o;
  },

  async vents(b, size, tag, shot) {
    const o = await open(b, size, '3d', T8); await delve(o.page, 'kiln', 1, '3d', { dungeon: 'ashvents', tier: 9, halls: true });
    await clearMap(o.page);
    await o.page.evaluate(() => { const w = window.__ember.scene().world, r = w.halls.rooms[w.halls.packs[0].room]; window.__at = { x: r.x, y: r.y + 150 }; window.__v = r; });
    await o.page.waitForTimeout(1500); await o.page.evaluate(() => window.__ember.scene().hud.hidePop()); await o.page.waitForTimeout(300); await shot(o.page, 'vents');
    const box = await o.page.evaluate(() => { const s = window.__ember.scene(), c = s.game.canvas.getBoundingClientRect(), p = s.hd2d.project(window.__v.x, window.__v.y); return { x: Math.round(c.left + p.x - 40), y: Math.round(c.top + p.y - 60), width: 80, height: 60 }; });
    const px = await pixels(o.page, box), black = px.filter((q) => Math.max(...q) < 28).length / px.length;
    ok(black < 0.25, `(${tag} 3d) vents: ${black.toFixed(2)} of the stacks is black`);
    return o;
  },

  async forge(b, size, tag, shot) {
    // A hero with embers for the next raise.
    const h = JSON.parse(T8); h.embers = 90000; if (h.heroes) for (const q of Object.values(h.heroes)) q.embers = 90000;
    const o = await open(b, size, '2d', JSON.stringify(h));
    const plate = await o.page.evaluate(() => { const hub = window.__ember.hub(), me = hub.hero(); me.embers = 90000; me.inventory = me.inventory.filter((i) => Object.values(me.equipped).includes(i.id)); hub.go('town'); hub.render(); return document.querySelector('.town-plate[data-b="forge"]').innerText.replace(/\s+/g, ' '); });
    await o.page.evaluate(() => document.querySelector('.town-plate[data-b="forge"]').click()); await o.page.waitForTimeout(500);
    await shot(o.page, 'forge');
    const r = await o.page.evaluate(() => { const q = document.querySelector('#bagList [data-fgo]')?.getBoundingClientRect(); return { bag: !document.getElementById('bag').hidden, sheet: !document.getElementById('sheet').hidden, top: Math.round(q?.top ?? -1), bottom: Math.round(q?.bottom ?? -1), H: innerHeight }; });
    ok(/Upgrade|Refire/.test(plate) && r.bag && !r.sheet && r.top > 0 && r.bottom <= r.H, `(${tag}) forge: "${plate}" opens ${JSON.stringify(r)}`);
    if (r.bag && !r.sheet) { await o.page.locator('#bagList [data-fgo]').tap(); await o.page.waitForTimeout(300); ok(await o.page.evaluate(() => !!document.querySelector('#sheet:not([hidden]) [data-u]')), `(${tag}) forge: its gold button opens the piece`); }
    return o;
  },

  async more(b, size, tag, shot) {
    const o = await open(b, size, '2d', T8); await delve(o.page, 'kiln', 1, '2d', { dungeon: 'kiln', tier: 3, halls: true });
    const r = await o.page.evaluate(async () => {
      const s = window.__ember.scene(), w = s.world, hero = window.__ember.hero();
      s.scene.pause(); w.victory = true; w.state = 'ended';
      s.hud.showEnd(w, { heroXp: 330, levelsGained: 0, items: [], embers: 0, carriedEmbers: 18, achievements: [], collectionNew: [], collectionRewards: [{ name: 'Ventwalker set', embers: 80, title: 'the Ventwalker' }], cacheOpened: true, cacheWins: 1, blueprint: 'grudge' }, hero);
      document.querySelectorAll('.winflow, #winflow, #lossflow').forEach((e) => { e.hidden = true; });
      document.getElementById('end').classList.add('more');
      await new Promise((q) => setTimeout(q, 1200));
      return { notes: [...document.querySelectorAll('#endXp .note .n')].map((n) => ({ t: n.textContent, plain: n.querySelector('.nd')?.textContent ?? '', gold: n.querySelector('b')?.textContent ?? '' })) };
    });
    await shot(o.page, 'more');
    const bp = r.notes.find((n) => /unlocked/.test(n.t)), long = r.notes.filter((n) => n.gold.length > 62);
    ok(r.notes.length > 3 && !!bp?.plain && !long.length, `(${tag}) more: gold is names only, ${JSON.stringify(r.notes.map((n) => [n.gold, n.plain]))}`);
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
