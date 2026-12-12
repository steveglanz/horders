// Boss-kill soak (top ten step 7, "never lose a run", part 2). In the real build, 3D look, at a 390x844 phone, every
// launch boss is killed through the real delve flow (hub -> Delve -> boss -> end screen -> save), 3 seeds each.
// Fails on any page error or console error, on a long frame around the kill, or when the run doesn't end in a win with
// the end screen shown, the run banked once and no resume save left behind. A long frame is one over 250 ms AND over
// twice the run's median frame: on a phone (~16 ms frames) the 250 ms rule is the one that bites; CI draws the 3D look
// in software at ~150 ms a frame, where a flat 250 ms would flag ordinary frames, so there a frame fails from ~300 ms.
// DRG: Survivor's worst reviews are a crash right as the final boss dies; the kill moment (loot, Blueprint sting, end
// screen, save) is what this watches.
//
// node tools/bosskillsoak.cjs [outDir]   (after npm run build)
//   PLACES=kiln,foundry,...   (default: the six launch places)   SEEDS=1,2,3   LONG=250 (ms)   WALK=1 plays the rooms too
// The hero is tools/heroes/matrix/emberwright/hero-t13.json (every place open), invulnerable (?god=1) so every run
// reaches the kill; the Hammerdeep takes Fill with bots (on by default for a hero alone). By default the rooms are
// skipped at warp: the delve starts, its rooms count as cleared and the party walks in through the boss door (the
// same step Boss Rush takes, World.hallsEnterBoss). The boss fight runs at warp 3 until the boss is under 50% health,
// then at normal speed through the kill, the end screen and 4 s after; frames are measured in that normal-speed span.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots/bosskill');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve('dist');
const hero = fs.readFileSync(path.resolve(process.env.HERO || 'tools/heroes/matrix/emberwright/hero-t13.json'), 'utf8');
// Each launch place at its unlock tier (the Kiln at 3, where its first-clear Treasure drops).
const ALL = { kiln: 3, foundry: 4, hammerdeep: 4, glarewell: 7, coldmarrow: 10, wrackline: 13 };
const places = (process.env.PLACES || Object.keys(ALL).join(',')).split(',').map((p) => p.trim()).filter(Boolean);
const seeds = (process.env.SEEDS || '1,2,3').split(',').map(Number);
const LONG = Number(process.env.LONG || 250);
const walk = process.env.WALK === '1';
const files = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);
const rows = [];
let failed = 0;

