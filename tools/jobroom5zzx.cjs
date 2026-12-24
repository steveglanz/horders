// Batch 16 step 5zzx (5zzw panel, small phone): Hold the hearth says how long is left and where the hearth is for as long
// as it runs; the other two job rooms point at what they are about. In the real build, 2D and 3D, at 430x932 and at
// 320x568 with Large text.
//   clock    every frame of the hold has a chip with the seconds left, right to the second, whole and clear of the foe frame
//   out      with the fire out the clock stands still and the chip says what to do
//   count    (batch 16 step 5zzzi) every frame of Carry the ember has a chip with the embers left, right, whole and clear of
//            the foe frame; empty-handed with the pack up it says to fight first, holding one what still works, and
//            a skill short of Heat doesn't say "hits build it" while there are no hits
//   take     (batch 16 step 5zzzzo) with a fight on, an ember you pass over stays where it is; staying on it takes it, and the chip says so
//   where    the hearth (an ember, a seal) is in sight, or the gold arrow with its name points at it, clear of the bars
//   banner   the room's own banner is still shown
//   gone     the clock goes with the job
// Usage: npm run build && node tools/jobroom5zzx.cjs [outDir]   (DIST=<dir>  VIEWS=2d,3d  SIZES=430x932,320x568  JOBS=hearth,ember,seals)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/jobroom5zzx'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const list = (v, d) => (process.env[v] || d).split(',');
const SAVE = fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);

