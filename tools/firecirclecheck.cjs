// Batch 16 step 5zj: "Kindled Dead!" over the hero named an Omen, not what hit you (5zf panel: casual, survivors fan,
// co-op duo). On a phone (320x568 and 430x932, 2D like the panel), a real Kiln run with the Kindled Dead Omen on: a tough
// foe dies at the hero's feet and its fire circle lands. The float over the hero must read "Fire Circle!" (not "Kindled
// Dead!"), the hit must still be put down to the Omen (lastHurtBy "Kindled Dead", for the loss lesson), and the screen
// shot shows it. Only the fire's hit lands (foes and lava are muted).
// Real build, no network. Usage: npx vite build && node tools/firecirclecheck.cjs <outDir>   (~30 s)
// DIST=<dir> runs another build (main d2b65f3 FAILS: the float reads "Kindled Dead!").
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots/firecircle');
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.resolve(process.env.DIST || 'dist', 'index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
const SIZES = [{ tag: 'w320', width: 320, height: 568 }, { tag: 'w430', width: 430, height: 932 }];
let failed = 0;
const fail = (m) => { console.log('FAIL', m); failed++; };
(async () => {
  const b = await chromium.launch();
  for (const z of SIZES) {
    const ctx = await b.newContext({ viewport: { width: z.width, height: z.height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const base = `http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=0`;
    await page.goto(base);
    await page.waitForFunction(() => !!window.__ember?.hero); await page.waitForTimeout(600);
    await page.evaluate(() => {
      const h = window.__ember.hero();
      h.cls = 'emberwright'; h.runs = Math.max(h.runs ?? 0, 20); h.wins = Math.max(h.wins ?? 0, 12); h.maxTier = Math.max(h.maxTier ?? 1, 12); h.level = Math.max(h.level ?? 1, 14);
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
    });
    await page.goto(base);
    await page.waitForFunction(() => !!window.__ember?.hub); await page.waitForTimeout(800);
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 20000 });
    await page.evaluate(() => {
      const s = window.__ember.scene();
      s.scene.restart({ opts: { seed: 7, cls: 'emberwright', dungeon: 'kiln', tier: 3, heroName: 'Hero', party: [] }, hud: s.hud, onEnd: s.onEnd });
    });
    await page.waitForFunction(() => { const w = window.__ember.scene()?.world; return w && w.state === 'running' && w.time > 2; }, null, { timeout: 20000 });
    const res = await page.evaluate(() => {
      const s = window.__ember.scene(); const w = s.world; const p = w.player;
      const hurt = w.hurtPlayer;
      w.hurtPlayer = function (...a) { if (a[3] === 'Kindled Dead') return hurt.apply(this, a); };
      p.haloUsed = true; p.relicSpent = true; p.windUsed = true; w.noviceAid = 0; p.shieldT = 0;
      if (!w.omens.includes('kindledDead')) w.omens.push('kindledDead');
      p.maxHp = 200; p.hp = 200;
      const kinds = ['emberSpitter'];
      let i = -1;
      for (const k of kinds) { try { i = w.spawn(k, p.x + 20, p.y); } catch { i = -1; } if (i >= 0) break; }
      if (i < 0) { const e = w.enemies.find((q) => q.alive && q.def.rank !== 'normal' && q.def.rank !== 'boss'); if (e) { e.x = p.x + 20; e.y = p.y; i = w.enemies.indexOf(e); } }
      const e = w.enemies[i];
      if (!e) return { err: 'no tough foe' };
      e.alive = false;
      w.omensOnKill(e);
      window.__names = [];
      const step = w.step;
      w.step = function (input) { step.call(this, input); for (const ev of this.events) if (ev.type === 'playerHurt') window.__names.push(ev.name || ''); };
      s.warp = 1;
      return { rank: e.def.rank, kind: e.kind };
    });
    if (res.err) { fail(`${z.tag}: ${res.err}`); await ctx.close(); continue; }
    await page.waitForFunction(() => window.__names.some(Boolean), null, { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(250);
    await page.evaluate(() => { window.__ember.scene().warp = 0; });
    const got = await page.evaluate(() => {
      const s = window.__ember.scene(); const v = s.cameras.main.worldView; const p = s.world.player;
      const fl = s.floats.filter((f) => f.life > 0 && f.txt.visible && f.txt.alpha > 0.3 && /!$/.test(f.txt.text))
        .map((f) => ({ text: f.txt.text, inView: f.txt.x >= v.x && f.txt.x <= v.right && f.txt.y >= v.y && f.txt.y <= v.bottom }));
      return { names: window.__names.filter(Boolean), floats: fl, lastHurtBy: p.lastHurtBy, lastBlow: p.lastBlow };
    });
    await page.screenshot({ path: path.join(out, `${z.tag}-firecircle.png`) });
    console.log(`${z.tag}: tough foe ${res.kind} (${res.rank}) died at the hero's feet -> events ${JSON.stringify(got.names)}, floats ${JSON.stringify(got.floats)}, lastHurtBy "${got.lastHurtBy}", lastBlow "${got.lastBlow}"`);
    if (!got.names.includes('Fire Circle!')) fail(`${z.tag}: the fire's hit did not name "Fire Circle!"`);
    if (got.names.some((n) => /Kindled Dead/.test(n))) fail(`${z.tag}: a hit still named the Omen`);
    if (!got.floats.some((f) => f.text === 'Fire Circle!' && f.inView)) fail(`${z.tag}: "Fire Circle!" not drawn over the hero`);
    if (got.lastHurtBy !== 'Kindled Dead') fail(`${z.tag}: the hit was not put down to the Omen (lastHurtBy "${got.lastHurtBy}")`);
    if (errs.length) fail(`${z.tag}: page errors ${errs.join(' / ')}`);
    await ctx.close();
  }
  console.log(failed ? `${failed} FAIL` : 'ALL PASS');
  process.exitCode = failed ? 1 : 0;
  await b.close(); srv.close();
})();
