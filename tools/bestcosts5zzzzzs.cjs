// Batch 16 step 5zzzzzs: no one-tap gear button takes anything, and the chest's button wears the piece it shows. On the
// built page, three phone sizes: Bags with trades in them, four chests (a trade beside a better helm, two helms of which
// one is better, two better pieces, a trade alone) and the Hero tab's stats.
// Usage: npx vite build && node tools/bestcosts5zzzzzs.cjs <outDir> [distDir] [srcDir]   (about 20 s; the last two shoot an older build)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { buildSync } = require('esbuild');
const out = path.resolve(process.argv[2] || 'tools/shots/bestcosts5zzzzzs'), dist = path.resolve(process.argv[3] || 'dist'), src = path.resolve(process.argv[4] || '.');
const old = !!process.argv[4];
fs.mkdirSync(out, { recursive: true });
let bad = 0;
const check = (what, ok) => { if (old) return; console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) bad++; };
const piece = (id, slot, rarity, ilvl, name, stats, more = {}) => ({ id, slot, rarity, ilvl, name, stats: Object.entries(stats).map(([stat, value]) => ({ stat, value })), ...more });
const base = JSON.parse(fs.readFileSync('tools/heroes/hero-t4.json', 'utf8'));
const worn = [
  piece('o1', 'weapon', 'rare', 17, 'Kilnfired Maul', { power: 18, vitality: 36 }), piece('o2', 'head', 'rare', 17, 'Kilnfired Cap', { power: 12, vitality: 20 }),
  piece('o3', 'chest', 'epic', 18, 'Draught Mail', { power: 10, vitality: 60 }), piece('o4', 'hands', 'epic', 17, 'Oven Gloves', { power: 9, haste: 7 }),
  piece('o5', 'ring', 'epic', 16, 'Glazed Band', { power: 10, crit: 5 }), piece('o6', 'trinket', 'epic', 16, 'Kiln Bead', { vitality: 38, power: 8 }),
];
const cover = piece('n1', 'weapon', 'rare', 19, 'Vent Cover', { power: 22, swiftness: 4.4 });
const hood = piece('n2', 'head', 'epic', 20, "Cousin Fork's Hood", { power: 20, vitality: 29 });
const lid = piece('n3', 'head', 'epic', 19, "The Urn Warden's Lid", { power: 14, vitality: 26, swiftness: 4 });
const poor = piece('n4', 'head', 'epic', 17, "Cousin Fork's Hood", { power: 2, vitality: 6 }, { treasure: 'forksHood' });
const gloves = piece('n5', 'hands', 'rare', 18, 'Emberbound Gloves', { power: 9, swiftness: 6.6 });
const band = piece('n6', 'ring', 'rare', 18, 'Tidewashed Band', { power: 13, crit: 6 });
const heroWith = (bag) => ({ ...base, cls: 'bulwark', inventory: [...worn, ...bag].map((i) => structuredClone(i)), equipped: Object.fromEntries(worn.map((i) => [i.slot, i.id])) });
const CHESTS = {
  mixed: { items: [cover, hood], chest: [cover, hood] }, twohelms: { items: [poor, lid], chest: [poor, lid] },
  both: { items: [hood, band], chest: [hood, band] }, trade: { items: [cover], chest: [cover] },
};

