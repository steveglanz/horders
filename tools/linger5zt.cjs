// Batch 16 step 5zt (5zr panel, 20 Dec 2026): text that lingered over the fight, checked on a phone (320x568, Large text).
//   leveltip  a long press on the Run Lv badge (held past the 380 ms hold) opens its tip; it closes on its own within ~6 s
//             (main: the hold path swallowed the tap, so nothing closed it: the kid's tip stayed 12 s over the Urn Warden)
//   toast     a loot toast while a coach line shows in the bottom corner stands above the line, not under it
//   hint      the "Shielded" line closes 3 s after the shield is gone (was its full 6 s), and still shows at 2 s
//   name      a hit name over your hero moves up past the door guard's gold chevron (and the way-on arrow) instead of sitting behind it
//   banner    a room banner in a fight starts below the foe frame (the panel's faded "Visitors" was mid fade-out)
// Fails on a page error or a check below. Usage: npx vite build && node tools/linger5zt.cjs <outDir>
//   (KINDS=leveltip,toast,...  SIZE=320x568  TEXT=large|normal)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/linger5zt');
fs.mkdirSync(out, { recursive: true });
const hero = fs.readFileSync(path.resolve('tools/heroes/hero-h10-keys.json'), 'utf8');
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
const KINDS = process.env.KINDS ? process.env.KINDS.split(',') : ['leveltip', 'toast', 'hint', 'name', 'banner'];
const [W, H] = (process.env.SIZE || '320x568').split('x').map(Number);
const TEXT = process.env.TEXT || 'large';
const box = (r) => r && { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) };
const hit = (a, b) => !!a && !!b && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;

