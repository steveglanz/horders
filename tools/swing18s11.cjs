// Batch 18 rows 10 and 11: a blow's smear frame by frame (each melee class, a foe, the muzzle's fire), and the Flue's
// chimney top and the Ashvents' cones with the party beside and behind them. Fails on a page or shader error, on a blow
// that draws no smear, or over 96 draws.
//   npm run build && node tools/swing18s11.cjs [outDir]   (DIST=<dir>; JOBS=kiln:duskblade,kiln:bulwark,kiln:foe,kiln:emberwright,kiln:slagbinder,flue:prop,ashvents:prop; DSF=2; about 45 s a job, three at a time, so split JOBS)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/swing18s11'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist'), dsf = +(process.env.DSF || 2);
const TIER = { kiln: 3, foundry: 5, glarewell: 7, coldmarrow: 10, wrackline: 13, hammerdeep: 5, ashvents: 9, pressworks: 11, crucible: 12, smeltery: 11, hoard: 12, flue: 12 };
const JOBS = (process.env.JOBS || 'kiln:duskblade,kiln:bulwark,kiln:foe,kiln:emberwright,kiln:slagbinder,flue:prop,ashvents:prop').split(',');
/** Ticks after the blow lands at which a frame is taken. */
const AT = [1, 3, 5, 7, 9, 12, 15, 18];
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x').pathname, f = path.join(dist, u), g = fs.existsSync(f) && !fs.statSync(f).isDirectory() ? f : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': g.endsWith('.js') ? 'text/javascript' : g.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(g));
}).listen(0);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

