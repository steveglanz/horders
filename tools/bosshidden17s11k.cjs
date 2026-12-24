// Batch 17 step 11k: a raid boss room's landmark must never stand between the camera and the fight (the Crucible's great
// pot hid Grandmother Slag for 28% of a fight, and her red marks with it). Puts the boss on spots all over the arena with
// your hero just below it, casts rays from the camera to the boss's body and to the floor round its feet, and fails when
// solid scenery stands in front of either. Then shoots the boss with a red mark under it at the back, on the old landmark's
// spot and in front of it, at 430x932 and 320x568, and prints the most draws a frame took with four heroes.
//   npm run build && node tools/bosshidden17s11k.cjs [outDir]     (DIST=<dir>; PLACES=crucible,smeltery,flue,ashvents; about a minute)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/bosshidden17s11k'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const three = path.resolve(path.dirname(require.resolve('three')));
const ALL = { crucible: ['grandmotherSlag', 9], smeltery: ['colossus', 11], flue: ['regent', 12], ashvents: ['ysmeret', 9], hoard: ['vorhulm', 10], pressworks: ['oskel', 11], hammerdeep: ['ondrel', 5] };
const PLACES = (process.env.PLACES || 'crucible,smeltery,flue,ashvents').split(',');
/** Shots: the boss's spot as shares of the arena's radius (0, -0.54 is the old pot's middle). */
const SHOTS = { back: [0, -0.92], behind: [0, -0.75], middle: [0, -0.54], front: [0, -0.24], home: [0, 0] };
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x').pathname;
  const f = u.startsWith('/__three/') ? path.join(three, path.basename(u)) : fs.existsSync(path.join(dist, u)) && !fs.statSync(path.join(dist, u)).isDirectory() ? path.join(dist, u) : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f));
}).listen(0);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

