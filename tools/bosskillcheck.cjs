// Boss-kill soak (top ten step 7, "never lose a run"): in the real 3D build at phone size (390x844), the game bot
// (?god=1, so it can't lose) plays each launch place to its boss and kills it, 3 seeds each. The kill moment (loot,
// Blueprint sting, end screen, save) is where other phone games crash, so the check fails on:
//   - any page error or console error, from load to 3 s after the end screen;
//   - a frame over 250 ms from the boss's last 15% of health to 3 s after the end screen (the kill window);
//   - a run that doesn't end in a win, or a hero that isn't banked (runs +1) and saved.
// The trip to the boss runs at high warp (frames there aren't judged: warp packs many ticks into one frame).
//
//   npm run build && node tools/bosskillcheck.cjs              every launch place, seeds 1-3
//   PLACES=kiln,foundry SEEDS=1 node tools/bosskillcheck.cjs   a slice (CI runs one place per job)
//   FRAME_MS=250 sets the frame limit; OUT=dir saves a shot of each end screen.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

/** The six launch places at their unlock tiers, each with a hero from tools/heroes/matrix (as tools/matrix.ts uses). */
const ALL = [
  { place: 'kiln', tier: 1, hero: 'emberwright/hero-t4' },
  { place: 'foundry', tier: 4, hero: 'bulwark/hero-t4' },
  { place: 'hammerdeep', tier: 4, hero: 'lumen/hero-t4', bots: true },
  { place: 'glarewell', tier: 7, hero: 'duskblade/hero-t6' },
  { place: 'coldmarrow', tier: 10, hero: 'slagbinder/hero-t10' },
  { place: 'wrackline', tier: 13, hero: 'emberwright/hero-t13' },
];
const want = (process.env.PLACES || '').split(',').filter(Boolean);
const places = want.length ? ALL.filter((p) => want.includes(p.place)) : ALL;
const seeds = (process.env.SEEDS || '1,2,3').split(',').map(Number);
const FRAME_MS = Number(process.env.FRAME_MS || 250);
const out = process.env.OUT ? path.resolve(process.env.OUT) : '';
if (out) fs.mkdirSync(out, { recursive: true });

const dist = path.resolve('dist');
const files = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);

let failed = 0;
const fail = (m) => { console.log('FAIL ' + m); failed++; };

/** A fake Supabase that answers like an empty project, so the save and world-boss calls go through without a network. */
async function fakeCloud(page) {
  await page.route('https://*.supabase.co/**', async (route) => {
    const req = route.request(); const u = new URL(req.url());
    const json = (b, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.pathname === '/auth/v1/signup') return json({ access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'u1' } });
    if (u.pathname === '/rest/v1/hero_saves' && req.method() === 'GET') return json([]);
    if (u.pathname === '/rest/v1/hero_saves') return route.fulfill({ status: 201, body: '' });
    if (u.pathname.endsWith('/world_boss_status')) return json({ id: 1, name: 'Old Vorhulm', title: 'the Glutton', hp: 312000, max_hp: 500000, omen: 'warded', fighters: 41, my_damage: 0, unclaimed: [] });
    return json([], 200);
  });
}

async function one(browser, p, seed) {
  const tag = `${p.place} t${p.tier} seed ${seed}`;
  const hero = fs.readFileSync(path.resolve(`tools/heroes/matrix/${p.hero}.json`), 'utf8');
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await fakeCloud(page);
  const t0 = Date.now();
  try {
    await page.goto(`http://127.0.0.1:${files.address().port}/?god=1&seed=${seed}`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 30000 });
    await page.waitForTimeout(500);
    const before = await page.evaluate(([place, tier, bots]) => {
      const h = window.__ember.hub(); h.dungeon = place; h.tier = tier; if (bots) h.fillBots = true; h.render();
      return window.__ember.hero().runs;
    }, [p.place, p.tier, !!p.bots]);
    await page.click('#startBtn');
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0 && window.__ember.look3d(), null, { timeout: 90000 });
    // To the boss: the bot plays at high warp and takes its own Spark picks.
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 12; });
    await page.waitForFunction(() => { const w = window.__ember.scene().world; return w.bossSpawned || w.state === 'ended'; }, null, { timeout: 600000, polling: 250 });
    // The fight at a lower warp; the frame watch starts once the boss is at 15% (rAF deltas, in the page).
    await page.evaluate((limit) => {
      const s = window.__ember.scene(); s.warp = 3;
      const m = { on: false, max: 0, over: [], frames: 0, ended: 0 };
      window.__killWatch = m;
      let last = performance.now();
      const tick = (now) => {
        const w = window.__ember.scene()?.world;
        const b = w && w.bossIndex >= 0 ? w.enemies[w.bossIndex] : null;
        if (!m.on && w && (w.state === 'ended' || (b && b.hp <= 0.15 * b.maxHp))) { m.on = true; s.warp = 1; last = now; }
        if (m.on) {
          const d = now - last; m.frames++;
          if (d > m.max) m.max = d;
          if (d > limit) m.over.push(Math.round(d));
          if (!m.ended && !document.getElementById('end').hidden) m.ended = now;
        }
        last = now;
        if (!m.ended || now - m.ended < 3000) requestAnimationFrame(tick); else m.done = true;
      };
      requestAnimationFrame(tick);
    }, FRAME_MS);
    await page.waitForFunction(() => window.__killWatch.done, null, { timeout: 600000, polling: 500 });
    const r = await page.evaluate(() => {
      const w = window.__ember.scene().world;
      return { won: w.summary().victory, time: Math.round(w.time), runs: window.__ember.hero().runs, saved: JSON.parse(localStorage.getItem('horders.hero.v1') || '{}').runs, watch: window.__killWatch, resume: localStorage.getItem('horders.resume.v1') };
    });
    if (out) await page.screenshot({ path: `${out}/${p.place}-s${seed}-end.jpg`, quality: 70 });
    const w = r.watch;
    console.log(`${tag}: ${r.won ? 'won' : 'NOT WON'} in ${r.time} s game, ${Math.round((Date.now() - t0) / 1000)} s wall; kill window ${w.frames} frames, worst ${Math.round(w.max)} ms; runs ${before} -> ${r.runs} (saved ${r.saved})`);
    if (!r.won) fail(`${tag}: the boss wasn't killed`);
    if (w.over.length) fail(`${tag}: ${w.over.length} frame(s) over ${FRAME_MS} ms in the kill window: ${w.over.join(', ')}`);
    if (r.runs !== before + 1 || r.saved !== r.runs) fail(`${tag}: the run wasn't banked and saved (runs ${before} -> ${r.runs}, saved ${r.saved})`);
    if (r.resume) fail(`${tag}: a resume save is left after the run ended`);
  } catch (e) {
    fail(`${tag}: ${e.message.split('\n')[0]}`);
  }
  if (errs.length) fail(`${tag}: ${errs.length} error(s): ${errs.slice(0, 5).join(' || ')}`);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const p of places) for (const s of seeds) await one(browser, p, s);
  await browser.close();
  files.close();
  console.log(failed ? `${failed} FAILED` : 'ALL PASS');
  process.exit(failed ? 1 : 0);
})();
