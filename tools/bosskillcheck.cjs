// Boss-kill soak (top ten step 7, "never lose a run"): in the real 3D build at phone size (390x844), the game bot
// (?god=1, so it can't lose) plays each launch place to its boss and kills it, 3 seeds each. The kill moment (loot,
// Blueprint sting, end screen, save) is where other phone games crash, so the check fails on:
//   - any page error or console error, from load to 3 s after the end screen;
//   - a frame over 250 ms from the boss's last 8% of health to 3 s after the end screen (the kill window). Software
//     WebGL (CI has no GPU) draws every frame in 150-400 ms, so there the limit is HITCH_X (6) times the window's
//     median frame: a hitch, not the slow renderer;
//   - a run that doesn't end in a win, or a hero that isn't banked (runs +1) and saved.
// Steady on every phone (top ten step 15): first, STEADY_S (60) seconds of real-speed play from the moment the run
// is drawn, the bot walking the first rooms and fighting them as a player would; a frame there fails on the same rule
// as the kill window (over FRAME_MS and over HITCH_X times that window's median).
// The window starts once the run's late shader warm-up (renderer.ts warmLater) is done: see the note at tLoad below.
// The rest of the trip to the boss runs at high warp (frames there aren't judged: warp packs many ticks into one frame).
//
//   npm run build && node tools/bosskillcheck.cjs              every launch place, seeds 1-3
//   PLACES=kiln,foundry SEEDS=1 node tools/bosskillcheck.cjs   a slice (CI runs one place per job)
//   STEADY_S=60 sets the real-speed window (0 skips it); FRAME_MS=250 sets the frame limit, HITCH_X=6 the multiple of the median frame; OUT=dir saves a shot of each end screen; PAR=3 runs three delves at once.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

/** The six launch places at their unlock tiers, each with a hero from tools/heroes/matrix (as tools/matrix.ts uses). */
const ALL = [
  { place: 'kiln', tier: 1, hero: 'emberwright/hero-t4' },
  { place: 'foundry', tier: 4, hero: 'bulwark/hero-t4' },
  { place: 'hammerdeep', tier: 4, hero: 'lumen/hero-t4', bots: true },
  { place: 'glarewell', tier: 7, hero: 'duskblade/hero-t6' },
  { place: 'coldmarrow', tier: 10, hero: 'slagbinder/hero-t10' },
  { place: 'wrackline', tier: 13, hero: 'emberwright/hero-t13' },
];
const want = (process.env.PLACES || '').split(',').filter(Boolean);
const places = want.length ? ALL.filter((p) => want.includes(p.place)) : ALL;
const seeds = (process.env.SEEDS || '1,2,3').split(',').map(Number);
const FRAME_MS = Number(process.env.FRAME_MS || 250);
// CI's software WebGL, 12 Dec 2026, 194 kill windows from 33 CI runs on main-based PRs: the worst frame was at most
// 3.2x the window's median in all but two (3.7x, and 5.1x on Kiln: 1100 ms vs 217 ms), one lone frame each time,
// on places a PR didn't touch. 3x failed PRs at random; 6x passes all of those and still fails a 2 s freeze at a
// 250 ms median.
const HITCH_X = Number(process.env.HITCH_X || 6);
const STEADY_S = Number(process.env.STEADY_S ?? 60);
/** A run's frames judged as above: the median, the limit, and the frames over it. */
const judge = (ds) => {
  const sorted = [...ds].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] || 0;
  const limit = Math.max(FRAME_MS, HITCH_X * median);
  return { median, limit, over: ds.filter((d) => d > limit), worst: sorted[sorted.length - 1] || 0 };
};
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

/** A fake Supabase that answers like an empty project, so the save and world-boss calls go through without a network. */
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

