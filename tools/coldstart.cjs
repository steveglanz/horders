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
// Batch 9 step 3: each run also splits its time from a Chrome trace of the page's main thread into what a phone pays
// (JS run, texture drawing, parsing, page style/layout/paint, garbage collection, everything else) and the GPU waits
// (the main thread blocked on the GPU process: shader compile and link, texture uploads, frame read-backs), which this
// container's software GPU (SwiftShader) inflates many times over. "Phone part" = title to play minus those GPU waits.
// Its gate (PHONE_GATE_MS, default 8000) is printed beside the whole time's; CI prints both, report only.
// Fix 3c, the gate's design call (docs/design/roadmap.md): the phone gate counts what the player WAITS for, not what they
// read. PHONE WAIT = phone part minus the reading time the tool spends on the wake screen (3 steps x TAP_MS), so it is
// the same number at any reading pace and a fast tapper and a slow reader are held to one bar. The bar stays where it
// was: 8 s with 4.5 s of reading = 3.5 s of waiting (PHONE_WAIT_GATE_MS, default 3500), report only.
// Batch 13 step 1, design call: PHONE WAIT counts from the title's first frame (the wake screen up on its title step),
// not from navigation; the title's own load has the whole-time gate. "phone wait from navigation" still prints.
// Batch 19 step 1a: Graphics is set to Full, which is where Auto starts. On Auto the game drops to Light after 7 s of slow
// frames, and this software GPU spends ~5 s of waits on a phone's first 8 frames: whether the drop (new shaders, a new
// canvas size) landed before the hero moved was chance, ~0.1 s of PHONE WAIT. GFX=auto measures with the drop.
//   TRACE=<file> also writes each run's trace events (open in chrome://tracing or Perfetto).
// Fix 3a: each run also prints how long the first two wake taps waited for their line (the page busy, e.g. with the 3D
// warm-up), the warm-up's pieces, and how many WebGL programs were linked before and after the last tap (LINKBY: per
// canvas after it; hd2d-canvas is the 3D view, the other Phaser's). The trace has "warm3d mount" / "warm3d piece" measures.
// Fix 3b: the go tap, the loading screen coming down and the first game frame are read from the page's own clock (a poll
// waits out the long task it is timing), and a GOTAP line lists the frames after the tap (gaps = the page frozen) and
// when the wake and loading screens changed. LINKS=1 lists each program linked after the go tap (canvas, time, three.js
// #defines); CAST=<dir> saves the screen's frames after the go tap (what the player sees); PHASE_JS=1 prints the go
// tap's build's top JS functions, self and inclusive.
// Batch 19 step 8: NUMBER=1 prints the numbers with no gate beside them, for the nightly run (CI's machines vary too much
// from night to night to hold a bar); a run that never reaches play still exits 1.
// Batch 20 step 5: OLD=<dist folder> loads that older build too, in turns with dist (main, old, old, main, ...), and judges the
// one against the other: PHONE WAIT over 10% (SLOWER, 1.1) above the old build's fails. One and the same game reads 2.9 to
// 4.6 s by machine, so a bar in seconds says which machine it was; two builds on one machine, minutes apart, say what the
// game costs. RUNS is then the loads of each build. A result over the bar plays the same number of rounds again and judges
// all of them, so one slow minute on the machine is not a red night. The nightly's old build is c35590b (19 Dec 2026, the
// last to pass 3.5 s): move the pin only for a slowdown accepted on purpose, and say so here. Design call: 3.5 s itself waits for a real phone.
// Exit code 1 when the app way's median is over GATE_MS (default 10000) or a run never reaches play.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
// The builds this run loads; `dist` is the one being served now.
const BUILDS = [{ name: 'main', dir: path.resolve('dist') }];
if (process.env.OLD) BUILDS.push({ name: 'old', dir: path.resolve(process.env.OLD) });
for (const b of BUILDS) if (!fs.existsSync(path.join(b.dir, 'index.html'))) { console.log(`coldstart: no ${b.dir}/index.html (build it first)`); process.exit(1); }
let dist = BUILDS[0].dir;
const WAYS = (process.env.WAYS || 'app,web').split(',');
const RUNS = Number(process.env.RUNS || 3);
const GATE_MS = Number(process.env.GATE_MS || 10000);
const PHONE_GATE_MS = Number(process.env.PHONE_GATE_MS || 8000);
const PHONE_WAIT_GATE_MS = Number(process.env.PHONE_WAIT_GATE_MS || 3500);
const WEB_TARGET_MS = 15000;
// TAP_MS=1500: wait this long on each wake step before tapping (a player reading), instead of tapping at once.
const TAP_MS = Number(process.env.TAP_MS || 0);
const GFX = process.env.GFX || 'full';
const NUMBER = process.env.NUMBER === '1';
const SLOWER = Number(process.env.SLOWER || 1.1);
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