(async () => {
  const b = await chromium.launch();
  let bad = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  for (const kind of KINDS) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.addInitScript(([s, text]) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.clear(); localStorage.setItem('horders.hero.v1', s); sessionStorage.setItem('seeded', '1');
      localStorage.setItem('horders.display.v1', JSON.stringify({ text }));
    }, [hero, TEXT]);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    const tips = kind === 'toast' || kind === 'hint';
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0&god=1${tips ? '&tips=1' : ''}`);
    await page.waitForFunction(() => !!window.__ember?.hub());
    await page.waitForTimeout(800);
    const tag = `${W}x${H}-${TEXT}-${kind}`;
    const shot = (n = '') => page.screenshot({ path: path.join(out, `${tag}${n}.png`) });
    const startRun = async (tier = 15) => {
      await page.evaluate((t) => { const hb = window.__ember.hub(); hb.dungeon = 'kiln'; hb.tier = t; hb.render(); document.getElementById('startBtn').click(); }, tier);
      await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 20, null, { timeout: 30000 });
      await page.evaluate(() => {
        const w = window.__ember.scene().world; const step = w.step.bind(w); window.__inj = [];
        w.step = (...a) => { const r = step(...a); if (window.__inj.length) for (const f of window.__inj.splice(0)) f(w); return r; };
      });
    };
    const inject = (fn) => page.evaluate((src) => { window.__inj.push(new Function('w', src)); }, fn);
    const gameWait = async (sec) => { const t0 = await page.evaluate(() => window.__ember.scene().world.time); await page.waitForFunction((t) => window.__ember.scene().world.time >= t, t0 + sec, { timeout: 30000 }); };
    // Every coach line but `keep` counts as said, so the one under test comes when its thing shows.
    const onlyTip = (keep) => page.evaluate((k) => {
      const c = window.__ember.scene().hud.coach;
      c.step = 'done';
      c.seenTips = new Set(['red', 'gold', 'nokick', 'plant', 'plant2', 'plant3', 'parry', 'parryKeys', 'heat', 'heatHow', 'stopsCast', 'omens', 'shielded', 'stored', 'ward', 'warded', 'gear', 'planted'].filter((x) => x !== k));
      c.tip = ''; c.hide();
    }, keep);
    if (kind === 'leveltip') {
      await startRun(1);
      const cdp = await ctx.newCDPSession(page);
      const r = await page.evaluate(() => { const q = document.getElementById('level').getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x, y: r.y }] });
      await page.waitForTimeout(600);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      const open = await page.evaluate(() => !document.getElementById('tip')?.hidden && /Run level/.test(document.getElementById('tip')?.textContent ?? ''));
      await shot('-open');
      await page.waitForTimeout(6600);
      const still = await page.evaluate(() => !document.getElementById('tip')?.hidden);
      await shot('-after');
      ok(open, `(${tag}) a long press on Run Lv opens its tip`);
      ok(!still, `(${tag}) the tip closed on its own within 6.6 s`);
    } else if (kind === 'toast') {
      await startRun(15);
      await onlyTip('omens');
      await page.waitForFunction(() => !document.getElementById('coach')?.hidden && /Omens/.test(document.getElementById('coach')?.textContent ?? ''), null, { timeout: 20000 });
      await page.evaluate(() => window.__ember.scene().hud.toast({ name: 'Frozen Locket', rarity: 'rare' }, false, 0));
      await page.waitForTimeout(400);
      const r = await page.evaluate(() => ({ coach: document.getElementById('coach').querySelector('span').getBoundingClientRect().toJSON(), toast: document.querySelector('#toasts .toast:last-child')?.getBoundingClientRect().toJSON() }));
      await shot();
      const c = box(r.coach), t = box(r.toast);
      ok(!!t && t.b <= c.t + 1, `(${tag}) the toast stands above the coach line ${JSON.stringify({ coach: c, toast: t })}`);
      // The line gone, the toasts drop back to the corner.
      await page.evaluate(() => { const c = window.__ember.scene().hud.coach; c.tipUntil = 0; c.hide(); });
      await page.waitForTimeout(100);
      const lifted = await page.evaluate(() => document.body.classList.contains('coachLift'));
      ok(!lifted, `(${tag}) the lift goes with the line`);
    } else if (kind === 'hint') {
      await startRun(15);
      // Word lines come in a fight: walk into the first room's.
      await page.evaluate(() => { window.__ember.scene().autopilot = true; });
      await page.waitForFunction(() => window.__ember.scene().world.phase === 'fight', null, { timeout: 30000 });
      await page.evaluate(() => { window.__ember.scene().autopilot = false; });
      await onlyTip('shielded');
      await inject('w.player.shieldT = 0.3');
      await page.waitForFunction(() => /Shielded/.test(document.getElementById('coach')?.textContent ?? '') && !document.getElementById('coach').hidden, null, { timeout: 20000 });
      await gameWait(2);
      const at2 = await page.evaluate(() => !document.getElementById('coach').hidden && /Shielded/.test(document.getElementById('coach').textContent));
      await shot('-2s');
      await gameWait(1.5);
      const at35 = await page.evaluate(() => !document.getElementById('coach').hidden && /Shielded/.test(document.getElementById('coach').textContent));
      await shot('-3.5s');
      ok(at2, `(${tag}) "Shielded" line still up 2 s in (time to read)`);
      ok(!at35, `(${tag}) "Shielded" line gone 3.5 s in, the shield long over (was 6 s)`);
    } else if (kind === 'name') {
      await startRun(15);
      // The guard's chevron, as hallsview.ts places it over a foe's head, put right where your hit name floats.
      await page.evaluate(() => {
        const s = window.__ember.scene(); const h = s.halls; const cam = s.cameras.main;
        h.drawGuard = function () {
          const rect = s.game.canvas.getBoundingClientRect(); const zc = cam.zoom * (rect.width / s.game.canvas.width);
          const x = (s.player.x - cam.worldView.x) * zc, y = (s.player.y - 72 - cam.worldView.y) * zc;
          this.guardAt = { l: x - 18, r: x + 18, t: y - 30, b: y + 8 };
          // The page's chevron itself, moved there too, so the shot shows what is checked.
          this.guardMark.hidden = false;
          this.guardMark.style.transform = `translate(${rect.left + x}px, ${rect.top + y}px) rotate(90deg)`;
        };
      });
      await gameWait(0.2);
      await inject("w.events.push({ type: 'playerHurt', amount: 60, hero: w.acting, name: 'Ground Pound!' })");
      await gameWait(0.3);
      await page.evaluate(() => window.__ember.scene().scene.pause());
      const r = await page.evaluate(() => {
        const s = window.__ember.scene(); const cam = s.cameras.main; const g = s.halls.guardAt;
        const rect = s.game.canvas.getBoundingClientRect(); const zc = cam.zoom * (rect.width / s.game.canvas.width);
        const f = s.floats.find((q) => q.life > 0 && q.txt.text === 'Ground Pound!');
        if (!f || !g) return null;
        const t = f.txt; const x = (t.x - cam.worldView.x) * zc, y = (t.y - cam.worldView.y) * zc, hw = (t.displayWidth / 2) * zc, hh = (t.displayHeight / 2) * zc;
        return { name: { l: x - hw, r: x + hw, t: y - hh, b: y + hh }, guard: g, arrow: s.halls.arrowAt };
      });
      await shot();
      ok(!!r && !hit(r.name, r.guard) && !hit(r.name, r.arrow), `(${tag}) the hit name clears the guard chevron and the way arrow ${JSON.stringify(r)}`);
    } else if (kind === 'banner') {
      await startRun(15);
      await page.evaluate(() => { window.__ember.scene().autopilot = true; });
      await page.waitForFunction(() => { const t = document.getElementById('target'); return t && !t.hidden && t.getBoundingClientRect().height > 0; }, null, { timeout: 30000 });
      await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = false; s.hud.banner('Visitors', 'Hounds: step aside on a red line.'); });
      await page.waitForTimeout(600);
      const r = await page.evaluate(() => ({ target: document.getElementById('target').getBoundingClientRect().toJSON(), banner: document.getElementById('banner').getBoundingClientRect().toJSON(), op: getComputedStyle(document.getElementById('banner')).opacity }));
      await shot();
      ok(+r.op === 1 && box(r.banner).t >= box(r.target).b, `(${tag}) the room banner shows whole, below the foe frame ${JSON.stringify({ target: box(r.target), banner: box(r.banner), opacity: r.op })}`);
    }
    ok(!errs.length, `(${tag}) no page errors ${errs.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }
  await b.close();
  srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