(async () => {
  const kit = buildSync({
    stdin: { contents: "export { showWinFlow, hideWinFlow } from './client/winflow'; export { heroSheet } from './sim/statsheet';", resolveDir: src, loader: 'ts' },
    bundle: true, write: false, format: 'iife', globalName: '__kit', logLevel: 'error', define: { 'import.meta.env': '{}' },
    loader: { '.css': 'empty', '.mp3': 'empty', '.png': 'empty', '.webp': 'empty', '.woff2': 'empty' },
  }).outputFiles[0].text;
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(dist, u === '/' ? 'index.html' : u);
    if (!f.startsWith(dist) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.png') ? 'image/png' : 'application/octet-stream' }); r.end(fs.readFileSync(f));
  }).listen(0);
  const b = await chromium.launch();
  const one = async (W, H, large) => {
    const tag = `${W}x${H}${large ? '-large' : ''}`;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const hero = heroWith([cover, hood, gloves, band, piece('n7', 'trinket', 'uncommon', 19, 'Two-Headed Coin', { power: 2 })]);
    await ctx.addInitScript(([h, l]) => { localStorage.setItem('horders.hero.v1', h); if (l) localStorage.setItem('horders.display.v1', JSON.stringify({ text: 'large' })); }, [JSON.stringify(hero), large]);
    const page = await ctx.newPage(), errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.route('https://*.supabase.co/**', (r) => r.abort());
    await page.goto(`http://127.0.0.1:${srv.address().port}/`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 20000 });
    await page.evaluate(kit + ';window.__kit = __kit;');
    const bag = await page.evaluate(() => { window.__ember.hub().openBag(); const e = document.querySelector('.ebest'); return { says: e?.querySelector('.gain').textContent, fits: !e || e.scrollWidth <= e.clientWidth + 1 }; });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/${tag}-bags.png` });
    const did = await page.evaluate(() => {
      const h = window.__ember.hub().hero(), of = () => Object.fromEntries(window.__kit.heroSheet(h).map((r) => [r.id, r.value])), a = of();
      document.querySelector('.ebest')?.click();
      const b = of();
      return { hp: b.health - a.health, speed: b.speed - a.speed, on: Object.values(h.equipped).filter((i) => i[0] === 'n') };
    });
    check(`${tag} Equip best lowers nothing: ${bag.says} ${JSON.stringify(did)}`, !/-\d/.test(bag.says) && did.hp >= 0 && did.speed >= 0 && did.on.includes('n2') && !did.on.includes('n1'));
    check(`${tag} Equip best fits`, bag.fits);
    await page.evaluate(() => { document.getElementById('bag').hidden = true; window.__ember.hub().go?.('hero'); });
    await page.waitForTimeout(300);
    const cut = await page.evaluate(() => { const e = document.querySelector('.hstats'); e?.scrollIntoView({ block: 'center' }); return [...document.querySelectorAll('.hstat')].filter((x) => x.scrollWidth > x.clientWidth + 1).length; });
    await page.screenshot({ path: `${out}/${tag}-hero.png` });
    check(`${tag} the stat names fit`, cut === 0);
    for (const [name, c] of Object.entries(CHESTS)) {
      await page.evaluate(([h, c]) => {
        window.__kit.hideWinFlow();
        document.getElementById('title').hidden = true; document.getElementById('end').hidden = false;
        window.__kit.showWinFlow({ world: { summary: () => ({ time: 112, kills: 8, damageDealt: 30921 }), dungeonDef: { boss: 'kilnMother' } }, rewards: { heroXp: 319, levelsGained: 0, embersGained: 138, items: c.items, chest: { kind: 'wooden', items: c.chest }, treasures: [] }, hero: h, boss: null, heroArt: null, still: true });
      }, [heroWith(c.items), c]);
      await page.waitForTimeout(400);
      await page.mouse.click(W / 2, 20);
      await page.waitForTimeout(500);
      const box = await page.locator('#winflow .wf-chest').boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.7);
      await page.waitForTimeout(900);
      const C = await page.evaluate(() => {
        const root = document.getElementById('winflow'), t = (s) => root.querySelector(s)?.textContent, w = root.querySelector('.wf-wear');
        const off = [...root.querySelectorAll('.wf-item p, button')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && (q.left < -1 || q.right > innerWidth + 1 || q.bottom > innerHeight + 1); }).map((e) => e.className);
        return { name: t('.wf-name'), up: t('.wf-up'), also: t('.wf-also'), more: t('.wf-moreitems'), wear: w.hidden ? '' : w.textContent, green: !w.hidden && !w.classList.contains('swap'), scroll: root.scrollHeight - root.clientHeight, off };
      });
      await page.screenshot({ path: `${out}/${tag}-chest-${name}.png` });
      console.log(tag, name, JSON.stringify(C));
      check(`${tag} ${name}: nothing cut`, C.scroll <= 1 && !C.off.length);
      check(`${tag} ${name}: a green button beside no fall`, !C.green || !/-\d/.test(`${C.up} ${C.also} ${C.wear}`));
      check(`${tag} ${name}: the button is about the piece shown`, { mixed: C.name === hood.name && C.wear === 'Wear it', twohelms: C.name === lid.name && C.wear === 'Wear it', both: /^Wear both\+/.test(C.wear), trade: C.wear === 'Make the trade' }[name]);
    }
    check(`${tag} page errors ${errs.join('; ')}`, !errs.length);
    await ctx.close();
  };
  try { await Promise.all([one(390, 844, false), one(320, 568, true), one(568, 320, false)]); } finally { await b.close(); srv.close(); }
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
