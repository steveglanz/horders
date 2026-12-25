// Batch 16 step 5zzzzzj: a room's last big foe cracking, in the real 3D build on a phone. All but the big foe of the first
// room fall, and once it has stood alone its cracks must show, glowing, with the foe on the screen and no words added.
// Usage: npm run build && node tools/lastfoe5zzzzzj.cjs [outDir]   (SIZES=390x844,320x568)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/lastfoe5zzzzzj'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const SAVE = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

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
  await page.evaluate(() => {
    const s = window.__ember.scene(); window.__old = s.world; s.scene.resume();
    s.scene.restart({ opts: { cls: 'emberwright', halls: true, runsDone: 9, heroLevel: 6, tier: 4, dungeon: 'coldmarrow', seed: 4 }, hud: s.hud, onEnd: () => {} });
  });
  await page.waitForFunction(() => window.__ember.scene().world !== window.__old && window.__ember.scene().world.halls, null, { timeout: 30000 });
  for (let k = 0; k < 6; k++) { await page.waitForTimeout(500); if (await page.evaluate(() => window.__ember.scene().world.state !== 'draft')) break; await page.locator('#cards .card:not(.taken)').first().tap().catch(() => {}); }
  // Walk into the first room, drop all but its biggest foe, and hold that one beside the hero until it cracks. Stepped in one
  // go (3D frames are slow without a GPU), then held for the picture.
  const r = await page.evaluate(() => {
    const w = window.__ember.scene().world, p = w.player, pk = w.halls.packs.find((q) => q.main && !q.guard);
    p.x = p.px = pk.x; p.y = p.py = pk.y + 90; p.maxHp = p.hp = 1e6;
    const big = () => w.enemies.reduce((m, e, i) => (e.alive && e.def.rank !== 'boss' && (m < 0 || e.def.hp > w.enemies[m].def.hp) ? i : m), -1);
    for (let t = 0; t < 90; t++) { if (w.state === 'draft') w.choose(0); else w.step({ x: 0, y: 0 }); }
    const i = big(); if (i < 0) return { none: true, state: w.state, packs: w.halls.packs.map((q) => `${q.enc} ${q.state} ${q.main}`), at: [p.x, p.y, pk.x, pk.y], tick: w.tick };
    let wait = 0;
    for (let t = 0; t < 30 * 8 && !w.enemies[i].cracked; t++) {
      w.enemies.forEach((e, k) => { if (e.alive && k !== i) w.despawn(k); });
      w.enemies[i].hp = w.enemies[i].maxHp; w.step({ x: 0, y: 0 }); wait = w.time;
    }
    const e = w.enemies[i]; e.x = e.px = p.x + 60; e.y = e.py = p.y - 60; e.hp = e.maxHp * 0.7;
    const res = { foe: e.kind, cracked: e.cracked, at: wait }; w.step = () => []; return res;
  });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(out, `${size}.png`) });
  res.push([r.cracked === true, `(${size}) ${JSON.stringify(r)}`], [!errs.length, `(${size}) no page errors ${errs.join(' | ')}`]);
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
