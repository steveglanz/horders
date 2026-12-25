// Batch L step L5 (loot-chase.md 2c, roadmap row L5): the Hero tab's best-in-slot line under each gear slot, shot and
// checked on phones. Each slot shows "Best: Mythic 38" (or a tick and "Best in slot" when the worn piece is it), and a tap on a
// slot says which piece, where it drops and what the worn one still needs.
// Fails on a page error or a check below. Usage: npx vite build && node tools/bisshots.cjs <outDir>
//   (SIZES=390x844,320x568  HEROES=tools/heroes/hero-t4.json,tools/heroes/hero-h10-keys.json)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/bisshots');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve('dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
const SIZES = (process.env.SIZES || '390x844,320x568').split(',').map((s) => { const [width, height] = s.split('x').map(Number); return { width, height }; });
const HEROES = (process.env.HEROES || 'tools/heroes/hero-t4.json,tools/heroes/hero-h10-keys.json').split(',');

(async () => {
  const b = await chromium.launch();
  let bad = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  for (const file of HEROES) {
    const hero = fs.readFileSync(path.resolve(file), 'utf8');
    const hn = path.basename(file, '.json');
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
      const tag = `${hn}-${viewport.width}x${viewport.height}`;
      await page.evaluate(() => { const hb = window.__ember.hub(); hb.go('hero'); const k = document.querySelector('#heroCard details.kit'); if (k) k.open = true; });
      await page.waitForTimeout(400);
      const r = await page.evaluate(() => {
        const g = document.querySelector('#heroCard .gear');
        g?.scrollIntoView({ block: 'center' });
        return [...document.querySelectorAll('#heroCard .gear .slot')].map((s) => {
          const row = s.querySelector('.bis');
          return { slot: s.dataset.slot, text: row?.textContent ?? '', fits: !!row && row.scrollWidth <= row.clientWidth + 1, met: !!row?.classList.contains('met') };
        });
      });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(out, `${tag}-gear.png`) });
      console.log(`(${tag}) ${JSON.stringify(r)}`);
      ok(r.length === 6 && r.every((x) => x.slot), `(${tag}) six slots, each tappable`);
      ok(r.every((x) => /^(Best: Mythic( \d+)?|Best in slot)$/.test(x.text.trim())), `(${tag}) every slot has a best line`);
      ok(r.every((x) => x.fits), `(${tag}) no best line is cut off`);
      // Tap the first slot that is not best yet (else the first), and read its tip.
      const pick = (r.find((x) => !x.met) ?? r[0]).slot;
      await page.tap(`#heroCard .gear .slot[data-slot="${pick}"]`);
      await page.waitForTimeout(300);
      const tip = await page.evaluate(() => document.getElementById('tip')?.textContent ?? '');
      await page.screenshot({ path: path.join(out, `${tag}-tip-${pick}.png`) });
      ok(/Best for you: (.+, Mythic|a Mythic .+?)(, iLvl \d+( with your Forge levels)?)?\./.test(tip) && /From Hoard chests/.test(tip) && /(Yours still needs: |Best in slot)/.test(tip), `(${tag}) a tap on ${pick} names the piece, where and what is missing: "${tip.replace(/\s+/g, ' ').slice(-220)}"`);
      ok(!/NaN|undefined/.test(tip + r.map((x) => x.text).join()), `(${tag}) no NaN or undefined`);
      ok(errs.length === 0, `(${tag}) no page errors ${errs.join(' | ')}`);
      await ctx.close();
    }
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
