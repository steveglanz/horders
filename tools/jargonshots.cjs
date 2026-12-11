// Playtest 11 Dec (new player): first-draft jargon. On an iPhone 15 Pro Max (2D), shoots an Emberwright draft of the
// basic-attack cards (Twin Cinders, Quickcast, Vent-Fed), the "Stronger cards unlocked" banner a capstone opens, and
// checks every card's text fits its card and the banner's sub isn't cut. Usage: npm run build && node tools/jargonshots.cjs <outDir>
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve('dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
let bad = 0;
const check = (what, ok) => { console.log(what, ok ? 'ok' : 'FAIL'); if (!ok) bad++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 15 Pro Max'] });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const url = `http://127.0.0.1:${srv.address().port}/?seed=7&god=1&hd2d=0`;
  await page.goto(url);
  await page.waitForTimeout(600);
  await page.evaluate(() => { const h = window.__ember.hero(); h.runs = Math.max(h.runs, 5); h.wins = Math.max(h.wins ?? 0, 3); h.maxTier = 3; h.level = Math.max(h.level, 6); localStorage.setItem('horders.hero.v1', JSON.stringify(h)); });
  await page.goto(url);
  await page.waitForTimeout(800);
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 30000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.scene.restart({ opts: { seed: 7, cls: 'emberwright', dungeon: 'kiln', tier: 3, invulnerable: true }, hud: s.hud, onEnd: () => {} }); });
  await page.waitForTimeout(600);
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = false; s.warp = 3; });
  await page.waitForFunction(() => !document.getElementById('draft').hidden, null, { timeout: 120000, polling: 50 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.world.choices.splice(0, 3, ...['extraOrb', 'quickcast', 'ventFed'].map((id) => ({ id, nextRank: 1 }))); s.hud.draftShownFor = -1; s.hud.showDraft(s.world); });
  await page.waitForTimeout(600);
  const cards = await page.evaluate(() => [...document.querySelectorAll('#draft button, #draft .card')].filter((e) => e.offsetParent).map((e) => ({ t: e.innerText.replace(/\n+/g, ' | '), fits: e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1 })));
  for (const c of cards) { console.log(JSON.stringify(c)); }
  check('cards name the basic attack', cards.filter((c) => /basic attack/.test(c.t)).length >= 3);
  check('card text fits', cards.every((c) => c.fits));
  await page.screenshot({ path: `${out}/pro-draft-basic-attack.png` });
  await page.evaluate(() => { const s = window.__ember.scene(); s.hud.hideDraft(); s.deepUnlock('wildfire'); });
  await page.waitForTimeout(300);
  const ban = await page.evaluate(() => { const s = document.querySelector('#bannerSub'); return { t: document.querySelector('#bannerTitle').textContent + ' | ' + s.textContent, cut: s.scrollHeight > s.clientHeight + 1 || s.scrollWidth > s.clientWidth + 1 }; });
  console.log(JSON.stringify(ban));
  check('unlock banner plain and whole', /^Stronger cards unlocked/.test(ban.t) && !ban.cut);
  await page.screenshot({ path: `${out}/pro-stronger-cards.png` });
  check(`page errors ${errs.join('; ')}`, !errs.length);
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
