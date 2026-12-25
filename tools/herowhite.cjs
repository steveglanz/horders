// 25 Dec 2026 (all six picture testers of 5zzzzzr: a white glare washes the hero out in the Glarewell): how often your own
// figure turns to a pale blot while a fight is on, over what the player sees (the 3D view, the Glare's screen-wide wash, the labels).
// Two things did it: the Emberwright's second hit frame, a plain white cut-out in the free pack (every place, every hit), and
// the Glare's wash, which lay over the hero like over the room. Same hands and same hand-stepped game as heroalone5zzzzzr.cjs,
// so one seed plays the same fight on any build that changes only drawing (`end` is where it ended).
// Looked at: each frame (1/30 s) for 0.3 s after a hit, and while the wash is up; plus once a second for the plain look.
//   blot    share of fight time with over 35% of your figure pale, light and nearly colourless (plain look: about 10%)
//   detail  how much light and dark is left in the figure (spread of brightness, 0-255): plain look, after a hit, in the wash
//   npm run build && node tools/herowhite.cjs [outDir]
//   (DIST=<dir> SIZES= PLACES= PART=map,boss SEEDS=1 CLS=emberwright SEC=25 JOBS=4 MAX=<most blot, %>; keeps each run's palest look)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { fightHands, parseOrders } = require('./playdriver.cjs');
const out = path.resolve(process.argv[2] || '/tmp/herowhite'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const list = (k, d) => (process.env[k] || d).split(',');
const TIER = { kiln: 3, foundry: 4, glarewell: 7, coldmarrow: 10, wrackline: 13, hammerdeep: 5, pressworks: 12, ashvents: 9, crucible: 8, hoard: 9, smeltery: 10, flue: 11 };
const BOSS = { kiln: 'kilnMother', foundry: 'maelra', glarewell: 'lensmother', coldmarrow: 'nhevra', wrackline: 'hessa', hammerdeep: 'ondrel', ashvents: 'ysmeret', pressworks: 'oskel', crucible: 'grandmotherSlag', hoard: 'vorhulm', smeltery: 'colossus', flue: 'regent' };
const PARTY = ['hammerdeep', 'ashvents', 'pressworks', 'crucible', 'hoard', 'smeltery', 'flue'];
const NAME = { bulwark: 'Bulwark', lumen: 'Lumen', emberwright: 'Emberwright', duskblade: 'Cutwick' };
const mates = (cls) => Object.keys(NAME).filter((c) => c !== cls).slice(0, 3).map((c) => ({ cls: c, name: `${NAME[c]} (bot)` }));
const SIZES = list('SIZES', '320x568,430x932'), PLACES = list('PLACES', 'glarewell'), PARTS = list('PART', 'map,boss');
const SEEDS = list('SEEDS', '1').map(Number), CLASSES = list('CLS', 'emberwright');
const SEC = +(process.env.SEC || 25), MAX = +(process.env.MAX || 0.5);
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

/** In the page: plays `sec` seconds of fights, a thirtieth at a time, and looks at the figure whenever a hit or a Glare lands. */
const PLAY = async ([src, o, sec]) => {
  const s = window.__ember.scene(), w = s.world, v = s.hd2d, hands = (0, eval)(`(${src})`), st = {}, STEP = 1000 / 30, wash = document.getElementById('flashFx');
  let seedR = 7; Math.random = () => ((seedR = (seedR * 16807) % 2147483647) - 1) / 2147483646;
  s.readInput = () => { st.stop = ''; const i = hands(w, o, st); st.stop = ''; if (i.cast !== undefined) s.cast(i.cast); else if (i.roll) s.cast(4); return { x: i.x, y: i.y, steer: true }; };
  s.autoPick = true; s.game.loop.sleep();
  const draw3d = v.frame.bind(v); let full = false; v.frame = (dt) => { draw3d(dt, full); v.inspect().camera.updateMatrixWorld(); };
  const canvas3d = [...s.game.canvas.parentElement.querySelectorAll('canvas')].reverse().find((c) => c !== s.game.canvas && c !== s.edgeCanvas && c.width > 100);
  const eye = document.createElement('canvas'), eg = eye.getContext('2d', { willReadFrequently: true });
  const cx = (e, k) => parseFloat(e.style.getPropertyValue(k)), lum = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  /** What the player sees now over your figure's pixels (those that change when your sprite is left out of the 3D picture). */
  const look = () => {
    const h = v.inspect().hero, me = v.inspect().cover.me; if (!h || !me) return null;
    const R = canvas3d.getBoundingClientRect(), D = canvas3d.width / R.width, E = s.edgeCanvas.width / R.width, f = v.project(s.player.x, s.player.y), k = (v.heroPx() * 0.85) / me.h, fw = me.w * k, fh = me.h * k;
    const cw = Math.round(fw + 40), ch = Math.round(fh + 24), x0 = Math.round(f.x - cw / 2), y0 = Math.round(f.y - fh - 14);
    eye.width = cw; eye.height = ch;
    const take = (on) => { const m = h.layers.mask; if (!on) h.layers.mask = 0; draw3d(0, true); eg.clearRect(0, 0, cw, ch); eg.drawImage(canvas3d, x0 * D, y0 * D, cw * D, ch * D, 0, 0, cw, ch); h.layers.mask = m; return eg.getImageData(0, 0, cw, ch).data; };
    const a = take(false), b = take(true), up = +wash.style.opacity || 0;
    // (a page screenshot of each look took most of a second; the wash is laid on here as the page lays it)
    if (up) {
      const hole = +wash.style.getPropertyValue('--r').replace('px', '') || 0; eg.fillStyle = '#fff0c0';
      if (hole) { const g = eg.createRadialGradient(cx(wash, '--x') - x0, cx(wash, '--y') - y0, hole, cx(wash, '--x') - x0, cx(wash, '--y') - y0, hole * 2); g.addColorStop(0, 'rgba(255,240,192,0)'); g.addColorStop(1, 'rgba(255,240,192,1)'); eg.fillStyle = g; }
      eg.globalAlpha = up; eg.fillRect(0, 0, cw, ch); eg.globalAlpha = 1;
    }
    eg.drawImage(s.edgeCanvas, x0 * E, y0 * E, cw * E, ch * E, 0, 0, cw, ch);
    const d = eg.getImageData(0, 0, cw, ch).data;
    let n = 0, pale = 0, sum = 0, sq = 0;
    for (let i = 0; i < d.length; i += 4) {
      const c = (i / 4) % cw; if (c < 12 || c >= cw - 12 || Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) < 45) continue;
      const L = lum(d, i), hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]);
      n++; sum += L; sq += L * L; if (L > 185 && hi - lo < 75) pale++;
    }
    return n < 60 ? null : { pale: pale / n, detail: Math.sqrt(Math.max(0, sq / n - (sum / n) ** 2)) };
  };
  let clock = performance.now(), total = 0, last = w.time, hurt = 0, hitT = -9, blot = 0, hits = 0, washes = 0, washT = 0, was = 0, top = 0, next = 1, worst = 0, at = 0, turn = 0;
  const pales = { plain: [], hit: [], wash: [] }, seen = { plain: [], hit: [], wash: [] }, wall = performance.now();
  while (total < sec && (w.state === 'running' || w.state === 'draft') && performance.now() - wall < 100000) {
    if (++turn % 30 === 0) await new Promise((r) => setTimeout(r, 0));
    const fight = w.phase === 'fight'; s.autopilot = !fight; s.warp = fight ? 1 : 8; w.player.hp = w.player.maxHp * 5;
    s.game.step((clock += STEP), STEP);
    const dt = w.time - last; last = w.time; if (!fight || w.phase !== 'fight' || dt <= 0) continue;
    total += dt;
    const hf = w.player.hurtFlash; if (hf > 0 && !(hurt > 0)) { hits++; hitT = w.time; } hurt = hf;
    const up = +wash.style.opacity || 0; if (up > 0.02) { washT += dt; if (!(was > 0.02)) washes++; top = Math.max(top, up); } was = up;
    const kind = up > 0.02 ? 'wash' : w.time - hitT < 0.3 ? 'hit' : total >= next ? 'plain' : ''; if (!kind) continue;
    if (total >= next) next = total + 1;
    const q = look(); if (!q) continue;
    seen[kind].push(q.detail); pales[kind].push(q.pale * 100); if (q.pale > 0.35 && kind !== 'plain') blot += dt;
    if (q.pale > worst + 0.03) { worst = q.pale; at = +total.toFixed(2); full = true; await window.__keep('palest'); full = false; }
  }
  const avg = (l) => l.length ? +(l.reduce((a, b) => a + b, 0) / l.length).toFixed(1) : null, low = (l) => l.length ? +Math.min(...l).toFixed(1) : null;
  return { sec: +total.toFixed(1), hits, washes, washT: +washT.toFixed(2), top: +top.toFixed(2), blot: +((100 * blot) / (total || 1)).toFixed(2), worst: +(100 * worst).toFixed(0), at,
    detail: Object.fromEntries(Object.entries(seen).map(([k, l]) => [k, [avg(l), low(l), l.length, avg(pales[k])]])), end: `${w.tick}:${Math.round(w.player.x)},${Math.round(w.player.y)}:${w.kills}` };
};

