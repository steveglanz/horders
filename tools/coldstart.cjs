// Batch 8 step 2 (docs/design/roadmap.md, Checkpoint 3): title to play in 10 seconds or less on a cold start.
// A fresh save (empty storage, empty cache) on a 390x844 phone with 4x CPU throttling, the default look (3D), seed 3,
// fake backend (the live Supabase project is never touched). Timed from the page load:
//   title  the wake screen ("Tap to wake.") is up and takes a tap
//   go     the player has tapped through the title and both Hearthkeeper lines (tapped as soon as each shows, so the
//          number is the game's time, not reading time) and the Kiln starts loading
//   play   the opening's first tick with the 3D view drawn and the hero moving when the stick is pushed
// Two ways: "app" serves the files with no network cost (the store app loads them from its own disk) and is the gate
// (median of 3 runs at most 10 s); "web" is Lighthouse's slow 4G (150 ms RTT, 1.6 Mbps down), files gzipped as
// Netlify sends them, reported against a 15 s target, not a gate. Each run also prints its phases (time on the wake
// screen's taps, the 3D file's fetch, the 3D view's build and first frame) and the main thread's top costs from a CPU
// profile, by script and by function.
//   npm run build && node tools/coldstart.cjs            both ways, 3 runs each
//   WAYS=app RUNS=1 node tools/coldstart.cjs            one way, one run
// Exit code 1 when the app way's median is over GATE_MS (default 10000) or a run never reaches play.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const dist = path.resolve('dist');
if (!fs.existsSync(path.join(dist, 'index.html'))) { console.log('coldstart: no dist/index.html (run npm run build first)'); process.exit(1); }
const WAYS = (process.env.WAYS || 'app,web').split(',');
const RUNS = Number(process.env.RUNS || 3);
const GATE_MS = Number(process.env.GATE_MS || 10000);
const WEB_TARGET_MS = 15000;
// TAP_MS=1500: wait this long on each wake step before tapping (a player reading), instead of tapping at once.
const TAP_MS = Number(process.env.TAP_MS || 0);
const gzCache = new Map();
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png', '.json': 'application/json' };
let gzipOn = false;
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  const ext = path.extname(f);
  const head = { 'content-type': types[ext] || 'application/octet-stream', 'cache-control': 'no-store' };
  if (gzipOn && (ext === '.html' || ext === '.js')) {
    if (!gzCache.has(f)) gzCache.set(f, zlib.gzipSync(fs.readFileSync(f), { level: 9 }));
    r.writeHead(200, { ...head, 'content-encoding': 'gzip' }); r.end(gzCache.get(f)); return;
  }
  r.writeHead(200, head); fs.createReadStream(f).pipe(r);
}).listen(0);
const base = `http://127.0.0.1:${srv.address().port}/`;
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const s = (ms) => (ms / 1000).toFixed(1) + ' s';

