// Batch 15 step 11 (polish.md N3): ally name tags at a group start in the 3D look. The batch 14 panel saw
// "Emberwright (bot)" printed over "Lumen (bot)" at a bot-filled group start (casual-3d-fight.png); on a 320 px phone the
// names were also ~6 px tall, blurred by the tilt-shift and half under the party frames. The names are now drawn on the
// overlay (GameScene.allyNames3d), whose boxes this reads from scene.nameBoxes3d.
// For each size and place: a 4-hero Fill with bots start (3 bots), shots at 0.4 s, 1.5 s and 4 s, and a huddle (the
// fight frozen, the bots stood a few px apart beside you, the worst knot). Checks every shot: each name on screen
// is drawn at least 11 px tall, no two names overlap, and none sits on the party frames, the top HUD row, the Omen and
// buff chips, the Map button, the quest or boss panel, a banner, the action bar, or the Halls' gold arrows. Prints ok/FAIL per check, exits 1 on a FAIL.
// Usage: npm run build && node tools/nametagshots.cjs <outDir> [390x844,320x568] [hammerdeep,ashvents]
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots/nametags'); fs.mkdirSync(out, { recursive: true });
const sizes = (process.argv[3] || '390x844,320x568').split(',');
const places = (process.argv[4] || 'hammerdeep,ashvents').split(',');
const dist = path.resolve('dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
let bad = 0;
const check = (what, ok, note) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${note ? ' ' + note : ''}`); if (!ok) bad++; };
// What a name must stay off, in the 3D view's CSS px (the overlay's own space).
const hudBoxes = () => {
  const host = document.querySelector('canvas')?.parentElement?.getBoundingClientRect();
  if (!host) return [];
  const els = [document.querySelector('#hud > .row'), document.getElementById('party'), ...Array.from(document.getElementById('fxRow')?.children ?? []),
    ...['hallsMapBtn', 'quests', 'target', 'actionbar'].map((id) => document.getElementById(id)),
    document.getElementById('banner')?.classList.contains('show') ? document.getElementById('banner') : null];
  const boxes = [];
  for (const el of els) {
    if (!el || el.hidden) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) boxes.push({ id: el.id || el.className, l: r.left - host.left, r: r.right - host.left, t: r.top - host.top, b: r.bottom - host.top });
  }
  for (const id of ['hallsArrow', 'hallsGuard']) {
    const el = document.getElementById(id);
    if (!el || el.hidden) continue;
    const r = el.getBoundingClientRect(), x = r.left - host.left, y = r.top - host.top;
    boxes.push({ id, l: x - 20, r: x + 20, t: y - 20, b: y + 20 });
  }
  return boxes;
};
const hit = (a, c) => a.l < c.r && c.l < a.r && a.t < c.b && c.t < a.b;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const base = `http://127.0.0.1:${srv.address().port}/`;
  for (const sz of sizes) for (const place of places) {
    const [W, H] = sz.split('x').map(Number);
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    // A seasoned hero (past the opening, every group place open), then the hub's own start: Fill with bots fills the
    // three free seats with "Class (bot)" allies (main.ts), as the panel's casual played it.
    await page.goto(base + '?seed=5&god=1');
    await page.waitForFunction(() => !!window.__ember?.hero); await page.waitForTimeout(600);
    await page.evaluate(() => {
      const h = window.__ember.hero();
      h.cls = 'bulwark'; h.runs = Math.max(h.runs ?? 0, 20); h.wins = Math.max(h.wins ?? 0, 12); h.maxTier = Math.max(h.maxTier ?? 1, 12); h.level = Math.max(h.level ?? 1, 14);
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
    });
    await page.goto(base + '?seed=5&god=1');
    await page.waitForFunction(() => !!window.__ember?.hub); await page.waitForTimeout(1000);
    await page.evaluate((d) => { const h = window.__ember.hub(); h.dungeon = d; h.render(); document.getElementById('startBtn').click(); }, place);
    await page.waitForFunction(() => { const s = window.__ember.scene(); return s?.world?.tick > 0 && s.world.heroes.length === 4; }, null, { timeout: 30000 });
    const bots = await page.evaluate(() => window.__ember.scene().world.heroes.map((h) => h.name));
    check(`${sz} ${place}: a 4-hero Fill with bots start`, bots.filter((n) => / \(bot\)$/.test(n)).length === 3, bots.join(', '));
    const is3d = await page.evaluate(() => !!window.__ember.scene().hd2d);
    check(`${sz} ${place}: the run draws in 3D`, is3d);
    const look = async (label) => {
      const r = await page.evaluate((src) => { const hud = eval(src)(); const s = window.__ember.scene(); return { names: s.nameBoxes3d ?? [], hud }; }, `(${hudBoxes.toString()})`);
      await page.screenshot({ path: path.join(out, `${sz}-${place}-${label}.png`) });
      const n = r.names;
      const tag = `${sz} ${place} ${label}:`;
      const small = n.filter((q) => q.b - q.t < 11);
      // At the start and in the huddle the party stands together on screen, so all three names must show.
      check(`${tag} names drawn ${n.length} (${n.map((q) => q.name).join(', ')})`, n.length === 3 || (label !== 't0.4' && label !== 'huddle'));
      check(`${tag} every name at least 11 px tall`, !small.length, small.map((q) => `${q.name} ${(q.b - q.t).toFixed(1)} px`).join(', '));
      const pairs = [];
      for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) if (hit(n[i], n[j])) pairs.push(`${n[i].name}/${n[j].name}`);
      check(`${tag} no two names overlap`, !pairs.length, pairs.join(', '));
      const under = [];
      for (const q of n) for (const h of r.hud) if (hit(q, h)) under.push(`${q.name} on ${h.id}`);
      check(`${tag} no name under the HUD`, !under.length, under.join(', '));
    };
    for (const t of [0.4, 1.5, 4]) {
      await page.waitForFunction((tt) => window.__ember.scene().world.time >= tt, t, { timeout: 60000 });
      await look(`t${t}`);
    }
    // The huddle: the bots a few sim px apart just beside you, the fight frozen.
    await page.evaluate(() => {
      const s = window.__ember.scene(); s.warp = 0; const w = s.world; const me = w.heroData(w.acting).player;
      const off = [[-20, -30], [10, -28], [0, -26]]; let k = 0;
      w.heroes.forEach((_, i) => { if (i === w.acting) return; const q = w.heroData(i).player; const [dx, dy] = off[k++]; q.x = q.px = me.x + dx; q.y = q.py = me.y + dy; });
    });
    await page.waitForTimeout(1200);
    await look('huddle');
    check(`${sz} ${place}: no page errors`, !errs.length, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
