// CP3 opening PR 2 check (docs/design/opening.md): the opening run in the real build, 390x844 phone, fake backend.
// A fresh save taps through the wake screen; the game bot plays the opening (warp 3) while this records the route, the
// coach and banner lines as they show, the first draft line, the short Kiln Mother's lines and moves (PR 3), and the end; then a second fresh save quits mid-opening and
// must land back on the wake screen with no run counted. PR 4 (Home): checks the end card, the hub after it (Delve and the Forge
// only, reached by the Home card's one button) and that its Delve starts a normal Kiln tier 1 run. Also: no coach line runs off the
// screen, and a Quenched caster shows the Interrupted! pop with the stagger. node tools/openingcheck.cjs [outDir]   (after npm run build; VP=320x568 for a small phone;
// SAVE_OUT=<file> writes the save on the home hub just after the first win)
// The freezes (Steve 12 Dec): fight 1 must stop once for the roll and once for Quench; the check taps the lit button
// (the roll freeze is answered by a push of the stick instead, batch 4 step 4).
// Fight 1's turn (Steve 14 Dec, FIRST_DELVE.midFire): Combustion lights at half her health, the game freezes on it once
// (hold 'fire'), and the bot wins fight 1 straight to the Home card. The lost-opening path is checked from a save that
// lost once (part 3: retry card, rematch with Combustion).
// Seed (13 Dec): every run here uses ?seed=7 (14 Dec: fight 1 won, Combustion lit ~30 s into her fight; same tick for tick on every run), so a
// pass or fail is about the build. With a random seed the bot lost the rematch on about 1 seed in 20 (long ~110 s fights)
// and every later check failed with it. SEED=<n> tries another seed; SEED=random goes back to a new seed each run.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || 'docs/art/opening-cp3/run');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve('dist');
const files = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);
const SEED = process.env.SEED === 'random' ? '' : process.env.SEED || '7';
const fail = (m) => { console.log('FAIL', m); process.exitCode = 1; };
// WARP=1 on a slow engine (WebKit here, batch 20 step 8): at 3 a 0.3 s roll can pass between two frames, and the coach then
// misses it and with it the Quench line; at the speed players play it doesn't.
const WARP = Number(process.env.WARP || 3);
const holds = [];
const checkHold = async (page, hold, tag, list) => {
  const a = await page.evaluate(() => ({ t: window.__ember.scene().world.time, tick: window.__ember.scene().world.tick }));
  await page.waitForTimeout(700);
  const b = await page.evaluate((h) => {
    const s = window.__ember.scene(); const w = s.world;
    const btn = h === 'roll' ? document.querySelector('.ab.roll') : document.querySelectorAll('#actionbar .ab')[h === 'fire' ? 2 : 3];
    const dim = document.querySelector('#coachDim'); const c = document.querySelector('#coach');
    const r = btn.getBoundingClientRect();
    const p = w.player;
    const red = w.telegraphs.filter((t) => t.alive && t.kind === 'hit' && t.shape === 'circle' && Math.hypot(t.x - p.x, t.y - p.y) < t.r + 12).map((t) => `${t.cause ?? (w.enemies[t.owner]?.kind ?? '?')} r${Math.round(t.r)}`);
    return { red: red.join(' '), tick: w.tick, dim: !!dim && !dim.hidden, lit: btn.classList.contains('coach'), line: c && !c.hidden ? c.textContent.trim() : '', held: c?.classList.contains('hold'), x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, rollT: w.player.rollT ?? 0, quenches: w.player.interrupts ?? 0 };
  }, hold);
  console.log(`  HOLD ${tag}${hold} at t=${a.t.toFixed(1)}s: ${b.line} (button ${Math.round(b.w)} px)${b.red ? ` [in: ${b.red}]` : ''}`);
  if (b.tick !== a.tick) fail(`${hold} hold: the world kept running (tick ${a.tick} -> ${b.tick})`);
  if (!b.dim || !b.lit || !b.held) fail(`${hold} hold: no dim / lit button / hold line`);
  await page.screenshot({ path: `${out}/2-${tag}hold-${hold}.png` });
  if (hold === 'roll') {
    // Batch 4 step 4 (14 Dec panel issue 5): the roll freeze also takes a push of the stick, as a kid would try.
    const [vw, vh] = (process.env.VP || '390x844').split('x').map(Number);
    const sx = Math.round(vw * 0.3), sy = Math.round(vh * 0.45);
    const on = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id ?? '', [sx, sy]);
    if (on !== 'touch') fail(`roll hold: the stick's spot is covered by #${on}`);
    await page.mouse.move(sx, sy); await page.mouse.down();
    await page.mouse.move(sx + 50, sy, { steps: 4 });
    await page.waitForTimeout(150);
    await page.mouse.up();
  } else await page.touchscreen.tap(b.x, b.y);
  await page.waitForTimeout(400);
  const c = await page.evaluate(() => { const w = window.__ember.scene().world; return { tick: w.tick, hold: window.__ember.scene().hud.coachHold, rollT: w.player.rollT ?? 0, rollCd: w.player.rollCd ?? 0, quenches: w.player.interrupts ?? 0, fireCd: w.player.cds[2] ?? 0 }; });
  if (c.hold || c.tick === b.tick) fail(`${hold} hold: tapping the button did not start the game again`);
  if (hold === 'roll' && !(c.rollT > 0 || c.rollCd > 0)) fail('roll hold: the stick push did not roll');
  if (hold === 'quench' && c.quenches <= b.quenches) fail('quench hold: the tap did not stop the cast');
  if (hold === 'fire' && !(c.fireCd > 0)) fail('fire hold: the tap did not cast Combustion');
  list.push(`${tag}${hold}`);
};
const playOut = async (page, said, shot, tag) => {
  // The rematch picks its Sparks as the bot would (autoPick); fight 1 takes the first card, to see the draft line.
  // autoRelease false: this check taps the held button itself, as a player would.
  await page.evaluate(([re, warp]) => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = re; s.warp = warp; s.autoRelease = false; }, [tag === 're-', WARP]);
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) {
    const st = await page.evaluate(() => {
      const s = window.__ember.scene(); const w = s?.world;
      const q = (sel) => { const e = document.querySelector(sel); return e && !e.hidden && getComputedStyle(e).display !== 'none' ? e.textContent.trim() : ''; };
      const ban = document.querySelector('#banner');
      return { state: w?.state, t: Math.round(w?.time ?? 0), coach: q('#coach'), kind: document.querySelector('#coach')?.dataset.kind ?? '', banner: ban?.classList.contains('show') ? `${q('#bannerTitle')} | ${q('#bannerSub')}` : '', draft: q('#draft') ? q('#draftLevel') : '', hint: q('#draft') && document.querySelector('#draftHint').classList.contains('lit') ? q('#draftHint') : '', end: !document.querySelector('#end').hidden, hounds: w ? w.enemies.filter((e) => e.alive && e.kind === 'cinderhound').map((e) => e.def.size) : [], queued: (() => { const n = s?.hud?.pendingBanner?.(); return n ? `${n.title} | ${n.sub}` : ''; })(), km: w?.kmOpen ?? 0, kmCast: w && w.bossIndex >= 0 && w.enemies[w.bossIndex]?.alive ? w.enemies[w.bossIndex].castId : '', pop: !!document.querySelector('#ipop') && !document.querySelector('#ipop').hidden };
    });
    for (const [k, v] of [['coach', st.coach], ['banner', st.banner], ['draft', st.draft], ['hint', st.hint]]) {
      if (v && !said.some((x) => x.k === k && x.v === v)) { said.push({ k, v, t: st.t }); console.log(`  t=${st.t}s ${k}: ${v}`); }
    }
    // 22 Dec: a banner's 3 s are real seconds, but the game runs at warp 3 here. Her line put back behind the "Fire Rings"
    // warning (Hud.warnFirst) can be replaced by "Beat her in 30 s" 4 game seconds later, 1.3 s real, before its turn (CI,
    // PR 1533); at the speed players play it has 4 s. So a line of hers waiting its turn is noted as well.
    if (st.queued && !said.some((x) => x.k === 'queued' && x.v === st.queued)) { said.push({ k: 'queued', v: st.queued, t: st.t }); console.log(`  t=${st.t}s queued: ${st.queued}`); }
    // PR 3: the short Kiln Mother's Swipe (stage 1) and blue cast (stage 2).
    const key = st.pop ? 'interrupted' : st.draft ? 'draft' : st.km && st.kmCast === 'kmSwipe' ? 'boss-swipe' : st.km && st.kmCast === 'cataclysm' ? 'boss-cast' : st.kind === 'roll' || st.kind === 'quench' || st.kind === 'fire' ? st.kind : st.hounds.length ? 'hounds' : '';
    if (key && !shot.has(key)) { shot.add(key); await page.screenshot({ path: `${out}/2-${tag}${key}.png` }); }
    // The freeze (Steve 12 Dec): the first red on the hero and the first blue cast in reach stop the game until the lit
    // button is tapped. Check the world really stands still, the screen dims round the right button, then tap it.
    const hold = await page.evaluate(() => window.__ember.scene().hud.coachHold);
    if (hold) {
      // The banner that came on the freeze's own tick ("Combustion is lit!") is up all through it; poll it here, or a
      // hold that lands right after a poll (as one did at 320x568, 15 Dec) hides it from the list.
      const ban = await page.evaluate(() => { const b = document.querySelector('#banner'); const q = (s) => document.querySelector(s)?.textContent?.trim() ?? ''; return b?.classList.contains('show') ? `${q('#bannerTitle')} | ${q('#bannerSub')}` : ''; });
      if (ban && !said.some((x) => x.k === 'banner' && x.v === ban)) { said.push({ k: 'banner', v: ban, t: st.t }); console.log(`  t=${st.t}s banner (on the freeze): ${ban}`); }
      await checkHold(page, hold, tag, holds);
    }
    // Her fight runs at true speed: banners stay up for real seconds, so at warp 3 each one lasts 10 game seconds, and a
    // line of hers that waits its turn behind a warning (batch 16 step 5zzj) can miss it, as it can't for a player.
    if (st.km && tag !== 're-') await page.evaluate(() => { window.__ember.scene().warp = 1; });
    if (st.state === 'draft' && tag !== 're-') await page.evaluate(() => { const s = window.__ember.scene(); s.world.choose(0); });
    if (st.end || st.state === 'ended') break;
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(800);
};
(async () => {
  const browser = await chromium.launch();
  const page0 = async (hero) => {
    const [vw, vh] = (process.env.VP || '390x844').split('x').map(Number);
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    if (hero) await ctx.addInitScript((h) => localStorage.setItem('horders.hero.v1', h), JSON.stringify(hero));
    // Batch 9 step 7: DISPLAY_SET='{"text":"large"}' plays the opening with display settings (client/settings.ts), e.g. the largest text.
    if (process.env.DISPLAY_SET) await ctx.addInitScript((d) => localStorage.setItem('horders.display.v1', d), process.env.DISPLAY_SET);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => fail('pageerror ' + e.message + ' ' + (e.stack||'').split('\n').slice(0,4).join(' | ')));
    // Fake backend, as tools/playdriver.cjs: the live Supabase project is never touched.
    await page.route('https://*.supabase.co/**', async (route) => {
      const req = route.request(); const u = new URL(req.url());
      const json = (b, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
      if (u.pathname === '/auth/v1/signup') return json({ access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'u1' } });
      if (u.pathname === '/rest/v1/hero_saves' && req.method() === 'GET') return json([]);
      if (u.pathname === '/rest/v1/hero_saves') return route.fulfill({ status: 201, body: '' });
      if (u.pathname.endsWith('/world_boss_status')) return json({ id: 1, name: 'Old Vorhulm', title: 'the Glutton', hp: 312000, max_hp: 500000, omen: 'warded', fighters: 41, my_damage: 0, unclaimed: [] });
      return json([], 200);
    });
    await page.goto(`http://127.0.0.1:${files.address().port}/?hd2d=0${SEED ? `&seed=${SEED}` : ''}`);
    await page.waitForFunction(() => !!window.__ember);
    await page.waitForTimeout(800);
    return { page, ctx };
  };
  const tapIn = async (page) => {
    for (let k = 0; k < 3; k++) { await page.touchscreen.tap(195, 500); await page.waitForTimeout(500); }
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 20000 });
  };
  // 1. The opening, played by the game's bot.
  const { page, ctx } = await page0(null);
  await tapIn(page);
  const w0 = await page.evaluate(() => { const w = window.__ember.scene().world; return { seed: w.seed, first: w.firstDelve, cls: w.cls, route: w.route, worldBoss: w.worldBoss, omens: w.omens, packs: w.halls.packs.map((p) => p.foes.map((f) => f.kind).join('+')) }; });
  console.log('start:', JSON.stringify(w0));
  if (!w0.first || w0.cls !== 'emberwright' || w0.route.join() !== 'pack,wardens,brute,kilnMother' || w0.worldBoss || w0.omens.length) fail('not the opening route');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/1-move.png` });
  // Every coach line, however briefly it shows (the bot Quenches within a fraction of a second, between polls).
  await page.evaluate(() => {
    window.__coachSeen = [];
    // Lines that ran off the screen (the CP3 panel's clipped Roll and Quench lines), and the Quench pops shown.
    window.__coachOff = [];
    window.__pops = [];
    new MutationObserver(() => {
      const c = document.querySelector('#coach');
      if (c && !c.hidden && c.textContent && !window.__coachSeen.includes(c.textContent.trim())) window.__coachSeen.push(c.textContent.trim());
      if (c && !c.hidden && c.textContent) { const r = c.getBoundingClientRect(); if (r.left < 0 || r.right > innerWidth) window.__coachOff.push(`${c.dataset.kind}: ${Math.round(r.left)}..${Math.round(r.right)}`); }
      const pop = document.querySelector('#ipop');
      if (pop && !pop.hidden && !window.__pops.includes(pop.textContent)) window.__pops.push(pop.textContent);
    })
      .observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
  });
  // Batch 16 step 5c: a line naming Roll must show before the hounds' first bite (a swing winding up) or first hit. The
  // swing winds up 0.3 s, so this looks every animation frame (warp 3: about 2 game ticks a frame).
  await page.evaluate(() => {
    window.__bite = { rollAt: -1, rollLine: '', biteAt: -1, hurtAt: -1 };
    const vis = (sel) => { const e = document.querySelector(sel); return e && !e.hidden && getComputedStyle(e).display !== 'none' ? e.textContent.trim() : ''; };
    const look = () => {
      const w = window.__ember.scene()?.world;
      if (w && w.firstDelve) {
        const b = window.__bite;
        const ban = document.querySelector('#banner')?.classList.contains('show') ? `${vis('#bannerTitle')} | ${vis('#bannerSub')}` : '';
        for (const line of [vis('#coach'), ban]) if (b.rollAt < 0 && /\bRoll\b/.test(line)) { b.rollAt = w.time; b.rollLine = line; }
        if (b.biteAt < 0 && w.enemies.some((e) => e.alive && e.kind === 'cinderhound' && e.swingT > 0)) b.biteAt = w.time;
        if (b.hurtAt < 0 && Object.keys(w.player.hurtBy ?? {}).some((k) => /hound/i.test(k))) b.hurtAt = w.time;
        if (b.biteAt >= 0 && b.hurtAt >= 0) return;
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  const said = [];
  const shot = new Set();
  // Fight 1's turn (14 Dec): Combustion lights at half her health (with its freeze), and the bot wins fight 1.
  await playOut(page, said, shot, '');
  const lit = await page.evaluate(() => { const w = window.__ember.scene().world; return { at: Math.round(w.midFireAt), comb: w.unlocked(2), fire: !!window.__ember.hero().openingFire, losses: window.__ember.hero().openingLosses ?? 0 }; });
  console.log('fight 1 turn:', JSON.stringify(lit));
  if (lit.at < 0 || !lit.comb) fail('Combustion did not light mid-fight');
  if (!said.some((x) => x.k === 'banner' && /^Combustion is lit!/.test(x.v))) fail('no "Combustion is lit!" banner');
  for (const v of await page.evaluate(() => window.__coachSeen)) if (!said.some((x) => x.k === 'coach' && x.v === v)) { said.push({ k: 'coach', v, t: -1 }); console.log(`  (between polls) coach: ${v}`); }
  const end = await page.evaluate(() => { const s = window.__ember.scene().world.summary(); return { victory: s.victory, time: Math.round(s.time), floorSaves: s.floorSaves, firstDelve: s.firstDelve }; });
  await page.screenshot({ path: `${out}/3-end.png` });
  console.log('end:', JSON.stringify(end));
  if (!end.victory) fail('fight 1 was not won');
  // Each freeze once, in fight 1 (stored per browser once answered).
  console.log('holds:', holds.join(', '));
  if (holds.join() !== 'roll,quench,fire') fail(`expected one roll, one quench, then one fire hold in fight 1, got: ${holds.join(', ') || 'none'}`);
  if (!said.some((x) => /Your attack fires on its own\. Hounds bite up close: Roll away\.|Stand still to shoot\. If a hound gets close, Roll, then stand again\./.test(x.v))) fail('no R1 line');
  const bite = await page.evaluate(() => window.__bite);
  const f1 = (t) => (t < 0 ? 'never' : `t=${t.toFixed(2)}s`);
  console.log(`hounds: Roll line ${f1(bite.rollAt)} ("${bite.rollLine}"), first bite wind-up ${f1(bite.biteAt)}, first hound hit ${f1(bite.hurtAt)}`);
  const firstBite = [bite.biteAt, bite.hurtAt].filter((t) => t >= 0).sort((a, b) => a - b)[0] ?? -1;
  if (bite.rollAt < 0) fail('no line named Roll in the opening');
  else if (firstBite >= 0 && bite.rollAt > firstBite) fail(`the Roll line came after the hounds' first bite (${f1(bite.rollAt)} > ${f1(firstBite)})`);
  if (!said.some((x) => x.v === 'Red on the floor is a hit coming. Tap Roll or flick the stick to get out.')) fail('no roll line');
  // Batch 16 step 5a: the first draft's header says the run level and what it brings, over the Spark line.
  if (!said.some((x) => x.k === 'draft' && /^Run level \d+: a SparkSparks are power-ups for this delve\. Pick one\.$/.test(x.v))) fail('no draft line');
  // Batch 4 step 4: the first draft says to hold a card (lit). (The first cast line, which says what Heat is for, is gone
  // before a poll sees it: the bot casts on the tick it can. tests/opening-run.test.ts checks its words.)
  if (!said.some((x) => x.k === 'hint' && x.v === 'Hold a card to read more about it.')) fail('no lit "hold a card" line on the first draft');
  if (said.some((x) => /Old Vorhulm|World boss|Omen/.test(x.v))) fail('a world-boss or Omen line showed');
  const roll = said.find((x) => x.v === 'Red on the floor is a hit coming. Tap Roll or flick the stick to get out.');
  const r3 = said.find((x) => x.v.startsWith('Hollow Wardens'));
  const r5 = said.find((x) => x.v.startsWith('Cinder Brute'));
  if (roll && r3 && r5 && !(roll.t >= r3.t && roll.t <= r5.t)) fail('the roll line did not come in the slammer room');
  if (said.some((x) => /door guard|Pick your fights|hulking/.test(x.v))) fail('an old tip showed in the opening');
  // F opens at level 1 (#898): room 5 opens on its name, then the Quench line comes on the caster's first cast.
  const quench = said.find((x) => x.v === 'A blue bar is a cast. Tap Quench, the blue button, to splash water and stop it.');
  if (!quench) fail('no Quench line');
  else if (r5 && quench.t >= 0 && quench.t < r5.t) fail('the Quench line came before the caster room');
  if (said.some((x) => /step out of the ring/.test(x.v))) fail('the no-interrupt caster line showed');
  // PR 3: the short Kiln Mother's three lines, in her name, and no stage title.
  for (const line of ["A thief from Wick. I thought you'd all gone cold.", 'Mind the pots. I fired every one of them.', 'Take it, then. I can always make more than you can carry.']) {
    // A short portrait phone (height <= 700) shows one-line banners: her first sentence (small-phone recheck 13 Dec).
    const [vw, vh] = (process.env.VP || '390x844').split('x').map(Number);
    const want = vw <= 560 && vh <= 700 && vh > vw ? line.replace(/^(.*?[.!?])\s.*$/, '$1') : line;
    if (!said.some((x) => (x.k === 'banner' && x.v === `The Kiln Mother | ${want}`) || (x.k === 'queued' && x.v === `The Kiln Mother | ${line}`))) fail(`her line did not show: ${want}`);
  }
  if (said.some((x) => /Stage 2|Phase 2/.test(x.v))) fail('a stage title showed in the short Kiln Mother');
  const off = await page.evaluate(() => window.__coachOff);
  if (off.length) fail(`coach lines off the screen: ${[...new Set(off)].join(', ')}`);
  const pops = await page.evaluate(() => window.__pops);
  console.log('Quench pops:', JSON.stringify(pops));
  if (!pops.some((t) => /^Quenched!.+stopped\. Staggered: double damage$/.test(t))) fail('no Quenched! pop with the stagger on a Quenched caster');
  console.log('first Quench banner:', said.some((x) => x.v.startsWith('It fears water. Of course it does.')));

  // PR 4 Home: the end card, then the hub after it (Delve and the Forge only), then Delve again is Kiln tier 1.
  await page.waitForFunction(() => !document.querySelector('#end').hidden, null, { timeout: 20000 });
  await page.waitForTimeout(1500);
  const shown = (sel) => { const e = document.querySelector(sel); return !!e && e.offsetParent !== null && getComputedStyle(e).display !== 'none'; };
  const home = await page.evaluate((shownSrc) => {
    const shown = eval(shownSrc);
    const q = (s) => document.querySelector(s)?.textContent?.trim() ?? '';
    return {
      home: document.querySelector('#end').classList.contains('home'), title: q('#endTitle'), sub: q('#endSub'), embers: q('#endMastery .m-home'),
      tiles: q('#endMastery .m-tiles'), keeper: q('#endMastery .m-keeper'), items: document.querySelectorAll('#rewards .item').length,
      buttons: ['#menuBtn', '#lowerBtn', '#againBtn', '.eqUp'].filter(shown), hidden: ['#endXp', '#stats', '#endShape', '#endTalents', '#endBoss'].filter((s) => !shown(s)).length,
      purse: window.__ember.hero().embers,
    };
  }, `(${shown})`);
  await page.screenshot({ path: `${out}/5-home.png` });
  console.log('home card:', JSON.stringify(home));
  if (!home.home || home.title !== 'Victory') fail('the opening did not end on the Home card');
  const kept = await page.evaluate(() => ({ fire: !!window.__ember.hero().openingFire, losses: window.__ember.hero().openingLosses ?? 0 }));
  if (!kept.fire || kept.losses) fail(`the won fight 1 did not keep Combustion, or counted a loss: ${JSON.stringify(kept)}`);
  if (!/^You carried home \d+ embers?\. The Forge turns them into stronger gear\.$/.test(home.embers) || !home.embers.startsWith(`You carried home ${home.purse} ${home.purse === 1 ? 'ember' : 'embers'}.`)) fail('the embers line is wrong');
  if (!/Dodge rolls \d+/.test(home.tiles) || !/Blue casts stopped \d+/.test(home.tiles)) fail('Dodge rolls / Blue casts stopped missing');
  if (home.keeper !== 'Bring more.') fail('no "Bring more."');
  if (home.items !== 1) fail(`the opening gave ${home.items} items, not 1`);
  if (home.buttons.join() !== '#againBtn') fail(`buttons shown: ${home.buttons.join()}`);
  if (home.hidden !== 5) fail('the full end screen still shows');
  const againText = await page.evaluate(() => document.querySelector('#againBtn').textContent.trim());
  if (againText !== 'Back to Wick') fail(`the Home card's button reads "${againText}"`);
  // The Home card's button goes to the hub (no reload needed): Delve and the Forge only.
  await page.click('#lossflow .lf-go');
  await page.waitForTimeout(1500);
  // The class pick (Steve 23 Dec 2026): five rows, all on screen; one tap picks and the town shows.
  const pick = () => page.evaluate(() => {
    const r = document.querySelector('#classPick');
    const rows = [...r.querySelectorAll('[data-pick]')];
    return { up: !r.hidden, rows: rows.map((b) => b.dataset.pick), art: rows.filter((b) => b.querySelector('.cp-art canvas')).length,
      fits: r.scrollHeight <= r.clientHeight && r.scrollWidth <= r.clientWidth, cut: rows.filter((b) => b.scrollWidth > b.clientWidth || b.scrollHeight > b.clientHeight).length };
  });
  const asked = await pick();
  await page.screenshot({ path: `${out}/5b-pick.png` });
  console.log('class pick:', JSON.stringify(asked));
  if (!asked.up || asked.rows.length !== 5) fail('no class pick with five classes after the first win');
  if (!asked.fits || asked.cut) fail('the class pick does not fit the screen');
  await page.click('#classPick [data-pick="emberwright"]');
  await page.waitForTimeout(500);
  if ((await pick()).up || await page.evaluate(() => localStorage.getItem('horders.classPick.v1'))) fail('the class pick stays after a pick');
  const hub = await page.evaluate((shownSrc) => {
    const shown = eval(shownSrc);
    return { home1: document.querySelector('.hub').classList.contains('home1'), wake: !document.querySelector('#wake').hidden,
      shown: ['#startBtn', '#placePill', '#townCanvas', '#classes', '#tiers', '#worldBoss', '#coop', '#heroStrip', '#heroCard', '#tabbar'].filter(shown),
      plates: [...document.querySelectorAll('#townPlates [data-b]')].map((b) => b.dataset.b + ':' + (b.querySelector('.tb')?.textContent ?? '')),
      pill: document.querySelector('#placePill').textContent.trim(), say: document.querySelector('#townSay').hidden ? '' : document.querySelector('#townSay').textContent };
  }, `(${shown})`);
  await page.screenshot({ path: `${out}/6-hub.png` });
  // SAVE_OUT=<file> (batch 15 step 13d): keep this fresh save, just after the first win, for uxaudit's HOMEHERO.
  if (process.env.SAVE_OUT) fs.writeFileSync(process.env.SAVE_OUT, await page.evaluate(() => localStorage.getItem('horders.hero.v1')));
  if (!(await page.evaluate(() => document.querySelector('#end').hidden))) fail('the end screen still shows over the hub');
  console.log('hub after:', JSON.stringify(hub));
  // The town of Wick (docs/design/town.md): the home hub is the scene with only the Forge lit (its plate says Upgrade),
  // the Hearthkeeper's line, a place pill naming the Kiln Depths (nothing to choose yet) and Delve. No tab bar.
  if (!hub.home1 || hub.wake || hub.shown.join() !== '#startBtn,#placePill,#townCanvas') fail('the hub after the opening is not the town with Delve');
  if (hub.plates.join() !== 'forge:Upgrade') fail(`the home hub should show only the Forge plate with Upgrade, got ${hub.plates.join()}`);
  if (!/Kiln Depths/.test(hub.pill) || /▾/.test(hub.pill)) fail('the place pill should name the Kiln Depths with no arrow');
  if (!/Your win woke the Forge\./.test(hub.say)) fail('no Hearthkeeper line on the home hub');
  // Design ruling 30 Nov: a first Forge buy (Upgrade her item). The Forge plate opens the bags at that item's card.
  await page.click('#townPlates [data-b="forge"]');
  await page.waitForTimeout(500);
  const upBtn = await page.evaluate(() => { const b = document.querySelector('#sheet:not([hidden]) [data-u], #bag:not([hidden]) [data-u]'); return b ? { ok: !b.disabled, text: b.textContent.trim() } : null; });
  await page.screenshot({ path: `${out}/6b-forge.png` });
  console.log('forge upgrade:', JSON.stringify(upBtn));
  if (!upBtn || !upBtn.ok) fail('the Forge plate does not open an Upgrade the hero can afford');
  await page.evaluate(() => { document.querySelector('#sheet').hidden = true; document.querySelector('#bag').hidden = true; });
  await page.click('#startBtn');
  await page.waitForTimeout(1500);
  const d2 = await page.evaluate(() => { const w = window.__ember.scene().world; return { first: w.firstDelve, tier: w.tier, dungeon: w.dungeonId, relics: w.relicsOn }; });
  console.log('delve 2:', JSON.stringify(d2));
  if (d2.first || d2.tier !== 1 || d2.dungeon !== 'kiln') fail('Delve again did not start a normal Kiln tier 1 run');
  await ctx.close();

  // 2. Quitting mid-opening: back to the wake screen, and no run counted.
  const { page: p2 } = await page0(null);
  await tapIn(p2);
  await p2.waitForTimeout(1500);
  await p2.click('#pauseBtn');
  await p2.waitForTimeout(300);
  await p2.click('#quitBtn');
  await p2.waitForTimeout(600);
  const q = await p2.evaluate(() => ({ wake: !document.querySelector('#wake').hidden, runs: JSON.parse(localStorage.getItem('horders.hero.v1') || '{}').runs ?? 0 }));
  await p2.screenshot({ path: `${out}/4-quit-wake.png` });
  console.log('quit mid-opening:', JSON.stringify(q));
  if (!q.wake || q.runs !== 0) fail('quitting the opening did not bring the wake screen back with no run');
  await tapIn(p2);
  const again = await p2.evaluate(() => { const w = window.__ember.scene().world; return { first: w.firstDelve, route: w.route.join() }; });
  console.log('replayed:', JSON.stringify(again));
  if (!again.first) fail('the replay was not the opening');

  // 3. Clarity pass 4 (kid + casual panel, 12 Dec): after a lost opening, quitting the rematch (or reopening the app)
  // shows a retry card with one button to her door, not the intro's "Tap to wake" lines.
  const lostSave = await p2.evaluate(() => { const h = JSON.parse(JSON.stringify(window.__ember.hero())); h.openingLosses = 1; h.openingFire = true; return h; });
  const { page: p3 } = await page0(lostSave);
  await p3.waitForTimeout(1200);
  const rc = await p3.evaluate(() => { const r = document.querySelector('#wake .wake-retry'); return { wake: !document.querySelector('#wake').hidden, shown: !!r && !r.hidden, text: r?.textContent ?? '', intro: getComputedStyle(document.querySelector('#wake .wake-title')).display !== 'none' }; });
  await p3.screenshot({ path: `${out}/5-retry-card.png` });
  console.log('lost opening, reopened:', JSON.stringify(rc));
  if (!rc.wake || !rc.shown || rc.intro || !/Back to her door/.test(rc.text) || !/Combustion/.test(rc.text)) fail('a lost opening did not open on the retry card');
  await p3.click('#wake .wr-btn');
  await p3.waitForFunction(() => window.__ember.scene()?.world?.state === 'running', null, { timeout: 60000 }).catch(() => {});
  const rm = await p3.evaluate(() => { const w = window.__ember.scene()?.world; return { first: !!w?.firstDelve, rematch: w?.rematch ?? 0 }; });
  console.log('retry card started:', JSON.stringify(rm));
  if (!rm.first || !rm.rematch) fail('the retry card did not start the rematch');
  await p3.waitForTimeout(1500);
  // The rematch opens on her door's draft: take the first card so the pause button can be reached.
  for (let k = 0; k < 6; k++) {
    const st = await p3.evaluate(() => window.__ember.scene().world.state);
    if (st !== 'draft') break;
    await p3.evaluate(() => window.__ember.scene().world.choose(0));
    await p3.waitForTimeout(400);
  }
  await p3.click('#pauseBtn');
  await p3.waitForTimeout(300);
  const ph = await p3.evaluate(() => document.querySelector('#pauseAbilities').textContent);
  if (/\([QERF]\)/.test(ph) || /Hold an ability/.test(ph)) fail(`pause help on touch names keys or hides behind a hold: ${ph}`);
  await p3.screenshot({ path: `${out}/6-pause-touch.png` });
  await p3.click('#quitBtn');
  await p3.waitForTimeout(600);
  const q3 = await p3.evaluate(() => { const r = document.querySelector('#wake .wake-retry'); return { wake: !document.querySelector('#wake').hidden, card: !!r && !r.hidden }; });
  await p3.screenshot({ path: `${out}/7-quit-rematch.png` });
  console.log('quit the rematch:', JSON.stringify(q3));
  if (!q3.wake || !q3.card) fail('quitting the rematch did not land on the retry card');
  await browser.close();
  files.close();
  console.log(process.exitCode ? 'FAILED' : 'ALL PASS');
})();
