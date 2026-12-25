// Batch L step L6: shots of Delver's Craft on the Forge (no rank with the first one affordable; two held with the
// third short of embers; all five) and Door Peek's line as a delve's boss comes up.
// Usage: npx vite build && node tools/craftshots.cjs <outDir>
const { chromium, devices } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
const sizes = [
  ['390', { ...devices['iPhone 13'] }],
  ['320', { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
  ['desk', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }],
];
const states = [['rank0', 0, 520], ['rank2', 2, 900], ['rank5', 5, 300]];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let bad = 0;
  for (const [tag, opt] of sizes) {
    const ctx = await b.newContext(opt);
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const url = `http://127.0.0.1:${srv.address().port}/?seed=7&god=1`;
    for (const [st, rank, embers] of states) {
      await page.goto(url);
      await page.waitForTimeout(600);
      await page.evaluate(([rank, embers]) => {
        const h = window.__ember.hero();
        h.runs = Math.max(h.runs, 12); h.wins = Math.max(h.wins ?? 0, 10); h.maxTier = Math.max(h.maxTier, 8); h.level = Math.max(h.level, 9);
        h.embers = embers; h.craft = rank;
        localStorage.setItem('horders.hero.v1', JSON.stringify(h));
      }, [rank, embers]);
      await page.goto(url);
      await page.waitForTimeout(800);
      await page.evaluate(() => document.getElementById('bagBtn').click());
      await page.waitForTimeout(400);
      const info = await page.evaluate(() => {
        const head = [...document.querySelectorAll('#bagList :is(.sec-h, .bfold)')].find((e) => /Delver's Craft/.test(e.textContent));
        if (head?.matches('details')) head.open = true;
        head?.scrollIntoView({ block: 'start' });
        const btn = document.querySelector('#bagList [data-craft]');
        return { head: !!head, chips: document.querySelectorAll('#bagList [data-crafted]').length, btn: btn ? (btn.disabled ? 'disabled' : 'enabled') : 'none' };
      });
      const want = { rank0: { chips: 0, btn: 'enabled' }, rank2: { chips: 2, btn: 'disabled' }, rank5: { chips: 5, btn: 'none' } }[st];
      if (!info.head || info.chips !== want.chips || info.btn !== want.btn) errs.push(`${st}: ${JSON.stringify(info)}`);
      await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(out, `${tag}-forge-craft-${st}.png`) });
      if (st === 'rank0') {
        // Learn it: the purse drops by 400 and the chip appears.
        await page.evaluate(() => document.querySelector('#bagList [data-craft]').click());
        await page.waitForTimeout(300);
        const after = await page.evaluate(() => ({ embers: window.__ember.hero().embers, craft: window.__ember.hero().craft, chips: document.querySelectorAll('#bagList [data-crafted]').length }));
        if (after.embers !== 120 || after.craft !== 1 || after.chips !== 1) errs.push(`learn: ${JSON.stringify(after)}`);
        await page.evaluate(() => [...document.querySelectorAll('#bagList :is(.sec-h, .bfold)')].find((e) => /Delver's Craft/.test(e.textContent))?.scrollIntoView({ block: 'start' }));
        await page.waitForTimeout(250);
        await page.screenshot({ path: path.join(out, `${tag}-forge-craft-learned.png`) });
      }
    }
    // Door Peek: rank 2 held, start a delve and call the hook its first bossSpawn calls.
    if (tag !== 'desk') {
      await page.evaluate(() => { const h = window.__ember.hero(); h.craft = 2; localStorage.setItem('horders.hero.v1', JSON.stringify(h)); });
      await page.goto(url);
      await page.waitForTimeout(800);
      await page.evaluate(() => document.getElementById('startBtn').click());
      await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 20000 });
      await page.waitForTimeout(1500);
      // World.step clears its events before the scene reads them, so call the scene's hook as its bossSpawn case does.
      const hooked = await page.evaluate(() => { const s = window.__ember.scene(); if (!s.onBoss) return false; s.onBoss(s.world); return true; });
      if (!hooked) errs.push('no onBoss hook on the scene');
      await page.waitForTimeout(500);
      const ding = await page.evaluate(() => document.getElementById('ding').textContent);
      if (!/^Playing for an? (Wooden|Iron|Gilded|Hoard) chest$/.test(ding)) errs.push(`ding "${ding}"`);
      await page.screenshot({ path: path.join(out, `${tag}-door-peek.png`) });
      console.log(tag, 'door peek:', ding);
    }
    console.log(tag, errs.length ? errs.join('\n') : 'no errors');
    bad += errs.length;
    await ctx.close();
  }
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
