// Batch 19 step 5: the words a new player meets in a delve, as pictures, each shut and with its tip opened by a real tap.
//   vengeful, warded   the foe frame of a named foe, 3D
//   spawn              the banner as a named foe's fight starts
//   jar                the Sealed Jar and its sign (a tap there steers, so the sign says it all)
//   gear               the Bags on a first visit, a piece's card, then a tap on Gear score
// Every tap must open a tip that says what the word means (WANT).
//   npm run build && node tools/foewords19s5.cjs <out dir>     (KINDS=  SIZE=390x844  DIST=)   about a minute
const { chromium } = require('playwright');
const { runStarted, holdPhase } = require('./runlib.cjs');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/foewords19s5'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist'), [W, H] = (process.env.SIZE || '390x844').split('x').map(Number);
const KINDS = (process.env.KINDS || 'vengeful,warded,spawn,jar,gear').split(',');
const HERO = fs.readFileSync(path.join(__dirname, 'heroes/hero-t4.json'), 'utf8'); // three delves old
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

async function open(b, view) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route('https://**', (r) => r.abort());
  await ctx.route('https://*.supabase.co/**', (r) => r.abort()); // never the live game server (tests/live-server.test.ts)
  await ctx.addInitScript((s) => localStorage.setItem('horders.hero.v1', s), HERO);
  const page = await ctx.newPage(); page.on('pageerror', (e) => ok(false, `page error: ${e.message}`));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${view === '3d' ? 1 : 0}&god=1`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(600);
  return { ctx, page };
}
const shot = (page, name) => page.screenshot({ path: path.join(out, `${name}.png`) });
const tipText = (page) => page.evaluate(() => { const t = document.getElementById('tip'); return t && !t.hidden ? t.innerText.replace(/\s+/g, ' ').trim() : ''; });
async function tapAt(page, name, at, want) {
  if (!at) return ok(false, `${name}: not on screen`);
  await page.touchscreen.tap(at.x, at.y); await page.waitForTimeout(120);
  const got = await tipText(page);
  ok(want.test(got), `${name}: "${got}"`);
  await shot(page, name);
  await page.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
}
const mid = (page, css) => page.evaluate((c) => {
  const e = [...document.querySelectorAll(c)].find((x) => x.checkVisibility({ visibilityProperty: true })); if (!e) return null;
  if (!e.closest('#hud')) e.scrollIntoView({ block: 'center' });
  const q = e.getBoundingClientRect(); return q.width ? { x: q.x + q.width / 2, y: q.y + q.height / 2 } : null;
}, css);
async function delve(page) {
  await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 4; h.render(); document.getElementById('startBtn').click(); });
  await runStarted(page, { timeout: 90000 });
  await page.waitForFunction(() => window.__ember.look3d(), null, { timeout: 90000 });
}
const pause = (page) => page.evaluate(() => window.__ember.scene().scene.pause());

/** A named Crock stands by your hero, its fight's banner gone. */
async function named(page, affix) {
  await delve(page); await holdPhase(page, 'fight');
  await page.evaluate((a) => {
    const w = window.__ember.scene().world, p = w.player, f = w.__held.foe;
    w.invulnerable = true; Object.assign(f, { named: 4, affix: a, x: p.x + 60, px: p.x + 60, y: p.y - 90, py: p.y - 90, stunT: 0, maxHp: 1500, hp: a === 1 ? 640 : 1100, ward: a === 1 ? 300 : 0 });
    f.def = { ...f.def, speed: 0, damage: 0 };
    w.enemies.forEach((e) => { if (e !== f) e.alive = false; });
    const step = w.step.bind(w); w.step = (...q) => { const r = step(...q); f.hp = a === 1 ? 640 : 1100; if (a === 1) f.ward = 300; return r; };
  }, affix);
  await page.waitForFunction(() => !document.getElementById('banner').classList.contains('show'), null, { timeout: 30000 });
  await page.waitForTimeout(500); await pause(page); await page.waitForTimeout(100);
}
const RUNS = {
  async vengeful(b) {
    const { page, ctx } = await open(b, '3d'); await named(page, 2); await shot(page, 'vengeful');
    await tapAt(page, 'vengeful-tap', await mid(page, '#tTitle'), WANT.vengeful); await ctx.close();
  },
  async warded(b) {
    const { page, ctx } = await open(b, '3d'); await named(page, 1); await shot(page, 'warded');
    await tapAt(page, 'warded-tap', await mid(page, '#tPhase'), WANT.warded);
    await tapAt(page, 'warded-named-tap', await mid(page, '#tTitle'), WANT.named); await ctx.close();
  },
  async spawn(b) {
    const { page, ctx } = await open(b, '3d'); await delve(page); await holdPhase(page, 'fight');
    await page.evaluate(() => {
      const w = window.__ember.scene().world, f = w.__held.foe; f.x = f.px = w.player.x + 60; f.y = f.py = w.player.y - 90; f.named = 4; f.affix = 2;
      window.__ember.scene().hud.clearBanner(); 
      const step = w.step.bind(w); let said = false;
      w.step = (...a) => { const r = step(...a), i = w.enemies.indexOf(f); if (!said) { said = true; w.events.push({ type: 'namedSpawn', index: i, name: w.namedName(i), affix: 'Vengeful' }); } return r; };
    });
    await page.waitForFunction(() => /Grist/.test(document.getElementById('banner').textContent), null, { timeout: 8000 });
    await page.waitForTimeout(400); await pause(page); console.log('     banner:', await page.evaluate(() => document.getElementById('banner').innerText.replace(/\s+/g, ' '))); await shot(page, 'spawn'); await ctx.close();
  },
  async jar(b) {
    const { page, ctx } = await open(b, '3d'); await delve(page);
    await page.evaluate(() => {
      const w = window.__ember.scene().world; for (const q of w.halls.packs) { q.state = 'cleared'; delete q.fork; } w.enemies.forEach((e) => { e.alive = false; });
      const j = w.jar; j.state = 'sealed'; const step = w.step.bind(w);
      w.step = (...a) => { const r = step(...a), p = w.player; p.x = p.px = j.x + 20; p.y = p.py = j.y + 120; w.enemies.forEach((e) => { e.alive = false; }); j.t = 0; return r; };
      window.__ember.scene().warp = 8; // the room's own lines run out
    });
    // Every banner the room brings comes and goes first; the sign is what stays.
    for (let k = 0; k < 6; k++) { await page.waitForTimeout(500); await page.evaluate(() => window.__ember.scene().hud.clearBanner()); }
    await page.waitForFunction(() => !document.getElementById('banner').classList.contains('show'), null, { timeout: 20000 });
    await page.waitForFunction(() => window.__ember.scene().world.time > 25 && !/Two doors/.test(document.getElementById('hud').innerText), null, { timeout: 40000 }); await page.waitForTimeout(400);
    await pause(page); await page.waitForTimeout(100); await shot(page, 'jar');
const sign = await page.evaluate(() => window.__ember.scene().jarText.text);
    ok(!/Cracked/.test(sign) && /Bad Omen \+ loot 20%/.test(sign), `jar: "${sign.replace(/\n/g, ' | ')}"`); await ctx.close();
  },
  async gear(b) {
    const { page, ctx } = await open(b, '2d');
    await page.evaluate(() => window.__ember.hub().openBag()); await page.waitForTimeout(400); await shot(page, 'bags');
    await tapAt(page, 'gear-tap', await mid(page, '#bagList [data-gs]'), WANT.gear); await page.waitForTimeout(200);
    const at = await mid(page, '#bagList .rack .itile'); await page.touchscreen.tap(at.x, at.y); await page.waitForTimeout(500);
    await shot(page, 'gear'); await ctx.close();
  },
};
const WANT = {
  vengeful: /tougher foe.*after it dies it blows up/, warded: /shield.*striped part/, named: /tougher foe.*Warded: it shields itself/, gear: /average item level \(iLvl\)/,
};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const r of await Promise.allSettled(KINDS.map((k) => RUNS[k](b).catch((e) => { throw new Error(`${k}: ${e.message.split('\n')[0]}`); })))) if (r.status === 'rejected') ok(false, r.reason.message);
  await b.close(); srv.close(); console.log(bad ? `${bad} FAIL` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
