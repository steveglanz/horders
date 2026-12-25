// Batch 16 step 5zzzzzn (5zzzzzl panel, 25 Dec 2026: "half the screen is black when you fight at a room's edge"): how much
// of the picture lies past the walls while a fight is on, in the real build, in 3D.
// The rooms of a delve, or (PART=boss) its boss's arena: the testers' own hands (tools/playdriver.cjs fightHands, casual) play every fight, the
// autopilot walks between them. About every half second of a fight a grid of points over the picture is cast into the
// room: a point is past the walls when it meets neither a floor (room, corridor, arena) nor a far wall standing on one.
//   dark    share of fight time with over 40% of the picture past the walls (the roadmap row's line); mean: average share
//   hero    your hero's middle: share of fight time outside the clear band (under the top HUD or the action bar), or
//           within 24 px of a side
//   foes    of the foes within 340 (every class's reach), the share whose feet are off the picture
//   marks   of the red and gold marks you stand in or within 60 of, the share of their floor off the picture
//   boss    share of the fight, while the boss is within 340, with over a third of its body off the picture or under a bar
//           (your top bars, the foe frame, the action bar); far: share of the fight its middle is off the picture at any range
//   friends of your party standing within 340, the share off the picture or under a bar
//   sway    how fast your hero slides over the picture, px a second: what the camera's own moves add up to
// Group places and raids are played with three bots (PLACES=hammerdeep,ashvents,pressworks,crucible,hoard,smeltery,flue).
// Only the pictures it saves are drawn in 3D: every other frame places the camera and draws nothing, so a run is quick.
//   npm run build && node tools/fightview5zzzzzn.cjs [outDir]
//   (DIST=<dir> SIZES=430x932,320x568 PLACES=kiln,... SEEDS=1 CLS=emberwright PART=map,boss SEC=60 (seconds of fight a run) JOBS=4
//    MAX=<most `dark` allowed at any size, %>; writes <outDir>/view.json and each run's darkest picture; under a minute a run)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { fightHands, parseOrders } = require('./playdriver.cjs');
const out = path.resolve(process.argv[2] || '/tmp/fightview5zzzzzn'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const list = (k, d) => (process.env[k] || d).split(',');
const TIER = { kiln: 3, foundry: 4, glarewell: 7, coldmarrow: 10, wrackline: 13, hammerdeep: 5, pressworks: 12, ashvents: 9, crucible: 8, hoard: 9, smeltery: 10, flue: 11 };
const SIZES = list('SIZES', '430x932,320x568'), SEEDS = list('SEEDS', '1').map(Number), CLASSES = list('CLS', 'emberwright');
const PLACES = list('PLACES', 'kiln,foundry,glarewell,coldmarrow,wrackline');
/** Each place's boss, for PART=boss. */
const BOSS = { kiln: 'kilnMother', foundry: 'maelra', glarewell: 'lensmother', coldmarrow: 'nhevra', wrackline: 'hessa', hammerdeep: 'ondrel', ashvents: 'ysmeret', pressworks: 'oskel', crucible: 'grandmotherSlag', hoard: 'vorhulm', smeltery: 'colossus', flue: 'regent' }, PARTS = list('PART', 'map');
/** The places played as a party of four, and who comes with you. */
const PARTY = ['hammerdeep', 'ashvents', 'pressworks', 'crucible', 'hoard', 'smeltery', 'flue'];
const NAME = { bulwark: 'Bulwark', lumen: 'Lumen', emberwright: 'Emberwright', duskblade: 'Cutwick' };
const mates = (cls) => Object.keys(NAME).filter((c) => c !== cls).slice(0, 3).map((c) => ({ cls: c, name: `${NAME[c]} (bot)` }));
const SEC = +(process.env.SEC || 60), MAX = process.env.MAX ? +process.env.MAX : Infinity;
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

/** In the page: plays up to `sec` seconds of fights and books each look. */
const PLAY = async ([src, o, sec]) => {
  const s = window.__ember.scene(), w = s.world, v = s.hd2d, hands = (0, eval)(`(${src})`), st = {};
  const S = 1 / 70, FLOOR = 0.125, HALF = 80, NX = 18, NY = 32;
  s.readInput = () => { st.stop = ''; const i = hands(w, o, st); st.stop = ''; if (i.cast !== undefined) s.cast(i.cast); else if (i.roll) s.cast(4); return { x: i.x, y: i.y, steer: true }; };
  s.autoPick = true;
  const inLoop = (l, x, y) => { let c = false; for (let i = 0, j = l.length - 2; i < l.length; j = i, i += 2) if ((l[i + 1] > y) !== (l[j + 1] > y) && x < ((l[j] - l[i]) * (y - l[i + 1])) / (l[j + 1] - l[i + 1]) + l[i]) c = !c; return c; };
  const onFloor = (x, y) => {
    const m = w.hallsOn ? w.halls : null;
    if (!m) return Math.hypot(x, y) <= w.arenaR;
    return m.rooms.some((r) => Math.abs(x - r.x) <= r.r * 1.5 && Math.abs(y - r.y) <= r.r * 1.5 && (r.edge?.length ? inLoop(r.edge[0], x, y) : Math.hypot(x - r.x, y - r.y) <= r.r))
      || m.corridors.some((c) => { const x1 = c.ax ?? m.rooms[c.a].x, y1 = c.ay ?? m.rooms[c.a].y, x2 = c.bx ?? m.rooms[c.b].x, y2 = c.by ?? m.rooms[c.b].y, vx = x2 - x1, vy = y2 - y1, t = Math.max(0, Math.min(1, ((x - x1) * vx + (y - y1) * vy) / (vx * vx + vy * vy || 1))); return Math.hypot(x - x1 - vx * t, y - y1 - vy * t) <= HALF; });
  };
  const mul = (m, x, y, z) => { const q = 1 / (m[3] * x + m[7] * y + m[11] * z + m[15]); return [(m[0] * x + m[4] * y + m[8] * z + m[12]) * q, (m[1] * x + m[5] * y + m[9] * z + m[13]) * q, (m[2] * x + m[6] * y + m[10] * z + m[14]) * q]; };
  const past = () => {
    const c = v.inspect().camera, e = c.matrixWorld.elements; let n = 0;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const q = mul(c.projectionMatrixInverse.elements, ((i + 0.5) / NX) * 2 - 1, 1 - ((j + 0.5) / NY) * 2, 0.5), p = mul(e, ...q), d = [p[0] - e[12], p[1] - e[13], p[2] - e[14]];
      const at = (h) => { const t = (h - e[13]) / d[1]; return [(e[12] + d[0] * t) / S, (e[14] + d[2] * t) / S]; };
      if (d[1] >= -1e-6) { n++; continue; } // over the horizon
      // The floor, or a far wall this line meets on its way there (3 high; an arena's stands about 6 with what is built on it).
      if (![FLOOR, 1.5, 3, ...(w.hallsOn ? [] : [4.5, 6])].some((h) => onFloor(...at(h)))) n++;
    }
    return n / (NX * NY);
  };
  // The picture is only drawn for a snap; the camera's easing runs on fight time, not on how fast this machine is.
  const draw3d = v.frame.bind(v), render = s.render.bind(s); let drawn = false, at0 = w.time;
  v.frame = (dt) => { draw3d(dt, drawn); v.inspect().camera.updateMatrixWorld(); };
  s.render = (a, dt) => { const d = w.time - at0; at0 = w.time; render(a, Math.min(0.25, Math.max(0, d) || 0)); };
  let bossT = 0, bossFar = 0, sway = 0, was = null; const bossHid = [0, 0], friends = [0, 0];
  let clock = 0, total = 0, looked = -1, frames = 0, last = w.time, worst = 0, calls = 0; const sum = { dark: 0, mean: 0, hero: 0 }, foes = [0, 0], marks = [0, 0];
  const wall = performance.now(), run = (o2) => w.state === 'running' || w.state === 'draft';
  while (total < sec && run() && performance.now() - wall < 100000) {
    const fight = w.phase === 'fight';
    s.autopilot = !fight; if (!fight) s.warp = 14;
    await new Promise((r) => requestAnimationFrame(r)); // (the game's own frame ran before this one)
    const dt = w.time - last; last = w.time;
    if (!fight || w.phase !== 'fight' || !(dt > 0)) continue;
    s.warp = Math.max(1, Math.min(16, (s.warp * 0.07) / dt));
    const R = s.game.canvas.getBoundingClientRect(), me = v.project(w.player.x, w.player.y);
    if (me && was && dt < 0.3) sway += Math.hypot(me.x - was.x, me.y - was.y);
    was = me; clock += dt;
    if (clock - looked < 0.25) continue;
    const step = looked < 0 ? dt : Math.min(0.5, clock - looked); looked = clock;
    const share = past(); frames++; total += step;
    sum.mean += share * step; if (share > 0.4) sum.dark += step;
    const h = v.project(w.player.x, w.player.y), box = (id) => { const e = document.querySelector(id), r = e && !e.hidden && e.getBoundingClientRect(); return r && r.height ? r : null; };
    const bar = box('#actionbar'), row = box('#hud > .row');
    if (!h || h.x < 24 || h.x > R.width - 24 || (row && h.y < row.bottom - R.top) || h.y > (bar ? bar.top : R.bottom) - R.top - 20) sum.hero += step;
    const off = (x, y) => { const q = v.project(x, y); return !q || q.x < 0 || q.y < 0 || q.x > R.width || q.y > R.height; };
    // What the bars cover, in canvas px.
    const bars = ['#hud > .row', '#target', '#actionbar'].map(box).filter(Boolean).map((r) => ({ l: r.left - R.left, r: r.right - R.left, t: r.top - R.top, b: r.bottom - R.top }));
    const gone = (x, y) => x < 0 || y < 0 || x > R.width || y > R.height || bars.some((r) => x > r.l && x < r.r && y > r.t && y < r.b);
    const bi = w.enemies.findIndex((e) => e.alive && e.def.rank === 'boss'), b = w.enemies[bi];
    if (b) {
      bossT += step; if (off(b.x, b.y)) bossFar += step;
      if (Math.hypot(b.x - w.player.x, b.y - w.player.y) <= 340) {
        const rad = b.def.radius, l = v.project(b.x - rad * 1.35, b.y), r = v.project(b.x + rad * 1.35, b.y), f = v.project(b.x, b.y + rad * 0.6), h = v.foeHead(bi);
        if (l && r && f) { let hit = 0; const top = h ? h.y : f.y - (r.x - l.x); for (let i = 0.5; i < 12; i++) for (let j = 0.5; j < 12; j++) if (gone(l.x + ((r.x - l.x) * i) / 12, top + ((f.y - top) * j) / 12)) hit++; bossHid[1] += step; if (hit > 48) bossHid[0] += step; }
      }
    }
    for (let i = 1; i < w.heroes.length; i++) { const q = w.heroData(i).player; if (q.hp <= 0 || Math.hypot(q.x - w.player.x, q.y - w.player.y) > 340) continue; const c = v.project(q.x, q.y); friends[1]++; if (!c || gone(c.x, c.y - 12)) friends[0]++; }
    for (const e of w.enemies) if (e.alive && Math.hypot(e.x - w.player.x, e.y - w.player.y) <= 340) { foes[1]++; if (off(e.x, e.y)) foes[0]++; }
    for (const t of w.telegraphs) {
      if (!t.alive || Math.hypot(t.x - w.player.x, t.y - w.player.y) > t.r + 60) continue;
      for (let i = 0; i < 24; i++) { const a = t.shape === 'circle' ? i * 2.4 : t.angle + ((i % 5) / 4 - 0.5) * t.arc, q = t.r * Math.sqrt((i + 0.5) / 24), x = t.x + Math.cos(a) * q, y = t.y + Math.sin(a) * q; if (!onFloor(x, y)) continue; marks[1]++; if (off(x, y)) marks[0]++; }
    }
    if (share > worst + 0.03) { worst = share; const k = s.warp; s.warp = 0; drawn = true; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); drawn = false; calls = Math.max(calls, v.stats().calls); await window.__snap(); s.warp = k; last = w.time; }
  }
  s.warp = 0; delete s.readInput; delete s.render; v.frame = draw3d;
  const pct = (a, b) => +((100 * a) / (b || 1)).toFixed(1);
  return { total, frames, calls, worst: pct(worst, 1), dark: pct(sum.dark, total), mean: pct(sum.mean, total), hero: pct(sum.hero, total), foes: pct(...foes), marks: pct(...marks), boss: pct(...bossHid), far: pct(bossFar, bossT), friends: pct(...friends), sway: Math.round(sway / (clock || 1)), n: [foes[1], marks[1], bossHid[1], bossT, friends[1]], end: w.state };
};

