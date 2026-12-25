// Batch 19 step 6: the chest of a well-geared hero, before (RIVAL.on = false) and after, from real won runs (applyRun) on a
// saved hero, on the built page at three phone sizes: a Key win, a plain win with a trade and a plain win with none.
// Usage: npx vite build && node tools/rival19s6.cjs <outDir> [hero.json]   (about 20 s)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { buildSync } = require('esbuild');
const out = path.resolve(process.argv[2] || 'tools/shots/rival19s6'), dist = path.resolve('dist');
const hero = fs.readFileSync(process.argv[3] || 'tools/heroes/hero-h15-rings.json', 'utf8');
fs.mkdirSync(out, { recursive: true });
let bad = 0;
const check = (what, ok) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) bad++; };
(async () => {
  const kit = buildSync({
    stdin: { contents: "export { showWinFlow, hideWinFlow } from './client/winflow'; export { applyRun, toTreasures } from './sim/hero'; export { RIVAL } from './sim/rival';", resolveDir: '.', loader: 'ts' },
    bundle: true, write: false, format: 'iife', globalName: '__kit', logLevel: 'error', define: { 'import.meta.env': '{}' },
    loader: { '.css': 'empty', '.mp3': 'empty', '.png': 'empty', '.webp': 'empty', '.woff2': 'empty' },
  }).outputFiles[0].text;
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(dist, u === '/' ? 'index.html' : u);
    if (!f.startsWith(dist) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
  }).listen(0);
  const b = await chromium.launch();
  const one = async (W, H, large) => {
    const tag = `${W}x${H}${large ? '-large' : ''}`;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.addInitScript(([h, l]) => { localStorage.setItem('horders.hero.v1', h); if (l) localStorage.setItem('horders.display.v1', JSON.stringify({ text: 'large' })); }, [hero, large]);
    const page = await ctx.newPage(), errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.route('https://*.supabase.co/**', (r) => r.abort());
    await page.goto(`http://127.0.0.1:${srv.address().port}/`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 20000 });
    await page.evaluate(kit + ';window.__kit = __kit;');
    for (const [name, on, want] of [['key-before', false, 'key'], ['key', true, 'key'], ['plain', true, 'plain'], ['none', true, 'none']]) {
      const r = await page.evaluate(([raw, on, want]) => {
        const K = window.__kit;
        K.hideWinFlow();
        K.RIVAL.on = true;
        const run = (seed) => { const h = K.toTreasures(JSON.parse(raw)); return { h, rw: K.applyRun(h, seed, { victory: true, tier: 15, time: 133, kills: 88, level: 15, damageDealt: 214000, talents: {}, fightsCleared: 3, dungeon: 'wrackline', ...(want === 'key' ? { keyLevel: 60 } : {}) }, false) }; };
        let seed = 1;
        while (seed < 200 && !!run(seed).rw.rival === (want === 'none')) seed++;
        K.RIVAL.on = on;
        const { h, rw } = run(seed);
        document.getElementById('title').hidden = true; document.getElementById('end').hidden = false;
        K.showWinFlow({ world: { summary: () => ({ time: 133, kills: 88, damageDealt: 214000 }), dungeonDef: { boss: 'auntEbb' } }, rewards: rw, hero: h, boss: null, heroArt: null, still: true });
        return { rival: h.inventory.find((i) => i.id === rw.rival)?.name, broke: rw.broke };
      }, [hero, on, want]);
      await page.waitForTimeout(400);
      await page.mouse.click(W / 2, 20);
      await page.waitForTimeout(500);
      const box = await page.locator('#winflow .wf-chest').boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.7);
      await page.waitForTimeout(900);
      const C = await page.evaluate(() => {
        const root = document.getElementById('winflow'), t = (s) => root.querySelector(s)?.textContent, w = root.querySelector('.wf-wear'), m = root.querySelector('.wf-moreitems');
        const off = [...root.querySelectorAll('.wf-item p, button')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && (q.left < -1 || q.right > innerWidth + 1 || q.bottom > innerHeight + 1); }).map((e) => e.className);
        return { name: t('.wf-name'), kind: t('.wf-kind'), up: t('.wf-up'), also: t('.wf-also'), more: t('.wf-moreitems'), moreSeen: !!m?.offsetParent, wear: w.hidden ? '' : w.textContent, scroll: root.scrollHeight - root.clientHeight, off };
      });
      await page.screenshot({ path: `${out}/${tag}-${name}.png` });
      console.log(tag, name, JSON.stringify(C));
      check(`${tag} ${name}: nothing cut`, C.scroll <= 1 && !C.off.length);
      if (on && r.rival) check(`${tag} ${name}: the trade leads and has its button`, C.name === r.rival && /trade|Better|Stronger/.test(C.up) && !!C.wear);
      if (on && r.broke) check(`${tag} ${name}: what broke down is said`, /broke down for \d+ ember/.test(C.more));
    }
    check(`${tag} page errors ${errs.join('; ')}`, !errs.length);
    await ctx.close();
  };
  try { await Promise.all([one(390, 844, false), one(320, 568, true), one(568, 320, false)]); } finally { await b.close(); srv.close(); }
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