/** In the page: on every frame of the job, what the HUD says and whether its goal is in sight or pointed at. */
const watch = () => {
  const L = window.__L = { n: 0, silent: 0, wrong: 0, cut: 0, lost: 0, pointed: 0, seen: 0, bad: 0, says: {}, banners: {}, why: {} };
  const tidy = (e) => (e.textContent || '').replace(/\s+/g, ' ').trim();
  const box = (id) => { const e = document.getElementById(id); return e && !e.hidden ? e.getBoundingClientRect() : { width: 0, height: 0 }; };
  const inside = (x, y, q) => q.height && x > q.left && x < q.right && y > q.top && y < q.bottom;
  const banner = () => { const e = document.getElementById('banner'); return e.classList.contains('show') && !e.classList.contains('hush') ? e.getBoundingClientRect() : { height: 0 }; };
  const meets = (a, q) => a.height && q.height && a.left < q.right - 1 && q.left < a.right - 1 && a.top < q.bottom - 1 && q.top < a.bottom - 1;
  let since = 0, was = false, lost = 0, silent = 0, cut = 0, bad = 0, off = 0;
  // The scene hands hallsview its projection each frame: keep the last one, to look with the game's own eyes.
  const s0 = window.__ember.scene(), hv = s0.halls, real = hv.frame.bind(hv); let F = null;
  hv.frame = (f) => { F = f; real(f); };
  const loop = () => {
    const w = window.__ember.scene().world, now = performance.now(), j = w.hearthJob || w.emberJob || w.sealJob;
    const b = document.getElementById('banner');
    if (b.classList.contains('show') && !b.classList.contains('hush')) L.banners[tidy(document.getElementById('bannerTitle')) + ' | ' + tidy(document.getElementById('bannerSub'))] = 1;
    if (!!j !== was) { was = !!j; since = now; }
    if (j && F && now - since > 500) {
      L.n++;
      const target = box('target'), bar = box('actionbar');
      // Since 5zzzzh the chips wait, faded out, while a call speaks over them and the foe frame is drawn up to it.
      const waits = document.getElementById('fxRow').classList.contains('wait');
      if (w.emberJob) {
        const left = j.embers.filter((e) => !e.set).length;
        const chip = [...document.querySelectorAll('#buffs > *')].find((e) => /\d+ left/.test(e.textContent) && e.getClientRects().length);
        // Two looks in a row over 250 ms, as for the hearth.
        if (!chip) { silent = silent || now; if (now - silent > 250) L.silent++; } else {
          silent = 0; L.says[tidy(chip).replace(/\d+ left/, 'N left')] = 1;
          if (+/(\d+) left/.exec(chip.textContent)[1] !== left) { off = off || now; if (now - off > 250) L.wrong++; } else off = 0;
          const words = document.createRange(); words.selectNodeContents(chip);
          const c = chip.getBoundingClientRect(), q = words.getBoundingClientRect();
          if (q.right > c.right + 1 || q.bottom > c.bottom + 1 || c.right > innerWidth || (!waits && meets(c, target))) { cut = cut || now; if (now - cut > 250) { L.cut++; L.why.cut = tidy(chip); } } else cut = 0;
        }
      }
      if (w.hearthJob) {
        const left = 25 - j.held;
        const chip = [...document.querySelectorAll('#buffs > *')].find((e) => /\d+ s/.test(e.textContent) && e.getClientRects().length);
        // Two looks in a row over 250 ms: the HUD ticks ten times a second.
        if (!chip) { silent = silent || now; if (now - silent > 250) L.silent++; } else {
          silent = 0; L.says[tidy(chip).replace(/\d+ s/, 'N s')] = 1;
          if (!window.__done && Math.abs(+/(\d+) s/.exec(chip.textContent)[1] - left) > 1.5) L.wrong++;
          const words = document.createRange(); words.selectNodeContents(chip);
          const c = chip.getBoundingClientRect(), q = words.getBoundingClientRect();
          if (q.right > c.right + 1 || q.bottom > c.bottom + 1 || c.right > innerWidth || (!waits && meets(c, target))) { cut = cut || now; if (now - cut > 250) { L.cut++; L.why.cut = tidy(chip); } } else cut = 0;
        }
      }
      const me = w.player, hands = w.emberJob && w.carrying(w.acting);
      const goals = w.hearthJob ? [{ x: j.bx, y: j.by }] : w.sealJob ? j.seals.map((i) => w.enemies[i]).filter((e) => e.alive) : hands ? [] : j.embers.filter((e) => !e.set && e.carrier < 0);
      if (goals.length) {
        const at = goals.map((g) => F.project(g.x, g.y));
        const seen = at.some((a) => a && a.x > 0 && a.x < innerWidth && a.y > 50 && a.y < innerHeight && ![target, bar, banner()].some((q) => inside(a.x, a.y, q) || inside(a.x, a.y - 25, q)));
        const ar = document.getElementById('hallsArrow'), tag = document.getElementById('hallsSealTag');
        const up = !ar.hidden && ar.getClientRects().length > 0, said = !tag.hidden && /^(Hearth|Ember|Seal)$/.test(tag.textContent);
        if (seen) L.seen++;
        if (up && said) {
          L.pointed++;
          const [, x, y, a] = /translate\(([-\d.]+)px, ([-\d.]+)px\) rotate\(([-\d.]+)rad/.exec(ar.style.transform).map(Number);
          const p0 = F.project(me.x, me.y), near = goals.reduce((m, g) => (Math.hypot(g.x - me.x, g.y - me.y) < Math.hypot(m.x - me.x, m.y - me.y) ? g : m)), p1 = F.project(near.x, near.y);
          const off = p0 && p1 ? Math.abs(Math.atan2(Math.sin(a - Math.atan2(p1.y - p0.y, p1.x - p0.x)), Math.cos(a - Math.atan2(p1.y - p0.y, p1.x - p0.x)))) : 0;
          const t = tag.getBoundingClientRect(), r = { left: x - 22, right: x + 22, top: y - 22, bottom: y + 22, height: 44 };
          let on = '';
          for (const [n, q] of [['foe frame', target], ['buttons', bar], ['chips', box('buffs')], ['banner', banner()]]) for (const [k, z] of [['arrow', r], ['tag', t]]) if (meets(z, q)) on = `${k} on ${n}`;
          if (off > 0.35) on = `points ${off.toFixed(2)} rad off`;
          // The frame, the banner and the camera (this check jumps the hero about) take a moment to settle: two looks over 250 ms.
          if (on) { bad = bad || now; if (now - bad > 250) { L.bad++; L.why.bad = on; } } else bad = 0;
          if (t.left < 0 || t.right > innerWidth) { L.bad++; L.why.bad = 'tag off screen'; }
        }
        if (!seen && !(up && said)) { lost = lost || now; if (now - lost > 250) L.lost++; } else lost = 0;
      }
    } else if (!j && window.__done) L.after = (L.after || 0) + ([...document.querySelectorAll('#buffs > *')].some((e) => /hearth: |Fire out/.test(e.textContent)) && now - since > 500 ? 1 : 0);
    requestAnimationFrame(loop);
  };
  loop();
};

async function one(b, view, size, job) {
  // The Coldmarrow is where the tester was; it has no seals.
  const place = job === 'seals' ? 'wrackline' : 'coldmarrow';
  const tag = `${view} ${size} ${job}`, res = [], ok = (c, m) => res.push([c, `(${tag}) ${m}`]);
  const [W, H] = size.split('x').map(Number);
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: view === '3d' ? 1 : 2, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([s, d]) => { if (sessionStorage.getItem('seeded')) return; localStorage.clear(); localStorage.setItem('horders.hero.v1', s); localStorage.setItem('horders.display.v1', JSON.stringify(d)); sessionStorage.setItem('seeded', '1'); }, [SAVE, W < 360 ? { text: 'large' } : {}]);
  const page = await ctx.newPage(), errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 60000 });
  let found = false;
  for (let seed = 2; seed < 40 && !found; seed++) {
    await page.evaluate(([seed, dungeon]) => { const s = window.__ember.scene(); window.__old = s.world; s.scene.restart({ opts: { seed, dungeon, tier: 4, cls: 'emberwright', halls: true, invulnerable: true }, hud: s.hud, onEnd: () => {} }); }, [seed, place]);
    await page.waitForFunction(() => { const w = window.__ember.scene().world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w && w.state === 'running' && w !== window.__old && w.tick > 0; }, null, { timeout: 60000 });
    found = await page.evaluate((job) => window.__ember.scene().world.halls.packs.some((p) => p.job?.kind === job), job);
  }
  ok(found, 'a map with the job');
  await page.evaluate(watch);
  const shot = (n) => page.screenshot({ path: path.join(out, `${view}-${size}-${job}-${n}.png`) });
  // In by the near doorway, as a player comes.
  await page.evaluate(() => {
    const w = window.__ember.scene().world, k = w.halls.packs.findIndex((p) => p.job), pk = w.halls.packs[k], rm = w.halls.rooms[pk.room], K = pk.job.kind === 'ember' ? 0.4 : 0.7; // embers lie near the rim
    for (const p of w.halls.packs) if (p !== pk && (p.role === 'A' || p.role === 'B')) p.state = 'cleared';
    window.__put = (dx, dy) => { for (const e of w.emberJob?.embers ?? []) e.carrier = -1; const d = Math.hypot(dx, dy) || 1; w.player.x = w.player.px = rm.x + (dx / d) * rm.r * K; w.player.y = w.player.py = rm.y + (dy / d) * rm.r * K; };
    window.__put(0, 1);
  });
  await page.waitForFunction(() => { const w = window.__ember.scene().world; return w.hearthJob || w.emberJob || w.sealJob; }, null, { timeout: 15000 });
  await page.waitForTimeout(1500); await shot('start');
  // Round the room's rim, so the goal is off screen on every side in turn.
  for (const [n, x, y] of [['left', -1, 0], ['up', 0, -1], ['right', 1, 0], ['down', 0, 1]]) {
    await page.evaluate(([x, y]) => window.__put(x, y), [x, y]);
    await page.waitForTimeout(1300); await shot(n);
  }
  if (job === 'hearth') {
    // The fire out, first with a foe at it (none here: atBowl held), then only out.
    const live = await page.evaluate(() => { const j = window.__ember.scene().world.hearthJob; if (j) j.heat = 0; return j && j.held; });
    ok(live != null, 'the job still runs when the fire is put out');
    await page.waitForTimeout(1500); await shot('out');
    const held = await page.evaluate(() => [window.__ember.scene().world.hearthJob?.held, document.getElementById('buffs').innerText]);
    ok(held[0] - live < 0.1 && /Fire out! (Stand by it|Clear the foe at it): \d+ s/.test(held[1]), `out: the clock stands still and says so ${JSON.stringify(held)}`);
    await page.evaluate(() => { const w = window.__ember.scene().world, j = w.hearthJob; w.player.x = j.bx + 30; w.player.y = j.by; });
    await page.waitForTimeout(1500); await shot('back');
    await page.evaluate(() => { window.__done = true; const j = window.__ember.scene().world.hearthJob; j.heat = 1; j.held = 24; });
    await page.waitForFunction(() => !window.__ember.scene().world.hearthJob, null, { timeout: 20000 });
    await page.waitForTimeout(1000);
  }
  if (job === 'ember') {
    // Step 5zzzzo: with a fight on, passing over an ember takes nothing; staying on it takes it, and the chip says so.
    await page.evaluate(() => {
      const w = window.__ember.scene().world, e = w.emberJob.embers.find((q) => !q.set);
      let i = 0; for (const f of w.enemies) if (f.alive && f.pack === w.emberJob.pack) { f.maxHp = f.hp = 1e7; f.x = e.x + 180 * Math.cos(i); f.y = e.y + 180 * Math.sin(i); i++; }
      window.__pick = e; w.player.x = e.x + 38; w.player.y = e.y;
    });
    await page.waitForTimeout(1500);
    const near = await page.evaluate(() => { const w = window.__ember.scene().world, p = w.player, e = window.__pick; return { busy: w.emberBusy(0), off: Math.hypot(p.x - e.x, p.y - e.y), held: w.carrying(0) }; });
    ok(near.busy && near.off < 44 && !near.held, `a fight on, beside an ember: hands stay free ${JSON.stringify(near)}`);
    // Held at 0.6 s for the picture, however slow the page draws.
    await page.evaluate(() => { const e = window.__pick, p = window.__ember.scene().world.player; p.x = e.x; p.y = e.y; let t = 0; Object.defineProperty(e, 't', { configurable: true, enumerable: true, get: () => t, set: (v) => { t = window.__free ? v : Math.min(v, 0.6); } }); });
    await page.waitForFunction(() => window.__pick.t >= 0.6, null, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(400); await shot('taking');
    await page.evaluate(() => { window.__free = true; });
    // One in hand, a skill tapped short of Heat, then set down: the count drops.
    await page.evaluate(() => { const w = window.__ember.scene().world, e = w.emberJob.embers.find((q) => !q.set); w.player.x = e.x; w.player.y = e.y; });
    const got = await page.waitForFunction(() => window.__ember.scene().world.carrying(0), null, { timeout: 20000 }).then(() => true, () => false);
    ok(got, 'an ember in hand');
    await page.waitForTimeout(2500);
    const bar = await page.evaluate(async () => { const s = window.__ember.scene(); s.world.player.heat = 0; s.hud.heatHowAt = s.world.time; await new Promise((r) => setTimeout(r, 400)); return document.getElementById('heatText').innerText.replace(/\s+/g, ' '); });
    ok(!/hits build it/i.test(bar), `holding: the Heat bar says ${JSON.stringify(bar)}`);
    await shot('held');
    await page.evaluate(() => { const w = window.__ember.scene().world, j = w.emberJob; w.player.x = j.bx + 30; w.player.y = j.by; });
    await page.waitForFunction(() => window.__ember.scene().world.emberJob?.embers.some((e) => e.set), null, { timeout: 20000 });
    await page.waitForTimeout(1500); await shot('set');
  }
  const L = await page.evaluate(() => window.__L);
  if (job === 'ember') {
    const says = Object.keys(L.says);
    ok(L.n > 5 && !L.silent, `count: ${L.silent} of ${L.n} frames with no embers left on screen ${JSON.stringify(says)}`);
    ok(L.n > 5 && !L.silent && !L.wrong, `count right (${L.wrong} frames wrong)`);
    ok(!L.cut, `whole and clear of the foe frame (${L.cut} frames not) ${L.why.cut ?? ''}`);
    ok(says.some((k) => /Fight first/.test(k)), 'empty-handed with the pack up: fight first');
    ok(says.some((k) => /Stay on it to take it/.test(k)), 'standing on one in a fight: stay on it');
    ok(says.some((k) => /Skills and Roll only, follow the gold line/.test(k)), 'holding: what works and where to go');
  }
  if (job === 'hearth') {
    ok(L.n > 5 && !L.silent, `clock: ${L.silent} of ${L.n} frames with no seconds left on screen ${JSON.stringify(Object.keys(L.says))}`);
    ok(L.n > 5 && !L.silent && !L.wrong, `clock right to the second (${L.wrong} frames wrong)`);
    ok(!L.cut, `whole and clear of the foe frame (${L.cut} frames not) ${L.why.cut ?? ''}`);
    ok(!L.after, `gone with the job (${L.after ?? 0} frames still up)`);
  }
  ok(L.n > 5 && !L.lost, `where: ${L.lost} of ${L.n} frames with the goal neither in sight nor pointed at (in sight ${L.seen}, pointed ${L.pointed})`);
  ok(!L.bad, `arrow and tag clear and true (${L.bad} faults) ${L.why.bad ?? ''}`);
  const name = { hearth: 'Hold the hearth', ember: 'Carry the ember', seals: 'Break the seals' }[job];
  ok(Object.keys(L.banners).some((k) => k.startsWith(name)), `banner shown: ${JSON.stringify(Object.keys(L.banners))}`);
  ok(!errs.length, `no page error ${errs.join(' | ')}`);
  await ctx.close();
  return res;
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const jobs = list('VIEWS', '2d,3d').flatMap((v) => list('SIZES', '430x932,320x568').flatMap((s) => list('JOBS', 'hearth,ember,seals').map((p) => [v, s, p])));
  let bad = 0;
  await Promise.all([0, 1].map(async () => {
    for (let j = jobs.shift(); j; j = jobs.shift()) for (const [c, m] of await one(b, ...j).catch((e) => [[false, `(${j.join(' ')}) ${e.message.split('\n')[0]}`]])) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
  }));
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})();
