// Batch 16 step 5zzzzzb (5zzzzy panel, 24 Dec 2026: "Edda is on the way", then YOU FELL with no word that all four were down;
// "On you" alone over the boss's bar), in the real build at 390x844 and at 320x568 with Large text:
//   onyou  a blow on one hero, with the boss's cast bar up and naming it: the banner names it too, on one screen's width
//   fell   a bot party goes down one by one, you first: the loss screen says all fell, "on the way" is gone the moment the
//          last one is, and the letters stand inside the picture; the same loss alone still says YOU FELL
// Usage: npm run build && node tools/partyfell5zzzzzb.cjs [outDir]   (DIST=<dir> SIZES=390x844,320x568 KINDS=onyou,fell; ~1 min; main fails both)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/partyfell5zzzzzb'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const SIZES = (process.env.SIZES || '390x844,320x568').split(','), KINDS = (process.env.KINDS || 'onyou,fell').split(',');
const SAVE = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
let bad = 0;
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; };

async function one(b, size) {
  const [W, H] = size.split('x').map(Number);
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([h, large]) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify(large ? { text: 'large' } : {})); }, [SAVE, W < 400]);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const shot = (n) => page.screenshot({ path: path.join(out, `${size}-${n}.png`) });
  /** A delve from the town, its opening cards picked. */
  const start = async (bots) => {
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(400);
    await page.evaluate((bots) => { const h = window.__ember.hub(); h.dungeon = bots ? 'hammerdeep' : 'kiln'; h.tier = 6; h.fillBots = bots; h.render(); document.getElementById('startBtn').click(); }, bots);
    await page.waitForFunction(() => { const w = window.__ember.scene()?.world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w?.state === 'running' && w.tick > 20; }, null, { timeout: 90000, polling: 100 });
  };
  /** The loss screen's words, and whether its canvas stands on the screen. */
  const loss = async () => {
    await page.waitForFunction(() => { const l = document.getElementById('lossflow'); return l && !l.hidden; }, null, { timeout: 30000, polling: 50 });
    await page.waitForTimeout(1500);
    return page.evaluate(() => { const c = document.querySelector('.lf-art').getBoundingClientRect(); return { title: document.getElementById('endTitle').textContent, label: document.getElementById('lossflow').getAttribute('aria-label'), said: `${document.querySelector('.lf-head').textContent} ${document.querySelector('.lf-lead').textContent}`, fits: c.left >= 0 && c.right <= innerWidth && c.width > 90 }; });
  };
  try {
    await start(true);
    if (KINDS.includes('onyou')) {
      for (const [who, target] of [['you', 0], ['a friend', 1]]) {
        const r = await page.evaluate(async (target) => {
          const s = window.__ember.scene(), w = s.world, X = w.player.x, Y = w.player.y;
          if (window.__i === undefined) {
            const i = window.__i = w.spawn('ondrel', X, Y - 110), step = w.step.bind(w);
            // The boss stands over your hero with its cast bar up, put back after every step of the sim.
            const pin = () => { const e = w.enemies[i]; w.phase = 'fight'; w.bossIndex = i; w.enemies.forEach((q, k) => { if (k !== i) q.alive = false; }); e.alive = true; e.x = e.px = X; e.y = e.py = Y - 110; e.maxHp = 1e6; e.hp = 9e5; e.gcd = 9; e.castId = 'anvilfall'; e.castName = 'Anvilfall'; e.castT = 1; e.castDur = 2; w.telegraphs.forEach((q) => { q.alive = false; }); w.heroes.forEach((_, k) => { const p = w.heroPlayer(k); p.hp = p.maxHp; }); };
            w.step = (...a) => { const q = step(...a); pin(); return q; };
            await new Promise((q) => setTimeout(q, 800));
          }
          Object.defineProperty(w, 'anvilfallTarget', { value: target, configurable: true });
          s.hud.clearBanner(); await new Promise((q) => setTimeout(q, 300));
          const bar = document.getElementById('tCast');
          s.handleEvents([{ type: 'castStart', index: window.__i, id: 'anvilfall', name: 'Anvilfall' }]);
          await new Promise((q) => setTimeout(q, 350));
          const seen = (id) => { const e = document.getElementById(id); return e.checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().width > 0 ? e.textContent : ''; };
          const z = document.getElementById('banner').getBoundingClientRect();
          return { bar: bar.hidden ? '' : bar.textContent.trim(), title: seen('bannerTitle'), sub: seen('bannerSub'), up: document.getElementById('banner').classList.contains('show'), in: z.left >= 0 && z.right <= innerWidth, tall: Math.round(z.height) };
        }, target);
        await shot(`onyou-${target}`);
        ok(/Anvilfall/.test(r.bar) && r.up && /^Anvilfall!?$/.test(r.title) && /^On /.test(r.sub) && r.in, `(${size}) onyou, on ${who}: ${JSON.stringify(r)}`);
      }
      if (KINDS.includes('fell')) await start(true);
    }
    if (KINDS.includes('fell')) {
      const r = await page.evaluate(async () => {
        const s = window.__ember.scene(), w = s.world, wait = (ms) => new Promise((q) => setTimeout(q, ms)), step = w.step.bind(w), dead = new Set([0]);
        w.step = (...a) => { const q = step(...a); if (w.state === 'running') w.heroes.forEach((_, k) => { const p = w.heroPlayer(k); p.hp = dead.has(k) ? 0 : p.maxHp; }); return q; };
        await wait(400);
        const down = document.getElementById('bannerTitle').textContent + ' / ' + document.getElementById('bannerSub').textContent, up = document.getElementById('banner').classList.contains('show');
        s.hud.banner("You're down", 'Edda is on the way', false, undefined, { stack: true });
        for (let k = 1; k < w.heroes.length; k++) dead.add(k);
        for (let q = 0; q < 100 && w.state !== 'ended'; q++) await wait(20);
        await wait(250);
        return { heroes: w.heroes.length, state: w.state, down, up, left: document.getElementById('banner').classList.contains('show') ? document.getElementById('bannerSub').textContent : '' };
      });
      const l = await loss(); await shot('fell-party');
      ok(r.heroes === 4 && r.left === '', `(${size}) fell, the last one down: ${JSON.stringify(r)}`);
      ok(l.title === 'You all fell' && l.label === l.title && /You all fell in fight/.test(l.said) && l.fits, `(${size}) fell, a party: ${JSON.stringify(l)}`);
      await start(false);
      await page.evaluate(() => { const w = window.__ember.scene().world, step = w.step.bind(w); w.step = (...a) => { const q = step(...a); if (w.state === 'running') w.player.hp = 0; return q; }; });
      const a = await loss(); await shot('fell-alone');
      ok(a.title === 'You fell' && /You fell in fight/.test(a.said), `(${size}) fell, alone: ${JSON.stringify(a)}`);
    }
  } catch (e) { ok(false, `(${size}) ${e.message.split('\n')[0]}`); await shot('error').catch(() => {}); }
  ok(!errs.length, `(${size}) no page errors ${errs.join('; ')}`);
  await ctx.close();
}

(async () => {
  const b = await chromium.launch();
  await Promise.all(SIZES.map((s) => one(b, s)));
  await b.close(); srv.close();
  console.log(bad ? `${bad} failed` : 'all ok'); process.exit(bad ? 1 : 0);
})();
