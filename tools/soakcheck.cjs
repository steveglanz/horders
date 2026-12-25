// A long session stays smooth (roadmap batch 8 step 3, Checkpoint 7's 30-minute battery check): the real 3D build at
// phone size (390x844) plays delve after delve in ONE page, as a player does in one sitting, until 30 game-minutes
// have passed, cycling four places (Kiln, Foundry, Glarewell, Coldmarrow; same seed each visit, so a place's map and
// fights repeat). The game's autopilot plays as the average-skill bot (GameScene.autoAverage) with ?god=1 so a loss
// can't cut a delve short. Per delve it logs:
//   - frames: the median rAF frame over the first WINDOW_S (15) seconds at real speed (the rest of the delve plays at
//     WARP, 6, to save wall time; warp doesn't change what is built or freed, only how many ticks a frame runs);
//   - the 3D view at the end of that window: draw calls, and the shared WebGLRenderer's live geometries, textures and
//     shader programs (the renderer outlives runs, client/hd2d/renderer.ts `shared`, so anything a run leaves behind
//     adds up here);
//   - back in town after the delve: JS heap after a forced GC (CDP HeapProfiler.collectGarbage + Runtime.getHeapUsage),
//     the DOM's nodes and event listeners (Memory.getDOMCounters), and the shared renderer's live geometries and textures
//     (window.__ember.gpu()) once the run's view is gone: whatever a run leaves behind in the renderer.
// It FAILS when anything grows delve over delve: the last delve's town data, nodes and listeners more than 10% over
// the town after the first round of places (delve 4: each place's art and foe sheets are made the first time it is
// played, so delve 2's town hasn't seen Glarewell or Coldmarrow yet; the roadmap's "delve 2" assumed one place); the
// whole heap more than 10% over delve 12's; and per place, the last visit's programs or the late visits' median frame more than 10% over that
// place's first from delve 2 on (frames: and over FRAME_SLACK_MS, 20: rAF lands on 60 Hz steps, so a median moves 16.7 ms at a time (83 -> 100 ms)).
// Frames compare the median of a place's first three visits (from delve 2) with its last three (batch 20 step 5): one visit
// against one is a coin toss on a slow runner (Kiln 333 350 350 367 350 367 ms, 367 ms at delve 1 too: red by 1 ms).
// Geometries and textures are judged in town, not at the window's end (batch 16 step 2): mid-run the count is whatever
// has been drawn so far, so it moves with what is on screen (Kiln geo 46 -> 51 with 67 -> 74 draws, Foundry 41 -> 46,
// Coldmarrow tex 58 -> 68 with 50 -> 58 draws, none left in town). In town it is what runs left behind: it must stay
// within GPU_SLACK (2) of the town after the first round (programs stay judged per place: they are kept on purpose). The two leaks
// this found (the Kiln's soot disc per room, a place's stone kit when the last room had no stones) held 1 more a visit.
// Data and code (batch 20 step 5): the town heap went 30.7 -> 33.5 MB from delve 4 to 12 and then 0.6 MB in 16 delves. Heap
// snapshots (delves 4, 8 and 12) say what it is: V8's compiled code for the game's own functions. The browser compiles
// a function again, faster and larger, once it has run often enough, and keeps it. It fills once (there are only so many
// functions) and nothing a delve makes is in it: objects, closures and arrays stay level. So a snapshot splits the heap
// at delve 4, delve 12 (HEAP_FROM) and the end: the DATA (all that isn't compiled code) is judged from delve 4, where a
// leak shows soonest, and the whole heap only from delve 12, once the compiler is done.
// Also on any page error or console error.
//
//   npm run build && node tools/soakcheck.cjs            MINUTES=30 WARP=6 WINDOW_S=15 SEED=7 GRAPHICS=full OUT=dir
// About 25 minutes wall on 4 cores with software WebGL, so it is NOT in CI (CI's 4-minute budget): it runs every
// night (.github/workflows/phone-checks-nightly.yml, batch 19 step 8), and by hand before each
// store build (docs/store/README.md). OUT=dir writes soak.json with every row.
const { chromium } = require('playwright');
const { runStarted } = require('./runlib.cjs');
const http = require('http'), fs = require('fs'), path = require('path');

