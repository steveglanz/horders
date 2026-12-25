// Batch 16 step 5zzzzzt: every chip and icon in the fight, the Bags and the Hero tab answers a tap.
//
// Each case puts a mark on the screen, taps it with a touch in its middle and checks what opened: a tip with the words
// expected (sim/content/chiptips.ts), or the piece's card. It also checks that nothing new is written on the screen: a tip
// is up only after the tap, and a second tap closes it.
//
//   npx vite build && node tools/chipaudit5zzzzzt.cjs [out dir for pictures]
//   SIZES=320x568 HEROES=<dir> node tools/chipaudit5zzzzzt.cjs
const { chromium } = require('playwright');
const { runStarted, holdPhase } = require('./runlib.cjs');
const http = require('http'); const fs = require('fs'); const path = require('path');
const HEROES = process.env.HEROES || '/mnt/project-files/horders/playtesters/reports/2026-12-25-batch16-5zzzzzq/heroes';
const OUT = process.argv[2]; if (OUT) fs.mkdirSync(OUT, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };
const SIZES = (process.env.SIZES || '320x568,430x932').split(',').map((s) => s.split('x').map(Number));

async function open(browser, [W, H], hero) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await ctx.addInitScript((h) => { if (!sessionStorage.getItem('s')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('s', '1'); } }, fs.readFileSync(path.join(HEROES, hero), 'utf8'));
  await ctx.route('https://**', (r) => r.abort());
  await ctx.route('https://*.supabase.co/**', (r) => r.abort()); // never the live game server (tests/live-server.test.ts)
  const page = await ctx.newPage();
  page.on('pageerror', (e) => check(false, `page error: ${e.message}`));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?hd2d=0&god=1&seed=7`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(800);
  const tip = () => page.evaluate(() => { const t = document.getElementById('tip'); return t && !t.hidden ? t.innerText.replace(/\s+/g, ' ').trim() : ''; });
  /** Taps the first match of `css` (the n-th with `n`) and expects `want` in the tip; a second tap closes it. */
  const tap = async (label, css, want, { n = 0, shot, twice = true } = {}) => {
    const at = await page.evaluate(([c, k]) => {
      const t = document.getElementById('tip'); if (t && !t.hidden) document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      const e = [...document.querySelectorAll(c)].filter((x) => x.checkVisibility({ visibilityProperty: true }))[k]; if (!e) return null;
      let q = e.getBoundingClientRect();
      if (!e.closest('#hud, #actionbar, #lossflow')) { e.scrollIntoView({ block: 'center' }); q = e.getBoundingClientRect(); }
      return { x: q.x + q.width / 2, y: q.y + q.height / 2 };
    }, [css, n]);
    if (!at) return check(false, `${label}: not on screen (${css})`);
    await page.waitForTimeout(80);
    const before = await tip();
    await page.touchscreen.tap(at.x, at.y); await page.waitForTimeout(60);
    const got = await tip();
    // A long card is cut in the log, never in the check.
    check(!before && want.test(got), `${label} -> "${got.slice(0, 150)}"`);
    if (shot && OUT) await page.screenshot({ path: path.join(OUT, `${shot}-${W}.png`) });
    if (!twice || !got) return;
    await page.touchscreen.tap(at.x, at.y); await page.waitForTimeout(60);
    if (await tip()) check(false, `${label}: a second tap leaves the tip up`);
  };
  return { ctx, page, tap, tip };
}
const start = async (page, place, tier, bots, key = 0) => {
  await page.evaluate(([p, t, b, k]) => {
    const h = window.__ember.hub(); h.dungeon = p; h.tier = t; h.fillBots = b; h.render(); document.getElementById('startBtn').click(); window.__k = k;
  }, [place, tier, bots, key]);
  await runStarted(page, { timeout: 90000 });
};
/** Runs `fn` in the page on the world, lets the HUD draw, then holds the run still. */
const still = async (page, fn, arg) => {
  await page.evaluate(() => { const s = window.__ember.scene(); if (s.scene.isPaused()) s.scene.resume(); });
  await page.evaluate(fn, arg); await page.waitForTimeout(350);
  await page.evaluate(() => window.__ember.scene().scene.pause()); await page.waitForTimeout(60);
};

(async () => {
  const browser = await chromium.launch();
  const one = async (size) => {
    const jobs = [];
    // The hub: the Hero tab and the Bags.
    jobs.push((async () => {
      const { ctx, page, tap } = await open(browser, size, 'hero-key-t1.json');
      await page.evaluate(() => document.getElementById('heroChip').click()); await page.waitForTimeout(300);
      await page.evaluate(() => { document.querySelector('#heroCard details.kit').open = true; });
      await tap(`${size[0]} Hero: Gear score`, '#heroCard .kit-cols [data-gs]', /average item level/);
      await tap(`${size[0]} Hero: a set mark on a gear tile`, '#heroCard .setmark', /Ventwalker set/, { shot: 'hero-setmark' });
      await tap(`${size[0]} Hero: Best in slot`, '#heroCard .bis', /iLvl/);
      await tap(`${size[0]} Hero: a stat`, '#heroCard .hstat', /Health/);
      await tap(`${size[0]} Hero: the skill already picked`, '#classes [data-alt].on', /:/);
      await tap(`${size[0]} Hero: the class already picked`, '#classes .cls.active', /caster/i);
      await tap(`${size[0]} Hero: the skill trick worn`, '#classes [data-trick].on', /:/);
      await tap(`${size[0]} Hub: embers`, '.hub-top .pill.ember', /Forge/);
      await page.evaluate(() => window.__ember.hub().openBag()); await page.waitForTimeout(300);
      await tap(`${size[0]} Bags: Gear score`, '#bagList [data-gs]', /average item level/);
      await tap(`${size[0]} Bags: embers`, '#bag .pill.ember', /Forge/);
      const at = await page.evaluate(() => { const e = document.querySelector('#bagList .rack .itile .is'); e.scrollIntoView({ block: 'center' }); const q = e.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; });
      await page.touchscreen.tap(at.x, at.y); await page.waitForTimeout(250);
      const card = await page.evaluate(() => { const s = document.querySelector('#sheetBody .it-more summary'); return { text: s?.textContent ?? '', mark: !!s?.querySelector('.kmark svg') }; });
      check(/ set/.test(card.text) && card.mark, `${size[0]} Bags: a tile's set mark opens its card, which names the mark: "${card.text}"`);
      if (OUT) await page.screenshot({ path: path.join(OUT, `bags-card-${size[0]}.png`) });
      await ctx.close();
    })());
    // A bot party's fight: who the rows are, the named foe's words, the bar, the gold circle, down.
    jobs.push((async () => {
      const { ctx, page, tap } = await open(browser, size, 'casual-bulwark-l10.json');
      await start(page, 'ashvents', 9, true); await holdPhase(page, 'fight');
      await still(page, () => {
        const w = window.__ember.scene().world, p = w.player, f = w.__held.foe;
        w.invulnerable = true; p.shieldT = 99; f.def = { ...f.def, rank: 'elite' }; f.named = 0; f.affix = 0; f.x = p.x + 130; f.y = p.y;
      });
      const s = size[0];
      await tap(`${s} Fight: run level`, '#level', /Run level/);
      await tap(`${s} Fight: a party row's picture`, '#party .pf .gtile', /A bot plays this hero/, { shot: 'fight-party' });
      await tap(`${s} Fight: Shielded`, '#buffs .buff', /can't touch you/);
      await tap(`${s} Fight: a named foe's trait`, '#tTitle', /Swift: it runs fast/, { shot: 'fight-named' });
      await tap(`${s} Fight: Stunned`, '#tPhase', /can't act/);
      await tap(`${s} Fight: the resource bar`, '#heat', /fuel for your skills/);
      // A gold circle counts down in one chip; it is named, and it names the blow if it fells you.
      await still(page, () => { const w = window.__ember.scene().world, p = w.player; p.shieldT = 0; w.addTelegraph('circle', p.x + 200, p.y, 70, 0, 0, 30, 0, 'soak', -2); });
      const order = await page.evaluate(() => [...document.querySelectorAll('#buffs .buff')].map((c) => c.textContent).join(' | '));
      if (/Vents/.test(order)) await tap(`${s} Fight: the gold circle's chip`, '#buffs .buff.debuff', /Gold circles/);
      else check(false, `${s} Fight: no Vents chip (${order})`);
      // Down, with the run held still (a bot Lumen has you up again within a second).
      await page.evaluate(() => {
        const s = window.__ember.scene(), w = s.world, p = w.player; w.telegraphs.forEach((t) => { t.alive = false; });
        p.hp = 0; p.lastHurtBy = 'Vents'; p.lastBlow = '';
        for (let k = 0; k < 2; k++) { s.hud.tick(w, { avg: 0, p95ms: 0 }, true); document.getElementById('banner').classList.remove('show'); }
        s.hud.tick(w, { avg: 0, p95ms: 0 }, true);
      });
      await tap(`${s} Fight: what felled you`, '#buffs .buff.felled', /Vents: Gold circles/);
      await ctx.close();
    })());
    // A Key alone at the boss: the Key clock, the boss's bar and stage, and the loss screen's gold circle.
    jobs.push((async () => {
      const { ctx, page, tap } = await open(browser, size, 'hero-key-t1.json');
      await start(page, 'kiln', 16, false);
      await still(page, () => { window.__ember.scene().world.keyLevel = 19; });
      await tap(`${size[0]} Fight: the Key by the clock`, '#timer', /Key \+19.*Par here is \d+:\d\d/);
      await holdPhase(page, 'fight');
      await still(page, () => {
        const w = window.__ember.scene().world, p = w.player; w.__held.foe.x = p.x + 2000;
        const i = w.spawn('kilnMother', p.x + 160, p.y), b = w.enemies[i]; w.bossIndex = i; b.stunT = 1e9; b.pack = w.__held.k; w.kmStage = 1;
      });
      await tap(`${size[0]} Fight: the marks on the boss's bar`, '#tBar', /Each mark on the bar/);
      // Dies to an empty Kiln Brand.
      await page.evaluate(() => {
        const s = window.__ember.scene(), w = s.world; s.scene.resume(); w.keyLevel = 0; w.invulnerable = false; w.revived = true; w.player.shieldT = 0; w.player.ward = 0;
        w.hurtPlayer(1e9, -1, true, 'Kiln Brand');
      });
      await page.waitForFunction(() => { const l = document.querySelector('#lossflow .lf-lead'); return l?.checkVisibility(); }, null, { timeout: 30000 });
      await page.waitForTimeout(1500);
      await tap(`${size[0]} Loss screen: "${await page.evaluate(() => document.querySelector('#lossflow .lf-lead').textContent)}"`, '#lossflow .lf-lead', /Kiln Brand: Gold circles/, { shot: 'loss-tip' });
      if (OUT) await page.screenshot({ path: path.join(OUT, `loss-${size[0]}.png`) });
      await ctx.close();
    })());
    for (const r of await Promise.allSettled(jobs)) if (r.status === 'rejected') check(false, `stopped: ${r.reason?.message?.split('\n')[0]}`);
  };
  for (const s of SIZES) await one(s);
  await browser.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
