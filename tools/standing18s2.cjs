// Batch 18 step 2: the props that were painted flat (the Strongroom's coffer, the Hammerdeep's anvil, the Smeltery's river
// ends, the Pressworks' press bed, the Flue's fallen bricks) stand up, off the fight. Walks four heroes to the prop in
// each place's map rooms and to the back of its boss room, shoots it, and fails when a frame takes more than 96 draws
// or the page throws. Whether a prop hides the boss: tools/bosshidden17s11k.cjs with the same PLACES.
//   npm run build && node tools/standing18s2.cjs [outDir]   (DIST=<dir>; PLACES=hoard,...; SIZES=390x844,320x568; ROOMS=1,2; DSF=2; about two minutes for all, so split PLACES)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/standing18s2'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist'), dsf = +(process.env.DSF || 1);
const ALL = { hoard: ['vorhulm', 10], hammerdeep: ['ondrel', 5], smeltery: ['colossus', 11], pressworks: ['oskel', 11], flue: ['regent', 12] };
const PLACES = (process.env.PLACES || Object.keys(ALL).join(',')).split(','), ROOMS = (process.env.ROOMS || '1').split(',').map(Number);
const SIZES = (process.env.SIZES || '390x844,320x568').split(',').map((s) => s.split('x').map(Number));
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x').pathname, f = path.join(dist, u), g = fs.existsSync(f) && !fs.statSync(f).isDirectory() ? f : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': g.endsWith('.js') ? 'text/javascript' : g.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(g));
}).listen(0);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

async function run(b, place, [vw, vh]) {
  const [boss, tier] = ALL[place], tag = `${place}-${vw}`;
  const ctx = await b.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dsf, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript((h) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full' })); }, fs.readFileSync(path.resolve(__dirname, 'heroes/hero-t8.json'), 'utf8'));
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=3&hd2d=1&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world && window.__ember.scene().hd2d, null, { timeout: 90000, polling: 200 });
  let draws = 0;
  for (const kind of [...ROOMS, 'boss']) {
    await page.evaluate(([kind, dungeon, tier, boss]) => {
      const s = window.__ember.scene(); window.__old = s.world; s.warp = 1;
      const o = { seed: 3, cls: 'emberwright', party: [{ cls: 'bulwark' }, { cls: 'lumen' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3, dungeon, tier, invulnerable: true };
      s.scene.restart({ opts: kind === 'boss' ? { ...o, route: [boss], halls: false } : { ...o, halls: true }, hud: s.hud, onEnd: () => {} });
    }, [kind, place, tier, boss]);
    await page.waitForFunction(() => { const s = window.__ember.scene(), w = s?.world; if (!w || w === window.__old || !s.hd2d) return false; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w.state === 'running' && w.tick > 2; }, null, { timeout: 60000, polling: 100 });
    draws = Math.max(draws, await page.evaluate(async (kind) => {
      const s = window.__ember.scene(), w = s.world; s.warp = 0;
      // The prop's own place, read off the standing mesh (its geometry carries `grain`): the one nearest the room's middle.
      const pos = []; s.hd2d.inspect().scene.traverse((n) => { if (n.isInstancedMesh && n.geometry.attributes.grain) for (let k = 0; k < n.count; k++) { const e = n.instanceMatrix.array, i = k * 16; if (Math.abs(e[i]) + Math.abs(e[i + 2]) > 0.01) pos.push([e[i + 12] * 70, e[i + 14] * 70]); } });
      const rm = kind === 'boss' ? { x: 0, y: 0 } : w.halls.rooms[kind], p = pos.sort((a, b) => Math.hypot(a[0] - rm.x, a[1] - rm.y) - Math.hypot(b[0] - rm.x, b[1] - rm.y))[0] || [rm.x, rm.y];
      const x = kind === 'boss' ? 0 : p[0] - 30, y = kind === 'boss' ? -w.arenaR * 0.6 : p[1] + 230;
      w.heroes.forEach((_, i) => { const q = w.heroData(i).player; q.x = q.px = x - 45 + i * 40; q.y = q.py = y + (i ? 45 : 0); });
      await new Promise((res) => { let n = 12; const f = () => (n-- ? requestAnimationFrame(f) : res()); f(); });
      return s.hd2d.stats().calls;
    }, kind));
    const st = await page.addStyleTag({ content: '*{visibility:hidden !important} canvas{visibility:visible !important}' });
    await page.screenshot({ path: path.join(out, `${tag}-${kind === 'boss' ? kind : 'room' + kind}.jpg`), type: 'jpeg', quality: 88 });
    await st.evaluate((e) => e.remove());
  }
  ok(draws <= 96, `${tag}: most draws ${draws} of 96`);
  ok(!errs.length, `${tag}: no page errors ${errs.join('; ')}`);
  await ctx.close();
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const jobs = PLACES.flatMap((p) => SIZES.map((s) => [p, s]));
  const worker = async () => { for (let j; (j = jobs.shift());) await run(b, ...j).catch((e) => ok(false, `${j.join(' ')}: ${e.message}`)); };
  await Promise.all([worker(), worker(), worker()]);
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
