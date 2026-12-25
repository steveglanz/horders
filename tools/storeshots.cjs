// Store page assets (roadmap L5): app icons from assets/icon-only.png (tools/kit/appicon.py), store screenshots
// at the sizes the stores ask for, and an optional 30 s trailer capture.
//
//   npm run build && node tools/storeshots.cjs <outDir> [icons] [phone] [phonemid] [ipad] [landscape] [desktop] [feature] [seal] [trailer]
//
// With no target names it makes everything except the trailer. `seal` alone makes phone-11-seal and phonemid-11-seal:
// the Court's First Seal's sheet (batch 10 fix step 8a), opened from the Delve sheet with the QA tool ?seal=1. Screenshots load the game with
// ?hires=1 so the canvas renders at the full 3x of the store size, and ?god=1 so the hero lives.
// Each fight restarts the scene straight into a boss (or an opener for the horde shot), lets the
// bots play at speed, and freezes the frame mid-wind-up so the telegraph shows.
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');

const out = process.argv[2] || 'tools/shots';
const want = new Set(process.argv.slice(3));
const all = want.size === 0;
fs.mkdirSync(out, { recursive: true });
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

// Sizes checked against the stores' pages on 15 Dec 2026 (docs/store/screenshots.md):
// phone 1290x2796 = Apple iPhone "Dynamic Island (large display)" and Google Play phone;
// phonemid 1206x2622 = Apple iPhone "Dynamic Island (medium display)", the one iPhone size Apple requires;
// ipad 2064x2752 = Apple iPad 13" (required while the app runs on iPad, TARGETED_DEVICE_FAMILY "1,2");
// feature 1024x500 = Google Play feature graphic (no HUD).
const SIZES = {
  phone: { viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  phonemid: { viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  ipad: { viewport: { width: 1032, height: 1376 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  feature: { viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 },
  landscape: { viewport: { width: 932, height: 430 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 },
};

// The fights, in the order a store page shows them. `gap` = the boss at least that far from the hero, so she doesn't cover
// them; `soon` = the World clock set to 1 s once she has been in a while, for a move that otherwise comes late in the fight.
const SCENES = [
  { name: '1b-kilnmother', opts: { cls: 'emberwright', dungeon: 'kiln', route: ['kilnMother'], tier: 3 }, boss: 'kilnMother', cast: 'any', at: 0.5, gap: 110 },
  { name: '2-nhevra', opts: { cls: 'bulwark', dungeon: 'coldmarrow', route: ['nhevra'], tier: 10 }, boss: 'nhevra', cast: 'longNight', at: 0.55, soon: 'nightT' },
  { name: '3-ondrel-party', opts: { cls: 'bulwark', dungeon: 'hammerdeep', route: ['ondrel'], tier: 4, heroName: 'Bulwark 4', party: [{ cls: 'lumen', name: 'Lumen 4' }, { cls: 'emberwright', name: 'Emberwright 4' }, { cls: 'duskblade', name: 'Cutwick 4' }] }, boss: 'ondrel', cast: 'anvilfall', at: 0.6 },
  { name: '4-lensmother', opts: { cls: 'duskblade', dungeon: 'glarewell', route: ['lensmother'], tier: 7 }, boss: 'lensmother', cast: 'lensSweep', at: 0.45 },
  // Batch 7 step 8 (store shots v6): Dowager Bellows mid-taunt, frozen while her line is in the banner (`say` = the name on it).
  { name: '5-maelra', opts: { cls: 'duskblade', dungeon: 'foundry', route: ['maelra'], tier: 5 }, boss: 'maelra', cast: null, at: 0, say: 'Dowager Bellows' },
  { name: '6-raid', opts: { cls: 'bulwark', dungeon: 'crucible', route: ['grandmotherSlag'], tier: 8, heroName: 'Bulwark 8', party: [{ cls: 'lumen', name: 'Lumen 8' }, { cls: 'emberwright', name: 'Emberwright 8' }, { cls: 'duskblade', name: 'Cutwick 8' }] }, boss: 'grandmotherSlag', stage: { hy: -40, by: -20 } },
  // Batch 7 step 8: a Pressworks room of clay press tools (#1235) with a party, a few seconds into the fight.
  { name: '8-pressworks', opts: { cls: 'bulwark', dungeon: 'pressworks', route: ['weightMallet'], tier: 10, heroName: 'Bulwark 10', party: [{ cls: 'lumen', name: 'Lumen 10' }, { cls: 'emberwright', name: 'Emberwright 10' }, { cls: 'duskblade', name: 'Cutwick 10' }] }, until: 'busy' },
  { name: '7-ysmeret', opts: { cls: 'slagbinder', dungeon: 'ashvents', route: ['ysmeret'], tier: 8, alt: true, heroName: 'Slagbinder 8', party: [{ cls: 'bulwark', name: 'Bulwark 8' }, { cls: 'lumen', name: 'Lumen 8' }, { cls: 'duskblade', name: 'Cutwick 8' }] }, boss: 'ysmeret', stage: true },
  // v7 (batch 10 step 8): the two later raids, so the Smeltery's Colossus legs and the Flue's chimney (batch 9) are on the page.
  { name: '9-colossus', opts: { cls: 'bulwark', dungeon: 'smeltery', route: ['colossus'], tier: 10, heroName: 'Bulwark 10', party: [{ cls: 'lumen', name: 'Lumen 10' }, { cls: 'emberwright', name: 'Emberwright 10' }, { cls: 'duskblade', name: 'Cutwick 10' }] }, boss: 'colossus', stage: true },
  { name: '10-regent', opts: { cls: 'bulwark', dungeon: 'flue', route: ['regent'], tier: 11, heroName: 'Bulwark 11', party: [{ cls: 'lumen', name: 'Lumen 11' }, { cls: 'emberwright', name: 'Emberwright 11' }, { cls: 'duskblade', name: 'Cutwick 11' }] }, boss: 'regent', stage: true },
];

// Serves dist/ as files: the 3D look loads dist/hd2d.js and music from dist/music/ (serving index.html for
// every path, as this did before, left the 3D view without its script).
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.mp3': 'audio/mpeg', '.json': 'application/json' };
function serve() {
  const root = path.resolve('dist');
  return http.createServer((q, r) => {
    let f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html');
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
    r.end(fs.readFileSync(f));
  }).listen(0);
}

async function icons(browser) {
  // Pixel-art icon made by tools/kit/appicon.py (assets/icon-only.png); scaled with nearest-neighbour so pixels stay square.
  const src = 'data:image/png;base64,' + fs.readFileSync(path.resolve('assets/icon-only.png')).toString('base64');
  const img = (s) => `<img src="${src}" width="${s}" height="${s}" style="display:block;image-rendering:pixelated">`;
  // Rounded-corner preview of how a launcher masks it, plus the full-bleed sizes stores take.
  const sizes = [1024, 512, 192, 180, 48, 32];
  for (const s of sizes) {
    const page = await browser.newPage({ viewport: { width: s, height: s } });
    await page.setContent(`<html><body style="margin:0">${img(s)}</body></html>`);
    await page.screenshot({ path: path.join(out, `icon-${s}.png`) });
    await page.close();
  }
  const page = await browser.newPage({ viewport: { width: 560, height: 200 } });
  const tile = (s, r) => `<div style="width:${s}px;height:${s}px;border-radius:${r};overflow:hidden;flex:none">${img(s)}</div>`;
  await page.setContent(`<html><body style="margin:0;height:200px;display:flex;gap:28px;align-items:center;justify-content:center;background:#e9e4df">${tile(160, '22%')}${tile(160, '50%')}${tile(64, '22%')}${tile(32, '6px')}</body></html>`);
  await page.screenshot({ path: path.join(out, 'icon-masks.png') });
  await page.close();
  console.log('icons done');
}

const HERO = fs.readFileSync(path.resolve(__dirname, '../tests/fixtures/real-saves/panel16-hero-h10-emberwright.json'), 'utf8');

// The reward (batch 18 step 8's screen): a real delve from the town to a win, foes cut to 1 health so it ends fast, then the
// chest opened. The piece is what the game dropped.
async function chest(page, tag, errs) {
  await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'foundry'; h.tier = 15; h.render(); document.getElementById('startBtn').click(); });
  await page.waitForFunction(() => {
    const s = window.__ember.scene(); const w = s?.world; if (!w) return false;
    s.autopilot = true; s.autoPick = true; s.warp = 12;
    for (const e of w.enemies) if (e.alive && e.hp > 1) e.hp = 1;
    if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
    return !document.querySelector('#end').hidden;
  }, null, { timeout: 200000, polling: 100 }).catch(() => errs.push('timeout 12-chest'));
  await page.waitForFunction(() => document.querySelector('#winflow .wf-chest')?.checkVisibility(), null, { timeout: 20000 }).catch(() => errs.push('no chest'));
  await page.evaluate(() => document.querySelector('#winflow .wf-chest').click());
  await page.waitForFunction(() => document.querySelector('#winflow .wf-go')?.checkVisibility({ opacityProperty: true, visibilityProperty: true }), null, { timeout: 20000 }).catch(() => errs.push('chest not opened'));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(out, `${tag}-12-chest.png`) });
}

async function fight(page, sc, tag, errs) {
  await page.evaluate((o) => {
    const s = window.__ember.scene();
    s.scene.restart({ opts: { seed: 7, invulnerable: true, ...o }, hud: s.hud, onEnd: () => {} });
  }, sc.opts);
  await page.waitForTimeout(800);
  // Fast until the boss is in, then slower, so the wind-up to freeze on isn't stepped over.
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 12; });
  if (sc.boss) await page.waitForFunction((k) => window.__ember.scene().world.enemies.some((e) => e.alive && e.kind === k), sc.boss, { timeout: 90000, polling: 50 }).catch(() => errs.push('no boss ' + sc.name));
  // The opening seconds of a boss fight go by fast too, unless the shot wants her first words.
  if (sc.boss && !sc.say) await page.waitForFunction((k) => { const w = window.__ember.scene().world; return w.enemies.some((e) => e.alive && e.kind === k && w.time - e.spawnedAt > 5); }, sc.boss, { timeout: 90000, polling: 50 }).catch(() => {});
  await page.evaluate((soon) => { const s = window.__ember.scene(); if (soon) s.world[soon] = 1; s.warp = 3; }, sc.soon);
  if (sc.until === 'busy') {
    // A few seconds in, with the pack still up around the hero.
    await page.waitForFunction(() => { const w = window.__ember.scene().world; const up = w.enemies.filter((e) => e.alive); const p = w.player; const near = up.filter((e) => Math.hypot(e.x - p.x, e.y - p.y) < 260); const ok = w.phase === 'fight' && w.time > 8 && near.length >= 2; if (ok) window.__ember.scene().warp = 0; return ok; }, null, { timeout: 90000, polling: 50 }).catch(() => errs.push('timeout ' + sc.name));
  } else if (sc.stage) {
    // The boss room's landmark stands at its north rim (client/hd2d/landmarks.ts), and the camera follows the hero, so put
    // the party just south of the middle (the landmark then sits under the boss panel, not behind it) and the boss beside
    // them, then let a wind-up start before freezing.
    await page.waitForFunction((sc) => { const w = window.__ember.scene().world; return w.enemies.some((e) => e.alive && e.kind === sc.boss && w.time - e.spawnedAt > 7); }, sc, { timeout: 150000, polling: 50 }).catch(() => errs.push('timeout ' + sc.name));
    await page.evaluate((sc) => {
      const s = window.__ember.scene(); s.warp = 0; const w = s.world;
      const b = w.enemies.find((e) => e.alive && e.kind === sc.boss);
      const st = sc.stage === true ? {} : sc.stage;
      if (b) { b.x = b.px = 130; b.y = b.py = st.by ?? 70; }
      w.heroes.forEach((_, i) => { const p = w.heroData(i).player; p.x = p.px = -50 + i * 30; p.y = p.py = (st.hy ?? 60) + (i ? 50 : 0); });
      s.warp = 1;
    }, sc);
    await page.waitForFunction((sc) => {
      const w = window.__ember.scene().world;
      const ok = w.enemies.some((e) => e.alive && e.kind === sc.boss && e.castId && e.castT / e.castDur > 0.4);
      if (ok) window.__ember.scene().warp = 0;
      return ok;
    }, sc, { timeout: 20000, polling: 30 }).catch(() => {});
  } else if (sc.say) {
    // A Court boss mid-taunt: her line is in the one-line banner (client/ui.ts banner, GameScene 'bossSay').
    await page.waitForFunction((sc) => {
      const w = window.__ember.scene().world;
      const b = document.getElementById('banner');
      // Only with her near the hero, so she is in the frame while she talks.
      const ok = w.enemies.some((e) => e.alive && e.kind === sc.boss && Math.hypot(e.x - w.player.x, e.y - w.player.y) < 190) && b.classList.contains('show') && document.getElementById('bannerTitle').textContent === sc.say;
      // The banner's own clock runs on while the picture is taken (seconds, on software GL): hold her line up.
      if (ok) { window.__ember.scene().warp = 0; b.classList.remove = (...c) => DOMTokenList.prototype.remove.apply(b.classList, c.filter((k) => k !== 'show')); }
      return ok;
    }, sc, { timeout: 150000, polling: 30 }).catch(() => errs.push('timeout ' + sc.name));
  } else {
    await page.waitForFunction((sc) => {
      const w = window.__ember.scene().world;
      // Freeze in the same frame the condition holds, so the wind-up can't finish first.
      const ok = w.enemies.some((e) => e.alive && e.kind === sc.boss && Math.hypot(e.x - w.player.x, e.y - w.player.y) >= (sc.gap ?? 0) && w.time - e.spawnedAt > 7 && (sc.cast === null ? w.time - e.spawnedAt > 14 && (!sc.tele || w.telegraphs.some((t) => t.alive && t.kind === sc.tele && t.t / t.dur > 0.5)) : e.castId && (sc.cast === 'any' || e.castId === sc.cast) && e.castT / e.castDur > sc.at));
      if (ok) window.__ember.scene().warp = 0;
      return ok;
    }, sc, { timeout: 150000, polling: 30 }).catch(() => errs.push('timeout ' + sc.name));
  }
  await page.evaluate(() => { window.__ember.scene().warp = 0; });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(out, `${tag}-${sc.name}.png`) });
  if (sc.say) await page.evaluate(() => { delete document.getElementById('banner').classList.remove; });
}

