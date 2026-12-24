// Batch 16 step 5zzzzw: the door guard's Lob in the real 3D build on a phone. The hero stands still in the last room before
// the boss (Coldmarrow t4, Glarewell t4 with the Twin Lamps) and a mark must land under it, drawn, named and on the screen.
// Usage: npm run build && node tools/guardlob5zzzzw.cjs [outDir]   (SIZES=390x844,320x568)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/guardlob5zzzzw'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const SAVE = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

// A map whose door guard is the fight we want (the map comes from the seed).
const FIGHTS = [['coldmarrow', 3, 'weaverWardens'], ['glarewell', 2, 'lamps']];

async function one(b, size) {
  const [width, height] = size.split('x').map(Number), res = [];
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript((h) => localStorage.setItem('horders.hero.v1', h), SAVE);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(500);
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 90000 });
  for (const [dungeon, seed, want] of FIGHTS) {
    await page.evaluate((o) => {
      const s = window.__ember.scene(); window.__old = s.world; s.scene.resume();
      s.scene.restart({ opts: { cls: 'emberwright', halls: true, runsDone: 9, heroLevel: 6, tier: 4, ...o }, hud: s.hud, onEnd: () => {} });
    }, { dungeon, seed });
    await page.waitForFunction(() => window.__ember.scene().world !== window.__old && window.__ember.scene().world.halls, null, { timeout: 30000 });
    const enc = await page.evaluate(() => window.__ember.scene().world.halls.packs.find((p) => p.guard).enc);
    if (enc !== want) { res.push([false, `(${size}) ${dungeon} seed ${seed} now rolls ${enc}, not ${want}: pick another seed`]); continue; }
    for (let k = 0; k < 6; k++) { await page.waitForTimeout(500); if (await page.evaluate(() => window.__ember.scene().world.state !== 'draft')) break; await page.locator('#cards .card:not(.taken)').first().tap().catch(() => {}); }
    // Stand in the room, with undying lamps, weavers and jars, until its Lob is half way down. The wait is stepped in one go (3D
    // frames are slow without a GPU); the last second plays on the screen, as a player sees it.
    const r = await page.evaluate(async () => {
      const w = window.__ember.scene().world, pk = w.halls.packs.find((p) => p.guard), p = w.player;
      p.x = p.px = pk.x + 200; p.y = p.py = pk.y + 170;
      // The pack's chasers fall at once and the rest are held out of reach: while a foe bites, nobody lobs.
      const CHASE = ['cinderhound', 'rimehound', 'snuffer', 'shade'];
      const lob = (at) => w.telegraphs.find((q) => q.alive && q.blow === 'Lob' && q.t > q.dur * at && Math.hypot(q.x - p.x, q.y - p.y) < 5);
      const go = w.step.bind(w), step = (...x) => { const v = go(...x); w.enemies.forEach((e, i) => { if (!e.alive) return; if (CHASE.includes(e.kind)) w.killEnemy(i); else { e.hp = e.maxHp; e.x = p.x - 90 + (i % 3) * 90; e.y = p.y - 210; } }); return v; };
      for (let i = 0; i < 30 * 40 && !lob(0) && w.state === 'running'; i++) step({ x: 0, y: 0 });
      if (!lob(0)) return { late: true, guard: pk.state, state: w.state, t: w.time };
      return new Promise((done) => {
        w.step = (...x) => {
          const v = step(...x), t = lob(0.55);
          if (t || !lob(0)) { w.step = () => []; done(t ? { t: w.time, r: t.r, dmg: Math.round(t.dmg), cause: w.enemies[t.owner]?.def.name ?? t.cause } : { late: true }); }
          return v;
        };
      });
    });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(out, `${size}-${dungeon}.png`) });
    res.push([!r.late, `(${size}) ${dungeon} seed ${seed}: a Lob under a hero standing still ${JSON.stringify(r)}`]);
  }
  res.push([!errs.length, `(${size}) no page errors ${errs.slice(0, 2)}`]);
  await ctx.close();
  return res;
}

(async () => {
  const b = await chromium.launch(), all = [];
  for (const s of (process.env.SIZES || '390x844').split(',')) all.push(...await one(b, s).catch((e) => [[false, `(${s}) ${e.message}`]]));
  await b.close(); srv.close();
  for (const [c, m] of all) console.log(c ? 'PASS' : 'FAIL', m);
  process.exit(all.every(([c]) => c) ? 0 : 1);
})();
