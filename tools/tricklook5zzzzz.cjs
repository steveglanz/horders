// Batch 16 step 5zzzzz: can a player see a skill trick work? Each of the ten, in the 3D look, with no Spark held: the same
// fight at the same tick, wearing the trick (bottom row) and not (top row), from the press on. Writes one sheet a trick, to
// look at. Fails when the trick draws nothing the plain skill doesn't (as every one did before this step), over 96 draws, or
// on a page or shader error. (How many pixels differ was tried and says nothing: hit flashes and light move more of them.)
//   npm run build && node tools/tricklook5zzzzz.cjs [outDir]   (DIST=<dir>; ONLY=brushFire,pokerStep; PLACE=kiln; about a minute, three at a time; DSF=2 for pictures)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/tricklook'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist'), place = process.env.PLACE || 'kiln';
/** Per trick: its class, the presses (skill slots) and the ticks run after each press but the last. */
const TRICKS = {
  brushFire: ['emberwright', [0, 0], 20], pokerStep: ['emberwright', [1], 0], redSpill: ['duskblade', [2], 0], shearSpin: ['duskblade', [0], 0],
  rimRush: ['bulwark', [1, 0], 14], spikeBloom: ['bulwark', [2], 0], noonFlash: ['lumen', [0], 0], lampWalk: ['lumen', [2, 0], 30],
  crackLine: ['slagbinder', ['charge'], 0], hotCoat: ['slagbinder', [0], 0],
  // Batch 20 step 2: a chest's tricks. (Live Wick needs a kill and Spare Taper a spent charge: this room has neither.)
  'indraught:0': ['duskblade', [0], 0], 'spiltCoals:0': ['emberwright', [0], 0], 'kilnThump:2': ['duskblade', [2], 0], 'quickDraught:1': ['duskblade', [1], 0],
  'slipCoat:0': ['bulwark', [0], 0], 'wetClay:0': ['lumen', [0], 0], 'lentHeat:0': ['slagbinder', [0], 0], 'fastBellows:2': ['slagbinder', [2], 0],
};
const ONLY = (process.env.ONLY || Object.keys(TRICKS).join()).split(',');
/** Ticks after the last press at which a frame is taken. */
const AT = [1, 4, 8, 13];
const W = 390, H = 600, DSF = +(process.env.DSF || 1), CUT = { x: 25, y: 90, w: 340, h: 400 };
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x').pathname, f = path.join(dist, u), g = fs.existsSync(f) && !fs.statSync(f).isDirectory() ? f : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': g.endsWith('.js') ? 'text/javascript' : g.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(g));
}).listen(0);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