const MINUTES = Number(process.env.MINUTES || 30);
const WARP = Number(process.env.WARP || 6);
const WINDOW_S = Number(process.env.WINDOW_S || 15);
const SEED = Number(process.env.SEED || 7);
const GROW = 1.1;
/** The delve the whole heap is judged from (see the top: compiled code is still filling before it). */
const HEAP_FROM = 12;
const GPU_SLACK = Number(process.env.GPU_SLACK || 2);
/** Frames are compared over this many visits to a place at each end of the session (see the top). */
const FRAME_VISITS = 3;
const FRAME_SLACK_MS = Number(process.env.FRAME_SLACK_MS || 20);
/** Four places at tiers inside their bands, one hero that may enter them all (tools/heroes/matrix, as matrix.ts uses). */
const PLACES = [
  { place: 'kiln', tier: 3 }, { place: 'foundry', tier: 4 }, { place: 'glarewell', tier: 7 }, { place: 'coldmarrow', tier: 10 },
];
const HERO = 'emberwright/hero-t13';
const out = process.env.OUT ? path.resolve(process.env.OUT) : '';
if (out) fs.mkdirSync(out, { recursive: true });

const dist = path.resolve('dist');
const files = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);

let failed = 0;
const fail = (m) => { console.log('FAIL ' + m); failed++; };
const median = (ds) => { const s = [...ds].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] || 0; };

/** A fake Supabase that answers like an empty project (as tools/bosskillcheck.cjs). */
async function fakeCloud(page) {
  await page.route('https://*.supabase.co/**', async (route) => {
    const req = route.request(); const u = new URL(req.url());
    const json = (b, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.pathname === '/auth/v1/signup') return json({ access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'u1' } });
    if (u.pathname === '/rest/v1/hero_saves' && req.method() === 'GET') return json([]);
    if (u.pathname === '/rest/v1/hero_saves') return route.fulfill({ status: 201, body: '' });
    if (u.pathname.endsWith('/world_boss_status')) return json({ id: 1, name: 'Old Vorhulm', title: 'the Glutton', hp: 312000, max_hp: 500000, omen: 'warded', fighters: 41, my_damage: 0, unclaimed: [] });
    return json([], 200);
  });
}