// The renderer main thread's V8 profile, rebuilt from the trace's Profile/ProfileChunk events (same shape as Profiler.stop).
function profileOf(evs) {
  const main = evs.find((e) => e.ph === 'M' && e.name === 'thread_name' && e.args?.name === 'CrRendererMain');
  const prof = evs.find((e) => e.name === 'Profile' && (!main || (e.pid === main.pid && e.tid === main.tid)));
  const nodes = [], samples = [], timeDeltas = [];
  if (prof) for (const c of evs.filter((e) => e.name === 'ProfileChunk' && e.id === prof.id).sort((a, b) => a.ts - b.ts)) {
    const cp = c.args.data.cpuProfile || {};
    nodes.push(...(cp.nodes || [])); samples.push(...(cp.samples || [])); timeDeltas.push(...(c.args.data.timeDeltas || []));
  }
  return { nodes, samples, timeDeltas };
}

// Self time per script and per function from a V8 CPU profile (samples x interval).
function topCosts(profile) {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const self = new Map();
  const dt = profile.timeDeltas; let i = 0;
  for (const id of profile.samples) { self.set(id, (self.get(id) || 0) + (dt[i++] || 0)); }
  const byScript = new Map(), byFn = new Map();
  for (const [id, us] of self) {
    const cf = byId.get(id)?.callFrame; if (!cf) continue;
    const file = cf.url ? cf.url.replace(base, '') || 'index.html' : `(${cf.functionName || 'native'})`;
    byScript.set(file, (byScript.get(file) || 0) + us);
    const fn = `${cf.functionName || '(anonymous)'} ${cf.url ? `${file}:${cf.lineNumber + 1}` : ''}`.trim();
    byFn.set(fn, (byFn.get(fn) || 0) + us);
  }
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, us]) => `${k} ${Math.round(us / 1000)} ms`);
  return { scripts: top(byScript, 5), fns: top(byFn, 8) };
}

// Trace categories: the main thread's tasks, V8 (parse, compile, run), Blink (style, layout, paint), the GPU client's
// waits, page marks, and V8's sampling profiler (for JS by function, same clock as the trace).
const TRACE_CATS = ['toplevel', 'devtools.timeline', 'disabled-by-default-devtools.timeline', 'v8', 'v8.execute', 'blink', 'cc',
  'gpu', 'loading', 'blink.user_timing', 'disabled-by-default-v8.cpu_profiler', '__metadata'];
const PARSE = /^(ParseHTML|v8\.compile|v8\.compileModule|v8\.parseOnBackground|V8\.(Parse|Compile|Lazy|Preparse)|CSSParserImpl|TextResourceDecoder::Decode|ParseAuthorStyleSheet|HTMLDocumentParser)/;
const JS = /^(FunctionCall|RunMicrotasks|EvaluateScript|v8\.evaluateModule|v8\.callFunction|v8\.run|V8\.|FireAnimationFrame|FireIdleCallback|TimerFire|EventDispatch|v8\.execute)/;

/**
 * Splits [navigation start, play] on the renderer's main thread. Trace events give self time by kind (a GPU-category
 * event is the main thread waiting on the GPU process); profiler samples outside those waits give JS by where it runs.
 */
