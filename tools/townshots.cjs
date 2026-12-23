// Roadmap "Next batch" step 7 (docs/design/town.md): the hub as the town of Wick, on an iPhone 15 Pro Max and a 320 px
// phone. Saves: the home hub (Forge only, Upgrade badge), the second delve (Trade Hall + Long Hall light), every
// building lit. Checks: the plates match the lit set, whole-number scale, the place pill and Delve show, the place pill
// opens the Delve sheet with Delve under it, the Trade Hall opens the Hero pane and the back arrow returns, the Forge
// opens the bags, the Hearth has its own plate (not on the home hub) that opens the Delve sheet, it touches no other plate,
// no sideways scroll, no page errors.
// Wide screens (1440x900, 1024x700): the town in the left column, the panes in the right.
// Usage: npm run build && node tools/townshots.cjs <outDir>
const { chromium, devices } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
const SIZES = [
  ['pro', { ...devices['iPhone 15 Pro Max'] }],
  ['se', { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }],
];
let bad = 0;
const check = (tag, what, ok) => { console.log(tag, what, ok ? 'ok' : 'FAIL'); if (!ok) bad++; };
const SAVES = {
  home: { want: ['forge'], hero: { runs: 1, wins: 1, maxTier: 1, cls: 'emberwright' } },
  second: { want: ['forge', 'trade', 'long'], hero: { runs: 2, wins: 2, maxTier: 2 } },
  full: { want: ['forge', 'trade', 'long', 'board', 'journal'], hero: { runs: 14, wins: 12, maxTier: 7, level: 14, deeds: { bosses: { kiln: 3, foundry: 2 } } } },
};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [tag, opt] of SIZES) {
    for (const [name, sv] of Object.entries(SAVES)) {
      const ctx = await b.newContext(opt);
      await ctx.route('https://*.supabase.co/**', (r) => r.abort());
      const page = await ctx.newPage();
      const errs = [];
      page.on('pageerror', (e) => errs.push(e.message));
      const url = `http://127.0.0.1:${srv.address().port}/?seed=2&god=1`;
      await page.goto(url); await page.waitForTimeout(700);
      await page.evaluate((f) => {
        const h = window.__ember.hero();
        Object.assign(h, f);
        localStorage.setItem('horders.hero.v1', JSON.stringify(h));
        // The second delve: the buildings light for the first time on this visit; the full save is an old save.
        if (f.runs === 2) localStorage.setItem('wick.lit.forge', '1');
      }, sv.hero);
      await page.goto(url); await page.waitForTimeout(1600);
      const st = await page.evaluate(() => {
        const vis = (el) => !!el && !el.hidden && el.offsetParent !== null && getComputedStyle(el).display !== 'none';
        const cv = document.getElementById('townCanvas');
        return {
          plates: [...document.querySelectorAll('#townPlates [data-b]')].map((p) => p.dataset.b),
          badges: Object.fromEntries([...document.querySelectorAll('#townPlates [data-b]')].map((p) => [p.dataset.b, p.querySelector('.tb')?.textContent ?? ''])),
          dpr: devicePixelRatio, scale: cv.getBoundingClientRect().width / 192, scaleH: cv.getBoundingClientRect().height / 240,
          pill: vis(document.getElementById('placePill')) ? document.getElementById('placePill').textContent : null,
          say: vis(document.getElementById('townSay')) ? document.getElementById('townSay').textContent : null,
          start: vis(document.getElementById('startBtn')), tabbar: vis(document.getElementById('tabbar')),
          wide: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      console.log(tag, name, JSON.stringify(st));
      check(tag, `${name}: plates ${st.plates.join()}`, st.plates.join() === sv.want.join());
      check(tag, `${name}: whole-number scale x${st.scale}`, Number.isInteger(+(st.scale * st.dpr).toFixed(3)) && Math.abs(st.scale - st.scaleH) < 0.01 && st.scale >= 1.5);
      check(tag, `${name}: place pill, Delve, no tab bar`, !!st.pill && st.start && !st.tabbar);
      // Steve 14 Dec: nothing said the middle of the town could be tapped. The Hearth has its own plate (not on the home
      // hub, where it does nothing) and touches no other plate.
      const hp = await page.evaluate(() => {
        const box = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
        const h = document.querySelector('#townPlates [data-spot="hearth"]');
        const a = h ? box(h) : null;
        let hit = 0;
        if (a) for (const c of [...document.querySelectorAll('#townPlates [data-b]')].map(box)) {
          if (a.l < c.r - 1 && c.l < a.r - 1 && a.t < c.b - 1 && c.t < a.b - 1) hit++;
        }
        return { hearth: !!h && h.offsetParent !== null, text: h?.textContent ?? '', overlaps: hit };
      });
      check(tag, `${name}: Hearth plate ${JSON.stringify(hp)}`, hp.hearth === (name !== 'home') && hp.overlaps === 0);
      // 14 Dec phone panel: at 320 px the Long Hall plate sat on the Trade Hall's and the Journal's (town.ts TIGHT_LIFT).
      const pairs = await page.evaluate(() => {
        const els = [...document.querySelectorAll('#townPlates .town-plate')].map((el) => { const r = el.getBoundingClientRect(); return { n: el.dataset.b || 'hearth', l: r.left, r: r.right, t: r.top, b: r.bottom }; });
        const out = [];
        for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
          const a = els[i], c = els[j];
          if (a.l < c.r - 1 && c.l < a.r - 1 && a.t < c.b - 1 && c.t < a.b - 1) out.push(`${a.n}/${c.n}`);
        }
        return out;
      });
      check(tag, `${name}: no plates overlap ${pairs.join(' ')}`, pairs.length === 0);
      if (name === 'home') {
        // The Forge's Upgrade badge needs a worn item the purse covers: tools/openingcheck.cjs checks it after a real opening.
        check(tag, 'home: pill names the Kiln Depths', /Kiln Depths/.test(st.pill) && !/▾/.test(st.pill));
        check(tag, 'home: the Hearthkeeper line', /woke the Forge/.test(st.say || ''));
      }
      await page.screenshot({ path: `${out}/town-${name}-${tag}.png` });
      if (name === 'full') {
        await page.click('#placePill'); await page.waitForTimeout(400);
        const sheet = await page.evaluate(() => {
          const g = document.querySelector('.hub-grid'); const s = document.getElementById('startBtn').getBoundingClientRect();
          return { tab: document.querySelector('.hub').dataset.tab, fixed: getComputedStyle(g).position, cards: document.querySelectorAll('#tiers .dg').length, startIn: s.bottom <= innerHeight && s.top > 0 };
        });
        check(tag, `Delve sheet opens ${JSON.stringify(sheet)}`, sheet.tab === 'delve' && sheet.fixed === 'fixed' && sheet.cards > 0 && sheet.startIn);
        await page.screenshot({ path: `${out}/town-sheet-${tag}.png` });
        await page.click('#townBack'); await page.waitForTimeout(300);
        await page.click('#townPlates [data-spot="hearth"]'); await page.waitForTimeout(400);
        check(tag, 'the Hearth plate opens the Delve sheet', await page.evaluate(() => document.querySelector('.hub').dataset.tab === 'delve'));
        await page.click('#townBack'); await page.waitForTimeout(300);
        await page.click('#townPlates [data-b="trade"]'); await page.waitForTimeout(400);
        const hero = await page.evaluate(() => ({ tab: document.querySelector('.hub').dataset.tab, card: document.getElementById('heroCard').offsetParent !== null, back: !document.getElementById('townBack').hidden }));
        check(tag, `Trade Hall opens the hero ${JSON.stringify(hero)}`, hero.tab === 'hero' && hero.card && hero.back);
        await page.screenshot({ path: `${out}/town-trade-${tag}.png` });
        await page.click('#townBack'); await page.waitForTimeout(300);
        check(tag, 'back to the town', await page.evaluate(() => document.querySelector('.hub').dataset.tab === 'town'));
        await page.click('#townPlates [data-b="forge"]'); await page.waitForTimeout(400);
        check(tag, 'the Forge opens the bags', await page.evaluate(() => !document.getElementById('bag').hidden));
        await page.click('#bagBack'); await page.waitForTimeout(300);
        check(tag, 'bag back returns to the town', await page.evaluate(() => document.getElementById('bag').hidden && document.querySelector('.hub').dataset.tab === 'town'));
      }
      check(tag, `${name}: no sideways scroll`, !st.wide);
      check(tag, `${name}: no page errors ${errs.join(' | ')}`, errs.length === 0);
      await ctx.close();
    }
  }
  // Wide screens (town.md "Wide screens"): the scene in the left column at a larger whole-number scale, the open
  // building's pane in the right column (Delve by default), the Trade Hall swaps the pane and the back button returns.
  for (const [tag, vp] of [['desk', { width: 1440, height: 900 }], ['desk-small', { width: 1024, height: 700 }]]) {
    for (const [name, sv] of Object.entries(SAVES)) {
      const ctx = await b.newContext({ viewport: vp });
      await ctx.route('https://*.supabase.co/**', (r) => r.abort());
      const page = await ctx.newPage();
      const errs = [];
      page.on('pageerror', (e) => errs.push(e.message));
      const url = `http://127.0.0.1:${srv.address().port}/?seed=2&god=1`;
      await page.goto(url); await page.waitForTimeout(700);
      await page.evaluate((f) => {
        const h = window.__ember.hero(); Object.assign(h, f); localStorage.setItem('horders.hero.v1', JSON.stringify(h));
        if (f.runs === 2) localStorage.setItem('wick.lit.forge', '1');
      }, sv.hero);
      await page.goto(url); await page.waitForTimeout(1600);
      const look = () => page.evaluate(() => {
        const vis = (el) => !!el && !el.hidden && el.offsetParent !== null && getComputedStyle(el).display !== 'none';
        const r = (id) => document.getElementById(id).getBoundingClientRect();
        const cv = r('townCanvas');
        return {
          tab: document.querySelector('.hub').dataset.tab, plates: [...document.querySelectorAll('#townPlates [data-b]')].map((p) => p.dataset.b),
          dpr: devicePixelRatio, scale: cv.width / 192, scaleH: cv.height / 240, sceneRight: cv.right,
          tiers: vis(document.getElementById('tiers')) ? r('tiers').left : null, hero: vis(document.getElementById('heroCard')),
          start: vis(document.getElementById('startBtn')) && r('startBtn').bottom <= innerHeight, bags: vis(document.getElementById('bagBtn')),
          wide: document.documentElement.scrollWidth > window.innerWidth + 1, tall: document.documentElement.scrollHeight > window.innerHeight + 1,
        };
      });
      const st = await look();
      console.log(tag, name, JSON.stringify(st));
      check(tag, `${name}: plates ${st.plates.join()}`, st.plates.join() === sv.want.join());
      check(tag, `${name}: whole-number scale x${st.scale}`, Number.isInteger(+(st.scale * st.dpr).toFixed(3)) && Math.abs(st.scale - st.scaleH) < 0.01 && st.scale >= 2);
      check(tag, `${name}: Delve pane beside the town, Delve on screen, no Bags pill`, st.tab === 'delve' && st.start && !st.bags && (name === 'home' || st.tiers > st.sceneRight));
      check(tag, `${name}: one screen, no page scroll`, !st.wide && !st.tall);
      await page.screenshot({ path: `${out}/town-${name}-${tag}.png` });
      if (name === 'full') {
        await page.click('#townPlates [data-b="trade"]'); await page.waitForTimeout(400);
        const h = await look();
        check(tag, `Trade Hall opens the hero beside the town ${JSON.stringify(h)}`, h.tab === 'hero' && h.hero && h.scale === st.scale);
        await page.screenshot({ path: `${out}/town-trade-${tag}.png` });
        await page.click('#townBack'); await page.waitForTimeout(300);
        check(tag, 'back to the Delve pane', (await look()).tab === 'delve');
        await page.click('#townPlates [data-b="forge"]'); await page.waitForTimeout(400);
        check(tag, 'the Forge opens the bags', await page.evaluate(() => !document.getElementById('bag').hidden));
      }
      check(tag, `${name}: no page errors ${errs.join(' | ')}`, errs.length === 0);
      await ctx.close();
    }
  }
  await b.close(); srv.close();
  console.log(bad ? `FAIL ${bad}` : 'PASS');
  process.exit(bad ? 1 : 0);
})();
