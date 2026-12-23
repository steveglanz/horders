// Batch 17 step 6b: Bags, the Forge and the Journal in the win screen's hand. Opens the Bags (top and end), a worn and a
// spare item's sheet, Salvage all and the Journal's three pages on phone sizes (Large text at three of them) and two wide
// screens, on a mid save and a late one (full bags, Craft, Blueprints, Treasures).
// Checks: every visible word is in a pixel font; nothing is cut or off the screen; no two buttons' words overlap; every
// button is 40 px or taller on a phone; no sideways scroll; no font-drawn mark (tick, cross, star, chevron);
// no words fainter than 3.5 to 1 on their plate; no page error.
// Usage: npm run build && node tools/bagshand.cjs <outDir>   (VPS=390x844,320x568L  SAVES=mid,late  DIST=dist  JOBS=4)
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots/bagshand';
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
const VPS = (process.env.VPS || '390x844,393x690,430x932,375x667,320x568,568x320,390x844L,375x667L,320x568L,1440x900,1024x700').split(',');
const read = (f) => JSON.parse(fs.readFileSync(`tools/heroes/${f}.json`, 'utf8'));
// mid: tier 4's worn six and nine spares. late: ten hours in, its good pieces and forty spares, two Craft ranks, embers to spend.
const keys = read('hero-h10-keys');
const worn = new Set(Object.values(keys.equipped));
const good = keys.inventory.filter((i) => worn.has(i.id) || !/^(common|uncommon|rare)$/.test(i.rarity));
const plain = keys.inventory.filter((i) => !good.includes(i));
const t4 = read('hero-t4');
const SAVES = {
  mid: { ...t4, embers: 64, inventory: [...t4.inventory, ...plain.slice(0, 9).map((i, k) => ({ ...i, id: `spare-${k}`, ilvl: 3 }))] },
  late: { ...keys, cls: 'emberwright', embers: 4120, craft: 2, inventory: [...good, ...plain.slice(0, 40)] },
};
const saves = (process.env.SAVES || 'mid,late').split(',');
let bad = 0;

