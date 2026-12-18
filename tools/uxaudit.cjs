// Every screen at phone sizes (batch 14 step 5, 18 Dec 2026; first written for mobile M5, 27 Nov). Rewritten for
// today's hub: the town of Wick and its five buildings, the Journal's pages, the Notice Board (Quick Delve + Weekly
// Cache), the place sheet and its chips (twist, Omens, Dares, Key), Bags with an item card (Upgrade or Refire),
// Settings with About and Copy bug report, the co-op Long Hall, the Seal sheet (?seal=1&store=fake), and in the run
// (3D): the HUD, a Spark draft, pause, a boss, and the end screens after a win, a Key win and a loss.
//
//   npm run build && node tools/uxaudit.cjs <outDir> [p320 p390 p430 l568 l932 ...]
//   (HERO=<save.json> the capped hour-10 save; SEALHERO=<save.json> a tier-6 save for the Seal sheet;
//    RUN=0 skips the run screens; NOGL=1 runs with WebGL off, the 2D fallback)
//
// Each screen is shot (PNG, deviceScaleFactor 2) and checked; a check fails on:
//   cut     text clipped or ellipsed inside its box;
//   off     text past the screen's side, or past its top/bottom outside a scroll box;
//   covered a visible button whose middle is under another element (a tap there hits something else);
//   overlap two HUD blocks on top of each other (run screens);
//   error   a page error.
// It also lists, without failing, buttons under 44 px (Apple's minimum tap size). Writes <tag>-report.json and
// results.txt; prints ALL PASS or the count of fails.
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');

const out = path.resolve(process.argv[2] || 'tools/shots/ux');
const want = new Set(process.argv.slice(3));
fs.mkdirSync(out, { recursive: true });
const NOGL = process.env.NOGL === '1';
const GL = NOGL ? ['--disable-webgl', '--disable-webgl2', '--disable-3d-apis'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const VIEWS = {
  p320: { width: 320, height: 568 },
  p390: { width: 390, height: 844 },
  p430: { width: 430, height: 932 }, // iPhone 15 Pro Max (Steve's phone)
  l568: { width: 568, height: 320 },
  l932: { width: 932, height: 430 }, // the Pro Max on its side
};
const PF = '/mnt/project-files/horders/playtesters/reports/2026-12-17-batch10';
const HERO = fs.readFileSync(process.env.HERO || `${PF}/h10-broken.json`, 'utf8');
const SEALHERO = fs.readFileSync(process.env.SEALHERO || `${PF}/seal-t6.json`, 'utf8');
const RUN = process.env.RUN !== '0';

const dist = path.resolve('dist');
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);
const URL0 = () => `http://127.0.0.1:${srv.address().port}/`;

let bad = 0;
const results = [];
const log = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); results.push(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) bad++; return c; };

