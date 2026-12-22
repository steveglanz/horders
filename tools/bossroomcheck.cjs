// Batch 16 step 5zzm: walks your hero round every boss room in the 3D view and fails if scenery ever stands between the
// camera and the hero (5zzl panel: the Flue's chimney hid a tester's hero for 3.6 s at the Furnace Regent).
// Rays from the camera to points up the hero's body (Hd2dView.inspect) find the spots with scenery in front (not sprites,
// floor marks or see-through things, nor what the hero is drawn in front of anyway, SELF_LIFT); at those the picture is
// drawn with and without the hero, and half its figure must show (client/hd2d/seethrough.ts).
//   npm run build && node tools/bossroomcheck.cjs [outDir]     (DIST=<dir>; PLACES=flue,kiln; each place ~10 s, three at a time)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/bossroomcheck'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const three = path.resolve(path.dirname(require.resolve('three')));
/** Every place with a boss room: its boss and a tier it opens at. */
const ROOMS = [['kiln', 'kilnMother', 3], ['foundry', 'maelra', 5], ['glarewell', 'lensmother', 7], ['coldmarrow', 'nhevra', 10], ['wrackline', 'hessa', 13], ['hammerdeep', 'ondrel', 5],
  ['ashvents', 'ysmeret', 9], ['pressworks', 'oskel', 11], ['crucible', 'grandmotherSlag', 9], ['hoard', 'vorhulm', 10], ['smeltery', 'colossus', 11], ['flue', 'regent', 12]]
  .filter((r) => !process.env.PLACES || process.env.PLACES.split(',').includes(r[0]));
