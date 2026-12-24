// Batch 18 step 5, part 3: the First Seal's sheet and the pause menu's Settings in the win screen's hand. The sheet in every
// state (?seal=1: nothing on sale; ?store=fake: a price, Restore's answer, then broken by a real tap on Break the Seal), the
// Seal's row and sealed tier on the Delve sheet, and pause's Settings from its first row to its last word.
// Checks: tools/handlook.cjs (our own fonts, cut or faint words, buttons under 40 px, font-drawn marks, sideways scroll),
// words under 16 px, round corners and soft shadows, the sheet's buttons under 44 px, Break the Seal and Not now
// on the screen as the sheet opens, and no page error.
// Usage: npm run build && node tools/sealhand.cjs <outDir>   (KINDS=seal,pause VPS=390x844,320x568L DIST=dist DSF=1 JOBS=4)
// Under a minute.
const { chromium } = require('playwright');
const { look } = require('./handlook.cjs');
const { runStarted } = require('./runlib.cjs');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/sealhand');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const VPS = (process.env.VPS || '390x844,393x690,430x932,375x667,320x568,568x320,844x390,390x844L,320x568L,1280x800').split(',');
const KINDS = (process.env.KINDS || 'seal,pause').split(',');
const T6 = { ...JSON.parse(fs.readFileSync(path.join(__dirname, 'heroes/matrix/emberwright/hero-t6.json'), 'utf8')), maxTier: 7, lastTier: 6 };
let bad = 0, seen = 0;

/** In the page: small words, round corners and soft shadows inside `sel`. */
function old(sel) {
  const f = new Set();
  for (const e of document.querySelectorAll(`${sel}, ${sel} *`)) {
    if (!e.checkVisibility() || e.closest('svg')) continue;
    const c = getComputedStyle(e), name = e.className || e.id || e.tagName;
    if (parseFloat(c.borderTopLeftRadius) > 0) f.add(`round corner: ${name}`);
    if (c.boxShadow !== 'none' && c.boxShadow.split(/,(?![^(]*\))/).some((s) => parseFloat(s.match(/-?[\d.]+px/g)[2]) > 0)) f.add(`soft shadow: ${name}`);
    if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(c.fontSize) < 16) f.add(`small words (${c.fontSize}): ${e.textContent.trim().slice(0, 24)}`);
    if (e.matches('.sbtn') && e.getBoundingClientRect().height < 43.5) f.add(`button under 44 px: ${e.textContent.trim().slice(0, 20)}`);
  }
  return [...f];
}

