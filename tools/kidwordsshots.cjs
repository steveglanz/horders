// Batch 8 step 5 (kid words, pass 2) shots and checks, 3D at 320x568 and 390x844 (deviceScaleFactor 2).
// A saved hero (tools/heroes/matrix) delves the Kiln at tier 1 with the autopilot. It checks and shoots:
//   guard    the gold chevron (#hallsGuard) over the door guard (rooms wake as you step in, so mostly in its fight);
//   guardgone once the guard is cleared the chevron is gone and the HUD says "The boss door is open";
//   bossnext the boss frame shows one line: "Next at N%: <move>" with no phase line;
//   bossclock in the Boil-over countdown's last 30 s only "Hits harder in N s" shows (no "Next at");
//   home     the first win's Home card with a new Spark: one line plus "More", then opened.
// The delve-1 action bar (2x2 from the start) and the opening are checked by tools/openingcheck.cjs.
// Usage: npx vite build && node tools/kidwordsshots.cjs [outDir]   (HERO=emberwright/hero-t4 SEED=4 VPS=320x568,390x844; SEAL=1 plays with ?seal=1)
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');

const out = path.resolve(process.argv[2] || '/tmp/kid-words-2');
fs.mkdirSync(out, { recursive: true });
const HERO = process.env.HERO || 'emberwright/hero-t4';
const SEED = Number(process.env.SEED || 4);
const VPS = (process.env.VPS || '320x568,390x844').split(',').map((v) => v.split('x').map(Number));
const dist = path.resolve('dist');
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);

let bad = 0;
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; return c; };

