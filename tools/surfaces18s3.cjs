// Batch 18 step 3: pixel surfaces, smoke puffs and light shafts that fade above the floor. Walks four heroes to each
// place's named shapes (an Ashvents pumice heap and fumarole, a ring room's raised disc, the standing landmark, the
// boss room with its shafts) and shoots them. Fails over 96 draws, on a page error or on a shader that won't compile.
//   npm run build && node tools/surfaces18s3.cjs [outDir]   (DIST=<dir>; PLACES=ashvents,...; KINDS=pumice,fumarole,ring,mark,boss; SIZE=390x844; DSF=2; about 15 s a place, three at a time)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/surfaces18s3'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist'), dsf = +(process.env.DSF || 1);
// Boss, tier, a seed whose map has a ring room (0: this place has none).
const ALL = { kiln: ['kilnMother', 2, 0], foundry: ['maelra', 5, 3], glarewell: ['lensmother', 5, 1], coldmarrow: ['nhevra', 7, 3], wrackline: ['hessa', 13, 0], hammerdeep: ['ondrel', 5, 3], ashvents: ['ysmeret', 8, 3], pressworks: ['oskel', 11, 3], crucible: ['grandmotherSlag', 12, 1], smeltery: ['colossus', 11, 1], hoard: ['vorhulm', 12, 1], flue: ['regent', 12, 1] };
const PLACES = (process.env.PLACES || Object.keys(ALL).join(',')).split(','), KINDS = (process.env.KINDS || 'pumice,fumarole,ring,mark,boss').split(',');
const [vw, vh] = (process.env.SIZE || '390x844').split('x').map(Number);
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x').pathname, f = path.join(dist, u), g = fs.existsSync(f) && !fs.statSync(f).isDirectory() ? f : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': g.endsWith('.js') ? 'text/javascript' : g.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(g));
}).listen(0);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

async function run(b, place) {
  const [boss, tier, seed] = ALL[place];
  const ctx = await b.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dsf, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript((h) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full' })); }, fs.readFileSync(path.resolve(__dirname, 'heroes/hero-t8.json'), 'utf8'));
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (/THREE\.WebGLProgram|Shader Error/.test(m.text())) errs.push(m.text().slice(0, 400)); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=3&hd2d=1&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world && window.__ember.scene().hd2d, null, { timeout: 90000, polling: 200 });
  let draws = 0, map = false; const seen = [];
  for (const kind of KINDS) {
    if ((kind === 'ring' && !seed) || (['pumice', 'fumarole'].includes(kind) && place !== 'ashvents')) continue;
    if (kind === 'boss' || !map) {
      await page.evaluate(([kind, dungeon, tier, boss, seed]) => {
        const s = window.__ember.scene(); window.__old = s.world; s.warp = 1;
        const o = { seed: seed || 3, cls: 'emberwright', party: [{ cls: 'bulwark' }, { cls: 'lumen' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3, dungeon, tier, invulnerable: true };
        s.scene.restart({ opts: kind === 'boss' ? { ...o, route: [boss], halls: false } : { ...o, halls: true }, hud: s.hud, onEnd: () => {} });
      }, [kind, place, tier, boss, seed]);
      await page.waitForFunction(() => { const s = window.__ember.scene(), w = s?.world; if (!w || w === window.__old || !s.hd2d) return false; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w.state === 'running' && w.tick > 2; }, null, { timeout: 60000, polling: 100 });
      map = kind !== 'boss';
    }
    const calls = await page.evaluate(async (kind) => {
      const s = window.__ember.scene(), w = s.world; s.warp = 0;
      let x = 0, y = kind === 'boss' ? 60 : 0;
      if (kind !== 'boss') {
        const rooms = w.halls.rooms, i = kind === 'ring' ? rooms.findIndex((r) => r.shape === 'ring') : kind === 'mark' ? 1 : rooms.findIndex((r) => r.theme === kind), rm = rooms[i];
        // The nearest batch in the room that is the thing: a prop carries `stone`, a standing landmark `grain`.
        const attr = kind === 'mark' ? 'grain' : 'stone', at = [];
        s.hd2d.inspect().scene.traverse((n) => { if (kind !== 'ring' && n.isInstancedMesh && n.geometry.attributes[attr]) for (let k = 0; k < n.count; k++) { const e = n.instanceMatrix.array, q = k * 16; if (Math.abs(e[q]) + Math.abs(e[q + 2]) > 0.01) at.push([e[q + 12] * 70, e[q + 14] * 70]); } });
        const p = at.sort((a, b) => Math.hypot(a[0] - rm.x, a[1] - rm.y) - Math.hypot(b[0] - rm.x, b[1] - rm.y))[0] || [rm.x, rm.y];
        x = p[0] + (kind === 'ring' ? -20 : 0); y = p[1] + 210;
      }
      w.heroes.forEach((_, i) => { const q = w.heroData(i).player; q.x = q.px = x - 45 + i * 40; q.y = q.py = y + (i ? 45 : 0); });
      await new Promise((res) => { let n = 14; const f = () => (n-- ? requestAnimationFrame(f) : res()); f(); });
      return s.hd2d.stats().calls;
    }, kind);
    draws = Math.max(draws, calls); seen.push(`${kind} ${calls}`);
    const st = await page.addStyleTag({ content: '*{visibility:hidden !important} canvas{visibility:visible !important}' });
    await page.screenshot({ path: path.join(out, `${place}-${kind}.jpg`), type: 'jpeg', quality: 90 });
    await st.evaluate((e) => e.remove());
  }
  ok(draws <= 96, `${place}: most draws ${draws} of 96 (${seen.join(', ')})`);
  ok(!errs.length, `${place}: no page or shader errors ${errs.join('; ')}`);
  await ctx.close();
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const jobs = PLACES.slice();
  const worker = async () => { for (let j; (j = jobs.shift());) await run(b, j).catch((e) => ok(false, `${j}: ${e.message}`)); };
  await Promise.all([worker(), worker(), worker()]);
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