/** Where the hero stands: rings round the middle, as shares of the arena's radius, and spots on each. */
const RINGS = [0, 0.2, 0.4, 0.6, 0.75, 0.88, 0.96], SPOTS = 24;
/** The share of your hero's figure (its pixels in the open) that must show. */
const SHARE = 0.5;
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x').pathname;
  const f = u.startsWith('/__three/') ? path.join(three, path.basename(u)) : fs.existsSync(path.join(dist, u)) && !fs.statSync(path.join(dist, u)).isDirectory() ? path.join(dist, u) : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f));
}).listen(0);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const queue = [...ROOMS];
  const worker = async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const save = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'heroes/hero-t8.json'), 'utf8')); // past the wake screen
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    await ctx.addInitScript((h) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full' })); }, JSON.stringify(save));
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=1&god=1`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => { const s = window.__ember.scene(), w = s?.world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w?.tick > 2 && !!s.hd2d; }, null, { timeout: 120000, polling: 200 });
    await page.evaluate(async () => { window.__T = await import('/__three/three.module.js'); });
    for (let room; (room = queue.shift());) {
      const [place, boss, tier] = room;
      await page.evaluate(([dungeon, boss, tier]) => {
        const s = window.__ember.scene(); window.__old = s.world;
        s.warp = 1; s.scene.restart({ opts: { seed: 7, cls: 'lumen', dungeon, route: [boss], tier, invulnerable: true, halls: false }, hud: s.hud, onEnd: () => {} });
      }, [place, boss, tier]);
      await page.waitForFunction((boss) => { const s = window.__ember.scene(), w = s?.world; if (!w || w === window.__old || !s.hd2d) return false; s.warp = 6; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w.enemies.some((e) => e.alive && e.kind === boss); }, boss, { timeout: 40000, polling: 100 }).catch(async () => { throw new Error(`${place}: the boss never came ${JSON.stringify(await page.evaluate(() => { const s = window.__ember.scene(), w = s?.world; return { same: w === window.__old, hd2d: !!s?.hd2d, state: w?.state, tick: w?.tick, foes: w?.enemies.filter((e) => e.alive).map((e) => e.kind) }; }))}`); });
      const got = await page.evaluate(async ([RINGS, SPOTS, SHARE]) => {
        const s = window.__ember.scene(), w = s.world, me = w.player, T = window.__T, view = s.hd2d; s.warp = 0;
        for (const e of w.enemies) if (e.alive) { e.x = e.px = 0; e.y = e.py = 0; }
        const { scene, camera } = view.inspect();
        const ray = new T.Raycaster(); ray.camera = camera;
        const solid = () => { const o = []; const walk = (n) => { if (!n.visible) return; const m = n.material; if (n.isMesh && m && !Array.isArray(m) && !m.transparent && !(m.alphaTest > 0) && m.colorWrite !== false && n.layers.test(camera.layers) && !(n.isInstancedMesh && !n.count)) o.push(n); n.children.forEach(walk); }; walk(scene); return o; };
        const label = (n) => { const p = []; for (let q = n; q && q !== scene; q = q.parent) p.unshift(q.name || q.type); return `${p.join('/')} ${n.geometry.type}`; };
        const spots = []; let checked = 0;
        for (const k of RINGS) for (let i = 0; i < (k ? SPOTS : 1); i++) {
          const a = (i / SPOTS) * Math.PI * 2, x = Math.cos(a) * w.arenaR * k, y = Math.sin(a) * w.arenaR * k;
          me.x = me.px = x; me.y = me.py = y; checked++;
          view.frame(0, false); // (nothing drawn) moves the camera to the hero, and the scenery that makes way for it
          const f = view.project(x, y), h = view.heroPx(), r = s.game.canvas.getBoundingClientRect();
          const foot = new T.Vector3((f.x / r.width) * 2 - 1, 1 - (f.y / r.height) * 2, 0);
          ray.setFromCamera(foot, camera);
          const o = ray.ray, floorT = (0.02 - o.origin.y) / o.direction.y, list = solid();
          let hid = 0; const by = {};
          for (const [u, v] of [[0, 0.2], [0, 0.4], [0, 0.6], [0, 0.8], [-0.12, 0.5], [0.12, 0.5]]) {
            ray.setFromCamera(new T.Vector2(((f.x + u * h) / r.width) * 2 - 1, 1 - ((f.y - v * h) / r.height) * 2), camera);
            // The hero's sprite is drawn 1.6 (SELF_LIFT) nearer than it stands; what is behind that never covers it.
            ray.far = floorT - 1.6; ray.near = camera.near;
            const hit = ray.intersectObjects(list, false)[0];
            if (hit) { hid++; const n = label(hit.object); by[n] = (by[n] || 0) + 1; }
          }
          if (hid >= 3) spots.push({ x: Math.round(x), y: Math.round(y), hid, by });
        }
        // Rays only find where scenery stands in the way. Whether your hero shows there is read off the picture: one frame with
        // its sprite, one without, and the pixels that differ. The same at the open spot nearest the camera is the full figure.
        const gl = [...document.querySelectorAll('canvas')].find((c) => c !== s.game.canvas && c.width > 100 && c.offsetParent !== null && c.getContext('webgl2'));
        const shown = (x, y) => {
          me.x = me.px = x; me.y = me.py = y; view.frame(0, false);
          const f = view.project(x, y), h = view.heroPx(), k = gl.width / gl.clientWidth, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
          c.width = Math.round(h * 0.8 * k); c.height = Math.round(h * k);
          const mine = []; scene.traverse((n) => { if (!n.isMesh || n.isInstancedMesh || !(n.material?.alphaTest > 0)) return; const p = n.position.clone().project(camera); if (Math.hypot((p.x + 1) / 2 * gl.clientWidth - f.x, (1 - p.y) / 2 * gl.clientHeight - f.y) < 16) mine.push(n); });
          const grab = () => { view.frame(0); g.clearRect(0, 0, c.width, c.height); g.drawImage(gl, (f.x - h * 0.4) * k, (f.y - h) * k, c.width, c.height, 0, 0, c.width, c.height); return g.getImageData(0, 0, c.width, c.height).data; };
          const a = grab(); mine.forEach((n) => n.layers.set(7)); const z = grab(); mine.forEach((n) => n.layers.set(0));
          let d = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - z[i]) + Math.abs(a[i + 1] - z[i + 1]) + Math.abs(a[i + 2] - z[i + 2]) > 30) d++;
          return d;
        };
        const full = shown(0, w.arenaR * 0.75), hidden = [];
        for (const q of spots) { q.share = +(shown(q.x, q.y) / full).toFixed(2); if (q.share < SHARE) hidden.push(q); }
        const worst = [...spots].sort((p, q) => p.share - q.share)[0] ?? { x: 0, y: -w.arenaR * 0.6 };
        me.x = me.px = worst.x; me.y = me.py = worst.y;
        return { checked, spots, hidden, full, r: w.arenaR };
      }, [RINGS, SPOTS, SHARE]);
      await page.evaluate(() => new Promise((res) => { let n = 3; const f = () => (n-- ? requestAnimationFrame(f) : res()); f(); }));
      await page.screenshot({ path: path.join(out, `${place}.png`) });
      const by = {}; got.spots.forEach((q) => Object.entries(q.by).forEach(([k, n]) => { by[k] = (by[k] || 0) + n; }));
      ok(got.full > 300, `${place} (${boss}): the open spot shows the whole figure (${got.full} pixels)`);
      ok(!got.hidden.length, `${place} (${boss}): your hero is hidden at ${got.hidden.length} of ${got.checked} spots (scenery stands in front at ${got.spots.length}${got.spots.length ? `: ${JSON.stringify(got.spots.map((q) => [q.x, q.y, q.share]))} ${JSON.stringify(by)}` : ''})`);
    }
    ok(!errs.length, `no page errors ${errs.join('; ')}`);
    await ctx.close();
  };
  try { await Promise.all(Array.from({ length: Math.min(3, ROOMS.length) }, worker)); } catch (e) { ok(false, e.message); }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
