// The Halls map overlay (corner map, Map button, path arrow, Sealed/Walk in tag) for the clay restyle before/after.
//   npm run build && node docs/ux/clay-map/shots.cjs <outDir>     (VW/VH env: 430x932 iPhone 15 Pro Max by default)
// A solo Kiln t3 delve on autopilot (god mode) runs until 2 packs are cleared, then freezes out of a fight:
//   01-map:   the phone's opened map (seen rooms, cleared packs, sleeping packs, boss door, your dot);
//   02-arrow: map closed, the gold path arrow toward the next doorway;
//   03-fight: the next fight frozen with the grates down, on a 1280x800 desktop where the corner map stays open
//             (red sealed room + door bars), plus the arrow and tag forced to "Sealed";
//   04-walkin: the same, forced to the green "Walk in" (co-op).
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'docs/ux/clay-map/after';
fs.mkdirSync(out, { recursive: true });
const HERO = fs.readFileSync(path.resolve(process.env.HERO || 'tools/heroes/hero-t6.json'), 'utf8');
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
async function run(browser, vw, vh, mobile, shots) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile });
  await ctx.addInitScript((hero) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', hero); sessionStorage.setItem('seeded', '1'); } }, HERO);
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const shot = (n) => page.screenshot({ path: path.join(out, `${n}.jpg`), type: 'jpeg', quality: 85 });
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&god=1`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
  await page.evaluate(() => { const s = window.__ember.scene();
    s.scene.restart({ opts: { cls: 'bulwark', dungeon: 'kiln', tier: 3, invulnerable: true, seed: 7, halls: true }, hud: s.hud, onEnd: () => {} }); });
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 2, null, { timeout: 120000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 4; });
  await shots(page, shot);
  if (errs.length) console.log('page errors:', errs.slice(0, 3));
  await ctx.close();
}
const cleared = (n) => { const s = window.__ember.scene(), w = s.world, m = w.halls;
  if (!m) return false;
  const c = m.packs.filter((p) => p.state === 'cleared').length;
  if (c >= n && w.phase === 'cleared') { s.warp = 0; return true; } return false; };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await run(browser, +(process.env.VW || 430), +(process.env.VH || 932), true, async (page, shot) => {
    await page.waitForFunction(cleared, 2, { timeout: 600000, polling: 50 });
    await page.waitForTimeout(700);
    await shot('02-arrow');
    await page.evaluate(() => document.getElementById('hallsMapBtn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
    await page.waitForTimeout(700);
    await shot('01-map');
  });
  await run(browser, 1280, 800, false, async (page, shot) => {
    await page.waitForFunction(cleared, 2, { timeout: 600000, polling: 50 });
    await page.evaluate(() => { window.__ember.scene().warp = 2; });
    await page.waitForFunction(() => { const s = window.__ember.scene(), w = s.world;
      if (w.phase === 'fight' && w.time > 0 && (w.halls?.rooms || []).some((r) => r.lock != null && r.lock >= 1.2)) { s.warp = 0; return true; }
      return false; }, null, { timeout: 600000, polling: 50 });
    await page.waitForTimeout(700);
    // Stop the scene's update loop so the forced arrow and tag stay as set (the Halls view re-hides them each frame).
    await page.evaluate(() => { window.__ember.scene().scene.pause(); });
    await page.evaluate(() => { const a = document.getElementById('hallsArrow'), t = document.getElementById('hallsSealTag');
      a.hidden = false; a.className = 'sealed'; a.style.transform = 'translate(560px, 160px) rotate(-90deg)';
      t.hidden = false; t.className = ''; t.textContent = 'Sealed'; t.style.transform = 'translate(620px, 160px)'; });
    await page.waitForTimeout(300);
    await shot('03-fight');
    await page.evaluate(() => { const a = document.getElementById('hallsArrow'), t = document.getElementById('hallsSealTag');
      a.className = 'in'; t.className = 'in'; t.textContent = 'Walk in'; });
    await page.waitForTimeout(300);
    await shot('04-walkin');
  });
  await browser.close(); srv.close();
})();
