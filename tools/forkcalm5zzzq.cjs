// Batch 16 step 5zzzq (5zzzm panel, casual at Ashvents t9: "calm the boss screen, one instruction at a time"), in the real
// build in 3D at 430x932 and 320x568 with Large text: a bot party fights Cousin Fork for SECS game seconds, split in two and
// with every Fury move on, and every step is read:
//   turns  no two of her moves are ever up together (main: up to four);
//   words  each move says its answer once, whole on the screen.
// Usage: npm run build && node tools/forkcalm5zzzq.cjs [outDir]   (DIST=<dir> SIZES= VIEW=2d SECS=75; about 1 min)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/forkcalm5zzzq'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist'), SIZES = (process.env.SIZES || '430x932,320x568').split(','), v3 = process.env.VIEW !== '2d', SECS = Number(process.env.SECS || 75);
const SAVE = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => { const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname)); const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(0);

async function one(b, size) {
  const res = [], ok = (c, m) => res.push([!!c, `(${size}) ${m}`]);
  const [W, H] = size.split('x').map(Number);
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort()); await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([h, large]) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify(large ? { text: 'large' } : {})); }, [SAVE, W < 400]);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${v3 ? 1 : 0}&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 }); await page.waitForTimeout(500);
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 90000 });
  await page.evaluate(() => { const s = window.__ember.scene(); window.__old = s.world;
    s.scene.restart({ opts: { seed: 5, invulnerable: true, cls: 'bulwark', dungeon: 'ashvents', tier: 9, omens: [], halls: false, route: ['ysmeret'], fillBots: 3, party: [{ cls: 'lumen', name: 'Lumen (bot)' }, { cls: 'duskblade', name: 'Cutwick (bot)' }, { cls: 'emberwright', name: 'Emberwright (bot)' }] }, hud: s.hud, onEnd: () => {} }); });
  await page.waitForFunction(() => window.__ember.scene().world !== window.__old, null, { timeout: 30000 });
  await runStarted(page, { ticks: 3 });
  if (v3) await page.waitForFunction(() => window.__ember.look3d(), null, { timeout: 90000 });
  await page.waitForFunction(() => { const w = window.__ember.scene().world; return w.phase === 'fight' && w.enemies[w.bossIndex]?.alive; }, null, { timeout: 60000 });
  await page.exposeFunction('__snap', (n) => page.screenshot({ path: path.join(out, `${size}-${n}.png`) }).then(() => true));
  await page.evaluate(() => {
    const s = window.__ember.scene(), w = s.world, e = w.enemies[w.bossIndex]; s.autopilot = s.autoPick = true;
    w.furyStep = 4; e.hp = e.maxHp * 0.53;
    const q = window.__q = { from: w.time, most: 0, pile: {}, met: {}, said: {}, cut: [] };
    const up = () => {
      const u = new Set();
      for (const f of w.enemies) if (f.alive && f.kind === 'ysmeret' && f.castId) u.add(f.castId);
      if (w.tgMarkT > 0) u.add('mark');
      if (w.forkLeapF >= 0) u.add('leap');
      for (const t of w.telegraphs) if (t.alive) { if (t.kind === 'soak') u.add('vents'); else if (t.art === 'tine') u.add('tines'); else if (t.art === 'flame' && w.forkLeapF < 0) u.add(t.r > 50 ? 'lash' : 'bridge'); }
      return [...u].sort();
    };
    const step = w.step.bind(w);
    w.step = (...a) => {
      const r = step(...a);
      // Held above her end, so the fight lasts.
      if (w.ysStage === 2) w.ysPool = Math.max(w.ysPool, e.maxHp * 0.3);
      const u = up(); for (const k of u) q.met[k] = 1;
      q.most = Math.max(q.most, u.length); if (u.length > 1) q.pile[u.join('+')] = (q.pile[u.join('+')] || 0) + 1;
      return r;
    };
    const warn = s.hud.warn.bind(s.hud);
    s.hud.warn = (t, sub, ...a) => {
      warn(t, sub, ...a);
      const k = t.replace(/!$/, ''); q.said[k] = (q.said[k] || 0) + 1;
      if (q.said[k] > 1) return;
      setTimeout(() => {
        const el = document.getElementById('bannerSub'); if (el.textContent !== sub) return;
        const z = document.createRange(); z.selectNodeContents(el); const g = z.getBoundingClientRect(), p = document.getElementById('banner').getBoundingClientRect();
        if (g.left < p.left - 1 || g.right > p.right + 1 || g.bottom > p.bottom + 1 || g.right > innerWidth) q.cut.push(k);
        window.__snap(k.replace(/\W+/g, '-'));
      }, 350);
    };
  });
  await page.waitForFunction((n) => { const s = window.__ember.scene(); return s.world.time - window.__q.from > n || s.world.state === 'ended'; }, SECS, { timeout: 240000, polling: 250 });
  const q = await page.evaluate(() => window.__q);
  // Bellow Slam on you says "Anvil Skin now" each time that is ready to press (step 5zzzv).
  // A move that just took a big hit out of you says its answer again, so a bot that is hit may hear one twice.
  const FORK = ['Bellow Slam', 'Scatter Embers', 'Split Flame', 'Third Tine', 'Flame Bridge', 'Tine Lash'];
  ok(Object.keys(q.met).length >= 6 && q.most === 1, `turns: one of her moves up at a time (most ${q.most}; met ${Object.keys(q.met).join(', ')}; piles ${JSON.stringify(q.pile)})`);
  ok(FORK.every((k) => q.said[k] >= 1 && q.said[k] <= (k === 'Bellow Slam' ? 9 : 2)) && !q.cut.length, `words: each move says its answer, once or once more after a big hit, whole ${JSON.stringify(q.said)} cut: ${q.cut.join(', ') || 'none'}`);
  ok(!errs.length, `no page errors ${errs.slice(0, 2).join(' | ')}`);
  await ctx.close();
  return res;
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const all = await Promise.all(SIZES.map((s) => one(b, s).catch((e) => [[false, `(${s}) ${e.message.split('\n')[0]}`]])));
  await b.close(); srv.close();
  let bad = 0;
  for (const [c, m] of all.flat()) { console.log(`${c ? 'ok   ' : 'FAIL '}${m}`); if (!c) bad++; }
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
