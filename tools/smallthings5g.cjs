// Batch 16 step 5g (19 Dec 2026 panel, "small things"): one check for the small finds this step fixed in the client.
//
//   (a) Omens: the place pill counts the world boss's Omen once its status arrives (was "5 Omens" on a fresh load,
//       "6" after any other screen). The boss status is stubbed (no backend here): cloud.online and cloud.bossStatus.
//   (b) Two drafts back to back: the first says "Spark 1 of 2", the second "Spark 2 of 2" (step 5zx; was "Pick") and the Spark just taken
//       (on its own card since step 5zzzk: both come from one deal).
//   (c) Town: one "New" tag at a time when every building is new at once (casual: five at once).
//   (d) Bags: the "Wearing now" line says the gear score change (average item level of worn gear), not the stat gap.
//   (e) 3D Flue chimneys: covered by tests/flue-stack.test.ts; Main menu keeps the place played: tools/againcheck.cjs.
//
//   npx vite build && node tools/smallthings5g.cjs [hero.json]
// Prints ok/FAIL lines; exits 1 on any FAIL. 2D (hd2d=0), 390x844, god mode, backend blocked.
const { chromium } = require('playwright');
const { runStarted } = require('./runlib.cjs');
const http = require('http'); const fs = require('fs'); const path = require('path');

const HERO_FILE = process.argv[2] || '/mnt/project-files/horders/playtesters/reports/2026-12-19-batch16/heroes/casual-bulwark-l10.json';
const HERO = fs.readFileSync(HERO_FILE, 'utf8');
const dist = path.resolve('dist');
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);

let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; return ok; };

