// Batch 16 step 5zzj (Steve, 22 Dec 2026: "keep the ui tight and the focus on the screen"): one message at a time in a
// fight, checked in the real build, 2D, at 430x932 and 320x568. Every frame of a fight is sampled: the banner, a big
// mid-screen order, the coach line and the boss-order chips that can be seen are counted, and never more than one may be.
//   room   a new-ish hero's Kiln fights, every tip unsaid: no tip box in the fight, one after it, a one-line room banner
//   vet    the same on a hero with 150 delves in a fresh browser: no beginner tips at all
//   crack  the Kiln Mother cracks at a health step: "Cracked" said once (the banner), not in a float as well
//   boss   a party's boss with gold circles and red marks up at once: one order; no bot names over heads
//   green  the Kiln Mother's heat: "Stand in the green!" with a room banner behind it
// Fails on a page error or a check below. Usage: npx vite build && node tools/onemsg5zzj.cjs <outDir>
//   (KINDS=room,vet,...  SIZES=430x932,320x568  DIST=<dir> to test another build)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/onemsg5zzj');
fs.mkdirSync(out, { recursive: true });
const NEW = fs.readFileSync(path.resolve('tools/heroes/hero-t4.json'), 'utf8');
const VET = fs.readFileSync(path.resolve('tools/heroes/hero-h10-keys.json'), 'utf8');
const dist = path.resolve(process.env.DIST || 'dist');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const KINDS = (process.env.KINDS || 'room,vet,crack,boss,green').split(',');
const SIZES = (process.env.SIZES || '430x932,320x568').split(',');

/** In the page: what a player can read right now, and a log of every fight frame. */
const install = () => {
  const seen = (el) => !!el && !el.hidden && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' && +getComputedStyle(el).opacity > 0.5;
  const tidy = (s) => (s || '').replace(/\s+/g, ' ').trim();
  window.__msgs = () => {
    const m = [];
    const b = document.getElementById('banner'); if (b.classList.contains('show') && seen(b)) m.push('banner: ' + tidy(document.getElementById('bannerTitle').textContent + ' | ' + document.getElementById('bannerSub').textContent));
    const p = document.getElementById('ipop'); if (seen(p) && /good|gold/.test(p.className)) m.push('pop: ' + tidy(p.textContent));
    const c = document.getElementById('coach'); if (seen(c)) m.push('coach: ' + tidy(c.textContent));
    for (const d of document.querySelectorAll('#buffs .debuff')) if (seen(d)) m.push('chip: ' + tidy(d.textContent));
    return m;
  };
  window.__log = { frames: 0, max: 0, over: {}, tips: [], calmTips: [], floats: [], tall: [], names: 0, chips: 0 };
  const loop = () => {
    const s = window.__ember.scene(), w = s?.world, L = window.__log;
    if (w && w.state === 'running') {
      const m = window.__msgs();
      const tip = document.getElementById('coach');
      const box = seen(tip) && tip.dataset.kind === 'tip' ? tidy(tip.textContent) : '';
      if (w.phase === 'fight' && !document.getElementById('draft').offsetHeight) {
        L.frames++;
        // Two in a row: the HUD ticks ten times a second, so a frame can catch a hand-over.
        window.__two = m.length > 1 ? (window.__two ?? performance.now()) : undefined;
        if (window.__two !== undefined && performance.now() - window.__two > 220) { L.max = Math.max(L.max, m.length); L.over[m.join('  +  ')] = 1; }
        if (box && !L.tips.includes(box)) { window.__tipAt ??= performance.now(); if (performance.now() - window.__tipAt > 220) L.tips.push(box); } else if (!box) window.__tipAt = undefined;
        for (const f of s.floats) if (f.life > 0 && /Cracked|^Fury|Split Flame/.test(f.txt.text) && !L.floats.includes(f.txt.text)) L.floats.push(f.txt.text);
        L.chips = Math.max(L.chips, m.filter((x) => x.startsWith('chip')).length);
        const b = document.getElementById('banner');
        if (b.classList.contains('line') && m.some((x) => x.startsWith('banner'))) { const h = Math.round(b.getBoundingClientRect().height); if (h > 40) L.tall.push(h + ' px: ' + m[0]); }
        if (w.fillBots) L.names = Math.max(L.names, s.allies.filter((a) => a.label.visible).length);
      } else if (box && !L.calmTips.includes(box)) L.calmTips.push(box);
    }
    requestAnimationFrame(loop);
  };
  loop();
};

