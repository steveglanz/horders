// Batch 7 fix step 5c (docs/design/roadmap.md, hours 10-20 run): a door the hero has been through that still holds its
// own Treasures says "N Treasures left". From a level-20, tier-16 save that has been in every place and holds a few
// Treasures, at 390x844 and 320x568: the picker's tiles carry the chip, no chip text is cut, and a place whose own
// Treasures are all held shows none.
// Usage: npm run build && node tools/treasureleftshots.cjs <outDir>
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
const PLACES = ['kiln', 'foundry', 'glarewell', 'coldmarrow', 'wrackline', 'hammerdeep', 'ashvents', 'pressworks', 'crucible', 'hoard', 'smeltery', 'flue'];
const held = (treasure, slot) => ({ id: `t-${treasure}`, slot, rarity: 'epic', ilvl: 40, name: treasure, stats: [], treasure, rank: 1 });
// Both Hammerdeep Treasures held (its door says nothing), one of the Strongroom's (1 left).
const SAVE = { runs: 900, wins: 880, maxTier: 16, level: 20, cls: 'lumen', seen: PLACES.map((p) => `${p}:boss:draw`),
  deeds: { bosses: Object.fromEntries(PLACES.map((p) => [p, 3])), classes: ['lumen'] },
  inventory: [held('ironUnclesMail', 'chest'), held('anvilStruckHelm', 'head'), held('glutsToothpick', 'trinket')] };
const SIZES = [['p390', { width: 390, height: 844 }], ['p320', { width: 320, height: 568 }]];
let bad = 0;
const check = (tag, what, ok) => { console.log(tag, what, ok ? 'ok' : 'FAIL'); if (!ok) bad++; };
(async () => {
  const b = await chromium.launch();
  for (const [tag, vp] of SIZES) {
    const ctx = await b.newContext({ viewport: vp, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const url = `http://127.0.0.1:${srv.address().port}/?seed=2`;
    await page.goto(url); await page.waitForTimeout(700);
    await page.evaluate((f) => {
      const h = window.__ember.hero();
      Object.assign(h, f);
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
      localStorage.setItem('wick.said.tour', '1'); localStorage.setItem('horders.ui.board', '1'); localStorage.setItem('horders.ui.journal', '1');
      localStorage.setItem('horders.placesTold', JSON.stringify(f.seen.map((s) => s.split(':')[0])));
      for (const k of ['forge', 'trade', 'long', 'board', 'journal']) localStorage.setItem(`wick.lit.${k}`, '1');
    }, SAVE);
    await page.goto(url); await page.waitForTimeout(1500);
    await page.tap('#placePill'); await page.waitForTimeout(600);
    const tiles = await page.evaluate(() => [...document.querySelectorAll('#tiers [data-d]')].map((x) => {
      const l = x.querySelector('.lock'); const r = x.getBoundingClientRect();
      return { d: x.dataset.d, left: x.dataset.left ?? '', chip: l?.textContent ?? '', cut: !!l && (l.scrollWidth > l.clientWidth + 0.5 || l.getBoundingClientRect().right > r.right + 0.5) };
    }));
    console.log(tag, JSON.stringify(tiles));
    await page.screenshot({ path: path.join(out, `${tag}-picker.png`) });
    const by = Object.fromEntries(tiles.map((t) => [t.d, t]));
    check(tag, 'Strongroom says 1 Treasure left', by.hoard?.chip === '1 Treasure left');
    check(tag, 'Hammerdeep (both held) says nothing', by.hammerdeep && !by.hammerdeep.left);
    check(tag, 'Crucible says 2 Treasures left', by.crucible?.chip === '2 Treasures left');
    check(tag, 'no chip text cut', tiles.every((t) => !t.cut));
    check(tag, 'no page errors', !errs.length);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `FAIL ${bad}` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
