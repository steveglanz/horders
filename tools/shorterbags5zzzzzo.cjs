// Batch 16 step 5zzzzzo (5zzzzzl panel, 25 Dec 2026): Bags & Forge and the item card, shorter. Two saves, `few` (five spares, the
// panel's small phone case) and `full` (a ten-hour hero's hundreds), at 320 Large, 390, 430 and a phone on its side.
// Checks: every spare on the screen has its name and a verdict; its card's verdict is the row's, and Equip stands in view with
// it; no words of the card lie under a button; nothing sticks out sideways; what folded is one tap away.
// Usage: npm run build && node tools/shorterbags5zzzzzo.cjs <outDir>   (DIST=<dir>  DSF=2  COUNT=1: only count, for an older build). Under a minute.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/shorterbags5zzzzzo');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist'), COUNT = process.env.COUNT === '1';
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const read = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, 'heroes', f), 'utf8'));
const piece = (id, slot, rarity, ilvl, name, stats) => ({ id, slot, rarity, ilvl, name, stats: Object.entries(stats).map(([stat, value]) => ({ stat, value })) });
const few = read('hero-t4.json');
few.embers = 103; few.runs = 20;
few.inventory = [...few.inventory.filter((i) => i.slot !== 'ring' && i.slot !== 'hands'),
  piece('o1', 'ring', 'uncommon', 5, 'Tidewashed Band', { vitality: 17, haste: 2 }), piece('o2', 'hands', 'uncommon', 5, 'Old Mittens', { vitality: 17, power: 2 }),
  piece('n1', 'ring', 'uncommon', 9, 'Cracked Ice Band', { power: 8.6, haste: 5 }), piece('n2', 'hands', 'uncommon', 9, 'Wool Mittens', { haste: 7.8, power: 5 }),
  piece('n3', 'head', 'uncommon', 8, 'Thick Wool Cowl', { vitality: 42, crit: 4.6 }), piece('n4', 'chest', 'common', 2, 'Threadbare Vest', { vitality: 3 }), piece('n5', 'ring', 'rare', 6, "Pump-Hand's Drowned Band", { swiftness: 3, reach: 9 })];
few.equipped = { ...few.equipped, ring: 'o1', hands: 'o2' };
const SAVES = { few, full: read('hero-h10-keys.json') };
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

/** In the page: lines of words under `root` seen without a scroll, and those a button lies over. */
function lines(root) {
  const rows = [], under = new Set(), w = document.createTreeWalker(document.querySelector(root), NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode, p = n.parentElement;
    if (!n.textContent.trim() || !p.checkVisibility({ visibilityProperty: true })) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    for (const q of r.getClientRects()) {
      if (q.width < 2 || q.top < -1 || q.bottom > innerHeight + 1) continue;
      const over = [q.top + 2, q.bottom - 2].map((y) => document.elementFromPoint(q.left + Math.min(4, q.width / 2), y)).some((h) => h && !p.contains(h) && !h.contains(p));
      if (over) under.add(n.textContent.trim().slice(0, 30)); else rows.push((q.top + q.bottom) / 2);
    }
  }
  rows.sort((a, b) => a - b);
  return { n: rows.filter((y, k) => !k || y - rows[k - 1] > 5).length, under: [...under] };
}