(async () => {
  const b = await chromium.launch();
  const jobs = VPS.flatMap((v) => KINDS.map((k) => [v, k]));
  const run = async ([v, kind]) => {
    const large = v.endsWith('L'), [w, h] = v.replace('L', '').split('x').map(Number), wide = w > 899 && h > 599;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +(process.env.DSF || 1), isMobile: !wide, hasTouch: !wide, reducedMotion: 'reduce' });
    await ctx.route(/supabase\.co|challenges\.cloudflare\.com/, (r) => r.abort());
    await ctx.addInitScript(([s, l]) => { localStorage.setItem('horders.hero.v1', JSON.stringify(s)); if (l) localStorage.setItem('horders.display.v1', JSON.stringify({ text: 'large' })); }, [T6, large]);
    const page = await ctx.newPage(); const errs = [];
    // The network is cut off on purpose, and the game says so with these two.
    page.on('pageerror', (e) => { if (!/^signal (error|timeout)$/.test(e.message)) errs.push(e.message); });
    const load = async (q) => {
      await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&god=1&hd2d=0${q}`);
      await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
      await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400);
    };
    const still = () => page.waitForFunction(() => !document.getAnimations().some((x) => x.playState === 'running' && x.effect.getComputedTiming().iterations !== Infinity), null, { polling: 60 });
    const judge = async (name, sel, extra = []) => {
      await still();
      const r = await page.evaluate(([src, a, p]) => (0, eval)(`(${src})`)(a, p), [look.toString(), sel, !wide]);
      const f = [...extra, ...await page.evaluate(old, sel), ...errs]; seen++;
      for (const [k, l] of Object.entries({ 'not our font': r.fonts, cut: r.cut, 'small button': r.small, 'font mark': r.marks, 'faint words': r.faint })) if (l.length) f.push(`${k}: ${l.slice(0, 6).join(' | ')}`);
      if (r.wide) f.push('sideways scroll');
      if (!r.words) f.push('no words seen');
      if (f.length) bad++;
      console.log(`${f.length ? 'FAIL' : 'ok  '} ${v} ${name}${f.length ? `\n       ${f.slice(0, 12).join('\n       ')}` : ''}`);
      await page.screenshot({ path: `${out}/${v}-${name}.png` });
    };
    /** Break the Seal and Not now are whole on the screen as the sheet opens, wherever it is scrolled to. */
    const foot = async () => { await still(); return page.evaluate(() => ['.seal-buy', '.seal-no'].filter((q) => { const r = document.querySelector(`#sheetBody ${q}`).getBoundingClientRect(), y = r.top + r.height / 2; return r.top < 0 || r.bottom > innerHeight + 0.5 || !document.elementFromPoint(r.left + r.width / 2, y)?.closest(q); }).map((q) => `${q} is not on the screen`)); };
    const at = (sel, block = 'center') => page.evaluate(([s, k]) => document.querySelector(s).scrollIntoView({ block: k }), [sel, block]);
    if (kind === 'seal') {
      await load('&seal=1');
      await page.evaluate(() => window.__ember.hub().go('delve')); await page.waitForTimeout(300);
      await at('#tiers .seal-row-btn'); await judge('delve', '#tiers .seal-row-btn');
      await at('.sealed-tier'); await judge('tier', '.sealed-tier');
      await page.evaluate(() => document.querySelector('.seal-row-btn').click());
      await judge('sheet', '#sheet', await foot());
      await at('#sheetBody .seal-restore', 'end'); await judge('sheet-end', '#sheet');
      await page.click('#sheetBody [data-seal-restore]');
      await at('#sealMsg'); await judge('restore', '#sheet', await page.evaluate(() => (/nothing to restore/.test(document.getElementById('sealMsg').textContent) ? [] : ['Restore says nothing'])));
      await load('&seal=1&store=fake');
      await page.evaluate(() => window.__ember.hub().openSeal());
      await page.waitForFunction(() => document.querySelector('#sheetBody .seal-buy').getAttribute('aria-disabled') === 'false');
      await judge('price', '#sheet', await foot());
      await page.click('#sheetBody .seal-buy');
      await page.waitForSelector('#sheetBody .seal-sheet.broken');
      await judge('broken', '#sheet', await page.evaluate(() => (/Every door is open/.test(document.querySelector('.seal-opened').textContent) ? [] : ['no news that it broke'])));
      await at('#sheetBody .seal-no', 'end'); await judge('broken-end', '#sheet');
    } else {
      await load('');
      await page.evaluate(() => { const g = window.__ember.hub(); g.dungeon = 'kiln'; g.tier = 3; g.render(); document.getElementById('startBtn').click(); });
      await runStarted(page, { ticks: 5, timeout: 90000 });
      await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = false; s.autoPick = false; s.paused = true; s.hud.hideDraft(); s.hud.setPaused(true, s.world); });
      await page.evaluate(() => { document.querySelector('#pause .psettings').open = true; });
      await at('#pause .psettings', 'start'); await judge('pause-top', '#pause');
      await at('#pauseOpts', 'end'); await judge('pause-mid', '#pause');
      await at('#pauseCredits', 'end'); await judge('pause-end', '#pause');
    }
    await ctx.close();
  };
  await Promise.all(Array.from({ length: +(process.env.JOBS || 4) }, async () => { while (jobs.length) { const j = jobs.shift(); try { await run(j); } catch (e) { bad++; console.log(`FAIL ${j.join(' ')}: ${e.message.slice(0, 300)}`); } } }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : `ALL PASS (${seen} screens)`);
  process.exit(bad ? 1 : 0);
})();
