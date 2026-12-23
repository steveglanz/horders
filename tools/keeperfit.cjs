// The Hearthkeeper's lines on a small phone (batch 7 step 2, 15 Dec 2026; two rows since 16 Dec): in the town of Wick
// her bubble (#townSay) wraps to at most two rows below 700 px tall and clips a third (client/clay.css). This puts each
// KEEPER_LINES line (sim/keeper.ts), and the town's other bubble lines, in the bubble as the hub does (renderKeeper) on
// a 320x568 phone and checks each fits two rows with SPARE px (default 12) less room on every row, since an iPhone's
// system font is not the one this machine draws with. It also checks the town scene keeps its x2 scale (256 px wide)
// with a two-row bubble.
// It judges every line, or only the ids named in ONLY (comma ids).
// Batch 14 fix 5a (18 Dec): VIEW=568x320 checks a phone on its side, where the scene sits left of a narrower bubble that
// clamps at three rows (the scene still x2).
// Usage: npx vite build && [VIEW=568x320] node tools/keeperfit.cjs [hero.json]
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const http = require('http'); const fs = require('fs'); const path = require('path');
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
const items = JSON.parse(execSync('npx tsx tools/keeper-items.ts', { encoding: 'utf8' })).filter((l) => !only || only.includes(l.id));
const [VW, VH] = (process.env.VIEW || '320x568').split('x').map(Number);
const ROWS = VW > VH ? 3 : 2;
const hero = fs.readFileSync(process.argv[2] || 'tools/heroes/matrix/emberwright/hero-t13.json', 'utf8');
const dist = path.resolve('dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
(async () => {
  // Unhinted letters, as an iPhone draws them: CI's runner hints Jersey 10 to whole pixels, which made the longest line 14 px
  // wider there than on a phone (23 Dec 2026).
  const b = await chromium.launch({ args: ['--font-render-hinting=none'] });
  const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0`);
  await page.waitForFunction(() => !!window.__ember?.hub());
  await page.waitForTimeout(600);
  const SPARE = Number(process.env.SPARE ?? 12);
  const res = await page.evaluate(({ items, SPARE }) => {
    const hub = document.querySelector('.hub'); const say = document.getElementById('townSay');
    const town = hub?.classList.contains('townmode') && hub.dataset.tab === 'town';
    say.classList.remove('fade', 'tour'); say.hidden = false;
    const rows = items.map((it) => {
      say.innerHTML = `<span class="kp-who">Hearthkeeper</span><span class="kf-t">${it.text}</span>`;
      const clamp = getComputedStyle(say).webkitLineClamp;
      // Unclamped, with SPARE px less room, count the rows the line needs.
      say.style.display = 'block'; say.style.webkitLineClamp = 'none';
      say.style.paddingRight = `${parseFloat(getComputedStyle(say).paddingRight) + SPARE}px`;
      const lh = parseFloat(getComputedStyle(say).lineHeight);
      const r = say.querySelector('.kf-t').getClientRects();
      const tops = new Set([...r].map((q) => Math.round(q.top)));
      say.removeAttribute('style');
      return { ...it, shown: !!say.offsetParent, clamp, rows: tops.size, lh };
    });
    say.innerHTML = `<span class="kp-who">Hearthkeeper</span>${'Two rows of words. '.repeat(6)}`;
    return { town, rows };
  }, { items, SPARE });
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await page.waitForTimeout(400);
  const canvasW = await page.evaluate(() => Math.round(document.getElementById('townCanvas').getBoundingClientRect().width));
  if (!res.town) console.log('WARNING: the hub did not open on the town tab; the bubble may not be styled as on a phone');
  let bad = 0;
  for (const r of res.rows) {
    const ok = r.shown && r.clamp === String(ROWS) && r.rows <= ROWS;
    if (!ok) bad++;
    console.log(`${VW}x${VH} ${ok ? 'ok    ' : 'FAILED'} ${r.rows} rows  ${r.id.padEnd(16)} ${r.text}`);
  }
  const sceneOk = canvasW === 256;
  console.log(`town scene with a two-row bubble: ${canvasW} px wide ${sceneOk ? 'ok (x2)' : 'FAILED (want 256, x2)'}`);
  if (!sceneOk) bad++;
  console.log(bad ? `${bad} FAILED of ${res.rows.length + 1}` : `ALL PASS (${res.rows.length} lines + scene)`);
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
