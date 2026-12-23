// Batch 16 step 5zzs (5zzr panel, small phone): holding an ember turns your basic attack off, and the HUD says so for as
// long as you hold it. In the real build, 2D and 3D, at 430x932 and at 320x568 with Large text, in the Kiln and the
// Coldmarrow (where the tester was): pick an ember up, read the HUD on every frame of the hold, with a warning banner in
// the middle of it, then set the ember down.
//   held    every frame of the hold has a line that says the attack is off, whole and clear of the foe frame
//   where   it also says where to go, except while a more pressing message speaks (client/onemsg.ts)
//   gone    it goes once the ember is set down
// Usage: npm run build && node tools/embercarry5zzs.cjs [outDir]   (DIST=<dir>  VIEWS=2d,3d  SIZES=430x932,320x568  PLACES=kiln,coldmarrow)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/embercarry5zzs'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const list = (v, d) => (process.env[v] || d).split(',');
const SAVE = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);

/** In the page: note what the HUD says on every frame, by whether an ember is in hand. */
const watch = () => {
  const L = window.__L = { held: 0, silent: 0, noWhere: 0, cut: 0, after: 0, still: 0, says: {}, banners: {} };
  const tidy = (e) => (e.textContent || '').replace(/\s+/g, ' ').trim();
  let since = 0, was = null, two = 0;
  const loop = () => {
    const w = window.__ember.scene().world, now = performance.now(), on = w.carrying(w.acting);
    if (on !== was) { was = on; since = now; }
    const b = document.getElementById('banner'), up = b.classList.contains('show') && !b.classList.contains('hush');
    if (up) L.banners[tidy(document.getElementById('bannerTitle')) + ' | ' + tidy(document.getElementById('bannerSub'))] = 1;
    const chip = [...document.querySelectorAll('#buffs > *')].find((e) => /attack off|Skills and Roll only/.test(e.textContent) && e.getClientRects().length);
    // The HUD ticks ten times a second: a hand-over gets 400 ms (a software GPU draws few 3D frames).
    if (now - since > 400 && !window.__off) {
      if (on) {
        L.held++;
        if (!chip) L.silent++; else {
          L.says[tidy(chip)] = 1;
          // Two in a row, over 220 ms: a frame can catch the hand-over from the banner.
          const bare = !up && !/gold line/.test(chip.textContent); two = bare ? two || now : 0; if (bare && now - two > 220) L.noWhere++;
          const words = document.createRange(); words.selectNodeContents(chip);
          const c = chip.getBoundingClientRect(), q = words.getBoundingClientRect(), t = document.getElementById('target').getBoundingClientRect();
          if (q.right > c.right + 1 || q.bottom > c.bottom + 1 || c.right > innerWidth || (t.height && c.bottom > t.top + 1 && c.top < t.bottom)) { L.cut++; L.why = [q, c, t].map((r) => [r.left, r.top, r.right, r.bottom].map(Math.round)); }
        }
      } else if (window.__set) { L.after++; if (chip) L.still++; }
    }
    requestAnimationFrame(loop);
  };
  loop();
};

