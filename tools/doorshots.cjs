// Batch 4 step 5: can a player see the way to the open boss door? For each launch place and seed, the real build (3D,
// phone 390x844, invulnerable): every pack on the map is cleared, the hero stands in the door guard's room (R5) at
// its south doorway, and the boss door is open. Then it reads what the screen shows: the boss door on screen or not,
// the gold edge arrow shown or not and where it points, and takes a shot. A run FAILS when neither the door nor the
// arrow is on screen (the 14 Dec panel's Glarewell: "the arrow pointed elsewhere", about 28 s to find the door).
// Usage: npm run build && node tools/doorshots.cjs <outDir> [places=glarewell,kiln,...] [seeds=1,2,3] [view=p390|p320]
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots/doors';
const opt = (k, d) => (process.argv.find((a) => a.startsWith(k + '=')) || '').slice(k.length + 1) || d;
const places = opt('places', 'kiln,foundry,glarewell,coldmarrow,wrackline,hammerdeep').split(',');
const seeds = opt('seeds', '1,2,3').split(',').map(Number);
const view = opt('view', 'p390');
const SPOTS = opt('spots', 'south,mid,west,east,nw,ne').split(',');
const look = opt('look', '3d'); // 2d: the 2D view (?hd2d=0), as the playtest panel's driver plays with --2d
const TIER = { kiln: 1, foundry: 4, glarewell: 7, coldmarrow: 10, wrackline: 13, hammerdeep: 4 };
const VIEW = { p390: { width: 390, height: 844 }, p320: { width: 320, height: 568 } };
fs.mkdirSync(out, { recursive: true });
const dist = process.env.DIST || 'dist';
const srv = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  const f = path.join(dist, p === '/' ? 'index.html' : p);
  const file = fs.existsSync(f) && fs.statSync(f).isFile() ? f : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : 'text/html' });
  r.end(fs.readFileSync(path.resolve(file)));
}).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: VIEW[view], deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  // A Lumen with every launch tier open (the matrix's tier 13 climber), Graphics Full, seeded once.
  const hero = fs.readFileSync(path.resolve('tools/heroes/matrix/lumen/hero-t13.json'), 'utf8');
  await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full' })); sessionStorage.setItem('seeded', '1'); } }, hero);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const rows = [];
  let fails = 0;
  for (const place of places) for (const seed of seeds) {
    await page.goto(`http://127.0.0.1:${srv.address().port}/?god=1&seed=${seed}${look === '2d' ? '&hd2d=0' : ''}`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(500);
    await page.evaluate(([place, tier]) => { const h = window.__ember.hub(); h.dungeon = place; h.tier = tier; if (place === 'hammerdeep') h.fillBots = true; h.render(); }, [place, TIER[place]]);
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction((flat) => window.__ember.scene()?.world?.tick > 2 && window.__ember.scene().world.halls && (flat || window.__ember.look3d()), look === '2d', { timeout: 240000 });
    // Clear the map and open the door (every pack cleared, nothing awake).
    await page.evaluate(() => {
      const s = window.__ember.scene(); const w = s.world; const m = w.halls;
      for (const e of w.enemies) if (e.alive) { e.alive = false; w.aliveEnemies--; }
      for (const p of m.packs) { p.state = 'cleared'; }
      if (w.jar) w.jar = undefined;
      w.phase = 'cleared';
      m.rooms.forEach((r, i) => { if (r.id !== 'door') m.seen[i] = true; });
    });
    // Where a player may stand in the door guard's room (R5) when its fight ends: its south doorway (walked in), its
    // middle, and out to the west, east, north-west and north-east (fought there), each kept on the floor.
    for (const spot of SPOTS) {
      const at = await page.evaluate((spot) => {
        const s = window.__ember.scene(); const w = s.world; const m = w.halls;
        const r5 = m.rooms.findIndex((r) => r.id === 'R5'); const R = m.rooms[r5];
        const c = m.corridors.find((c) => (c.b === r5 || c.a === r5) && m.rooms[c.a === r5 ? c.b : c.a].id !== 'door' && m.rooms[c.a === r5 ? c.b : c.a].main);
        const e = c.b === r5 ? [c.bx ?? R.x, c.by ?? R.y] : [c.ax ?? R.x, c.ay ?? R.y];
        const k = 0.6 * R.r;
        const want = { south: [e[0] + (R.x - e[0]) * 0.25, e[1] + (R.y - e[1]) * 0.25], mid: [R.x, R.y], west: [R.x - k, R.y], east: [R.x + k, R.y], nw: [R.x - k * 0.8, R.y - k * 0.6], ne: [R.x + k * 0.8, R.y - k * 0.6] }[spot];
        // Off the floor (a cross's corner, a ring's island), the sim's own clamp puts the hero on the nearest floor.
        const x = want[0], y = want[1];
        for (let i = 0; i < w.heroes.length; i++) { w.use(i); w.player.x = w.player.px = x + i * 30; w.player.y = w.player.py = y; }
        w.use(0);
        return [Math.round(x), Math.round(y)];
      }, spot);
      await page.waitForTimeout(1500);
      const r = await page.evaluate(() => {
        const s = window.__ember.scene(); const w = s.world; const m = w.halls;
        const a = document.getElementById('hallsArrow');
        const shown = a && !a.hidden;
        const rot = shown ? Number((a.style.transform.match(/rotate\(([-\d.e]+)rad\)/) || [])[1]) : null;
        const cam = s.cameras.main, zc = cam.zoom * (s.game.canvas.getBoundingClientRect().width / s.game.canvas.width || 1);
        const proj = (x, y) => s.hd2d ? s.hd2d.project(x, y) : { x: (x - cam.worldView.x) * zc, y: (y - cam.worldView.y) * zc };
        const d = proj(m.door.x, m.door.y), me = proj(w.player.x, w.player.y);
        const top = document.getElementById('buffs')?.getBoundingClientRect().bottom ?? 90;
        const bar = document.getElementById('actionbar')?.getBoundingClientRect();
        const doorOn = !!d && d.x > 10 && d.x < innerWidth - 10 && d.y > top && d.y < (bar && bar.height ? bar.top : innerHeight - 10);
        const toDoor = d && me ? Math.atan2(d.y - me.y, d.x - me.x) : null;
        return { shown, rot, doorOn, door: d ? [Math.round(d.x), Math.round(d.y)] : null, toDoor, room: m.rooms[m.rooms.findIndex((r) => r.id === 'R5')].shape ?? 'round' };
      });
      const name = `${view}-${look}-${place}-s${seed}-${spot}.png`;
      await page.screenshot({ path: path.join(out, name) });
      const off = r.rot !== null && r.toDoor !== null ? Math.abs(((r.rot - r.toDoor + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) : null;
      const ok = r.doorOn || r.shown;
      if (!ok) fails++;
      const line = `${place} s${seed} ${r.room} ${spot} ${JSON.stringify(at)}: door ${r.doorOn ? 'on screen' : 'off screen'}, arrow ${r.shown ? `shown (${Math.round(off * 180 / Math.PI)} deg from the door's way)` : 'hidden'}  ${ok ? 'ok' : 'FAIL'}  ${name}`;
      rows.push(line);
      console.log(line);
    }
  }
  fs.writeFileSync(path.join(out, 'doorshots.txt'), rows.join('\n') + '\n');
  if (errs.length) { console.log('page errors:', errs.slice(0, 5)); fails++; }
  console.log(fails ? `doorshots: FAIL (${fails})` : 'doorshots: ALL PASS');
  await b.close(); srv.close();
  process.exit(fails ? 1 : 0);
})();
