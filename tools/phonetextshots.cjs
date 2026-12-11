// Playtest 11 Dec (phone): clipped text and the hub after Quit, on an iPhone 15 Pro Max (430x932 CSS px).
// 1. The Sealed Jar sign with the hero well to each side of the jar (2D: measured inside the screen; 3D: a shot).
// 2. A Strongroom run with Fill with bots: every banner that shows is measured (inside the screen, clear of the action
//    bar, its sub not cut), plus a forced long fight banner like the panel's "Named: Grist,...".
// 3. Quit run: the hub comes back with the Strongroom card in view and the tier 9 chip whole.
// Usage: npm run build && node tools/phonetextshots.cjs <outDir>
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve('dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const HERO = '/mnt/project-files/horders/skills/balance/heroes-r2/bulwark/hero-t10-0.json';
let bad = 0;
const check = (what, ok) => { console.log(what, ok ? 'ok' : 'FAIL'); if (!ok) bad++; };
const base = () => `http://127.0.0.1:${srv.address().port}/`;
const newPage = async (b, hero, look) => {
  const ctx = await b.newContext({ ...devices['iPhone 15 Pro Max'] });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  if (hero) await ctx.addInitScript((h) => { if (!localStorage.getItem('horders.once')) { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.once', '1'); } }, hero);
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${base()}?seed=4&god=1${look}`);
  await page.waitForFunction(() => !!window.__ember);
  await page.waitForTimeout(900);
  return { ctx, page, errs };
};
const bannerProbe = () => {
  window.__ban = [];
  const take = () => {
    const b = document.querySelector('#banner'); if (!b.classList.contains('show')) return;
    const s = document.querySelector('#bannerSub'); const r = b.getBoundingClientRect();
    const bar = document.querySelector('#actionbar'); const ar = bar.hidden ? null : bar.getBoundingClientRect();
    const over = ar && !(r.bottom <= ar.top || r.top >= ar.bottom || r.right <= ar.left || r.left >= ar.right);
    const key = document.querySelector('#bannerTitle').textContent + ' | ' + s.textContent;
    // Measured once it has shown for 300 ms (its first frame can be placed before the action bar settles).
    window.__seen = window.__seen || {}; window.__seen[key] = window.__seen[key] || performance.now();
    if (performance.now() - window.__seen[key] < 300 || window.__ban.some((x) => x.key === key)) return;
    window.__ban.push({ key, cls: b.className, l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), cut: s.scrollHeight > s.clientHeight + 1 || s.scrollWidth > s.clientWidth + 1, over: !!over, W: innerWidth });
  };
  setInterval(take, 60);
};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const hero = JSON.stringify(Object.assign(JSON.parse(fs.readFileSync(HERO, 'utf8')), { cls: 'bulwark', runs: 30, wins: 20, maxTier: 10 }));
  // 1. The Sealed Jar sign, 2D then 3D.
  for (const look of ['2d', '3d']) {
    const { ctx, page, errs } = await newPage(b, null, look === '2d' ? '&hd2d=0' : '');
    await page.evaluate(() => { const h = window.__ember.hero(); h.runs = Math.max(h.runs, 5); h.wins = Math.max(h.wins ?? 0, 3); h.maxTier = Math.max(h.maxTier, 3); h.level = Math.max(h.level, 6); localStorage.setItem('horders.hero.v1', JSON.stringify(h)); });
    await page.goto(`${base()}?seed=4&god=1${look === '2d' ? '&hd2d=0' : ''}`);
    await page.waitForTimeout(900);
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 60000 });
    for (const side of [-1, 1]) {
      const ok = await page.evaluate((side) => {
        const w = window.__ember.scene().world; const j = w.jar; if (!w.halls || !j) return false;
        for (const p of w.halls.packs) p.state = 'cleared';
        w.player.x = j.x + side * 260; w.player.y = j.y + 40; return true;
      }, side);
      if (!ok) { check(`${look}: a Sealed Jar on this run`, false); break; }
      await page.waitForTimeout(look === '3d' ? 6000 : 1500);
      const m = await page.evaluate(() => {
        const s = window.__ember.scene(); const t = s.jarText; const cam = s.cameras.main;
        const W = s.game.canvas.getBoundingClientRect().width; const k = W / s.game.canvas.width;
        const half = (t.width * t.scaleX) / 2;
        return { text: t.text, vis: t.visible, l: Math.round((t.x - half - cam.worldView.x) * cam.zoom * k), r: Math.round((t.x + half - cam.worldView.x) * cam.zoom * k), W: Math.round(W) };
      });
      console.log(look, side, JSON.stringify(m));
      check(`${look} jar sign on two odds lines`, m.text.split('\n').length === 3);
      if (look === '2d') check(`2d jar sign inside the screen (${m.l}..${m.r} of ${m.W})`, m.vis && m.l >= 0 && m.r <= m.W);
      await page.screenshot({ path: `${out}/pro-${look}-jar-${side < 0 ? 'left' : 'right'}.png` });
    }
    check(`${look} jar page errors ${errs.join('; ')}`, !errs.length);
    await ctx.close();
  }
  // 2 + 3. The Strongroom with bots, its banners, then Quit run and the hub.
  {
    const { ctx, page, errs } = await newPage(b, hero, '&hd2d=0');
    await page.evaluate(() => { const hub = window.__ember.hub(); hub.dungeon = 'hoard'; hub.tier = 9; hub.fillBots = true; hub.render(); });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${out}/pro-hub-before.png` });
    await page.evaluate(bannerProbe);
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 60000 });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/pro-strongroom-intro.png` });
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.warp = 3; });
    await page.waitForTimeout(25000);
    // The panel's cut banner (nmp-035-r.png), forced: a first-meeting tip plus a named foe.
    await page.evaluate(() => window.__ember.scene().hud.banner('The Crock and its Censers', 'Two Censers mend the Crock. Break the Censers first. Named: Grist, Crock (Hardened).'));
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/pro-long-banner.png` });
    const bans = await page.evaluate(() => window.__ban);
    for (const x of bans) {
      console.log(JSON.stringify(x));
      check(`banner "${x.key.slice(0, 50)}" whole and clear of the buttons`, x.l >= 0 && x.r <= x.W && !x.cut && !x.over);
    }
    check('banners seen', bans.length >= 2);
    await page.evaluate(() => { window.__ember.scene().togglePause(true); });
    await page.waitForTimeout(400);
    await page.evaluate(() => document.getElementById('quitBtn').click());
    await page.waitForTimeout(1500);
    const hub = await page.evaluate(() => {
      const dgs = document.querySelector('#tiers .dungeons'); const on = dgs.querySelector('.dg.on'); const d = dgs.getBoundingClientRect(); const c = on?.getBoundingClientRect();
      const row = document.querySelector('#tiers .tierrow'); const t = row.querySelector('button.on'); const rr = row.getBoundingClientRect(); const tr = t?.getBoundingClientRect();
      return { on: on?.dataset.d, card: c && Math.round(c.left) + '..' + Math.round(c.right), dgs: Math.round(d.left) + '..' + Math.round(d.right), cardIn: !!c && c.left >= d.left - 1 && c.right <= d.right + 1, tier: t?.textContent, chipIn: !!tr && tr.left >= rr.left - 1 && tr.right <= rr.right + 1, dots: !!document.querySelector('.dg-dots'), start: document.getElementById('startBtn').textContent, banner: document.querySelector('#banner').classList.contains('show') };
    });
    console.log('hub after quit', JSON.stringify(hub));
    check('hub after Quit: Strongroom card in view', hub.on === 'hoard' && hub.cardIn);
    check('hub after Quit: tier 9 chip whole', hub.tier === '9' && hub.chipIn);
    check('hub after Quit: carousel dots', hub.dots);
    check('hub after Quit: no banner left showing', !hub.banner);
    await page.screenshot({ path: `${out}/pro-hub-after-quit.png` });
    check(`strongroom page errors ${errs.join('; ')}`, !errs.length);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