function splitTrace(evs, at) {
  const meta = evs.filter((e) => e.ph === 'M' && e.name === 'thread_name' && e.args?.name === 'CrRendererMain');
  const count = new Map();
  for (const e of evs) { const k = `${e.pid}:${e.tid}`; count.set(k, (count.get(k) || 0) + 1); }
  const main = meta.map((e) => `${e.pid}:${e.tid}`).sort((a, b) => (count.get(b) || 0) - (count.get(a) || 0))[0];
  if (!main) return null;
  const onMain = (e) => `${e.pid}:${e.tid}` === main;
  const mark = (n) => evs.filter((e) => e.name === n && onMain(e)).map((e) => e.ts).sort((a, b) => a - b);
  const startTs = mark('navigationStart')[0] ?? Math.min(...evs.filter((e) => onMain(e) && e.ph === 'X').map((e) => e.ts));
  const endTs = mark('coldstart-play').pop();
  if (!endTs) return null;
  const xs = evs.filter((e) => onMain(e) && e.ph === 'X' && e.dur != null && e.ts < endTs && e.ts + e.dur > startTs)
    .sort((a, b) => a.ts - b.ts || b.dur - a.dur);
  const clip = (a, b) => Math.max(0, Math.min(b, endTs) - Math.max(a, startTs));
  // Self time per event (its time minus its children's), clipped to the window.
  const self = new Map(); const stack = [];
  for (const e of xs) {
    while (stack.length && stack[stack.length - 1].ts + stack[stack.length - 1].dur <= e.ts) stack.pop();
    const d = clip(e.ts, e.ts + e.dur);
    if (stack.length) { const p = stack[stack.length - 1]; self.set(p, (self.get(p) || 0) - d); }
    self.set(e, (self.get(e) || 0) + d);
    stack.push(e);
  }
  const b = { gpu: 0, parse: 0, js: 0, page: 0 };
  const gpuIv = [];
  for (const [e, us] of self) {
    if (us <= 0) continue;
    if (/(^|,)gpu($|,)/.test(e.cat)) { b.gpu += us; gpuIv.push([e.ts, e.ts + e.dur]); }
    else if (PARSE.test(e.name)) b.parse += us;
    else if (JS.test(e.name)) b.js += us;
    else if (!/^(ThreadControllerImpl::RunTask|RunTask)$/.test(e.name)) b.page += us;
  }
  // Busy = the union of the main thread's top tasks; idle = the rest of the window.
  let busy = 0, last = startTs;
  for (const e of xs.filter((x) => /^(ThreadControllerImpl::RunTask|RunTask)$/.test(x.name))) {
    const a = Math.max(e.ts, last), z = Math.min(e.ts + e.dur, endTs);
    if (z > a) { busy += z - a; last = z; }
  }
  // Profiler samples (the renderer main thread's Profile): JS split into textures / 3D view / game, outside GPU waits.
  // The page's "textures" measures (client/textures.ts buildTexture): one per code-drawn texture as it is drawn.
  const texIv = []; const open = new Map();
  for (const e of evs.filter((x) => x.name === 'textures' && /user_timing/.test(x.cat || '')).sort((a, b) => a.ts - b.ts)) {
    if (e.ph === 'X') texIv.push([e.ts, e.ts + e.dur]);
    else if (e.ph === 'b' || e.ph === 'B') open.set(e.id ?? e.id2?.local ?? 0, e.ts);
    else if ((e.ph === 'e' || e.ph === 'E') && open.has(e.id ?? e.id2?.local ?? 0)) { texIv.push([open.get(e.id ?? e.id2?.local ?? 0), e.ts]); open.delete(e.id ?? e.id2?.local ?? 0); }
  }
  // Sorted, overlapping intervals merged (a GPU call nests its wait), then a binary search.
  const within = (raw) => { const iv = []; for (const [p, q] of [...raw].sort((x, y) => x[0] - y[0])) { if (iv.length && p <= iv[iv.length - 1][1]) iv[iv.length - 1][1] = Math.max(iv[iv.length - 1][1], q); else iv.push([p, q]); } return (t) => { let lo = 0, hi = iv.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (iv[m][1] < t) lo = m + 1; else if (iv[m][0] > t) hi = m - 1; else return true; } return false; }; };
  const inGpu = within(gpuIv), inTex = within(texIv);
  const texWall = texIv.reduce((a, [p, q]) => a + clip(p, q), 0);
  let texGpu = 0;
  for (const [e, us] of self) if (us > 0 && /(^|,)gpu($|,)/.test(e.cat) && inTex(e.ts)) texGpu += us;
  const prof = evs.find((e) => e.name === 'Profile' && onMain(e));
  const nodes = new Map(); const samples = [];
  if (prof) {
    let t = prof.args.data.startTime;
    for (const c of evs.filter((e) => e.name === 'ProfileChunk' && e.id === prof.id).sort((a, b) => a.ts - b.ts)) {
      const cp = c.args.data.cpuProfile || {};
      for (const n of cp.nodes || []) nodes.set(n.id, n);
      const dts = c.args.data.timeDeltas || [];
      (cp.samples || []).forEach((id, i) => { t += dts[i] || 0; samples.push([id, t]); });
    }
  }
  const sub = { textures: 0, view3d: 0, game: 0, gc: 0 }; const byFn = new Map(), goFn = new Map(), incl = new Map();
  // PHASE_JS=1 (or go): the go tap's build; title, taps or moving: that phase (see "phone part by phase"). wait: from the
  // title's first frame to the first game frame, for comparing builds (whether the 3D warm-up lands before or after the go
  // tap moves work between "taps" and "go" from run to run; this holds both).
  const PJ = process.env.PHASE_JS === '1' ? 'go' : process.env.PHASE_JS;
  const win = { title: [0, at?.title], taps: [at?.title, at?.goTap], go: [at?.goTap, at?.loadDown], moving: [at?.shown, at?.play], wait: [at?.titleFrame ?? at?.title, at?.shown] }[PJ];
  const goWin = win && win[0] != null && win[1] != null ? [startTs + win[0] * 1000, startTs + win[1] * 1000] : null;
  let prev = null;
  for (const [id, t] of samples) {
    const dt = prev == null ? 0 : t - prev; prev = t;
    if (t <= startTs || t > endTs || inGpu(t)) continue;
    let n = nodes.get(id); const top = n?.callFrame;
    if (!top) continue;
    if (top.functionName === '(garbage collector)') { sub.gc += dt; continue; }
    if (!top.url && /^\((program|idle|root)\)$/.test(top.functionName)) continue;
    let url = top.url;
    for (let k = n; k && !url; k = nodes.get(k.parent)) url = k.callFrame.url;
    if (inTex(t)) sub.textures += dt; else if (/hd2d/.test(url || '')) sub.view3d += dt; else sub.game += dt;
    const fn = `${top.functionName || '(anonymous)'} ${(url || '').replace(base, '') || 'index.html'}:${top.lineNumber + 1}`;
    byFn.set(fn, (byFn.get(fn) || 0) + dt);
    // PHASE_JS=1: the top JS functions of the go tap's phases too (see "phone part by phase").
    if (goWin && t >= goWin[0] && t < goWin[1]) { goFn.set(fn, (goFn.get(fn) || 0) + dt);
      // Inclusive (a function and everything it called), once per sample.
      const seenF = new Set();
      for (let k = n; k; k = nodes.get(k.parent)) { const f = `${k.callFrame.functionName || '(anonymous)'} ${(k.callFrame.url || '').replace(base, '') || 'index.html'}`; if (!seenF.has(f)) { seenF.add(f); incl.set(f, (incl.get(f) || 0) + dt); } }
    }
  }
  // Page work by trace event (style, layout, paint, ...), self time.
  const byPage = new Map();
  for (const [e, us] of self) if (us > 0 && !/(^|,)gpu($|,)/.test(e.cat) && !PARSE.test(e.name) && !JS.test(e.name) && !/^(ThreadControllerImpl::RunTask|RunTask)$/.test(e.name)) byPage.set(e.name, (byPage.get(e.name) || 0) + us);
  const topOf = (mp, k) => [...mp].sort((x, y) => y[1] - x[1]).slice(0, k).map(([f, us]) => `${f} ${Math.round(us / 1000)} ms`);
  // Phone part per phase, with the tool's own marks (ms after the page load) laid on the trace from navigation start.
  const gpuSelf = [...self].filter(([e, us]) => us > 0 && /(^|,)gpu($|,)/.test(e.cat));
  const phases = []; const phaseMs = {};
  const marks = at?.shown != null
    ? [['title', 0, at.titleFrame ?? at.title], ['wake taps', at.titleFrame ?? at.title, at.goTap], ['go tap to loading screen down', at.goTap, at.loadDown], ['loading screen down to first game frame', at.loadDown, at.shown], ['first game frame to moving', at.shown, at.play]]
    : [['title', 0, at?.title], ['wake taps', at?.title, at?.go], ['3D file + run set up', at?.go, at?.scene], ['scene to first tick', at?.scene, at?.tick], ['first tick to moving', at?.tick, at?.play]];
  for (const [name, a, z] of marks) {
    if (a == null || z == null) continue;
    const p0 = startTs + a * 1000, p1 = Math.min(endTs, startTs + z * 1000);
    let g = 0;
    for (const [e, us] of gpuSelf) if (e.ts >= p0 && e.ts < p1) g += Math.min(us, p1 - e.ts);
    phases.push(`${name} ${((p1 - p0 - g) / 1e6).toFixed(1)} s (+${(g / 1e6).toFixed(1)} s GPU)`);
    phaseMs[name] = (p1 - p0 - g) / 1000;
  }
  const ms = (us) => Math.round(us / 1000);
  const total = ms(endTs - startTs);
  if (goWin) console.log(`  phase ${PJ}, inclusive JS: ${topOf(incl, Number(process.env.PHASE_N || 30)).join('; ')}`);
  if (goWin) console.log(`  phase ${PJ}, top JS: ${topOf(goFn, 15).join('; ')}`);
  return { total, gpu: ms(b.gpu), phone: total - ms(b.gpu), parse: ms(b.parse), js: ms(b.js), page: ms(b.page), idle: ms(endTs - startTs - busy),
    texWall: ms(texWall - texGpu), texGpu: ms(texGpu), texCount: texIv.filter(([p]) => p < endTs).length, textures: ms(sub.textures), view3d: ms(sub.view3d), game: ms(sub.game), gc: ms(sub.gc), topJs: topOf(byFn, 6), topPage: topOf(byPage, 5), phases, phaseMs };
}

