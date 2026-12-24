// Batch 16 step 5zzzs (5zzzm panel, 23 Dec 2026): small things, checked in the real build on a phone.
//   cast    the foe frame asks for the Quench button only when it is ready; with 10 s or no fuel left it says that instead
//   sheet   a worn piece's sheet has no empty heading, still shows the gear score, and an amulet's says one thing of Temper
//   howto   Settings, How to play: two fights, Sparks, no talents or loot bags
//   two     a new player's "Catch two Sparks" says Pick two, a single one Pick one
//   map     no banner speaks over the open Map
//   jar     "Max health a -> b" keeps off the Sealed Jar's sign (2D and 3D)
//   revive  "Reviving 3.7" is whole on the screen with the friend down at its edge (2D and 3D)
//   higher  a lost or won piece with a higher iLvl that isn't better says why, on the end screen and in Bags
//   signs   every town sign answers a thumb on at least 44 px (it did before: its tap area is bigger than its board)
// Usage: npm run build && node tools/smallthings5zzzs.cjs <outDir>   (KINDS=cast,...  VIEWS=2d,3d  DIST=<dir>). About a minute.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted, holdPhase, pastWin } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/smallthings5zzzs');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const read = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, 'heroes', f), 'utf8'));
const T8 = read('hero-t8.json'), H15 = read('hero-h15-rings.json');
// Strong worn pieces at a low level, so a plain find a few levels up is still weaker.
const STRONG = { ...read('matrix/emberwright/hero-t4.json'), level: 15, maxTier: 10 };
STRONG.inventory = ['weapon', 'head', 'chest', 'hands', 'ring', 'trinket'].map((slot, k) => ({ id: `i${k + 1}`, slot, rarity: 'epic', ilvl: 20, name: `Old ${slot}`, stats: [{ stat: 'power', value: 90 }, { stat: 'vitality', value: 200 }] }));
STRONG.equipped = Object.fromEntries(STRONG.inventory.map((i) => [i.slot, i.id]));
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const P320 = [320, 568], P430 = [430, 932];
const RUNS = [
  ...[P320, P430].flatMap((p) => [['jar', p, T8, '3d'], ['revive', p, T8, '3d']]),
  ...[P320, P430].flatMap((p) => [['cast', p, T8], ['sheet', p, H15], ['two', p, T8], ['map', p, T8], ['jar', p, T8], ['revive', p, T8], ['higher', p, STRONG], ['howto', p, T8], ['signs', p, H15]].map((r) => [...r, '2d'])),
];
const KINDS = process.env.KINDS?.split(','), VIEWS = process.env.VIEWS?.split(',');
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

/** In the page: the 3D view's words are painted on a flat canvas, so note where each one lands (page px). */
const WATCH = () => {
  const P = CanvasRenderingContext2D.prototype, was = P.fillText;
  window.__said = [];
  P.fillText = function (t, x, y, ...a) {
    if (this.canvas.isConnected && /Max health|Reviving|Jar|%/.test(t)) {
      const m = this.getTransform(), q = this.canvas.getBoundingClientRect(), k = q.width / this.canvas.width;
      const w = this.measureText(t).width * m.a * k, h = parseFloat(/([\d.]+)px/.exec(this.font)[1]) * m.d * k;
      const X = q.left + (x * m.a + m.e) * k, Y = q.top + (y * m.d + m.f) * k;
      const top = this.textBaseline === 'bottom' ? Y - h : this.textBaseline === 'middle' ? Y - h / 2 : Y;
      window.__said.push({ t, l: X - w / 2, r: X + w / 2, top, b: top + h, at: performance.now() });
    }
    return was.call(this, t, x, y, ...a);
  };
};
/** In the page: the words on screen now, page px: `mine` (a pattern) and the jar's sign. */
const WORDS = (mine) => {
  const s = window.__ember.scene(), re = new RegExp(mine);
  if (window.__ember.look3d?.()) {
    // The newest frame that said it, and the sign's lines in that same frame.
    const m = window.__said.filter((q) => re.test(q.t)).at(-1);
    return { mine: m ? [m] : [], sign: m ? window.__said.filter((q) => Math.abs(q.at - m.at) < 30 && /Jar|%/.test(q.t) && !re.test(q.t)) : [] };
  }
  const cam = s.cameras.main, c = s.game.canvas.getBoundingClientRect(), k = c.width / s.game.canvas.width;
  const box = (t) => { const v = cam.worldView, z = cam.zoom * k, l = t.x - t.displayWidth * t.originX, y = t.y - t.displayHeight * t.originY; return { t: t.text, l: c.left + (l - v.x) * z, r: c.left + (l + t.displayWidth - v.x) * z, top: c.top + (y - v.y) * z, b: c.top + (y + t.displayHeight - v.y) * z }; };
  return { mine: [...s.floats.filter((f) => f.life > 0).map((f) => f.txt), s.reviveText].filter((t) => t.visible && re.test(t.text)).map(box), sign: s.jarText.visible ? [box(s.jarText)] : [] };
};

