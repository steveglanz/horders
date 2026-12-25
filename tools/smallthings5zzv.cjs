// Batch 16 step 5zzv (5zzr panel, 22 Dec 2026): small things, checked in the real build.
//   under   a Crock and a Hound standing on your hero's spot: at least 50% of the body is clear of your figure (2D; 3D is a picture)
//   nums    damage numbers from a foe on your spot never cover your figure (2D measured each frame; 3D is a picture)
//   tile    Hero tab: a tap on a worn piece opens its card
//   refire  Bags: with crit past 100% the Forge's lines don't sell crit
//   loss    a lost delve's loot says if a piece beats yours; a lost Key's embers say what they are
//   twist   a delve with only a twist: the first tip speaks of the twist, not of Omens
//   lit     the opening: "Combustion is lit!" shows even when Fire Rings starts on the same tick
// The red marks that outlived a cleared room are checked in tests/smallthings-5zzv.test.ts.
// Fails on a page error or a check below. Usage: npm run build && node tools/smallthings5zzv.cjs <outDir>
//   (KINDS=under,nums,...  DIST=<dir> to test another build  VIEWS=2d,3d). About a minute.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/smallthings5zzv');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const read = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, 'heroes', f), 'utf8'));
const T4 = read('hero-t4.json'), CRIT = read('hero-h10-keys.json');
for (const id of Object.values(CRIT.equipped)) { const it = CRIT.inventory.find((i) => i.id === id); if (it && it.slot === 'ring') it.stats = [{ stat: 'crit', value: 220 }, ...it.stats.filter((s) => s.stat !== 'crit')]; }
CRIT.embers = 99999;
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const P320 = [320, 568], P430 = [430, 932], LARGE = { text: 'large' };
const RUNS = [
  ['under', P430, T4, '3d'], ['nums', P430, T4, '3d'],
  ['under', P430, T4, '2d'], ['under', P320, T4, '2d'], ['nums', P430, T4, '2d'], ['nums', P320, T4, '2d', LARGE],
  ['tile', P430, T4, '2d'], ['tile', P320, T4, '2d', LARGE], ['refire', P430, CRIT, '2d'], ['refire', P320, CRIT, '2d', LARGE],
  ['loss', P430, T4, '2d'], ['loss', P320, T4, '2d', LARGE], ['twist', P430, T4, '2d'], ['lit', P430, T4, '2d'], ['lit', P320, T4, '2d', LARGE],
];
const KINDS = process.env.KINDS?.split(','), VIEWS = process.env.VIEWS?.split(',');
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