(async () => {
  const b = await chromium.launch();
  const todo = [[320, 568, true], [390, 844], [430, 932], [568, 320]].flatMap((v) => Object.keys(SAVES).map((s) => [v, s]));
  await Promise.all([0, 1, 2, 3].map(async () => {
    while (todo.length) {
      const [[W, H, large], s] = todo.shift(), tag = `${W}x${H}${large ? ' Large' : ''} ${s}`, file = `${s}-${W}`;
      try {
        const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +(process.env.DSF || 1), isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
        await ctx.route('https://*.supabase.co/**', (r) => r.abort());
        await ctx.addInitScript(([h, l]) => { localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify(l ? { text: 'large' } : {})); }, [JSON.stringify(SAVES[s]), large]);
        const page = await ctx.newPage(), errs = [];
        page.on('pageerror', (e) => errs.push(e.message));
        await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=0`);
        await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(() => window.__ember.hub().openBag());
        await page.waitForTimeout(500);
        const bag = await page.evaluate(`(${lines})('#bag')`), tall = await page.evaluate(() => (document.querySelector('#bagList').scrollHeight / innerHeight).toFixed(1));
        await page.screenshot({ path: path.join(out, `${file}-bag.png`) });
        const id = s === 'few' ? 'n3' : await page.evaluate(() => { const h = window.__ember.hero(), w = Object.values(h.equipped); return h.inventory.find((i) => !w.includes(i.id) && i.treasure).id; });
        const rows = await page.evaluate(() => [...document.querySelectorAll('.brow')].filter((e) => e.checkVisibility()).map((e) => ({ id: e.dataset.i, name: e.querySelector('.bn').textContent, says: e.querySelector('.bw').textContent, wide: e.scrollWidth > e.clientWidth + 1 })));
        await page.evaluate((id) => window.__ember.hub().openItem(id), id);
        await page.waitForTimeout(400);
        const card = await page.evaluate(`(${lines})('#sheet .sheet-panel')`);
        await page.screenshot({ path: path.join(out, `${file}-card.png`) });
        console.log(`lines ${tag}: bags ${bag.n}, ${tall} screens tall; card ${card.n}, under a button: ${card.under.join(' | ') || 'none'}`);
        if (!COUNT) {
          const c = await page.evaluate(() => { const e = document.querySelector('#sheetBody .eq').getBoundingClientRect(), v = document.querySelector('#sheetBody .swap-stats'), p = document.querySelector('#sheet .sheet-panel'); return { title: document.getElementById('sheetTitle').textContent, says: v.textContent, seen: e.top >= 0 && e.bottom <= innerHeight && v.getBoundingClientRect().top >= 0, wide: p.scrollWidth > p.clientWidth + 1 }; });
          const more = await page.evaluate(async () => {
            document.getElementById('sheet').hidden = true;
            const f = [...document.querySelectorAll('#bagList .bfold')]; f.forEach((d) => d.querySelector('summary').click());
            await new Promise((r) => setTimeout(r, 1500));
            const all = [...document.querySelectorAll('.brow')], h = window.__ember.hero();
            return { rows: all.length, spare: h.inventory.length - new Set(Object.values(h.equipped)).size, mute: all.filter((e) => !e.querySelector('.bw').textContent).length, craft: !!document.querySelector('[data-f="craft"] .craft-next, [data-f="craft"] .craft-held'), small: f.filter((d) => d.querySelector('summary').getBoundingClientRect().height < 43.5).length, side: document.getElementById('bag').scrollWidth > innerWidth + 1 };
          });
          const row = rows.find((r) => r.id === id);
          ok(rows.length > 4 && rows.every((r) => r.name && /^(Better|A trade|A poor trade|Weaker|No better than yours|Fills an empty slot)/.test(r.says) && !r.wide), `(${tag}) ${rows.length} spares, each with a name and a verdict`);
          ok(c.seen && !c.wide && (!row || (c.says === row.says && c.title === row.name)), `(${tag}) the card "${c.title}" says "${c.says}" with Equip in view`);
          ok(!card.under.length && !bag.under.length, `(${tag}) no words under a button ${[...card.under, ...bag.under].join(' | ')}`);
          ok(more.rows === more.spare && !more.mute && more.craft && !more.small && !more.side, `(${tag}) the folds hold the rest ${JSON.stringify(more)}`);
          ok(!errs.length, `(${tag}) page errors ${errs.join('; ')}`);
        }
        await ctx.close();
      } catch (e) { ok(false, `(${tag}) ${e.message.split('\n')[0]}`); }
    }
  }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
