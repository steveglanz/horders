// Batch 16 step 5ze (roadmap.md; panel 5z, 20 Dec 2026): the panel's small things, shot and checked on phones (2D).
//   fork   430x932, Kiln t15 (hour-10 save): with the hero far right of the fork room, both door signs slide in from
//          the left edge; they stand side by side or stacked, never over each other (min-maxer: "Easy doorard door")
//   boss   430x932, Kiln t3 (hero-t4): your hero standing in the Kiln Mother with feet above hers sorts behind her and
//          she fades; a step in front of her, your hero is drawn over her (new player, kid: "hero drawn on top of the boss")
//   bots   430x932, Fill Ashvents t9 (casual save): three bots stood on your hero; no two name tags overlap, and none
//          sits on your green arrow (casual, survivors fan, co-op duo: "the bots' name tags stack")
//   heat   430x932, Kiln t3, tips fresh: the first coach line of a saved hero's delve is the Heat line, before the bar
//          first moves past 10 (new player: "8 -> 29 from walking, I did not know if more is good")
// Fails on a page error or a check below. Usage: npx vite build && node tools/smallthings5ze.cjs <outDir> [kinds,...]
//   (DIST=dist; HERO=tools/heroes/hero-h10-keys.json)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/smallthings5ze');
const only = (process.argv[3] || 'fork,boss,bots,heat').split(',');
fs.mkdirSync(out, { recursive: true });
const rich = fs.readFileSync(path.resolve(process.env.HERO || 'tools/heroes/hero-h10-keys.json'), 'utf8');
const poor = fs.readFileSync(path.resolve('tools/heroes/hero-t4.json'), 'utf8');
const CASUAL = '/mnt/project-files/horders/playtesters/reports/2026-12-19-batch16/heroes/casual-bulwark-l10.json';
const casual = fs.existsSync(CASUAL) ? fs.readFileSync(CASUAL, 'utf8') : rich;
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const P430 = { width: 430, height: 932 };
const hit = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;

