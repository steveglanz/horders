// Batch 16 step 5zzzzzr (5zzzzzq panel, 25 Dec 2026: over eight panels 19 of 48 testers lost most Clarity to things drawn
// over their hero): how many things stand in your hero's own space while a fight is on, and how much of the figure they hide,
// in the real build, in 3D. Rooms (PART=map) and boss arenas (PART=boss), by place, 320x568 with Large text and 430x932.
// The testers' own hands (tools/playdriver.cjs fightHands, casual) play it. The game is stepped by hand, 1/30 s a frame, so one
// seed plays the same fight on any build that changes only drawing (`end` is where it ended: equal ends, equal fights), and
// two builds' pictures of one moment can be laid side by side (SNAP=<json of tag -> [seconds]> takes those moments).
// Every quarter second of fight, the space is your figure's box and GROW of its height round it. In it are counted:
//   words (a hit's name, a call, a sign)  numbers (damage, heals)  names and bars (foes', friends')  bodies (a foe painted on 8%
//   or more of the space)  page (a banner or a pop of the page)
// Left out: the marks on the floor and the red ring at your feet (danger comes first), your own arrow and line.
//   things  the average number   crowd  share of the time with 3 or more
//   over    share of your figure's box the overlay paints on   body  share with a foe painted behind it (`half`: time over half)
//   hid     share of your drawn figure the 3D view paints over (foes' red edges, the red ring, swings), looked at every 2 s
//   nums    damage numbers and heals up anywhere on the screen, so a rule that simply hides them shows here
//   npm run build && node tools/heroalone5zzzzzr.cjs [outDir]
//   (DIST=<dir> SIZES= PLACES= PART=map,boss SEEDS=1 CLS=emberwright SEC=30 (seconds of fight a run) JOBS=4 MAX=<most `things`>;
//    writes <outDir>/alone.json and each run's most crowded picture)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { fightHands, parseOrders } = require('./playdriver.cjs');
const out = path.resolve(process.argv[2] || '/tmp/heroalone5zzzzzr'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const list = (k, d) => (process.env[k] || d).split(',');
const TIER = { kiln: 3, foundry: 4, glarewell: 7, coldmarrow: 10, wrackline: 13, hammerdeep: 5, pressworks: 12, ashvents: 9, crucible: 8, hoard: 9, smeltery: 10, flue: 11 };
const BOSS = { kiln: 'kilnMother', foundry: 'maelra', glarewell: 'lensmother', coldmarrow: 'nhevra', wrackline: 'hessa', hammerdeep: 'ondrel', ashvents: 'ysmeret', pressworks: 'oskel', crucible: 'grandmotherSlag', hoard: 'vorhulm', smeltery: 'colossus', flue: 'regent' };
const PARTY = ['hammerdeep', 'ashvents', 'pressworks', 'crucible', 'hoard', 'smeltery', 'flue'];
const NAME = { bulwark: 'Bulwark', lumen: 'Lumen', emberwright: 'Emberwright', duskblade: 'Cutwick' };
const mates = (cls) => Object.keys(NAME).filter((c) => c !== cls).slice(0, 3).map((c) => ({ cls: c, name: `${NAME[c]} (bot)` }));
const SIZES = list('SIZES', '320x568,430x932'), PLACES = list('PLACES', 'kiln,foundry,glarewell,coldmarrow,wrackline'), PARTS = list('PART', 'map,boss');
const SEEDS = list('SEEDS', '1').map(Number), CLASSES = list('CLS', 'emberwright');
const SEC = +(process.env.SEC || 30), MAX = process.env.MAX ? +process.env.MAX : Infinity, SNAP = process.env.SNAP ? JSON.parse(fs.readFileSync(process.env.SNAP, 'utf8')) : null;
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

/** In the page: plays up to `sec` seconds of fights, a thirtieth at a time, and books each look. */
const PLAY = async ([src, o, sec, snaps]) => {
  const s = window.__ember.scene(), w = s.world, v = s.hd2d, hands = (0, eval)(`(${src})`), st = {}, GROW = 0.35, NX = 16, NY = 24, STEP = 1000 / 30;
  let seedR = 7; Math.random = () => ((seedR = (seedR * 16807) % 2147483647) - 1) / 2147483646; // (numbers drift aside by it)
  s.readInput = () => { st.stop = ''; const i = hands(w, o, st); st.stop = ''; if (i.cast !== undefined) s.cast(i.cast); else if (i.roll) s.cast(4); return { x: i.x, y: i.y, steer: true }; };
  s.autoPick = true; s.game.loop.sleep();

  const P = CanvasRenderingContext2D.prototype, ft = P.fillText, fr = P.fillRect; let log = false, drawn = [];
  const over = (c) => c.canvas === s.edgeCanvas;
  P.fillText = function (t, x, y, ...a) { if (log && over(this)) { const tw = this.measureText(t).width, h = parseFloat(/([\d.]+)px/.exec(this.font)?.[1] ?? 12), b = this.textBaseline === 'bottom' ? y : this.textBaseline === 'top' ? y + h : y + h / 2; drawn.push({ k: /^\+?\d+$/.test(t) ? 'numbers' : /[!]/.test(t) || this.textBaseline !== 'bottom' ? 'words' : 'names', t, a: this.globalAlpha, l: x - tw / 2, r: x + tw / 2, t0: b - h * 0.85, b: b - h * 0.1 }); } return ft.call(this, t, x, y, ...a); };
  P.fillRect = function (x, y, ww, h) { if (log && over(this) && this.fillStyle === '#000000' && h < 14 && ww < 200) drawn.push({ k: 'bars', a: 1, l: x, r: x + ww, t0: y, b: y + h }); return fr.call(this, x, y, ww, h); };
  const draw3d = v.frame.bind(v); let full = false; v.frame = (dt) => { draw3d(dt, full); v.inspect().camera.updateMatrixWorld(); };
  // How much of your drawn figure 3D paints over (foes' red edges, the red ring, swings): the same frame with your sprite and
  // without it differs wherever you can be seen; the same again with nothing else drawn (a layer of its own) is the whole of you.
  const canvas3d = [...s.game.canvas.parentElement.querySelectorAll('canvas')].reverse().find((c) => c !== s.game.canvas && c !== s.edgeCanvas && c.width > 100);
  const eye = document.createElement('canvas'), eg = eye.getContext('2d', { willReadFrequently: true });
  const shown = (px) => {
    const h = v.inspect().hero, cam = v.inspect().camera, sc = v.inspect().scene, D = canvas3d.width / canvas3d.getBoundingClientRect().width; if (!h) return null;
    const x0 = Math.round((px.l - 14) * D), y0 = Math.round((px.t - 14) * D), W = eye.width = Math.round((px.w + 28) * D), H = eye.height = Math.round((px.h + 28) * D);
    const take = (on) => { const m = h.layers.mask; if (!on) h.layers.mask = 0; draw3d(0, true); eg.clearRect(0, 0, W, H); eg.drawImage(canvas3d, -x0, -y0); h.layers.mask = m; return eg.getImageData(0, 0, W, H).data; };
    const both = (least) => { const a = take(false), b = take(true), o = new Uint8Array(W * H); for (let i = 0; i < o.length; i++) if (Math.abs(a[i * 4] - b[i * 4]) + Math.abs(a[i * 4 + 1] - b[i * 4 + 1]) + Math.abs(a[i * 4 + 2] - b[i * 4 + 2]) > least) o[i] = 1; return o; };
    const seen = both(15), was = cam.layers.mask;
    const lights = []; sc.traverse((q) => { if (q.isLight) { lights.push([q, q.layers.mask]); q.layers.enable(5); } });
    h.layers.enable(5); cam.layers.set(5); const all = both(120); cam.layers.mask = was; h.layers.disable(5); for (const [q, m] of lights) q.layers.mask = m;
    let n = 0, hid = 0; for (let i = 0; i < all.length; i++) if (all[i]) { n++; if (!seen[i]) hid++; }
    return n > 20 ? hid / n : null;
  };
  let hidN = 0, hidS = 0, hidAt = 0;
  const masks = {}, maskOf = (c, key, f) => (masks[`${key}:${f}`] ??= (() => { const a = key && c.art(key, f); if (!a) return null; const k = document.createElement('canvas'); k.width = a.width; k.height = a.height; const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(a, 0, 0); return { w: a.width, h: a.height, d: g.getImageData(0, 0, a.width, a.height).data }; })());
  const KINDS = ['words', 'numbers', 'names', 'bars', 'bodies', 'page'], sum = Object.fromEntries(KINDS.map((k) => [k, 0])), said = {}, trail = [];
  let clock = performance.now(), total = 0, look = 0, n = 0, crowd = 0, ov = 0, body = 0, half = 0, worst = 0, last = w.time, calls = 0, allNums = 0;
  const wall = performance.now(), due = snaps ? [...snaps] : null, shots = [];
  const shoot = async (tag) => { full = true; s.warp = 0; w.player.hp = w.player.maxHp * 0.7; const a = s.acc; s.game.step((clock += 0.001), 0.001); s.acc = a; full = false; s.warp = 1; calls = Math.max(calls, v.stats().calls); await window.__snap(tag); };
  for (let i = 0; total < sec && (w.state === 'running' || w.state === 'draft') && performance.now() - wall < 100000; i++) {
    const fight = w.phase === 'fight'; s.autopilot = !fight; s.warp = fight ? 1 : 8;
    w.player.hp = w.player.maxHp * 5; // (hits land and are named, and nobody falls)
    drawn = []; log = fight; s.game.step((clock += STEP), STEP); log = false;
    if (i % 30 === 0) await new Promise((r) => setTimeout(r, 0));
    const dt = w.time - last; last = w.time;
    if (!fight || w.phase !== 'fight') continue;
    total += dt; look += dt; if (look < 0.25) continue; look = 0;
    const c = v.inspect().cover, me = c.me; if (!me) continue;
    const f = v.project(s.player.x, s.player.y), k = (v.heroPx() * 0.85) / me.h, fw = me.w * k, fh = me.h * k, px = { l: f.x - fw / 2, t: f.y - fh }, g = GROW * fh;
    allNums += drawn.filter((q) => q.k === 'numbers' && q.a > 0.35).length;
    const near = (q) => q.l < px.l + fw + g && q.r > px.l - g && q.t0 < px.t + fh + g && q.b > px.t - g;
    const here = Object.fromEntries(KINDS.map((q) => [q, 0]));
    for (const q of drawn) if (q.a > 0.35 && near(q)) { here[q.k]++; if (q.t) said[q.k === 'numbers' ? '#' : q.t] = (said[q.k === 'numbers' ? '#' : q.t] ?? 0) + 1; }
    const grid = new Uint8Array(NX * NY);
    for (const { i: slot, box: q, flip, key, fr: fx } of c.foes) {
      const m = maskOf(c, key, fx); if (!m || !w.enemies[slot]?.alive) continue; let hit = 0;
      for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
        const at = (X, Y) => { let a = (X - (q.x - q.w / 2)) / q.w; const b = (Y - (q.y - q.h / 2)) / q.h; if (a < 0 || a >= 1 || b < 0 || b >= 1) return false; if (flip) a = 1 - a; return m.d[(Math.floor(b * m.h) * m.w + Math.min(m.w - 1, Math.floor(a * m.w))) * 4 + 3] > 127; };
        const ux = (x + 0.5) / NX - 0.5, uy = (y + 0.5) / NY - 0.5;
        if (at(me.x + ux * me.w, me.y + uy * me.h)) grid[y * NX + x] = 1;
        if (at(me.x + ux * (me.w + 2 * GROW * me.h), me.y + uy * me.h * (1 + 2 * GROW))) hit++;
      }
      if (hit > 0.08 * NX * NY) here.bodies++;
    }
    const R = s.game.canvas.getBoundingClientRect();
    for (const id of ['banner', 'pop']) { const e = document.getElementById(id), r = e && !e.hidden && e.getBoundingClientRect(); if (r && r.height && getComputedStyle(e).opacity > 0.3 && near({ l: r.left - R.left, r: r.right - R.left, t0: r.top - R.top, b: r.bottom - R.top })) here.page++; }
    // What the overlay really painted on the figure's box.
    const cv = s.edgeCanvas, D = cv.width / R.width, bx = Math.round(px.l * D), by = Math.round(px.t * D), bw = Math.max(1, Math.round(fw * D)), bh = Math.max(1, Math.round(fh * D));
    const d = cv.getContext('2d').getImageData(bx, by, bw, bh).data; let p = 0; for (let j = 3; j < d.length; j += 4) if (d[j] > 90) p++;
    const things = KINDS.reduce((a, q) => a + here[q], 0), b = grid.reduce((a, q) => a + q, 0) / grid.length, o1 = p / (bw * bh);
    n++; for (const q of KINDS) sum[q] += here[q]; if (things >= 3) crowd++; ov += o1; body += b; if (b > 0.5) half++;
    if (!due && total >= hidAt) { hidAt = total + 2; const q = shown({ ...px, w: fw, h: fh }); if (q !== null) { hidN++; hidS += q; } }
    trail.push([+total.toFixed(2), things, +b.toFixed(2), +o1.toFixed(2)]);
    const hero = { x: Math.round(f.x), y: Math.round(f.y - fh / 2), w: Math.round(fw), h: Math.round(fh) };
    if (due) { if (due.length && total >= due[0]) { const at = due.shift(); shots.push({ at, hero, things }); await shoot(`t${at}`); if (!due.length) break; } } else if (things + b * 3 > worst + 0.5 && total > 3) { worst = things + b * 3; shots[0] = { at: +total.toFixed(2), hero, things }; await shoot(''); }
  }
  const a = (x) => +(x / (n || 1)).toFixed(2), pc = (x) => +((100 * x) / (n || 1)).toFixed(1);
  const things = KINDS.reduce((q, k) => q + sum[k], 0);
  return { sec: +total.toFixed(1), n, things: a(things), crowd: pc(crowd), over: pc(ov), body: pc(body), half: pc(half), nums: a(allNums), hid: +((100 * hidS) / (hidN || 1)).toFixed(1), by: Object.fromEntries(KINDS.map((k) => [k, a(sum[k])])), said: Object.entries(said).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([k, q]) => `${k} ${pc(q)}`), end: `${w.tick}:${Math.round(w.player.x)},${Math.round(w.player.y)}:${w.kills}`, calls, shots, trail };
};

