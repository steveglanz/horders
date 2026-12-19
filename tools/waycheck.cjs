// Batch 16 step 5d (roadmap.md; 19 Dec panel, new player, kid and veteran): finding the way after a mid-room fight.
// The opening (Kiln tier 1, the tutorial map) is played by the game's own bot to the moment the Urn Warden falls, then:
//   banner  the fight's banner ("The Urn Warden") is gone within 1 s of the win, and the goal line under the clock says
//           "Door guard: next room" (it said "Find the door guard" all delve, so it read as stuck)
//   walks   5 walks out of the Urn Warden's room, each from a different spot, holding the keys the way a player wanders
//           (diagonally past the doorway, then up the corridor); every 150 ms the room arrow must point toward the next
//           room's door (the doorway while still in the room, then the Crock's room): not behind the hero. On main the
//           arrow kept the doorway after the hero walked past it, and pointed back down the corridor.
//   map     the opened Map at 390x844 and 320x568: centred on the screen (left/right gap within 2 px) and its three
//           marks named in words (data-marks: You, Door guard, Boss door). Shots <out>/map-<size>.png.
// Usage: npm run build && node tools/waycheck.cjs <outDir>      (SEED=1, SECOND=l568 for a landscape Map; exits 1 on a fail)
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots/waycheck';
const SEED = Number(process.env.SEED || 1);
fs.mkdirSync(out, { recursive: true });
const dist = process.env.DIST || 'dist';
const srv = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  const f = path.join(dist, p === '/hd2d.js' ? 'hd2d.js' : 'index.html');
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' });
  r.end(fs.readFileSync(path.resolve(f)));
}).listen(0);
const SIZES = { p390: { width: 390, height: 844 }, p320: { width: 320, height: 568 }, l568: { width: 568, height: 320 } };
/** The second Map size (SECOND=l568 for a landscape phone). */
const SECOND = process.env.SECOND || 'p320';
const fails = [];
const ok = (cond, line) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${line}`); if (!cond) fails.push(line); };

async function open(b, size) {
  const ctx = await b.newContext({ viewport: SIZES[size], deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=${SEED}&hd2d=0`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => { const h = window.__ember.hero(); h.runs = Math.max(h.runs, 3); });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
  // A fresh save's wake screen stays over the game this skips to; the shots want the game.
  await page.evaluate(() => { const w = document.getElementById('wake'); if (w) w.hidden = true; });
  return { ctx, page, errs };
}