async function run(b, place, vw, vh) {
  const [boss, tier] = ALL[place], tag = `${place}-${vw}`;
  const ctx = await b.newContext({ viewport: { width: vw, height: vh }, isMobile: true, hasTouch: true });
  const save = fs.readFileSync(path.resolve(__dirname, 'heroes/hero-t8.json'), 'utf8'); // past the wake screen
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript((h) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full' })); }, JSON.stringify(JSON.parse(save)));
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=1&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => { const s = window.__ember.scene(), w = s?.world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w?.tick > 2 && !!s.hd2d; }, null, { timeout: 120000, polling: 200 });
  await page.evaluate(async ([dungeon, boss, tier]) => {
    window.__T = await import('/__three/three.module.js');
    const s = window.__ember.scene(); window.__old = s.world; s.warp = 1;
    s.scene.restart({ opts: { seed: 7, cls: 'emberwright', party: [{ cls: 'bulwark' }, { cls: 'lumen' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3, dungeon, route: [boss], tier, invulnerable: true, halls: false }, hud: s.hud, onEnd: () => {} });
  }, [place, boss, tier]);
  await page.waitForFunction((boss) => { const s = window.__ember.scene(), w = s?.world; if (!w || w === window.__old || !s.hd2d) return false; s.warp = 6; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w.enemies.some((e) => e.alive && e.kind === boss); }, boss, { timeout: 60000, polling: 100 });
  const got = await page.evaluate((boss) => {
    const s = window.__ember.scene(), w = s.world, me = w.player, T = window.__T, view = s.hd2d; s.warp = 0;
    const e = w.enemies.find((q) => q.alive && q.kind === boss), { scene, camera } = view.inspect(), S = 1 / 70, ray = new T.Raycaster(); ray.camera = camera;
    window.__put = (kx, ky) => {
      e.x = e.px = kx * w.arenaR; e.y = e.py = ky * w.arenaR;
      const hx = e.x + 0.1 * w.arenaR, hy = e.y + 0.3 * w.arenaR, d = Math.min(1, (0.95 * w.arenaR) / Math.hypot(hx, hy));
      me.x = me.px = hx * d; me.y = me.py = hy * d;
    };
    const solid = () => { const o = []; const walk = (n) => { if (!n.visible) return; const m = n.material; if (n.isMesh && m && !Array.isArray(m) && !m.transparent && !(m.alphaTest > 0) && m.colorWrite !== false && n.layers.test(camera.layers) && !(n.isInstancedMesh && !n.count)) o.push(n); n.children.forEach(walk); }; walk(scene); return o; };
    const label = (n) => `${n.geometry.type}${n.material.vertexColors ? ' (landmark)' : ''}`;
    let spots = 0; const body = [], floor = [], by = {};
    for (let r = 0; r <= 0.91; r += 0.18) for (let i = 0; i < (r ? 24 : 1); i++) {
      const a = (i / 24) * Math.PI * 2; __put(Math.cos(a) * r, Math.sin(a) * r); view.frame(0, false); spots++;
      camera.updateMatrixWorld(); const list = solid(), bx = e.x * S, bz = e.y * S, rad = Math.max(0.5, e.def.radius * S);
      // Scenery with the boss's window (client/hd2d/seethrough.ts, '|see') opens over the body, not over the floor.
      const hit = (p, body) => { const d = p.clone().sub(camera.position), len = d.length(); ray.set(camera.position, d.normalize()); ray.near = camera.near; ray.far = len - 0.25; const h = ray.intersectObjects(body ? list.filter((o) => !/\|see\d$/.test(o.material.customProgramCacheKey())) : list, false)[0]; if (h) { const n = label(h.object); by[n] = (by[n] || 0) + 1; } return !!h; };
      // The body: points up the figure as it is drawn (leaning back, square to the camera); the floor: a ring round its feet, where its marks lie.
      const n = camera.getWorldDirection(new T.Vector3()), rc = s.game.canvas.getBoundingClientRect(), hd = view.foeHead(w.enemies.indexOf(e)), ft = view.project(e.x, e.y), pl = new T.Plane().setFromNormalAndCoplanarPoint(n, new T.Vector3(bx, 0.125, bz));
      const hb = !hd ? 9 : [0.2, 0.4, 0.6, 0.8, 0.95].filter((k) => { ray.setFromCamera(new T.Vector2(((ft.x + (hd.x - ft.x) * k) / rc.width) * 2 - 1, 1 - ((ft.y + (hd.y - ft.y) * k) / rc.height) * 2), camera); return hit(ray.ray.intersectPlane(pl, new T.Vector3()), true); }).length;
      const hf = [0, 1, 2, 3, 4, 5, 6, 7].filter((k) => { const x = bx + Math.sin((k / 8) * 6.283) * rad * 1.6, z = bz + Math.cos((k / 8) * 6.283) * rad * 1.6; return Math.hypot(x, z) < w.arenaR * S * 0.97 && hit(new T.Vector3(x, 0.05, z)); }).length;
      if (hb >= 2) body.push([+(Math.cos(a) * r).toFixed(2), +(Math.sin(a) * r).toFixed(2)]);
      if (hf >= 3) floor.push([+(Math.cos(a) * r).toFixed(2), +(Math.sin(a) * r).toFixed(2)]);
    }
    return { spots, body, floor, by };
  }, boss);
  ok(!got.body.length, `${tag}: scenery hides the boss at ${got.body.length} of ${got.spots} spots ${JSON.stringify(got.body)} ${JSON.stringify(got.by)}`);
  ok(!got.floor.length, `${tag}: scenery hides the floor round its feet at ${got.floor.length} of ${got.spots} spots ${JSON.stringify(got.floor)}`);
  let draws = 0;
  for (const [name, [x, y]] of Object.entries(SHOTS)) {
    draws = Math.max(draws, await page.evaluate(async ([boss, x, y]) => {
      const s = window.__ember.scene(), w = s.world; __put(x, y);
      const e = w.enemies.find((q) => q.alive && q.kind === boss);
      for (const t of w.telegraphs) t.alive = false;
      w.addTelegraph('circle', e.x, e.y, e.def.radius * 2.2, 0, 0, 3, 1, 'hit', w.enemies.indexOf(e), e.def.name);
      for (const t of w.telegraphs) if (t.alive) t.t = t.dur * 0.4;
      await new Promise((res) => { let n = 4; const f = () => (n-- ? requestAnimationFrame(f) : res()); f(); });
      return s.hd2d.stats().calls;
    }, [boss, x, y]));
    await page.screenshot({ path: path.join(out, `${tag}-${name}.png`) });
  }
  console.log(`     ${tag}: most draws ${draws}`);
  ok(!errs.length, `${tag}: no page errors ${errs.join('; ')}`);
  await ctx.close();
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const jobs = PLACES.flatMap((p) => [[p, 430, 932], [p, 320, 568]]);
  const worker = async () => { for (let j; (j = jobs.shift());) await run(b, ...j).catch((e) => ok(false, `${j.join(' ')}: ${e.message}`)); };
  await Promise.all([worker(), worker(), worker()]);
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
