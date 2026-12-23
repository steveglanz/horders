// Batch 16 step 5zzzn (23 Dec 2026): gear tells one story. On the built page, with the 5zzzm veteran's Key save:
//  - every worn Treasure's card in Bags & Forge says one number for its effect (the rank's), not rank 1's;
//  - the chest of that Key +20 win leads with the weapon that went up and names the new ring under it, on the smallest
//    phones too, with nothing cut or scrolled.
// Batch 16 step 5zzzo: ROLL=1 plays the same win with only a better roll in it, and wants the chest to name the stat that
// rose and the one that fell.
// Usage: npx vite build && node tools/gearstory5zzzn.cjs <outDir> <hero.json>   (VPS=390x844,320x568,568x320; about 30 s)
const { chromium } = require('playwright');
const http = require('http');
const { buildSync } = require('esbuild');
const fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots/gearstory');
fs.mkdirSync(out, { recursive: true });
const hero = fs.readFileSync(path.resolve(process.argv[3] || 'tools/heroes/matrix/emberwright/hero-t4.json'), 'utf8');
const VPS = (process.env.VPS || '390x844,320x568,568x320').split(',').map((v) => v.split('x').map(Number));
const ROLL = !!process.env.ROLL;
let bad = 0;
const check = (what, ok) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) bad++; };

(async () => {
  // The card and the chest, bundled on their own and run in the built page, which holds their styles and fonts.
  const kit = buildSync({
    stdin: { contents: "export { itemHtml } from './client/ui'; export { showWinFlow } from './client/winflow';", resolveDir: process.cwd(), loader: 'ts' },
    bundle: true, write: false, format: 'iife', globalName: '__kit', logLevel: 'error', define: { 'import.meta.env': '{}' },
    loader: { '.css': 'empty', '.mp3': 'empty', '.png': 'empty', '.webp': 'empty', '.woff2': 'empty' },
  }).outputFiles[0].text;
  const page0 = fs.readFileSync(path.resolve('dist/index.html'));
  const srv = http.createServer((q, r) => {
    const f = path.join(path.resolve('dist'), decodeURIComponent(q.url.split('?')[0]));
    if (q.url.split('?')[0] === '/') { r.writeHead(200, { 'content-type': 'text/html' }); r.end(page0); return; }
    if (!f.startsWith(path.resolve('dist')) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.png') ? 'image/png' : 'application/octet-stream' }); r.end(fs.readFileSync(f));
  }).listen(0);
  const b = await chromium.launch();
  const one = async (W, H, large) => {
    const tag = `${W}x${H}${large ? '-large' : ''}`;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.addInitScript(([h, l]) => {
      localStorage.setItem('horders.hero.v1', h);
      if (l) localStorage.setItem('horders.display.v1', JSON.stringify({ text: 'large' }));
    }, [hero, large]);
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message + (process.env.STACK ? e.stack : '')));
    await page.route('https://*.supabase.co/**', (r) => r.abort());
    await page.goto(`http://127.0.0.1:${srv.address().port}/`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 20000 });
    await page.evaluate(kit + ';window.__kit = __kit;');
    const cards = await page.evaluate((h) => {
      const { itemHtml } = window.__kit;
      const text = (it) => { const d = document.createElement('div'); d.innerHTML = itemHtml(it); return d.innerText.replace(/\s+/g, ' '); };
      const on = new Set(Object.values(h.equipped));
      return h.inventory.filter((i) => i.treasure && on.has(i.id)).map((i) => ({ name: i.name, rank: i.rank, text: text(i) }));
    }, JSON.parse(hero));
    if (tag === '390x844') for (const c of cards) console.log('  ', c.text);
    const r = await page.evaluate(([h, only]) => {
      const { showWinFlow } = window.__kit;
      const wid = h.equipped.weapon;
      const w = h.inventory.find((i) => i.id === wid);
      const ring = { id: 'new1', slot: 'ring', rarity: 'epic', ilvl: 40, name: "The Taster's Ring", stats: [{ stat: 'crit', value: 3 }], treasure: 'tastersRing', mythic: 'gluttonsGem', rank: 1 };
      h.inventory = h.inventory.filter((i) => i.treasure !== 'tastersRing' || i.id === h.equipped.ring);
      h.inventory.push(ring);
      const note = (x) => ({ treasure: w.treasure, rank: 3, ...x });
      const rewards = { heroXp: 0, levelsGained: 0, embersGained: 412, items: [ring], chest: { kind: 'hoard', items: [ring] }, treasures: !w.treasure ? [] : only ? [note({ roll: 11, moves: [{ stat: 'swiftness', by: 12.5 }, { stat: 'power', by: 1 }, { stat: 'haste', by: -10.3 }, { stat: 'vitality', by: -13 }] })] : [note({ embers: 35 }), note({ ilvl: [w.ilvl, w.ilvl + 1] }), note({ roll: 11 })] };
      w.ilvl += 1;
      document.getElementById('title').hidden = true;
      document.getElementById('end').hidden = false;
      showWinFlow({ world: { summary: () => ({ time: 133, kills: 88, damageDealt: 214000 }), dungeonDef: { boss: 'kilnMother' } }, rewards, hero: h, boss: null, heroArt: null, still: true });
      return w.name;
    }, [JSON.parse(hero), ROLL]);
    await page.waitForTimeout(400);
    await page.mouse.click(W / 2, 20);
    await page.waitForTimeout(500);
    const box = await page.locator('#winflow .wf-chest').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.7);
    await page.waitForTimeout(900);
    const C = await page.evaluate(() => {
      const root = document.getElementById('winflow'); const t = (s) => root.querySelector(s)?.textContent;
      const off = [...root.querySelectorAll('.wf-item p, button')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && (q.left < -1 || q.right > innerWidth + 1 || q.bottom > innerHeight + 1); }).map((e) => e.className);
      return { name: t('.wf-name'), kind: t('.wf-kind'), up: t('.wf-up'), more: root.querySelector('.wf-moreitems').offsetParent ? t('.wf-moreitems') : '', also: t('.wf-also'), scroll: root.scrollHeight - root.clientHeight, off };
    });
    await page.screenshot({ path: `${out}/${tag}-chest.png` });
    console.log(tag, JSON.stringify(C));
    check(`${tag} the weapon that went up leads`, C.name === r && (ROLL ? /^Better roll: \+12\.5% move speed, -10\.3% attack speed$/ : /^Your weapon goes up: iLvl \d+ to \d+$/).test(C.up));
    check(`${tag} the new ring is named`, /^New Treasure: The Taster's Ring/.test(C.more));
    check(`${tag} nothing cut or scrolled`, C.scroll <= 1 && !C.off.length);
    check(`${tag} page errors ${errs.join('; ')}`, !errs.length);
    await ctx.close();
  };
  try {
    for (const [W, H] of VPS) await one(W, H, false);
    await one(320, 568, true);
    await one(568, 320, true);
  } finally { await b.close(); srv.close(); }
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