async function worker(b, classes) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, isMobile: true, hasTouch: true });
  await ctx.route(/supabase\.co|challenges\.cloudflare/, (r) => r.abort());
  await ctx.addInitScript((h) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full' })); }, fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8'));
  const page = await ctx.newPage(); let errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (/THREE\.WebGLProgram|Shader Error/.test(m.text())) errs.push(m.text().slice(0, 600)); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=3&hd2d=1&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub() && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world && window.__ember.scene().hd2d, null, { timeout: 60000, polling: 100 });
  // From here on nothing draws by itself: each frame is stepped by hand, and read off the 3D canvas in the same breath.
  await page.evaluate(() => { const g = window.__ember.scene().game; g.loop.stop(); window.__t = performance.now(); window.__draw = (n = 1, ms = 16) => { for (let k = 0; k < n; k++) { window.__t += ms; g.step(window.__t, ms); } return window.__ember.scene().hd2d?.stats(); }; });
  for (let cls; (cls = classes.shift());) {
    await page.evaluate(([cls, dungeon]) => {
      const s = window.__ember.scene(); window.__old = s.world; s.warp = 1;
      s.scene.restart({ opts: { seed: 3, dungeon, tier: 3, halls: true, invulnerable: true, cls }, hud: s.hud, onEnd: () => {} });
    }, [cls, place]);
    await page.waitForFunction(() => { window.__draw(); const s = window.__ember.scene(), w = s?.world; if (!w || w === window.__old || !s.hd2d) return false; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w.state === 'running' && w.tick > 5; }, null, { timeout: 60000, polling: 20 });
    await page.evaluate(() => {
      const s = window.__ember.scene(), w = s.world, p = w.heroData(0).player, pk = w.halls.packs[0]; s.warp = 0; s.autopilot = false;
      window.__warm = false;
      const O = [pk.x, pk.y + 60], AT = [[95, 0], [130, -60], [120, 55], [-105, -20]]; let near = [];
      // A few foes round your hero, the rest far off. They neither move nor die.
      const pin = () => near.forEach((e, i) => { [e.x, e.y] = AT[i] ? [O[0] + AT[i][0], O[1] + AT[i][1]] : [O[0] + 1500, O[1]]; e.px = e.x; e.py = e.y; e.hp = e.maxHp; e.stunT = 9; e.castId = null; });
      // Every tick's events go to the scene by hand: at warp 0 it steps nothing itself.
      window.__go = (n, input = {}) => { for (let k = 0; k < n; k++) { if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); w.talents = {}; w.step([{ x: 0, y: 0, ...input }]); for (const e of w.events) window.__said[e.type] = (window.__said[e.type] ?? 0) + 1; s.handleEvents(w.events); w.flareVents.length = 0; pin(); } };
      /** The room as it was, your hero wearing `trick` or none; then the presses, `gap` ticks apart. */
      window.__row = (trick, presses, gap, walk) => {
        window.__said = {};
        // The same sparks and splinters in both rows.
        let r = 7; Math.random = () => ((r = (r * 16807) % 2147483647) / 2147483647);
        const back = () => { p.x = p.px = O[0]; p.y = p.py = O[1]; };
        back(); w.step([{ x: 0, y: 0 }]);
        if (!near.length) { for (const [dx, dy] of AT) w.spawn(w.enemies.find((e) => e.alive).kind, O[0] + dx, O[1] + dy); near = w.enemies.filter((e) => e.alive); near.forEach((e) => { e.hp = e.maxHp = 1e7; }); }
        p.trick = undefined; p.sanctT = p.bastionT = p.rushT = 0; near.forEach((e) => { e.burnT = 0; e.brittleUntil = 0; }); pin();
        window.__go(50); back(); w.flareVents.length = 0; w.telegraphs.length = 0; s.shapes.length = 0; s.floats.forEach((f) => { f.life = 0; f.txt.setVisible(false); });
        p.trick = trick;
        presses.forEach((slot, k) => {
          if (k) window.__go(gap);
          if (k && walk) { p.x = p.px = O[0] - 70; p.y = p.py = O[1] + 50; }
          if (k === presses.length - 1) { window.__draw(window.__warm ? 6 : 40, 100); window.__warm = true; window.__said = {}; }
          p.heat = 60; p.cds = p.cds.map(() => 0); p.volleyT = 0.6; p.swings = 0;
          if (slot === 'charge') { window.__go(60, { hold: 0 }); p.volleyT = 2; window.__go(1); } else window.__go(1, { cast: slot, x: slot === 1 ? 1 : 0 });
        });
      };
    });
    for (const id of ONLY.filter((x) => TRICKS[x][0] === cls)) {
      const [, presses, gap] = TRICKS[id]; errs = [];
      const shots = [[], []], said = [], lit = [[], []]; let draws = 0;
      for (const on of [0, 1]) {
        await page.evaluate(([t, p, g, k]) => window.__row(t, p, g, k), [on ? id : undefined, presses, gap, id === 'lampWalk']);
        let t = 1;
        for (const n of AT) {
          const st = await page.evaluate(([n, W, C, DSF]) => {
            if (n) window.__go(n);
            const st = window.__draw(), src = document.querySelector('canvas.hd2d-canvas'), k = src.width / W, cut = document.createElement('canvas');
            cut.width = C.w * DSF; cut.height = C.h * DSF; cut.getContext('2d').drawImage(src, C.x * k, C.y * k, C.w * k, C.h * k, 0, 0, cut.width, cut.height);
            return { calls: st.calls, smears: st.smears, png: cut.toDataURL('image/png').split(',')[1] };
          }, [n - t, W, CUT, DSF]); t = n;
          draws = Math.max(draws, st.calls); shots[on].push(st.png); lit[on].push(st.smears);
        }
        said[on] = await page.evaluate(() => JSON.stringify(window.__said));
      }
      // Both rows on one sheet.
      const sheet = await page.evaluate(async ([shots, W, H]) => {
        const img = (b) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + b; });
        const c = document.createElement('canvas'); c.width = W * shots[0].length; c.height = H * 2; const g = c.getContext('2d');
        for (const [y, row] of shots.entries()) for (const [x, b] of row.entries()) g.drawImage(await img(b), x * W, y * H);
        return c.toDataURL('image/jpeg', 0.9).split(',')[1];
      }, [shots, CUT.w * DSF, CUT.h * DSF]);
      fs.writeFileSync(`${out}/${id}.jpg`, Buffer.from(sheet, 'base64'));
      ok(lit[1].some((n, i) => n > lit[0][i]), `${id}: draws a look of its own (blows' light by frame ${lit[1].join(' ')}, plain skill ${lit[0].join(' ')})`);
      if (process.env.SAID) console.log(`     without ${said[0]}\n     with    ${said[1]}`);
      ok(draws <= 96, `${id}: ${draws} draws of 96`);
      ok(!errs.length, `${id}: no page or shader errors ${errs.join('; ')}`);
    }
  }
  await ctx.close();
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const jobs = [...new Set(ONLY.map((x) => TRICKS[x][0]))];
  await Promise.all([0, 1, 2].map(() => worker(b, jobs).catch((e) => ok(false, e.message))));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
