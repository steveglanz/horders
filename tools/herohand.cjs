// Batch 17 step 6f: the hero's own card (Hero tab, #heroCard), a party hero's sheet and the ask before leaving the game in
// the win screen's hand. Opens the card shut, open and end to end for three heroes (a new one with one piece on, a middling one
// with points to spend, and a capped one with a title and a glow), then the two sheets. Phone sizes, Large text at three.
// Checks: tools/handlook.cjs (pixel fonts, cut or faint words, buttons under 40 px, font-drawn marks, sideways scroll), the
// taps on a slot, a stat and a talent, and no page error.
// Usage: npm run build && node tools/herohand.cjs <outDir>   (VPS=390x844,320x568L  DIST=dist  JOBS=4  DPR=1)
const { chromium } = require('playwright');
const { look } = require('./handlook.cjs');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots/herohand';
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
const VPS = (process.env.VPS || '390x844,393x690,430x932,375x667,320x568,568x320,844x390,390x844L,375x667L,320x568L,1440x900,1024x700').split(',');
const read = (f) => JSON.parse(fs.readFileSync(`tools/heroes/${f}.json`, 'utf8'));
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
    }, [read('hero-h10-keys'), large]);
    const page = await ctx.newPage();
    // Hosting with the network cut off says 'signal error' or 'signal timeout'; that is the check's doing, not the game's.
    page.on('pageerror', (e) => { if (!/^signal (error|timeout)$/.test(e.message)) errs.push(e.message); });
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub());
    if (large) await page.evaluate(() => { document.body.classList.add('text-large'); dispatchEvent(new Event('resize')); });
    await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500);
    const step = async (what, sel, at, extra = []) => {
      if (at) await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'start' }), at);
      await page.waitForFunction(() => !document.getAnimations().some((x) => x.playState === 'running' && x.effect.getComputedTiming().iterations !== Infinity), null, { polling: 60 });
      const f = [...extra];
      const r = await page.evaluate(([src, a, p]) => (0, eval)(`(${src})`)(a, p), [look.toString(), sel, !wide]);
      const few = (name, l) => { if (l.length) f.push(`${name}: ${l.slice(0, 6).join(' | ')}${l.length > 6 ? ` +${l.length - 6}` : ''}`); };
      few('system font', r.fonts); few('cut', r.cut); few('small button', r.small); few('font mark', r.marks); few('faint words', r.faint);
      if (r.wide) f.push('sideways scroll');
      if (!r.words) f.push(`no words seen in ${sel}`);
      if (errs.length) f.push(errs[0]);
      if (f.length) bad++;
      console.log(`${f.length ? 'FAIL' : 'ok  '} ${v} ${what} (${r.words} words)${f.length ? '\n       ' + f.join('\n       ') : ''}`);
      await page.screenshot({ path: `${out}/${v}-${what}.png` });
      if (sel === '#heroCard') await (await page.$(sel)).screenshot({ path: `${out}/${v}-${what}-whole.png` });
    };
    const wear = (kind) => page.evaluate((k) => {
      const u = window.__ember.hub(), h = window.__ember.hero();
      if (k === 'new') { h.level = 2; h.xp = 40; h.passives = {}; const w = Object.keys(h.equipped ?? {}); w.slice(1).forEach((s) => { delete h.equipped[s]; }); }
      if (k === 'points') { const ids = Object.keys(h.passives); for (const id of ids.slice(-2)) delete h.passives[id]; h.wear = { ...(h.wear ?? {}), title: 'the Kiln-Tested' }; }
      u.kitOpen = true; u.render(); u.go('hero');
      const d = document.querySelector('#heroCard details.kit'); if (d) d.open = true;
    }, kind);
    await wear('full');
    await step('card', '#heroCard', '#heroCard');
    await step('stats', '#heroCard', '#heroCard .hstats');
    await step('talents', '#heroCard', '#heroCard .passives');
    // A tap on a slot, a stat and a talent still shows its card.
    const taps = [];
    for (const s of ['.slot[data-slot="ring"]', '.hstat', '.tal[aria-disabled="true"]']) {
      const ok = await page.evaluate((q) => { const e = document.querySelector(`#heroCard ${q}`); if (!e) return true; e.scrollIntoView({ block: 'center' }); e.click(); const t = document.getElementById('tip'); const r = !!t && !t.hidden && t.textContent.length > 3; document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return r; }, s);
      if (!ok) taps.push(`no card on a tap: ${s}`);
    }
    await wear('points');
    await step('points', '#heroCard', '#heroCard', taps);
    await step('points-talents', '#heroCard', '#heroCard .passives');
    // A party hero's sheet, from your own seat in the Long Hall, and the ask before leaving the game.
    await page.evaluate(() => { window.__ember.hub().go('group'); document.querySelector('#hostBtn').click(); });
    await page.waitForSelector('#coop .seat[role="button"]');
    await page.evaluate(() => document.querySelector('#coop .seat[role="button"]').click());
    await step('party-hero', '#sheet');
    await page.evaluate(() => { document.querySelector('#sheet .sheet-x').click(); document.querySelector('#leaveBtn').click(); window.__ember.hub().go('town'); });
    for (let i = 0; i < 3 && (await page.evaluate(() => window.__ember.back())) !== 'ask'; i++);
    await step('leave', '#sheet');
    await page.evaluate(() => { document.querySelector('#sheet .sheet-x').click(); });
    await wear('new');
    await step('new', '#heroCard', '#heroCard');
    if (!wide) {
      await page.evaluate(() => { document.querySelector('#heroCard details.kit').open = false; });
      await step('shut', '#heroCard', '#heroCard');
    }
    await ctx.close();
  };
  await Promise.all(Array.from({ length: Number(process.env.JOBS || 4) }, async () => { while (jobs.length) await run(jobs.shift()); }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
