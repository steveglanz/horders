// Batch 16 step 5zzzn (23 Dec 2026): gear tells one story. On the built page, with the 5zzzm veteran's Key save:
//  - every worn Treasure's card in Bags & Forge says one number for its effect (the rank's), not rank 1's;
//  - the chest of that Key +20 win leads with the weapon that went up and names the new ring under it, on the smallest
//    phones too, with nothing cut or scrolled.
// Batch 16 step 5zzzo: ROLL=1 plays the same win with only a better roll in it, and wants the chest to name every
// stat that fell and one more that rose (steps 5zzzze and 5zzzzr). ALSO=1 has another worn piece lead, so the roll is told on the smaller
// "Also up" line, as the 5zzzzb veteran saw it.
// With either, WEAR=1 adds a better helm to put on and FX=1 a Key's effect on the ring: the chest at its fullest
// (with both, short phones leave the "Also up" line to More, as before).
// Batch 16 step 5zzzzzg: PRICE=1 is a chest of its own: a better helm that costs health and damage leads, and a chest piece a foe
// dropped that costs health waits under it. Both say what they give and take before Wear it (step 5zzzzzm).
// Usage: npx vite build && node tools/gearstory5zzzn.cjs <outDir> <hero.json>   (VPS=390x844,320x568,568x320; about 30 s)
const { chromium } = require('playwright');
const http = require('http');
const { buildSync } = require('esbuild');
const fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots/gearstory');
fs.mkdirSync(out, { recursive: true });
const hero = fs.readFileSync(path.resolve(process.argv[3] || 'tools/heroes/matrix/emberwright/hero-t4.json'), 'utf8');
const VPS = (process.env.VPS || '390x844,320x568,568x320').split(',').map((v) => v.split('x').map(Number));
const ALSO = !!process.env.ALSO;
const ROLL = !!process.env.ROLL || ALSO;
// Batch 16 step 5zzzzj: COPY=1 raises the weapon's item level with a copy that lowers two stats (HP=1: and a chest piece put on
// mid-run lowered max health, said under the ring by its own name).
const COPY = !!process.env.COPY, HP = !!process.env.HP;
const PRICE = !!process.env.PRICE;
const WEAR = !!process.env.WEAR, FX = !!process.env.FX;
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
    const r = await page.evaluate(([h, only, also, wear, fx, copy, hp, price]) => {
      // Batch 16 step 5zzzzr: the longest line a roll can make: three stats up and two down (it always raises more than it lowers).
      const MOVES = [{ stat: 'swiftness', by: 12.5 }, { stat: 'vitality', by: 45 }, { stat: 'power', by: 7.8 }, { stat: 'haste', by: -10.3 }, { stat: 'reach', by: -48.9 }];
      const { showWinFlow } = window.__kit;
      const wid = h.equipped.weapon;
      const w = h.inventory.find((i) => i.id === wid);
      const am = h.inventory.find((i) => i.id === h.equipped.trinket);
      const ring = { id: 'new1', slot: 'ring', rarity: 'epic', ilvl: 40, name: "The Taster's Ring", stats: [{ stat: 'crit', value: 3 }], treasure: 'tastersRing', mythic: 'gluttonsGem', rank: 1 };
      h.inventory = h.inventory.filter((i) => i.treasure !== 'tastersRing' || i.id === h.equipped.ring);
      h.inventory.push(ring);
      const note = (x) => ({ treasure: w.treasure, rank: 3, ...x });
      const rewards = { heroXp: 0, levelsGained: 0, embersGained: 412, items: [ring], chest: { kind: 'hoard', items: [ring] }, treasures: !w.treasure ? [] : only ? [note({ roll: 11, moves: MOVES }), ...(also && am?.treasure ? [{ treasure: am.treasure, rank: 3, ilvl: [am.ilvl - 1, am.ilvl] }] : [])] : [note({ embers: 35 }), note({ ilvl: [w.ilvl, w.ilvl + 1], ...(copy ? { moves: MOVES } : {}) }), ...(copy ? [] : [note({ roll: 11 })])] };
      if (hp) {
        const coat = { id: 'new3', slot: 'chest', rarity: 'rare', ilvl: 40, name: 'Bed Warmer', stats: [] };
        h.inventory.push(coat); h.equipped.chest = coat.id; rewards.items.push(coat);
        const on = { id: 'new4', slot: 'head', rarity: 'epic', ilvl: 60, name: "The Sweep's Hood", stats: [] };
        h.inventory.push(on); h.equipped.head = on.id; rewards.items.push(on);
        rewards.wornHp = { from: 965, to: 940, by: coat.id };
      }
      if (wear) {
        const helm = { id: 'new2', slot: 'head', rarity: 'epic', ilvl: 90, name: 'The Bargee\'s Hood', stats: [{ stat: 'vitality', value: 900 }, { stat: 'power', value: 400 }] };
        h.inventory.push(helm); rewards.items.push(helm); rewards.chest.items.push(helm);
      }
      if (price) {
        const piece = (id, slot, ilvl, name, stats) => ({ id, slot, rarity: 'legendary', ilvl, name, stats: Object.entries(stats).map(([stat, value]) => ({ stat, value })) });
        const old = [piece('old1', 'head', 52, 'Old Hood', { vitality: 240, haste: 22 }), piece('old2', 'chest', 52, 'Old Coat', { vitality: 240 })];
        const helm = piece('new5', 'head', 54, "The Bargee's Hood", { vitality: 100, haste: 2, swiftness: 60 });
        const coat = piece('new6', 'chest', 54, 'Furnace-Kept Greatcoat', { vitality: 100, power: 120 });
        h.inventory.push(...old, helm, coat);
        for (const o of old) h.equipped[o.slot] = o.id;
        rewards.items = [helm, coat]; rewards.chest.items = [helm]; rewards.treasures = [];
      }
      if (fx) rewards.keySteer = { picked: 'secondFiring', cards: [{ slot: 'hands', id: 'secondFiring', rank: 1, had: 4, was: 0, now: 0 }, { slot: 'head', id: 'firstScore', rank: 2, had: 1, was: 1, now: 0.1 }] };
      w.ilvl += 1;
      document.getElementById('title').hidden = true;
      document.getElementById('end').hidden = false;
      showWinFlow({ world: { summary: () => ({ time: 133, kills: 88, damageDealt: 214000 }), dungeonDef: { boss: 'kilnMother' } }, rewards, hero: h, boss: null, heroArt: null, still: true });
      return also ? am.name : w.name;
    }, [JSON.parse(hero), ROLL, ALSO, WEAR, FX, COPY, HP, PRICE]);
    await page.waitForTimeout(400);
    await page.mouse.click(W / 2, 20);
    await page.waitForTimeout(500);
    const box = await page.locator('#winflow .wf-chest').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.7);
    await page.waitForTimeout(900);
    const C = await page.evaluate(() => {
      const root = document.getElementById('winflow'); const t = (s) => root.querySelector(s)?.textContent;
      const off = [...root.querySelectorAll('.wf-item p, button')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && (q.left < -1 || q.right > innerWidth + 1 || q.bottom > innerHeight + 1); }).map((e) => e.className);
      return { name: t('.wf-name'), kind: t('.wf-kind'), up: t('.wf-up'), more: root.querySelector('.wf-moreitems').offsetParent ? t('.wf-moreitems') : '', also: t('.wf-also'), hp: t('.wf-hp'), alsoSeen: !!root.querySelector('.wf-also').offsetParent, scroll: root.scrollHeight - root.clientHeight, off };
    });
    await page.screenshot({ path: `${out}/${tag}-chest.png` });
    console.log(tag, JSON.stringify(C));
    if (PRICE) {
      check(`${tag} the helm says what it gives and takes`, /^A trade for your worn helm: \+[\d.]+% move speed, -140 health, -\d+\.\d% firepower$/.test(C.up));
      check(`${tag} so does the coat under it`, /^A trade for yours: Furnace-Kept Greatcoat \(Legendary chest piece: \+[\d.]+% firepower, -140 health\)$/.test(C.also) && (C.alsoSeen || H < 700));
    } else if (ALSO) check(`${tag} the roll beside it names every loss`, C.name === r && /^Also up: your weapon, better roll \(\+12\.5% move speed, \+45 health, \+7\.8% damage, -10\.3% attack speed, -48\.9% pickup range\)/.test(C.also) && (C.alsoSeen || (FX && H < 700) || (HP && large && (FX || WEAR))));
    else check(`${tag} the weapon that went up leads`, C.name === r && (ROLL ? /^Better roll: \+12\.5% move speed, \+45 health, \+7\.8% damage, -10\.3% attack speed, -48\.9% pickup range$/ : COPY ? /^Your weapon goes up: iLvl \d+ to \d+ \(\+12\.5% move speed, \+45 health, \+7\.8% damage, -10\.3% attack speed, -48\.9% pickup range\)$/ : /^Your weapon goes up: iLvl \d+ to \d+$/).test(C.up));
    if (HP) check(`${tag} the fall in health names its piece first`, /^Bed Warmer, put on mid-run: max health \d+ to \d+$/.test(C.hp));
    if (!PRICE) check(`${tag} the new ring is named`, /^Also in the chest: The Taster's Ring \(new Treasure\)/.test(C.more) || (FX && H < 700) || ((ROLL || COPY || HP) && (W > H || large || WEAR || (HP && (COPY || ALSO) && H < 700))));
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
