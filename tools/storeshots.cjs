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

// The fights, in the order a store page shows them.
const SCENES = [
  { name: '1b-kilnmother', opts: { cls: 'emberwright', dungeon: 'kiln', route: ['kilnMother'], tier: 3 }, boss: 'kilnMother', cast: 'any', at: 0.5 },
  { name: '2-nhevra', opts: { cls: 'bulwark', dungeon: 'coldmarrow', route: ['nhevra'], tier: 10 }, boss: 'nhevra', cast: 'longNight', at: 0.55 },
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

async function fight(page, sc, tag, errs) {
  await page.evaluate((o) => {
    const s = window.__ember.scene();
    s.scene.restart({ opts: { seed: 7, invulnerable: true, ...o }, hud: s.hud, onEnd: () => {} });
  }, sc.opts);
  await page.waitForTimeout(800);
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 3; });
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
      if (ok) window.__ember.scene().warp = 0;
      return ok;
    }, sc, { timeout: 150000, polling: 30 }).catch(() => errs.push('timeout ' + sc.name));
  } else {
    await page.waitForFunction((sc) => {
      const w = window.__ember.scene().world;
      // Freeze in the same frame the condition holds, so the wind-up can't finish first.
      const ok = w.enemies.some((e) => e.alive && e.kind === sc.boss && w.time - e.spawnedAt > 7 && (sc.cast === null ? w.time - e.spawnedAt > 14 && (!sc.tele || w.telegraphs.some((t) => t.alive && t.kind === sc.tele && t.t / t.dur > 0.5)) : e.castId && (sc.cast === 'any' || e.castId === sc.cast) && e.castT / e.castDur > sc.at));
      if (ok) window.__ember.scene().warp = 0;
      return ok;
    }, sc, { timeout: 150000, polling: 30 }).catch(() => errs.push('timeout ' + sc.name));
  }
  await page.evaluate(() => { window.__ember.scene().warp = 0; });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(out, `${tag}-${sc.name}.png`) });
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
  // A save that has delved, so the game opens on the town, not the first-time "Tap to wake" title (as tools/jobplacesshots.cjs).
  await page.evaluate(() => {
    const h = window.__ember.hero();
    h.runs = Math.max(h.runs, 5); h.wins = Math.max(h.wins ?? 0, 3);
    localStorage.setItem('horders.hero.v1', JSON.stringify(h));
  });
  await page.goto(url);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.waitForTimeout(900);
  // A hero with some history, so the hub isn't a fresh level-1 card: tier 7, level 14, and a
  // full set of gear (two Kilnstopper pieces and an Epic weapon). Items are plain records in
  // the save's own shape; switching class away and back re-renders the hub with them.
  await page.evaluate(() => {
    const h = window.__ember.hero();
    h.maxTier = Math.max(h.maxTier, 7); h.level = Math.max(h.level, 14);
    const gear = [
      { slot: 'weapon', rarity: 'epic', name: 'Searing Emberbrand', stats: [['power', 15.6], ['crit', 4.8], ['haste', 6.1], ['vitality', 34]] },
      { slot: 'head', rarity: 'rare', name: 'Kilnstopper Helm', set: 'kilnbreaker', stats: [['vitality', 61], ['power', 9.2], ['reach', 13]] },
      { slot: 'chest', rarity: 'rare', name: 'Ashen Hauberk', stats: [['vitality', 61], ['haste', 5.4], ['swiftness', 3.9]] },
      { slot: 'hands', rarity: 'rare', name: 'Kilnstopper Grips', set: 'kilnbreaker', stats: [['haste', 10.7], ['power', 8.8], ['crit', 4.1]] },
      { slot: 'ring', rarity: 'uncommon', name: 'Cinder Band', stats: [['crit', 9.2], ['vitality', 30]] },
      { slot: 'trinket', rarity: 'epic', name: 'Banked Coal', stats: [['power', 18.3], ['haste', 6.6], ['crit', 4.4], ['vitality', 41]] },
    ];
    for (const g of gear) {
      const id = 'store' + g.slot;
      h.inventory = h.inventory.filter((i) => i.id !== id);
      h.inventory.push({ id, slot: g.slot, rarity: g.rarity, ilvl: 14, name: g.name, stats: g.stats.map(([stat, value]) => ({ stat, value })), ...(g.set ? { set: g.set } : {}) });
      h.equipped[g.slot] = id;
    }
    h.passives = { might: 6, fortitude: 4, insight: 2 };
    h.embers = Math.max(h.embers, 340);
  });
  // Phones keep the class buttons on another hub tab, so click them from the page.
  await page.evaluate(() => { document.querySelector('[data-cls="bulwark"]').click(); document.querySelector('[data-cls="emberwright"]').click(); });
  // Scroll the hub so the delve cards lead (a new hero's gear card is empty).
  await page.evaluate(() => { const h = document.querySelector('.hub-delve'); if (h && innerWidth < 900) h.scrollIntoView({ block: 'start' }); });
  await page.waitForTimeout(200);
  if (tag !== 'feature') await page.screenshot({ path: path.join(out, `${tag}-1-hub.png`) });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 20000 });
  // The feature graphic is the Kiln Mother fight with every panel hidden: only the game's canvases show.
  if (tag === 'feature') await page.addStyleTag({ content: 'body *:not(canvas) { visibility: hidden !important; } canvas { visibility: visible !important; }' });
  // ONLY=2-nhevra,6-raid remakes just those fights.
  const only = tag === 'feature' ? ['1b-kilnmother'] : process.env.ONLY ? process.env.ONLY.split(',') : null;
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