/**
 * Fix 3d: the last phase (first game frame to moving) on a phone, from the frames this run drew. `measuredMs` is its
 * phone part here. Returns null without a frame record.
 */
function movingPerFrame(at, measuredMs) {
  const fw = at.fw?.fw || [], down = (at.fw?.downs || [])[3];
  if (measuredMs == null || down == null || !fw.length) return null;
  const end = at.fw.playAt ?? Infinity;
  const inPhase = fw.filter(([t]) => t >= at.shown && t < end).length || 1;
  const i0 = fw.findIndex(([t]) => t >= down);
  if (i0 < 0) return null;
  const x0 = fw[i0][2], downTick = fw[i0][1];
  const mv = fw.slice(i0).find(([, , x]) => Math.abs(x - x0) > 4);
  if (!mv) return null;
  const ticks = Math.max(1, mv[1] - downTick);
  const need = ticks * 2;
  const per = measuredMs / inPhase;
  return { frames: inPhase, per, downTick, movedTick: mv[1], ticks, need, phone: need * Math.max(1000 / 60, per), measured: measuredMs };
}

/** PHONE WAIT of one load, ms (from the title's first frame, no reading, last phase in frames), or null without a full trace. */
const waitOf = (x) => (x.phone != null && x.movingPhone != null && x.titlePhone != null ? x.phone - 3 * TAP_MS - x.movingMeasured + x.movingPhone - x.titlePhone : null);
/** Batch 20 step 5: main's median PHONE WAIT over the old build's. */
function against(main, old) {
  const a = main.map(waitOf).filter((x) => x != null), b = old.map(waitOf).filter((x) => x != null);
  if (!a.length || !b.length) return { n: 0, ratio: NaN };
  return { n: Math.min(a.length, b.length), main: med(a), old: med(b), ratio: med(a) / med(b) };
}
const pct = (ratio) => `${ratio >= 1 ? '+' : ''}${((ratio - 1) * 100).toFixed(1)}%`;

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const res = {};
  let failed = false;
  for (const way of WAYS) {
    res[way] = [];
    const older = [];
    gzipOn = way === 'web';
    // Which build each load plays: main, old, old, main, ... so neither always goes first.
    const turns = [];
    const addRounds = () => { const from = turns.length / BUILDS.length; for (let i = from + 1; i <= from + RUNS; i++) for (const b of i % 2 ? BUILDS : [...BUILDS].reverse()) turns.push({ i, b }); };
    addRounds();
    for (let k = 0; k < turns.length; k++) {
      const { i, b } = turns[k];
      dist = b.dir;
      const run = b.name === 'main' ? i : `${i} (${b.name})`;
      const kept = b.name === 'main' ? res[way] : older;
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      // Batch 19 step 1a: GFX (see the top).
      if (GFX !== 'auto') await ctx.addInitScript((graphics) => { if (!localStorage.getItem('horders.display.v1')) localStorage.setItem('horders.display.v1', JSON.stringify({ graphics })); }, GFX);
      // Fix 3a: counts the WebGL program links (each one a compile the page may wait on), with when they happened.
      await ctx.addInitScript((want) => {
        const links = window.__links = [];
        window.__wantLinks = want;
        // When the page handled each tap (a capture listener runs before the wake screen's own).
        const taps = window.__taps = [];
        // Fix 3b: after the last tap, each frame's start (a gap = a long task with the screen frozen) and when the wake
        // screen and the loading screen changed, to see what the player looks at between the go tap and play.
        const frames = window.__frames = [], seen = window.__seen = [];
        // Fix 3d: each frame's sim tick and hero x too, and when the stick went down, to count the last phase in frames.
        const fw = window.__fw = [], downs = window.__downs = [];
        // Fix 3e: the page's long tasks (over 50 ms) before play, to see what a tap on the wake screen lands in.
        const longs = window.__longs = [];
        try { new PerformanceObserver((l) => { for (const e of l.getEntries()) longs.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch { /* old browser */ }
        const loop = () => {
          frames.push(performance.now());
          try { const w = window.__ember?.scene?.()?.world; fw.push([performance.now(), w?.tick ?? -1, w?.player?.x ?? NaN]); } catch { /* no run yet */ }
          if (frames.length < 2000) requestAnimationFrame(loop);
        };
        window.addEventListener('pointerdown', () => { downs.push(performance.now()); }, true);
        window.addEventListener('pointerup', () => { taps.push(performance.now()); if (taps.length === 3) requestAnimationFrame(loop); }, true);
        // Batch 13 step 1: the title's first frame (the wake screen up on its title step), stamped by the next frame.
        const titleUp = () => { const w = document.getElementById('wake'); if (window.__titleFrame == null && !window.__titleAsk && w && !w.hidden && w.dataset.step === 'title') { window.__titleAsk = 1; requestAnimationFrame(() => { window.__titleFrame = performance.now(); }); } };
        new MutationObserver((ms) => { titleUp(); for (const m of ms) {
          if (m.attributeName === 'data-step') { if (m.target.id === 'wake') seen.push(`step${m.target.dataset.step}@${Math.round(performance.now())}`); }
          else if (m.target.id === 'wake' || m.target.id === 'hd2dLoad') seen.push(`${m.target.id}${m.target.hidden ? '-' : '+'}@${Math.round(performance.now())}`);
        } }).observe(document, { subtree: true, attributes: true, attributeFilter: ['hidden', 'data-step'] });
        for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
          const o = C?.prototype?.linkProgram; if (!o) continue;
          C.prototype.linkProgram = function (p) {
            // LINKS=1: what each program after the go tap is (three.js names it and lists its #defines), to find what no warm-up built.
            if (window.__wantLinks && taps.length >= 3) try {
              const src = this.getAttachedShaders(p).map((sh) => this.getShaderSource(sh)).join('\n');
              const name = (src.match(/#define SHADER_NAME (\S+)/) || [])[1] || (src.match(/precision \w+ float;[\s\S]{0,80}/) || [''])[0].slice(0, 40).replace(/\s+/g, ' ');
              const defs = [...new Set((src.match(/#define (USE_\w+|[A-Z_]+_COUNT \d+|NUM_\w+ \d+|\w*SHADOW\w*|FLAT_SHADED|DOUBLE_SIDED|TONE_MAPPING|ALPHATEST \S+)/g) || []))].map((d) => d.slice(8)).join(',');
              (window.__linkWhat ||= []).push(`+${Math.round(performance.now() - taps[2])} ms ${this.canvas?.className || 'canvas'} ${name} [${defs}] ${src.length}`);
            } catch { /* names only */ }
            links.push(performance.now()); (window.__linkBy ||= []).push(this.canvas?.className || 'canvas'); return o.call(this, p); };
        }
      }, !!process.env.LINKS);
      const page = await ctx.newPage();
      page.on('console', (m) => { if (/^(LINKBY|GOTAP|LINKWHAT|WAKEAT|WAKELONG)/.test(m.text())) console.log('  ' + m.text()); });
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
      const evs = [];
      cdp.on('Tracing.dataCollected', (d) => { for (const e of d.value) evs.push(e); });
      const traced = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
      await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: TRACE_CATS } });
      const t0 = Date.now();
      const at = {};
      try {
        await page.goto(base + '?seed=3', { waitUntil: 'commit' });
        await page.waitForFunction(() => { const w = document.getElementById('wake'); return !!window.__ember && w && !w.hidden && w.dataset.step === 'title'; }, null, { timeout: 120000, polling: 50 });
        at.title = Date.now() - t0;
        // Tap through as soon as each step shows: title -> line 0 -> line 1 -> go.
        // Fix 3a: how long each of the first two taps waited for its line (the page busy, e.g. with the 3D warm-up).
        at.tapWaits = [];
        for (const next of ['0', '1', 'go']) {
          if (TAP_MS) await page.waitForTimeout(TAP_MS);
          const tapAt = Date.now();
          if (next === 'go' && process.env.CAST) {
            // CAST=<dir>: what the screen showed after the go tap (the compositor's frames, with their times).
            fs.mkdirSync(process.env.CAST, { recursive: true });
            let n = 0;
            cdp.on('Page.screencastFrame', (f) => {
              const t = Math.round(f.metadata.timestamp * 1000 - tapAt);
              fs.writeFileSync(path.join(process.env.CAST, `${way}${run}-${String(n++).padStart(3, '0')}-${t}ms.jpg`), Buffer.from(f.data, 'base64'));
              cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
            });
            await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 40, maxWidth: 195, maxHeight: 422, everyNthFrame: 1 });
          }
          await page.touchscreen.tap(195, 500);
          if (next === 'go') break;
          await page.waitForFunction((n) => document.getElementById('wake').dataset.step === n, next, { timeout: 30000, polling: 20 });
          at.tapWaits.push(Date.now() - tapAt);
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
        await page.evaluate(() => performance.mark('coldstart-play'));
        await page.mouse.up();
        // Batch 12 step 7: AFTER_MS=<ms> keeps the run going that long after play (game time, the hero idle) and lists the
        // programs linked then and the frames over 100 ms, to see where the run's late warm-up (renderer warmLater) falls.
        if (process.env.AFTER_MS) {
          const playAt = await page.evaluate(() => { const t = performance.now(); window.__after = []; let last = t;
            const loop = () => { const n = performance.now(); if (n - last > 100) window.__after.push(`${Math.round(last - t)}+${Math.round(n - last)}`); last = n; requestAnimationFrame(loop); };
            requestAnimationFrame(loop); return t; });
          await page.waitForTimeout(Number(process.env.AFTER_MS));
          const a = await page.evaluate((t) => ({ links: (window.__links || []).filter((x) => x > t).map((x) => Math.round(x - t)), long: window.__after, tick: window.__ember.scene()?.world?.tick }), playAt);
          console.log(`  AFTER ${process.env.AFTER_MS} ms (to tick ${a.tick}): ${a.links.length} programs linked at ${a.links.join(' ')}; frames over 100 ms (start+length) ${a.long.join(' ')}`);
        }
      } catch (e) { console.log(`  ${way} run ${run}: ${e.message.split('\n')[0]}`); }
      await cdp.send('Tracing.end'); await traced;
      if (process.env.TRACE) fs.writeFileSync(`${process.env.TRACE}-${way}-${run}.json`, JSON.stringify({ traceEvents: evs }));
      // Fix 3b: the go tap, the loading screen coming down and the first game frame, by the page's own clock (ms from the
      // navigation, as the trace counts): polling for them (as for at.go before) waits out the long tasks it measures.
      const pg = await page.evaluate(() => {
        const go = (window.__taps || [])[2], hide = (window.__seen || []).filter((x) => x.startsWith('hd2dLoad-')).map((x) => Number(x.split('@')[1])).pop();
        const shown = hide == null ? undefined : (window.__frames || []).find((t) => t > hide);
        return { go, hide, shown, titleFrame: window.__titleFrame };
      }).catch(() => ({}));
      if (pg.titleFrame != null) at.titleFrame = Math.round(pg.titleFrame);
      // Fix 3d: the last phase (first game frame to moving) counted in frames. Here each frame takes ~250-350 ms, nearly
      // all of it the software GPU, and the hero needs a fixed number of sim ticks after the stick goes down (Phaser hands
      // a slow frame a capped step, so the sim moves ~2 frames a tick whatever the frame costs). So the phase's phone part
      // per frame times the frames a 60 Hz phone needs for those ticks (TICK 1/30 s = 2 frames) stands for what a phone
      // pays; the tool's own polls before it pushes the stick (a player pushes it as soon as the room shows) drop out.
      const fm = await page.evaluate(() => ({ fw: window.__fw || [], downs: window.__downs || [], playAt: performance.getEntriesByName('coldstart-play')[0]?.startTime })).catch(() => null);
      at.fw = fm;
      if (pg.go != null) { at.goTap = Math.round(pg.go); at.loadDown = pg.hide; at.shown = pg.shown == null ? undefined : Math.round(pg.shown); }
      const split = at.play ? splitTrace(evs, at) : null;
      const perFrame = split && at.fw && at.shown != null ? movingPerFrame(at, split.phaseMs['first game frame to moving']) : null;
      if (perFrame) { at.movingPhone = perFrame.phone; at.movingMeasured = perFrame.measured; }
      const profile = profileOf(evs);
      const info = await page.evaluate(() => {
        const sc = window.__ember?.scene?.();
        const links = window.__links || [];
        const goAt = (window.__taps || [])[2] ?? Infinity;
        const by = {}; (window.__linkBy || []).forEach((c, i) => { if (links[i] >= goAt) by[c] = (by[c] || 0) + 1; }); console.log('LINKBY ' + JSON.stringify(by));
        // Frames from the go tap to the first tick (ms after the tap); long gaps listed (the screen did not change during them).
        const tickAt = sc?.firstTickAt ?? Infinity;
        const fr = (window.__frames || []).filter((t) => t >= goAt);
        const gaps = []; for (let i = 1; i < fr.length; i++) if (fr[i] - fr[i - 1] > 150) gaps.push(`${Math.round(fr[i - 1] - goAt)}+${Math.round(fr[i] - fr[i - 1])}`);
        const seen = (window.__seen || []).map((x) => { const [k, t] = x.split('@'); return Number(t) >= goAt - 5 ? `${k}@${Math.round(Number(t) - goAt)}` : null; }).filter(Boolean);
        for (const w of window.__linkWhat || []) console.log('LINKWHAT ' + w);
        // Fix 3c: when the taps and the 3D warm-up's blocks fell (ms from navigation), to see which tap a block held.
        const ms0 = (e) => `${Math.round(e.startTime)}+${Math.round(e.duration)}`;
        // Fix 3e: the long tasks between the title and the go tap (start+length, ms); a tap that lands in one waits for its end.
        { const t = window.__taps || []; const from = (window.__seen || []).find((x) => x.startsWith('steptitle')); const a = from ? Number(from.split('@')[1]) : 0;
          console.log(`WAKELONG ${(window.__longs || []).filter(([s, d]) => s + d > a && s < (t[2] ?? Infinity)).map(([s, d]) => `${s}+${d}`).join(' ')}`); }
        console.log(`WAKEAT taps ${(window.__taps || []).map((t) => Math.round(t)).join(' ')}; lines ${(window.__seen || []).filter((x) => /^step/.test(x)).join(' ')}; warm3d ${performance.getEntriesByName('warm3d mount').map(ms0).join(' ')} pieces ${performance.getEntriesByName('warm3d piece').map(ms0).join(' ')}`);
        console.log(`GOTAP first frame after the tap ${fr.length ? Math.round(fr[0] - goAt) : '-'} ms; screens ${seen.join(' ')}; frames over 150 ms (start+length, ms after the tap) ${gaps.slice(0, 12).join(' ')}`);
        return { linksBefore: links.filter((t) => t < goAt).length, linksAfter: links.filter((t) => t >= goAt).length, view3d: !!sc?.hd2d, times: sc?.hd2dTimes ?? null, warm: window.__ember?.warm3d?.() ?? null, firstDelve: !!sc?.world?.firstDelve, dungeon: sc?.world?.dungeonId };
      }).catch(() => ({}));
      if (!at.play) { failed = true; console.log(`${way} run ${run}: NEVER REACHED PLAY ${JSON.stringify(at)}`); await ctx.close(); continue; }
      if (split) { at.phone = split.phone; at.titlePhone = split.phaseMs.title; }
      kept.push(at);
      const c = topCosts(profile);
      if (process.env.PROFILE) fs.writeFileSync(`${process.env.PROFILE}-${way}-${run}.cpuprofile`, JSON.stringify(profile));
      console.log(`${way} run ${run}: title ${s(at.title)}, taps done ${s(at.go)}, first tick ${s(at.tick)}, hero moves ${s(at.play)}` +
        ` | taps ${s(at.go - at.title)}, 3D file + run set up ${s(at.scene - at.go)}, scene to first tick ${s(at.tick - at.scene)}, first tick to moving ${s(at.play - at.tick)}${info.times ? ` (3D build ${info.times.mount} ms, first frame ${info.times.firstFrame} ms)` : ''}` +
        `${info.warm ? ` (warmed behind the title: build ${info.warm.mount} ms, then ${info.warm.pieces?.length ?? 1} pieces in ${info.warm.prepare} ms, longest ${info.warm.frame} ms)` : ' (no warm-up before Delve)'}` +
        ` | taps waited ${at.tapWaits.map((x) => x + ' ms').join(', ')}; programs linked before the last tap ${info.linksBefore}, after ${info.linksAfter}` +
        ` | 3D ${info.view3d}, opening ${info.firstDelve} ${info.dungeon}`);
      if (split) console.log(`  split (trace, ${s(split.total)} from navigation): PHONE PART ${s(split.phone)} = JS ${s(split.js)} (by profiler: textures ${s(split.textures)}, 3D view ${s(split.view3d)}, game ${s(split.game)}, GC ${s(split.gc)})` +
        ` + parsing ${s(split.parse)} + page style/layout/paint ${s(split.page)} + idle ${s(split.idle)}; GPU WAITS ${s(split.gpu)} (shader compile/link, texture uploads, read-backs; what SwiftShader inflates)`);
      if (split) console.log(`  phone part by phase: ${split.phases.join('; ')}`);
      if (perFrame) console.log(`  last phase per frame: ${perFrame.frames} frames from the first game frame to moving, phone part ${Math.round(perFrame.per)} ms a frame; the stick down at tick ${perFrame.downTick}, the hero moved at tick ${perFrame.movedTick} (${perFrame.ticks} ticks = ${perFrame.need} frames at 60 Hz): ${s(perFrame.phone)} on a phone (measured ${s(perFrame.measured)})`);
      else if (split) console.log('  last phase per frame: not counted (no frame record)');
      if (split) console.log(`  phone part's top JS (profiler, outside GPU waits): ${split.topJs.join('; ')}\n  phone part's top page work (trace): ${split.topPage.join('; ')}`);
      if (split) console.log(`  textures before play: ${split.texCount} drawn, ${s(split.texWall)} on the main thread + ${s(split.texGpu)} GPU waits`);
      else console.log('  split: no trace window (play mark missing)');
      console.log(`  main thread by script: ${c.scripts.join('; ')}`);
      console.log(`  main thread by function: ${c.fns.join('; ')}`);
      await ctx.close();
      if (k === turns.length - 1 && BUILDS.length > 1 && turns.length === RUNS * BUILDS.length && against(res[way], older).ratio > SLOWER) {
        console.log(`coldstart ${way}: over the old build's bar after ${RUNS} rounds, playing ${RUNS} more`);
        addRounds();
      }
    }
    if (BUILDS.length > 1) {
      const a = against(res[way], older);
      if (!a.n) { failed = true; console.log(`FAIL coldstart ${way}: no load to compare with the old build`); continue; }
      const slow = a.ratio > SLOWER;
      if (slow) failed = true;
      console.log(`${slow ? 'FAIL ' : ''}coldstart ${way}: AGAINST OLD BUILD PHONE WAIT ${(a.main / 1000).toFixed(2)} s, old ${(a.old / 1000).toFixed(2)} s: ${pct(a.ratio)} (medians of ${a.n} loads each, limit ${pct(SLOWER)})`);
      const ph = [med(res[way].map((x) => x.phone ?? 0)), med(older.map((x) => x.phone ?? 0))];
      console.log(`coldstart ${way}: not judged: title to moving, no GPU waits ${(ph[0] / 1000).toFixed(2)} s, old ${(ph[1] / 1000).toFixed(2)} s: ${pct(ph[0] / ph[1])}`);
    }
  }
  for (const way of WAYS) {
    const r = res[way]; if (!r.length) continue;
    const m = (k) => med(r.map((x) => x[k]));
    const play = m('play');
    const verdict = way === 'app' ? (play <= GATE_MS ? 'PASS' : 'FAIL') : (play <= WEB_TARGET_MS ? 'under target' : 'over target');
    if (way === 'app' && play > GATE_MS && !NUMBER) failed = true;
    console.log(`coldstart ${way}: TITLE TO PLAY ${s(play)} median of ${r.length} (title ${s(m('title'))}, first tick ${s(m('tick'))}); ${NUMBER ? 'number only' : `${way === 'app' ? `gate ${s(GATE_MS)}` : `target ${s(WEB_TARGET_MS)}, not a gate`}: ${verdict}`}`);
    const ph = r.filter((x) => x.phone != null).map((x) => x.phone);
    if (ph.length) console.log(`coldstart ${way}: PHONE PART ${s(med(ph))} median of ${ph.length} (title to play minus GPU waits)${way === 'app' && !NUMBER ? `; phone gate ${s(PHONE_GATE_MS)}: ${med(ph) <= PHONE_GATE_MS ? 'PASS' : 'FAIL'}` : ''}`);
    // The reading the tool did on the wake screen (title, two Hearthkeeper lines), not the game's time.
    const read = 3 * TAP_MS;
    if (ph.length) console.log(`coldstart ${way}: phone wait as measured ${s(med(ph) - read)} median of ${ph.length} (phone part minus ${s(read)} of reading; its last phase scales with the software GPU's frames)`);
    // Fix 3d: the gate's number, with the last phase counted in frames (see movingPerFrame).
    const pw = r.filter((x) => x.phone != null && x.movingPhone != null).map((x) => x.phone - read - x.movingMeasured + x.movingPhone);
    if (pw.length) console.log(`coldstart ${way}: phone wait from navigation ${s(med(pw))} median of ${pw.length} (phone part minus ${s(read)} of reading, last phase per frame; the title's own load inside it)`);
    // Batch 13 step 1, design call: the wait gate counts from the title's first frame. The title has its own gate (the
    // whole title-to-play time above), so its load is not counted twice; a tap-through player is held to the same 3.5 s.
    const pt = r.map(waitOf).filter((x) => x != null);
    if (pt.length) console.log(`coldstart ${way}: PHONE WAIT ${s(med(pt))} median of ${pt.length} (from the title's first frame, ${s(med(r.filter((x) => x.titlePhone != null).map((x) => x.titlePhone)))} of title load left out; reading and last phase as above)${way === 'app' && !NUMBER ? `; wait gate ${s(PHONE_WAIT_GATE_MS)}: ${med(pt) <= PHONE_WAIT_GATE_MS ? 'PASS' : 'FAIL'}` : ''}`);
  }
  await browser.close(); srv.close();
  process.exitCode = failed ? 1 : 0;
})();
