// Films a hero's moves in a real Kiln fight in the 3D look: a walk, a stand-up fight, the dodge roll and each ability
// button, stepped by hand at 30 frames a second so a slow machine films the same thing. Writes <out>/<cls>/NNN.png
// (cropped round the hero) and marks.json (which frames show which move), and fails if a move never showed its own frames.
// Usage: npm run build && node tools/heromoves.cjs <outDir>   (CLS=bulwark,duskblade DIST= DSF=2 for pictures to show, about
// four times slower; NOCHECK=1 for an older build)
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots/heromoves';
const dist = process.env.DIST || 'dist';
const CLS = (process.env.CLS || 'bulwark,duskblade,lumen,slagbinder').split(',');
const W = 150, H = 130; // css px round the hero
const srv = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  const f = path.join(dist, p === '/hd2d.js' ? 'hd2d.js' : 'index.html');
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' });
  r.end(fs.readFileSync(path.resolve(f)));
}).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const fails = [];
  await Promise.all(CLS.map(async (cls) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: Number(process.env.DSF) || 1, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.addInitScript((h) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full' })); }, fs.readFileSync(path.resolve(__dirname, 'heroes/hero-t8.json'), 'utf8'));
    const page = await ctx.newPage();
    page.on('pageerror', (e) => fails.push(`${cls}: page error: ${e.message}`));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&god=1&hd2d=1`);
    await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
    await page.evaluate((cls) => {
      const s = window.__ember.scene(); s.game.loop.sleep(); window.__T = performance.now();
      let r = 12345; Math.random = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648);
      window.__step = (n) => { const s = window.__ember.scene(); for (let k = 0; k < n; k++) { window.__T += 1000 / 30; s.game.step(window.__T, 1000 / 30); } };
      s.scene.restart({ opts: { cls, dungeon: 'kiln', tier: 2, invulnerable: true, seed: 3 }, hud: s.hud, onEnd: () => {} });
    }, cls);
    for (let k = 0; k < 3000; k++) {
      if (await page.evaluate(() => { window.__step(1); const s = window.__ember.scene(); return !!(s?.world?.tick > 2 && s.hd2d); })) break;
      await page.waitForTimeout(20);
    }
    await page.evaluate(() => {
      const s = window.__ember.scene(), w = s.world; s.autopilot = false; s.warp = 1;
      s.readInput = () => ({ x: window.__walk || 0, y: 0 });
      window.__foes = ['cinderBrute', 'cinderhound'].map((k, i) => w.spawn(k, w.player.x + 170 + i * 20, w.player.y - 14 + i * 34));
      window.__step(20);
    });
    // [name, frames, button (4 = the roll), stick]
    const PLAN = [['walk', 18, -1, 1], ['fight', 24, -1, 0], ['roll', 14, 4, 1], ['walk back', 14, -1, -1], ['q', 20, 0, 0], ['fight', 8, -1, 0], ['e', 18, 1, 1], ['fight', 8, -1, 0], ['r', 22, 2, 0], ['f', 18, 3, 0], ['walk on', 12, -1, 1]];
    const dir = path.join(out, cls); fs.mkdirSync(dir, { recursive: true });
    const marks = []; let n = 0;
    for (const [name, len, slot, walk] of PLAN) {
      const shots = await page.evaluate(({ len, slot, walk, W, H }) => {
        const s = window.__ember.scene(), w = s.world, p = w.player, pics = [];
        window.__walk = walk;
        const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const k = c.getContext('2d'); k.imageSmoothingEnabled = false;
        if (slot >= 0) { p.cds = p.cds.map(() => 0); p.gcd = 0; p.heat = 75; p.rollCd = 0; }
        for (let i = 0; i < len; i++) {
          if (w.state === 'draft') w.choose(0);
          for (const f of window.__foes) if (w.enemies[f]) w.enemies[f].hp = w.enemies[f].maxHp = 1e6;
          if (i === 1 && slot >= 0) { const real = s.readInput; s.readInput = () => { s.readInput = real; return { ...real(), ...(slot === 4 ? { roll: true } : { cast: slot }) }; }; }
          window.__step(1);
          const v = [...document.querySelectorAll('canvas')].map((c) => [c, c.getContext('webgl2')]).find(([c, g]) => g && c !== s.game.canvas)?.[0];
          const q = s.hd2d.project(p.x, p.y), r = v.getBoundingClientRect(), z = v.width / r.width;
          k.fillStyle = '#000'; k.fillRect(0, 0, c.width, c.height);
          k.drawImage(v, (q.x - r.left - W / 2) * z, (q.y - r.top - H * 0.72) * z, W * z, H * z, 0, 0, W * 2, H * 2);
          pics.push([c.toDataURL('image/png').split(',')[1], s.hd2d.heroPose?.(0) ?? '']);
        }
        return pics;
      }, { len, slot, walk, W, H });
      const poses = shots.map(([, p]) => p);
      for (const [px] of shots) fs.writeFileSync(path.join(dir, `${String(n++).padStart(3, '0')}.png`), Buffer.from(px, 'base64'));
      marks.push({ name, from: n - len, to: n, poses });
      const want = name === 'roll' ? /:roll/ : slot >= 0 ? (cls === 'lumen' || cls === 'emberwright' ? /:cast/ : new RegExp(`:${name}\\d`)) : name === 'walk' && cls === 'slagbinder' ? /:low/ : null;
      const seen = new Set(poses.filter((p) => want?.test(p)));
      if (want && !process.env.NOCHECK && seen.size < 3) fails.push(`${cls} ${name}: only ${seen.size} of its own frames showed (${[...new Set(poses)].join(' ')})`);
    }
    fs.writeFileSync(path.join(dir, 'marks.json'), JSON.stringify(marks));
    console.log(cls, n, 'frames');
    await ctx.close();
  }));
  for (const f of fails) console.log('FAIL', f);
  console.log(fails.length ? `${fails.length} FAILED` : 'ALL PASS');
  await b.close(); srv.close(); process.exitCode = fails.length ? 1 : 0;
})();
