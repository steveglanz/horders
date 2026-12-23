// Batch 16 step 5zzzzq: the bots follow your lead (FILL_LEAD), on the real build in 3D at 430x932 and at 320x568 with
// Large text. A Bulwark with Fill bots at the Ashvents t9 boss: (1) standing with nothing pressed dulls the bots' rows
// and says so once; (2) a move brings them back; (3) a job glows their rows gold, floats "Rallied!" and says why once.
// Fails on a page error or a check. Usage: npm run build && node tools/lead5zzzzq.cjs <outDir>
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/lead5zzzzq');
fs.mkdirSync(out, { recursive: true });
const hero = JSON.stringify({ ...JSON.parse(fs.readFileSync(path.join(__dirname, 'heroes/matrix/bulwark/hero-t10.json'), 'utf8')), cls: 'bulwark' });
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(0);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

(async () => {
  const b = await chromium.launch();
  await Promise.all([{ width: 430, height: 932 }, { width: 320, height: 568, large: true }].map(async (vp) => {
    const tag = `${vp.width}x${vp.height}`;
    const ctx = await b.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    await ctx.addInitScript(([s, large]) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.clear(); localStorage.setItem('horders.hero.v1', s); sessionStorage.setItem('seeded', '1');
      if (large) localStorage.setItem('horders.display.v1', JSON.stringify({ text: 'large' }));
    }, [hero, !!vp.large]);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&god=1&tips=1`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.evaluate(() => { const hb = window.__ember.hub(); hb.dungeon = 'ashvents'; hb.tier = 9; hb.fillBots = true; hb.render(); document.getElementById('startBtn').click(); });
    // Clear the rooms fast: every foe but the boss has 1 health, until she is up.
    await page.waitForFunction(() => {
      const s = window.__ember.scene(), w = s?.world; if (!w) return false;
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      if (w.bossUp) { s.autopilot = false; s.warp = 1; return true; }
      s.autopilot = true; s.autoPick = true; s.warp = 8;
      for (const e of w.enemies) if (e.alive && e.hp > 1) e.hp = 1;
      return false;
    }, null, { timeout: 240000, polling: 100 });
    // Nobody falls and she never dies while we look; her banner goes first.
    await page.evaluate(() => { window.__keep = setInterval(() => { const w = window.__ember.scene().world; for (const h of w.heroes) h.player.hp = h.player.maxHp; for (const e of w.enemies) if (e.alive && e.def.rank === 'boss') e.hp = Math.max(e.hp, e.maxHp * 0.9); }, 50); });
    const rows = () => page.evaluate(() => { const w = window.__ember.scene().world, r = [...document.querySelectorAll('#party .pf.bot')], bn = document.getElementById('banner'); return { n: r.length, waits: r.filter((e) => e.classList.contains('waits')).length, gold: r.filter((e) => e.classList.contains('rally') && getComputedStyle(e).borderTopColor === 'rgb(255, 210, 122)').length, word: r.filter((e) => e.classList.contains('missed') && e.querySelector('.pfh').textContent === 'Rallied!').length, banner: bn.classList.contains('show') ? `${document.getElementById('bannerTitle').textContent} | ${document.getElementById('bannerSub').textContent}` : '', botsWait: w.botsWait, rallied: w.rallied }; });
    const till = (f) => page.waitForFunction(f, null, { timeout: 90000, polling: 50 }).then(() => true, () => false);

    // 1. Stand there with nothing pressed.
    ok(await till(() => window.__ember.scene().world.botsWait && document.getElementById('bannerTitle').textContent === 'Your party holds back' && document.getElementById('banner').classList.contains('show')), `${tag}: standing idle says so`);
    const idle = await rows();
    ok(idle.n === 3 && idle.waits === 3 && idle.gold === 0, `${tag}: all three bots' rows go dull ${JSON.stringify(idle)}`);
    const fit = await page.evaluate(() => { const r = document.getElementById('banner').getBoundingClientRect(), s = document.getElementById('bannerSub'); return { l: r.left, r: r.right, cut: s.scrollWidth - s.clientWidth }; });
    ok(fit.l >= 0 && fit.r <= vp.width && fit.cut <= 1, `${tag}: the line fits ${JSON.stringify(fit)}`);
    await page.screenshot({ path: path.join(out, `waits-${tag}.png`) });
    // 2. One step brings them back.
    await page.keyboard.down('d');
    ok(await till(() => !window.__ember.scene().world.botsWait && !document.querySelector('#party .pf.waits')), `${tag}: a move brings them back`);
    // The rooms on the way may have said why already, so the hero is made to have not heard it.
    // 3. A job (as the sim calls it when a blow is caught on the shield), once no banner is up.
    await till(() => !document.getElementById('banner').classList.contains('show'));
    await page.evaluate(() => { const s = window.__ember.scene(), w = s.world, st = w.step, seen = s.hud.tipSeen; s.hud.tipSeen = (id) => id !== 'rally' && seen(id); w.step = function (i) { st.call(w, i); w.step = st; w.rally(0, 'guard'); }; });
    ok(await till(() => !!document.querySelector('#party .pf.rally')), `${tag}: a job rallies the bots`);
    await page.waitForTimeout(150);
    const lit = await rows();
    await page.screenshot({ path: path.join(out, `rally-${tag}.png`) });
    ok(lit.gold === 3 && lit.word === 1 && lit.waits === 0, `${tag}: three gold rows, one "Rallied!" ${JSON.stringify(lit)}`);
    ok(lit.banner.startsWith('Your party rallies'), `${tag}: the first one says why (${lit.banner})`);
    ok(await till(() => !window.__ember.scene().world.rallied && !document.querySelector('#party .pf.rally')), `${tag}: the glow ends with it`);
    ok(!errs.length, `${tag}: no page errors ${errs.join('; ')}`);
    await ctx.close();
  }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