(async () => {
  const b = await chromium.launch();
  const open = async (hero, viewport, seed = 7, tips = false) => {
    const ctx = await b.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    await ctx.addInitScript((s) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.clear(); localStorage.setItem('horders.hero.v1', s); sessionStorage.setItem('seeded', '1');
    }, hero);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=${seed}&hd2d=0&god=1${tips ? '&tips=1' : ''}`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(800);
    return { ctx, page, errs };
  };
  const run = async (page, place, tier, bots = false) => {
    await page.evaluate(([pl, t, fb]) => { const hb = window.__ember.hub(); hb.dungeon = pl; hb.tier = t; hb.fillBots = fb; hb.render(); document.getElementById('startBtn').click(); }, [place, tier, bots]);
    // Two-fight places open on a Spark pick (batch F): pick it.
    await page.waitForFunction(() => { const w = window.__ember.scene()?.world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w?.state === 'running' && w.tick > 20; }, null, { timeout: 60000, polling: 200 });
  };
  const done = async (tag, ctx, errs) => { ok(!errs.length, `${tag}: no page errors ${errs.slice(0, 2).join(' | ')}`); await ctx.close(); };
  // Freeze the sim (warp 0: the scene still draws) and put heroes where we want them.
  const freezeAt = (page, fn, arg) => page.evaluate(fn, arg);

  if (only.includes('fork')) {
    const { ctx, page, errs } = await open(rich, P430);
    await run(page, 'kiln', 15);
    const got = await page.waitForFunction(() => {
      const sc = window.__ember.scene(); const w = sc.world; const m = w.halls;
      sc.autopilot = true; sc.autoPick = true; sc.warp = 2;
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      const doors = m.packs.filter((p) => p.fork);
      if (doors.length !== 2) return 'nofork';
      if (doors.some((d) => d.state !== 'asleep')) return 'past';
      if (m.packs.some((p) => p.state === 'awake')) return false;
      const up = sc.gateTexts.filter((t) => t.visible && /door/.test(t.text)).length;
      if (up < 2) return false;
      sc.autopilot = false; sc.warp = 0;
      return 'signs';
    }, null, { timeout: 200000, polling: 200 }).then((h) => h.jsonValue());
    ok(got === 'signs', `fork: both door signs up in a quiet room (${got})`);
    // The hero far right of both signs: they slide in from the left edge together.
    await freezeAt(page, () => {
      const sc = window.__ember.scene(); const p = sc.world.player;
      const up = sc.gateTexts.filter((t) => t.visible);
      p.x = p.px = Math.max(...up.map((t) => t.x)) + 900;
      p.y = p.py = up.reduce((a, t) => a + t.y, 0) / up.length + 120;
    });
    await page.waitForTimeout(600);
    const boxes = await page.evaluate(() => { const sc = window.__ember.scene(); const v = sc.cameras.main.worldView; return sc.gateTexts.filter((t) => t.visible).map((t) => { const r = t.getBounds(); return { text: t.text.replace('\n', ' / '), l: r.left, r: r.right, t: r.top, b: r.bottom, seen: r.left >= v.x - 1 && r.right <= v.right + 1 && r.top >= v.y && r.bottom <= v.bottom }; }); });
    await page.screenshot({ path: path.join(out, 'fork-edge-430.png') });
    ok(boxes.length === 2 && boxes.every((q) => q.seen) && !hit(boxes[0], boxes[1]), `fork: the two signs at one edge don't overlap (${boxes.map((q) => `${q.text} [${Math.round(q.l)}..${Math.round(q.r)}, ${Math.round(q.t)}..${Math.round(q.b)}]`).join(' ; ')})`);
    await done('fork', ctx, errs);
  }

  if (only.includes('boss')) {
    const { ctx, page, errs } = await open(poor, P430);
    await run(page, 'kiln', 3);
    const got = await page.waitForFunction(() => {
      const sc = window.__ember.scene(); const w = sc.world;
      sc.autopilot = true; sc.autoPick = true; sc.warp = 4;
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      if (w.state === 'ended') return 'ended';
      const i = w.enemies.findIndex((e) => e.alive && e.def.rank === 'boss');
      if (i < 0 || !w.bossUp) return false;
      sc.autopilot = false; sc.warp = 0;
      return 'boss';
    }, null, { timeout: 240000, polling: 200 }).then((h) => h.jsonValue());
    ok(got === 'boss', `boss: reached the Kiln Mother (${got})`);
    const look = async (dy) => {
      await freezeAt(page, (dy) => { const w = window.__ember.scene().world; const e = w.enemies.find((q) => q.alive && q.def.rank === 'boss'); w.player.x = w.player.px = e.x; w.player.y = w.player.py = e.y + dy; }, dy);
      await page.waitForTimeout(400);
      return page.evaluate(() => { const sc = window.__ember.scene(); const w = sc.world; const i = w.enemies.findIndex((q) => q.alive && q.def.rank === 'boss'); return { heroDepth: sc.player.depth, bossDepth: sc.enemySprites[i].depth, bossAlpha: +sc.enemySprites[i].alpha.toFixed(2), line: !!sc.heroEdgeImg?.visible && sc.heroEdgeImg.depth > sc.enemySprites[i].depth }; });
    };
    const inside = await look(1);
    await page.screenshot({ path: path.join(out, 'boss-behind-430.png') });
    ok(inside.heroDepth > inside.bossDepth && inside.bossAlpha < 1, `boss: hero 1 unit into her draws over her and she fades (${JSON.stringify(inside)})`);
    const front = await look(90);
    await page.screenshot({ path: path.join(out, 'boss-front-430.png') });
    ok(front.heroDepth > front.bossDepth && front.bossAlpha === 1, `boss: hero in front of her is drawn over her, no fade (${JSON.stringify(front)})`);
    // Batch 16 step 5zzf: inside her body a green line runs round your hero, over her (it replaced 5zk's pale copy).
    ok(inside.line, `boss: a green line runs round the hero inside her (${inside.line})`);
    await done('boss', ctx, errs);
  }

  if (only.includes('bots')) {
    const { ctx, page, errs } = await open(casual, P430, 4);
    await run(page, 'ashvents', 9, true);
    await freezeAt(page, () => {
      const sc = window.__ember.scene(); const w = sc.world; sc.warp = 0;
      const me = w.player;
      for (let k = 0; k < w.heroes.length; k++) {
        if (k === w.acting) continue;
        const q = w.heroData(k).player; q.x = q.px = me.x + (k - 2) * 6; q.y = q.py = me.y - 4 + k * 3;
      }
    });
    await page.waitForTimeout(600);
    const tags = await page.evaluate(() => {
      const sc = window.__ember.scene();
      const arrow = { l: sc.player.x - 11, r: sc.player.x + 11, t: sc.player.y - 58 - 8, b: sc.player.y - 58 + 10, text: 'your arrow' };
      return { arrow, names: sc.allies.filter((a) => a.label.visible).map((a) => { const r = a.label.getBounds(); return { text: a.label.text, l: r.left, r: r.right, t: r.top, b: r.bottom }; }) };
    });
    await page.screenshot({ path: path.join(out, 'bots-stack-430.png') });
    const clash = [];
    tags.names.forEach((a, i) => { if (hit(a, tags.arrow)) clash.push(`${a.text}/arrow`); tags.names.forEach((q, j) => { if (j > i && hit(a, q)) clash.push(`${a.text}/${q.text}`); }); });
    ok(tags.names.length >= 2 && !clash.length, `bots: ${tags.names.length} name tags on one spot, none over another or your arrow (${clash.join(', ') || tags.names.map((n) => `${n.text} ${Math.round(n.t)}..${Math.round(n.b)}`).join(', ')})`);
    await done('bots', ctx, errs);
  }

  if (only.includes('heat')) {
    const { ctx, page, errs } = await open(poor, P430, 7, true);
    await run(page, 'kiln', 3);
    const first = await page.waitForFunction(() => {
      const sc = window.__ember.scene(); const w = sc.world;
      const el = document.getElementById('coach');
      const t = el && !el.hidden ? el.textContent.trim() : '';
      return t ? { text: t, heat: Math.round(w.player.heat), time: +w.time.toFixed(1) } : false;
    }, null, { timeout: 60000, polling: 50 }).then((h) => h.jsonValue());
    await page.screenshot({ path: path.join(out, 'heat-first-430.png') });
    ok(/fuel for your skills/.test(first.text) && first.heat < 10, `heat: the first coach line is the Heat line, bar at ${first.heat} (t ${first.time} s: "${first.text.slice(0, 70)}")`);
    await done('heat', ctx, errs);
  }

  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
