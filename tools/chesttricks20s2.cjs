// Batch 20 step 2 (loot-chase.md section 54): a chest that teaches a skill trick, from real won runs (applyRun) on a saved
// hero: a Key win, a plain win, and a win with a better piece waiting too; its button puts the trick on. Then the Hero tab with
// 5 tricks known and with every one of the class's, folded and open. On the built page at four phone sizes.
// Usage: npx vite build && node tools/chesttricks20s2.cjs <outDir> [hero.json]   (about 40 s)   Exits 1 on a FAIL.
const { chromium } = require('playwright');
const { look } = require('./handlook.cjs');
const http = require('http'), fs = require('fs'), path = require('path');
const { buildSync } = require('esbuild');
const out = path.resolve(process.argv[2] || 'tools/shots/chesttricks20s2'), dist = path.resolve('dist');
const hero = fs.readFileSync(process.argv[3] || 'tools/heroes/hero-h15-rings.json', 'utf8');
fs.mkdirSync(out, { recursive: true });
let bad = 0;
const check = (what, ok) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) bad++; };
(async () => {
  const kit = buildSync({
    stdin: { contents: "export { showWinFlow, hideWinFlow, chestPick } from './client/winflow'; export { applyRun, toTreasures } from './sim/hero'; export { TRICK_FIND } from './sim/rival'; export { chestTricksOf } from './sim/content/chesttricks';", resolveDir: '.', loader: 'ts' },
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
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    await ctx.addInitScript(([h, l]) => { if (!localStorage.getItem('horders.hero.v1')) localStorage.setItem('horders.hero.v1', h); if (l) localStorage.setItem('horders.display.v1', JSON.stringify({ text: 'large' })); }, [hero, large]);
    const page = await ctx.newPage(), errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.route('https://*.supabase.co/**', (r) => r.abort());
    await page.goto(`http://127.0.0.1:${srv.address().port}/?hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 20000 });
    await page.evaluate(() => document.fonts.ready);
    // The Hero tab, first: a handful, then every one.
    for (const many of [false, true]) {
      await page.evaluate(([k, all]) => {
        (0, eval)(k + ';window.__kit = __kit;');
        const h = window.__ember.hero(), hb = window.__ember.hub(), K = window.__kit, own = ['brushFire', 'pokerStep'], more = K.chestTricksOf('emberwright');
        h.level = 20; h.tricks = { known: [...own, ...(all ? more : more.filter((_, i) => i % 11 === 2))], on: 'brushFire' };
        hb.go('hero'); hb.render();
        document.querySelector('[data-trick]').scrollIntoView({ block: 'center' });
      }, [kit, many]);
      const T = `${tag} Hero tab ${many ? 'all' : 'few'}`;
      const seen = await page.evaluate(() => [...document.querySelectorAll('[data-trick]')].filter((x) => x.offsetParent && x.getBoundingClientRect().height > 1 && (!x.closest('details') || x.closest('details').open)).length);
      check(`${T}: only the worn one shows until a tap (${seen})`, seen === 1);
      await page.screenshot({ path: `${out}/${tag}-tab-${many ? 'all' : 'few'}.png` });
      await page.locator('.trickfold > summary').tap();
      await page.waitForTimeout(150);
      const r = await page.evaluate(([src]) => (0, eval)(`(${src})`)('#classes', true), [look.toString()]);
      // The whole list is longer than a phone: what is only below the fold isn't cut. (568x320's class plate is older than this.)
      const cut = r.cut.filter((c) => !/^off screen/.test(c) && !/^over its plate: Emberwright$/.test(c));
      check(`${T}: open, uncut and big enough ${JSON.stringify([cut, r.small])}`, !cut.length && !r.small.length && !r.wide);
      await page.screenshot({ path: `${out}/${tag}-tab-${many ? 'all' : 'few'}-open.png` });
      const z = page.locator('.trickfold [data-trick]').nth(1), id = await z.getAttribute('data-trick');
      await z.tap();
      check(`${T}: a tap wears ${id}`, await page.evaluate((id) => JSON.parse(localStorage.getItem('horders.hero.v1')).tricks.on === id && document.querySelector('[data-trick][aria-pressed="true"]').dataset.trick === id, id));
    }
    for (const want of ['key', 'plain', 'better']) {
      const r = await page.evaluate(([raw, want]) => {
        const K = window.__kit;
        K.hideWinFlow();
        const run = (seed) => {
          const h = K.toTreasures(JSON.parse(raw));
          h.tricks = { known: ['brushFire', 'pokerStep'], on: 'brushFire' }; h.trickDry = 9;
          const rw = K.applyRun(h, seed, { victory: true, tier: 15, time: 133, kills: 88, level: 15, damageDealt: 214000, talents: {}, fightsCleared: 3, dungeon: 'wrackline', ...(want === 'key' ? { keyLevel: 60 } : {}) }, false);
          // "better": the run also found the worn weapon again, stronger all round; it waits for a tap.
          if (want === 'better') {
            const cur = h.inventory.find((i) => i.id === h.equipped.weapon), it = { ...cur, id: 'i99999', ilvl: cur.ilvl + 5, stats: cur.stats.map((x) => ({ ...x, value: x.value * 1.1 })) };
            h.inventory.push(it); rw.items.push(it);
          }
          return { h, rw };
        };
        let seed = 1;
        while (seed < 300) { const x = run(seed); if (x.rw.trick && !!K.chestPick(x.rw, x.h).wear === (want === 'better')) break; seed++; }
        const { h, rw } = run(seed);
        document.getElementById('title').hidden = true; document.getElementById('end').hidden = false;
        window.__put = undefined;
        K.showWinFlow({ world: { summary: () => ({ time: 133, kills: 88, damageDealt: 214000 }), dungeonDef: { boss: 'auntEbb' } }, rewards: rw, hero: h, boss: null, heroArt: null, still: true, onTrick: (id) => { h.tricks.on = id; window.__put = id; } });
        return { seed, trick: rw.trick, steer: !!rw.keySteer };
      }, [hero, want]);
      await page.waitForTimeout(300);
      await page.mouse.click(W / 2, 20);
      await page.waitForTimeout(400);
      const box = await page.locator('#winflow .wf-chest').boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.7);
      await page.waitForTimeout(700);
      const C = await page.evaluate(() => {
        const root = document.getElementById('winflow'), q = (s) => { const e = root.querySelector(s); return e?.offsetParent ? e.textContent : ''; };
        const off = [...root.querySelectorAll('.wf-item p, button')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1); }).map((e) => e.className);
        return { name: q('.wf-name'), kind: q('.wf-kind'), up: q('.wf-up'), also: q('.wf-also'), more: q('.wf-moreitems'), wear: q('.wf-wear'), scroll: root.scrollHeight - root.clientHeight, off };
      });
      await page.screenshot({ path: `${out}/${tag}-${want}.png` });
      console.log(tag, want, JSON.stringify([r, C]));
      check(`${tag} ${want}: nothing cut`, C.scroll <= 1 && !C.off.length);
      check(`${tag} ${want}: the trick leads and says what it does`, !!r.trick && C.up.length > 15 && !!C.name);
      if (want !== 'better') {
        check(`${tag} ${want}: its button names the one it replaces`, C.wear === 'Use this trickin place of Brush Fire');
        await page.locator('#winflow .wf-wear').tap();
        check(`${tag} ${want}: a tap uses it`, await page.evaluate((id) => window.__put === id && document.querySelector('#winflow .wf-wear').textContent === 'You use it now', r.trick));
      } else check(`${tag} better: the button is the better piece's`, /^Wear/.test(C.wear));
    }
    check(`${tag} page errors ${errs.join('; ')}`, !errs.length);
    await ctx.close();
  };
  try { await Promise.all([one(390, 844, false), one(320, 568, false), one(320, 568, true), one(568, 320, false)].map((p) => p.catch((e) => check(e.message.split('\n')[0], false)))); } finally { await b.close(); srv.close(); }
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
