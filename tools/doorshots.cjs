// Batch 4 step 5 (roadmap.md, "Every boss door is easy to find"): in the real build, 3D, on a phone, once the boss door
// opens, does the screen point the way from anywhere in the door guard's room? For each seed the average bot plays the
// Glarewell (god mode) to the door opening, then the hero is put on each of tools/doorcheck.ts's guard-room spots and,
// after a few frames, the shot records whether the room arrow shows (#hallsArrow) or the boss door is on screen.
// A spot with neither is a fail (14 Dec panel: ~28 s to find the Glarewell door; the arrow hid in a cross room's arm).
//
// Usage: npx vite build && npx vite build -c vite.hd2d.config.ts && node tools/doorshots.cjs [place] [tier]
//   SEEDS=1,2,3 (default) OUT=dir for the shots (default /tmp/doorshots) VP=390x844
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path'); const { execSync } = require('child_process');
const place = process.argv[2] || 'glarewell';
const tier = Number(process.argv[3] || 7);
const seeds = (process.env.SEEDS || '1,2,3').split(',').map(Number);
const out = process.env.OUT || '/tmp/doorshots';
const [vw, vh] = (process.env.VP || '390x844').split('x').map(Number);
const dist = process.env.DIST || 'dist';
fs.mkdirSync(out, { recursive: true });
// The guard-room spots, from the sim (the map is the seed's, same in the page).
const spots = JSON.parse(execSync(`npx tsx -e "import { World } from './sim/world'; import { guardSpots } from './tools/doorcheck'; const o = {}; for (const s of [${seeds}]) { const w = new World({ seed: s, dungeon: '${place}', tier: ${tier}, cls: 'bulwark', halls: true }); const m = w.halls; o[s] = guardSpots(m, m.packs.find((p) => p.guard).room); } console.log(JSON.stringify(o));"`, { encoding: 'utf8' }).trim().split('\n').pop());
const srv = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  const f = path.join(dist, p === '/hd2d.js' ? 'hd2d.js' : 'index.html');
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' });
  r.end(fs.readFileSync(path.resolve(f)));
}).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.addInitScript(() => localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full' })));
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?god=1&halls=1&hd2d=1`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => { const h = window.__ember.hero(); h.maxTier = Math.max(h.maxTier, 15); h.runs = Math.max(h.runs, 3); });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
  const rows = [];
  let fails = 0;
  for (const seed of seeds) {
    await page.evaluate(([place, tier, seed]) => {
      const s = window.__ember.scene();
      s.scene.restart({ opts: { cls: 'bulwark', dungeon: place, tier, invulnerable: true, halls: true, seed }, hud: s.hud, onEnd: () => {} });
    }, [place, tier, seed]);
    await page.waitForFunction(() => window.__ember.scene()?.world?.halls && window.__ember.scene().world.tick > 2, null, { timeout: 120000 });
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.autoAverage = true; s.warp = 4; });
    // Until the door guard's pack is cleared and no fight or pick is up.
    await page.waitForFunction(() => { const w = window.__ember.scene()?.world; const m = w?.halls; return !!m && !m.done && m.packs.some((p) => p.guard && p.state === 'cleared') && w.phase !== 'fight' && w.state === 'running'; }, null, { timeout: 900000, polling: 200 });
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = false; s.warp = 1; });
    // A fresh save opens on the title ("Tap to wake."), over the delve this tool restarted: take it off for the shots.
    await page.evaluate(() => { for (const e of document.querySelectorAll('#wake, .overlay.screen')) e.hidden = true; });
    const list = spots[seed];
    for (let k = 0; k < list.length; k++) {
      await page.evaluate(([x, y]) => { const w = window.__ember.scene().world; const p = w.player; p.x = p.px = x; p.y = p.py = y; }, [list[k].x, list[k].y]);
      await page.waitForTimeout(900); // the camera eases to the hero
      const r = await page.evaluate(() => {
        const sc = window.__ember.scene(); const w = sc.world; const v = sc.hd2d; const m = w.halls;
        const a = document.getElementById('hallsArrow');
        const at = v.project(m.door.x, m.door.y);
        const door = !!at && at.x > 0 && at.x < innerWidth && at.y > 0 && at.y < innerHeight;
        return { arrow: !!a && !a.hidden, door, hero: [Math.round(w.player.x), Math.round(w.player.y)] };
      });
      const file = path.join(out, `${place}-s${seed}-spot${k}.png`);
      await page.screenshot({ path: file });
      const ok = r.arrow || r.door;
      if (!ok) fails++;
      rows.push({ seed, spot: k, ...r, ok, file });
      console.log(JSON.stringify(rows.at(-1)));
    }
  }
  console.log(`${place} t${tier}: ${rows.length - fails}/${rows.length} spots show the arrow or the door`, errs.length ? `\nerrors:\n${errs.join('\n')}` : '(no page errors)');
  await b.close(); srv.close();
  process.exit(fails || errs.length ? 1 : 0);
})();