async function one(b, { place, size, seed, cls, part }) {
  const [W, H] = size.split('x').map(Number), tag = `${place}-${part}-${cls}-${size}-s${seed}`;
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  try {
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    await ctx.addInitScript(([h, large]) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full', ...(large ? { text: 'large' } : {}) })); }, [fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8'), W < 400]);
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.exposeFunction('__snap', () => page.screenshot({ path: path.join(out, `${tag}.png`) }).then(() => true));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=1&god=1`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => { const s = window.__ember.scene(), w = s?.world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w?.tick > 2 && !!s.hd2d; }, null, { timeout: 120000, polling: 100 });
    await page.evaluate(([cls, dungeon, tier, seed, boss, party]) => {
      const s = window.__ember.scene(); window.__old = s.world; s.warp = 1;
      s.scene.restart({ opts: { seed, cls, dungeon, tier, heroLevel: 8, unlockLevel: 12, runsDone: 30, halls: !boss, ...(boss ? { route: [boss] } : {}), ...(party ? { party, partySize: 1 + party.length, fillBots: party.length } : {}), invulnerable: true }, hud: s.hud, onEnd: () => {} });
    }, [cls, place, TIER[place], seed, part === 'boss' ? BOSS[place] : null, PARTY.includes(place) ? mates(cls) : null]);
    await page.waitForFunction(() => { const s = window.__ember.scene(), w = s?.world; if (!w || w === window.__old || !s.hd2d) return false; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w.tick > 2; }, null, { timeout: 60000, polling: 30 });
    const r = await page.evaluate(PLAY, [fightHands.toString(), { ...parseOrders([], cls), hp: 0, stops: 'low' }, SEC]);
    return { place, size, seed, cls, part, ...r, errs };
  } finally { await ctx.close(); }
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const jobs = SIZES.flatMap((size) => SEEDS.flatMap((seed) => CLASSES.flatMap((cls) => PARTS.flatMap((part) => PLACES.map((place) => ({ place, size, seed, cls, part })))))), all = [];
  let bad = 0;
  const say = (r) => `dark ${r.dark}% mean ${r.mean}%, worst ${r.worst}%; hero out ${r.hero}%, foes off ${r.foes}%, marks off ${r.marks}%, boss hid ${r.boss}% far ${r.far}%, friends hid ${r.friends}%, sway ${r.sway}`;
  const worker = async () => { for (let j; (j = jobs.shift());) await one(b, j).then((r) => { all.push(r); console.log(`${r.size} ${r.place} ${r.part} ${r.cls} s${r.seed}: ${say(r)} (${Math.round(r.total)} s, ${r.frames} looks, draws ${r.calls}, ${r.end})`); if (r.errs.length || r.frames < 40) { bad++; console.log(`FAIL ${r.place}: ${r.frames} looks, page errors ${r.errs.join('; ')}`); } }, (e) => { bad++; console.log(`FAIL ${j.place} ${j.size}: ${e.message}`); }); };
  await Promise.all(Array.from({ length: +(process.env.JOBS || 4) }, worker));
  await b.close(); srv.close();
  fs.writeFileSync(path.join(out, 'view.json'), JSON.stringify(all, null, 1));
  for (const size of SIZES) for (const part of PARTS) {
    const q = all.filter((r) => r.size === size && r.part === part); if (!q.length) continue;
    const avg = (k, by = 'total') => +(q.reduce((a, r) => a + r[k] * r[by], 0) / (q.reduce((a, r) => a + r[by], 0) || 1)).toFixed(1), ok = avg('dark') <= MAX; if (!ok) bad++;
    const n = (k, i) => +(q.reduce((a, r) => a + r[k] * r.n[i], 0) / (q.reduce((a, r) => a + r.n[i], 0) || 1)).toFixed(1);
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${size} ${part}, ${q.length} runs: ${say({ dark: avg('dark'), mean: avg('mean'), worst: Math.max(...q.map((r) => r.worst)), hero: avg('hero'), foes: n('foes', 0), marks: n('marks', 1), boss: n('boss', 2), far: n('far', 3), friends: n('friends', 4), sway: avg('sway') })}${MAX < Infinity ? `, dark at most ${MAX}%` : ''}`);
  }
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
