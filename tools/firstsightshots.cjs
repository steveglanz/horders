// Batch 14 fix 7f (all-8 panel, 18 Dec: 6 testers met words with no line): shoots each word's first-sight line, at 320x568
// and on an iPhone 15 Pro Max (2D), and checks it shows once and fits the screen.
//   In a fight (the coach, client/coach.ts WORD_LINES): the resource bar, "Stops cast", the Omen chips, Shielded, Planted.
//   Off it (sim/content/help.ts FIRST_SIGHT): Tier on the Delve sheet, Spark on a first draft outside the opening, iLvl on
//   the first loot rows, the Forge's buttons on the first item opened.
// Usage: npm run build && node tools/firstsightshots.cjs <outDir>
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots/firstsight');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve('dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png', '.css': 'text/css' };
const srv = http.createServer((q, r) => {
  const f = path.join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
let bad = 0;
const check = (what, ok) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) bad++; };
const VIEWS = {
  p320: { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  pro: { ...devices['iPhone 15 Pro Max'] },
};
const WORDS = ['heat', 'stopsCast', 'omens', 'shielded', 'planted'];

/** The coach line: shown, its text, and whether it sits whole on screen. */
const coachNow = (page) => page.evaluate(() => {
  const c = document.getElementById('coach');
  if (!c || c.hidden) return null;
  const r = c.getBoundingClientRect();
  return { t: c.textContent, whole: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 };
});

async function run(browser, tag) {
  const ctx = await browser.newContext(VIEWS[tag]);
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const url = `http://127.0.0.1:${srv.address().port}/?seed=7&god=1&hd2d=0&tips=1`;
  await page.goto(url);
  await page.waitForFunction(() => !!window.__ember?.hero(), null, { timeout: 60000 });
  await page.waitForTimeout(600);
  // A hero past the opening that has seen none of these words (tipsSeen empty), on tier 1 of 3 so the Tier line shows.
  await page.evaluate(() => {
    const h = window.__ember.hero(); h.runs = Math.max(h.runs, 5); h.wins = Math.max(h.wins ?? 0, 3); h.maxTier = 3; h.level = Math.max(h.level, 6); h.tipsSeen = [];
    localStorage.setItem('horders.hero.v1', JSON.stringify(h));
  });
  await page.goto(url);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(900);

  // Tier: the Delve sheet's Difficulty row.
  await page.evaluate(() => document.getElementById('placePill')?.click());
  await page.waitForTimeout(500);
  const tier = await page.evaluate(() => [...document.querySelectorAll('#tiers .hint')].map((e) => e.textContent).find((t) => /^Tier is how hard/.test(t)) ?? '');
  console.log(`(${tag}) tier: ${tier}`);
  check(`(${tag}) Delve sheet says what a tier is`, !!tier);
  await page.evaluate(() => { const e = [...document.querySelectorAll('#tiers .hint')].find((x) => /^Tier is how hard/.test(x.textContent)); e?.scrollIntoView({ block: 'center' }); });
  await page.screenshot({ path: `${out}/${tag}-tier.png` });

  // A fight: Kiln tier 3 (one Omen), invulnerable, the bot playing.
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 30000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.scene.restart({ opts: { seed: 7, cls: 'emberwright', dungeon: 'kiln', tier: 3, invulnerable: true }, hud: s.hud, onEnd: s.onEnd ?? (() => {}) }); });
  await page.waitForTimeout(600);
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = false; s.warp = 2; });

  // Spark: the first draft outside the opening says what a Spark is, once.
  await page.waitForFunction(() => !document.getElementById('draft').hidden, null, { timeout: 120000, polling: 50 });
  await page.waitForTimeout(300);
  const hint = await page.evaluate(() => document.getElementById('draftHint').textContent);
  console.log(`(${tag}) draft: ${hint}`);
  check(`(${tag}) first draft says what a Spark is`, /^Sparks are power-ups/.test(hint));
  await page.screenshot({ path: `${out}/${tag}-spark.png` });
  await page.evaluate(() => { const s = window.__ember.scene(); s.world.choose(0); s.hud.hideDraft(); s.autoPick = true; });

  // Each fight word: the coach keeps every other line as said, so only this one can come; then its moment is made.
  for (const id of WORDS) {
    await page.evaluate((id) => {
      const s = window.__ember.scene(); const c = s.hud.coach; const w = s.world;
      c.seenTips = new Set(['red', 'gold', 'nokick', 'plant', 'plant2', 'plant3', 'parry', ...['heat', 'stopsCast', 'omens', 'shielded', 'planted'].filter((k) => k !== id)]);
      c.tip = ''; c.tipUntil = 0;
      if (id === 'heat') w.player.heat = Math.max(w.player.heat, 42);
      if (id === 'shielded') w.player.shieldT = 3;
      if (id === 'planted') { w.setCount = () => 3; w.player.planted = true; }
      if (id === 'stopsCast') { const e = w.enemies.find((x) => x.alive); if (e) { e.castId = e.castId || 'groundPound'; e.interruptible = true; e.castT = 3; e.castMax = 3; } }
    }, id);
    let line = null;
    for (let k = 0; k < 150 && !line; k++) {
      await page.waitForTimeout(100);
      await page.evaluate((id) => { const w = window.__ember.scene().world; if (id === 'shielded') w.player.shieldT = 3; if (id === 'planted') w.player.planted = true;
        // Between rooms there may be no foe: keep making the cast until one stands.
        if (id === 'stopsCast') { const e = w.enemies.find((x) => x.alive); if (e) { e.castId = e.castId || 'groundPound'; e.interruptible = true; e.castT = 3; e.castMax = 3; } } }, id);
      const c = await coachNow(page);
      if (c && page.evaluate && (await page.evaluate((id) => window.__ember.scene().hud.coach.tip === id, id))) line = c;
    }
    console.log(`(${tag}) ${id}: ${line ? line.t : '(none)'}`);
    check(`(${tag}) ${id} line shows, whole on screen`, !!line && line.whole);
    // Still there, still whole, a second on (an anchored tip once grew off the top of the screen).
    await page.waitForTimeout(1000);
    const later = await coachNow(page);
    check(`(${tag}) ${id} line holds a second, whole`, !!later && later.whole && later.t === line?.t);
    await page.screenshot({ path: `${out}/${tag}-${id}.png` });
    const once = await page.evaluate((id) => window.__ember.scene().hud.coach.seenTips.has(id), id);
    check(`(${tag}) ${id} kept as said`, once);
    if (id === 'planted') await page.evaluate(() => { delete window.__ember.scene().world.setCount; });
  }

  // iLvl: win the run (foes to 1 hp), and the end screen's first loot rows say what iLvl is.
  await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 4; });
  await page.waitForFunction(() => {
    const w = window.__ember.scene().world;
    if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
    for (const e of w.enemies) if (e.alive) e.hp = Math.min(e.hp, 1);
    return !document.querySelector('#end').hidden;
  }, null, { timeout: 240000, polling: 200 });
  await page.waitForTimeout(1500);
  const loot = await page.evaluate(() => { const e = document.querySelector('#rewards .firstSight'); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { t: e.textContent, whole: r.left >= 0 && r.right <= innerWidth + 1 }; });
  console.log(`(${tag}) ilvl: ${loot ? loot.t : '(none)'}`);
  check(`(${tag}) first loot says what iLvl is`, !!loot && loot.whole && /^iLvl is item level/.test(loot.t));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${tag}-ilvl.png` });
  check(`(${tag}) ilvl kept as said`, await page.evaluate(() => window.__ember.hero().tipsSeen?.includes('ilvl')));

  // The Forge: the first item opened in the Bags says the numbers are embers, lit; the second is the grey line.
  await page.reload();
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(900);
  await page.evaluate(() => window.__ember.hub().go('town'));
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('.town-plate[data-b="forge"]')?.click());
  await page.waitForTimeout(500);
  // The plate opens the bags on the item its badge points at (Upgrade or Refire), when there is one: that is the first.
  const opened = await page.evaluate(() => {
    if (!document.getElementById('sheet').hidden) return true;
    const e = document.querySelector('#bagList [data-i]'); if (e) { e.click(); return true; } return false;
  });
  await page.waitForTimeout(500);
  const forge = await page.evaluate(() => { const e = document.querySelector('#sheet .hint.firstSight'); if (!e) return null; e.scrollIntoView({ block: 'center' }); return { t: e.textContent, color: getComputedStyle(e).color }; });
  console.log(`(${tag}) forge: ${forge ? `${forge.t} [${forge.color}]` : '(none)'}`);
  check(`(${tag}) first item says the costs are embers`, opened && !!forge && /embers/.test(forge.t));
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${tag}-forge.png` });
  await page.evaluate(() => { document.getElementById('sheet').hidden = true; document.querySelector('#bagList [data-i]')?.click(); });
  await page.waitForTimeout(400);
  check(`(${tag}) second item: no lit line`, await page.evaluate(() => !document.querySelector('#sheet .hint.firstSight')));

  check(`(${tag}) page errors ${errs.slice(0, 2).join('; ')}`, !errs.length);
  await ctx.close();
}

(async () => {
  const b = await chromium.launch();
  for (const tag of Object.keys(VIEWS)) await run(b, tag);
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