async function run(b, job) {
  const [place, kind] = job.split(':'), name = job.replace(':', '-');
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: dsf, isMobile: true, hasTouch: true });
  await ctx.route(/supabase\.co|challenges\.cloudflare/, (r) => r.abort());
  await ctx.addInitScript((h) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full' })); }, fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8'));
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (/THREE\.WebGLProgram|Shader Error/.test(m.text())) errs.push(m.text().slice(0, 600)); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=3&hd2d=1&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub() && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world && window.__ember.scene().hd2d, null, { timeout: 90000, polling: 200 });
  await page.evaluate(([kind, dungeon, tier]) => {
    const s = window.__ember.scene(); window.__old = s.world; s.warp = 1;
    const o = { seed: 3, dungeon, tier, halls: true, invulnerable: true, cls: ['foe', 'prop'].includes(kind) ? 'emberwright' : kind };
    if (kind === 'prop') Object.assign(o, { party: [{ cls: 'bulwark', name: 'Tam' }, { cls: 'lumen', name: 'Brenna' }, { cls: 'duskblade', name: 'Odd' }], partySize: 4, fillBots: 3 });
    s.scene.restart({ opts: o, hud: s.hud, onEnd: () => {} });
  }, [kind, place, TIER[place]]);
  await page.waitForFunction(() => { const s = window.__ember.scene(), w = s?.world; if (!w || w === window.__old || !s.hd2d) return false; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w.state === 'running' && w.tick > 5; }, null, { timeout: 90000, polling: 100 });
  await page.addStyleTag({ content: '*{visibility:hidden !important} canvas{visibility:visible !important}' });
  await page.evaluate(() => {
    const s = window.__ember.scene(), w = s.world; s.warp = 0; s.autopilot = false;
    window.__go = (n) => { for (let k = 0; k < n; k++) { if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); } };
    window.__put = (at) => w.heroes.forEach((_, i) => { const p = w.heroData(i).player; [p.x, p.y] = at[Math.min(i, at.length - 1)]; p.px = p.x; p.py = p.y; });
    window.__draw = (n = 2) => new Promise((res) => { const f = () => (n-- ? requestAnimationFrame(f) : res(s.hd2d.stats())); f(); });
  });
  let draws = 0;
  if (kind === 'prop') {
    const rooms = await page.evaluate(() => window.__ember.scene().world.halls.rooms.length);
    ok(rooms > 1, `${name}: a map with rooms`);
    // Your hero in front of the prop, behind it with the party either side, off to its side with
    // friends behind it, and with nobody behind it (the Flue's stack folds away: its foot's top shows).
    for (const [shot, dy] of [['front', 150], ['behind', -75], ['party', -75], ['bare', -20]]) {
      const st = await page.evaluate(async ([dy, shot]) => {
        const w = window.__ember.scene().world, s = window.__ember.scene(), rm = w.halls.rooms[1], at = [];
        s.hd2d.inspect().scene.traverse((n) => { if (n.isInstancedMesh && n.geometry.attributes.grain) for (let k = 0; k < n.count; k++) { const e = n.instanceMatrix.array, q = k * 16; at.push([e[q + 12] * 70, e[q + 14] * 70]); } });
        const [x, y] = at.sort((a, b) => Math.hypot(a[0] - rm.x, a[1] - rm.y) - Math.hypot(b[0] - rm.x, b[1] - rm.y))[0];
        window.__put(shot === 'party' ? [[x + 130, y + 30], [x - 40, y + dy], [x, y + dy - 25], [x + 40, y + dy]] : shot === 'bare' ? [[x + 135, y + dy], [x + 170, y + 40], [x + 185, y - 50]] : [[x, y + dy], [x - 90, y + dy], [x + 90, y + dy], [x + 60, y + dy - 40]]);
        return window.__draw(14);
      }, [dy, shot]);
      draws = Math.max(draws, st.calls);
      await page.screenshot({ path: `${out}/${name}-${shot}.png`, clip: { x: 0, y: 180, width: 390, height: 480 } });
    }
  } else {
    const landed = await page.evaluate(async (kind) => {
      const w = window.__ember.scene().world, pk = w.halls.packs[0];
      window.__put([[pk.x, pk.y + 70]]); window.__go(2);
      const near = w.enemies.filter((e) => e.alive).sort((a, b) => Math.hypot(a.x - pk.x, a.y - pk.y) - Math.hypot(b.x - pk.x, b.y - pk.y)); near.forEach((e) => { e.hp = e.maxHp = 1e7; });
      // One foe at your hero's right hand, the rest out of the way.
      const hold = () => near.forEach((e, i) => { e.x = e.px = pk.x + (i ? 900 : 62); e.y = e.py = pk.y + 70; }); hold();
      await window.__draw();
      const p = w.heroData(0).player;
      const mark = () => (kind === 'foe' ? w.enemies.map((e) => e.touchCd) : [kind === 'bulwark' || kind === 'duskblade' ? p.swings : p.volleyT]);
      for (let k = 0; k < 900; k++) {
        const was = mark(); window.__go(1); if (kind !== 'foe') hold(); const now = mark();
        if (k > 60 && now.some((v, i) => v > was[i] + 0.05)) return k;
        if (k % 12 === 0) await window.__draw(1); // (each draw is slow here; a blow is seen from the last one)
      }
      return -1;
    }, kind);
    ok(landed >= 0, `${name}: a blow lands (tick ${landed})`);
    let t = 0, seen = 0;
    for (const at of AT) {
      const st = await page.evaluate(([n]) => { window.__go(n); return window.__draw(); }, [t ? at - t : 0]); t = at;
      seen = Math.max(seen, st.smears); draws = Math.max(draws, st.calls);
      await page.screenshot({ path: `${out}/${name}-${String(at).padStart(2, '0')}.png`, clip: { x: 65, y: 270, width: 260, height: 260 } });
    }
    ok(seen > 0, `${name}: the blow draws its smear`);
  }
  ok(draws <= 96, `${name}: ${draws} draws of 96`);
  ok(!errs.length, `${name}: no page or shader errors ${errs.join('; ')}`);
  await ctx.close();
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const jobs = JOBS.slice();
  const worker = async () => { for (let j; (j = jobs.shift());) await run(b, j).catch((e) => ok(false, `${j}: ${e.message}`)); };
  await Promise.all([worker(), worker(), worker()]);
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