/** Cut, off-screen and covered problems in the visible parts of `roots`, overlaps between `blocks`, and small taps. */
const check = (page, roots, blocks = []) => page.evaluate(({ roots, blocks }) => {
  const vw = innerWidth, vh = innerHeight, probs = [], small = [];
  // Inside a closed <details> (not its summary) nothing shows, though Chromium still gives it a box.
  const folded = (e) => { const d = e.parentElement?.closest('details:not([open])'); return !!d && !e.closest('summary'); };
  const shown = (e) => { if (!e || e.hidden || folded(e)) return false; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const name = (e) => (e.id ? `#${e.id}` : e.className && typeof e.className === 'string' && e.className.trim() ? `.${e.className.trim().split(/\s+/)[0]}` : e.tagName.toLowerCase());
  const label = (e) => (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 36);
  const inScroller = (e) => { for (let q = e.parentElement; q; q = q.parentElement) { const s = getComputedStyle(q); if (/auto|scroll/.test(s.overflowY) && q.scrollHeight > q.clientHeight + 1) return q; } return null; };
  const inXScroller = (e) => { for (let q = e.parentElement; q; q = q.parentElement) { const s = getComputedStyle(q); if (/auto|scroll/.test(s.overflowX) && q.scrollWidth > q.clientWidth + 1) return q; } return null; };
  const pinned = (e) => { for (let q = e; q; q = q.parentElement) { const p = getComputedStyle(q).position; if (p === 'sticky' || p === 'fixed') return true; } return false; };
  const tapBox = (e, r) => {
    let { left, top, right, bottom } = r;
    const cs = getComputedStyle(e);
    if (cs.position !== 'static') {
      const bw = (k) => parseFloat(cs[k]) || 0;
      for (const ps of ['::before', '::after']) {
        const p = getComputedStyle(e, ps);
        if (p.content === 'none' || p.display === 'none' || p.position !== 'absolute' || p.pointerEvents === 'none') continue;
        const at = (v) => (/px$/.test(v) ? parseFloat(v) : NaN);
        const l = r.left + bw('borderLeftWidth') + at(p.left), rt = r.right - bw('borderRightWidth') - at(p.right);
        const tp = r.top + bw('borderTopWidth') + at(p.top), bt = r.bottom - bw('borderBottomWidth') - at(p.bottom);
        if (!Number.isNaN(l)) left = Math.min(left, l);
        if (!Number.isNaN(rt)) right = Math.max(right, rt);
        if (!Number.isNaN(tp)) top = Math.min(top, tp);
        if (!Number.isNaN(bt)) bottom = Math.max(bottom, bt);
      }
    }
    return { w: right - left, h: bottom - top };
  };
  const mine = (e, hit) => !!hit && (hit === e || e.contains(hit) || hit.contains(e));
  const seen = new Set();
  for (const sel of roots) {
    const root = document.querySelector(sel);
    if (!shown(root)) continue;
    for (const e of [root, ...root.querySelectorAll('*')]) {
      if (seen.has(e) || !shown(e)) continue;
      seen.add(e);
      let a = e, vis = true; while (a && a !== root) { if (!shown(a)) { vis = false; break; } a = a.parentElement; }
      if (!vis) continue;
      const cs = getComputedStyle(e), r = e.getBoundingClientRect();
      const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      const sc = inScroller(e);
      if (own) {
        const t = e.textContent.trim().replace(/\s+/g, ' ').slice(0, 40);
        if (cs.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1) probs.push(`cut (${cs.textOverflow === 'ellipsis' ? 'ellipsis' : 'clipped'}) ${name(e)} "${t}"`);
        if ((r.right > vw + 1 || r.left < -1) && !inXScroller(e)) probs.push(`off the side ${name(e)} "${t}" (${Math.round(r.left)}-${Math.round(r.right)} of ${vw})`);
        if (!sc && (r.bottom > vh + 1 || r.top < -1)) probs.push(`off the top/bottom ${name(e)} "${t}" (${Math.round(r.top)}-${Math.round(r.bottom)} of ${vh})`);
      }
      // An inert button (the town's plates while the Delve sheet is up) takes no taps, so it can't be a trap.
      if (e.matches('button, summary, [role=button], a[href], select, input:not([type=hidden])') && !e.disabled && !e.closest('[inert]')) {
        // Batch 14 fix 5c: a ::before/::after laid over a positioned button widens its tap area (town plates, Omen
        // chips), so the tap size counts that box too.
        const t = tapBox(e, r);
        if (t.w < 44 || t.h < 44) small.push(`${name(e)} "${label(e)}" ${Math.round(t.w)}x${Math.round(t.h)}`);
        // Its middle, if on screen (and inside its scroll box's view), must hit it or its own children. A button
        // wholly behind something (no corner shows either: another pane over it) is out of sight, not a trap; a
        // row scrolled under a sheet's pinned header is the player's scroll. A wrapped link counts its first line.
        const fr = e.getClientRects()[0] || r;
        const x = fr.left + fr.width / 2, y = fr.top + fr.height / 2;
        let inView = x >= 0 && x < vw && y >= 0 && y < vh;
        if (inView && sc) { const s = sc.getBoundingClientRect(); inView = y > s.top && y < s.bottom; }
        if (inView) {
          const hit = document.elementFromPoint(x, y);
          if (hit && !mine(e, hit)) {
            const pts = [[fr.left + 3, fr.top + 3], [fr.right - 3, fr.top + 3], [fr.left + 3, fr.bottom - 3], [fr.right - 3, fr.bottom - 3]];
            const peeks = pts.some(([px, py]) => px >= 0 && px < vw && py >= 0 && py < vh && mine(e, document.elementFromPoint(px, py)));
            if (peeks && !(sc && pinned(hit))) probs.push(`covered ${name(e)} "${label(e)}" by ${name(hit)} "${label(hit).slice(0, 24)}"`);
          }
        }
      }
    }
  }
  const boxes = blocks.flatMap((s) => [...document.querySelectorAll(s)].map((e) => [s, e])).filter(([, e]) => shown(e)).map(([s, e]) => [s, e.getBoundingClientRect()]);
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const [sa, a] = boxes[i], [sb, b] = boxes[j];
    const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (w > 2 && h > 2 && sa !== sb) probs.push(`overlap ${sa} and ${sb} (${Math.round(w)}x${Math.round(h)} px)`);
  }
  return { probs: [...new Set(probs)], small: [...new Set(small)] };
}, { roots, blocks });