async function one(b, [kind, [W, H], save, view]) {
  const tag = `${kind} ${W}x${H} ${view}${W < 400 ? ' Large' : ''}`;
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  if (view === '3d') await ctx.addInitScript(WATCH);
  await ctx.addInitScript(([s, d]) => {
    if (sessionStorage.getItem('seeded')) return;
    localStorage.clear(); localStorage.setItem('horders.hero.v1', s); sessionStorage.setItem('seeded', '1');
    localStorage.setItem('horders.display.v1', d);
  }, [JSON.stringify(save), JSON.stringify(W < 400 ? { text: 'large' } : {})]);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const shot = (n = '') => page.screenshot({ path: path.join(out, `${tag.replace(/ /g, '-')}${n}.png`) });
  const hub = kind === 'sheet' || kind === 'howto' || kind === 'signs';
  try {
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}${kind === 'higher' || hub ? '' : '&god=1'}`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(500);
    if (!hub) {
      await page.evaluate((t1) => { const h = window.__ember.hub(); h.dungeon = 'kiln'; if (t1) h.tier = 1; h.render(); document.getElementById('startBtn').click(); }, kind === 'higher');
      await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 90000 });
      if (kind !== 'higher') await runStarted(page, { ticks: 5, timeout: 200000 });
      if (view === '3d') await page.waitForFunction(() => window.__ember.look3d(), null, { timeout: 90000 });
    }
    if (kind === 'cast') {
      await holdPhase(page, 'fight');
      const r = await page.evaluate(async () => {
        const s = window.__ember.scene(), w = s.world, p = w.player, wait = (n) => new Promise((res) => setTimeout(res, n));
        s.autopilot = false; s.warp = 0;
        const say = async (cd, heat) => {
          const e = w.__held.foe; e.x = e.px = p.x + 90; e.y = e.py = p.y; e.stunT = 0;
          w.enemies.forEach((o) => { if (o !== e) o.alive = false; });
          Object.assign(e, { castId: 'groundPound', castName: 'Ground Pound', castDur: 2, castT: 0.9, interruptible: true });
          p.cds = [0, 0, 0, cd]; p.heat = heat; await wait(250);
          const n = document.getElementById('tCastName'), g = document.createRange(); g.selectNodeContents(n);
          const a = g.getBoundingClientRect(), q = document.getElementById('tCast').getBoundingClientRect();
          return { says: n.textContent, fits: a.left >= q.left && a.right <= q.right + 0.5 };
        };
        return { ready: await say(0, 100), cold: await say(9.4, 100) };
      });
      await shot();
      ok(/ · tap \w.*!$/.test(r.ready.says) && / · \w.* in 10 s$/.test(r.cold.says) && r.ready.fits && r.cold.fits, `(${tag}) ${JSON.stringify(r)}`);
    } else if (kind === 'sheet') {
      const open = (slot, first) => page.evaluate(([sl, f]) => {
        const h = window.__ember.hub(), me = window.__ember.hero();
        me.tipsSeen = (me.tipsSeen ?? []).filter((t) => t !== 'forge'); if (!f) me.tipsSeen.push('forge');
        h.openItem(me.equipped[sl]);
        const b = document.getElementById('sheetBody');
        const heads = [...b.querySelectorAll('.sec-h')].filter((e) => { const n = e.nextElementSibling; return !n || !n.matches('.item'); }).map((e) => e.textContent);
        return { heads, gs: b.querySelector('[data-gs]')?.textContent, temper: [...b.querySelectorAll('.hint')].map((e) => e.textContent).filter((t) => /Temper/.test(t)) };
      }, [slot, first]);
      for (const first of [true, false]) {
        const a = await open('trinket', first); await page.waitForTimeout(300); await shot(first ? '-first' : '');
        const w = await open('weapon', first);
        ok(!a.heads.length && !w.heads.length && /\d/.test(a.gs) && a.temper.length === 1 && /skill buff/.test(a.temper[0]) && w.temper.length > 0 && w.temper.every((t) => /stat/.test(t)), `(${tag}${first ? ' first' : ''}) ${JSON.stringify({ a, w: w.heads })}`);
      }
    } else if (kind === 'howto') {
      const t = await page.evaluate(() => [...document.querySelectorAll('details.how')].find((d) => /How to play/.test(d.textContent)).textContent);
      await page.locator('#setBtn').tap(); await page.locator('details.how summary').first().tap(); await page.locator('details.how').first().scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await shot();
      ok(/two big fights/.test(t) && /Sparks/.test(t) && !/talent|loot bag|four/.test(t), `(${tag}) ${t.slice(11)}`);
    } else if (kind === 'signs') {
      const r = await page.evaluate(() => {
        const h = window.__ember.hub(); h.go('town');
        const all = [...document.querySelectorAll('#townPlates .town-plate')].filter((e) => e.checkVisibility());
        return all.map((e) => {
          const q = e.getBoundingClientRect(), x = q.left + q.width / 2; let n = 0;
          // A tap on the building opens the same thing, but this counts the sign's own area.
          for (let y = q.top - 30; y < q.bottom + 30; y++) if (e.contains(document.elementFromPoint(x, y))) n++;
          return { sign: e.textContent.trim(), board: Math.round(q.height), tap: n };
        });
      });
      await shot();
      ok(r.length >= 5 && r.every((s) => s.tap >= 44), `(${tag}) ${JSON.stringify(r)}`);
    } else if (kind === 'two') {
      const r = [];
      for (const n of [2, 1]) {
        await page.evaluate((k) => {
          const w = window.__ember.scene().world, me = window.__ember.hero(), hud = window.__ember.scene().hud;
          me.tipsSeen = (me.tipsSeen ?? []).filter((t) => t !== 'sparkWord');
          hud.heroRuns = () => 2; // the Spark line is for a hero's first delves only (batch 16 step 5zzzzu)
          hud.hideDraft(); w.player.level += k; w.player.pendingLevels = k; w.openDraft();
        }, n);
        await page.waitForFunction(() => !document.getElementById('draft').hidden, null, { timeout: 15000 });
        await page.waitForTimeout(500);
        r.push(await page.evaluate(() => ({ title: document.getElementById('draftTitle').textContent, says: `${document.getElementById('draftLevel').textContent} ${document.getElementById('draftHint').textContent}` })));
        await shot(`-${n}`);
        await page.evaluate(() => { const w = window.__ember.scene().world; while (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); });
        await page.waitForTimeout(400);
      }
      ok(r[0].title === 'Catch two Sparks' && /Pick two\./.test(r[0].says) && !/Pick one/.test(r[0].says) && r[1].title === 'Catch a Spark' && /Pick one\./.test(r[1].says), `(${tag}) ${JSON.stringify(r)}`);
    } else if (kind === 'map') {
      await holdPhase(page, 'fight'); await holdPhase(page, 'cleared'); await page.waitForTimeout(400);
      // (The mid-screen "Two doors" pop hushes a banner while it is up.)
      await page.waitForFunction(() => { const p = document.getElementById('ipop'); return !p || p.hidden; }, null, { timeout: 30000 });
      const r = await page.evaluate(async () => {
        const wait = (n) => new Promise((res) => setTimeout(res, n)), b = document.getElementById('banner');
        window.__ember.scene().hud.banner('Took Conflagration', 'Stronger cards: more "Burn groups" cards to pick from');
        // (A coach line or pop may hold it back a moment: that is not the Map's doing.)
        for (let i = 0; i < 10 && b.classList.contains('hush'); i++) await wait(100);
        await wait(400); const before = b.classList.contains('show') && getComputedStyle(b).visibility;
        return { before };
      });
      await page.locator('#hallsMapBtn').tap(); await page.waitForTimeout(400);
      Object.assign(r, await page.evaluate(() => {
        const b = document.getElementById('banner');
        return { open: document.body.classList.contains('hallsMapOpen'), still: b.classList.contains('show'), over: getComputedStyle(b).visibility };
      }));
      await shot();
      ok(r.before === 'visible' && r.open && r.still && r.over === 'hidden', `(${tag}) ${JSON.stringify(r)}`);
    } else if (kind === 'jar' || kind === 'revive') {
      await page.evaluate((k) => {
        const s = window.__ember.scene(), w = s.world, p = w.player; s.autopilot = false;
        for (const e of w.enemies) e.alive = false;
        for (const q of w.halls.packs) q.state = 'cleared';
        if (k === 'jar') { w.jar.state = 'sealed'; p.x = p.px = w.jar.x + 70; p.y = p.py = w.jar.y - 30; return; }
        // Only the words are looked at: the sign is drawn for a friend down at the view's left edge.
        const v = s.cameras.main.worldView, draw = s.reviveText;
        window.__put = () => { const c = s.cameras.main.worldView; draw.setVisible(true).setText('Reviving 3.7').setPosition(c.x + 14, p.y + 40); s.intoView?.(draw); };
        s.events.on('postupdate', window.__put); void v;
      }, kind);
      await page.waitForTimeout(1200);
      if (kind === 'jar') await page.evaluate(() => { const s = window.__ember.scene(), p = s.world.player, j = s.jarText; s.warp = 0; s.floatText(j.x + 20, j.y - 20, 'Max health 1029 → 823: Kiln Wash', '#ffd9c2', 15, false, 2.4); });
      await page.waitForTimeout(view === '3d' ? 500 : 300);
      const r = await page.evaluate(`(${WORDS})(${JSON.stringify(kind === 'jar' ? 'Max health' : 'Reviving')})`);
      await shot();
      const pop = await page.evaluate(() => { const q = window.__ember.scene().hud.popBox; return q ? [{ l: q.left, r: q.right, top: q.top, b: q.bottom, t: 'pop' }] : []; });
      const m = r.mine.at(-1), hit = m && [...r.sign, ...pop].filter((q) => q.l < m.r - 1 && q.r > m.l + 1 && q.top < m.b - 1 && q.b > m.top + 1);
      const says = JSON.stringify({ m, sign: r.sign.slice(-3), hit: hit?.length }, (k, v) => (typeof v === 'number' ? Math.round(v) : v));
      ok(m && m.l >= 0 && m.r <= W && (kind === 'revive' || (r.sign.length && !hit.length)), `(${tag}) ${says}`);
    } else if (kind === 'higher') {
      await page.waitForFunction(() => { const w = window.__ember.scene()?.world; return w?.state === 'running' || w?.state === 'draft'; }, null, { timeout: 60000 });
      await page.evaluate(() => { const w = window.__ember.scene().world; w.runDrops.push({ id: `i${w.nextItemId++}`, slot: 'weapon', rarity: 'uncommon', ilvl: 23, name: 'Vent Cover', stats: [{ stat: 'power', value: 20 }] }); });
      await page.waitForFunction(() => {
        const s = window.__ember.scene(); const w = s?.world; if (!w) return false;
        s.autopilot = true; s.autoPick = true; s.warp = 10;
        for (const h of w.heroes) h.player.hp = h.player.maxHp;
        for (const e of w.enemies) if (e.alive && e.hp > 1) e.hp = 1;
        if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
        return !document.querySelector('#end').hidden;
      }, null, { timeout: 120000, polling: 100 });
      await pastWin(page);
      await page.waitForTimeout(500);
      const end = await page.evaluate(() => {
        const row = [...document.querySelectorAll('#rewards .item')].find((e) => /Vent Cover/.test(e.textContent)), t = row?.querySelector('.tagE');
        if (!t) return { row: row?.textContent.slice(0, 60) };
        t.scrollIntoView({ block: 'center' }); const q = t.getBoundingClientRect();
        return { says: t.textContent, whole: q.left >= 0 && q.right <= innerWidth && q.height > 0 && q.height < 40 };
      });
      await shot('-end');
      const bag = await page.evaluate(() => {
        const h = window.__ember.hub(), it = window.__ember.hero().inventory.find((i) => i.name === 'Vent Cover');
        document.getElementById('menuBtn').click(); h.openItem(it.id);
        return { gear: document.querySelector('#sheetBody .sec-h .muted')?.textContent, says: document.querySelector('#sheetBody .swap-low')?.textContent };
      });
      await page.waitForTimeout(400); await shot('-bag');
      ok(end.says === 'Higher iLvl, weaker stats' && end.whole && /\+/.test(bag.gear) && /weaker stats/.test(bag.says ?? ''), `(${tag}) ${JSON.stringify({ end, bag })}`);
    }
  } catch (e) { ok(false, `(${tag}) ${e.message.split('\n')[0]}`); await shot('-error').catch(() => {}); }
  ok(!errs.length, `(${tag}) no page errors ${errs.slice(0, 2).join(' | ')}`);
  await ctx.close();
}
(async () => {
  const b = await chromium.launch();
  const todo = RUNS.filter((r) => (!KINDS || KINDS.includes(r[0])) && (!VIEWS || VIEWS.includes(r[3])));
  await Promise.all([0, 1, 2].map(async () => { while (todo.length) await one(b, todo.shift()); }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