async function one(b, [kind, [W, H], save, view, display]) {
  const tag = `${kind} ${W}x${H} ${view}${display ? ' Large' : ''}`;
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([s, d]) => {
    if (sessionStorage.getItem('seeded')) return;
    localStorage.clear(); localStorage.setItem('horders.hero.v1', s); sessionStorage.setItem('seeded', '1');
    localStorage.setItem('horders.display.v1', JSON.stringify(d));
  }, [JSON.stringify(kind === 'twist' ? { ...save, runs: 3 } : save), display ?? {}]);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  try {
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}&god=1${kind === 'twist' ? '&tips=1' : ''}`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(500);
    const shot = (n = '') => page.screenshot({ path: path.join(out, `${tag.replace(/ /g, '-')}${n}.png`) });
    if (['under', 'nums', 'loss', 'twist', 'lit'].includes(kind)) {
      await page.evaluate((t) => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = t; h.fillBots = false; h.render(); document.getElementById('startBtn').click(); }, kind === 'twist' ? 2 : 3);
      await page.waitForFunction(() => { const w = window.__ember.scene()?.world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w?.state === 'running' && w.tick > 5; }, null, { timeout: 200000, polling: 100 });
    }
    if (view === '3d') await page.waitForFunction(() => window.__ember.look3d(), null, { timeout: 60000 });
    if (kind === 'under') {
      for (const foe of ['cinderBrute', 'cinderhound']) {
        const r = await page.evaluate(async (foe) => {
          const s = window.__ember.scene(), w = s.world, p = w.player;
          w.enemies.forEach((q) => { q.alive = false; }); w.phase = 'fight';
          const i = w.spawn(foe, p.x, p.y + 4); if (i < 0) return { none: foe };
          s.warp = 0; // the world stands still, the scene goes on drawing
          await new Promise((res) => setTimeout(res, 1200));
          const e = w.enemies[i]; e.px = e.x; e.py = e.y; e.spawnedAt -= 9; // past its rise out of the ground
          for (let n = 0, was = NaN, same = 0; n < 60 && same < 3; n++) { await new Promise((res) => requestAnimationFrame(() => setTimeout(res, 60))); const at = s.enemySprites[i].x - s.player.x; same = Math.abs(at - was) < 0.2 ? same + 1 : 0; was = at; }
          const box = (o) => ({ l: o.x - o.displayWidth * 0.35, r: o.x + o.displayWidth * 0.35, t: o.y - o.displayHeight * 0.425, b: o.y + o.displayHeight * 0.425 });
          const f = box(s.enemySprites[i]), h = box(s.player);
          const hid = Math.max(0, Math.min(f.r, h.r) - Math.max(f.l, h.l)) * Math.max(0, Math.min(f.b, h.b) - Math.max(f.t, h.t));
          return { clear: Math.round(100 - (100 * hid) / ((f.r - f.l) * (f.b - f.t))), off: Math.round(Math.hypot(s.enemySprites[i].x - e.x, s.enemySprites[i].y - e.y)) };
        }, foe);
        await shot('-' + foe);
        if (view === '2d') ok(r.clear >= 50 && r.off <= 30, `(${tag}) ${foe} on your spot: ${JSON.stringify(r)} (clear at least 50%)`);
      }
    } else if (kind === 'nums') {
      const r = await page.evaluate(async () => {
        const s = window.__ember.scene(), w = s.world, p = w.player;
        w.enemies.forEach((q) => { q.alive = false; }); w.phase = 'fight';
        const i = w.spawn('cinderBrute', p.x + 6, p.y + 6);
        const e = w.enemies[i]; e.maxHp = e.hp = 1e9; const x = e.x, y = e.y, X = p.x, Y = p.y;
        const pin = () => { e.x = e.px = x; e.y = e.py = y; e.stunT = 9; p.x = p.px = X; p.y = p.py = Y; }; const hold = setInterval(pin, 8);
        await new Promise((res) => setTimeout(res, 700));
        let over = 0, seen = 0, n = 0;
        await new Promise((res) => { const f = () => {
          if (n % 8 === 0) s.feelHit(w, w.enemies[i].x + (n % 3) * 8 - 8, w.enemies[i].y, n % 16 ? 'crit' : 'tap', true, 118 + n, i);
          const h = { l: s.player.x - s.player.displayWidth * 0.35, r: s.player.x + s.player.displayWidth * 0.35, t: s.player.y - s.player.displayHeight * 0.425, b: s.player.y + s.player.displayHeight * 0.425 };
          pin();
          if (n > 1) for (const o of s.floats) {
            if (o.life <= 0 || o.age <= 0 || !/^\d+$/.test(o.txt.text)) continue;
            seen++;
            const t = o.txt; if (Math.min(t.x + t.displayWidth / 2, h.r) - Math.max(t.x - t.displayWidth / 2, h.l) > 1 && Math.min(t.y + t.displayHeight / 2, h.b) - Math.max(t.y - t.displayHeight / 2, h.t) > 1) over++;
          }
          if (n++ > 70) return res(); requestAnimationFrame(f); }; requestAnimationFrame(f); });
        clearInterval(hold);
        return { seen, over };
      });
      await shot();
      if (view === '2d') ok(r.seen > 50 && r.over === 0, `(${tag}) no damage number covers your figure ${JSON.stringify(r)}`);
    } else if (kind === 'tile') {
      await page.evaluate(() => document.querySelector('#tabbar [data-tab="hero"]').click()); await page.waitForTimeout(400);
      const el = page.locator('#heroCard .slot[data-slot]').first(); await el.scrollIntoViewIfNeeded();
      const name = await el.locator('.nm').textContent(); await el.tap(); await page.waitForTimeout(300);
      const tip = await page.evaluate(() => { const t = document.getElementById('tip'); return t && !t.hidden ? t.innerText : ''; });
      await shot();
      ok(tip.includes(name), `(${tag}) a tap on "${name}" shows "${tip.replace(/\n/g, ' / ').slice(0, 80)}"`);
      await el.tap(); await page.waitForTimeout(200);
      ok(await page.evaluate(() => document.getElementById('tip')?.hidden !== false), `(${tag}) a second tap closes it`);
    } else if (kind === 'refire') {
      await page.evaluate(() => document.querySelector('#tabbar [data-tab="bags"]').click()); await page.waitForTimeout(400);
      const said = await page.evaluate(async () => {
        const hub = window.__ember.hub(), h = window.__ember.hero(), res = [];
        for (const id of Object.values(h.equipped)) { hub.openItem(id); res.push(document.querySelector('#sheetBody .forge-next')?.textContent ?? ''); }
        hub.openItem(h.equipped.ring); await new Promise((r) => setTimeout(r, 300));
        document.querySelectorAll('#sheetBody details').forEach((d) => { d.open = true; }); document.querySelector('#sheetBody .forge-next')?.scrollIntoView({ block: 'center' });
        return res;
      });
      await shot();
      ok(said.some(Boolean) && said.every((t) => !/crit chance/.test(t)), `(${tag}) crit past 100% isn't sold ${JSON.stringify(said)}`);
    } else if (kind === 'loss') {
      const r = await page.evaluate(() => {
        const s = window.__ember.scene(), w = s.world, hero = window.__ember.hero();
        s.scene.pause(); w.victory = false; w.state = 'ended'; w.time = 100;
        const spare = (id, ilvl) => ({ id, slot: 'head', rarity: 'rare', ilvl, name: 'Twin-Peak Cap', stats: [{ stat: 'vitality', value: ilvl * 5 }, { stat: 'power', value: ilvl }] });
        const end = (items) => { hero.inventory.push(...items); s.hud.showEnd(w, { heroXp: 10, items, levelsGained: 0, carriedEmbers: 20, keyFrom: 34, keyTo: 33, keyEmbers: 136 }, hero);
          return { head: document.querySelector('#rewards .top span').textContent, rows: [...document.querySelectorAll('#rewards .item')].map((e) => /Better/.test(e.textContent)), keyNote: [...document.querySelectorAll('#end .note .n')].map((e) => e.textContent).filter((t) => /136/.test(t)) }; };
        window.__end = end;
        return { worse: end([spare('zz1', 1), spare('zz2', 1)]), better: end([spare('zz3', 60), spare('zz4', 1)]) };
      });
      await page.waitForTimeout(900); await shot();
      const fit = await page.evaluate(() => { const t = document.querySelector('#rewards .top'), q = t.querySelector('span').getClientRects(); return { lines: q.length, wide: t.scrollWidth <= t.clientWidth + 1 }; });
      await page.evaluate(() => document.getElementById('endMore')?.click()); await page.waitForTimeout(300); await shot('-more');
      ok(/none better/.test(r.worse.head) && !r.worse.rows.some(Boolean), `(${tag}) none better is said ${JSON.stringify(r.worse)}`);
      ok(/1 better/.test(r.better.head) && r.better.rows.join() === 'true,false', `(${tag}) the better piece is marked ${JSON.stringify(r.better)}`);
      ok(fit.lines === 1 && fit.wide, `(${tag}) the head fits its line ${JSON.stringify(fit)}`);
      ok(r.worse.keyNote.length === 1 && /Key paid/.test(r.worse.keyNote[0]), `(${tag}) the Key's embers say what they are ${JSON.stringify(r.worse.keyNote)}`);
    } else if (kind === 'lit') {
      const r = await page.evaluate(async () => {
        const s = window.__ember.scene(), w = s.world, h = s.hud; s.warp = 0;
        w.enemies.forEach((q) => { q.alive = false; }); const i = w.spawn('kilnMother', w.player.x + 90, w.player.y); w.phase = 'fight';
        Object.defineProperty(w, 'kmOpen', { get: () => true, configurable: true });
        h.clearBanner(); const seen = [];
        w.events.length = 0; w.events.push({ type: 'slotLit', slot: 2 }, { type: 'castStart', index: i, id: 'cataclysm', name: 'Fire Rings' });
        s.handleEvents(w.events); w.events.length = 0;
        for (let n = 0; n < 50; n++) { const b = document.getElementById('banner'), t = b.classList.contains('show') ? document.getElementById('bannerTitle').textContent : ''; if (t && seen.at(-1) !== t) seen.push(t); await new Promise((res) => setTimeout(res, 100)); }
        return seen;
      });
      ok(r[0] === 'Fire Rings' && r.some((t) => / is lit!$/.test(t)), `(${tag}) both show, one after the other ${JSON.stringify(r)}`);
    } else if (kind === 'twist') {
      const r = await page.evaluate(async () => {
        const s = window.__ember.scene(), w = s.world, c = s.hud.coach; const wait = (n) => new Promise((res) => setTimeout(res, n));
        w.enemies.forEach((q) => { q.alive = false; }); s.warp = 0; w.phase = 'cleared';
        // Every other first-time line has been said: the chip's own comes next.
        for (const id of ['heat', 'red', 'gold', 'parry', 'plant', 'plant2', 'plant3', 'gear', 'shielded', 'ward', 'stored', 'planted']) c.seenTips.add(id);
        c.step = 'done'; c.queue.length = 0; c.tip = ''; c.gapTips = 0;
        let text = ''; for (let i = 0; i < 40 && !/twist|Omens/.test(text); i++) { await wait(100); const e = document.getElementById('coach'); text = e && !e.hidden ? e.textContent : ''; }
        return { omens: w.omens.length, heat: w.heat, chip: document.querySelector('.omen-word')?.textContent, text };
      });
      await shot();
      ok(r.omens === 0 && r.chip === 'Twist' && /twist/.test(r.text) && !/Omen|foe tricks/.test(r.text), `(${tag}) the tip fits the chip ${JSON.stringify(r)}`);
    }
  } catch (e) { ok(false, `(${tag}) ${e.message.split('\n')[0]}`); }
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