const HUD_ROOTS = ['#hud', '#actionbar'];
const HUD_BLOCKS = ['#level', '#hud .row .hp', '#hud .row .stat', '#pauseBtn', '#omenChips > *', '#buffs > *', '#party', '#quests', '#target', '#actionbar', '#banner'];

async function newPage(browser, vp, hero, query) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { if (h) localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(URL0() + query);
  return { ctx, page, errs };
}

async function run(browser, tag) {
  const vp = VIEWS[tag];
  const report = { viewport: vp, screens: {} };
  let n = 0;
  const shoot = async (page, key, roots, blocks) => {
    const file = `${tag}-${String(++n).padStart(2, '0')}-${key}.png`;
    await page.screenshot({ path: path.join(out, file) });
    const r = await check(page, roots, blocks);
    report.screens[key] = { file, ...r };
    log(!r.probs.length, `(${tag}) ${key}: ${r.probs.length ? r.probs.join('; ') : 'clean'}${r.small.length ? ` [small taps ${r.small.length}]` : ''}`);
    return r;
  };
  const closeSheets = (page) => page.evaluate(() => { for (const id of ['sheet', 'settings', 'gen']) { const s = document.getElementById(id); if (s) s.hidden = true; } });

  // 1. A fresh save: the first thing a new player sees.
  {
    const { ctx, page, errs } = await newPage(browser, vp, null, '?seed=7');
    await page.waitForTimeout(4000);
    await shoot(page, 'fresh-first', ['#wake']);
    log(!errs.length, `(${tag}) fresh save: no page errors ${errs.length ? JSON.stringify(errs.slice(0, 2)) : ''}`);
    await ctx.close();
  }

  // 2. The capped hour-10 save: every hub screen.
  const { ctx, page, errs } = await newPage(browser, vp, HERO, '?seed=7');
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.__ember.hub().go('town'));
  await page.waitForTimeout(500);
  await shoot(page, 'town', ['#title', '#tabbar']);

  // The buildings, by tapping their plates (as a player does).
  const plate = async (b) => {
    await closeSheets(page);
    await page.evaluate(() => window.__ember.hub().go('town'));
    await page.waitForTimeout(300);
    const ok = await page.evaluate((b) => { const e = document.querySelector(`.town-plate[data-b="${b}"]`); if (!e) return false; e.click(); return true; }, b);
    await page.waitForTimeout(500);
    return ok;
  };
  if (await plate('forge')) {
    // The Forge plate opens the bags on the item its badge points at (Upgrade or Refire): that card first.
    if (await page.evaluate(() => !document.getElementById('sheet').hidden)) await shoot(page, 'forge-pointed-item', ['#sheet']);
    await closeSheets(page);
    await shoot(page, 'forge-bags', ['#bag']);
    const item = await page.evaluate(() => { const e = document.querySelector('#bagList [data-i]'); if (e) { e.click(); return true; } return false; });
    await page.waitForTimeout(400);
    if (item) await shoot(page, 'forge-item', ['#sheet', '#gen']);
    await closeSheets(page);
    await page.evaluate(() => document.getElementById('bagClose')?.click());
  } else log(false, `(${tag}) no Forge plate`);
  if (await plate('trade')) await shoot(page, 'trade-hall', ['#title', '#tabbar']); else log(false, `(${tag}) no Trade Hall plate`);
  if (await plate('long')) await shoot(page, 'long-hall-coop', ['#title', '#tabbar']); else log(false, `(${tag}) no Long Hall plate`);
  if (await plate('board')) await shoot(page, 'notice-board', ['#sheet']); else log(false, `(${tag}) no Notice Board plate`);
  if (await plate('journal')) {
    for (const p of ['places', 'treasures', 'deeds']) {
      await page.evaluate((p) => window.__ember.hub().openJournal(p), p);
      await page.waitForTimeout(400);
      await shoot(page, `journal-${p}`, ['#sheet']);
    }
  } else log(false, `(${tag}) no Journal plate`);
  await closeSheets(page);

  // The place sheet (Delve tab) and its chips.
  await page.evaluate(() => window.__ember.hub().go('town'));
  await page.waitForTimeout(300);
  await page.evaluate(() => document.getElementById('placePill').click());
  await page.waitForTimeout(500);
  await shoot(page, 'delve-sheet', ['#title', '#tabbar']);
  const chips = await page.evaluate(() => [...document.querySelectorAll('#tiers [data-prep]')].map((b) => b.dataset.prep));
  for (const c of chips) {
    await closeSheets(page);
    await page.evaluate((c) => document.querySelector(`#tiers [data-prep="${c}"]`).click(), c);
    await page.waitForTimeout(400);
    await shoot(page, `chip-${c}`, ['#sheet']);
  }
  await closeSheets(page);

  // Settings, with About and Copy bug report.
  await page.evaluate(() => document.getElementById('setBtn').click());
  await page.waitForTimeout(400);
  await shoot(page, 'settings', ['#settings']);
  await page.evaluate(() => { const b = document.getElementById('bugCopyBtn'); b?.scrollIntoView({ block: 'center' }); });
  await page.waitForTimeout(200);
  await page.evaluate(() => document.getElementById('bugCopyBtn')?.click());
  await page.waitForTimeout(500);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  await shoot(page, 'settings-about', ['#settings']);
  log(/Horders/.test(clip), `(${tag}) Copy bug report copied ${clip.split('\n').length} lines ("${clip.split('\n')[0]}")`);
  await closeSheets(page);

  // 3. The run, in 3D: HUD, a Spark draft, pause, a boss, then the end screens.
  if (RUN) {
    await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 10; h.render(); document.getElementById('startBtn').click(); });
    await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running', null, { timeout: 120000 });
    report.look = await page.evaluate(() => ({ hd2d: !!window.__ember.scene().hd2d }));
    log(NOGL ? !report.look.hd2d : report.look.hd2d, `(${tag}) the run draws in ${report.look.hd2d ? '3D' : '2D'}`);
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 3; });
    const fight = await page.waitForFunction(() => { const s = window.__ember.scene(); const w = s.world; const p = w.player; if (w.enemies.some((e) => e.alive && Math.hypot(e.x - p.x, e.y - p.y) < 220)) { s.warp = 0; return true; } return false; }, null, { timeout: 600000, polling: 200 }).then(() => true, () => false);
    log(fight, `(${tag}) reached a fight`);
    await page.waitForTimeout(600);
    await shoot(page, 'run-hud', HUD_ROOTS, HUD_BLOCKS);
    // A Spark draft, opened the way the game opens one.
    await page.evaluate(() => { const s = window.__ember.scene(); const w = s.world; s.autoPick = false; s.paused = true; w.player.pendingLevels = Math.max(1, w.player.pendingLevels || 0); w.openDraft(); s.hud.draftShownFor = -1; s.hud.showDraft(w); });
    await page.waitForTimeout(600);
    const cards = await page.evaluate(() => document.getElementById('draft').hidden ? 0 : document.querySelectorAll('#cards .card').length);
    log(cards > 0, `(${tag}) a Spark draft shows ${cards} cards`);
    await shoot(page, 'run-draft', ['#draft']);
    await page.evaluate(() => { const s = window.__ember.scene(); const w = s.world; w.player.pendingLevels = 0; w.choices = []; w.state = 'running'; s.paused = false; s.autoPick = true; document.getElementById('draft').hidden = true; });
    await page.evaluate(() => document.getElementById('pauseBtn').click());
    await page.waitForTimeout(500);
    await shoot(page, 'run-pause', ['#pause']);
    await page.evaluate(() => document.getElementById('resumeBtn').click());
    await page.waitForTimeout(300);
    // A boss: straight into the Kiln Mother's room.
    await page.evaluate(() => { const s = window.__ember.scene(); window.__uxEnd ??= s.onEnd; s.scene.restart({ opts: { seed: 7, invulnerable: true, cls: window.__ember.hero().cls ?? 'emberwright', dungeon: 'kiln', route: ['kilnMother'], tier: 10 }, hud: s.hud, onEnd: window.__uxEnd }); });
    await page.waitForTimeout(1500);
    await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running', null, { timeout: 120000 });
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 2; });
    const met = await page.waitForFunction(() => { const s = window.__ember.scene(); const w = s.world; const b = w.enemies.find((e) => e.alive && e.kind === 'kilnMother'); if (b && w.time - b.spawnedAt > 4 && Math.hypot(b.x - w.player.x, b.y - w.player.y) < 300) { s.warp = 0; return true; } return false; }, null, { timeout: 600000, polling: 200 }).then(() => true, () => false);
    log(met, `(${tag}) met the Kiln Mother`);
    await page.waitForTimeout(600);
    await shoot(page, 'run-boss', HUD_ROOTS, HUD_BLOCKS);
    // The win's end screen, as the game draws it.
    await page.evaluate(() => { const s = window.__ember.scene(); s.world.player.invulnerable = false; for (const e of s.world.enemies) if (e.alive && e.def.rank === 'boss') e.hp = 1; s.warp = 2; });
    const won = await page.waitForSelector('#end:not([hidden])', { timeout: 300000 }).then(() => true, () => false);
    if (log(won, `(${tag}) the end screen shows`)) {
      await page.waitForTimeout(1500);
      await shoot(page, 'end-win', ['#end']);
      // A Key win and a loss, drawn on the same end screen (keyparshots.cjs's way).
      for (const kind of ['key', 'loss']) {
        await page.evaluate((kind) => {
          const sc = window.__ember.scene(); const w = sc.world; const hero = window.__ember.hero();
          w.victory = kind !== 'loss'; w.state = 'ended'; w.time = kind === 'loss' ? 130 : 111;
          const worn = new Set(Object.values(hero.equipped));
          const items = kind === 'loss' ? [] : hero.inventory.filter((i) => !worn.has(i.id)).slice(-3);
          const rewards = { heroXp: 0, items, levelsGained: 0, carriedEmbers: 22, keyFrom: 10, keyTo: kind === 'loss' ? 9 : 12, keyEmbers: kind === 'loss' ? 40 : 80 };
          if (kind === 'loss') { delete rewards.keyFrom; delete rewards.keyTo; delete rewards.keyEmbers; }
          sc.hud.showEnd(w, rewards, hero);
          document.getElementById('end').scrollTo(0, 0);
        }, kind);
        await page.waitForTimeout(1200);
        await shoot(page, `end-${kind}`, ['#end']);
      }
    }
  }
  log(!errs.length, `(${tag}) hour-10 save: no page errors ${errs.length ? JSON.stringify(errs.slice(0, 3)) : ''}`);
  await ctx.close();

  // 4. The Seal sheet (tier-6 save, the store faked).
  {
    const { ctx, page, errs } = await newPage(browser, vp, SEALHERO, '?seed=7&seal=1&store=fake');
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.__ember.hub().openSeal());
    await page.waitForTimeout(800);
    await shoot(page, 'seal-sheet', ['#sheet']);
    log(!errs.length, `(${tag}) Seal save: no page errors ${errs.length ? JSON.stringify(errs.slice(0, 2)) : ''}`);
    await ctx.close();
  }
  fs.writeFileSync(path.join(out, `${tag}-report.json`), JSON.stringify(report, null, 1));
}

(async () => {
  const browser = await chromium.launch({ args: GL });
  try { for (const tag of Object.keys(VIEWS)) if (!want.size || want.has(tag)) await run(browser, tag); } finally { await browser.close(); srv.close(); }
  fs.writeFileSync(path.join(out, 'results.txt'), results.join('\n') + '\n');
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