/** The opening, restarted on SEED, played by the bot until the Urn Warden's pack is cleared and no draft is open. */
async function toUrnWarden(page) {
  await page.evaluate((seed) => {
    const s = window.__ember.scene();
    s.scene.restart({ opts: { cls: 'emberwright', dungeon: 'kiln', tier: 1, firstDelve: true, halls: true, seed }, hud: s.hud, onEnd: () => {} });
  }, SEED);
  await page.waitForFunction((seed) => { const w = window.__ember.scene()?.world; return w?.halls && w.tick > 2 && w.seed === seed; }, SEED, { timeout: 120000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 3; });
  await page.waitForFunction(() => { const w = window.__ember.scene().world; return w.halls.packs[1].state === 'cleared'; }, null, { timeout: 180000, polling: 50 });
  const t = await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = false; s.warp = 1; return s.world.time; });
  await page.waitForFunction(() => window.__ember.scene().world.state === 'running', null, { timeout: 60000 });
  return t;
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const { ctx, page, errs } = await open(b, 'p390');
  const won = await toUrnWarden(page);
  await page.waitForTimeout(1000);
  const after = await page.evaluate(() => {
    const ban = document.getElementById('banner');
    return { shown: ban.classList.contains('show') ? document.getElementById('bannerTitle').textContent : '', next: document.getElementById('next').textContent, phase: window.__ember.scene().world.phase };
  });
  ok(after.shown !== 'The Urn Warden', `banner 1 s after the Urn Warden fell (game ${won.toFixed(1)} s): "${after.shown}"`);
  ok(after.next === 'Door guard: next room', `goal line after the Urn Warden: "${after.next}" (phase ${after.phase})`);

  // Five walks out of the Urn Warden's room (R3, room 2): from its south-west, south-east and east side, and from under the doorway.
  // The last two go straight up through the doorway off its middle, the way the bot and the panel left the room on
  // main (tests/waymark.test.ts: 47 of 207 frames pointed back): there the arrow kept the doorway once walked past.
  const starts = [[-260, 220, ['w', 'd']], [260, 220, ['w', 'a']], [330, -60, ['w', 'a']], [55, -300, ['w']], [-60, -300, ['w']]];
  let walk = 0;
  for (const [dx, dy, keys] of starts) {
    walk++;
    const info = await page.evaluate(([dx, dy]) => {
      const w = window.__ember.scene().world, m = w.halls, r = m.rooms[2];
      const c = m.corridors.find((k) => k.a === 2 && k.b === 3);
      w.player.x = r.x + dx; w.player.y = r.y + dy;
      return { port: [c.ax, c.ay], next: [m.rooms[3].x, m.rooms[3].y] };
    }, [dx, dy]);
    await page.waitForTimeout(300);
    let bad = 0, n = 0, worst = 1;
    const sample = async () => {
      const s = await page.evaluate(() => {
        const sc = window.__ember.scene(), w = sc.world, a = document.getElementById('hallsArrow');
        const rot = /rotate\(([-\d.e]+)rad\)/.exec(a.style.transform);
        return { x: w.player.x, y: w.player.y, phase: w.phase, hidden: a.hidden, rot: rot ? Number(rot[1]) : null };
      });
      if (s.phase === 'fight' || s.hidden || s.rot === null) return;
      // The next room's door: the doorway while the hero is in the room (beside it, against the room's wall, the way
      // in is sideways), then, from the doorway on, the Crock's room.
      const inRoom = s.y > info.port[1] + 40 || Math.abs(s.x - info.port[0]) > 80;
      const [tx, ty] = inRoom ? info.port : info.next;
      const ux = tx - s.x, uy = ty - s.y, l = Math.hypot(ux, uy) || 1;
      const cos = (Math.cos(s.rot) * ux + Math.sin(s.rot) * uy) / l;
      n++; worst = Math.min(worst, cos);
      if (cos < 0.3) bad++;
    };
    for (const k of keys) await page.keyboard.down(k);
    for (let i = 0; i < 8; i++) { await page.waitForTimeout(150); await sample(); }
    for (const k of keys.slice(1)) await page.keyboard.up(k);
    // Up the corridor, but out of it before the Crock's room (stepping in wakes its fight and hides the arrow).
    for (let i = 0; i < 10; i++) {
      await page.waitForTimeout(150); await sample();
      if (await page.evaluate((y) => window.__ember.scene().world.player.y < y, info.port[1] - 200)) break;
    }
    await page.keyboard.up('w');
    await page.screenshot({ path: path.join(out, `walk${walk}.png`) });
    ok(n >= 5 && bad === 0, `walk ${walk} from (${dx}, ${dy}) holding ${keys.join('+')} then w: arrow toward the next room's door ${n - bad} of ${n} samples (worst cos ${worst.toFixed(2)})`);
  }

  // The opened Map, at both phone sizes, from the Urn Warden's room.
  const mapShot = async (pg, size) => {
    await pg.evaluate(() => { const w = window.__ember.scene().world, r = w.halls.rooms[2]; w.player.x = r.x + 120; w.player.y = r.y - 200; });
    await pg.waitForTimeout(300);
    await pg.evaluate(() => { const b = document.getElementById('hallsMapBtn'); if (b && !b.hidden) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
    await pg.waitForTimeout(500);
    const box = await pg.evaluate(() => {
      const el = document.getElementById('hallsMap'), r = el.getBoundingClientRect();
      return { left: r.left, right: innerWidth - r.right, top: r.top, bottom: innerHeight - r.bottom, marks: el.dataset.marks || '', big: el.classList.contains('big') };
    });
    await pg.screenshot({ path: path.join(out, `map-${size}.png`) });
    ok(box.big && Math.abs(box.left - box.right) <= 2, `${size} map centred: gaps left ${box.left.toFixed(1)} / right ${box.right.toFixed(1)} px`);
    ok(['You', 'Door guard', 'Boss door'].every((k) => box.marks.split(',').includes(k)), `${size} map marks: ${box.marks}`);
  };
  await mapShot(page, 'p390');
  const small = await open(b, SECOND);
  await toUrnWarden(small.page);
  await small.page.waitForTimeout(500);
  await mapShot(small.page, SECOND);
  ok(!errs.length && !small.errs.length, `page errors: ${[...errs, ...small.errs].join(' | ') || 'none'}`);
  console.log(fails.length ? `WAY CHECK FAIL (${fails.length})` : 'WAY CHECK ALL PASS');
  await b.close(); srv.close();
  process.exit(fails.length ? 1 : 0);
})();
