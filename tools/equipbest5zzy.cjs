// Batch 16 step 5zzy: on the veteran's hour-15 save, Equip best leaves Hot Rim on, and the other ring's card names the
// effect you'd lose and fits the sheet. 430x932 and 320x568 (Large text), touch.
//   npm run build && node tools/equipbest5zzy.cjs <outDir>      DIST=<other build's dist> to check another build
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = process.argv[2] || 'tools/shots', dist = process.env.DIST || 'dist';
fs.mkdirSync(out, { recursive: true });
const save = fs.readFileSync(path.join(__dirname, 'heroes/hero-h15-rings.json'), 'utf8');
const srv = http.createServer((q, r) => {
  const f = path.join(dist, new URL(q.url, 'http://x').pathname === '/hd2d.js' ? 'hd2d.js' : 'index.html');
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' });
  r.end(fs.readFileSync(path.resolve(f)));
}).listen(0);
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
  const ring = await page.evaluate(() => { const h = window.__ember.hero(); return h.inventory.find((i) => i.id === h.equipped.ring)?.ringFx; });
  ok((await page.evaluate(() => document.body.classList.contains('text-large'))) === large, `${tag}: text size as asked`);
  ok(ring === 'hotRim', `${tag}: the save is loaded, wearing ${ring}`);
  await page.waitForTimeout(400);
  ok(!(await page.$('[data-ebest]')), `${tag}: Equip best doesn't offer to take Hot Rim off`);
  await page.evaluate(() => document.querySelector('#bagList [data-i="i1516"]').click());
  await page.waitForTimeout(400);
  const card = await page.evaluate(() => {
    const el = document.querySelector('#sheetBody .swap-lost'), body = document.getElementById('sheetBody');
    el?.scrollIntoView({ block: 'center' });
    const r = el?.getBoundingClientRect();
    return { text: el?.textContent ?? '', fits: !!r && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && body.scrollWidth <= body.clientWidth + 1 };
  });
  ok(card.text === 'You lose Hot Rim: Your crits hit 25% harder', `${tag}: the card names the effect you'd lose: "${card.text}"`);
  ok(card.fits, `${tag}: the line fits the sheet`);
  await page.screenshot({ path: path.join(out, `lose-${w}.png`) });
  // Step 5zzzd: Upgrade on this spare would be paid for nothing, so it is off, takes no embers, and a line says why.
  const up = await page.evaluate(() => {
    const h = window.__ember.hero(), btn = document.querySelector('#sheetBody [data-u="i1516"]'), el = document.querySelector('#sheetBody .forge-next');
    const embers = h.embers; h.embers = 1e6; btn.click(); const spent = 1e6 - h.embers; h.embers = embers;
    el?.scrollIntoView({ block: 'center' });
    const r = el?.getBoundingClientRect();
    return { off: btn.disabled, dim: +getComputedStyle(btn).opacity < 1, spent, text: el?.textContent ?? '', fits: !!r && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight };
  });
  ok(up.off && up.dim && up.spent === 0, `${tag}: Upgrade on the spare is off, drawn dim, and takes ${up.spent} embers`);
  ok(/^Equip it before you Upgrade it/.test(up.text) && up.fits, `${tag}: "${up.text}"`);
  await page.screenshot({ path: path.join(out, `equipfirst-${w}.png`) });
  // Step 5zzzc: the card's numbers are what Equip then does (Forge levels carried over), read off the Hero tab's sheet rule.
  const cmp = await page.evaluate(() => {
    const h = window.__ember.hero(), q = (s) => document.querySelector(`#sheetBody ${s}`);
    const stats = () => { const it = h.inventory.find((i) => i.id === h.equipped.ring); return { ilvl: it.ilvl, power: it.stats.filter((s) => s.stat === 'power').reduce((a, s) => a + s.value, 0) }; };
    const el = q('.swap-forge'), r = el?.getBoundingClientRect();
    const said = { forge: el?.textContent ?? '', line: q('.swap-stats')?.textContent ?? '', gear: [...document.querySelectorAll('#sheetBody .sec-h')].find((e) => /Wearing now/.test(e.textContent))?.textContent ?? '', fits: !!r && r.left >= 0 && r.right <= innerWidth };
    const a = stats(); q('[data-e="i1516"]').click(); const b = stats();
    return { ...said, ilvl: b.ilvl, dIlvl: b.ilvl - a.ilvl, power: Math.round((b.power - a.power) * 10) / 10 };
  });
  // Step 5zzzw: the card itself says the level it goes on at (it said only 58 beside a gear score worked out at 85).
  ok(cmp.forge === `Your Forge levels carry over to it: iLvl 58 to ${cmp.ilvl}` && cmp.fits, `${tag}: "${cmp.forge}", and Equip puts it on at iLvl ${cmp.ilvl}`);
  ok(cmp.line.includes(`${cmp.power > 0 ? '+' : ''}${cmp.power.toFixed(1)}% damage`), `${tag}: "${cmp.line}", and Equip gives ${cmp.power}% damage`);
  ok(cmp.dIlvl === 0 && /same/.test(cmp.gear), `${tag}: "${cmp.gear}", and Equip moves the ring's iLvl by ${cmp.dIlvl}`);
  await ctx.close();
}
(async () => {
  const b = await chromium.launch();
  await Promise.all([view(b, [430, 932], false), view(b, [320, 568], true)]);
  await b.close(); srv.close();
  console.log(fails ? `${fails} FAIL` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
