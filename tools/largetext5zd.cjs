// Batch 16 step 5zd (all-8 panel 20 Dec 2026, small phone 320x568 with Large text and Colour-blind on): four spots,
// shot and checked, with Settings' Large text on.
//   hub   the town with a two-row Hearthkeeper line (the tester's "The Wrackline is open..."): the scene keeps x2 (it
//         fell to x1 and the six name plates sat on each other), no plate on another, every plate on screen, Delve
//         in view; at 320x568 and 375x667, with hero-t4 and the hour-10 file (six plates)
//   map   Coldmarrow t4, three Omen glyphs (as the tester had), Combustion ready, Map open: no chip under the Close button, every chip whole (normal text:
//         the Omen chip keeps its word) and at least 4 px to spare inside each chip
//   boss  a foe at 48% with a ward starting right under the number: "48%" on its own dark tab
//   ward  a hit its ward soaked whole shows no "0"
// Fails on a page error or a check below. Usage: npx vite build && node tools/largetext5zd.cjs <outDir>
//   (KINDS=hub,map,boss,ward  TEXT=normal for normal text)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/largetext5zd');
fs.mkdirSync(out, { recursive: true });
const hero = fs.readFileSync(path.resolve('tools/heroes/hero-t4.json'), 'utf8');
const dist = path.resolve('dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
const KINDS = process.env.KINDS ? process.env.KINDS.split(',') : ['hub', 'map', 'boss', 'ward'];
const TEXT = process.env.TEXT || 'large';
const SAY = 'The Wrackline is open. What floats ends up there. Try not to.';

(async () => {
  const b = await chromium.launch();
  let bad = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  const open = async (viewport, save = hero) => {
    const ctx = await b.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.addInitScript(([s, text]) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.clear(); localStorage.setItem('horders.hero.v1', s); sessionStorage.setItem('seeded', '1');
      localStorage.setItem('horders.display.v1', JSON.stringify({ text, palette: 'colorblind' }));
    }, [save, TEXT]);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0&god=1`);
    await page.waitForFunction(() => !!window.__ember?.hub());
    await page.waitForTimeout(1200);
    return { ctx, page, errs };
  };
  const startRun = (page, tier = 3) => page.evaluate((tier) => { const hb = window.__ember.hub(); hb.dungeon = 'coldmarrow'; hb.tier = tier; hb.render(); document.getElementById('startBtn').click(); }, tier)
    .then(() => page.waitForFunction(() => window.__ember.scene()?.world?.tick > 20, null, { timeout: 30000 }));

  // hero-t4 (the tester's file: five plates) and the hour-10 file (six plates, "Notice Board" with its "pick" tag).
  if (KINDS.includes('hub')) for (const file of ['hero-t4', 'hero-h10-keys']) for (const viewport of [{ width: 320, height: 568 }, { width: 375, height: 667 }]) {
    const { ctx, page, errs } = await open(viewport, fs.readFileSync(path.resolve(`tools/heroes/${file}.json`), 'utf8'));
    const tag = `${file} ${viewport.width}x${viewport.height}`;
    for (const two of [false, true]) {
      if (two) await page.evaluate((s) => { const t = document.getElementById('townSay'); t.hidden = false; t.innerHTML = `<b class="kp-who">Hearthkeeper</b>${s}`; window.dispatchEvent(new Event('resize')); }, SAY);
      await page.waitForTimeout(600);
      const r = await page.evaluate(() => {
        const sc = document.getElementById('townScene').getBoundingClientRect(), box = document.getElementById('town').getBoundingClientRect();
        const ps = [...document.querySelectorAll('#townPlates .town-plate')].map((e) => [e.dataset.b || 'hearth', e.getBoundingClientRect()]);
        const on = [];
        for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
          const a = ps[i][1], c = ps[j][1];
          if (Math.min(a.right, c.right) - Math.max(a.left, c.left) > 1 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 1) on.push(`${ps[i][0]}/${ps[j][0]}`);
        }
        const off = ps.filter(([, a]) => a.left < 0 || a.right > innerWidth || a.top < box.top).map(([n]) => n);
        const delve = document.querySelector('.hub-foot .primary.big').getBoundingClientRect();
        const say = document.getElementById('townSay').getBoundingClientRect();
        return { scale: sc.width / 192, box: Math.round(box.height), sayH: Math.round(say.height), plates: ps.length, on, off, delveIn: delve.bottom <= innerHeight };
      });
      await page.screenshot({ path: path.join(out, `${file}-${viewport.width}x${viewport.height}-hub${two ? '-say2' : ''}.png`) });
      ok(r.scale >= 1.5 && r.plates >= 5 && !r.on.length && !r.off.length && r.delveIn, `(${tag}) hub${two ? ' two-row line' : ''} ${JSON.stringify(r)}`);
    }
    ok(!errs.length, `(${tag}) hub: no page errors ${errs.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }

  const viewport = { width: 320, height: 568 };
  if (KINDS.includes('map')) {
    const { ctx, page, errs } = await open(viewport);
    // The tester's delve: Coldmarrow tier 4 (three Omen glyphs).
    await startRun(page, 4);
    await page.waitForTimeout(800);
    // Combustion ready (Heat full, no cooldown) and the Map open, out of a fight as the tester had it.
    await page.evaluate(() => { const w = window.__ember.scene().world; w.player.heat = 100; w.player.cds[2] = 0; });
    await page.waitForTimeout(400);
    // The tester's Omen chip held three glyphs; this delve rolls two, so the check copies one (the HUD redraws the
    // chip only when the Omens change).
    await page.evaluate(() => { const b = document.querySelector('#omenChips button'); const g = b?.querySelectorAll(':scope > span'); if (g?.length === 2) b.append(g[1].cloneNode(true)); });
    await page.dispatchEvent('#hallsMapBtn', 'pointerdown');
    await page.waitForTimeout(800);
    await page.evaluate(() => { const w = window.__ember.scene().world; w.player.heat = 100; w.player.cds[2] = 0; });
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => {
      const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
      const hit = (a, c) => Math.min(a.r, c.r) - Math.max(a.l, c.l) > 1 && Math.min(a.b, c.b) - Math.max(a.t, c.t) > 1;
      const map = document.getElementById('hallsMapBtn');
      const chips = [...document.querySelectorAll('#buffs > *, #omenChips > *')].filter((e) => e.getClientRects().length);
      const cut = chips.filter((e) => { const rg = document.createRange(); rg.selectNodeContents(e); const t = rg.getBoundingClientRect(), c = e.getBoundingClientRect(); return t.right > c.right + 0.5 || t.bottom > c.bottom + 0.5; }).map((e) => e.textContent);
      // Slack: the least room left between a chip's words and its own edge.
      const slack = Math.min(...chips.map((e) => { const rg = document.createRange(); rg.selectNodeContents(e); return e.getBoundingClientRect().right - rg.getBoundingClientRect().right; }));
      return { glyphs: document.querySelectorAll('#omenChips button > span').length, label: map.textContent, mapUp: !map.hidden, chips: chips.map((e) => e.textContent), under: chips.filter((e) => hit(box(e), box(map))).map((e) => e.textContent), cut, slack: Math.round(slack) };
    });
    await page.screenshot({ path: path.join(out, '320x568-map.png') });
    ok(r.glyphs === 3 && r.mapUp && r.label === 'Close' && r.chips.some((c) => /ready/.test(c)) && !r.under.length && !r.cut.length && r.slack >= 4, `(320x568) map open, a "ready" chip ${JSON.stringify(r)}`);
    ok(!errs.length, `(320x568) map: no page errors ${errs.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }

  if (KINDS.includes('boss') || KINDS.includes('ward')) {
    const { ctx, page, errs } = await open(viewport);
    await startRun(page);
    // Halls rooms wake their foes as you walk in: autopilot until some are up (god mode). The frame shows elites, named
    // foes and objectives, and room 1 may hold only normal foes, so the check points it at the first live foe
    // (hud.targetIndex), wards that foe for good so no hit kills it, and stops the autopilot.
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; });
    await page.waitForFunction(() => window.__ember.scene().world.enemies.some((e) => e.alive), null, { timeout: 60000, polling: 250 });
    await page.waitForFunction(() => { const s = window.__ember.scene(); const w = s.world;
      s.autopilot = false;
      const i = w.enemies.findIndex((x) => x.alive); if (i < 0) return false;
      w.enemies[i].ward = w.enemies[i].maxHp * 50;
      s.hud.targetIndex = () => (w.enemies[i].alive ? i : -1);
      return !document.getElementById('target').hidden && document.getElementById('target').getClientRects().length > 0; }, null, { timeout: 30000, polling: 200 });
    if (KINDS.includes('boss')) {
      await page.waitForFunction(() => { const w = window.__ember.scene().world; const i = window.__ember.scene().hud.targetShown; const e = w.enemies[i]; if (e?.alive) { e.hp = e.maxHp * 0.475; e.ward = e.maxHp * 0.2; } return document.getElementById('tPct').textContent === '48%' && !document.getElementById('tWard').hidden; }, null, { timeout: 10000, polling: 100 });
      await page.evaluate(() => window.__ember.scene().scene.pause());
      await page.waitForTimeout(200);
      const r = await page.evaluate(() => {
        const t = document.getElementById('tPct'), wd = document.getElementById('tWard');
        const tr = t.getBoundingClientRect(), wr = wd.getBoundingClientRect();
        const bg = getComputedStyle(t).backgroundColor, a = Number((bg.match(/rgba?\(([^)]+)\)/)?.[1].split(',')[3] ?? (bg.startsWith('rgb(') ? '1' : '0')));
        return { text: t.textContent, bg, alpha: a, wardUnder: wr.left < tr.right && wr.right > tr.left, tab: Math.round(tr.width) };
      });
      await page.locator('#target').screenshot({ path: path.join(out, '320x568-boss48.png') });
      ok(r.text === '48%' && r.wardUnder && r.alpha >= 0.7 && r.tab < 60, `(320x568) foe frame 48% over a ward ${JSON.stringify(r)}`);
      await page.evaluate(() => window.__ember.scene().scene.resume());
    }
    if (KINDS.includes('ward')) {
      // A hit its ward soaked whole lands as amount 0 (sim/world.ts damage: land = dmg after the ward). The scene's own
      // hit feel is called with it, at each hit size, as the 'hit' event does.
      const r = await page.evaluate(async () => {
        const s = window.__ember.scene(); const w = s.world;
        const i = s.hud.targetShown; const e = w.enemies[i];
        for (const size of ['tap', 'crit', 'heavy']) s.feelHit(w, e.x, e.y, size, true, 0, i);
        await new Promise((res) => setTimeout(res, 120));
        return { zeros: s.floats.filter((f) => f.life > 0 && f.txt.text === '0').length };
      });
      await page.screenshot({ path: path.join(out, '320x568-ward.png') });
      ok(r.zeros === 0, `(320x568) ward soaked every hit: no "0" ${JSON.stringify(r)}`);
    }
    ok(!errs.length, `(320x568) frame: no page errors ${errs.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
