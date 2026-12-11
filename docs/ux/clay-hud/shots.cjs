// In-run HUD, pause and Spark draft at iPhone 15 Pro Max size (430x932 CSS px), for the clay restyle before/after.
//   npx vite build && node docs/ux/clay-hud/shots.cjs <outDir>      (VW=320 VH=568 for the small phone)
// A Kiln t3 delve with 3 bot party members (party frames), the sim frozen (warp 0), then the nearest foe is dressed
// as a casting elite so the target frame and its cast bar show; a loot toast and a slim warning are called through
// the real HUD. The draft uses three real Emberwright Sparks (one of them a Fusion part).
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'docs/ux/clay-hud/after';
fs.mkdirSync(out, { recursive: true });
const HERO = fs.readFileSync(path.resolve(process.env.HERO || 'tools/heroes/hero-t6.json'), 'utf8');
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: +(process.env.VW || 430), height: +(process.env.VH || 932) }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript((hero) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', hero); sessionStorage.setItem('seeded', '1'); } }, HERO);
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const shot = (n) => page.screenshot({ path: path.join(out, `${n}.jpg`), type: 'jpeg', quality: 80 });
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&god=1`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
  await page.evaluate(() => {
    const s = window.__ember.scene();
    const party = [{ cls: 'bulwark', name: 'Bulwark (bot)' }, { cls: 'lumen', name: 'Lumen (bot)' }, { cls: 'duskblade', name: 'Cutwick (bot)' }];
    s.scene.restart({ opts: { cls: 'emberwright', dungeon: 'kiln', tier: 3, invulnerable: true, seed: 7, party, partySize: 4, fillBots: 3 }, hud: s.hud, onEnd: () => {} });
  });
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 2, null, { timeout: 120000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 1; });
  // Run until a few foes are near, then freeze.
  await page.waitForFunction(() => { const s = window.__ember.scene(), w = s.world, p = w.player;
    const near = w.enemies.filter((e) => e.alive && Math.hypot(e.x - p.x, e.y - p.y) < 420).length;
    if (near >= 3 || w.time > 40) { s.warp = 0; return true; } return false; }, null, { timeout: 600000, polling: 50 });
  await page.evaluate(() => {
    const s = window.__ember.scene(), w = s.world, p = w.player;
    const e = w.enemies.filter((e) => e.alive).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (e) { e.def = { ...e.def, rank: 'elite', title: 'Elite' }; e.castId = 'shot'; e.castName = 'Glaze Burst'; e.castT = 0.7; e.castDur = 1.6; e.hp = e.maxHp * 0.62; }
    const it = window.__ember.hero().inventory?.[0];
    if (it) s.hud.toast(it, true, 14);
  });
  await page.waitForTimeout(900);
  await shot('01-fight');
  await page.evaluate(() => { const s = window.__ember.scene(); s.hud.warn('Kiln Mother', 'Fire Glaze in 2 s: step out of the ring'); });
  await page.waitForTimeout(500);
  await shot('02-warning');
  await page.evaluate(() => window.__ember.scene().hud.banner('The Kiln', 'Fight 2 of 5'));
  await page.waitForTimeout(700);
  await shot('03-banner');
  await page.evaluate(() => window.__ember.scene().togglePause(true));
  await page.waitForTimeout(500);
  await shot('04-pause');
  await page.evaluate(() => { const d = document.querySelector('#pause .psettings'); if (d) d.open = true; });
  await page.waitForTimeout(300);
  await shot('05-pause-settings');
  await page.evaluate(() => {
    const s = window.__ember.scene(); const w = s.world;
    s.togglePause(false); s.paused = true;
    w.talents = { searingBurn: 1, conflagration: 1, phoenixLance: 0 };
    w.state = 'draft';
    w.choices = [{ id: 'brushFire', nextRank: 1 }, { id: 'quickcast', nextRank: 1 }, { id: 'kindledGround', nextRank: 1 }];
    s.hud.draftShownFor = -1;
    s.hud.showDraft(w);
  });
  await page.waitForTimeout(900);
  await shot('06-draft');
  console.log(out, errs.length ? errs.join('; ') : 'no errors');
  await browser.close(); srv.close();
})();
