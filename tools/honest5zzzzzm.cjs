// Batch 16 step 5zzzzzm: one honest answer on a new piece. The 5zzzzzl small phones' case (a ring and gloves that cost
// health) on the built page: the chest, the item card and Equip best give the same numbers for the same piece, the gain
// first, Equip best does what its button said, and nothing is cut.
// Usage: npx vite build && node tools/honest5zzzzzm.cjs <outDir>   (about 20 s)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { buildSync } = require('esbuild');
const out = path.resolve(process.argv[2] || 'tools/shots/honest5zzzzzm');
fs.mkdirSync(out, { recursive: true });
let bad = 0;
const check = (what, ok) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) bad++; };
const piece = (id, slot, rarity, ilvl, name, stats) => ({ id, slot, rarity, ilvl, name, stats: Object.entries(stats).map(([stat, value]) => ({ stat, value })) });
const hero = JSON.parse(fs.readFileSync('tools/heroes/hero-t4.json', 'utf8'));
const fresh = [piece('n1', 'ring', 'uncommon', 9, 'Cracked Ice Band', { power: 8.6, haste: 5 }), piece('n2', 'hands', 'uncommon', 9, 'Wool Mittens', { haste: 7.8, power: 5 })];
hero.inventory = [...hero.inventory.filter((i) => i.slot !== 'ring' && i.slot !== 'hands'), piece('o1', 'ring', 'uncommon', 5, 'Tidewashed Band', { vitality: 17, haste: 2 }), piece('o2', 'hands', 'uncommon', 5, 'Old Mittens', { vitality: 17, power: 2 }), ...fresh];
hero.equipped = { ...hero.equipped, ring: 'o1', hands: 'o2' };

(async () => {
  const kit = buildSync({
    stdin: { contents: "export { showWinFlow, hideWinFlow } from './client/winflow'; export { heroSheet } from './sim/statsheet';", resolveDir: process.cwd(), loader: 'ts' },
    bundle: true, write: false, format: 'iife', globalName: '__kit', logLevel: 'error', define: { 'import.meta.env': '{}' },
    loader: { '.css': 'empty', '.mp3': 'empty', '.png': 'empty', '.webp': 'empty', '.woff2': 'empty' },
  }).outputFiles[0].text;
  const dist = path.resolve('dist');
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(dist, u === '/' ? 'index.html' : u);
    if (!f.startsWith(dist) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.png') ? 'image/png' : 'application/octet-stream' }); r.end(fs.readFileSync(f));
  }).listen(0);
  const b = await chromium.launch();
  const one = async (W, H, large) => {
    const tag = `${W}x${H}${large ? '-large' : ''}`;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.addInitScript(([h, l]) => { localStorage.setItem('horders.hero.v1', h); if (l) localStorage.setItem('horders.display.v1', JSON.stringify({ text: 'large' })); }, [JSON.stringify(hero), large]);
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.route('https://*.supabase.co/**', (r) => r.abort());
    await page.goto(`http://127.0.0.1:${srv.address().port}/`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 20000 });
    await page.evaluate(kit + ';window.__kit = __kit;');
    // Bags first: the win screen is laid over the page after it.
    const bag = await page.evaluate(() => { window.__ember.hub().openBag(); const e = document.querySelector('.ebest'); return { says: e.querySelector('.gain').textContent, fits: e.scrollWidth <= e.clientWidth + 1 }; });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/${tag}-bags.png` });
    const card = {};
    for (const it of fresh) {
      card[it.id] = await page.evaluate((id) => { window.__ember.hub().openItem(id); return document.querySelector('#sheetBody .swap-stats').textContent.replace(/^If you equip it: /, '').replace(/ · /g, ', '); }, it.id);
      await page.waitForTimeout(250);
      if (it.id === 'n1') await page.screenshot({ path: `${out}/${tag}-card.png` });
    }
    const wore = await page.evaluate(() => {
      const hub = window.__ember.hub(), h = hub.hero(), of = () => Object.fromEntries(window.__kit.heroSheet(h).map((r) => [r.id, r.value]));
      document.getElementById('sheet').hidden = true;
      const was = { equipped: { ...h.equipped } }, a = of();
      document.querySelector('.ebest').click();
      const b = of(), left = !!document.querySelector('.ebest');
      h.equipped = was.equipped;
      return { hp: b.health - a.health, left };
    });
    await page.evaluate(([h, items]) => {
      document.getElementById('bag').hidden = true; document.getElementById('title').hidden = true; document.getElementById('end').hidden = false;
      window.__kit.showWinFlow({ world: { summary: () => ({ time: 133, kills: 88, damageDealt: 21400 }), dungeonDef: { boss: 'kilnMother' } }, rewards: { heroXp: 120, levelsGained: 0, embersGained: 41, items, chest: { kind: 'wooden', items: [items[0]] }, treasures: [] }, hero: h, boss: null, heroArt: null, still: true });
    }, [hero, fresh]);
    await page.waitForTimeout(400);
    await page.mouse.click(W / 2, 20);
    await page.waitForTimeout(500);
    const box = await page.locator('#winflow .wf-chest').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.7);
    await page.waitForTimeout(900);
    const C = await page.evaluate(() => {
      const root = document.getElementById('winflow'), t = (s) => root.querySelector(s)?.textContent;
      const off = [...root.querySelectorAll('.wf-item p, button')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && (q.left < -1 || q.right > innerWidth + 1 || q.bottom > innerHeight + 1); }).map((e) => e.className);
      return { up: t('.wf-up'), also: t('.wf-also'), wear: t('.wf-wear'), scroll: root.scrollHeight - root.clientHeight, off };
    });
    await page.screenshot({ path: `${out}/${tag}-chest.png` });
    console.log(tag, JSON.stringify({ C, card, bag, wore }));
    check(`${tag} the chest names the gain, then the cost`, /^A trade for your worn ring: \+\d+\.\d% damage, -17 health$/.test(C.up));
    check(`${tag} the card says the chest's numbers`, C.up.endsWith(`: ${card.n1}`) && C.also.includes(`: ${card.n2})`));
    check(`${tag} Equip best does what it said`, bag.says.includes(`${wore.hp} health`) && /^\+/.test(bag.says) && !wore.left);
    check(`${tag} nothing cut`, C.scroll <= 1 && !C.off.length && bag.fits);
    check(`${tag} page errors ${errs.join('; ')}`, !errs.length);
    await ctx.close();
  };
  try { await Promise.all([one(390, 844, false), one(320, 568, true), one(568, 320, false)]); } finally { await b.close(); srv.close(); }
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