async function run(browser, vw, vh) {
  const tag = `${vw}x${vh}`;
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const hero = fs.readFileSync(path.resolve(`tools/heroes/matrix/${HERO}.json`), 'utf8');
  await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=${SEED}${process.env.SEAL === '1' ? '&seal=1' : ''}`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(500);
  await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 1; h.render(); document.getElementById('startBtn').click(); });
  await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running', null, { timeout: 90000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 2; });
  const hudState = () => page.evaluate(() => {
    const w = window.__ember.scene().world; const g = w.halls?.packs.find((p) => p.guard);
    const shown = (id) => { const e = document.getElementById(id); return !!e && !e.hidden && e.getBoundingClientRect().width >= 0 && getComputedStyle(e).display !== 'none'; };
    return { t: w.time, phase: w.phase, state: w.state, guard: g?.state, next: document.getElementById('next').textContent, mark: shown('hallsGuard'),
      target: shown('target'), tPhase: document.getElementById('tPhase').textContent, tNext: shown('tNext') ? document.getElementById('tNext').textContent : '' };
  });
  // Wait in game seconds and stop only when the run has ended. The old loop gave up on any state but 'running', so a
  // poll that landed in a Spark draft (autoPick closes it within a frame or two; one opens at ~78 game s on seed 4,
  // just before the guard's room) failed the guard check though the hero was still walking there (batch 11 step 1).
  // Game seconds, not wall time, because this container draws the 3D view on SwiftShader and runs slow under load;
  // a long wall cap still stops a hung page.
  const until = async (pred, gameSec, label) => {
    const w0 = Date.now(); const s0 = await hudState();
    while (Date.now() - w0 < 20 * 60000) {
      const s = await hudState(); if (pred(s)) return s;
      if (s.state === 'ended' || s.t - s0.t > gameSec) break;
      await page.waitForTimeout(80);
    }
    const s = await hudState();
    console.log(`(${tag}) timed out waiting for ${label} after ${Math.round(s.t - s0.t)} game s, ${Math.round((Date.now() - w0) / 1000)} wall s:`, JSON.stringify(s));
    return null;
  };
  // 1. The guard mark: the guard on screen, asleep or in its fight (its room is the last before the boss door).
  const g = await until((s) => s.mark, 300, 'the guard mark');
  if (ok(!!g && g.guard !== 'cleared', `(${tag}) gold chevron over the door guard (guard ${g?.guard}, phase ${g?.phase})`)) {
    await page.evaluate(() => { window.__ember.scene().warp = 0; });
    await page.screenshot({ path: `${out}/${tag}-guard.png` });
    await page.evaluate(() => { window.__ember.scene().warp = 2; });
  }
  // A shown mark is never up in a fight, and goes once the guard is cleared.
  const gone = await until((s) => s.guard === 'cleared' && s.phase !== 'fight', 300, 'the guard cleared');
  if (gone) {
    await page.waitForTimeout(300);
    const s = await hudState();
    ok(!s.mark && s.next === 'The boss door is open', `(${tag}) guard cleared: no chevron (${s.mark}), HUD "${s.next}"`);
    await page.screenshot({ path: `${out}/${tag}-guard-gone.png` });
  }
  // 2. The boss frame, one line at a time.
  const n = await until((s) => s.target && s.tNext.startsWith('Next at'), 300, 'the boss frame with Next at');
  if (ok(!!n && !/Phase \d/.test(n.tPhase), `(${tag}) boss frame: "${n?.tNext}" with phase slot "${n?.tPhase}" (no "Phase N of M")`)) {
    await page.evaluate(() => { window.__ember.scene().warp = 0; });
    await page.screenshot({ path: `${out}/${tag}-boss-next.png` });
    // Jump her clock into its last 30 s (as if the fight ran long) to see the countdown take the line.
    await page.evaluate(() => {
      const w = window.__ember.scene().world; const e = w.enemies.find((q) => q.def.rank === 'boss' && q.hp > 0);
      const after = w.boilAfter(e.kind); if (after !== undefined) e.spawnedAt = w.time - after + 20;
      window.__ember.scene().warp = 0.2;
    });
    const c = await until((s) => /Hits harder in/.test(s.tPhase), 10, 'the Boil-over clock');
    if (ok(!!c && !c.tNext, `(${tag}) Boil-over clock: "${c?.tPhase}" alone (Next line shown: "${c?.tNext}")`)) {
      await page.evaluate(() => { window.__ember.scene().warp = 0; });
      await page.screenshot({ path: `${out}/${tag}-boss-clock.png` });
    }
  }
  // 3. The first win's Home card with a new Spark (the opening's card, drawn with this run's hero).
  await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 2; for (const e of s.world.enemies) if (e.def.rank === 'boss') e.hp = 1; });
  // Game seconds, not a 120 s wall wait: a 2-core CI runner on SwiftShader can take longer than that to land one hit.
  await until((s) => s.state === 'ended', 120, 'the boss to fall');
  await page.waitForSelector('#end:not([hidden])', { timeout: 120000 });
  await page.evaluate(() => {
    const s = window.__ember.scene(); const w = s.world;
    s.hud.homeCard({ firstDelve: true, victory: true, player: w.player }, { embersGained: 45, blueprint: 'cinderTide' });
  });
  await page.waitForTimeout(300);
  const home = await page.evaluate(() => { const d = document.querySelector('#endMastery .m-bp'); return d ? { head: d.querySelector('summary').textContent, open: d.open, h: Math.round(d.getBoundingClientRect().height) } : null; });
  ok(!!home && /^New Spark: Cinder Tide/.test(home.head) && !home.open, `(${tag}) Home card Spark line: "${home?.head}" ${home?.h} px tall, closed`);
  await page.screenshot({ path: `${out}/${tag}-home.png` });
  await page.evaluate(() => { document.querySelector('#endMastery .m-bp summary').click(); });
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${tag}-home-more.png` });
  ok(!errs.length, `(${tag}) no page errors ${errs.length ? JSON.stringify(errs.slice(0, 2)) : ''}`);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try { for (const [w, h] of VPS) await run(browser, w, h); } finally { await browser.close(); srv.close(); }
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
