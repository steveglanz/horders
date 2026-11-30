// CP6 Journal (docs/design/journal.md): the hero card's Journal button and each of its three pages, on a 320 px
// phone, an iPhone 15 Pro Max and desktop. Also checks the Journal stays hidden on a save with one boss down.
// Replaces bookshots.cjs, deedshots.cjs and the hub half of seenshots.cjs (those books now live in the Journal).
// Usage: npm run build && node tools/journalshots.cjs <outDir>
const { chromium, devices } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
const SEEN = ['kiln:boss:draw', 'kiln:wave:ring', 'kiln:mark:Swift', 'kiln:event:caveIn', 'kiln:heat:richHaul', 'foundry:wave:ring', 'foundry:mark:Brood'];
const SIZES = [
  ['se', { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }],
  ['pro', { ...devices['iPhone 15 Pro Max'] }],
  ['desk', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }],
];
let bad = 0;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [tag, opt] of SIZES) {
    const ctx = await b.newContext(opt);
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const url = `http://127.0.0.1:${srv.address().port}/?seed=2&god=1`;
    await page.goto(url);
    await page.waitForTimeout(700);
    const setHero = (bosses) => page.evaluate(([seen, bosses]) => {
      const h = window.__ember.hero();
      h.runs = Math.max(h.runs, 12); h.maxTier = Math.max(h.maxTier, 5); h.seen = seen;
      h.deeds = { ...(h.deeds ?? {}), bosses }; h.bpBosses = Object.keys(bosses);
      h.titles = ['the Kilnstopper', 'Board Regular']; h.wear = {};
      h.collection = ['set:kilnbreaker:head', 'set:kilnbreaker:hands', 'mythic:giantsBane', 'fx:bankedFlame', 'fx:castCutter'];
      // Two held Treasures (one ranked up) so the Treasures page shows names, rank pips and a ladder.
      const t = (id, slot, name, rule, rank) => ({ id: `jt-${id}`, slot, rarity: 'epic', ilvl: 6, name, stats: [{ stat: 'power', value: 4 }], ...rule, treasure: id, rank });
      h.inventory = [...(h.inventory ?? []).filter((i) => !String(i.id).startsWith('jt-')),
        t('tastersRing', 'ring', "The Taster's Ring", { mythic: 'gluttonsGem' }, 2), t('corkRing', 'ring', 'The Cork Ring', { mythic: 'phoenixFeather' }, 1)];
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
      localStorage.removeItem('horders.ui.journal');
    }, [SEEN, bosses]);
    // One boss down: no Journal anywhere.
    await setHero({ kiln: 3 });
    await page.goto(url); await page.waitForTimeout(800);
    await page.evaluate(() => document.querySelector('[data-tab="hero"]')?.click()); await page.waitForTimeout(300);
    const early = await page.evaluate(() => !!document.querySelector('[data-journal], [data-book], [data-deeds], [data-prep="seen"]'));
    console.log(tag, 'one boss: journal hidden', !early); if (early) bad++;
    // Two bosses down: the Journal lights.
    await setHero({ kiln: 3, foundry: 1 });
    await page.goto(url); await page.waitForTimeout(800);
    await page.evaluate(() => document.querySelector('[data-tab="hero"]')?.click()); await page.waitForTimeout(300);
    await page.evaluate(() => document.querySelector('[data-journal]')?.scrollIntoView({ block: 'center' }));
    await page.screenshot({ path: path.join(out, `${tag}-journal-button.png`) });
    const btn = await page.evaluate(() => document.querySelector('[data-journal]')?.textContent ?? null);
    console.log(tag, 'button', btn); if (!btn) bad++;
    await page.evaluate(() => document.querySelector('[data-journal]').click()); await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(out, `${tag}-journal-places.png`) });
    await page.evaluate(() => document.querySelector('[data-jplace="foundry"]')?.click()); await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, `${tag}-journal-places-foundry.png`) });
    // The Places page links to that place's Treasures.
    const link = await page.evaluate(() => document.querySelector('[data-jto]')?.textContent ?? null);
    console.log(tag, 'places link', link); if (!link || !/Treasures here/.test(link)) bad++;
    for (const p of ['treasures', 'deeds']) {
      await page.evaluate((p) => document.querySelector(`[data-jpage="${p}"]`).click(), p); await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(out, `${tag}-journal-${p}.png`) });
      if (p === 'deeds') {
        // journal.md step 2: titles are worn from Deeds once the Journal is lit; the Season sheet no longer lists them.
        await page.evaluate(() => document.querySelector('#sheetBody [data-wear="title"][data-id="Board Regular"]').click()); await page.waitForTimeout(300);
        await page.screenshot({ path: path.join(out, `${tag}-journal-deeds-worn.png`) });
        const worn = await page.evaluate(() => ({
          on: document.querySelector('#sheetBody [data-wear="title"].on')?.textContent ?? null,
          card: document.querySelector('#heroCard .worn-title')?.textContent ?? null,
          page: document.querySelector('#sheetBody .jr-tabs .on')?.dataset.jpage,
        }));
        await page.evaluate(() => document.querySelector('#sheetBody [data-wear="title"].on').click()); await page.waitForTimeout(300);
        const off = await page.evaluate(() => ({ on: !!document.querySelector('#sheetBody [data-wear="title"].on'), card: !!document.querySelector('#heroCard .worn-title') }));
        const season = await page.evaluate(() => document.querySelectorAll('.prep-full [data-wear="title"]').length);
        console.log(tag, 'wear title', JSON.stringify(worn), 'off', JSON.stringify(off), 'season sheet titles', season);
        if (worn.on !== 'Board Regular' || worn.card !== 'Board Regular' || worn.page !== 'deeds' || off.on || off.card || season) bad++;
      }
      if (p !== 'treasures') continue;
      const tr = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('#sheetBody .tr-row')];
        const short = rows.filter((r) => (r.querySelector('summary') ?? r).getBoundingClientRect().height < 44).length;
        const places = [...document.querySelectorAll('#sheetBody [data-tplace]')].map((e) => e.dataset.tplace);
        const pips = document.querySelectorAll('#sheetBody .tr-rank i.on').length;
        return { rows: rows.length, short, places, pips, head: document.querySelector('#sheetBody .tr-head')?.textContent };
      });
      console.log(tag, 'treasures', JSON.stringify(tr));
      // Kiln + Foundry met, and the Coldmarrow too since Giant's Bane (its Ice-Saw Mitts) is in the Collection: 18 rows.
      // 5 found (Taster's Ring, Cork Ring, Ice-Saw Mitts, Stoker's Last Tongs, Wheel Knife), 2 held (rank 2 + rank 1 = 3 lit
      // pips); every row a 44px tap.
      if (tr.rows !== 18 || tr.short || tr.pips !== 3 || tr.places.join() !== 'kiln,foundry,coldmarrow' || !/^5 of 31/.test(tr.head ?? '')) bad++;
      await page.evaluate(() => document.querySelector('#sheetBody details.tr-row summary')?.click()); await page.waitForTimeout(250);
      await page.evaluate(() => document.querySelector('#sheetBody details.tr-row[open]')?.scrollIntoView({ block: 'center' }));
      await page.screenshot({ path: path.join(out, `${tag}-journal-treasures-open.png`) });
      const open = await page.evaluate(() => document.querySelector('#sheetBody details.tr-row[open] .tr-ladder li.on')?.textContent ?? null);
      console.log(tag, 'open treasure ladder', open); if (!open) bad++;
    }
    const after = await page.evaluate(() => ({ newMark: !!document.querySelector('[data-journal] .jr-new'), keeper: !!document.querySelector('.jr-keeper') }));
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    console.log(tag, 'after opening: New mark', after.newMark, 'first line still shown', after.keeper, 'sideways scroll', wide, 'errors', errs.length ? errs : 'none');
    if (after.newMark || after.keeper || wide || errs.length) bad++;
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `FAIL ${bad}` : 'PASS');
  process.exit(bad ? 1 : 0);
})();
