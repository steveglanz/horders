// Batch 17 step 6: the town and the place chooser in the win screen's hand. Opens both on seven phone sizes (Large text at
// three of them) and two wide screens, on a mid save (locked doors) and a late one (every door), and the town on the home hub.
// Checks: every visible word in the town and the chooser is in a pixel font; no place, building or button name is cut
// (its box is as wide as its words, and inside the screen); no plate touches another; no sideways scroll; the town keeps
// a scale of x1.5 or more that lands art pixels on whole screen pixels; the sound button is drawn, not the phone's emoji; no page error.
// Usage: npm run build && node tools/townhand.cjs <outDir>   (VPS=390x844,320x568L  SAVES=mid,late,home  DIST=dist)
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots/townhand';
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
const VPS = (process.env.VPS || '390x844,393x690,430x932,375x667,320x568,568x320,844x390,390x844L,375x667L,320x568L,1440x900,1024x700').split(',');
const read = (t) => JSON.parse(fs.readFileSync(`tools/heroes/matrix/emberwright/hero-t${t}.json`, 'utf8'));
const SAVES = {
  home: { ...read(3), runs: 1, wins: 1, maxTier: 1 },
  mid: { ...read(4), runs: 9, wins: 7 },
  late: { ...read(13), runs: 60, wins: 48 },
};
const saves = (process.env.SAVES || 'mid,late,home').split(',');
let bad = 0;

/** Runs in the page: the font of every visible word, and every name that is cut, in the parts step 6 owns. */
function look(opened) {
  const PIX = /^["']?(Wick (Sign|Text|Body|Head))/;
  const roots = ['.hub-top', '#town', '.hub-foot', ...(opened ? ['#tiers', '#townBack'] : [])].map((s) => document.querySelector(s)).filter(Boolean);
  const vw = document.documentElement.clientWidth;
  const fonts = new Set(); const cut = []; let words = 0;
  for (const root of roots) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const n = w.currentNode, el = n.parentElement;
      if (!n.textContent.trim() || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      words++;
      const cs = getComputedStyle(el);
      if (!PIX.test(cs.fontFamily)) fonts.add(`${el.className || el.id || el.tagName}: ${cs.fontFamily.split(',')[0]} "${n.textContent.trim().slice(0, 24)}"`);
      const r = document.createRange(); r.selectNodeContents(n);
      const box = r.getBoundingClientRect();
      if (el.closest('.tierrow')) continue; // a long tier row scrolls sideways by design
      if (box.left < -0.5 || box.right > vw + 0.5) cut.push(`off screen: ${n.textContent.trim()}`);
      for (let p = el; p && p !== root.parentElement; p = p.parentElement) {
        const o = getComputedStyle(p);
        const b = p.getBoundingClientRect();
        if ((o.overflowX !== 'visible' || o.clipPath !== 'none') && p.id !== 'town' && (box.right > b.right + 0.5 || box.left < b.left - 0.5)) cut.push(`cut: ${n.textContent.trim()}`);
        if ((p.matches('.dg, .town-plate, .prep-chip, #startBtn, #placePill, .pill')) && box.right > b.right - 1) cut.push(`over its plate: ${n.textContent.trim()}`);
        // 4 px: the font's own line box is a little taller than its letters.
        if (p.matches('.dg, .town-plate, #startBtn, #placePill') && (box.bottom > b.bottom + 4 || box.top < b.top - 4)) cut.push(`too tall for its plate: ${n.textContent.trim()}`);
      }
    }
  }
  const ps = opened ? [] : [...document.querySelectorAll('.town-plate')].map((e) => ({ n: e.dataset.b || 'hearth', r: e.getBoundingClientRect() }));
  const hits = [];
  ps.forEach((a, i) => ps.slice(i + 1).forEach((b) => { if (a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1) hits.push(`${a.n}/${b.n}`); }));
  const snd = document.querySelector('.hub-top .snd-toggle');
  const sheet = document.querySelector('.hub-grid');
  return {
    dpr: devicePixelRatio, words, fonts: [...fonts], cut: [...new Set(cut)], hits, wide: document.documentElement.scrollWidth > vw + 1,
    tall: document.documentElement.scrollHeight - innerHeight, sheetScroll: opened ? sheet.scrollHeight - sheet.clientHeight : 0,
    scale: document.getElementById('townCanvas').getBoundingClientRect().width / 192, emoji: !snd || /\p{Extended_Pictographic}/u.test(snd.textContent),
  };
}
(async () => {
  const b = await chromium.launch();
  const jobs = VPS.flatMap((v) => saves.map((s) => [v, s]));
  const run = async ([v, s]) => {
    const large = v.endsWith('L'); const [w, h] = v.replace('L', '').split('x').map(Number); const wide = w > 899 && h > 599;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: !wide, hasTouch: !wide, reducedMotion: 'reduce' });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const errs = [];
    await ctx.addInitScript(([hero, lg]) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('horders.hero.v1', JSON.stringify(hero));
      if (lg) localStorage.setItem('horders.textsize', 'large');
    }, [SAVES[s], large]);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub());
    if (large) await page.evaluate(() => { document.body.classList.add('text-large'); dispatchEvent(new Event('resize')); });
    await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(900);
    const tag = `${v}-${s}`;
    const judge = (what, r) => {
      const f = [];
      if (r.fonts.length) f.push(`system font: ${r.fonts.slice(0, 6).join(' | ')}${r.fonts.length > 6 ? ` +${r.fonts.length - 6}` : ''}`);
      if (r.cut.length) f.push(r.cut.join(' | '));
      if (r.hits.length) f.push(`plates touch: ${r.hits.join()}`);
      if (r.wide) f.push('sideways scroll');
      if (r.emoji) f.push('emoji sound button');
      if (!Number.isInteger(+(r.scale * r.dpr).toFixed(3)) || r.scale < 1.5) f.push(`scale x${r.scale}`);
      if (!r.words) f.push('no words seen');
      if (errs.length) f.push(errs[0]);
      if (f.length) bad++;
      console.log(`${f.length ? 'FAIL' : 'ok  '} ${tag} ${what} (${r.words} words, x${r.scale}, page +${r.tall}, sheet +${r.sheetScroll})${f.length ? '\n       ' + f.join('\n       ') : ''}`);
    };
    judge('town', await page.evaluate(look, false));
    await page.screenshot({ path: `${out}/${tag}-town.png` });
    if (s !== 'home') {
      if (!wide) { await page.click('#placePill'); await page.waitForTimeout(400); }
      judge('chooser', await page.evaluate(look, true));
      await page.screenshot({ path: `${out}/${tag}-chooser.png` });
    }
    await ctx.close();
  };
  await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await run(jobs.shift()); }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