async function one(browser, p, seed) {
  const tag = `${p.place} t${p.tier} seed ${seed}`;
  const hero = fs.readFileSync(path.resolve(`tools/heroes/matrix/${p.hero}.json`), 'utf8');
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  // Graphics: Full, so CI's slow software WebGL keeps checking the full look (on Auto it would drop to Light within
  // seconds, client/gfxauto.ts; tools/lightcheck.cjs checks Light and the drop). GRAPHICS=auto|light overrides.
  await ctx.addInitScript(([h, g]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: g })); sessionStorage.setItem('seeded', '1'); } }, [hero, process.env.GRAPHICS || 'full']);
  // Where a slow frame came from (printed for the steady window's worst frame): each shader program link, and any
  // WebGL upload or 2D canvas draw over 30 ms with the function that made it. Cheap: a timestamp per call.
  await ctx.addInitScript(() => {
    const log = window.__slow = [];
    const wrap = (P, names) => { if (!P) return; for (const k of names) {
      const o = P.prototype[k]; if (!o) continue;
      P.prototype[k] = function (...a) {
        const t = performance.now(), r = o.apply(this, a), d = performance.now() - t;
        if (k === 'linkProgram' || d > 30) log.push([k, t, Math.round(d), d > 30 ? (new Error().stack.split('\n')[2] || '').trim().replace(/\(.*/, '').slice(3, 40).trim() : '']);
        return r;
      };
    } };
    for (const G of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) wrap(G, ['linkProgram', 'texImage2D', 'texSubImage2D', 'bufferData',
      'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'getProgramParameter', 'getUniformLocation', 'getActiveUniform', 'readPixels', 'clear']);
    wrap(window.CanvasRenderingContext2D, ['drawImage', 'getImageData', 'putImageData']);
    // Batch 16 step 1: which callback a slow frame spent its time in (rAF, idle, timers over 40 ms, with the caller).
    const cb = window.__cb = [];
    const wrapCb = (name) => { const o = window[name]; if (!o) return; window[name] = function (fn, ...a) {
      if (typeof fn !== 'function') return o.call(this, fn, ...a);
      const from = (new Error().stack.split('\n')[2] || '').trim().replace(/^at /, '').replace(/\(.*/, '').trim().slice(0, 40);
      return o.call(this, function (...b) { const t = performance.now(); try { return fn.apply(this, b); } finally { const d = performance.now() - t; if (d > 40) cb.push([name, t, Math.round(d), from]); } }, ...a);
    }; };
    for (const n of ['requestAnimationFrame', 'requestIdleCallback', 'setTimeout']) wrapCb(n);
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await fakeCloud(page);
  const t0 = Date.now();
  try {
    await page.goto(`http://127.0.0.1:${files.address().port}/?god=1&seed=${seed}`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 30000 });
    await page.waitForTimeout(500);
    const before = await page.evaluate(([place, tier, bots]) => {
      const h = window.__ember.hub(); h.dungeon = place; h.tier = tier; if (bots) h.fillBots = true; h.render();
      return window.__ember.hero().runs;
    }, [p.place, p.tier, !!p.bots]);
    // The town hub keeps Delve in a pane that may be closed: press it from script.
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0 && window.__ember.look3d(), null, { timeout: 240000 });
    const tLoad = Date.now();
    // Batch 16 step 1 (the never-lose flake): a run started straight from the hub, as here, has no warm-up from the
    // title (client/prewarm3d.ts), so once it has drawn WARM_LATE_FRAMES frames its view builds the ~30 shader programs
    // its first frame didn't, one at a time between frames (renderer.ts warmLater). On a phone's GPU a link is a few ms;
    // on CI's software GPU (SwiftShader) each is about a second of GPU time, and in 18 CI windows on 19 Dec every frame
    // over 3x the median came while those links ran (20-45 s of the 60 s window), the window's worst frame 1.0-1.9 s
    // against limits of 1.1-1.9 s. So the bot plays at real speed until that warm-up is done and the steady window
    // starts after it, judging play, not the software GPU's compiles; the warm-up's frames are printed, not judged.
    // WARM_MAX_S caps the wait: a warm-up that never ends fails.
    const WARM_MAX_S = Number(process.env.WARM_MAX_S || 150);
    const warm = await page.evaluate((maxS) => new Promise((done) => {
      const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 1;
      const ds = [], t0 = performance.now(), l0 = (window.__slow || []).filter((e) => e[0] === 'linkProgram').length;
      let last = t0;
      const tick = (now) => {
        ds.push(Math.round(now - last)); last = now;
        const w = s.world, warming = !!s.hd2d?.stats().warming;
        if (!warming || w.state === 'ended' || w.bossSpawned || now - t0 > maxS * 1000) {
          const sorted = [...ds].sort((a, b) => a - b);
          done({ warming, s: Math.round((now - t0) / 100) / 10, frames: ds.length, median: sorted[sorted.length >> 1] || 0, worst: sorted[sorted.length - 1] || 0,
            links: (window.__slow || []).filter((e) => e[0] === 'linkProgram').length - l0, game: Math.round(w.time * 10) / 10 });
        } else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }), WARM_MAX_S);
    console.log(`${tag}: shader warm-up ${warm.warming ? 'NOT DONE' : 'done'} after ${warm.s} s real time (game ${warm.game} s), ${warm.links} program link(s), ${warm.frames} frames, median ${warm.median} ms, worst ${warm.worst} ms (not judged)`);
    if (warm.warming && STEADY_S > 0) fail(`${tag}: the run's shader warm-up wasn't done after ${WARM_MAX_S} s`);
    // Steady window: the bot plays at warp 1 for STEADY_S seconds of wall time, rAF deltas kept in the page, from the end
    // of the warm-up above. 3 settle frames aren't judged.
    let steady = null;
    if (STEADY_S > 0) {
      steady = await page.evaluate((secs) => new Promise((done) => {
        const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 1;
        const m = { ds: [], ts: [], gt: [], settle: 3, t0: 0, game0: s.world.time };
        let last = performance.now();
        const tick = (now) => {
          if (m.settle > 0) { m.settle--; if (!m.settle) m.t0 = now; }
          else { m.ds.push(Math.round(now - last)); m.ts.push(now); m.gt.push(window.__ember.scene().world.time); }
          last = now;
          const w = window.__ember.scene().world;
          if ((m.t0 && now - m.t0 >= secs * 1000) || w.state === 'ended' || w.bossSpawned) {
            // The worst frame: when it came, and the program links and slow calls inside it.
            let i = 0; m.ds.forEach((d, j) => { if (d > m.ds[i]) i = j; });
            const end = m.ts[i] ?? now, start = end - (m.ds[i] ?? 0);
            const inIt = (window.__slow || []).filter((e) => e[1] >= start && e[1] <= end);
            const links = (window.__slow || []).filter((e) => e[0] === 'linkProgram' && e[1] >= m.t0).length;
            const worst = `at ${((start - m.t0) / 1000).toFixed(1)} s (game ${((m.gt[i] ?? 0) - m.game0).toFixed(1)} s): ${inIt.filter((e) => e[0] === 'linkProgram').length} program link(s)` +
              inIt.filter((e) => e[0] !== 'linkProgram').map((e) => `, ${e[0]} ${e[2]} ms in ${e[3] || '?'}`).join('') + `; ${links} link(s) in the window`;
            // Batch 16 step 1: every frame over 3x the window's median (at most 6), with what ran in it, and when the
            // window's program links came (seconds from its start), so a flake names its cause in the CI log.
            const med = [...m.ds].sort((a, b) => a - b)[m.ds.length >> 1] || 0;
            const big = m.ds.map((d, j) => [d, j]).filter(([d]) => d > 3 * med).slice(0, 6).map(([d, j]) => {
              const e = m.ts[j], s0 = e - d;
              const cbs = (window.__cb || []).filter((c) => c[1] >= s0 - 1 && c[1] <= e).map((c) => `${c[0]} ${c[2]} ms from ${c[3] || '?'}`);
              const sl = (window.__slow || []).filter((c) => c[1] >= s0 && c[1] <= e && (c[0] !== 'linkProgram' || c[2] > 30)).map((c) => `${c[0]} ${c[2]} ms in ${c[3] || '?'}`);
              const lk = (window.__slow || []).filter((c) => c[0] === 'linkProgram' && c[1] >= s0 && c[1] <= e).length;
              return `\n    ${d} ms at ${((s0 - m.t0) / 1000).toFixed(1)} s (game ${((m.gt[j] ?? 0) - m.game0).toFixed(1)} s): ${lk} link(s)` + [...cbs, ...sl].map((x) => '; ' + x).join('');
            });
            const at = (window.__slow || []).filter((e) => e[0] === 'linkProgram' && e[1] >= m.t0).map((e) => ((e[1] - m.t0) / 1000).toFixed(1));
            const span = at.length ? ` (links from ${at[0]} to ${at[at.length - 1]} s)` : '';
            done({ ds: m.ds, game: Math.round(w.time - m.game0), worst: worst + span + big.join('') });
          }
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }), STEADY_S);
    }
    // To the boss: the bot plays at high warp and takes its own Spark picks.
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 40; });
    await page.waitForFunction(() => { const w = window.__ember.scene().world; return w.bossSpawned || w.state === 'ended'; }, null, { timeout: 600000, polling: 250 });
    const tBoss = Date.now();
    // The fight at a lower warp; the frame watch starts once the boss is at 8% (rAF deltas, in the page).
    await page.evaluate(() => {
      const s = window.__ember.scene(); s.warp = 6;
      const m = { on: false, max: 0, maxAt: 0, ds: [], frames: 0, ended: 0 };
      window.__killWatch = m;
      let last = performance.now();
      const tick = (now) => {
        const w = window.__ember.scene()?.world;
        const b = w && w.bossIndex >= 0 ? w.enemies[w.bossIndex] : null;
        if (!m.on && w && (w.state === 'ended' || (b && b.hp <= 0.08 * b.maxHp))) { m.on = true; m.settle = 2; s.warp = 1; last = now; }
        // The first frames after the drop from warp 6 still run the warped ticks the scene had queued (a 4-hero boss
        // fight: 350 ms at 6x CPU throttle locally, 850 ms in CI at the Hammerdeep, 12 Dec). No player plays at warp,
        // so they aren't judged.
        if (m.on && m.settle > 0) m.settle--;
        else if (m.on) {
          const d = now - last; m.frames++;
          if (d > m.max) { m.max = d; m.maxAt = now; }
          m.ds.push(Math.round(d));
          if (!m.ended && !document.getElementById('end').hidden) m.ended = now;
        }
        last = now;
        if (!m.ended || now - m.ended < 3000) requestAnimationFrame(tick); else m.done = true;
      };
      requestAnimationFrame(tick);
    });
    await page.waitForFunction(() => window.__killWatch.done, null, { timeout: 600000, polling: 500 });
    const r = await page.evaluate(() => {
      const w = window.__ember.scene().world;
      return { won: w.summary().victory, time: Math.round(w.time), runs: window.__ember.hero().runs, saved: JSON.parse(localStorage.getItem('horders.hero.v1') || '{}').runs, watch: window.__killWatch, resume: localStorage.getItem('horders.resume.v1') };
    });
    if (out) await page.screenshot({ path: `${out}/${p.place}-s${seed}-end.jpg`, quality: 70 });
    const w = r.watch;
    // Software WebGL (CI, no GPU) draws a phone frame in 150-250 ms, so the 250 ms limit is judged against this run's
    // own usual frame: a frame fails when it is over FRAME_MS and over HITCH_X times the kill window's median (a real
    // hitch). The worst frame's time from the end screen shows where a hitch sits (negative = before it).
    const sorted = [...w.ds].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)] || 0;
    const limit = Math.max(FRAME_MS, HITCH_X * median);
    const worstAt = w.ended ? Math.round(w.maxAt - w.ended) : 'n/a';
    w.over = w.ds.filter((d) => d > limit);
    if (steady) {
      const j = judge(steady.ds);
      console.log(`${tag}: steady ${steady.ds.length} frames in ${STEADY_S} s real time (${steady.game} s game), median ${j.median} ms, worst ${j.worst} ms (limit ${j.limit}) ${steady.worst}`);
      if (j.over.length) fail(`${tag}: ${j.over.length} frame(s) over ${j.limit} ms in the steady window: ${j.over.join(', ')}`);
      if (steady.ds.length < 10) fail(`${tag}: only ${steady.ds.length} frames drawn in the steady window`);
    }
    console.log(`${tag}: ${r.won ? 'won' : 'NOT WON'} in ${r.time} s game, ${Math.round((Date.now() - t0) / 1000)} s wall (load ${Math.round((tLoad - t0) / 1000)}, to boss ${Math.round((tBoss - tLoad) / 1000)}); kill window ${w.frames} frames, median ${median} ms, worst ${Math.round(w.max)} ms at ${worstAt} ms from the end screen (limit ${limit}); runs ${before} -> ${r.runs} (saved ${r.saved})`);
    if (!r.won) fail(`${tag}: the boss wasn't killed`);
    if (w.over.length) fail(`${tag}: ${w.over.length} frame(s) over ${limit} ms in the kill window: ${w.over.join(', ')}`);
    if (r.runs !== before + 1 || r.saved !== r.runs) fail(`${tag}: the run wasn't banked and saved (runs ${before} -> ${r.runs}, saved ${r.saved})`);
    if (r.resume) fail(`${tag}: a resume save is left after the run ended`);
  } catch (e) {
    fail(`${tag}: ${e.message.split('\n')[0]}`);
  }
  if (errs.length) fail(`${tag}: ${errs.length} error(s): ${errs.slice(0, 5).join(' || ')}`);
  await ctx.close();
}

(async () => {
  // PAR=n runs n delves at once, each in its own browser (CI uses 3 to stay inside its time budget).
  const jobs = places.flatMap((p) => seeds.map((s) => [p, s]));
  const par = Math.max(1, Number(process.env.PAR || 1));
  const t0 = Date.now();
  await Promise.all(Array.from({ length: Math.min(par, jobs.length) }, async () => {
    const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    for (let j = jobs.shift(); j; j = jobs.shift()) await one(browser, j[0], j[1]);
    await browser.close();
  }));
  console.log(`boss kills done in ${Math.round((Date.now() - t0) / 1000)} s`);
  files.close();
  console.log(failed ? `${failed} FAILED` : 'ALL PASS');
  process.exit(failed ? 1 : 0);
})();
