// Batch 8 fix 9a shots and checks (3D, deviceScaleFactor 2, default 320x568 and 430x932): in the Kiln Mother's kiln
// stage a blow on her floats "No effect: break the bellows" and every live bellows wears the gold chevron (.bellowsMark).
// A saved hero delves the Kiln at tier 1 on autopilot; at the boss her health is cut to just under stage 2, the
// autopilot walks on, and once she is in the kiln the hero steps beside her, faces her and casts. The Emberwright's
// orbs and wave reach her; a melee hero's blows need a target, and she is never one in the kiln.
// Usage: npx vite build && node tools/kilnhintshots.cjs [outDir]   (HERO=emberwright/hero-t4 SEED=4 VPS=320x568,430x932)
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');

const out = path.resolve(process.argv[2] || '/tmp/kiln-hint');
fs.mkdirSync(out, { recursive: true });
const HERO = process.env.HERO || 'emberwright/hero-t4';
const SEED = Number(process.env.SEED || 4);
const VPS = (process.env.VPS || '320x568,430x932').split(',').map((v) => v.split('x').map(Number));
const dist = path.resolve('dist');
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);

let bad = 0;
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; return c; };

async function run(browser, vw, vh) {
  const tag = `${vw}x${vh}`;
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const hero = fs.readFileSync(path.resolve(`tools/heroes/matrix/${HERO}.json`), 'utf8');
  await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
  // Screen px of a world spot in either look (the 3D view's projection, or the 2D camera's), as GameScene.bellowsMarks.
  await ctx.addInitScript(() => { window.__kproj = (s, x, y) => { if (s.hd2d) return s.hd2d.project(x, y); const cam = s.cameras.main; const r = s.game.canvas.getBoundingClientRect(); const zc = cam.zoom * (r.width / s.game.canvas.width); return { x: (x - cam.worldView.x) * zc, y: (y - cam.worldView.y) * zc }; }; });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=${SEED}`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(500);
  await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 1; h.render(); document.getElementById('startBtn').click(); });
  await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running', null, { timeout: 90000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 3; });
  // Her fight: cut her to just under stage 2.
  for (let t0 = Date.now(), said = t0; ;) {
    // The rooms before her are not what this checks: their foes are left at 1 health so a big phone's software-GPU
    // run (about a sixth of real time at 430x932) gets to her in minutes.
    const st = await page.evaluate(() => { const s = window.__ember.scene(); const w = s.world; for (const e of w.enemies) if (e.alive && e.def.rank !== 'boss' && e.hp > 1) e.hp = 1; const b = w.enemies[w.bossIndex]; return { at: w.bossIndex >= 0 && b?.alive && b.kind === 'kilnMother' && w.kmStage === 1, state: w.state, phase: w.phase, time: Math.round(w.time), hp: Math.round(w.player.hp), auto: s.autopilot, fight: w.fightIndex }; });
    if (st.at) break;
    if (Date.now() - t0 > 540000) throw new Error(`(${tag}) never reached her: ${JSON.stringify(st)}`);
    if (Date.now() - said > 30000) { said = Date.now(); console.log(`(${tag}) on the way:`, JSON.stringify(st)); }
    await page.waitForTimeout(250);
  }
  await page.evaluate(() => { const w = window.__ember.scene().world; const b = w.enemies[w.bossIndex]; b.hp = b.maxHp * 0.58; window.__ember.scene().warp = 1; });
  // A bellows on screen (the camera follows the hero; the autopilot walks to each one to break it).
  await page.waitForFunction(() => { const s = window.__ember.scene(); const w = s.world; const r = s.game.canvas.getBoundingClientRect(); return w.kmInKiln && w.enemies.some((e) => { if (!e.alive || e.kind !== 'kilnBellows') return false; const a = window.__kproj(s, e.x, e.y); return a && a.x > 40 && a.x < r.width - 40 && a.y > 160 && a.y < r.height - 120; }); }, null, { timeout: 60000, polling: 50 });
  // Her "Into the kiln" line (a timed banner) clears first, with the run held (warp 0) so the bellows stays up.
  await page.evaluate(() => { window.__ember.scene().warp = 0; });
  await page.waitForTimeout(3000);
  const marks = await page.evaluate(() => {
    const w = window.__ember.scene().world;
    const s = window.__ember.scene(); const r = s.game.canvas.getBoundingClientRect();
    // Bellows on screen (a chevron for one off screen stays hidden, as the door guard's does).
    const live = w.enemies.filter((e) => { if (!e.alive || e.kind !== 'kilnBellows') return false; const a = window.__kproj(s, e.x, e.y); return a && a.x >= 20 && a.x <= r.width - 20 && a.y <= r.height - 10; }).length;
    const shown = [...document.querySelectorAll('.bellowsMark')].filter((e) => !e.hidden).length;
    return { look: s.hd2d ? '3D' : '2D', live, shown, all: w.enemies.filter((e) => e.alive && e.kind === 'kilnBellows').length };
  });
  if (ok(marks.live >= 1 && marks.shown === marks.live, `(${tag}) gold chevron on every live bellows on screen (${marks.shown} of ${marks.live}; ${marks.all} live; ${marks.look})`)) {
    await page.screenshot({ path: `${out}/${tag}-bellows.png` });
    await page.evaluate(() => { window.__ember.scene().warp = 1; });
  }
  // The hero steps beside her and swings/casts at her; read the float's text.
  const hpBefore = await page.evaluate(() => { const s = window.__ember.scene(); const w = s.world; const b = w.enemies[w.bossIndex]; s.autopilot = false; w.player.x = b.x + 60; w.player.y = b.y + 10; w.player.facing = Math.PI; return b.hp; });
  let said = false;
  for (let k = 0; k < 40 && !said; k++) {
    await page.evaluate((k) => { const s = window.__ember.scene(); const w = s.world; const b = w.enemies[w.bossIndex]; w.player.x = b.x + 60; w.player.y = b.y + 10; w.player.hp = w.player.maxHp; s.cast(k % 2 ? 1 : 0); }, k);
    await page.waitForTimeout(100);
    said = await page.evaluate(() => window.__ember.scene().floats.some((f) => f.life > 0 && f.txt.text === 'No effect: break the bellows'));
  }
  if (ok(said, `(${tag}) a blow on her floats "No effect: break the bellows"`)) {
    // Held on screen for the shot (a float lasts 1.1 s, and a software-GPU shot can take longer than that to start).
    await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; for (const f of s.floats) if (f.txt.text === 'No effect: break the bellows') f.life = 4; });
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${out}/${tag}-no-effect.png` });
  }
  const hpAfter = await page.evaluate(() => { const w = window.__ember.scene().world; return w.enemies[w.bossIndex].hp; });
  ok(hpAfter === hpBefore, `(${tag}) her health held in the kiln (${Math.round(hpBefore)} -> ${Math.round(hpAfter)})`);
  // Break the bellows: the chevrons go with them.
  await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 1; s.autopilot = true; });
  await page.waitForFunction(() => window.__ember.scene().world.kmStage === 3, null, { timeout: 90000, polling: 100 });
  await page.waitForTimeout(200);
  const left = await page.evaluate(() => [...document.querySelectorAll('.bellowsMark')].filter((e) => !e.hidden).length);
  ok(left === 0, `(${tag}) out of the kiln: no chevrons left (${left})`);
  ok(!errs.length, `(${tag}) no page errors ${errs.length ? JSON.stringify(errs.slice(0, 2)) : ''}`);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try { for (const [w, h] of VPS) await run(browser, w, h); } finally { await browser.close(); srv.close(); }
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
