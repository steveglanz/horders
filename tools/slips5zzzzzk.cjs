// Batch 16 step 5zzzzzk (5zzzzze panel, 24 Dec 2026): the slips that panel found, in the real build.
//   edge    a hero as far down a room as they can walk stands on the floor: a picture only; tests/kerb-5zzzzzk.test.ts has the numbers (3D)
//   pit     a mark that reaches past the wall is cut off at it (3D)
//   cones   the Ashvents' vent cones stand at the wall: nothing of them within a hero's reach of the room's middle (3D, picture)
//   chip    a job's chip waits while "Ember set" stands on it (2D)
//   list    the fight's name has no "(easy door)" after it (2D)
// The chest card's "Learned" is in tools/keyfxcheck.cjs.
// Usage: npm run build && node tools/slips5zzzzzk.cjs <outDir>   (KINDS=  SIZES=320x568,430x932  DIST=<dir>  DSF=2). Under a minute.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/slips5zzzzzk');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const HERO = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const KINDS = (process.env.KINDS || 'edge,pit,cones,chip,list').split(','), SIZES = (process.env.SIZES || '320x568,430x932').split(',').map((s) => s.split('x').map(Number));
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

async function run(b, [W, H], place, tier, view, seed = 7) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +(process.env.DSF || 1), isMobile: true, hasTouch: true });
  await ctx.route(/supabase\.co|challenges\.cloudflare\.com/, (r) => r.abort());
  await ctx.addInitScript(([s, l]) => { localStorage.setItem('horders.hero.v1', s); localStorage.setItem('horders.display.v1', JSON.stringify(l ? { text: 'large' } : {})); }, [HERO, W < 390]);
  const page = await ctx.newPage(); page.on('pageerror', (e) => ok(false, `page error ${e.message}`));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=${seed}&hd2d=${view === '3d' ? 1 : 0}&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.evaluate(([d, t]) => { const h = window.__ember.hub(); h.dungeon = d; h.tier = t; h.render(); document.getElementById('startBtn').click(); }, [place, tier]);
  await runStarted(page, { ticks: 3, timeout: 90000 });
  if (view === '3d') await page.waitForFunction(() => window.__ember.look3d(), null, { timeout: 90000 });
  return { ctx, page };
}
/** Every room won and nothing on the floor; your hero stands where they are put. */
const quiet = (page) => page.evaluate(() => {
  const s = window.__ember.scene(), w = s.world; s.autopilot = false;
  for (const q of w.halls.packs) q.state = 'cleared';
  const step = w.step.bind(w);
  w.step = (...a) => { w.enemies.forEach((e) => { e.alive = false; }); const r = step(...a), at = window.__at; if (at) { w.player.x = w.player.px = at.x; w.player.y = w.player.py = at.y; } return r; };
});
/** The canvas alone, as rows of RGBA read back in the page (no PNG library needed). */
const grab = async (page) => {
  const st = await page.addStyleTag({ content: '*{visibility:hidden !important} canvas{visibility:visible !important}' });
  await page.waitForTimeout(150);
  const png = await page.screenshot(); await st.evaluate((e) => e.remove()); return png.toString('base64');
};
/** Pixels changed between two shots below row `y`. */
const count = (page, a, b, q) => page.evaluate(async ([a, b, q]) => {
  const read = async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const k = c.getContext('2d'); k.drawImage(i, 0, 0); return k.getImageData(0, 0, c.width, c.height); };
  const A = await read(a), B = await read(b), f = A.width / innerWidth; let n = 0;
  for (let y = 0; y < A.height; y++) for (let x = 0; x < A.width; x++) {
    const o = (y * A.width + x) * 4, d = A.data;
    if (y > q.y * f && Math.abs(d[o] - B.data[o]) + Math.abs(d[o + 1] - B.data[o + 1]) + Math.abs(d[o + 2] - B.data[o + 2]) > 90) n++;
  }
  return n;
}, [a, b, q]);

/** Walks your hero down the first fight's room as far as the sim lets them, off its doorway; where the wall stands on screen. */
const toEdge = (page) => page.evaluate(async () => {
  const s = window.__ember.scene(), w = s.world, r = w.halls.rooms[1];
  const down = (x) => {
    w.player.x = x; w.player.y = r.y;
    for (let k = 0; k < 400; k++) { if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); w.step([{ x: 0, y: 1 }]); }
    return w.player.y;
  };
  window.__edge = down(r.x + r.r * 0.35); window.__at = { x: w.player.x, y: w.player.y };
  await new Promise((f) => setTimeout(f, 1500));
  return s.hud.view.project(w.player.x, window.__edge + 45);
});
/** One red circle on the floor half grown, `up` over the edge, or none. */
const mark = (page, on, up) => page.evaluate(async ([on, up]) => {
  const w = window.__ember.scene().world; w.telegraphs.forEach((t) => { t.alive = false; });
  if (on) { w.addTelegraph('circle', window.__at.x, window.__edge - up, up ? 150 : 95, 0, 0, 60, 0, 'hit'); w.telegraphs.filter((t) => t.alive).forEach((t) => { t.t = 30; }); }
  await new Promise((f) => setTimeout(f, 300));
}, [on, up]);

