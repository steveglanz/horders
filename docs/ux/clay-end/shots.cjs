// End screens, the opening's wake screen and the 3D loading card at iPhone 15 Pro Max size, for the clay restyle
// before/after.   npx vite build && node docs/ux/clay-end/shots.cjs <outDir>     (VW=320 VH=568 for the small phone)
// Plays in 2D (?hd2d=0, the end screens are page UI over the game) with the bot on and the game sped up:
//   01-wake      fresh save, the opening's title ("Tap to wake")
//   02-loading   the 3D loading card, shown by hand with its real title text
//   03-openloss  fresh save, opening played, hero felled with the Kiln Mother at ~40% (lose -> upgrade -> rematch)
//   04-home      fresh save, opening won (the Home card)
//   05-win       a seasoned hero (tools/heroes/hero-t6.json) wins a Kiln t3 delve (foes cut to 1 health in the page)
//   06-loss      the same hero felled in the second fight of a Kiln t4 delve
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = path.resolve(process.argv[2] || 'docs/ux/clay-end/after');
fs.mkdirSync(out, { recursive: true });
const HERO = fs.readFileSync(path.resolve(process.env.HERO || 'tools/heroes/hero-t6.json'), 'utf8');
const dist = path.resolve('dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const W = +(process.env.VW || 430), H = +(process.env.VH || 932);
const errs = [];
async function fresh(b, hero) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  if (hero) await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(e.message));
  return { ctx, page };
}
const shot = (page, n) => page.screenshot({ path: path.join(out, `${n}.jpg`), type: 'jpeg', quality: 82 });
const endShown = () => !document.querySelector('#end').hidden;
// The opening, played by the bot; lose=true fells the hero once the Kiln Mother is at ~40%.
async function opening(b, lose, name) {
  const { ctx, page } = await fresh(b);
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=0`);
  await page.waitForFunction(() => !!window.__ember);
  await page.waitForTimeout(800);
  if (!lose) await shot(page, '01-wake');
  for (let k = 0; k < 3; k++) { await page.touchscreen.tap(W / 2, H * 0.56); await page.waitForTimeout(500); }
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 30000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 4; });
  await page.waitForFunction((lose) => {
    const w = window.__ember.scene().world;
    if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
    const boss = w.enemies.find((e) => e.alive && e.def.rank === 'boss');
    if (boss && w.state === 'running') { if (lose) { boss.hp = Math.min(boss.hp, boss.maxHp * 0.4); w.player.hp = 0; } else boss.hp = Math.min(boss.hp, 1); }
    if (!lose) for (const e of w.enemies) if (e.alive) e.hp = Math.min(e.hp, 1);
    return !document.querySelector('#end').hidden;
  }, lose, { timeout: 300000, polling: 200 });
  await page.waitForTimeout(1800);
  await shot(page, name);
  await ctx.close();
}
// A seasoned hero's delve; lose=true fells the hero in the second fight.
async function delve(b, lose, name) {
  const { ctx, page } = await fresh(b, HERO);
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=0`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 60000 });
  await page.evaluate((lose) => {
    const s = window.__ember.scene();
    s.scene.restart({ opts: { cls: 'emberwright', dungeon: 'kiln', tier: lose ? 4 : 3, seed: 7 }, hud: s.hud, onEnd: s.onEnd });
  }, lose);
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 2, null, { timeout: 60000 });
  await page.waitForFunction((lose) => {
    const s = window.__ember.scene(); const w = s.world; s.autopilot = true; s.autoPick = true; s.warp = 4;
    if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
    if (w.state === 'running') {
      if (lose && w.encounter >= 1) w.player.hp = 0;
      else for (const e of w.enemies) if (e.alive) e.hp = Math.min(e.hp, 1);
      if (!lose) w.player.hp = w.player.maxHp;
    }
    return !document.querySelector('#end').hidden;
  }, lose, { timeout: 400000, polling: 200 });
  await page.waitForTimeout(2200);
  await shot(page, name);
  await page.evaluate(() => { const e = document.querySelector('#end'); e.scrollTop = e.scrollHeight; });
  await page.waitForTimeout(300);
  await shot(page, name + '-foot');
  await ctx.close();
}
(async () => {
  const b = await chromium.launch();
  await opening(b, false, '04-home');
  // Loading card: the real element and its real title text, shown by hand over the hub.
  {
    const { ctx, page } = await fresh(b, HERO);
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember);
    await page.waitForTimeout(800);
    await page.evaluate(() => { const s = document.getElementById('hd2dLoad'); s.querySelector('.hl-title').textContent = 'Entering the Kiln'; s.hidden = false; });
    await page.waitForTimeout(500);
    await shot(page, '02-loading');
    await page.evaluate(() => document.getElementById('hd2dLoad').classList.add('failed'));
    await page.waitForTimeout(200);
    await shot(page, '02b-loading-failed');
    await ctx.close();
  }
  await opening(b, true, '03-openloss');
  await delve(b, false, '05-win');
  await delve(b, true, '06-loss');
  console.log(out, errs.length ? errs.join('; ') : 'no errors');
  await b.close(); srv.close();
})();
