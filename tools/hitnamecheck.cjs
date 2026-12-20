// Batch 16 step 5v: "make the damage name reach the screen". The 20 Dec panel's `look` had "Kettle ×5!" 0.2-0.6 s of game
// time after the hit, but no name in the screenshot. On a phone (320x568 and 430x932, 2D like the panel), a real Kiln run
// with only these scripted hits landing:
//   frozen  a burst named, then the game frozen as tools/playdriver.cjs freezes it between commands (warp 0) for 2.5 s
//           of real time: the name must still be up (floats aged on the real clock before 5v; they now age on the game's)
//   pack    a name, then 40 damage numbers at once (more than the 28-float pool), then 0.5 s of play: still up
//   drain   3% hits once a second from 60% health (never a burst): quiet above half, named as health falls past half
//           ("Warded Crock ×4!"), the 20 Dec veteran's slow Crock-room drain
//   blow    a 5% hit that downs the hero names itself ("Ground Pound!")
// Real build, no network. Usage: npx vite build && node tools/hitnamecheck.cjs <outDir>   (~1 min)
// DIST=<dir> runs another build (main 79e768f FAILS frozen, drain and blow; pack passes there too: the pool was not it).
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots/hitname');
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
    // Only the scripted hits land (foes and the Kiln floor's lava would add their own names), and nothing saves the hero.
    await page.evaluate(() => {
      const w = window.__ember.scene().world; const p = w.player;
      const hurt = w.hurtPlayer;
      w.hurtPlayer = function (...a) { if (window.__mine) return hurt.apply(this, a); };
      p.haloUsed = true; p.relicSpent = true; p.windUsed = true; w.noviceAid = 0;
      window.__ember.scene().warp = 1;
    });
    // Hits inside the next step (the world clears events as a step starts); `freeze` stops the game right after, as the
    // driver does when a command ends.
    const hit = (share, blow, n = 1, { hp, freeze } = {}) => page.evaluate(({ share, blow, n, hp, freeze }) => {
      const s = window.__ember.scene(); const w = s.world; const p = w.player;
      if (hp !== undefined) p.hp = p.maxHp * hp;
      p.shieldT = 0;
      window.__hit = null;
      const step = w.step;
      w.step = function (input) {
        step.call(this, input);
        w.step = step;
        const before = p.hp;
        window.__mine = true;
        for (let k = 0; k < n; k++) this.hurtPlayer(p.maxHp * share, -1, true, 'Warded Crock', blow);
        window.__mine = false;
        if (freeze) s.warp = 0;
        window.__hit = { lost: before - p.hp, max: p.maxHp, at: this.time, names: this.events.filter((e) => e.type === 'playerHurt').map((e) => e.name || '') };
      };
    }, { share, blow, n, hp, freeze }).then(() => page.waitForFunction(() => window.__hit, null, { timeout: 5000 })).then((h) => h.jsonValue());
    const named = (word) => page.evaluate((word) => {
      const s = window.__ember.scene(); const cam = s.cameras.main; const v = cam.worldView;
      return s.floats.filter((f) => f.life > 0 && f.txt.visible && f.txt.alpha > 0.3 && f.txt.text === word)
        .map((f) => ({ life: +f.life.toFixed(2), alpha: +f.txt.alpha.toFixed(2), inView: f.txt.x >= v.x && f.txt.x <= v.right && f.txt.y >= v.y && f.txt.y <= v.bottom }));
    }, word);
    const gameWait = (sec) => page.evaluate((sec) => { const s = window.__ember.scene(); window.__t0 = s.world.time; s.warp = 1; }, sec)
      .then(() => page.waitForFunction((sec) => window.__ember.scene().world.time >= window.__t0 + sec, sec, { timeout: 30000 }));

    // 1. Frozen: the panel's case. A burst of five 3% Kettle hits, then 2.5 s of real time with the game frozen.
    const fz = await hit(0.03, 'Kettle', 5, { hp: 1, freeze: true });
    await page.waitForTimeout(2500);
    const fzf = await named('Kettle ×5!');
    const fzT = await page.evaluate(() => window.__ember.scene().world.time - window.__hit.at);
    await page.screenshot({ path: path.join(out, `${z.tag}-frozen.png`) });
    console.log(`${z.tag} frozen: events ${JSON.stringify(fz.names.filter(Boolean))}, after 2.5 s real (${fzT.toFixed(2)} s game) -> ${JSON.stringify(fzf)}`);
    if (!fz.names.includes('Kettle ×5!')) fail(`${z.tag} frozen: the burst did not name "Kettle ×5!"`);
    if (!fzf.length || !fzf[0].inView) fail(`${z.tag} frozen: the name was gone (or off view) while the game stood still`);

    // 2. Pack: a name, then more damage numbers than the pool holds, then 0.5 s of play.
    await gameWait(2.5);
    await hit(0.2, 'Ground Pound', 1, { hp: 1 });
    await page.evaluate(() => { const s = window.__ember.scene(); const p = s.world.player; for (let k = 0; k < 40; k++) s.floatText(p.x + ((k % 8) - 4) * 30, p.y + 40 - Math.floor(k / 8) * 20, String(100 + k), '#ffffff', 16); });
    await gameWait(0.5);
    const pkf = await named('Ground Pound!');
    const live = await page.evaluate(() => window.__ember.scene().floats.filter((f) => f.life > 0).length);
    await page.evaluate(() => { window.__ember.scene().warp = 0; });
    await page.screenshot({ path: path.join(out, `${z.tag}-pack.png`) });
    console.log(`${z.tag} pack: 40 numbers over a 28 pool (${live} live), 0.5 s on -> ${JSON.stringify(pkf)}`);
    if (!pkf.length || !pkf[0].inView) fail(`${z.tag} pack: the name was not drawn 0.5 s after the hit in a full pool`);

    // 3. Drain: 3% a second from 60% health, never 12% in 2 s; the 4th hit takes it past half.
    await gameWait(2.5);
    let drainAt = 0; let drainName = '';
    for (let k = 1; k <= 8 && !drainAt; k++) {
      const h = await hit(0.03, undefined, 1, k === 1 ? { hp: 0.6 } : {});
      const nm = h.names.find(Boolean);
      if (nm) { drainAt = k; drainName = nm; } else await gameWait(1);
    }
    await page.evaluate(() => { window.__ember.scene().warp = 0; });
    const drf = drainName ? await named(drainName) : [];
    await page.screenshot({ path: path.join(out, `${z.tag}-drain.png`) });
    console.log(`${z.tag} drain: 3% a second from 60% named at hit ${drainAt || 'never'} "${drainName}" -> ${JSON.stringify(drf)}`);
    if (drainAt !== 4) fail(`${z.tag} drain: ${drainAt ? `named at hit ${drainAt}, not as health fell past half (hit 4)` : 'never named'}`);
    else if (!/^Warded Crock/.test(drainName)) fail(`${z.tag} drain: named "${drainName}", not the source`);
    if (drainAt && !drf.length) fail(`${z.tag} drain: "${drainName}" not drawn`);

    // 4. The killing blow: 5% at 4% health.
    await gameWait(9);
    const kb = await hit(0.05, 'Ground Pound', 1, { hp: 0.04, freeze: true });
    await page.waitForTimeout(300);
    const kbf = await named('Ground Pound!');
    await page.screenshot({ path: path.join(out, `${z.tag}-blow.png`) });
    console.log(`${z.tag} blow: ${Math.round(kb.lost)} of ${kb.max}, events ${JSON.stringify(kb.names)} -> ${JSON.stringify(kbf)}`);
    if (!kb.names.includes('Ground Pound!')) fail(`${z.tag} blow: the killing blow did not name itself`);
    if (errs.length) fail(`${z.tag}: page errors ${errs.join(' / ')}`);
    await ctx.close();
  }
  console.log(failed ? `${failed} FAIL` : 'ALL PASS');
  process.exitCode = failed ? 1 : 0;
  await b.close(); srv.close();
})();