async function one(b, view, size, place) {
  const tag = `${view} ${size} ${place}`, res = [], ok = (c, m) => res.push([c, `(${tag}) ${m}`]);
  const [W, H] = size.split('x').map(Number);
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([s, d]) => { if (sessionStorage.getItem('seeded')) return; localStorage.clear(); localStorage.setItem('horders.hero.v1', s); localStorage.setItem('horders.display.v1', JSON.stringify(d)); sessionStorage.setItem('seeded', '1'); }, [SAVE, W < 360 ? { text: 'large' } : {}]);
  const page = await ctx.newPage(), errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 60000 });
  // A seed whose map rolled the ember job.
  let found = false;
  for (let seed = 2; seed < 30 && !found; seed++) {
    await page.evaluate(([seed, dungeon]) => { const s = window.__ember.scene(); window.__old = s.world; s.scene.restart({ opts: { seed, dungeon, tier: 3, cls: 'emberwright', halls: true, invulnerable: true }, hud: s.hud, onEnd: () => {} }); }, [seed, place]);
    await page.waitForFunction(() => { const w = window.__ember.scene().world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w && w.state === 'running' && w !== window.__old && w.tick > 0; }, null, { timeout: 60000 });
    found = await page.evaluate(() => window.__ember.scene().world.halls.packs.some((p) => p.job?.kind === 'ember'));
  }
  ok(found, 'a map with the ember job');
  await page.evaluate(watch);
  // Into the room, then onto an ember.
  await page.evaluate(() => { const w = window.__ember.scene().world, pk = w.halls.packs.find((p) => p.job); for (const p of w.halls.packs) if (p !== pk && (p.role === 'A' || p.role === 'B')) p.state = 'cleared'; const e = pk.job.embers[0]; w.player.x = w.player.px = e.x; w.player.y = w.player.py = e.y + 70; });
  await page.waitForFunction(() => window.__ember.scene().world.emberJob, null, { timeout: 8000 }).catch(async () => { throw Error('no ember job woke ' + await page.evaluate(() => { const w = window.__ember.scene().world; return JSON.stringify({ st: w.state, ph: w.phase, t: w.time, x: w.player.x, y: w.player.y, packs: w.halls.packs.map((p) => [p.role, p.state, p.room, p.skipped, p.job?.kind]) }); })); });
  await page.waitForTimeout(1200);
  const shot = (n) => page.screenshot({ path: path.join(out, `${view}-${size}-${place}-${n}.png`) });
  await shot('start');
  await page.evaluate(() => { const w = window.__ember.scene().world, e = w.emberJob.embers[0]; w.player.x = e.x; w.player.y = e.y; });
  const got = await page.waitForFunction(() => window.__ember.scene().world.carrying(0), null, { timeout: 30000 }).then(() => true, () => false);
  ok(got, 'an ember in hand');
  await page.waitForTimeout(2200); await shot('held');
  await page.evaluate(() => window.__ember.scene().hud.warn('Ground Pound!', 'Step out of the red'));
  await page.waitForTimeout(700); await shot('warned');
  await page.waitForTimeout(3500);
  await page.evaluate(() => { const w = window.__ember.scene().world, j = w.emberJob; window.__set = true; w.player.x = j.bx + 30; w.player.y = j.by; });
  await page.waitForFunction(() => !window.__ember.scene().world.carrying(0), null, { timeout: 30000 });
  await page.waitForTimeout(1500); await shot('set');
  const L = await page.evaluate(() => window.__L);
  ok(L.held > 5 && !L.silent, `held: ${L.held} frames, ${L.silent} with nothing about the attack ${JSON.stringify(Object.keys(L.says))}`);
  ok(L.held > 5 && !L.silent && !L.noWhere, `where: ${L.noWhere} frames without where to go and nothing more pressing up`);
  ok(!L.cut, `whole and clear of the foe frame (${L.cut} frames not) ${JSON.stringify(L.why ?? '')}`);
  ok(L.after > 2 && !L.still, `gone once set down (${L.still} of ${L.after} frames still up)`);
  ok(!errs.length, `no page error ${errs.join(' | ')}`);
  res.push([true, `(${tag}) banners seen: ${JSON.stringify(Object.keys(L.banners))}`]);
  await ctx.close();
  return res;
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const jobs = list('VIEWS', '2d,3d').flatMap((v) => list('SIZES', '430x932,320x568').flatMap((s) => list('PLACES', 'kiln,coldmarrow').map((p) => [v, s, p])));
  let bad = 0;
  await Promise.all([0, 1].map(async () => {
    for (let j = jobs.shift(); j; j = jobs.shift()) for (const [c, m] of await one(b, ...j).catch((e) => [[false, `(${j.join(' ')}) ${e.message.split('\n')[0]}`]])) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
  }));
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})();