async function shots(browser, tag) {
  const srv = serve();
  const ctx = await browser.newContext(SIZES[tag]);
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const url = `http://127.0.0.1:${srv.address().port}/?seed=7&god=1&hires=1`;
  await page.goto(url);
  await page.waitForFunction(() => !!window.__ember, null, { timeout: 60000 });
  // A real save (tests/fixtures/real-saves, played by a tester to level 20), so the town is fully open and nothing on it is made up.
  await page.evaluate((hero) => { localStorage.setItem('horders.hero.v1', hero); for (const k of ['board', 'journal']) localStorage.setItem('horders.ui.' + k, '1'); }, HERO);
  // Twice: the first visit lights each building up with a "New" sign and the Hearthkeeper's welcome, once per browser (the Notice Board's and the Journal's until opened).
  for (let i = 0; i < 2; i++) {
    await page.goto(url);
    await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  }
  await page.waitForTimeout(900);
  // Scroll the hub so the delve cards lead (a new hero's gear card is empty).
  await page.evaluate(() => { const h = document.querySelector('.hub-delve'); if (h && innerWidth < 900) h.scrollIntoView({ block: 'start' }); });
  await page.waitForTimeout(200);
  // ONLY=1-hub,2-nhevra remakes just those pictures.
  const only = tag === 'feature' ? ['1b-kilnmother'] : process.env.ONLY ? process.env.ONLY.split(',') : null;
  if (!only || only.includes('1-hub')) await page.screenshot({ path: path.join(out, `${tag}-1-hub.png`) });
  if (!only || only.includes('12-chest')) { await chest(page, tag, errs); await page.evaluate(() => document.querySelector('#winflow .wf-go').click()); }
  else await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 20000 });
  // The feature graphic is the Kiln Mother fight with every panel hidden: only the game's canvases show.
  if (tag === 'feature') await page.addStyleTag({ content: 'body *:not(canvas) { visibility: hidden !important; } canvas { visibility: visible !important; }' });
  for (const sc of SCENES) if (!only || only.includes(sc.name)) await fight(page, sc, tag, errs);
  console.log(tag, errs.length ? errs.join('\n') : 'no errors');
  await ctx.close(); srv.close();
}

