// Batch 16 step 5zp (5zl panel, 20 Dec 2026): the small things, shot and checked at 320x568 with Large text.
//   names  "Hound!" then "Hound ×2!" 0.8 s later: one float, retold in place; another name then floats clear above it
//   fit    a long boss call-out ("The Banked Queen grows restless!") near the view's edge stays whole inside the view
//   maxhp  max health falls with a Relic pick (Spare Wick): "Max health A → B: Spare Wick" floats over the hero
//   heat   the first "Needs N Heat" tap also shows the line on what fills Heat (coach heatHow)
//   toast  a loot toast's long name ("Furnace-Kept Greatshield") shows whole, broken only between words (3 lines at most), "to bags" still shows
//   end    a win at the Deeper Door offer: scrolled to the bottom, the Deeper Door text ends above the sticky buttons
//   chip   a save one delve in (hero page not open): the hub hero chip is drawn shut
// Fails on a page error or a check below. Usage: npx vite build && node tools/smallthings5zp.cjs <outDir>
//   (KINDS=names,fit,...  SIZE=320x568  TEXT=large|normal)
const { chromium } = require('playwright');
const { runStarted } = require('./runlib.cjs');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/smallthings5zp');
fs.mkdirSync(out, { recursive: true });
const hero = fs.readFileSync(path.resolve('tools/heroes/hero-h10-keys.json'), 'utf8');
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
const KINDS = process.env.KINDS ? process.env.KINDS.split(',') : ['names', 'fit', 'maxhp', 'heat', 'toast', 'end', 'chip'];
const [W, H] = (process.env.SIZE || '320x568').split('x').map(Number);
const TEXT = process.env.TEXT || 'large';

