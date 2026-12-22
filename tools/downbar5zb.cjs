// Batch 16 step 5zb: "downed reads muddy" (5z panel, co-op duo, cd-022-down2.png). The hero goes down in a room fight
// with a bot party, on a 430x932 phone and a 320x568 phone. While down:
//  - the health bar's text holds a word ("Down ..." or "Reviving N%"), never a bare "54%" / "Cutwick: 5 s";
//  - the down banner is stacked (title over sentence), and its title and sentence boxes don't overlap.
// Usage: npx vite build && node tools/downbar5zb.cjs <outDir>   (~1 min)
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots/downbar5zb');
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
const party = [{ cls: 'bulwark', name: 'Bulwark' }, { cls: 'duskblade', name: 'Duskblade' }, { cls: 'emberwright', name: 'Emberwright' }];
const SIZES = [{ tag: '430x932', w: 430, h: 932 }, { tag: '320x568', w: 320, h: 568 }];
let failed = 0;
const fail = (m) => { console.log('FAIL', m); failed++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const z of SIZES) {
    const ctx = await b.newContext({ viewport: { width: z.w, height: z.h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const base = `http://127.0.0.1:${srv.address().port}/?seed=7`;
    await page.goto(base);
    await page.waitForFunction(() => !!window.__ember?.hero); await page.waitForTimeout(600);
    await page.evaluate(() => {
      const h = window.__ember.hero();
      h.cls = 'lumen'; h.runs = Math.max(h.runs ?? 0, 20); h.wins = Math.max(h.wins ?? 0, 12); h.maxTier = Math.max(h.maxTier ?? 1, 12); h.level = Math.max(h.level ?? 1, 14);
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
    });
    await page.goto(base);
    await page.waitForFunction(() => !!window.__ember?.hub); await page.waitForTimeout(800);
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 20000 });
    await page.evaluate((party) => {
      const s = window.__ember.scene();
      s.scene.restart({ opts: { seed: 7, cls: 'lumen', dungeon: 'kiln', tier: 3, heroName: 'Hero', party, fillBots: party.length }, hud: s.hud, onEnd: s.onEnd });
    }, party);
    await page.waitForTimeout(700);
    // Autopilot (full health each look) until a room fight is on with an ally near, then the hero drops to 0.
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 2; });
    const ok = await page.waitForFunction(() => {
      const s = window.__ember.scene(); const w = s.world; const p = w.player;
      if (w.state !== 'running') return false;
      if (w.phase !== 'fight' || w.time < 6) { p.hp = p.maxHp; return false; }
      s.autopilot = false; s.warp = 1; p.hp = 0;
      // Allies a few steps off, so a bot is "on the way" (the bar's "Down · Bulwark in 3 s").
      for (let k = 1; k < w.heroes.length; k++) { const q = w.heroes[k].player; const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1; const f = Math.max(d, 220) / d; q.x = p.x + (dx || 1) * f; q.y = p.y + dy * f; q.px = q.x; q.py = q.y; }
      return true;
    }, null, { timeout: 120000, polling: 'raf' }).catch(() => null);
    if (!ok) { fail(`${z.tag}: no room fight came`); await ctx.close(); continue; }
    // Read the bar for 6 s while down / reviving, and the banner once it shows.
    const seen = new Set();
    let ban = null;
    await page.waitForTimeout(300); // the HUD redraws every 100 ms: the first look can still be the last frame up
    for (let i = 0; i < 30; i++) {
      const r = await page.evaluate(() => {
        const t = document.getElementById('hpText').innerText.trim();
        const bn = document.getElementById('banner');
        const tb = document.getElementById('bannerTitle').getBoundingClientRect(), sb = document.getElementById('bannerSub').getBoundingClientRect();
        const tt = document.getElementById('bannerTitle').textContent;
        const show = bn.classList.contains('show') && (tt.startsWith('Felled') || tt === "You're down");
        return { t, hp: window.__ember.scene().world.player.hp, show, stack: bn.classList.contains('stack'), title: document.getElementById('bannerTitle').textContent, sub: document.getElementById('bannerSub').textContent, overlap: !(tb.bottom <= sb.top + 0.5 || sb.bottom <= tb.top + 0.5 || tb.right <= sb.left + 0.5 || sb.right <= tb.left + 0.5) };
      });
      if (r.show && !ban) { ban = r; await page.screenshot({ path: path.join(out, `down-${z.tag}.png`) }); }
      if (r.hp <= 0 && /^Down · /.test(r.t) && ![...seen].some((t) => /^Down · /.test(t))) await page.screenshot({ path: path.join(out, `coming-${z.tag}.png`) });
      if (r.hp <= 0) seen.add(r.t);
      if (r.hp > 0) break;
      await page.waitForTimeout(200);
    }
    console.log(`${z.tag}: bar while down ${JSON.stringify([...seen])}; banner ${ban ? `"${ban.title}" / "${ban.sub}" stack=${ban.stack} overlap=${ban.overlap}` : 'none'}`);
    if (!seen.size) fail(`${z.tag}: never read the bar while down`);
    for (const t of seen) if (!/^(Down|Reviving)\b/.test(t)) fail(`${z.tag}: bar "${t}" has no Down/Reviving word`);
    if (!ban) fail(`${z.tag}: no down banner`);
    else { if (!ban.stack) fail(`${z.tag}: down banner not stacked`); if (ban.overlap) fail(`${z.tag}: title and sentence overlap`); }
    if (errs.length) fail(`${z.tag}: page errors ${errs.join(' / ')}`);
    await ctx.close();
  }
  console.log(failed ? `${failed} FAIL` : 'ALL PASS');
  process.exitCode = failed ? 1 : 0;
  await b.close(); srv.close();
})();