// The Seal shot (roadmap batch 10 fix step 8a), for the listing's "one purchase opens every door" line. A hero who has
// won tier 6 (maxTier 7) with ?seal=1 sees "The Court's First Seal · See what's behind ›" on the Delve sheet; tapping
// it opens the sheet (sealed Court-clay door, what's behind, the promise, Break the Seal). No store answers here, so the
// button reads "Not on sale yet", as it will in the web build; the store apps show the store's price there.
async function sealShot(browser, tag) {
  const srv = serve();
  const ctx = await browser.newContext(SIZES[tag]);
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const url = `http://127.0.0.1:${srv.address().port}/?seed=7&hires=1&seal=1`;
  await page.goto(url);
  await page.waitForFunction(() => !!window.__ember, null, { timeout: 60000 });
  await page.evaluate(() => {
    const h = window.__ember.hero();
    h.runs = Math.max(h.runs, 12); h.wins = Math.max(h.wins ?? 0, 8);
    h.maxTier = 7; h.level = Math.max(h.level, 12);
    localStorage.setItem('horders.hero.v1', JSON.stringify(h));
  });
  await page.goto(url);
  await page.waitForFunction(() => !!window.__ember?.hub() && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.waitForTimeout(900);
  await page.evaluate(() => window.__ember.hub().go('delve'));
  await page.waitForTimeout(400);
  const row = await page.evaluate(() => document.querySelector('.seal-row-btn')?.textContent ?? '');
  if (!/The Court's First Seal/.test(row)) errs.push(`no Seal row on the Delve sheet: "${row}"`);
  else await page.evaluate(() => document.querySelector('.seal-row-btn').click());
  await page.waitForTimeout(600);
  const s = await page.evaluate(() => ({ open: !document.getElementById('sheet').hidden, title: document.getElementById('sheetTitle').textContent }));
  if (!s.open || s.title !== "The Court's First Seal") errs.push(`Seal sheet not open: ${JSON.stringify(s)}`);
  await page.screenshot({ path: path.join(out, `${tag}-11-seal.png`) });
  console.log(`${tag} seal`, errs.length ? errs.join('\n') : 'no errors');
  await ctx.close(); srv.close();
}

// 30 seconds of the Hammerdeep boss with a full party, recorded in real time at 1280x720.
// Software GL can't hold 60 fps, so the run plays at warp 1 and the recorder keeps the
// real frame rate; re-encode or speed-ramp in an editor for the store's trailer.
async function trailer(browser) {
  const srv = serve();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: out, size: { width: 1280, height: 720 } } });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&god=1`);
  await page.waitForTimeout(2500);
  await page.click('#startBtn');
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 20000 });
  await page.evaluate((o) => { const s = window.__ember.scene(); s.scene.restart({ opts: { seed: 7, invulnerable: true, ...o }, hud: s.hud, onEnd: () => {} }); }, SCENES[1].opts);
  await page.waitForTimeout(500);
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; });
  await page.waitForTimeout(28000);
  const video = page.video();
  await ctx.close();
  const file = path.join(out, 'trailer-hammerdeep.webm');
  await video.saveAs(file);
  await video.delete();
  srv.close();
  console.log('trailer', file);
}

(async () => {
  const browser = await chromium.launch({ args: GL });
  if (all || want.has('icons')) await icons(browser);
  for (const tag of ['phone', 'phonemid', 'ipad', 'landscape', 'desktop', 'feature']) if (all || want.has(tag)) await shots(browser, tag);
  if (all || want.has('seal')) for (const tag of ['phonemid', 'phone']) await sealShot(browser, tag);
  if (want.has('trailer')) await trailer(browser);
  await browser.close();
})();