(async () => {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, HERO);
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?hd2d=0&god=1&seed=7`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(1500);

    // (c) one New tag.
    const tags = await page.evaluate(() => [...document.querySelectorAll('#townPlates .town-plate')].map((p) => `${p.dataset.b}:${p.querySelector('.tb')?.textContent ?? ''}`));
    const news = tags.filter((t) => t.endsWith(':New'));
    check(news.length === 1, `(c) the town shows ${news.length} "New" tag(s): ${tags.join(', ')}`);

    // (a) the boss's Omen arrives after the first render.
    const omens = await page.evaluate(async () => {
      const e = window.__ember, hub = e.hub();
      const pill = () => document.querySelector('#placePill .tp-omens')?.textContent ?? '';
      const before = pill();
      // An Omen the week doesn't carry at this tier: any id not already counted (the pill names counts, not ids).
      const ids = ['kindledDead', 'sharedPain', 'quickened', 'warded', 'volatileGround', 'twiceFired', 'closeRanks', 'offTheLeash'];
      Object.defineProperty(e.cloud, 'online', { get: () => true, configurable: true });
      let after = before, used = '';
      for (const id of ids) {
        e.cloud.bossStatus = async () => ({ id: 1, name: 'glut', title: 'Uncle Glut', hp: 400000, max_hp: 500000, omen: id, fighters: 3, my_damage: 0, unclaimed: [] });
        hub.boss = undefined;
        hub.render();
        await hub.refreshBoss();
        after = pill(); used = id;
        if (after !== before) break;
      }
      return { before, after, used, omen: hub.bossOmen() ?? '' };
    });
    check(!!omens.omen, `(a) the stubbed world boss carries an Omen here (${omens.omen || 'none'})`);
    check(omens.before !== omens.after, `(a) the pill's count moves when the boss's Omen arrives: "${omens.before}" -> "${omens.after}"`);

    // (d) the Wearing now line in an item sheet.
    const gs = await page.evaluate(() => {
      const hub = window.__ember.hub(), h = window.__ember.hero();
      const worn = new Set(Object.values(h.equipped));
      let it = h.inventory.find((i) => !worn.has(i.id) && h.equipped[i.slot]);
      if (!it) {
        // A bag copy of a worn piece, 10 item levels lower (the min-maxer's case), so every save can show the line.
        const w0 = h.inventory.find((i) => worn.has(i.id));
        if (!w0) return null;
        it = { ...JSON.parse(JSON.stringify(w0)), id: `${w0.id}-5g`, ilvl: w0.ilvl - 10 };
        h.inventory.push(it);
      }
      const cur = h.inventory.find((i) => i.id === h.equipped[it.slot]);
      const items = Object.values(h.equipped).map((id) => h.inventory.find((i) => i.id === id)).filter(Boolean);
      const want = Math.round((items.reduce((a, i) => a + i.ilvl, 0) / items.length) * 10) / 10;
      hub.openItem(it.id);
      const line = [...document.querySelectorAll('#sheet .sec-h')].find((e) => /Wearing now/.test(e.textContent))?.textContent ?? '';
      // Batch 16 step 5zzzc: the truth is the Equip button itself (the slot's Forge levels carry over), then put back.
      const was = JSON.stringify(it), ilvl = it.ilvl, curIlvl = cur.ilvl;
      document.querySelector('#sheetBody [data-e]').click();
      const on = Object.values(h.equipped).map((id) => h.inventory.find((i) => i.id === id)).filter(Boolean);
      const after = Math.round((on.reduce((a, i) => a + i.ilvl, 0) / on.length) * 10) / 10;
      delete it.forged; Object.assign(it, JSON.parse(was)); h.equipped[it.slot] = cur.id;
      return { line, d: Math.round((after - want) * 10) / 10, it: ilvl, cur: curIlvl };
    });
    if (gs) {
      const shown = Number((gs.line.match(/Gear score\s*([+-]?[\d.]+)/) ?? [])[1]);
      check(gs.d === 0 ? /same/.test(gs.line) : Math.abs(shown - gs.d) < 0.05, `(d) iLvl ${gs.it} for a worn ${gs.cur}: "${gs.line.trim()}" (gear score moves ${gs.d})`);
    } else console.log('     (d) no bag piece for a worn slot in this save; skipped');
    await page.evaluate(() => { document.getElementById('sheet').hidden = true; });

    // (b) two drafts back to back.
    await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.render(); document.getElementById('startBtn').click(); });
    await runStarted(page, { timeout: 120000 });
    await page.waitForTimeout(1500);
    // Exactly two levels at once (the loadout's XP bonus divided out, a level at a time).
    await page.evaluate(() => { const w = window.__ember.scene().world, p = w.player, to = p.level + 2; for (let k = 0; k < 20 && p.level < to; k++) w.gainXp(((p.xpToNext - p.xp) * 1.01) / (w.loadout.xpMult || 1)); });
    const d1 = await page.waitForFunction(() => { const d = document.getElementById('draft'); return !d.hidden && document.querySelectorAll('#cards .card').length ? document.getElementById('draftLevel').innerText : null; }, null, { timeout: 30000 }).then((h) => h.jsonValue(), () => '');
    check(/Spark 1 of [23]/i.test(d1), `(b) first draft: "${d1.replace(/\n/g, ' / ')}"`);
    const name = await page.evaluate(() => { const c = document.querySelector('#cards .card'); const n = c.querySelector('.name')?.firstChild?.textContent ?? ''; c.click(); return n; });
    const d2 = await page.waitForFunction(() => { const d = document.getElementById('draft'); const t = document.getElementById('draftLevel').innerText; return !d.hidden && /Spark 2 of/i.test(t) ? t : null; }, null, { timeout: 15000 }).then((h) => h.jsonValue(), () => '');
    const taken = await page.evaluate(() => { const c = document.querySelector('#cards .card.taken'); return c ? `${c.querySelector('.name').firstChild.textContent}: ${c.querySelector('.rank').textContent}` : ''; });
    check(/Spark 2 of [23]/i.test(d2) && taken.startsWith(name), `(b) second draft: "${d2.replace(/\n/g, ' / ')}" (${taken})`);
    check(!errs.length, `no page errors ${errs.length ? JSON.stringify(errs.slice(0, 3)) : ''}`);
    await ctx.close();
  } finally { await browser.close(); srv.close(); }
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exitCode = bad ? 1 : 0;
})();
