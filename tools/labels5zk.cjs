// Batch 16 step 5zk (small phone, 5zf panel, 320 Large text: "Stand here 2.6" printed over the "Snuff!" warning,
// sp-boss-snuff.png). Kiln t3 at 320x568 with Large text: a gold "Stand here" circle is put where its label would land on
// a showing warning; the label must move over the circle's rim, clear of the banner. With no banner it stays under.
// Also: foes walked onto the screen's left edge keep their whole name on the screen ("st Weaver", 014-room3.png).
//   npx vite build && node tools/labels5zk.cjs [outDir]     (DIST=<dir> to test another build)
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/labels5zk'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };
(async () => {
  const browser = await chromium.launch();
  try {
    const hero = fs.readFileSync(path.resolve('tools/heroes/hero-t4.json'), 'utf8');
    const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?hd2d=0&god=1&seed=7`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(1000);
    await page.evaluate(() => { document.body.classList.add('text-large'); const hb = window.__ember.hub(); hb.dungeon = 'kiln'; hb.tier = 3; hb.render(); document.getElementById('startBtn').click(); });
    await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running' && window.__ember.scene().world.tick > 20, null, { timeout: 120000 });
    const measure = (withBanner) => page.evaluate(async (wb) => {
      const sc = window.__ember.scene(); const w = sc.world;
      w.enemies.forEach((e) => { if (e.alive && e.def.rank !== 'boss') e.alive = false; }); // a quiet room: no other marks
      if (wb) sc.hud.warn('Snuff!', 'Quench it, or every Hearthcoal dims');
      await new Promise((r) => setTimeout(r, 1200)); // the banner settles under the HUD (placeBanner)
      const cam = sc.cameras.main; const c = sc.game.canvas.getBoundingClientRect(); const k = c.height / sc.scale.height;
      const r = 40;
      const t = w.telegraphs.find((q) => !q.alive);
      Object.assign(t, { alive: true, shape: 'circle', x: w.player.x + 60, y: 0, r, angle: 0, arc: 0, t: 0, dur: 30, dmg: 0, kind: 'soak', owner: -1, wasIn: false, cause: 'test', blow: '', echo: false, art: '', turn: -1 });
      // Put the label's top on the banner's middle (re-read: the banner and the camera settle), a few times over.
      for (let i = 0; i < 4; i++) {
        if (wb) sc.hud.warn('Snuff!', 'Quench it, or every Hearthcoal dims');
        await new Promise((res) => setTimeout(res, 250));
        const b = document.getElementById('banner').getBoundingClientRect();
        const midY = cam.worldView.y + ((b.top + b.height / 2 - c.top) / k) / cam.zoom;
        t.y = midY - r - 4 - 6;
        await new Promise((res) => setTimeout(res, 150));
      }
      const st = sc.soakText; const bb = document.getElementById('banner'); const br = bb.getBoundingClientRect();
      const top = c.top + (st.getTopLeft().y - cam.worldView.y) * cam.zoom * k; const h = st.height * cam.zoom * k;
      t.alive = false;
      return { shown: bb.classList.contains('show'), visible: st.visible, text: st.text, top: Math.round(top), bottom: Math.round(top + h), bTop: Math.round(br.top), bBottom: Math.round(br.bottom), over: st.originY === 1 };
    }, withBanner);
    // Foe names at a side of the screen (small phone, 014-room3.png: "st Weaver" cut at the left edge): every foe is
    // walked onto the left edge for a moment; every name drawn must sit whole on the screen.
    // Autopilot into the first awake room, then hold the game still (warp 0) with its foes pinned.
    await page.waitForFunction(() => {
      const sc = window.__ember.scene(); const w = sc.world;
      sc.autopilot = true; sc.autoPick = true; sc.warp = 2;
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      const near = w.enemies.filter((e) => e.alive && e.def.rank !== 'boss' && Math.hypot(e.x - w.player.x, e.y - w.player.y) < 500).length;
      if (near < 1) return false;
      sc.autopilot = false; sc.warp = 1;
      return true;
    }, null, { timeout: 180000, polling: 200 });
    const plates = await page.evaluate(async () => {
      const sc = window.__ember.scene(); const w = sc.world; const cam = sc.cameras.main;
      const foes = w.enemies.filter((e) => e.alive && e.def.rank !== 'boss' && Math.hypot(e.x - w.player.x, e.y - w.player.y) < 500);
      foes.forEach((e) => { e.pack = undefined; }); // out of its room pack, so the 2D view names it (trash packs show only bars)
      const pin = () => { const v = cam.worldView; foes.forEach((e, i) => { e.x = e.px = v.x + 4; e.y = e.py = w.player.y - 80 + i * 70; }); };
      for (let i = 0; i < 12; i++) { pin(); await new Promise((r) => setTimeout(r, 30)); }
      const v = cam.worldView;
      return { foes: foes.length, shown: sc.plates.filter((t) => t.visible && t.text).map((t) => ({ text: t.text, l: Math.round((t.x - t.displayWidth / 2 - v.x) * cam.zoom), r: Math.round((t.x + t.displayWidth / 2 - v.x) * cam.zoom), W: Math.round(v.width * cam.zoom) })) };
    });
    await page.screenshot({ path: path.join(out, 'plates-left-320-large.png') });
    check(plates.shown.length > 0 && plates.shown.every((p) => p.l >= 0 && p.r <= p.W), `foe names on the left edge stay whole on screen (${plates.foes} foes): ${JSON.stringify(plates.shown)}`);
    const m = await measure(true);
    await page.screenshot({ path: path.join(out, 'soak-banner-320-large.png') });
    check(m.shown && m.visible && (m.bottom <= m.bTop || m.top >= m.bBottom), `with the warning up the "${m.text}" label (${m.top}-${m.bottom}) is clear of the banner (${m.bTop}-${m.bBottom}), over the rim ${m.over}`);
    await page.evaluate(() => { const b = document.getElementById('banner'); b.classList.remove('show'); });
    await page.waitForTimeout(600);
    const n = await measure(false);
    check(n.visible && !n.over, `with no banner the label stays under the circle (over the rim ${n.over})`);
    check(!errs.length, `no page errors ${errs.slice(0, 2).join(' | ')}`);
    await ctx.close();
  } finally { await browser.close(); srv.close(); }
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