async function one(browser, place, seed) {
  const tag = `${place}-s${seed}`;
  const errs = [];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
  // A fake backend (as tools/resumecheck.cjs): sign-up, hero save and the world boss answer; everything else is empty.
  await ctx.route('https://*.supabase.co/**', async (route) => {
    const req = route.request(); const u = new URL(req.url());
    const json = (b, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.pathname === '/auth/v1/signup') return json({ access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'u1' } });
    if (u.pathname === '/rest/v1/hero_saves' && req.method() === 'GET') return json([]);
    if (u.pathname === '/rest/v1/hero_saves') return route.fulfill({ status: 201, body: '' });
    if (u.pathname.endsWith('/world_boss_status')) return json({ id: 1, name: 'Old Vorhulm', title: 'the Glutton', hp: 312000, max_hp: 500000, omen: 'warded', fighters: 41, my_damage: 0, unclaimed: [] });
    return json([], 200);
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  const row = { tag, boss: '', fight: 0, frames: 0, worst: 0, long: 0, end: '', ok: false };
  try {
    await page.goto(`http://127.0.0.1:${files.address().port}/?seed=${seed}&god=1`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 30000 });
    await page.waitForTimeout(800);
    const runs0 = await page.evaluate(({ place, tier }) => {
      const hub = window.__ember.hub();
      hub.dungeon = place; hub.tier = tier;
      return window.__ember.hero().runs ?? 0;
    }, { place, tier: ALL[place] });
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0 && document.querySelector('#hd2dLoad').hidden, null, { timeout: 60000 });
    const got = await page.evaluate(() => { const w = window.__ember.scene().world; return { d: w.dungeonId, t: w.tier, n: w.heroes.length, look3d: window.__ember.look3d() }; });
    if (got.d !== place || got.t !== ALL[place]) throw new Error(`delve started in ${got.d} t${got.t}, not ${place} t${ALL[place]}`);
    if (!got.look3d) throw new Error('the 3D look did not come up');
    await page.evaluate((walk) => {
      const s = window.__ember.scene(); const w = s.world;
      s.autopilot = true; s.autoPick = true;
      if (walk) { s.warp = 8; return; }
      for (const pk of w.halls.packs) pk.state = 'cleared';
      w.hallsEnterBoss();
      s.warp = 3;
    }, walk);
    // Fast until the boss is up and under 50% health (a walked delve needs longer to reach it).
    await page.waitForFunction(() => {
      const s = window.__ember.scene(); const w = s.world;
      if (w.state === 'ended') return true;
      const b = w.bossSpawned && w.bossIndex >= 0 ? w.enemies[w.bossIndex] : null;
      if (!b) return false;
      if (s.warp > 3) s.warp = 3;
      if (b.hp / b.maxHp >= 0.5) return false;
      s.warp = 1;
      return true;
    }, null, { timeout: walk ? 900000 : 400000, polling: 'raf' });
    // From here at normal speed: every frame gap is recorded until 4 s after the end screen shows.
    const t0 = await page.evaluate(() => {
      const s = window.__ember.scene(); const w = s.world;
      s.warp = 1;
      const b = w.enemies[w.bossIndex];
      window.__soak = { gaps: [], last: performance.now(), stop: false, where: [], boss: b ? b.kind : '', alive: !!b && b.alive && w.state !== 'ended' };
      // Each frame gap, and where it fell: before the kill, after it (w.state ended) or once the end screen showed.
      const loop = (t) => {
        const z = window.__soak; if (z.stop) return;
        const g = t - z.last; z.gaps.push(g); z.last = t;
        if (g > 250) { const w2 = window.__ember.scene()?.world; z.where.push(`${Math.round(g)} ms ${!document.querySelector('#end').hidden ? 'end screen' : w2?.state === 'ended' ? 'after the kill' : 'fight'} t${(w2?.time ?? 0).toFixed(1)}`); }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
      return w.time;
    });
    await page.waitForFunction(() => !document.querySelector('#end').hidden, null, { timeout: 240000, polling: 250 });
    await page.waitForTimeout(4000);
    const r = await page.evaluate(() => {
      const z = window.__soak; z.stop = true;
      const w = window.__ember.scene()?.world;
      return { where: z.where, gaps: z.gaps.slice(2), boss: z.boss, alive: z.alive, time: w?.time ?? 0, victory: !!w?.victory, state: w?.state,
        head: document.querySelector('#end h2, #endTitle')?.textContent?.trim(), runs: window.__ember.hero().runs ?? 0,
        save: localStorage.getItem('horders.resume.v1') };
    });
    await page.screenshot({ path: `${out}/${tag}-end.jpg`, quality: 70 });
    row.boss = r.boss; row.fight = Math.round(r.time - t0); row.frames = r.gaps.length;
    const sorted = [...r.gaps].sort((a, b) => a - b);
    row.median = Math.round(sorted[sorted.length >> 1] ?? 0);
    const limit = Math.max(LONG, 2 * row.median);
    row.worst = Math.round(Math.max(0, ...r.gaps)); row.long = r.gaps.filter((g) => g > limit).length; row.end = r.head || '';
    if (!r.alive) errs.push('the boss was already dead when normal speed began: the kill was not watched');
    if (!r.victory) errs.push(`the run did not end in a win (state ${r.state})`);
    if (r.runs !== runs0 + 1) errs.push(`runs ${runs0} -> ${r.runs}: the run was not banked once`);
    if (r.save) errs.push('a resume save was left after the end screen');
    if (r.where.length) console.log(`     frames over 250 ms: ${r.where.join(', ')}`);
    if (row.long) errs.push(`${row.long} frame(s) over ${Math.round(limit)} ms (worst ${row.worst} ms, median ${row.median} ms)`);
  } catch (e) {
    errs.push('stuck: ' + String(e.message || e).split('\n')[0]);
    await page.screenshot({ path: `${out}/${tag}-stuck.jpg`, quality: 70 }).catch(() => {});
  }
  row.ok = errs.length === 0;
  if (!row.ok) failed++;
  rows.push(row);
  console.log(`${row.ok ? 'ok  ' : 'FAIL'} ${tag} ${row.boss} killed, ${row.fight} s to the kill, ${row.frames} frames at normal speed (median ${row.median} ms), worst ${row.worst} ms, end "${row.end}"`);
  for (const e of errs) console.log('     ' + e);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const place of places) {
    if (!(place in ALL)) { console.log(`FAIL unknown place ${place}`); failed++; continue; }
    for (const seed of seeds) await one(browser, place, seed);
  }
  await browser.close();
  files.close();
  if (process.env.SUMMARY) {
    const md = ['| Run | Boss | Frames | Median frame | Worst frame | Result |', '|---|---|---|---|---|---|',
      ...rows.map((r) => `| ${r.tag} | ${r.boss} | ${r.frames} | ${r.median} ms | ${r.worst} ms | ${r.ok ? 'ok' : 'FAIL'} |`)].join('\n');
    fs.appendFileSync(process.env.SUMMARY, `### Boss-kill soak\n\n${md}\n\n`);
  }
  console.log(failed ? `${failed} FAILED` : 'ALL PASS');
  process.exitCode = failed ? 1 : 0;
})();
