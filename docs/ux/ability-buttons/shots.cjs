// Action bar shots in WebKit at phone sizes (12 Dec bigger ability tiles). npx vite build, then from the repo root:
//   PLAYWRIGHT_BROWSERS_PATH=<webkit> node docs/ux/ability-buttons/shots.cjs <outDir>   env SIZES=430x932,320x568 CLS=emberwright FLAT=0 (3D) NAMES='["Combustion"]' (fit check) ENG=chromium
const { webkit, chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || '/tmp/bar'; fs.mkdirSync(out, { recursive: true });
const HERO = fs.readFileSync(path.resolve('tools/heroes/hero-t6.json'), 'utf8');
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
const SIZES = (process.env.SIZES || '430x932,390x844,375x667,320x568,932x430').split(',');
const CLASSES = (process.env.CLS || 'emberwright,bulwark').split(',');
const FLAT = process.env.FLAT !== '0';
(async () => {
  const eng = process.env.ENG === 'chromium' ? chromium : webkit;
  const browser = await eng.launch();
  for (const size of SIZES) for (const cls of CLASSES) {
    const [vw, vh] = size.split('x').map(Number);
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, isMobile: eng === chromium, hasTouch: true });
    await ctx.addInitScript((hero) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', hero); sessionStorage.setItem('seeded', '1'); } }, HERO);
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&god=1${FLAT ? '&flat=1' : ''}`);
    await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
    await page.evaluate((cls) => { const s = window.__ember.scene();
      s.scene.restart({ opts: { cls, dungeon: 'kiln', tier: 3, invulnerable: true, seed: 7 }, hud: s.hud, onEnd: () => {} }); }, cls);
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 2, null, { timeout: 120000 });
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 1; });
    await page.waitForFunction(() => { const s = window.__ember.scene(), w = s.world, p = w.player;
      const near = w.enemies.filter((e) => e.alive && Math.hypot(e.x - p.x, e.y - p.y) < 420).length;
      if (near >= 2 || w.time > 25) { s.warp = 0; return true; } return false; }, null, { timeout: 600000, polling: 50 });
    await page.evaluate(() => { const s = window.__ember.scene(), w = s.world, p = w.player;
      p.cds = p.cds.map((c, i) => i === 1 ? 4.2 : 0);
      const e = w.enemies.filter((e) => e.alive).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (e) { e.def = { ...e.def, rank: 'elite', title: 'Elite' }; e.castId = 'shot'; e.castName = 'Glaze Burst'; e.castT = 0.7; e.castDur = 1.6; } });
    await page.waitForTimeout(900);
    const name = `${size}-${cls}`;
    await page.screenshot({ path: path.join(out, `${name}.jpg`), type: 'jpeg', quality: 80 });
    const info = await page.evaluate(() => [...document.querySelectorAll('#actionbar .ab')].filter((b) => !b.hidden && b.offsetParent).map((b) => {
      const r = b.getBoundingClientRect(), n = b.querySelector('.n'); const ns = getComputedStyle(n);
      return `${n.textContent}:${Math.round(r.width)}x${Math.round(r.height)}@${Math.round(r.left)},${Math.round(r.top)} font ${ns.fontSize} clip ${n.scrollHeight > n.clientHeight + 1 || n.scrollWidth > n.clientWidth + 1 ? 'YES' : 'no'}`; }));
    if (process.env.NAMES) { const res = await page.evaluate((names) => { const out = []; const hud = window.__ember.scene().hud; const g = document.createElement('canvas').getContext('2d');
        const b = [...document.querySelectorAll('#actionbar .ab:not(.roll)')].filter((b) => b.offsetParent)[0]; const n = b.querySelector('.n'); const old = n.textContent;
        for (const nm of names) { n.textContent = nm; hud.fitAbNames(); const cs = getComputedStyle(n); g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
          const room = n.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); const ls = parseFloat(cs.letterSpacing) || 0;
          const wd = Math.max(...nm.split(' ').map((w) => g.measureText(w).width + ls * w.length)); const lines = Math.round(n.getBoundingClientRect().height / parseFloat(cs.lineHeight));
          out.push(`${nm} ${parseFloat(cs.fontSize).toFixed(1)}px${wd > room + 0.5 ? ' WIDE' : ''}${n.scrollHeight > n.clientHeight + 1 ? ' TALL' : ''}`); }
        n.textContent = old; hud.fitAbNames(); return out; }, JSON.parse(process.env.NAMES));
      console.log('  names:', res.join(' | ')); }
    const bar = await page.evaluate(() => { const r = document.getElementById('actionbar').getBoundingClientRect(); return `bar ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`; });
    console.log(bar);
    console.log(name, errs.length ? 'ERR ' + errs.join(';') : '', '\n  ' + info.join('\n  '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})();
