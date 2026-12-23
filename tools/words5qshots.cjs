// Batch 16 step 5q (5o panel, 20 Dec 2026: the last unread words), shot at 320x568 and 430x932 in 2D.
//   goal   the Halls goal line counts rooms to the boss ("4 rooms to the boss"), whole on one line, and a tap says
//          what the door guard is
//   omens  a returning hero (coach done, word lines fresh) hears the Omens line before the first fight (phase not
//          'fight'), not mid-fight
//   ftag   the F button's tag: the Emberwright's Quench says "Stops cast"; a Quench lands and the pop says "Quenched!"
// Fails on a page error or a check below. Usage: npx vite build && node tools/words5qshots.cjs <outDir>  (KINDS=a,b)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/words5q');
fs.mkdirSync(out, { recursive: true });
const hero = fs.readFileSync(path.resolve('tools/heroes/hero-h10-keys.json'), 'utf8');
const dist = path.resolve('dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
const KINDS = process.env.KINDS ? process.env.KINDS.split(',') : ['goal', 'omens', 'ftag'];

(async () => {
  const b = await chromium.launch();
  let bad = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  for (const viewport of [{ width: 320, height: 568 }, { width: 430, height: 932 }]) for (const kind of KINDS) {
    const ctx = await b.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { localStorage.clear(); localStorage.setItem('horders.hero.v1', s); sessionStorage.setItem('seeded', '1'); } }, hero);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0&god=1${kind === 'omens' ? '&tips=1' : ''}`);
    await page.waitForFunction(() => !!window.__ember?.hub());
    await page.waitForTimeout(700);
    const tag = `${viewport.width}x${viewport.height}-${kind}`;
    const shot = (n = '') => page.screenshot({ path: path.join(out, `${tag}${n}.png`) });
    await page.evaluate(() => { const hb = window.__ember.hub(); hb.dungeon = 'kiln'; hb.tier = 15; hb.render(); document.getElementById('startBtn').click(); });
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 20, null, { timeout: 30000 });
    if (kind === 'goal') {
      await page.waitForTimeout(400);
      const g = await page.evaluate(() => { const n = document.getElementById('next'); const r = n.getBoundingClientRect(); return { text: n.textContent, tip: n.getAttribute('data-tip'), h: Math.round(r.height), right: Math.round(r.right), cut: n.scrollWidth > n.clientWidth + 1, x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
      await page.touchscreen.tap(g.x, g.y); await page.waitForTimeout(200);
      const t = await page.evaluate(() => { const e = document.getElementById('tip'); return e && !e.hidden ? e.textContent.trim() : ''; });
      await page.evaluate(() => window.__ember.scene().scene.pause());
      await shot();
      ok(/^\d+ rooms? to the boss$/.test(g.text) && !g.cut && g.h <= 20 && g.right <= viewport.width, `(${tag}) goal line ${JSON.stringify({ text: g.text, h: g.h, right: g.right, cut: g.cut })}`);
      ok(/door guard/.test(t), `(${tag}) its tap: "${t}"`);
    } else if (kind === 'omens') {
      const r = await page.waitForFunction(() => { const c = document.getElementById('coach'); const w = window.__ember.scene().world; return c && !c.hidden && /are Omens/.test(c.textContent) ? { text: c.textContent, phase: w.phase, t: Math.round(w.time) } : false; }, null, { timeout: 30000, polling: 100 }).then((x) => x.jsonValue()).catch(() => null);
      await page.evaluate(() => window.__ember.scene().scene.pause());
      await shot();
      ok(!!r && r.phase !== 'fight', `(${tag}) Omens line out of a fight ${JSON.stringify(r)}`);
    } else if (kind === 'ftag') {
      const f = await page.evaluate(() => document.querySelector('#abilities .ab.kick .ftag, #abilities .ab.stun .ftag')?.textContent ?? '');
      // A Quench on a casting foe: the pop's title.
      const pop = await page.evaluate(() => { const s = window.__ember.scene(); s.hud.interruptPop(s.world, 'Ground Pound', 0, true); const e = document.getElementById('ipop'); return e ? e.textContent : ''; });
      await page.waitForTimeout(200);
      await page.evaluate(() => window.__ember.scene().scene.pause());
      await shot();
      ok(f === 'Stops cast', `(${tag}) Emberwright F tag "${f}"`);
      ok(/Quenched!/.test(pop) && !/Interrupted/.test(pop), `(${tag}) pop "${pop}"`);
    }
    ok(errs.length === 0, `(${tag}) no page errors ${errs.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
