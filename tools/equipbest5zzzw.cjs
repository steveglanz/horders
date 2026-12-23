// Batch 16 step 5zzzw: the 5zzzt veteran's bags. Equip best leaves the rank 3 Tongs on (it put on a rank 1 Burning
// Glass), and the Glass's card says the level it goes on at beside the gear score worked out at that level.
// 430x932 and 320x568 (Large text), touch.
//   npx vite build && node tools/equipbest5zzzw.cjs <outDir> <hero-key-3fx.json>      DIST=<other build's dist>
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = process.argv[2] || 'tools/shots', dist = process.env.DIST || 'dist';
fs.mkdirSync(out, { recursive: true });
const h = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const tongs = h.inventory.find((i) => i.id === h.equipped.weapon);
// The Tongs carry 6 Forge levels, so the Glass (46 in the bags) goes on at 52, as it did for the veteran.
tongs.forged = 6;
h.inventory.push({ id: 'i9001', slot: 'weapon', rarity: 'mythic', ilvl: 46, name: 'The Burning Glass', treasure: 'burningGlass', rank: 1, weaponFx: 'piercingCinders',
  stats: [['power', 48.9], ['haste', 19.1], ['vitality', 92.9], ['swiftness', 14.3], ['crit', 10.7]].map(([stat, value]) => ({ stat, value })) });
const save = JSON.stringify(h);
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(path.join(dist, 'index.html'))); }).listen(0);
let fails = 0;
const ok = (c, t) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${t}`); if (!c) fails++; };
async function view(b, [w, hgt], large) {
  const tag = `${w}${large ? ' Large' : ''}`;
  const ctx = await b.newContext({ viewport: { width: w, height: hgt }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript(([s, big]) => {
    localStorage.setItem('horders.hero.v1', s);
    localStorage.setItem('horders.display.v1', JSON.stringify(big ? { text: 'large' } : {}));
  }, [save, large]);
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage();
  page.on('pageerror', (e) => ok(false, `${tag}: page error ${e.message}`));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=2&hd2d=0`);
  await page.waitForFunction(() => !!window.__ember && !document.getElementById('startBtn').disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('bagBtn').click());
  await page.waitForTimeout(400);
  const best = await page.evaluate(() => {
    const h = window.__ember.hero(), on = () => h.inventory.find((i) => i.id === h.equipped.weapon).name;
    const before = on(), btn = document.querySelector('[data-ebest]'), text = btn?.textContent ?? 'no button';
    btn?.click();
    return { before, after: on(), text };
  });
  ok(best.before === "The Stoker's Last Tongs" && best.after === best.before, `${tag}: Equip best ("${best.text}") leaves ${best.after} on`);
  await page.evaluate(() => document.querySelector('#bagList [data-i="i9001"]').click());
  await page.waitForTimeout(400);
  const card = await page.evaluate(() => {
    const body = document.getElementById('sheetBody');
    return { il: body.querySelector('.il').textContent, forge: [...body.querySelectorAll('.swap-forge')].map((e) => e.textContent),
      gear: [...body.querySelectorAll('.sec-h')].find((e) => /Wearing now/.test(e.textContent))?.textContent ?? '', fits: body.scrollWidth <= body.clientWidth + 1 };
  });
  await page.screenshot({ path: path.join(out, `glass-${w}.png`) });
  const real = await page.evaluate(() => { document.querySelector('#sheetBody [data-e="i9001"]').click(); const h = window.__ember.hero(); return h.inventory.find((i) => i.id === 'i9001').ilvl; });
  ok(card.il === `iLvl 46 (${real} on you)` && card.forge.length === 1 && card.fits, `${tag}: the card says "${card.il}", "${card.forge.join(' / ')}", "${card.gear}"; Equip puts it on at ${real}`);
  await ctx.close();
}
(async () => {
  const b = await chromium.launch();
  await Promise.all([view(b, [430, 932], false), view(b, [320, 568], true)]);
  await b.close(); srv.close();
  console.log(fails ? `${fails} FAIL` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