/** Runs in the page: fonts, cut words, small buttons and font-drawn marks inside `root`. */
function look(sel, phone) {
  const PIX = /^["']?(Jersey 10|Pixelify Sans|Silkscreen)/;
  const root = document.querySelector(sel);
  const vw = document.documentElement.clientWidth;
  const fonts = new Set(), cut = new Set(), small = new Set(), marks = new Set(), faint = new Set(); let words = 0;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode, el = n.parentElement, t = n.textContent.trim();
    if (!t || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    words++;
    const cs = getComputedStyle(el);
    if (!PIX.test(cs.fontFamily)) fonts.add(`${el.className || el.id || el.tagName}: ${cs.fontFamily.split(',')[0]} "${t.slice(0, 24)}"`);
    // Words against the flat colour behind them (a gradient's own colour counts when it has one).
    for (let p = el; p; p = p.parentElement) {
      const c = getComputedStyle(p).backgroundColor.match(/[\d.]+/g).map(Number);
      if (c.length > 3 && c[3] < 1) continue;
      const lum = (q) => q.slice(0, 3).map((x) => x / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((a, x, i) => a + x * [0.2126, 0.7152, 0.0722][i], 0);
      const fg = cs.color.match(/[\d.]+/g).map(Number);
      if (cs.color.startsWith('rgb') && getComputedStyle(p).backgroundColor.startsWith('rgb')) { const [a, b] = [lum(fg), lum(c)].sort((x, y) => y - x); if ((a + 0.05) / (b + 0.05) < 3.5) faint.add(`${t.slice(0, 20)} ${((a + 0.05) / (b + 0.05)).toFixed(1)}`); }
      break;
    }
    if (/[✓✔✗❖◆★☆›‹→▲▼]|\p{Extended_Pictographic}/u.test(t)) marks.add(t.slice(0, 20));
    const r = document.createRange(); r.selectNodeContents(n);
    const box = r.getBoundingClientRect();
    if (box.left < -0.5 || box.right > vw + 0.5) cut.add(`off screen: ${t}`);
    for (let p = el; p && p !== root.parentElement; p = p.parentElement) {
      const b = p.getBoundingClientRect(), o = getComputedStyle(p);
      if ((o.overflowX !== 'visible' || o.clipPath !== 'none') && (box.right > b.right + 0.5 || box.left < b.left - 0.5)) cut.add(`cut: ${t}`);
      if (p.matches('button, .pill, .gtile, .bp-e, .seen-e, .item, .itile') && (box.right > b.right + 0.5 || box.left < b.left - 0.5 || box.bottom > b.bottom + 4 || box.top < b.top - 4)) cut.add(`over its plate: ${t}`);
    }
  }
  if (phone) for (const b of root.querySelectorAll('button, summary')) {
    const r = b.getBoundingClientRect();
    if (r.width && (r.height < 40 || r.width < 40)) small.add(`${b.textContent.trim().slice(0, 20) || b.id} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  return { words, fonts: [...fonts], cut: [...cut], small: [...small], marks: [...marks], faint: [...faint], wide: document.documentElement.scrollWidth > vw + 1 || [root, ...root.querySelectorAll('#sheetBody, .sheet-panel, #bagList')].some((e) => e.scrollWidth > e.clientWidth + 1) };
}
(async () => {
  const b = await chromium.launch();
  const jobs = VPS.flatMap((v) => saves.map((s) => [v, s]));
  const run = async ([v, s]) => {
    const large = v.endsWith('L'); const [w, h] = v.replace('L', '').split('x').map(Number); const wide = w > 899 && h > 599;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: Number(process.env.DPR || 1), isMobile: !wide, hasTouch: !wide, reducedMotion: 'reduce' });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const errs = [];
    await ctx.addInitScript(([hero, lg]) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('horders.hero.v1', JSON.stringify(hero));
      if (lg) localStorage.setItem('horders.textsize', 'large');
    }, [SAVES[s], large]);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub());
    if (large) await page.evaluate(() => { document.body.classList.add('text-large'); dispatchEvent(new Event('resize')); });
    await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500);
    const tag = `${v}-${s}`;
    const step = async (what, sel) => {
      // The screen's short fade is over (words mid-fade don't count as seen).
      await page.waitForFunction((a) => [document.querySelector(a), document.querySelector('.bagwrap')].every((e) => getComputedStyle(e).opacity === '1') && !document.getAnimations().some((x) => x.playState === 'running' && x.effect.getComputedTiming().iterations !== Infinity), sel, { polling: 60 });
      const r = await page.evaluate(([src, a, p]) => (0, eval)(`(${src})`)(a, p), [look.toString(), sel, !wide]);
      const f = [];
      const few = (name, l) => { if (l.length) f.push(`${name}: ${l.slice(0, 6).join(' | ')}${l.length > 6 ? ` +${l.length - 6}` : ''}`); };
      few('system font', r.fonts); few('cut', r.cut); few('small button', r.small); few('font mark', r.marks); few('faint words', r.faint);
      if (r.wide) f.push('sideways scroll');
      if (!r.words) f.push('no words seen');
      if (errs.length) f.push(errs[0]);
      if (f.length) bad++;
      console.log(`${f.length ? 'FAIL' : 'ok  '} ${tag} ${what} (${r.words} words)${f.length ? '\n       ' + f.join('\n       ') : ''}`);
      await page.screenshot({ path: `${out}/${tag}-${what}.png` });
    };
    const shut = () => page.evaluate(() => { document.getElementById('sheet').hidden = true; });
    const hub = (fn, arg) => page.evaluate(([f, a]) => { window.__ember.hub()[f](a); }, [fn, arg]);
    await hub('openBag');
    await step('bags', '#bag');
    await page.evaluate(() => { document.querySelector('#bagList .bp')?.scrollIntoView({ block: 'center' }); });
    await step('bags-end', '#bag');
    const ids = await page.evaluate(() => { const all = [...document.querySelectorAll('#bagList .itile[data-i]')]; return [all.find((e) => e.classList.contains('worn')), all.find((e) => !e.classList.contains('worn'))].map((e) => e?.dataset.i); });
    for (const [i, id] of ids.entries()) if (id) { await hub('openItem', id); await step(i ? 'item-spare' : 'item-worn', '#sheet'); await shut(); }
    if (await page.evaluate(() => { const e = document.querySelector('[data-sall]'); e?.click(); return !!e; })) { await step('salvage', '#sheet'); await shut(); }
    for (const p of ['places', 'treasures', 'deeds']) { await hub('openJournal', p); await step(`journal-${p}`, '#sheet'); }
    await ctx.close();
  };
  await Promise.all(Array.from({ length: Number(process.env.JOBS || 4) }, async () => { while (jobs.length) await run(jobs.shift()); }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