const RUNS = {
  async edge(b, size, tag) {
    const o = await run(b, size, 'kiln', 3, '3d'), page = o.page; await quiet(page); await toEdge(page);
    await mark(page, true, 50); await page.screenshot({ path: `${out}/${tag}-edge.png` });
    return o;
  },
  async pit(b, size, tag) {
    const o = await run(b, size, 'kiln', 3, '3d'), page = o.page; await quiet(page);
    const wall = await toEdge(page);
    await mark(page, false, 0); const a = await grab(page); await mark(page, true, 0); const c = await grab(page);
    await page.screenshot({ path: `${out}/${tag}-pit.png` });
    const past = await count(page, a, c, wall), all = await count(page, a, c, { y: 0 });
    ok(all > 500 && past < all * 0.04, `(${tag}) pit: ${past} of the mark's ${all} pixels past the wall`);
    return o;
  },
  async cones(b, size, tag) {
    const o = await run(b, size, 'kiln', 3, '3d'), page = o.page;
    await page.evaluate(async () => {
      const s = window.__ember.scene(), was = s.world;
      s.scene.restart({ opts: { seed: 7, invulnerable: true, cls: 'bulwark', omens: [], heroLevel: 12, unlockLevel: 12, dungeon: 'ashvents', tier: 9, halls: true }, hud: s.hud, onEnd: () => {} });
      while (window.__ember.scene()?.world === was) await new Promise((r) => setTimeout(r, 30));
    });
    await runStarted(page, { ticks: 3, timeout: 90000 }); await page.waitForFunction(() => window.__ember.look3d(), null, { timeout: 90000 }); await quiet(page);
    const n = await page.evaluate(() => window.__ember.scene().world.halls.rooms.length);
    let calls = 0;
    for (let i = 0; i < Math.min(n, 6); i++) {
      calls = Math.max(calls, await page.evaluate(async (i) => { const s = window.__ember.scene(), r = s.world.halls.rooms[i]; window.__at = { x: r.x, y: r.y + 40 }; await new Promise((f) => setTimeout(f, 1300)); return s.hd2d.stats().calls; }, i));
      await page.screenshot({ path: `${out}/${tag}-cones${i}.png` });
    }
    ok(calls <= 96, `(${tag}) cones: ${calls} draws at most`);
    return o;
  },
  async chip(b, size, tag) {
    const o = await run(b, size, 'kiln', 3, '2d'), page = o.page;
    const r = await page.evaluate(async () => {
      const s = window.__ember.scene(), hud = s.hud, w = s.world; s.autopilot = false;
      // The job's room with only plain foes left: no foe frame is up, and the job's chip stands under the clock.
      w.phase = 'fight'; const was = hud.targetIndex; hud.targetIndex = () => -1;
      const tick = hud.oneMessage.bind(hud); hud.oneMessage = () => { w.phase = 'fight'; hud.ember = { holding: false, set: 1, need: 4 }; try { tick(); } catch { hud.ember = null; } };
      await new Promise((f) => setTimeout(f, 2500)); hud.clearBanner(); await new Promise((f) => setTimeout(f, 700));
      // On a busy machine the run's opening order ("Two doors: pick one") is still up here, and a big word waits for it.
      for (let k = 0; k < 100 && (hud.speaking || document.getElementById('banner').classList.contains('show')); k++) await new Promise((f) => setTimeout(f, 100));
      w.phase = 'fight'; hud.ding('Ember set · 3 left');
      await new Promise((f) => setTimeout(f, 500));
      const d = document.getElementById('ding'), x = document.getElementById('fxRow');
      const up = { head: d.classList.contains('head'), text: d.textContent, chips: getComputedStyle(x).visibility };
      window.__chip = async () => { await new Promise((f) => setTimeout(f, 1400)); return getComputedStyle(x).visibility; };
      return up;
    });
    await page.screenshot({ path: `${out}/${tag}-chip.png` });
    const after = await page.evaluate(() => window.__chip());
    ok(r.head && r.chips === 'hidden' && after === 'visible', `(${tag}) chip: ${JSON.stringify(r)}, after it ${after}`);
    return o;
  },
  async list(b, size, tag) {
    const o = await run(b, size, 'kiln', 3, '2d'), page = o.page;
    const said = await page.evaluate(async () => {
      const w = window.__ember.scene().world; for (const p of w.halls.packs) p.state = 'cleared';
      await new Promise((f) => setTimeout(f, 500)); return document.getElementById('quests').textContent;
    });
    ok(said.length > 20 && !/(easy|hard) door/.test(said), `(${tag}) list: ${said}`);
    return o;
  },
};
(async () => {
  const b = await chromium.launch();
  const jobs = SIZES.flatMap((s) => KINDS.map((k) => [s, k]));
  // Three pages side by side: the 3D ones share one machine's CPU.
  await Promise.all([0, 1, 2].map(async () => {
    for (let j; (j = jobs.shift());) {
      const tag = `${j[0][0]}`;
      try { await (await RUNS[j[1]](b, j[0], tag)).ctx.close(); } catch (e) { ok(false, `(${tag}) ${j[1]}: ${e.message.split('\n')[0]}`); }
    }
  }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
