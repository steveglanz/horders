// Batch 18 step 5, part 1: the title, the Spark cards and pause in the win screen's hand. Opens each on phones both ways up
// (Large text on three of them) and a wide screen, in every state they have: the title, her two lines, the retry card;
// the opening's first pick, a plain pick, a play-changer with a Fusion part and a Blueprint, a deal with one card taken,
// the Relic pair, waiting for the party; pause early (no Sparks) and late (Omens, a Relic, many Sparks), and its Settings.
// Checks: every visible word is in one of our own fonts; no word is cut, off the screen's side or outside its card; the
// title's words don't touch each other; all the cards show without a scroll (the L sizes may scroll); Resume is on the
// screen as pause opens; every button is 44 px tall or more; no page error.
// Usage: npm run build && node tools/oldlook18s5.cjs <outDir>   (KINDS=title,draft,pause VPS=390x844,320x568L DIST=dist DSF=1 LOOK=3d)
// About a minute.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/oldlook18s5');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const VPS = (process.env.VPS || '390x844,393x690,375x667,320x568,844x390,568x320,390x844L,320x568L,568x320L,1280x800').split(',');
const KINDS = (process.env.KINDS || 'title,draft,pause').split(',');
const T4 = JSON.parse(fs.readFileSync(path.join(__dirname, 'heroes/hero-t4.json'), 'utf8'));
// A play-changer; a Fusion's two halves (hold the first, meet the second); a card with long words; two Relics.
const IDS = ['conflagration', ['phoenixLance', 'quickcast'], 'cinderSkin', ['wetRag', 'spareWick']];
const LATE = { omens: ['kindledDead', 'sharedPain', 'volatileGround'], heat: 'quickStudy', talents: ['searingBurn', 'kindledGround', 'extraOrb', 'quickcast', 'mend', 'conflagration', 'emberRain'] };
let bad = 0, seen = 0;

/** In the page: what is wrong with the words and buttons inside `root`. */
function look({ root, fit, first }) {
  const OURS = /^["']?Wick (Sign|Text|Body|Head)/, el = document.querySelector(root), vw = document.documentElement.clientWidth, vh = innerHeight;
  const f = new Set(); let words = 0;
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode, p = n.parentElement, t = n.textContent.trim().slice(0, 28);
    if (!t || !p.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || p.closest('option')) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    const b = r.getBoundingClientRect();
    if (!b.width) continue;
    words++;
    const font = getComputedStyle(p).fontFamily;
    if (!OURS.test(font)) f.add(`not our font (${font.split(',')[0]}): ${t}`);
    if (b.left < -0.5 || b.right > vw + 0.5) f.add(`off the side: ${t}`);
    for (let q = p; q && q !== el.parentElement; q = q.parentElement) {
      const o = getComputedStyle(q), c = q.getBoundingClientRect();
      if ((o.overflowX !== 'visible' || o.clipPath !== 'none' || q.matches('.card, button, .wake-line')) && (b.right > c.right + 0.5 || b.left < c.left - 0.5)) f.add(`cut: ${t}`);
      // 4 px: a line box is a little taller than its letters.
      if (q.matches('.card, button, .wake-line') && (b.bottom > c.bottom + 4 || b.top < c.top - 4)) f.add(`taller than its box: ${t}`);
    }
  }
  if (!words) f.add('no words seen');
  if (el.scrollWidth > el.clientWidth + 1) f.add('sideways scroll');
  if (fit && el.scrollHeight > el.clientHeight + 1) f.add(`scrolls by ${el.scrollHeight - el.clientHeight}`);
  if (first) { const b = document.querySelector(first).getBoundingClientRect(); if (b.top < 0 || b.bottom > vh + 0.5) f.add(`${first} is off the screen`); }
  for (const b of el.querySelectorAll('button, summary')) if (b.checkVisibility() && b.getBoundingClientRect().height < 43.5) f.add(`small button: ${b.textContent.trim().slice(0, 20)} ${Math.round(b.getBoundingClientRect().height)}`);
  if (root === '#wake') {
    const on = [...el.querySelectorAll('h1, .wake-tap, .wake-line, .wake-credit, .wr-title, .wr-line, .wr-btn')].filter((e) => e.checkVisibility({ opacityProperty: true })).map((e) => [e.className || 'h1', e.getBoundingClientRect()]);
    on.forEach(([a, r], i) => on.slice(i + 1).forEach(([b, q]) => { if (r.left < q.right && q.left < r.right && r.top < q.bottom - 1 && q.top < r.bottom - 1) f.add(`${a} touches ${b}`); }));
  }
  return [...f];
}

