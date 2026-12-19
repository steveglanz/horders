// Batch 16 step 5h (all-8 panel, 19 Dec 2026, min-maxer Clarity 5: "no stat sheet anywhere"; "Refire shows no gain
// before paying"): the Hero tab's Stats block and an item card's next-raise line, shot and checked on phones.
//   hero   the Hero tab with the kit open: six stat cells (Health, Damage, Attack speed, Crit chance, Move speed,
//          Pickup range), each with its sources, none overflowing; a tap on one shows what it does
//   forge  a worn piece's card: the line under its buttons names the next raise and what it adds ("+0.5% damage")
// Fails on a page error or a check below. Usage: npx vite build && node tools/statsheet5h.cjs <outDir>
//   (SIZES=320x568,390x844  HERO=tools/heroes/hero-h10-keys.json)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/statsheet5h');
fs.mkdirSync(out, { recursive: true });
const hero = fs.readFileSync(path.resolve(process.env.HERO || 'tools/heroes/hero-h10-keys.json'), 'utf8');
const dist = path.resolve('dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
const SIZES = (process.env.SIZES || '320x568,390x844').split(',').map((s) => { const [width, height] = s.split('x').map(Number); return { width, height }; });

(async () => {
  const b = await chromium.launch();
  let bad = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  for (const viewport of SIZES) {
    const ctx = await b.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.addInitScript((s) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.clear(); localStorage.setItem('horders.hero.v1', s); sessionStorage.setItem('seeded', '1');
    }, hero);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub());
    await page.waitForTimeout(700);
    const tag = `${viewport.width}x${viewport.height}`;

    // hero: open the Hero tab and its kit, scroll the Stats block into view.
    await page.evaluate(() => { const hb = window.__ember.hub(); hb.go('hero'); const k = document.querySelector('#heroCard details.kit'); if (k) k.open = true; });
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('#heroCard .hstat[data-st]')];
      cells[0]?.scrollIntoView({ block: 'start' });
      return cells.map((c) => ({ id: c.dataset.st, name: c.querySelector('.sn')?.textContent, total: c.querySelector('b')?.textContent, parts: c.querySelector('.sp')?.textContent, fits: c.scrollWidth <= c.clientWidth + 1, w: Math.round(c.getBoundingClientRect().width) }));
    });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(out, `${tag}-hero.png`) });
    console.log(`(${tag}) ${JSON.stringify(r)}`);
    ok(r.length === 6 && r.map((x) => x.id).join() === 'health,damage,haste,crit,speed,reach', `(${tag}) six stats in order`);
    ok(r.every((x) => x.total && !/NaN|undefined/.test(x.total + x.parts)), `(${tag}) every stat has a number and sources`);
    ok(r.every((x) => x.fits), `(${tag}) no stat cell overflows`);
    ok(/Gear/.test(r.find((x) => x.id === 'health')?.parts ?? ''), `(${tag}) Health names its gear part`);
    await page.tap('#heroCard .hstat[data-st="crit"]');
    await page.waitForTimeout(300);
    const tip = await page.evaluate(() => document.getElementById('tip')?.textContent ?? '');
    await page.screenshot({ path: path.join(out, `${tag}-hero-tip.png`) });
    ok(/Crit chance/.test(tip) && /times the damage/.test(tip), `(${tag}) a tap on a stat says what it does: "${tip}"`);

    // forge: a worn piece's card (the phone item sheet) with the next raise's gain.
    const f = await page.evaluate(() => {
      const hb = window.__ember.hub();
      const h = hb.hero();
      const id = h.equipped.weapon ?? Object.values(h.equipped)[0];
      hb.openItem(id);
      const line = document.querySelector('#sheetBody .forge-next');
      line?.scrollIntoView({ block: 'center' });
      return { line: line?.textContent ?? '', btn: document.querySelector('#sheetBody [data-u]')?.getAttribute('title') ?? '' };
    });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, `${tag}-forge.png`) });
    ok(/(Upgrade|Refire) to iLvl \d+: \+/.test(f.line), `(${tag}) the item card names the next raise's gain: "${f.line}"`);
    ok(errs.length === 0, `(${tag}) no page errors ${errs.join(' | ')}`);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
