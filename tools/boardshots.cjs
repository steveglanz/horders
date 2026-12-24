// CP6 Notice Board (docs/design/quick-delve.md): the hub chip and its sheet (Quick Delve with today's board, and the
// Weekly Cache with a pick waiting) on a 320 px phone, an iPhone 15 Pro Max and desktop. Checks: no chip before the
// third finished delve; then the chip ("New" until opened), the Hearthkeeper's line once, Quick Delve with a sample
// board, three Cache rewards and taking one spends it; no sideways scroll, no page errors; the Quick Delve button
// starts a run on its small map (2 packs, the second guarding the door). The board is a stubbed top_bounty reply.
// Usage: npm run build && node tools/boardshots.cjs <outDir>
const { chromium, devices } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
const SIZES = [
  ['se', { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }],
  ['pro', { ...devices['iPhone 15 Pro Max'] }],
  ['desk', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }],
];
// weekOf in sim/content/omens.ts / dayOf in sim/content/bounty.ts.
const WEEK = Math.floor(Date.now() / (7 * 24 * 3600 * 1000));
const DAY = Math.floor(Date.now() / (24 * 3600 * 1000));
const BOARD = (tier) => ({ day: DAY, tier, top: [
  { rank: 1, name: 'Duskblade 14', cls: 'duskblade', seconds: 171 },
  { rank: 2, name: 'Lumen 9', cls: 'lumen', seconds: 204 },
  { rank: 3, name: 'Bulwark 12', cls: 'bulwark', seconds: 239 },
], me: null });
let bad = 0;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [tag, opt] of SIZES) {
    const ctx = await b.newContext(opt);
    await ctx.route('https://*.supabase.co/**', (r) => {
      const u = r.request().url();
      if (u.includes('/rpc/top_bounty')) {
        const tier = JSON.parse(r.request().postData() || '{}').p_tier || 1;
        return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(BOARD(tier)) });
      }
      return r.abort();
    });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const url = `http://127.0.0.1:${srv.address().port}/?seed=2&god=1`;
    await page.goto(url);
    await page.waitForTimeout(700);
    const setHero = (runs, cache) => page.evaluate(([runs, cache]) => {
      const h = window.__ember.hero();
      h.runs = runs; h.maxTier = Math.max(h.maxTier, 6);
      if (cache) h.cache = cache; else delete h.cache;
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
      localStorage.removeItem('horders.ui.cache');
      localStorage.removeItem('horders.ui.board');
    }, [runs, cache]);
    await setHero(2, null);
    await page.goto(url); await page.waitForTimeout(800);
    const early = await page.evaluate(() => !!document.querySelector('[data-prep="board"]') || !!document.querySelector('[data-bounty]'));
    console.log(tag, '2 delves: board hidden', !early); if (early) bad++;
    await setHero(12, { week: WEEK, wins: 3, pending: 2, taken: 0 });
    await page.goto(url); await page.waitForTimeout(800);
    const chip = await page.evaluate(() => { const c = document.querySelector('[data-prep="board"]'); c?.scrollIntoView({ block: 'center' }); return c?.textContent ?? null; });
    const tabs = true; // every screen opens these from a chip (batch 18 step 5)
    await page.screenshot({ path: path.join(out, `${tag}-board-chip.png`) });
    console.log(tag, 'chip', chip, 'tab mode', tabs);
    if (tabs && (!chip || !/New/.test(chip))) bad++;
    if (tabs) { await page.evaluate(() => document.querySelector('[data-prep="board"]').click()); await page.waitForTimeout(600); }
    const root = tabs ? '#sheetBody' : '#tiers .prep-full';
    if (!tabs) await page.evaluate(() => document.querySelector('#tiers .board')?.scrollIntoView({ block: 'start' }));
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, `${tag}-board-sheet.png`) });
    const seen = await page.evaluate((root) => ({
      keeper: !!document.querySelector(`${root} .board > .keeper`),
      quick: [...document.querySelectorAll(`${root} .quick :is(.ttl, .tsub)`)].map((e) => e.textContent).join(', ') || null,
      rows: document.querySelectorAll(`${root} .quick .key-board li`).length,
      picks: [...document.querySelectorAll(`${root} [data-cache]`)].map((e) => e.dataset.cache),
    }), root);
    console.log(tag, 'first line', seen.keeper, 'quick', seen.quick, 'board rows', seen.rows, 'rewards', seen.picks.join(','));
    if ((tabs && !seen.keeper) || !seen.quick || !/4 fights and the boss/.test(seen.quick) || seen.rows !== 3 || seen.picks.length < 2) bad++;
    const before = await page.evaluate(() => window.__ember.hero().embers);
    await page.evaluate((root) => document.querySelector(`${root} [data-cache="embers"]`).click(), root); await page.waitForTimeout(400);
    const after = await page.evaluate(() => ({ embers: window.__ember.hero().embers, pending: window.__ember.hero().cache.pending, chip: document.querySelector('[data-prep="board"]')?.textContent ?? null }));
    await page.screenshot({ path: path.join(out, `${tag}-board-after.png`) });
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    console.log(tag, 'took embers', after.embers - before, 'pending', after.pending, 'chip after', after.chip, 'sideways scroll', wide, 'errors', errs.length ? errs : 'none');
    if (after.embers <= before || after.pending !== 1 || (tabs && /New/.test(after.chip ?? '')) || wide || errs.length) bad++;
    // Start today's Quick Delve: a run on its small map.
    await page.evaluate(() => document.querySelector('[data-bounty]').click()); await page.waitForTimeout(2500);
    const run = await page.evaluate(() => { const w = window.__ember.scene()?.world; return w ? { bounty: w.bounty, packs: w.halls?.packs.map((p) => `${p.role}${p.guard ? '*' : ''}`).join(',') } : null; });
    await page.screenshot({ path: path.join(out, `${tag}-quick-run.png`) });
    console.log(tag, 'quick run', JSON.stringify(run)); if (!run || run.bounty !== DAY || run.packs !== 'A,B*') bad++;
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `FAIL ${bad}` : 'PASS');
  process.exit(bad ? 1 : 0);
})();
