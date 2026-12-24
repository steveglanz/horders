// Batch 16 step 5zzzzx (loot-chase.md section 45): the Trade Hall's skill tricks. For each class with both learned, on phone
// sizes: both show with what they do, uncut and at least 40 px tall; a tap wears the other and the save has it; a skill swapped
// for an ability option says which skill its trick needs. Then a delve: the run's hero wears the trick, with no Spark held.
// Usage: npm run build && node tools/tricks5zzzzx.cjs <outDir>   Exits 1 on a FAIL.
const { chromium } = require('playwright');
const { look } = require('./handlook.cjs');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/tricks');
fs.mkdirSync(out, { recursive: true });
const TRICKS = { emberwright: ['brushFire', 'pokerStep'], duskblade: ['redSpill', 'shearSpin'], bulwark: ['rimRush', 'spikeBloom'], lumen: ['noonFlash', 'lampWalk'], slagbinder: ['crackLine', 'hotCoat'] };
const dist = path.resolve('dist');
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' }[path.extname(f)] || 'application/octet-stream' });
  r.end(fs.readFileSync(f));
}).listen(0);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch();
  const one = async ([W, H, large]) => {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    const save = { ...JSON.parse(fs.readFileSync(path.join(__dirname, 'heroes/hero-h10-keys.json'), 'utf8')), cls: 'emberwright' };
    await page.addInitScript(([h, t]) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
      localStorage.setItem('horders.display.v1', JSON.stringify({ text: t }));
    }, [save, large ? 'large' : 'normal']);
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub() && document.getElementById('wake')?.hidden !== false);
    await page.evaluate(() => document.fonts.ready);
    ok(await page.evaluate(() => { window.__ember.hub().go('hero'); return !document.querySelector('[data-trick]'); }), `${W}x${H} nothing about tricks before one is learned`);
    for (const [cls, [a, z]] of Object.entries(TRICKS)) {
      const tag = `${W}x${H}${large ? 'L' : ''} ${cls}`;
      await page.evaluate(([c, known]) => {
        const h = window.__ember.hero(), hb = window.__ember.hub();
        if (h.cls !== c) document.querySelector(`[data-cls="${c}"]`).click();
        h.level = 20; h.tricks = { known, on: known[0] }; hb.render();
        document.querySelector('[data-trick]').scrollIntoView({ block: 'center' });
      }, [cls, [a, z]]);
      await page.waitForTimeout(200);
      const r = await page.evaluate(([src]) => (0, eval)(`(${src})`)('#classes', true), [look.toString()]);
      ok(!r.cut.length && !r.small.length && !r.wide && !r.fonts.length, `${tag} uncut ${JSON.stringify([r.cut, r.small, r.fonts])}`);
      await page.screenshot({ path: path.join(out, `${tag.replace(/ /g, '-')}.png`) });
      await page.locator(`[data-trick="${z}"]`).tap();
      const on = await page.evaluate(() => [document.querySelector('[data-trick][aria-pressed="true"]').dataset.trick, JSON.parse(localStorage.getItem('horders.hero.v1')).tricks.on]);
      ok(on[0] === z && on[1] === z, `${tag} a tap wears ${on}`);
    }
    await page.evaluate(() => { document.querySelector('[data-cls="emberwright"]').click(); });
    await page.evaluate(() => { const h = window.__ember.hero(); h.tricks = { known: ['brushFire', 'pokerStep'], on: 'pokerStep' }; window.__ember.hub().render(); document.querySelector('[data-alt][data-on="1"]').scrollIntoView(); });
    const slots = await page.evaluate(() => { for (const id of [...document.querySelectorAll('[data-alt][data-on="1"]')].map((x) => x.dataset.alt)) document.querySelector(`[data-alt="${id}"][data-on="1"]`).click(); return [...document.querySelectorAll('[data-trick]')].map((x) => x.querySelector('.trk').textContent); });
    ok(slots.join() === 'Needs Flame Wave,Needs Blink', `${W}x${H} swapped skills: ${slots}`);
    await page.screenshot({ path: path.join(out, `${W}x${H}${large ? 'L' : ''}-needs.png`) });
    const ran = await page.evaluate(async () => {
      for (const x of [...document.querySelectorAll('[data-alt][data-on="0"]')].map((y) => y.dataset.alt)) document.querySelector(`[data-alt="${x}"][data-on="0"]`).click();
      document.getElementById('startBtn').click();
      for (let i = 0; i < 100 && !window.__ember.scene()?.world; i++) await new Promise((r) => setTimeout(r, 100));
      const w = window.__ember.scene()?.world;
      return w && [w.player.trick, w.rank('pokerStep'), Object.keys(w.talents).length];
    });
    ok(ran?.join() === 'pokerStep,1,0', `${W}x${H} in the run: ${ran}`);
    ok(!errs.length, `${W}x${H} no page error ${errs[0] ?? ''}`);
    await ctx.close();
  };
  await Promise.all([[390, 844], [320, 568, true], [844, 390]].map((v) => one(v).catch((e) => ok(false, `${v} ${e.message.split('\n')[0]}`))));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
