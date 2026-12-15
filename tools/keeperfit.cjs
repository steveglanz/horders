// The Hearthkeeper's lines on a small phone (batch 7 step 2, 15 Dec 2026): in the town of Wick her bubble (#townSay)
// is one line below 700 px tall and cuts what doesn't fit with "…" (client/clay.css). This puts each KEEPER_LINES line
// (sim/keeper.ts) in the bubble as the hub does (renderKeeper) on a 320x568 phone and checks nothing is cut, with
// SPARE px (default 8) left over, since an iPhone's system font is not the one this machine draws with.
// By default it judges the lines named in ONLY (comma ids) or, without ONLY, the batch 7 door lines (open/down for the
// six later places); ALL=1 judges every line (most older lines are longer than one line at 320 and are cut there).
// Usage: npx vite build && node tools/keeperfit.cjs [hero.json]
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const http = require('http'); const fs = require('fs'); const path = require('path');
const LATER = ['Ashvents', 'Pressworks', 'Crucible', 'Strongroom', 'Smeltery', 'Flue'].flatMap((p) => [`open${p}`, `down${p}`]);
const only = process.env.ONLY ? process.env.ONLY.split(',') : process.env.ALL ? null : LATER;
const items = JSON.parse(execSync('npx tsx tools/keeper-items.ts', { encoding: 'utf8' })).filter((l) => !only || only.includes(l.id));
const hero = fs.readFileSync(process.argv[2] || 'tools/heroes/matrix/emberwright/hero-t13.json', 'utf8');
const dist = path.resolve('dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0`);
  await page.waitForFunction(() => !!window.__ember?.hub());
  await page.waitForTimeout(600);
  const res = await page.evaluate((items) => {
    const hub = document.querySelector('.hub'); const say = document.getElementById('townSay');
    const town = hub?.classList.contains('townmode') && hub.dataset.tab === 'town';
    say.classList.remove('fade', 'tour'); say.hidden = false;
    return { town, rows: items.map((it) => {
      say.innerHTML = `<span class="kp-who">Hearthkeeper</span><span class="kf-t">${it.text}</span>`;
      const cs = getComputedStyle(say); const who = say.querySelector('.kp-who');
      const room = say.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const used = who.getBoundingClientRect().width + parseFloat(getComputedStyle(who).marginRight) + say.querySelector('.kf-t').getBoundingClientRect().width;
      return { ...it, shown: !!say.offsetParent, nowrap: cs.whiteSpace === 'nowrap', spare: Math.floor(room - used) };
    }) };
  }, items);
  if (!res.town) console.log('WARNING: the hub did not open on the town tab; the bubble may not be styled as on a phone');
  const SPARE = Number(process.env.SPARE ?? 8);
  let bad = 0;
  for (const r of res.rows) {
    const ok = r.shown && r.nowrap && r.spare >= SPARE;
    if (!ok) bad++;
    console.log(`320x568 ${ok ? 'ok    ' : 'FAILED'} ${String(r.spare).padStart(5)} px spare  ${r.id.padEnd(16)} ${r.text}`);
  }
  console.log(bad ? `${bad} FAILED of ${res.rows.length}` : `ALL PASS (${res.rows.length})`);
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
