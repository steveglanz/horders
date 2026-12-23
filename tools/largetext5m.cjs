// Batch 16 step 5m (all-8 panel 20 Dec 2026, small phone 320x568 with Large text and Colour-blind on): four spots,
// shot and checked, with Settings' Large text on.
//   top     Coldmarrow t3, room 1, one relic chip: the Map button over no chip, every chip whole, the goal line clear
//           of the clock
//   banner  the Banked Queen's "Thin Ice!" warning and a long fight line: each read whole (no "..." and no line cut)
//   heal    five heals on one spot read as one number; a pack's wards say "Warded!" once
//   end     a won run with the Deeper Door card and 4 loot pieces: the first view shows two loot lines or more
// Fails on a page error or a check below. Usage: npx vite build && node tools/largetext5m.cjs <outDir>
//   (KINDS=top,banner,heal,end  SIZES=320x568,430x932  TEXT=normal for normal text)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/largetext5m');
fs.mkdirSync(out, { recursive: true });
const hero = fs.readFileSync(path.resolve('tools/heroes/hero-t4.json'), 'utf8');
const dist = path.resolve('dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
const KINDS = process.env.KINDS ? process.env.KINDS.split(',') : ['top', 'banner', 'heal', 'end'];
const SIZES = (process.env.SIZES || '320x568,430x932').split(',').map((s) => { const [width, height] = s.split('x').map(Number); return { width, height }; });
const TEXT = process.env.TEXT || 'large';

(async () => {
  const b = await chromium.launch();
  let bad = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  for (const viewport of SIZES) for (const kind of KINDS) {
    const ctx = await b.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.addInitScript(([s, text]) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.clear(); localStorage.setItem('horders.hero.v1', s); sessionStorage.setItem('seeded', '1');
      localStorage.setItem('horders.display.v1', JSON.stringify({ text, palette: 'colorblind' }));
    }, [hero, TEXT]);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0&god=1`);
    await page.waitForFunction(() => !!window.__ember?.hub());
    await page.waitForTimeout(700);
    const tag = `${viewport.width}x${viewport.height}-${kind}`;
    const shot = (n = '') => page.screenshot({ path: path.join(out, `${tag}${n}.png`) });
    // The panel's delve: Coldmarrow tier 3 (Halls, so the Map button is up), the hero-t4 file's Phoenix Feather chip.
    const startRun = async () => {
      await page.evaluate(() => { const hb = window.__ember.hub(); hb.dungeon = 'coldmarrow'; hb.tier = 3; hb.render(); document.getElementById('startBtn').click(); });
      await page.waitForFunction(() => { const w = window.__ember.scene()?.world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w?.tick > 20; }, null, { timeout: 30000 });
    };
    if (kind === 'top') {
      await startRun();
      await page.waitForTimeout(1500);
      const r = await page.evaluate(() => {
        const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
        const hit = (a, c) => Math.min(a.r, c.r) - Math.max(a.l, c.l) > 1 && Math.min(a.b, c.b) - Math.max(a.t, c.t) > 1;
        const map = document.getElementById('hallsMapBtn');
        const mapUp = !map.hidden && map.getClientRects().length > 0;
        const chips = [...document.querySelectorAll('#buffs > *, #omenChips > *')].filter((e) => e.getClientRects().length);
        const under = mapUp ? chips.filter((e) => hit(box(e), box(map))).map((e) => e.textContent) : [];
        // Cut = its words run past its box (a range, not scrollWidth: Large text's zoom rounds that a pixel over).
        const cut = chips.filter((e) => { const rg = document.createRange(); rg.selectNodeContents(e); const t = rg.getBoundingClientRect(), c = e.getBoundingClientRect(); return t.right > c.right + 0.5 || t.bottom > c.bottom + 0.5; }).map((e) => e.textContent);
        const next = document.getElementById('next'), timer = document.getElementById('timer');
        const nt = next.textContent && next.getClientRects().length ? hit(box(next), box(timer)) : false;
        return { mapUp, chips: chips.map((e) => e.textContent), under, cut, nextOverClock: nt, nextOverMap: mapUp && next.getClientRects().length ? hit(box(next), box(map)) : false };
      });
      await shot();
      ok(r.mapUp, `(${tag}) the Map button is up`);
      ok(r.chips.length > 0 && r.under.length === 0 && r.cut.length === 0 && !r.nextOverClock && !r.nextOverMap, `(${tag}) top strip ${JSON.stringify(r)}`);
    } else if (kind === 'banner') {
      await startRun();
      const lines = [
        ['warn', 'Thin Ice!', "The river cracks. Stay off open water. She's stuck and takes more damage."],
        ['warn', 'Stage 2: Twofold', "A hero on each flame; the tank's flame still Bellows"],
        ['line', 'The Jar and the Snuffers', 'Break the Jar first: its Snuffers put out your light, and each one left adds to her shield.'],
      ];
      for (const [k, title, sub] of lines) {
        const r = await page.evaluate(([k, title, sub]) => {
          const h = window.__ember.scene().hud;
          if (k === 'warn') h.warn(title, sub); else h.banner(title, sub);
          const s = document.getElementById('bannerSub'), bn = document.getElementById('banner').getBoundingClientRect();
          return { text: s.textContent, cls: document.getElementById('banner').className, cutH: s.scrollHeight > s.clientHeight + 1, cutW: s.scrollWidth > s.clientWidth + 1, h: Math.round(bn.height), l: Math.round(bn.left), r: Math.round(bn.right), vw: innerWidth };
        }, [k, title, sub]);
        await page.evaluate(() => window.__ember.scene().scene.pause());
        await page.waitForTimeout(450);
        await shot(`-${title.replace(/\W+/g, '').toLowerCase()}`);
        await page.evaluate(() => window.__ember.scene().scene.resume());
        ok(!r.cutH && !r.cutW && r.l >= 0 && r.r <= r.vw, `(${tag}) "${title}" whole ${JSON.stringify(r)}`);
      }
    } else if (kind === 'heal') {
      await startRun();
      const r = await page.evaluate(() => {
        const s = window.__ember.scene(); const p = s.world.player;
        for (let i = 0; i < 5; i++) s.healText(p.x + (i % 2) * 12, p.y, 14);
        for (let i = 0; i < 4; i++) s.floatOnce(p.x + 80 + i * 14, p.y - 60, 'Warded!', '#dfeeff', 16);
        const live = s.floats.filter((f) => f.life > 0);
        return { heals: live.filter((f) => f.txt.text.startsWith('+')).map((f) => f.txt.text), wards: live.filter((f) => f.txt.text === 'Warded!').length };
      });
      await page.waitForTimeout(150);
      await page.evaluate(() => window.__ember.scene().scene.pause());
      await shot();
      ok(r.heals.length === 1 && r.heals[0] === '+70' && r.wards === 1, `(${tag}) heals ${JSON.stringify(r)}`);
    } else if (kind === 'end') {
      await startRun();
      const r = await page.evaluate(async () => {
        const sc = window.__ember.scene(); const w = sc.world; const hero = window.__ember.hero();
        w.victory = true; w.state = 'ended'; w.time = 98;
        const items = hero.inventory.slice(-4);
        sc.scene.pause();
        const rewards = { heroXp: 40, items, levelsGained: 1, carriedEmbers: 12 };
        sc.hud.showEnd(w, rewards, hero);
        Object.defineProperty(w, 'deeperOpen', { get: () => true, configurable: true });
        sc.hud.deeperCard(w, rewards, false);
        const end = document.getElementById('end'); end.scrollTo(0, 0);
        await new Promise((res) => setTimeout(res, 1400));
        const foot = document.querySelector('#end .end-foot').getBoundingClientRect();
        const rows = [...document.querySelectorAll('#rewards .item, #rewards .lootFold')].filter((e) => e.getClientRects().length);
        const seen = rows.filter((e) => e.getBoundingClientRect().bottom <= foot.top + 1).length;
        const dd = document.getElementById('endDeeper');
        return { items: items.length, rows: rows.length, seen, door: !dd.hidden, doorTop: Math.round(dd.getBoundingClientRect().top), footTop: Math.round(foot.top) };
      });
      await shot();
      ok(r.door && r.rows >= 2 && r.seen >= 2, `(${tag}) first view: ${r.seen} of ${r.rows} loot lines whole above the buttons ${JSON.stringify(r)}`);
    }
    ok(errs.length === 0, `(${tag}) no page errors ${errs.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
