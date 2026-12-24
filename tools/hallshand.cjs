// Batch 17 step 6e: the Trade Hall's classes, the Long Hall and Settings in the win screen's hand. Opens the Trade Hall
// (scrolled to its classes), the Long Hall (alone, a code refused, hosting, the world boss with a reward to claim), Settings
// (top to end, its folds open), the Reset ask and the First Seal's lines, on phone sizes (Large text at three) and two wide screens.
// Checks: tools/handlook.cjs (pixel fonts, cut or faint words, buttons under 40 px, font-drawn marks, sideways scroll) and
// no page error.
// Usage: npm run build && node tools/hallshand.cjs <outDir>   (VPS=390x844,320x568L  DIST=dist  JOBS=4  DPR=1)
const { chromium } = require('playwright');
const { look } = require('./handlook.cjs');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots/hallshand';
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
const VPS = (process.env.VPS || '390x844,393x690,430x932,375x667,320x568,568x320,390x844L,375x667L,320x568L,1440x900,1024x700').split(',');
const read = (f) => JSON.parse(fs.readFileSync(`tools/heroes/${f}.json`, 'utf8'));
const HERO = { ...read('hero-h10-keys'), cls: 'emberwright' };
// A living world boss you have struck, and one that fell with your reward unclaimed.
const BOSS = { id: 7, name: 'Hollow Colossus', title: 'the Walking Quarry', hp: 6_214_300, max_hp: 9_000_000, fighters: 1284, my_damage: 48_210, omen: null, unclaimed: [{ boss_id: 6, name: 'Furnace Regent', damage: 9120 }] };
let bad = 0;
(async () => {
  const b = await chromium.launch();
  const jobs = [...VPS];
  const run = async (v) => {
    const large = v.endsWith('L'); const [w, h] = v.replace('L', '').split('x').map(Number); const wide = w > 899 && h > 599;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: Number(process.env.DPR || 1), isMobile: !wide, hasTouch: !wide, reducedMotion: 'reduce' });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const errs = [];
    await ctx.addInitScript(([hero, lg]) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('horders.hero.v1', JSON.stringify(hero));
      if (lg) localStorage.setItem('horders.textsize', 'large');
    }, [HERO, large]);
    const page = await ctx.newPage();
    // Hosting with the network cut off says 'signal error'; that is the check's doing, not the game's.
    page.on('pageerror', (e) => { if (e.message !== 'signal error') errs.push(e.message); });
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub());
    if (large) await page.evaluate(() => { document.body.classList.add('text-large'); dispatchEvent(new Event('resize')); });
    await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500);
    const step = async (what, sels, at) => {
      if (at) await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'start' }), at);
      await page.waitForFunction(() => !document.getAnimations().some((x) => x.playState === 'running' && x.effect.getComputedTiming().iterations !== Infinity), null, { polling: 60 });
      const f = []; let words = 0;
      for (const sel of sels) {
        const r = await page.evaluate(([src, a, p]) => (0, eval)(`(${src})`)(a, p), [look.toString(), sel, !wide]);
        const few = (name, l) => { if (l.length) f.push(`${name}: ${l.slice(0, 6).join(' | ')}${l.length > 6 ? ` +${l.length - 6}` : ''}`); };
        few('system font', r.fonts); few('cut', r.cut); few('small button', r.small); few('font mark', r.marks); few('faint words', r.faint);
        if (r.wide) f.push('sideways scroll');
        if (!r.words) f.push(`no words seen in ${sel}`);
        words += r.words;
      }
      if (errs.length) f.push(errs[0]);
      if (f.length) bad++;
      console.log(`${f.length ? 'FAIL' : 'ok  '} ${v} ${what} (${words} words)${f.length ? '\n       ' + f.join('\n       ') : ''}`);
      await page.screenshot({ path: `${out}/${v}-${what}.png` });
    };
    const go = (t) => page.evaluate((x) => { window.__ember.hub().go(x); }, t);
    const tap = (id) => page.evaluate((x) => { document.querySelector(x).click(); }, id);
    await go('hero');
    await step('trade', ['#classes'], '#classes');
    // The Slagbinder's rows and a class at its first unlock are the longest words here.
    await tap('[data-cls="slagbinder"]');
    await step('trade-slag', ['#classes'], '#classes');
    await tap('[data-cls="emberwright"]');
    await go('group');
    await tap('#joinBtn');
    await step('long', ['#worldBoss', '#coop']);
    await page.evaluate((x) => { const u = window.__ember.hub(); u.boss = x; u.renderBoss(); }, BOSS);
    await tap('#hostBtn');
    await step('long-host', ['#worldBoss', '#coop']);
    await step('long-seats', ['#coop'], '#coop');
    // A group place: bots take the free seats.
    await page.evaluate(() => { const u = window.__ember.hub(); u.dungeon = 'hammerdeep'; u.hostFill = true; u.render(); });
    await step('long-bots', ['#coop']);
    await tap('#leaveBtn');
    await tap('#setBtn');
    await step('set', ['#settings']);
    await page.evaluate(() => { document.querySelectorAll('#settings details').forEach((d) => { d.open = true; }); });
    await step('set-mid', ['#settings'], '#settings .linkbox');
    await step('set-end', ['#settings'], '#settings .foot-note');
    await tap('[data-reset-all]');
    await step('reset', ['#sheet']);
    // The Court's First Seal (?seal=1): the unlit classes and Settings' Purchases, shut and broken.
    if (!wide) {
      await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0&seal=1`);
      await page.waitForFunction(() => !!window.__ember?.hub());
      if (large) await page.evaluate(() => { document.body.classList.add('text-large'); });
      await page.evaluate(() => document.fonts.ready);
      await go('hero');
      await step('seal-trade', ['#classes'], '#classes');
      await tap('#setBtn');
      await step('seal-set', ['#settings'], '#sealBox');
      await page.evaluate(() => { window.__ember.hero().sealBroken = true; });
      await tap('#setBtn');
      await step('seal-broken', ['#settings'], '#sealBox');
    }
    await ctx.close();
  };
  await Promise.all(Array.from({ length: Number(process.env.JOBS || 4) }, async () => { while (jobs.length) await run(jobs.shift()); }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
