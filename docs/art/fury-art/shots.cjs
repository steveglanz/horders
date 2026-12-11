// Art for the epic bosses' Fury moves and the Crack (client/propart.ts, GameScene furyMarkArt/crackArt/crackReel).
// Each boss's room on a phone, 3D look: the boss Cracked (her floor split, the reel) with her Fury marks put in by hand
// at a fixed moment (world frozen at warp 0), so a before and an after build show the same moment. Prints draw calls.
// Usage: npm run build && node docs/art/fury-art/shots.cjs <dist> <outDir> <tag> [kiln bellows inhale heir ebb uncle stamp fork sheet]
//   Env: VW/VH (430x932), DSF (2), PARTY=1 for 4 heroes (draw cost check), AT (0..1, how far through the marks: 0.8).
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(process.argv[2] || 'dist'); const out = process.argv[3] || 'shots';
const tag = process.argv[4] || 'after';
const ALL = ['kiln', 'bellows', 'inhale', 'heir', 'ebb', 'uncle', 'stamp', 'fork'];
const want = process.argv.slice(5).length ? process.argv.slice(5) : ALL;
const party = !!process.env.PARTY, AT = +(process.env.AT || 0.8);
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const VW = +(process.env.VW || 430), VH = +(process.env.VH || 932);
// boss kind, place, tier, and the marks: [art, shape, dx, dy, r, angle(deg, from the boss to the hero = 'h'), arc(deg)]
// (dx, dy from the hero; a cone starts at the boss).
const BOSSES = {
  kiln: ['kilnMother', 'kiln', 3, [['lob', 'circle', 0, -10, 100]]],
  bellows: ['maelra', 'foundry', 4, [['gust', 'cone', 0, 0, 320, 'h', 70], ['vent', 'circle', 150, 40, 80]]],
  inhale: ['maelra', 'foundry', 4, [['inhale', 'circle', 0, 0, 170, 'boss'], ['vent', 'circle', -150, 40, 80]]],
  heir: ['lensmother', 'glarewell', 7, [['beam', 'cone', 0, 0, 700, 'h', 9], ['beam', 'cone', 0, 0, 700, 'h+60', 9]]],
  ebb: ['hessa', 'wrackline', 13, [['tide', 'circle', -60, -70, 46], ['tide', 'circle', -30, -5, 46], ['tide', 'circle', 0, 60, 46], ['flood', 'cone', 0, 0, 800, 'h+90', 180]]],
  uncle: ['ondrel', 'hammerdeep', 4, [['anvil', 'circle', 0, 0, 75], ['anvil', 'circle', 170, -30, 90], ['run', 'cone', 0, 0, 260, 'h-35', 12]]],
  stamp: ['oskel', 'pressworks', 10, [['stamp', 'circle', 0, 0, 40], ['stamp', 'circle', 70, 0, 40], ['stamp', 'circle', -70, 0, 40], ['stamp', 'circle', 140, 0, 40], ['stamp', 'circle', 0, -170, 48]]],
  fork: ['ysmeret', 'ashvents', 7, [['tine', 'cone', 0, 0, 380, 'h-8', 7], ['tine', 'cone', 0, 0, 380, 'h+8', 7], ['flame', 'circle', 170, -40, 60], ['flame', 'circle', -150, 30, 36]]],
};

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async () => {
    const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: +(process.env.DSF || 2), isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.addInitScript(() => localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full' })));
    const hero = fs.readFileSync(path.resolve('tools/heroes/hero-t8.json'), 'utf8');
    await ctx.addInitScript((h) => localStorage.setItem('horders.hero.v1', h), hero);
    const page = await ctx.newPage();
    page.errs = []; page.on('pageerror', (e) => page.errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=3&god=1&hd2d=1`);
    await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
    return { ctx, page };
  };
  const frames = (page, n = 20) => page.evaluate((n) => new Promise((r) => { let k = 0; const f = () => (++k > n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
  for (const name of want.filter((n) => BOSSES[n])) {
    const [boss, dungeon, tier, marks] = BOSSES[name];
    const { ctx, page } = await open();
    await page.evaluate(([boss, dungeon, tier, party]) => { const s = window.__ember.scene(); s.warp = 1;
      const o = { cls: 'slagbinder', dungeon, tier, invulnerable: true, seed: 3, route: [boss], omens: [] };
      if (party) Object.assign(o, { party: [{ cls: 'bulwark' }, { cls: 'lumen' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3 });
      s.scene.restart({ opts: o, hud: s.hud, onEnd: () => {} }); }, [boss, dungeon, tier, party]);
    await page.waitForTimeout(1500);
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 2 && window.__ember.scene().hd2d, null, { timeout: 300000 });
    await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; s.autopilot = false; });
    let found = false;
    for (let k = 0; k < 900 && !found; k++) found = await page.evaluate((boss) => { const w = window.__ember.scene().world; if (w.state === 'draft') w.choose(0); w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); const e = w.enemies[w.bossIndex]; return !!e && e.alive && e.kind === boss && w.time - e.spawnedAt > 2; }, boss);
    if (!found) { console.log(name, 'boss not reached'); await ctx.close(); continue; }
    // Heroes below her; her own marks cleared; the Crack half way through; the marks AT of the way to landing.
    const set = (crack) => page.evaluate(([marks, AT, crack]) => { const w = window.__ember.scene().world; const e = w.enemies[w.bossIndex];
      w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = e.x - 40 + i * 30; p.y = p.py = e.y + 190 + (i ? 30 : 0); });
      w.telegraphs.forEach((t) => { t.alive = false; });
      w.furyCrackUntil = crack ? w.time + 1 : 0;
      const p = w.player, toHero = Math.atan2(p.y - e.y, p.x - e.x);
      if (!crack) for (const [art, shape, dx, dy, r, ang, arc] of marks) {
        let a = 0, x = p.x + dx, y = p.y + dy;
        if (shape === 'cone' || ang === 'boss') { x = e.x; y = e.y; }
        if (typeof ang === 'string' && ang[0] === 'h') a = toHero + (+(ang.slice(1) || 0)) * Math.PI / 180;
        const t = w.addTelegraph(shape, x, y, r, a, (arc || 0) * Math.PI / 180, 2, 0, 'hit', w.bossIndex);
        if (t) { t.art = art; t.t = 2 * AT; }
      } }, [marks, AT, crack]);
    const shoot = async (label) => {
      await frames(page);
      const s = await page.evaluate(() => window.__ember.scene().hd2d?.stats());
      await page.screenshot({ path: path.join(out, `${tag}-${name}-${label}${party ? '-party' : ''}.png`) });
      console.log(name, label, 'draws', s?.calls, page.errs.length ? 'ERR ' + page.errs.join(' | ') : 'no errors');
    };
    await set(false); await shoot('marks');
    await set(true); await frames(page, 4);
    // A Crack: the floor splits and she reels; step a little real time so the reel shows.
    await page.evaluate(() => { const w = window.__ember.scene().world; w.furyCrackUntil = w.time + 1.7; });
    await shoot('crack');
    await ctx.close();
  }
  if (want.includes('sheet')) {
    const { ctx, page } = await open();
    const urls = await page.evaluate(() => { const s = window.__ember.scene(); const o = {};
      for (const k of ['paCrack', 'paPot', 'paDrop', 'paAnvil', 'paDie', 'paGust', 'paVent', 'paGlint', 'paSwell', 'paSkid']) {
        const src = s.textures.get(k).getSourceImage(); const c = document.createElement('canvas');
        c.width = src.width * 6; c.height = src.height * 6; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        x.fillStyle = '#5a4a44'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height); o[k] = c.toDataURL(); }
      return o; });
    for (const [k, u] of Object.entries(urls)) fs.writeFileSync(path.join(out, `${tag}-sheet-${k}.png`), Buffer.from(u.split(',')[1], 'base64'));
    console.log('sheet', Object.keys(urls).join(' '));
    await ctx.close();
  }
  await b.close(); srv.close();
})();