// Self time per script and per function from a V8 CPU profile (samples x interval).
function topCosts(profile) {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const self = new Map();
  const dt = profile.timeDeltas; let i = 0;
  for (const id of profile.samples) { self.set(id, (self.get(id) || 0) + (dt[i++] || 0)); }
  const byScript = new Map(), byFn = new Map();
  for (const [id, us] of self) {
    const cf = byId.get(id).callFrame;
    const file = cf.url ? cf.url.replace(base, '') || 'index.html' : `(${cf.functionName || 'native'})`;
    byScript.set(file, (byScript.get(file) || 0) + us);
    const fn = `${cf.functionName || '(anonymous)'} ${cf.url ? `${file}:${cf.lineNumber + 1}` : ''}`.trim();
    byFn.set(fn, (byFn.get(fn) || 0) + us);
  }
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, us]) => `${k} ${Math.round(us / 1000)} ms`);
  return { scripts: top(byScript, 5), fns: top(byFn, 8) };
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const res = {};
  let failed = false;
  for (const way of WAYS) {
    res[way] = [];
    gzipOn = way === 'web';
    for (let run = 1; run <= RUNS; run++) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => console.log(`  pageerror: ${e.message}`));
      await page.route('https://*.supabase.co/**', async (route) => {
        const req = route.request(); const u = new URL(req.url());
        const json = (b, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
        if (u.pathname === '/auth/v1/signup') return json({ access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'u1' } });
        if (u.pathname === '/rest/v1/hero_saves' && req.method() === 'GET') return json([]);
        if (u.pathname === '/rest/v1/hero_saves') return route.fulfill({ status: 201, body: '' });
        if (u.pathname.endsWith('/world_boss_status')) return json({ id: 1, name: 'Old Vorhulm', title: 'the Glutton', hp: 312000, max_hp: 500000, omen: 'warded', fighters: 41, my_damage: 0, unclaimed: [] });
        return json([], 200);
      });
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
      if (way === 'web') await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.CPU || 4) });
      await cdp.send('Profiler.enable');
      await cdp.send('Profiler.setSamplingInterval', { interval: 1000 });
      await cdp.send('Profiler.start');
      const t0 = Date.now();
      const at = {};
      try {
        await page.goto(base + '?seed=3', { waitUntil: 'commit' });
        await page.waitForFunction(() => { const w = document.getElementById('wake'); return !!window.__ember && w && !w.hidden && w.dataset.step === 'title'; }, null, { timeout: 120000, polling: 50 });
        at.title = Date.now() - t0;
        // Tap through as soon as each step shows: title -> line 0 -> line 1 -> go.
        for (const next of ['0', '1', 'go']) {
          if (TAP_MS) await page.waitForTimeout(TAP_MS);
          await page.touchscreen.tap(195, 500);
          if (next === 'go') break;
          await page.waitForFunction((n) => document.getElementById('wake').dataset.step === n, next, { timeout: 30000, polling: 20 });
        }
        await page.waitForFunction(() => document.getElementById('wake').hidden, null, { timeout: 30000, polling: 20 });
        at.go = Date.now() - t0;
        // Phases inside the Kiln load, polled (a long task delays a poll, so each is an upper bound).
        await page.waitForFunction(() => !!window.__ember.scene()?.world, null, { timeout: 120000, polling: 20 });
        at.scene = Date.now() - t0;
        await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0 && document.getElementById('hd2dLoad').hidden, null, { timeout: 120000, polling: 20 });
        at.tick = Date.now() - t0;
        // The hero answers the stick: push it right on the touch pad and wait until the hero has moved.
        const x0 = await page.evaluate(() => window.__ember.scene().world.player.x);
        await page.mouse.move(117, 380); await page.mouse.down();
        await page.mouse.move(167, 380, { steps: 3 });
        await page.waitForFunction((x) => Math.abs(window.__ember.scene().world.player.x - x) > 4, x0, { timeout: 30000, polling: 20 });
        at.play = Date.now() - t0;
        await page.mouse.up();
      } catch (e) { console.log(`  ${way} run ${run}: ${e.message.split('\n')[0]}`); }
      const { profile } = await cdp.send('Profiler.stop');
      const info = await page.evaluate(() => {
        const sc = window.__ember?.scene?.();
        return { view3d: !!sc?.hd2d, times: sc?.hd2dTimes ?? null, warm: window.__ember?.warm3d?.() ?? null, firstDelve: !!sc?.world?.firstDelve, dungeon: sc?.world?.dungeonId };
      }).catch(() => ({}));
      if (!at.play) { failed = true; console.log(`${way} run ${run}: NEVER REACHED PLAY ${JSON.stringify(at)}`); await ctx.close(); continue; }
      res[way].push(at);
      const c = topCosts(profile);
      if (process.env.PROFILE) fs.writeFileSync(`${process.env.PROFILE}-${way}-${run}.cpuprofile`, JSON.stringify(profile));
      console.log(`${way} run ${run}: title ${s(at.title)}, taps done ${s(at.go)}, first tick ${s(at.tick)}, hero moves ${s(at.play)}` +
        ` | taps ${s(at.go - at.title)}, 3D file + run set up ${s(at.scene - at.go)}, scene to first tick ${s(at.tick - at.scene)}, first tick to moving ${s(at.play - at.tick)}${info.times ? ` (3D build ${info.times.mount} ms, first frame ${info.times.firstFrame} ms)` : ''}` +
        `${info.warm ? ` (warmed behind the title: build ${info.warm.mount} ms, compile ${info.warm.prepare} ms, frame ${info.warm.frame} ms)` : ' (no warm-up before Delve)'}` +
        ` | 3D ${info.view3d}, opening ${info.firstDelve} ${info.dungeon}`);
      console.log(`  main thread by script: ${c.scripts.join('; ')}`);
      console.log(`  main thread by function: ${c.fns.join('; ')}`);
      await ctx.close();
    }
  }
  for (const way of WAYS) {
    const r = res[way]; if (!r.length) continue;
    const m = (k) => med(r.map((x) => x[k]));
    const play = m('play');
    const verdict = way === 'app' ? (play <= GATE_MS ? 'PASS' : 'FAIL') : (play <= WEB_TARGET_MS ? 'under target' : 'over target');
    if (way === 'app' && play > GATE_MS) failed = true;
    console.log(`coldstart ${way}: TITLE TO PLAY ${s(play)} median of ${r.length} (title ${s(m('title'))}, first tick ${s(m('tick'))}); ${way === 'app' ? `gate ${s(GATE_MS)}` : `target ${s(WEB_TARGET_MS)}, not a gate`}: ${verdict}`);
  }
  await browser.close(); srv.close();
  process.exitCode = failed ? 1 : 0;
})();
