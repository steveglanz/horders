// Art for the 11 Dec 2026 features (client/propart.ts): the Sealed Jar (sealed, breaking, broken), the Carry-the-ember
// room (brazier cold, half lit, embers on the floor), the Glass Heir's Mirror Shards and the Banked Queen's coals, Cold
// Floor frost and gold ring of light. Phone size, 3D look, with the draw count of each frame. The boss marks are put in
// by hand (world frozen at warp 0) so a before and an after build show the same moment.
// Usage: npm run build && node docs/art/feature-art/shots.cjs <dist> <outDir> <tag> [jar|ember|heir|queen ...]
//   Env: VW/VH (430x932, iPhone 15 Pro Max), DSF (2), PARTY=1 for 4 heroes in the boss rooms (draw cost check),
//   FX: how far right of the hero the Cold Floor patch lies (150: the moment after you step out of it).
//   Extra mode 'sheet' saves every piece's frames at 6x.
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(process.argv[2] || 'dist'); const out = process.argv[3] || 'shots';
const tag = process.argv[4] || 'after';
const want = process.argv.slice(5).length ? process.argv.slice(5) : ['jar', 'ember', 'heir', 'queen'];
const party = !!process.env.PARTY;
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const VW = +(process.env.VW || 430), VH = +(process.env.VH || 932);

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
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=4&god=1&hd2d=1`);
    await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 120000 });
    return { ctx, page };
  };
  const frames = (page, n = 20) => page.evaluate((n) => new Promise((r) => { let k = 0; const f = () => (++k > n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
  const shoot = async (page, name) => {
    await frames(page);
    const s = await page.evaluate(() => window.__ember.scene().hd2d?.stats());
    await page.screenshot({ path: path.join(out, `${tag}-${name}.png`) });
    console.log(name, 'draws', s?.calls, page.errs.length ? 'ERR ' + page.errs.join(' | ') : 'no errors');
  };
  // A Kiln map run (seed 4 has both a Sealed Jar and an ember room at tier 3).
  const kiln = async (page) => {
    await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 1;
      s.scene.restart({ opts: { cls: 'bulwark', dungeon: 'kiln', tier: 3, halls: true, invulnerable: true, seed: 4, runsDone: 6 }, hud: s.hud, onEnd: () => {} }); });
    await page.waitForTimeout(1500);
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 2 && window.__ember.scene().hd2d, null, { timeout: 300000 });
    await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; s.autopilot = false; });
  };
  const step = (page, n = 1) => page.evaluate((n) => { const w = window.__ember.scene().world; for (let k = 0; k < n; k++) { if (w.state === 'draft') w.choose(0); w.step([{ x: 0, y: 0 }]); } }, n);

  if (want.includes('jar')) {
    const { ctx, page } = await open();
    await kiln(page);
    const ok = await page.evaluate(() => { const w = window.__ember.scene().world; const j = w.jar; if (!j) return false;
      for (const p of w.halls.packs) p.state = 'cleared'; w.enemies.forEach((e) => { e.alive = false; });
      w.player.x = w.player.px = j.x + 70; w.player.y = w.player.py = j.y + 90; return true; });
    if (!ok) console.log('no Sealed Jar on this run');
    else {
      await step(page, 3); await shoot(page, 'jar-sealed');
      await page.evaluate(() => { const w = window.__ember.scene().world; w.player.x = w.player.px = w.jar.x; w.player.y = w.player.py = w.jar.y; });
      await step(page, 20); await shoot(page, 'jar-breaking');
      await page.evaluate(() => { const w = window.__ember.scene().world; w.jar.state = 'broken'; w.player.x = w.player.px = w.jar.x + 70; w.player.y = w.player.py = w.jar.y + 90; });
      await shoot(page, 'jar-broken');
    }
    await ctx.close();
  }
  if (want.includes('ember')) {
    const { ctx, page } = await open();
    await kiln(page);
    const ok = await page.evaluate(() => { const w = window.__ember.scene().world; const pk = w.halls.packs.find((p) => p.job);
      if (!pk) return false;
      const b = pk.job.brazier, e = pk.job.embers[0];
      w.player.x = w.player.px = (b.x + e.x) / 2; w.player.y = w.player.py = (b.y + e.y) / 2 + 60; return true; });
    if (!ok) console.log('no ember room on this run');
    else {
      await step(page, 2); await shoot(page, 'ember-cold');
      // Wake the room so the embers are out, then set two of four.
      await page.evaluate(() => { const w = window.__ember.scene().world; const pk = w.halls.packs.find((p) => p.job);
        w.player.x = w.player.px = pk.x; w.player.y = w.player.py = pk.y; });
      for (let k = 0; k < 200; k++) { await step(page, 5); if (await page.evaluate(() => !!window.__ember.scene().world.emberJob)) break; }
      await page.evaluate(() => { const w = window.__ember.scene().world; const pk = w.halls.packs.find((p) => p.job); const j = w.emberJob;
        if (!j) return; j.embers[0].set = true; j.embers[1].set = true; w.enemies.forEach((e) => { e.alive = false; });
        const b = pk.job.brazier; w.player.x = w.player.px = b.x + 40; w.player.y = w.player.py = b.y + 160; });
      await step(page, 2); await shoot(page, 'ember-half');
    }
    await ctx.close();
  }
  for (const [boss, dungeon, tier] of [['lensmother', 'glarewell', 7], ['nhevra', 'coldmarrow', 10]]) {
    if (!want.includes(boss === 'lensmother' ? 'heir' : 'queen')) continue;
    const { ctx, page } = await open();
    await page.evaluate(([boss, dungeon, tier, party]) => { const s = window.__ember.scene(); s.warp = 1;
      const o = { cls: 'slagbinder', dungeon, tier, invulnerable: true, seed: 3, route: [boss] };
      if (party) Object.assign(o, { party: [{ cls: 'bulwark' }, { cls: 'lumen' }, { cls: 'duskblade' }], partySize: 4, fillBots: 3 });
      s.scene.restart({ opts: o, hud: s.hud, onEnd: () => {} }); }, [boss, dungeon, tier, party]);
    await page.waitForTimeout(1500);
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 2 && window.__ember.scene().hd2d, null, { timeout: 300000 });
    await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; s.autopilot = false; });
    for (let k = 0; k < 600; k++) { const ok = await page.evaluate((boss) => { const w = window.__ember.scene().world; if (w.state === 'draft') w.choose(0); w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); const e = w.enemies[w.bossIndex]; return !!e && e.alive && e.kind === boss && w.time - e.spawnedAt > 2; }, boss); if (ok) break; }
    const name = `${boss}${party ? '-party' : ''}`;
    await page.evaluate(([boss, fx]) => { const w = window.__ember.scene().world; const e = w.enemies[w.bossIndex];
      w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = e.x - 40 + i * 30; p.y = p.py = e.y + 160 + (i ? 30 : 0); });
      const p = w.player;
      if (boss === 'lensmother') w.ghShards = [{ x: p.x - 150, y: p.y - 40 }, { x: p.x + 150, y: p.y - 40 }];
      else {
        w.bqPend.push({ at: w.time + 1.6, x: p.x - 130, y: p.y - 20, kind: 'hatch' }, { at: w.time + 0.3, x: p.x + 130, y: p.y - 40, kind: 'hatch' });
        w.bqPend.push({ at: w.time + 0.5, x: p.x + fx, y: p.y + 10, kind: 'chill' });
        w.addTelegraph('circle', p.x + 10, p.y + 180, 70, 0, 0, 3.5, 0, 'soak', -6);
      } }, [boss, +(process.env.FX || 150)]);
    await shoot(page, name);
    if (process.env.DEBUG) console.log(await page.evaluate(() => { const s = window.__ember.scene(); return JSON.stringify({ used: s.propUsed, imgs: s.propImgs.map((i) => [i.texture.key, i.visible, Math.round(i.x), Math.round(i.y), i.alpha.toFixed(2), i.depth, i.scaleX]), pend: s.world.bqPend }); }));
    await ctx.close();
  }
  if (want.includes('sheet')) {
    // Every piece's frames at 8x, nearest, for the README.
    const { ctx, page } = await open();
    const urls = await page.evaluate(() => { const s = window.__ember.scene(); const o = {};
      for (const k of ['paJar', 'paBrazier', 'paFlame', 'paEmber', 'paCoal', 'paShard', 'paFrost', 'paLight']) {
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