async function one(b, kind, size) {
  const res = []; const ok = (c, m) => res.push([c, m]);
  const [W, H] = size.split('x').map(Number);
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript((sv) => {
    if (sessionStorage.getItem('seeded')) return;
    localStorage.clear(); localStorage.setItem('horders.hero.v1', sv); sessionStorage.setItem('seeded', '1');
  }, kind === 'vet' ? VET : NEW);
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  // No ?seed= here: it switches the coach and its tips off. The run itself is seeded below.
  await page.goto(`http://127.0.0.1:${srv.address().port}/?hd2d=0`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(600);
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 60000 });
  const opts = {
    room: { cls: 'emberwright', dungeon: 'kiln', tier: 3, halls: true }, vet: { cls: 'emberwright', dungeon: 'kiln', tier: 3, halls: true },
    crack: { cls: 'emberwright', dungeon: 'kiln', tier: 3, route: ['kilnMother'] }, green: { cls: 'emberwright', dungeon: 'kiln', tier: 3, route: ['kilnMother'] },
    boss: { cls: 'bulwark', dungeon: 'ashvents', tier: 8, route: ['ysmeret'], fillBots: 3, party: [{ cls: 'lumen', name: 'Lumen (bot)' }, { cls: 'duskblade', name: 'Cutwick (bot)' }, { cls: 'emberwright', name: 'Emberwright (bot)' }] },
  }[kind];
  await page.evaluate((o) => { const s = window.__ember.scene(); s.scene.restart({ opts: { seed: 5, invulnerable: true, ...o }, hud: s.hud, onEnd: () => {} }); }, opts);
  await page.waitForTimeout(500);
  await page.evaluate(install);
  await page.evaluate((k) => {
    const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true;
    // Rooms at double speed (the page's banners keep real time).
    if (k === 'room' || k === 'vet') s.warp = 2;
    setInterval(() => { const w = s.world; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); }, 200);
  }, kind);
  const shot = (n) => page.screenshot({ path: path.join(out, `${size}-${n}.png`) });
  const freeze = async (n) => { await page.evaluate(() => window.__ember.scene().scene.pause()); await shot(n); await page.evaluate(() => window.__ember.scene().scene.resume()); };
  const until = (fn, arg, ms = 60000) => page.waitForFunction(fn, arg, { timeout: ms, polling: 'raf' }).then(() => true, () => false);
  const log = () => page.evaluate(() => window.__log);
  const fight = await until(() => window.__ember.scene().world.phase === 'fight');
  ok(fight, 'a fight started');
  if (kind === 'room' || kind === 'vet') {
    await page.waitForTimeout(900);
    await freeze(`${kind}-fight`);
    // Three fights and the walks between them.
    await page.evaluate(() => { let n = 0, was = 'fight'; const s = window.__ember.scene(); const t = setInterval(() => { const p = s.world.phase; if (was === 'fight' && p !== 'fight') n++; was = p; window.__won = n; if (n > 9) clearInterval(t); }, 50); });
    const tipUp = until(() => window.__ember.scene().world.phase !== 'fight' && window.__won > 0 && window.__msgs().some((m) => m.startsWith('coach')), null, 75000).then(async (y) => { if (y) await freeze(`${kind}-after`); });
    await until(() => window.__won >= 2 || window.__ember.scene().world.state !== 'running' && window.__ember.scene().world.state !== 'draft', null, 75000);
    await page.waitForTimeout(3000); await Promise.race([tipUp, page.waitForTimeout(100)]);
    const L = await log();
    ok(L.tips.length === 0, `no tip box in a fight ${JSON.stringify(L.tips)}`);
    if (kind === 'room') ok(L.calmTips.length > 0, `tips come between fights: ${L.calmTips.length} ${JSON.stringify(L.calmTips.map((t) => t.slice(0, 40)))}`);
    else ok(!L.calmTips.concat(L.tips).some((t) => /fuel for your skills|are Omens|Quench stops|Red on the floor|Stand still|Shielded:/.test(t)), `no beginner tips at 150 delves ${JSON.stringify(L.calmTips.concat(L.tips).map((t) => t.slice(0, 40)))}`);
    ok(L.tall.length === 0, `every fight banner is one line ${JSON.stringify([...new Set(L.tall)].slice(0, 3))}`);
  } else if (kind === 'crack') {
    await until(() => { const w = window.__ember.scene().world; const e = w.enemies[w.bossIndex]; return e?.alive && w.time - e.spawnedAt > 2; });
    await page.evaluate(() => { const w = window.__ember.scene().world; const e = w.enemies[w.bossIndex]; e.hp = Math.min(e.hp, e.maxHp * 0.795); });
    const said = await until(() => /Cracked/.test(document.getElementById('bannerTitle').textContent), null, 20000);
    await page.waitForTimeout(350);
    await freeze('crack');
    await page.waitForTimeout(5000);
    const L = await log();
    ok(said, 'the banner says "Cracked!"');
    ok(L.floats.length === 0, `not a second time over her head ${JSON.stringify(L.floats)}`);
  } else if (kind === 'boss') {
    await until(() => { const w = window.__ember.scene().world; const e = w.enemies[w.bossIndex]; return e?.alive && w.time - e.spawnedAt > 3; });
    // Both of his orders at once, as in the panel's cas-027: gold vents to fill, and a red mark on everyone.
    await page.evaluate(() => {
      const s = window.__ember.scene(), w = s.world, p = w.player;
      for (const d of [-150, 150]) w.addTelegraph('circle', p.x + d, p.y - 60, 70, 0, 0, 9, 0, 'soak', -2);
      w.tgMarkT = 7; w.tgName = 'Split Flame';
      s.hud.warn('Split Flame!', 'Spread out, away from allies and adds');
    });
    await page.waitForTimeout(500); await freeze('boss-warning');
    await page.waitForTimeout(3300); await freeze('boss-order');
    const L = await log();
    ok(L.chips <= 1, `one boss-order chip at a time (${L.chips})`);
    ok(L.names === 0, `no bot name over a head in the fight (${L.names})`);
  } else {
    await until(() => { const w = window.__ember.scene().world; const e = w.enemies[w.bossIndex]; return e?.alive && w.time - e.spawnedAt > 2; });
    await page.evaluate(() => {
      const s = window.__ember.scene(), w = s.world;
      // Her own moves would put their warnings up meanwhile: she waits.
      for (const e of w.enemies) e.stunT = 30;
      s.hud.clearBanner();
      s.hud.banner('Stage 2: Into the kiln', 'Stand in the cool quarter. Break each bellows as it appears');
      s.hud.midPop(s.world, 'Stand in the green!', 'Only the green quarter is safe from the heat', 2.4, 'good');
    });
    await page.waitForTimeout(400);
    const during = await page.evaluate(() => window.__msgs());
    // Watched from before the shot: on a busy machine the shot can outlast the banner's whole turn.
    const turn = until(() => { const m = window.__msgs(); return !m.some((x) => x.startsWith('pop')) && m.some((x) => /Into the kiln/.test(x)); }, null, 60000);
    await freeze('green');
    const after = await turn;
    ok(during.length === 1 && /green/.test(during[0]), `the green order speaks alone ${JSON.stringify(during)}`);
    ok(after, 'the stage banner waits, then has its turn');
  }
  const L = await log();
  ok(L.max <= 1 && L.frames > 30, `never two messages at once in ${L.frames} fight frames (most ${L.max}) ${JSON.stringify(Object.keys(L.over).slice(0, 4))}`);
  ok(errs.length === 0, `no page error ${errs.join(' | ')}`);
  await ctx.close();
  return res.map(([c, m]) => [c, `(${kind} ${size}) ${m}`]);
}

(async () => {
  const b = await chromium.launch();
  const jobs = KINDS.flatMap((k) => SIZES.map((s) => [k, s]));
  let bad = 0;
  // Three pages at a time.
  await Promise.all([0, 1, 2].map(async () => {
    for (let j = jobs.shift(); j; j = jobs.shift()) {
      const r = await one(b, ...j).catch((e) => [[false, `(${j.join(' ')}) ${e.message.split('\n')[0]}`]]);
      for (const [c, m] of r) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
    }
  }));
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