async function one(b, { place, size, seed, cls, part }) {
  const [W, H] = size.split('x').map(Number), tag = `${place}-${part}-${cls}-${size}-s${seed}`;
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +(process.env.DPR || 1), isMobile: true, hasTouch: true });
  try {
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    await ctx.addInitScript(([h, large]) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full', ...(large ? { text: 'large' } : {}) })); }, [fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8'), W < 400]);
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.exposeFunction('__snap', (t) => page.screenshot({ path: path.join(out, `${tag}${t ? `-${t}` : ''}.png`) }).then(() => true));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=1&god=1`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => { const s = window.__ember.scene(), w = s?.world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w?.tick > 2 && !!s.hd2d; }, null, { timeout: 120000, polling: 100 });
    await page.evaluate(([cls, dungeon, tier, seed, boss, party]) => {
      const s = window.__ember.scene(); window.__old = s.world; s.warp = 1;
      s.scene.restart({ opts: { seed, cls, dungeon, tier, heroLevel: 8, unlockLevel: 12, runsDone: 30, halls: !boss, ...(boss ? { route: [boss] } : {}), ...(party ? { party, partySize: 1 + party.length, fillBots: party.length } : {}) }, hud: s.hud, onEnd: () => {} });
    }, [cls, place, TIER[place], seed, part === 'boss' ? BOSS[place] : null, PARTY.includes(place) ? mates(cls) : null]);
    // Held at the opening Spark pick (tick 0-1) until the 3D view is up, so every run starts on the same tick.
    await page.waitForFunction(() => { const s = window.__ember.scene(), w = s?.world; if (!w || w === window.__old || !s.hd2d) return false; s.warp = 0; return true; }, null, { timeout: 60000, polling: 'raf' });
    const r = await page.evaluate(PLAY, [fightHands.toString(), { ...parseOrders([], cls), hp: 0, stops: 'low' }, SEC, SNAP ? SNAP[tag] ?? [] : null]);
    return { tag, place, size, seed, cls, part, ...r, errs };
  } finally { await ctx.close(); }
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const jobs = SIZES.flatMap((size) => SEEDS.flatMap((seed) => CLASSES.flatMap((cls) => PARTS.flatMap((part) => PLACES.map((place) => ({ place, size, seed, cls, part })))))).filter((j) => !SNAP || SNAP[`${j.place}-${j.part}-${j.cls}-${j.size}-s${j.seed}`]), all = [];
  let bad = 0;
  const worker = async () => { for (let j; (j = jobs.shift());) await one(b, j).then((r) => { all.push(r); console.log(`${r.size} ${r.part} ${r.place} ${r.cls} s${r.seed}: things ${r.things} crowd ${r.crowd}% over ${r.over}% body ${r.body}% half ${r.half}% hid ${r.hid}% nums ${r.nums} ${JSON.stringify(r.by)} [${r.said.join(', ')}] (${r.sec} s, end ${r.end}, draws ${r.calls})`); if (r.errs.length || (!SNAP && r.n < 20)) { bad++; console.log(`FAIL ${r.tag}: ${r.n} looks, page errors ${r.errs.join('; ')}`); } }, (e) => { bad++; console.log(`FAIL ${j.place} ${j.size} ${j.part}: ${e.message}`); }); };
  await Promise.all(Array.from({ length: +(process.env.JOBS || 4) }, worker));
  await b.close(); srv.close();
  fs.writeFileSync(path.join(out, 'alone.json'), JSON.stringify(all));
  if (!SNAP) for (const size of SIZES) for (const part of PARTS) {
    const q = all.filter((r) => r.size === size && r.part === part), t = q.reduce((a, r) => a + r.n, 0), avg = (f) => q.reduce((a, r) => a + f(r) * r.n, 0) / t;
    if (!t) continue;
    const m = avg((r) => r.things), ok = m <= MAX; if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${size} ${part}: ${m.toFixed(2)} things in your space, 3 or more ${avg((r) => r.crowd).toFixed(1)}% of the time (${Object.keys(q[0].by).map((k) => `${k} ${avg((r) => r.by[k]).toFixed(2)}`).join(', ')}); painted on you ${avg((r) => r.over).toFixed(1)}%, a foe behind you ${avg((r) => r.body).toFixed(1)}% (over half: ${avg((r) => r.half).toFixed(1)}% of the time), 3D paints over ${avg((r) => r.hid).toFixed(1)}% of your figure; damage numbers and heals up anywhere ${avg((r) => r.nums).toFixed(2)}${MAX < Infinity ? `, at most ${MAX}` : ''}`);
  }
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
