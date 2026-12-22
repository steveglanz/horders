// Batch 16 step 5zs part 2 (roadmap.md; 5zr panel, co-op duo: "make the healer matter: let me heal a friend"): as the
// Lumen in a bot-filled party, tap a friend's party row on a phone. Checks: the tap aims (World player.healAim), the row
// reads "Aimed" with its ring, the ding names the heal, the stick doesn't move; Radiant Burst then heals the friend
// HEAL_AIM.share of their health from beyond the burst and spends the aim; a second tap takes an aim off. Shots at
// 390x844 and 320x568. Fails on a page error or a check. Usage: npx vite build && node tools/healaim5zs.cjs <outDir>
//   (DIST=dist; HERO = a save to play as a Lumen, default the casual panel's Bulwark save or tools/heroes/hero-t4.json)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/healaim5zs');
fs.mkdirSync(out, { recursive: true });
const CASUAL = '/mnt/project-files/horders/playtesters/reports/2026-12-19-batch16/heroes/casual-bulwark-l10.json';
const heroFile = process.env.HERO || (fs.existsSync(CASUAL) ? CASUAL : 'tools/heroes/hero-t4.json');
const hero = JSON.stringify({ ...JSON.parse(fs.readFileSync(path.resolve(heroFile), 'utf8')), cls: 'lumen' });
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

(async () => {
  const b = await chromium.launch();
  for (const vp of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
    const tag = `${vp.width}x${vp.height}`;
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    await ctx.addInitScript((s) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.clear(); localStorage.setItem('horders.hero.v1', s); sessionStorage.setItem('seeded', '1');
    }, hero);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=0&god=1`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(800);
    await page.evaluate(() => { const hb = window.__ember.hub(); hb.dungeon = 'ashvents'; hb.tier = 9; hb.fillBots = true; hb.render(); document.getElementById('startBtn').click(); });
    await page.waitForFunction(() => { const w = window.__ember.scene()?.world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w?.state === 'running' && w.tick > 20; }, null, { timeout: 120000, polling: 200 });
    // A friend at 40%, out of Radiant Burst's reach but inside the Lumen's; no foes, so nothing else moves health.
    const j = await page.evaluate(() => {
      const w = window.__ember.scene().world;
      for (const e of w.enemies) e.alive = false;
      const k = w.heroes.findIndex((_, i) => i !== w.acting);
      const q = w.heroData(k).player; q.hp = q.maxHp * 0.4; q.x = w.player.x + w.burstRadius + 80; q.y = w.player.y;
      return k;
    });
    await page.waitForTimeout(300);
    const box = await page.evaluate((k) => { const r = document.querySelector(`#party .pf[data-h="${k}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, h: r.height }; }, j);
    await page.touchscreen.tap(box.x, box.y);
    await page.waitForTimeout(250);
    const a = await page.evaluate((k) => {
      const s = window.__ember.scene(), w = s.world, el = document.querySelector(`#party .pf[data-h="${k}"]`);
      return { me: w.heroes[w.acting].cls, aim: w.player.healAim, aimed: el.classList.contains('aimed'), mark: el.querySelector('.pfd').textContent, ding: document.getElementById('ding').textContent, stick: s.stickVec.x !== 0 || s.stickVec.y !== 0, tagFits: el.querySelector('.pfd').getBoundingClientRect().right <= el.getBoundingClientRect().right + 0.5, nameW: Math.round(el.querySelector('.pfn b').getBoundingClientRect().width), cut: el.querySelector('.pfn b').scrollWidth > el.querySelector('.pfn b').clientWidth };
    }, j);
    await page.evaluate(() => window.__ember.scene().scene.pause());
    await page.screenshot({ path: path.join(out, `aimed-${vp.width}.png`) });
    await page.evaluate(() => window.__ember.scene().scene.resume());
    ok(a.me === 'lumen' && a.aim === j && a.aimed && a.mark === 'Aimed' && a.tagFits && !a.cut, `${tag}: tapping the row (${Math.round(box.h)} px tall) aims at hero ${j} ${JSON.stringify(a)}`);
    ok(/^Next .+ heals .+/.test(a.ding), `${tag}: the ding names the heal: "${a.ding}"`);
    ok(!a.stick, `${tag}: the tap didn't move the stick`);
    // Radiant Burst (Q): the friend beyond the burst heals HEAL_AIM.share of their health and the aim is spent.
    const before = await page.evaluate((k) => { const q = window.__ember.scene().world.heroData(k).player; return { hp: q.hp, max: q.maxHp }; }, j);
    await page.evaluate(() => { const w = window.__ember.scene().world; w.player.heat = Math.max(w.player.heat, 100); window.__ember.scene().cast(0); });
    await page.waitForFunction(() => window.__ember.scene().world.player.healAim === undefined, null, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(120);
    const c = await page.evaluate((k) => { const w = window.__ember.scene().world, q = w.heroData(k).player, el = document.querySelector(`#party .pf[data-h="${k}"]`); return { hp: q.hp, aim: w.player.healAim, aimed: el.classList.contains('aimed') }; }, j);
    await page.evaluate(() => window.__ember.scene().scene.pause());
    await page.screenshot({ path: path.join(out, `healed-${vp.width}.png`) });
    await page.evaluate(() => window.__ember.scene().scene.resume());
    const share = (c.hp - before.hp) / before.max;
    ok(c.aim === undefined && !c.aimed && share >= 0.14, `${tag}: Radiant Burst healed the aimed friend ${(share * 100).toFixed(1)}% from beyond the burst, aim spent`);
    // Tap twice: on, then off.
    await page.touchscreen.tap(box.x, box.y); await page.waitForTimeout(200);
    const on = await page.evaluate(() => window.__ember.scene().world.player.healAim);
    await page.touchscreen.tap(box.x, box.y); await page.waitForTimeout(200);
    const off = await page.evaluate(() => ({ aim: window.__ember.scene().world.player.healAim, ding: document.getElementById('ding').textContent }));
    ok(on === j && off.aim === undefined && off.ding === 'Heal aim off', `${tag}: a second tap takes the aim off ${JSON.stringify({ on, ...off })}`);
    ok(!errs.length, `${tag}: no page errors ${errs.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