(async () => {
  const t0 = Date.now();
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const hero = fs.readFileSync(path.resolve(`tools/heroes/matrix/${HERO}.json`), 'utf8');
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.addInitScript(([h, g]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: g })); sessionStorage.setItem('seeded', '1'); } }, [hero, process.env.GRAPHICS || 'full']);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await fakeCloud(page);
  await page.goto(`http://127.0.0.1:${files.address().port}/?god=1&seed=${SEED}`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 30000 });
  await page.waitForTimeout(1000);

  const town = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    await page.waitForTimeout(300);
    await cdp.send('HeapProfiler.collectGarbage');
    const heap = await cdp.send('Runtime.getHeapUsage');
    const dom = await cdp.send('Memory.getDOMCounters');
    const gpu = await page.evaluate(() => window.__ember.gpu?.() ?? null);
    return { heapMB: +(heap.usedSize / 1048576).toFixed(1), nodes: dom.nodes, listeners: dom.jsEventListeners, townGeo: gpu?.geometries ?? null, townTex: gpu?.textures ?? null };
  };
  /** The page's own heap in MB, split by a heap snapshot into V8's compiled code and everything else (data). */
  const heapSplit = async () => {
    const parts = [];
    const add = (e) => parts.push(e.chunk);
    cdp.on('HeapProfiler.addHeapSnapshotChunk', add);
    await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
    cdp.off('HeapProfiler.addHeapSnapshotChunk', add);
    const { snapshot, nodes } = JSON.parse(parts.join(''));
    const { node_fields: fields, node_types: types } = snapshot.meta;
    const type = fields.indexOf('type'), size = fields.indexOf('self_size');
    let code = 0, data = 0;
    for (let k = 0; k < nodes.length; k += fields.length) {
      const t = types[type][nodes[k + type]];
      if (t === 'code') code += nodes[k + size];
      else if (t !== 'native') data += nodes[k + size]; // native: the browser's own memory (canvases, styles), not in the heap
    }
    return { codeMB: +(code / 1048576).toFixed(2), dataMB: +(data / 1048576).toFixed(2) };
  };
  const start = await town();
  console.log(`town before delve 1: heap ${start.heapMB} MB, ${start.nodes} nodes, ${start.listeners} listeners`);

  const rows = [];
  let game = 0;
  for (let i = 1; game < MINUTES * 60; i++) {
    const p = PLACES[(i - 1) % PLACES.length];
    const tw = Date.now();
    await page.evaluate(([place, tier]) => { const h = window.__ember.hub(); h.dungeon = place; h.tier = tier; h.render(); document.getElementById('startBtn').click(); }, [p.place, p.tier]);
    await runStarted(page, { ticks: 0, timeout: 240000 }); // takes the entrance's Spark pick
    await page.waitForFunction(() => window.__ember.look3d(), null, { timeout: 240000 });
    // The real-speed window: rAF deltas after 3 settle frames, then the 3D view's numbers.
    const win = await page.evaluate((secs) => new Promise((done) => {
      const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.autoAverage = true; s.warp = 1;
      const ds = []; let settle = 3, t0 = 0, last = performance.now();
      const tick = (now) => {
        if (settle > 0) { if (!--settle) t0 = now; } else ds.push(now - last);
        last = now;
        const sc = window.__ember.scene(); const w = sc?.world;
        if ((t0 && now - t0 >= secs * 1000) || !w || w.state !== 'running') { const st = sc?.hd2d?.stats(); done({ ds, st: st ? { calls: st.calls, geometries: st.geometries, textures: st.textures, programs: st.programs } : null }); }
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }), WINDOW_S);
    // The rest of the delve at WARP, re-arming any new World (a fork room starts none, but stay safe).
    await page.evaluate((warp) => { const s = window.__ember.scene(); s.warp = warp; }, WARP);
    let time = 0, won = false;
    const tEnd = Date.now() + 900000;
    while (Date.now() < tEnd) {
      const st = await page.evaluate((warp) => {
        const s = window.__ember.scene(); const w = s?.world;
        if (s && w && w.state === 'running') { s.autopilot = true; s.autoPick = true; s.autoAverage = true; s.warp = warp; }
        return { end: !document.getElementById('end').hidden, time: w?.time ?? 0, won: w?.state === 'ended' ? !!w.summary().victory : false };
      }, WARP);
      time = st.time; won = st.won;
      if (st.end) break;
      await page.waitForTimeout(500);
    }
    await page.evaluate(() => document.getElementById('menuBtn').click());
    await page.waitForFunction(() => !!window.__ember.hub() && !document.querySelector('#title').hidden, null, { timeout: 30000 });
    await page.waitForTimeout(1500);
    const t = await town();
    game += time;
    if (i === PLACES.length || i === HEAP_FROM || game >= MINUTES * 60) {
      Object.assign(t, await heapSplit());
      console.log(`heap after delve ${i}: data ${t.dataMB} MB, compiled code ${t.codeMB} MB`);
    }
    const row = { i, place: p.place, tier: p.tier, won, gameS: Math.round(time), wallS: Math.round((Date.now() - tw) / 1000), frames: win.ds.length, medianMs: Math.round(median(win.ds)), ...(win.st || {}), ...t };
    rows.push(row);
    console.log(`delve ${i} ${p.place} t${p.tier}: ${won ? 'won' : 'NOT WON'} ${row.gameS} s game (${row.wallS} s wall), game total ${(game / 60).toFixed(1)} min | ` +
      `frame median ${row.medianMs} ms over ${row.frames} | draws ${row.calls} geo ${row.geometries} tex ${row.textures} progs ${row.programs} | town heap ${row.heapMB} MB, nodes ${row.nodes}, listeners ${row.listeners}, gpu left geo ${row.townGeo} tex ${row.townTex}`);
  }

  // Judge: town numbers against the town after the first round of places; 3D numbers and frames per place, last visit against its first from delve 2 on.
  const d2 = rows[PLACES.length - 1], last = rows[rows.length - 1];
  if (!d2 || last === d2) fail(`fewer than ${PLACES.length + 1} delves played`);
  else {
    const full = rows[HEAP_FROM - 1];
    if (!full || last === full) fail(`fewer than ${HEAP_FROM + 1} delves played: the whole heap is not judged`);
    for (const [k, from] of [['dataMB', d2], ['heapMB', full], ['nodes', d2], ['listeners', d2]]) {
      if (!from || last === from) continue;
      const ok = last[k] <= from[k] * GROW;
      console.log(`${k}: delve ${from.i} ${from[k]}, delve ${last.i} ${last[k]} (${((last[k] / from[k] - 1) * 100).toFixed(1)}%) ${ok ? 'ok' : 'GROWS'}`);
      if (!ok) fail(`${k} grew more than 10% after delve ${from.i}: ${from[k]} -> ${last[k]}`);
    }
    console.log(`compiled code (not judged, fills once): delve ${d2.i} ${d2.codeMB} MB${full ? `, delve ${full.i} ${full.codeMB}` : ''}, delve ${last.i} ${last.codeMB}`);
    if (last.townGeo === null) fail('window.__ember.gpu() gave nothing in town: an old build, or the 3D view never loaded');
    else for (const k of ['townGeo', 'townTex']) {
      const ok = last[k] <= Math.max(d2[k] * GROW, d2[k] + GPU_SLACK);
      console.log(`${k} (left in the renderer in town): delve ${d2.i} ${d2[k]}, delve ${last.i} ${last[k]} ${ok ? 'ok' : 'GROWS'}`);
      if (!ok) fail(`${k} grew after delve ${d2.i}: ${d2[k]} -> ${last[k]} (a run leaves GPU objects behind)`);
    }
    for (const p of PLACES) {
      const vs = rows.filter((r) => r.place === p.place && r.i >= 2);
      if (vs.length < 2) { console.log(`${p.place}: one visit from delve 2 on, not judged`); continue; }
      const a = vs[0], b = vs[vs.length - 1];
      console.log(`${p.place} on screen (not judged, see townGeo/townTex): delve ${a.i} geo ${a.geometries} tex ${a.textures} (${a.calls} draws), delve ${b.i} geo ${b.geometries} tex ${b.textures} (${b.calls} draws)`);
      for (const k of ['programs']) {
        const ok = b[k] <= a[k] * GROW;
        console.log(`${p.place} ${k}: delve ${a.i} ${a[k]}, delve ${b.i} ${b[k]} ${ok ? 'ok' : 'GROWS'}`);
        if (!ok) fail(`${p.place} ${k} grew more than 10%: delve ${a.i} ${a[k]} -> delve ${b.i} ${b[k]}`);
      }
      const n = Math.min(FRAME_VISITS, Math.floor(vs.length / 2));
      const early = median(vs.slice(0, n).map((r) => r.medianMs)), late = median(vs.slice(-n).map((r) => r.medianMs));
      const ok = late <= Math.max(early * GROW, early + FRAME_SLACK_MS);
      console.log(`${p.place} frame median: first ${n} visits ${early} ms, last ${n} ${late} ms ${ok ? 'ok' : 'SLOWER'} (${vs.map((r) => r.medianMs).join(' ')})`);
      if (!ok) fail(`${p.place} median frame slower: first ${n} visits ${early} ms -> last ${n} ${late} ms`);
    }
  }
  if (errs.length) fail(`${errs.length} error(s): ${errs.slice(0, 5).join(' || ')}`);
  if (out) fs.writeFileSync(path.join(out, 'soak.json'), JSON.stringify({ seed: SEED, minutes: MINUTES, warp: WARP, windowS: WINDOW_S, start, rows, errors: errs }, null, 1));
  await browser.close();
  files.close();
  console.log(`soak done: ${rows.length} delves, ${(game / 60).toFixed(1)} game min, ${Math.round((Date.now() - t0) / 1000)} s wall`);
  console.log(failed ? `${failed} FAILED` : 'ALL PASS');
  process.exit(failed ? 1 : 0);
})();