(async () => {
  const b = await chromium.launch();
  let bad = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  for (const kind of KINDS) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    let save = hero;
    if (kind === 'chip') { const h = JSON.parse(hero); Object.assign(h, { cls: 'emberwright', runs: 1, wins: 1, level: 2, maxTier: 1, roster: {} }); save = JSON.stringify(h); }
    await ctx.addInitScript(([s, text]) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.clear(); localStorage.setItem('horders.hero.v1', s); sessionStorage.setItem('seeded', '1');
      localStorage.setItem('horders.display.v1', JSON.stringify({ text }));
    }, [save, TEXT]);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0&god=1${kind === 'heat' ? '&tips=1' : ''}`);
    await page.waitForFunction(() => !!window.__ember?.hub());
    await page.waitForTimeout(800);
    const tag = `${W}x${H}-${TEXT}-${kind}`;
    const shot = (n = '') => page.screenshot({ path: path.join(out, `${tag}${n}.png`) });
    const startRun = async () => {
      await page.evaluate(() => { const hb = window.__ember.hub(); hb.dungeon = 'kiln'; hb.tier = 15; hb.render(); document.getElementById('startBtn').click(); });
      await runStarted(page);
      // Events pushed here land on the next step, as the sim's own do.
      await page.evaluate(() => {
        const w = window.__ember.scene().world; const step = w.step.bind(w); window.__inj = [];
        w.step = (...a) => { const r = step(...a); if (window.__inj.length) for (const f of window.__inj.splice(0)) f(w); return r; };
      });
    };
    const inject = (fn) => page.evaluate((src) => { window.__inj.push(new Function('w', src)); }, fn);
    const floats = () => page.evaluate(() => window.__ember.scene().floats.filter((f) => f.life > 0).map((f) => ({ t: f.txt.text, x: Math.round(f.txt.x), y: Math.round(f.txt.y), w: Math.round(f.txt.displayWidth), h: Math.round(f.txt.displayHeight) })));
    const gameWait = async (sec) => { const t0 = await page.evaluate(() => window.__ember.scene().world.time); await page.waitForFunction((t) => window.__ember.scene().world.time >= t, t0 + sec, { timeout: 20000 }); };
    if (kind === 'names') {
      await startRun();
      await inject("w.events.push({ type: 'playerHurt', amount: 40, hero: w.acting, name: 'Hound!' })");
      await gameWait(0.8);
      await inject("w.events.push({ type: 'playerHurt', amount: 40, hero: w.acting, name: 'Hound ×2!' })");
      await gameWait(0.2);
      const a = await floats();
      await inject("w.events.push({ type: 'playerHurt', amount: 40, hero: w.acting, name: 'Ground Pound!' })");
      await gameWait(0.25);
      await page.evaluate(() => window.__ember.scene().scene.pause());
      const c = await floats();
      await shot();
      const hound = a.filter((f) => /^Hound/.test(f.t));
      ok(hound.length === 1 && hound[0].t === 'Hound ×2!', `(${tag}) one Hound name, retold: ${JSON.stringify(hound)}`);
      const h2 = c.find((f) => f.t === 'Hound ×2!'), gp = c.find((f) => f.t === 'Ground Pound!');
      // Step 5zt: a name that would sit on the Halls way-on arrow or door guard chevron steps past it, so the second
      // name can end up under the first (at 320 the run's first arrow is right over the hero): clear of it is the check.
      ok(!!h2 && !!gp && (gp.y + gp.h / 2 <= h2.y - h2.h / 2 + 2 || gp.y - gp.h / 2 >= h2.y + h2.h / 2 - 2), `(${tag}) Ground Pound clear of Hound ×2 ${JSON.stringify({ h2, gp })}`);
    } else if (kind === 'fit') {
      await startRun();
      await page.evaluate(() => {
        const s = window.__ember.scene(); const v = s.cameras.main.worldView; const p = s.world.player;
        s.floatText(v.x + 20, p.y - 60, 'The Banked Queen grows restless!', '#ff6a5a', 18);
      });
      await gameWait(0.3);
      // The view as it is on the paused frame: read before the wait, the camera's drift failed this by a pixel, 2 of 6 runs.
      const r = await page.evaluate(() => { const s = window.__ember.scene(); s.scene.pause(); const v = s.cameras.main.worldView; return { vx: Math.floor(v.x), vr: Math.ceil(v.right) }; });
      const f = (await floats()).find((q) => /restless/.test(q.t));
      await shot();
      ok(!!f && f.x - f.w / 2 >= r.vx && f.x + f.w / 2 <= r.vr, `(${tag}) call-out inside the view ${JSON.stringify({ f, ...r })}`);
    } else if (kind === 'maxhp') {
      await startRun();
      await inject("const p = w.player; p.maxHp = Math.round(p.maxHp * 0.85); p.hp = Math.min(p.hp, p.maxHp); w.events.push({ type: 'relic', id: 'spareWick', hero: w.acting, x: p.x, y: p.y, picked: true })");
      await gameWait(0.3);
      await page.evaluate(() => window.__ember.scene().scene.pause());
      const f = (await floats()).find((q) => /^Max health/.test(q.t));
      await shot();
      ok(!!f && /→ \d+: Spare Wick$/.test(f.t), `(${tag}) ${JSON.stringify(f)}`);
    } else if (kind === 'heat') {
      await startRun();
      await page.evaluate(() => { const s = window.__ember.scene(); s.world.player.heat = 0; s.world.player.cds = [0, 0, 0, 0]; });
      await page.evaluate(() => { const s = window.__ember.scene(); s.world.player.heat = 0; s.cast(0); });
      await gameWait(0.3);
      const r = await page.evaluate(() => { const t = document.getElementById('coach'); return { note: window.__ember.scene().abNoteText, coach: t ? t.innerText.replace(/\s+/g, ' ') : '' }; });
      await page.evaluate(() => window.__ember.scene().scene.pause());
      await shot();
      ok(/^Needs \d+ Heat$/.test(r.note) && /Heat fills on its own/.test(r.coach), `(${tag}) ${JSON.stringify(r)}`);
    } else if (kind === 'toast') {
      await startRun();
      const r = await page.evaluate((name) => {
        const s = window.__ember.scene(); s.scene.pause();
        const it = { ...window.__ember.hero().inventory[0], name, rarity: 'common' };
        s.hud.toast(it, false, 0);
        const t = document.querySelector('#toasts .toast'); const nm = t.querySelector('b'); const ts = t.querySelector('.ts');
        const box = t.getBoundingClientRect(), tr = ts.getBoundingClientRect();
        const lh = parseFloat(getComputedStyle(nm).fontSize) * 1.15; return { whole: nm.scrollWidth <= nm.clientWidth + 1 && nm.scrollHeight <= nm.clientHeight + 1, lines: Math.round(nm.getBoundingClientRect().height / lh), tsShows: tr.width > 0 && tr.right <= box.right + 1, h: Math.round(box.height) };
      }, process.env.TOAST_NAME || 'Furnace-Kept Greatshield');
      await shot();
      ok(r.whole && r.tsShows && r.lines <= 3, `(${tag}) toast ${JSON.stringify(r)}`);
    } else if (kind === 'end') {
      await startRun();
      const r = await page.evaluate(async () => {
        const sc = window.__ember.scene(); const w = sc.world; const hero = window.__ember.hero();
        w.victory = true; w.state = 'ended'; w.time = 111;
        const worn = new Set(Object.values(hero.equipped));
        const items = hero.inventory.filter((i) => !worn.has(i.id)).slice(-5);
        sc.scene.pause();
        const rw = { heroXp: 0, items, levelsGained: 0, carriedEmbers: 22 };
        sc.hud.showEnd(w, rw, hero);
        sc.hud.deeperCard(w, rw);
        document.getElementById('endDeeper').hidden = false;
        await new Promise((res) => setTimeout(res, 500));
        // Whichever box scrolls the end screen (the overlay or its wrap).
        let end = document.getElementById('rewards');
        while (end && !(end.scrollHeight > end.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(end).overflowY))) end = end.parentElement;
        end = end || document.scrollingElement;
        end.scrollTo(0, end.scrollHeight);
        await new Promise((res) => setTimeout(res, 400));
        const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none';
        const foot = document.querySelector('#end .end-foot').getBoundingClientRect();
        const kids = [...document.querySelectorAll('#end .endwrap > *:not(.end-foot)')].filter(vis);
        const deeper = document.getElementById('endDeeper');
        const lastBottom = Math.max(...kids.filter((e) => !e.closest('.end-foot')).map((e) => e.getBoundingClientRect().bottom));
        return { deeper: vis(deeper), deeperBottom: deeper && vis(deeper) ? Math.round(deeper.getBoundingClientRect().bottom) : -1, lastBottom: Math.round(lastBottom), footTop: Math.round(foot.top), scrolled: Math.round(end.scrollTop), max: end.scrollHeight - end.clientHeight };
      });
      await shot();
      ok((r.deeper ? r.deeperBottom : r.lastBottom) <= r.footTop + 1, `(${tag}) end screen at the bottom: content ends ${r.deeper ? r.deeperBottom : r.lastBottom}, buttons start ${r.footTop} ${JSON.stringify(r)}`);
    } else if (kind === 'chip') {
      await page.waitForTimeout(400);
      const r = await page.evaluate(() => { const c = document.getElementById('heroChip'); return { shown: !c.hidden, shut: c.classList.contains('shut'), opacity: getComputedStyle(c).opacity }; });
      await shot();
      ok(r.shown && r.shut && Number(r.opacity) < 0.8, `(${tag}) hero chip before the hero page ${JSON.stringify(r)}`);
    }
    ok(errs.length === 0, `(${tag}) no page errors ${errs.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }
  await b.close();
  srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