(async () => {
  const b = await chromium.launch();
  const jobs = VPS.flatMap((v) => KINDS.map((k) => [v, k]));
  const run = async ([v, kind]) => {
    const large = v.endsWith('L'), [w, h] = v.replace('L', '').split('x').map(Number), wide = w > 899 && h > 599;
    const open = async (hero) => {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +(process.env.DSF || 1), isMobile: !wide, hasTouch: !wide, reducedMotion: 'reduce' });
      await ctx.route(/supabase\.co|challenges\.cloudflare\.com/, (r) => r.abort());
      await ctx.addInitScript(([s, l]) => { if (s) localStorage.setItem('horders.hero.v1', JSON.stringify(s)); if (l) localStorage.setItem('horders.display.v1', JSON.stringify({ text: 'large' })); }, [hero, large]);
      const page = await ctx.newPage(); page.errs = []; page.on('pageerror', (e) => page.errs.push(e.message));
      await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&god=1&hd2d=${process.env.LOOK === '3d' ? 1 : 0}`);
      await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
      await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400);
      return page;
    };
    const judge = async (page, name, q) => {
      await page.waitForTimeout(500); // the cards have been dealt
      const f = [...await page.evaluate(look, q), ...page.errs]; seen++;
      if (f.length) bad++;
      const over = await page.evaluate((r) => { const e = document.querySelector(r); return e.scrollHeight - e.clientHeight; }, q.root);
      console.log(`${f.length ? 'FAIL' : 'ok  '} ${v} ${name}${over > 1 ? ` (scrolls ${over} px)` : ''}${f.length ? `\n       ${f.slice(0, 8).join('\n       ')}` : ''}`);
      await page.screenshot({ path: `${out}/${v}-${name}.png` });
    };
    if (kind === 'title') {
      const page = await open(null), q = { root: '#wake', fit: true };
      await judge(page, 'title', q);
      for (const n of [1, 2]) { await page.mouse.click(w / 2, h / 2); await page.waitForTimeout(1300); await judge(page, `line${n}`, q); }
      await page.context().close();
      const again = await open({ ...T4, level: 1, xp: 0, runs: 0, wins: 0, maxTier: 1, openingLosses: 1 });
      await judge(again, 'retry', q);
      return again.context().close();
    }
    const page = await open(T4);
    await page.evaluate(() => { const g = window.__ember.hub(); g.dungeon = 'kiln'; g.tier = 3; g.render(); document.getElementById('startBtn').click(); });
    await runStarted(page, { ticks: 5, timeout: 90000 });
    if (process.env.LOOK === '3d') await page.waitForFunction(() => window.__ember.look3d(), null, { timeout: 90000 });
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = false; s.autoPick = false; s.paused = true; });
    if (kind === 'draft') {
      const deal = (name) => page.evaluate((n) => {
        const s = window.__ember.scene(), w = s.world, hud = s.hud, p = w.player, id = (x) => ({ id: x, nextRank: (w.talents[x] ?? 0) + 1 });
        if (n !== 'taken') { hud.hideDraft(); p.dealTook = undefined; }
        hud.bpMark = () => ''; w.firstDelve = n === 'first'; p.level = n === 'first' ? 2 : 4; p.pendingLevels = 1; p.dealTakes = 1; p.relicSwap = false; w.talents = {};
        hud.draftShownFor = -1; hud.draftRun = null;
        const base = window.__cards ??= (() => { w.choices = []; w.openDraft(); return w.choices.map((c) => c.id); })();
        w.state = 'draft';
        if (n === 'relic') w.choices = ['a', 'b'].map((_, i) => ({ id: base[0], nextRank: 1, relic: window.__relics[i] }));
        else if (n === 'wait') w.choices = [];
        else if (n === 'changer') { w.talents = { [window.__part[0]]: 1 }; hud.bpMark = (x) => (x === window.__part[1] ? 'Blueprint' : ''); w.choices = [id(window.__change), id(window.__part[1]), id(window.__long)]; }
        else if (n === 'taken') { p.dealTook = w.choices[0]?.id ?? base[0]; p.dealTakes = 1; w.talents = { [p.dealTook]: 1 }; w.choices = base.map(id); }
        else { if (n === 'plain') p.dealTakes = 2; w.choices = base.map(id); }
        hud.showDraft(w);
      }, name);
      // The ids the deals use, from the game's own tables.
      await page.evaluate(([c, p, l, r]) => Object.assign(window, { __change: c, __part: p, __long: l, __relics: r }), IDS);
      for (const n of ['first', 'plain', 'taken', 'changer', 'relic', 'wait']) { await deal(n); await judge(page, `draft-${n}`, { root: '#draft', fit: !large }); }
    } else {
      const pause = (late) => page.evaluate(([on, c, r]) => {
        const s = window.__ember.scene(), w = s.world, hud = s.hud;
        if (on) { w.omens = c.omens; w.heat = c.heat; w.player.relic = r; w.talents = Object.fromEntries(c.talents.map((t, i) => [t, 1 + i % 2])); hud.showOmens(w); }
        hud.setPaused(false, w); hud.setPaused(true, w); document.getElementById('pause').scrollTop = 0;
      }, [late, LATE, IDS[3][0]]);
      await pause(false); await judge(page, 'pause-early', { root: '#pause', first: '#resumeBtn' });
      await pause(true); await judge(page, 'pause-late', { root: '#pause', first: '#resumeBtn' });
      await page.evaluate(() => { const d = document.querySelector('.psettings'); d.open = true; d.scrollIntoView(); });
      await judge(page, 'pause-settings', { root: '#pause' });
    }
    await page.context().close();
  };
  await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) { const j = jobs.shift(); try { await run(j); } catch (e) { bad++; console.log(`FAIL ${j.join(' ')}: ${e.message.split('\n')[0]}`); } } }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED of ${seen}` : `ALL PASS (${seen} screens)`);
  process.exit(bad ? 1 : 0);
})();