async function one(b, { place, size, seed, cls, part }) {
  const [W, H] = size.split('x').map(Number), tag = `${place}-${part}-${cls}-${size}-s${seed}`;
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +(process.env.DPR || 1), isMobile: true, hasTouch: true });
  try {
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    await ctx.addInitScript(([h, large]) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full', ...(large ? { text: 'large' } : {}) })); }, [fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8'), W < 400]);
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.exposeFunction('__keep', (t) => page.screenshot({ path: path.join(out, `${tag}-${t}.png`) }).then(() => true));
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
    const r = await page.evaluate(PLAY, [fightHands.toString(), { ...parseOrders([], cls), hp: 0, stops: 'low' }, SEC]);
    return { tag, place, size, seed, cls, part, ...r, errs };
  } finally { await ctx.close(); }
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const jobs = SIZES.flatMap((size) => SEEDS.flatMap((seed) => CLASSES.flatMap((cls) => PARTS.flatMap((part) => PLACES.map((place) => ({ place, size, seed, cls, part }))))));
  let bad = 0;
  const say = (d) => Object.entries(d).map(([k, [a, l, n, p]]) => n ? `${k} ${a} (least ${l}, ${p}% pale, ${n} looks)` : `${k} none`).join(', ');
  const worker = async () => { for (let j; (j = jobs.shift());) await one(b, j).then((r) => {
    const ok = r.blot <= MAX && !r.errs.length && r.sec > 5; if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${r.size} ${r.part} ${r.place} ${r.cls} s${r.seed}: a pale blot ${r.blot}% of the fight, palest look ${r.worst}% pale at ${r.at} s; detail ${say(r.detail)}; ${r.hits} hits, ${r.washes} washes ${r.washT} s up to ${r.top} (${r.sec} s, end ${r.end}) ${r.errs.join('; ')}`);
  }, (e) => { bad++; console.log(`FAIL ${j.place} ${j.size} ${j.part}: ${e.message}`); }); };
  await Promise.all(Array.from({ length: +(process.env.JOBS || 4) }, worker));
  await b.close(); srv.close(); console.log(bad ? `${bad} FAIL` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
