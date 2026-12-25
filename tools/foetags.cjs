// Foe tags (5zzzzzv panel, 25 Dec 2026: five of six testers lost most Clarity to foes' names, bars and bodies on top of each
// other): how often foe tags (a name and its health bar over a foe) pile up while a fight is on, in the real build, in 3D.
// Rooms from the second fight on (PART=map) and boss fights from 40% of the boss's health, where the helpers come (PART=boss).
// Set up and played as tools/heroalone5zzzzzr.cjs: the testers' own hands, stepped 1/30 s a frame, so two builds that differ
// only in drawing play the same fight (equal `end`), and SNAP=<json of tag -> [seconds]> takes the same moments from both.
// Every quarter second, from what the overlay really painted:
//   tags    names and bars up, a name with its own bar as one tag      names  how many of them carry a name
//   touch   share of the time two tags lie on each other or within GAP px    heap  share with three or more in one such clump
//   away    share of tags standing over 24 px (at 390 wide) from the head of any foe they could belong to
//   body    foes with somebody else's tag printed on them, on average
//   casts   share of foes mid-cast in the open part of the screen whose cast bar shows
//   blink   names and bars that come or go, a second (a rule that flickers shows here)
//   npm run build && node tools/foetags.cjs [outDir]
//   (DIST=<dir> SIZES= PLACES= PART=map,boss SEEDS=1 CLS=emberwright SEC=20 JOBS=4 MAX=<most `touch`, %>; writes <outDir>/tags.json
//    and each run's worst picture; 20 runs take a few minutes, so slice by PLACES)
//   ASK=n (batch 19 step 7, for picture testers): up to n pictures a run, 3 s apart, whenever four foes (two beside a boss) stand
//    in the open part of the screen, which picks the same moments from any two builds that play the same fight. Each
//    shot in tags.json then says what was painted and whose it is: `tags` (box, words, the owner's slot) and `foes` (body box,
//    name, health left, whether it shares a pack's bar or is the foe in the target frame), all in CSS px.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { fightHands, parseOrders } = require('./playdriver.cjs');
const out = path.resolve(process.argv[2] || '/tmp/foetags'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const list = (k, d) => (process.env[k] || d).split(',');
const TIER = { kiln: 3, foundry: 4, glarewell: 7, coldmarrow: 10, wrackline: 13, hammerdeep: 5, pressworks: 12, ashvents: 9, crucible: 8, hoard: 9, smeltery: 10, flue: 11 };
const BOSS = { kiln: 'kilnMother', foundry: 'maelra', glarewell: 'lensmother', coldmarrow: 'nhevra', wrackline: 'hessa', hammerdeep: 'ondrel', ashvents: 'ysmeret', pressworks: 'oskel', crucible: 'grandmotherSlag', hoard: 'vorhulm', smeltery: 'colossus', flue: 'regent' };
const PARTY = ['hammerdeep', 'ashvents', 'pressworks', 'crucible', 'hoard', 'smeltery', 'flue'];
const NAME = { bulwark: 'Bulwark', lumen: 'Lumen', emberwright: 'Emberwright', duskblade: 'Cutwick' };
const mates = (cls) => Object.keys(NAME).filter((c) => c !== cls).slice(0, 3).map((c) => ({ cls: c, name: `${NAME[c]} (bot)` }));
const SIZES = list('SIZES', '320x568,430x932'), PLACES = list('PLACES', 'kiln,foundry,glarewell,coldmarrow,wrackline'), PARTS = list('PART', 'map,boss');
const SEEDS = list('SEEDS', '1').map(Number), CLASSES = list('CLS', 'emberwright');
const SEC = +(process.env.SEC || 20), MAX = process.env.MAX ? +process.env.MAX : Infinity, ASK = +(process.env.ASK || 0), SNAP = process.env.SNAP ? JSON.parse(fs.readFileSync(process.env.SNAP, 'utf8')) : null;
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

/** In the page: plays up to `sec` seconds of fights, a thirtieth at a time, and books each look. */
const PLAY = async ([src, o, sec, snaps, boss, ask]) => {
  const s = window.__ember.scene(), w = s.world, v = s.hd2d, hands = (0, eval)(`(${src})`), st = {}, STEP = 1000 / 30, GAP = 3;
  let asked = -1, seedR = 7; Math.random = () => ((seedR = (seedR * 16807) % 2147483647) - 1) / 2147483646;
  s.readInput = () => { st.stop = ''; const i = hands(w, o, st); st.stop = ''; if (i.cast !== undefined) s.cast(i.cast); else if (i.roll) s.cast(4); return { x: i.x, y: i.y, steer: true }; };
  s.autoPick = true; s.game.loop.sleep();
  const P = CanvasRenderingContext2D.prototype, ft = P.fillText, fr = P.fillRect; let bars = [], texts = [], castBars = 0;
  const over = (c) => c.canvas === s.edgeCanvas;
  P.fillText = function (t, x, y, ...a) { if (over(this) && this.textBaseline === 'bottom') { const tw = this.measureText(t).width, h = parseFloat(/([\d.]+)px/.exec(this.font)?.[1] ?? 12); texts.push({ t, a: this.globalAlpha, l: x - tw / 2, r: x + tw / 2, t0: y - h * 0.85, b: y - h * 0.1 }); } return ft.call(this, t, x, y, ...a); };
  // (A bar's back is black at 0.6; the cast line under it is 0.7 and belongs to it.)
  P.fillRect = function (x, y, ww, h) { if (over(this) && this.fillStyle === '#000000' && ww < 200) { if (Math.abs(this.globalAlpha - 0.6) < 0.01 && h < 14) bars.push({ l: x, r: x + ww, t0: y, b: y + h }); else if (Math.abs(this.globalAlpha - 0.7) < 0.01 && bars.length && ++castBars) bars.at(-1).b = Math.max(bars.at(-1).b, y + h); } return fr.call(this, x, y, ww, h); };
  const draw3d = v.frame.bind(v); let full = false; v.frame = (dt) => { draw3d(dt, full); v.inspect().camera.updateMatrixWorld(); };
  let clock = performance.now(), total = 0, look = 0, n = 0, worst = 0, last = w.time, calls = 0, was = '', wasN = 0;
  const sum = { tags: 0, names: 0, touch: 0, heap: 0, away: 0, body: 0, blink: 0, castN: 0, castS: 0 }, wall = performance.now(), due = snaps ? [...snaps] : null, shots = [];
  const shoot = async (tag) => { full = true; s.warp = 0; w.player.hp = w.player.maxHp * 0.7; const a = s.acc; s.game.step((clock += 0.001), 0.001); s.acc = a; full = false; s.warp = 1; calls = Math.max(calls, v.stats().calls); await window.__snap(tag); };
  for (let i = 0; total < sec && (w.state === 'running' || w.state === 'draft') && performance.now() - wall < 150000; i++) {
    const fight = w.phase === 'fight', on = fight && (boss || w.fightNow() >= 2); s.autopilot = !on; s.warp = on ? 1 : 8;
    w.player.hp = w.player.maxHp * 5;
    const b0 = w.enemies[w.bossIndex]; if (boss && b0?.alive && b0.hp > b0.maxHp * 0.4) b0.hp = b0.maxHp * 0.4;
    bars = []; texts = []; castBars = 0; s.game.step((clock += STEP), STEP);
    if (i % 30 === 0) await new Promise((r) => setTimeout(r, 0));
    const dt = w.time - last; last = w.time;
    if (!on || w.phase !== 'fight') continue;
    total += dt;
    const foes = w.enemies.map((e, k) => ({ e, k })).filter(({ e }) => e.alive && e.def.rank !== 'boss').map(({ e, k }) => ({ k, head: v.foeHead?.(k), says: [e.def.name, e.named >= 0 ? w.namedName(k) : e.def.name] })).filter((q) => q.head);
    const known = new Set(foes.flatMap((q) => q.says)), plain = (t) => t.replace(/ \u00d7\d+$/, '');
    const named = texts.filter((q) => q.a > 0.35 && known.has(plain(q.t)));
    // What came and went since the last frame: names by word, bars by count.
    const now = named.map((q) => q.t).sort(), old = was ? was.split('|') : [];
    const gone = [...old]; let come = 0; for (const t of now) { const j = gone.indexOf(t); if (j < 0) come++; else gone.splice(j, 1); }
    if (total > dt) sum.blink += come + gone.length + Math.abs(bars.length - wasN); was = now.join('|'); wasN = bars.length;
    look += dt; if (look < 0.25) continue; look = 0;
    const tags = bars.map((q) => ({ ...q }));
    for (const q of named) { const own = tags.find((g) => !g.name && q.b <= g.t0 + 3 && g.t0 - q.b < 9 && Math.abs((q.l + q.r - g.l - g.r) / 2) < 30); if (own) { own.name = q.t; own.l = Math.min(own.l, q.l); own.r = Math.max(own.r, q.r); own.t0 = q.t0; own.mid = (q.l + q.r) / 2; } else tags.push({ ...q, name: q.t }); }
    const near = (a, b) => a.l < b.r + GAP && a.r > b.l - GAP && a.t0 < b.b + GAP && a.b > b.t0 - GAP;
    const root = tags.map((_, k) => k), find = (k) => (root[k] === k ? k : (root[k] = find(root[k]))); let pairs = 0;
    for (let a = 0; a < tags.length; a++) for (let b = a + 1; b < tags.length; b++) if (near(tags[a], tags[b])) { pairs++; root[find(b)] = find(a); }
    const size = {}; tags.forEach((_, k) => { const r = find(k); size[r] = (size[r] ?? 0) + 1; }); const big = Math.max(0, ...Object.values(size));
    const R = s.game.canvas.getBoundingClientRect(), far = 24 * Math.max(1, R.width / 390);
    let away = 0; const ownOf = tags.map((q) => { let best = null, d = Infinity; for (const g of foes) { if (q.name && !g.says.includes(plain(q.name))) continue; const e = Math.hypot((q.l + q.r) / 2 - g.head.x, q.b - g.head.y); if (e < d) { d = e; best = g.k; } } if (d > far) away++; return best; });
    // Foes' painted boxes, brought to the screen by your own figure's.
    const c = v.inspect().cover, me = c.me, f = v.project(s.player.x, s.player.y); let body = 0;
    if (me && f) { const k = (v.heroPx() * 0.85) / me.h, X = (x) => f.x + (x - me.x) * k, Y = (y) => f.y - (me.h * k) / 2 + (y - me.y) * k;
      for (const { i: slot, box: q } of c.foes) { if (!w.enemies[slot]?.alive) continue; const b = { l: X(q.x - q.w * 0.25), r: X(q.x + q.w * 0.25), t0: Y(q.y - q.h * 0.25), b: Y(q.y + q.h * 0.5) }; if (tags.some((t, j) => ownOf[j] !== slot && t.l < b.r && t.r > b.l && t.t0 < b.b && t.b > b.t0)) body++; } }
    const casting = foes.filter((q) => { const e = w.enemies[q.k], p = v.project(e.x, e.y); return e.castId && (e.def.rank !== 'normal' || e.def.stationary) && p && p.x > 0 && p.x < R.width && p.y < R.height && q.head.y > 0.25 * R.height; }).length;
    sum.castN += casting; sum.castS += Math.min(casting, castBars);
    n++; sum.tags += tags.length; sum.names += named.length; if (pairs) sum.touch++; if (big >= 3) sum.heap++; sum.away += away; sum.body += body;
    if (ask) {
      const open = (q) => { const p = v.project(w.enemies[q.k].x, w.enemies[q.k].y); return p && p.x > 0 && p.x < R.width && p.y > 0.25 * R.height && p.y < 0.75 * R.height; };
      if (shots.length < ask && total - asked >= 3 && foes.filter(open).length >= (boss ? 2 : 4)) {
        asked = total; const at = +total.toFixed(2); bars = []; texts = []; castBars = 0; await shoot(`t${at}`);
        // Who owns each painted bar: the build's own record of where it put them (before #1726 a record held its place itself).
        const places = s.barRecs.map((q) => ({ q, box: Number.isFinite(q.sx) ? { l: q.sx - 3, r: q.sx + 3, t: q.sy - 3, b: q.sy + 3 } : s.nameBoxes.get(q.i) })).filter((q) => q.box);
        const heads = texts.filter((q) => q.a > 0.35 && known.has(plain(q.t)));
        const seen = bars.map((q) => {
          const mid = (q.l + q.r) / 2, own = places.find(({ box: g }) => mid > g.l && mid < g.r && q.t0 >= g.t - 1 && q.t0 <= g.b + 1)?.q;
          const name = heads.find((h) => h.b <= q.t0 + 3 && q.t0 - h.b < 9 && Math.abs((h.l + h.r) / 2 - mid) < 30);
          return { bar: [q.l, q.t0, q.r, q.b], name: name?.t ?? '', text: name ? [name.l, name.t0, name.r, name.b] : null, own: own?.i ?? -1, pack: !!own && / \u00d7\d+$/.test(name?.t ?? ''), frame: own?.i === s.hud.targetShown };
        });
        const c2 = v.inspect().cover, m2 = c2.me, f2 = v.project(s.player.x, s.player.y), k2 = (v.heroPx() * 0.85) / m2.h;
        const X2 = (x) => f2.x + (x - m2.x) * k2, Y2 = (y) => f2.y - (m2.h * k2) / 2 + (y - m2.y) * k2;
        shots.push({ at, W: R.width, H: R.height, tags: seen, foes: c2.foes.filter((q) => w.enemies[q.i]?.alive).map(({ i: k, box: q }) => { const e = w.enemies[k]; return { slot: k, name: e.named >= 0 ? w.namedName(k) : e.def.name, rank: e.def.rank, hp: +(Math.max(0, e.hp) / e.maxHp).toFixed(3), ward: +(e.ward / e.maxHp).toFixed(2), casting: !!e.castId, frame: k === s.hud.targetShown, body: [X2(q.x - q.w / 2), Y2(q.y - q.h / 2), X2(q.x + q.w / 2), Y2(q.y + q.h / 2)] }; }) });
        if (shots.length >= ask) break;
      }
    } else if (due) { if (due.length && total >= due[0]) { const at = due.shift(); shots.push({ at, tags: tags.length, big }); await shoot(`t${at}`); if (!due.length) break; } }
    else { const q = big * 2 + away + body + tags.length * 0.5; if (q > worst + 0.5) { worst = q; shots[0] = { at: +total.toFixed(2), tags: tags.length, big }; await shoot(''); } }
  }
  const a = (x) => +(x / (n || 1)).toFixed(2), pc = (x) => +((100 * x) / (n || 1)).toFixed(1);
  return { sec: +total.toFixed(1), n, tags: a(sum.tags), names: a(sum.names), touch: pc(sum.touch), heap: pc(sum.heap), away: +((100 * sum.away) / (sum.tags || 1)).toFixed(1), body: a(sum.body), castN: sum.castN, castS: sum.castS, blink: +(sum.blink / (total || 1)).toFixed(2), end: `${w.tick}:${Math.round(w.player.x)},${Math.round(w.player.y)}:${w.kills}`, calls, shots };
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
    const r = await page.evaluate(PLAY, [fightHands.toString(), { ...parseOrders([], cls), hp: 0, stops: 'low' }, SEC, SNAP ? SNAP[tag] ?? [] : null, part === 'boss', ASK]);
    return { tag, place, size, seed, cls, part, ...r, errs };
  } finally { await ctx.close(); }
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const jobs = SIZES.flatMap((size) => SEEDS.flatMap((seed) => CLASSES.flatMap((cls) => PARTS.flatMap((part) => PLACES.map((place) => ({ place, size, seed, cls, part })))))).filter((j) => !SNAP || SNAP[`${j.place}-${j.part}-${j.cls}-${j.size}-s${j.seed}`]), all = [];
  let bad = 0;
  const worker = async () => { for (let j; (j = jobs.shift());) await one(b, j).then((r) => { all.push(r); console.log(`${r.size} ${r.part} ${r.place} ${r.cls} s${r.seed}: tags ${r.tags} (named ${r.names}) touch ${r.touch}% heap ${r.heap}% away ${r.away}% body ${r.body} casts ${r.castS}/${r.castN} blink ${r.blink}/s (${r.sec} s, end ${r.end}, draws ${r.calls}, worst ${JSON.stringify(ASK ? r.shots.map((q) => q.at) : r.shots)})`); if (r.errs.length || (!SNAP && !ASK && r.n < 20)) { bad++; console.log(`FAIL ${r.tag}: ${r.n} looks, page errors ${r.errs.join('; ')}`); } }, (e) => { bad++; console.log(`FAIL ${j.place} ${j.size} ${j.part}: ${e.message}`); }); };
  await Promise.all(Array.from({ length: +(process.env.JOBS || 4) }, worker));
  await b.close(); srv.close();
  fs.writeFileSync(path.join(out, 'tags.json'), JSON.stringify(all));
  if (!SNAP && !ASK) for (const size of SIZES) for (const part of PARTS) {
    const q = all.filter((r) => r.size === size && r.part === part), t = q.reduce((a, r) => a + r.n, 0), avg = (f) => q.reduce((a, r) => a + f(r) * r.n, 0) / t;
    if (!t) continue;
    const m = avg((r) => r.touch), ok = m <= MAX, f = (k, d = 2) => avg((r) => r[k]).toFixed(d); if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${size} ${part}: ${f('tags')} tags up, ${f('names')} named; two touch ${m.toFixed(1)}% of the time, three or more in a clump ${f('heap', 1)}%; ${f('away', 1)}% stand off their foe; ${f('body')} foes under another's tag; ${q.reduce((a, r) => a + r.castS, 0)} of ${q.reduce((a, r) => a + r.castN, 0)} casts wear their bar; ${f('blink')} come or go a second${MAX < Infinity ? `, touch at most ${MAX}%` : ''}`);
  }
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
