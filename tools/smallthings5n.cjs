// Batch 16 step 5n (roadmap.md; all-8 panel, 20 Dec 2026): the panel's small things, shot and checked on phones.
//   tip     the Run level badge's tap tip fits in 3 lines at 320 px and says the Spark comes once the fight ends (kid: 4 lines)
//           (the capstone banner "Took <Spark>" for the duo's "no Spark at level 2" is a unit test: tests/small-things-5n.test.ts)
//   ding    after a delve ends and the next one starts, "Cleared!" doesn't show at 0:00 (kid): the HUD's #ding has no .show
//   forge   the Bags & Forge sheet has a Forge line under the bag (co-op duo: empty lower half, "no obvious upgrade");
//           a hero with embers gets a button that opens the piece's card; one without gets what the raise costs
//   compare a spare piece's card says what equipping it changes stat by stat; a worn piece's card says which stat
//           Temper rerolls (min-maxer)
//   names   in a 2D bot party, an ally's name over your own hero fades back (casual, survivors fan: names pile over me)
// Fails on a page error or a check below. Usage: npx vite build && node tools/smallthings5n.cjs <outDir> [tip,ding,forge,compare,names]
//   (HERO=tools/heroes/hero-h10-keys.json for forge/compare/names/ding; POOR=tools/heroes/hero-t4.json for forge)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/smallthings5n');
const only = (process.argv[3] || 'tip,ding,forge,compare,names').split(',');
fs.mkdirSync(out, { recursive: true });
const rich = fs.readFileSync(path.resolve(process.env.HERO || 'tools/heroes/hero-h10-keys.json'), 'utf8');
const poor = fs.readFileSync(path.resolve(process.env.POOR || 'tools/heroes/hero-t4.json'), 'utf8');
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

(async () => {
  const b = await chromium.launch();
  const open = async (hero, viewport, query = '') => {
    const ctx = await b.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.addInitScript((s) => { if (sessionStorage.getItem('seeded')) return; localStorage.clear(); localStorage.setItem('horders.hero.v1', s); sessionStorage.setItem('seeded', '1'); }, hero);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0${query}`);
    await page.waitForFunction(() => !!window.__ember?.hub());
    await page.waitForTimeout(700);
    return { ctx, page, errs };
  };
  const delve = async (page) => {
    await page.evaluate(() => { window.__ember.hub().go('town'); document.getElementById('startBtn').click(); });
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 60000 });
  };
  const P320 = { width: 320, height: 568 }, P390 = { width: 390, height: 844 };

  if (only.includes('tip')) {
    const { ctx, page, errs } = await open(rich, P320);
    await delve(page);
    await page.tap('#level');
    await page.waitForTimeout(300);
    const t = await page.evaluate(() => { const e = document.getElementById('tip'); const lh = parseFloat(getComputedStyle(e).lineHeight) || 16; const pad = parseFloat(getComputedStyle(e).paddingTop) + parseFloat(getComputedStyle(e).paddingBottom); return { text: e.textContent, lines: Math.round((e.getBoundingClientRect().height - pad) / lh) }; });
    await page.screenshot({ path: path.join(out, 'tip-320.png') });
    ok(/once the fight ends/.test(t.text), `tip: says the Spark comes once the fight ends: "${t.text}"`);
    ok(t.lines <= 3, `tip: ${t.lines} lines at 320 px (main: 5)`);
    ok(!errs.length, `tip: no page errors ${errs.join(' | ')}`);
    await ctx.close();
  }

  if (only.includes('ding')) {
    const { ctx, page, errs } = await open(rich, P390);
    await delve(page);
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 8; });
    let dings = 0;
    const t0 = Date.now();
    while (Date.now() - t0 < 300000) {
      const st = await page.evaluate(() => ({ end: window.__ember.scene()?.world?.state === 'ended', d: document.getElementById('ding').classList.contains('show') }));
      if (st.d) dings++;
      if (st.end) break;
      await page.waitForTimeout(200);
    }
    await page.waitForTimeout(2500);
    const was = await page.evaluate(() => ({ text: document.getElementById('ding').textContent, show: document.getElementById('ding').classList.contains('show') }));
    await page.evaluate(() => document.getElementById('menuBtn').click());
    await page.waitForFunction(() => !!window.__ember?.hub() && !document.getElementById('title').hidden, null, { timeout: 30000 });
    await page.waitForTimeout(600);
    await delve(page);
    await page.waitForTimeout(100);
    const now = await page.evaluate(() => { const d = document.getElementById('ding'); return { show: d.classList.contains('show'), running: d.getAnimations().length, opacity: getComputedStyle(d).opacity, t: window.__ember.scene().world.time }; });
    await page.screenshot({ path: path.join(out, 'ding-next-delve-390.png') });
    console.log(`  last delve's ding: ${JSON.stringify(was)} (seen ${dings} polls); next delve at t=${now.t.toFixed(2)}: ${JSON.stringify(now)}`);
    ok(!now.show && !now.running, 'ding: the last delve\'s "Cleared!" does not play again as the next delve starts');
    ok(!errs.length, `ding: no page errors ${errs.join(' | ')}`);
    await ctx.close();
  }

  if (only.includes('forge')) {
    for (const [tag, hero] of [['rich', rich], ['poor', poor]]) {
      for (const vp of [P390, P320]) {
        const { ctx, page, errs } = await open(hero, vp);
        const f = await page.evaluate(() => {
          const hb = window.__ember.hub(); hb.openBag();
          const heads = [...document.querySelectorAll('#bagList .sec-h span:first-child')].map((e) => e.textContent);
          const go = document.querySelector('#bagList [data-fgo]');
          const fh = [...document.querySelectorAll('#bagList .sec-h')].find((e) => /Forge/.test(e.textContent));
          const after = fh?.nextElementSibling;
          return { heads, go: go?.firstChild?.textContent ?? '', cost: go?.querySelector('.cost')?.textContent ?? '', goId: go?.dataset.fgo ?? '', line: after?.textContent ?? '', embers: hb.hero().embers };
        });
        const tg = `${tag}-${vp.width}`;
        await page.screenshot({ path: path.join(out, `forge-${tg}.png`) });
        ok(f.heads.includes('Forge'), `forge (${tg}): a Forge line under the bag (${f.heads.join(' / ')})`);
        if (tag === 'rich') {
          ok(/^(Upgrade|Refire) your \w+ to iLvl \d+$/.test(f.go) && /^\d+$/.test(f.cost), `forge (${tg}): a button names the next raise and its cost: "${f.go}" ${f.cost}`);
          await page.tap('#bagList [data-fgo]');
          await page.waitForTimeout(400);
          const sh = await page.evaluate(() => ({ open: !document.getElementById('sheet').hidden, item: document.getElementById('sheet').dataset.item }));
          ok(sh.open && sh.item === f.goId, `forge (${tg}): its tap opens that piece's card (${JSON.stringify(sh)})`);
          await page.screenshot({ path: path.join(out, `forge-${tg}-card.png`) });
        } else ok(/^Next: (Upgrade|Refire) your \w+ to iLvl \d+( \(.*\))?, \d+ embers \(you have \d+\)\./.test(f.line), `forge (${tg}): the raise it saves for: "${f.line}"`);
        ok(!errs.length, `forge (${tg}): no page errors ${errs.join(' | ')}`);
        await ctx.close();
      }
    }
  }

  if (only.includes('compare')) {
    for (const vp of [P390, P320]) {
      const { ctx, page, errs } = await open(rich, vp);
      const tg = `${vp.width}`;
      const c = await page.evaluate(() => {
        const hb = window.__ember.hub(); const h = hb.hero(); hb.openBag();
        const worn = new Set(Object.values(h.equipped));
        const spare = h.inventory.find((i) => !worn.has(i.id) && i.slot === 'weapon' && i.stats.length > 1) ?? h.inventory.find((i) => !worn.has(i.id));
        hb.openItem(spare.id);
        const sw = document.querySelector('#sheetBody .swap-stats');
        sw?.scrollIntoView({ block: 'center' });
        return { line: sw?.textContent ?? '', fits: sw ? sw.scrollWidth <= sw.clientWidth + 1 : false };
      });
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(out, `compare-${tg}.png`) });
      ok(/^If you equip it: [+-]/.test(c.line), `compare (${tg}): a spare piece's card names each stat's change: "${c.line}"`);
      ok(c.fits, `compare (${tg}): the line wraps inside the sheet`);
      const t = await page.evaluate(() => {
        const hb = window.__ember.hub(); const h = hb.hero();
        const id = Object.values(h.equipped).find((i) => (h.inventory.find((x) => x.id === i)?.stats.length ?? 0) > 1);
        hb.openItem(id);
        const ln = document.querySelector('#sheetBody .temper-next');
        ln?.scrollIntoView({ block: 'center' });
        return { line: ln?.textContent ?? '', tip: document.querySelector('#sheetBody [data-tm]')?.getAttribute('title') ?? '' };
      });
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(out, `temper-${tg}.png`) });
      ok(/^Temper swaps (Power|Vitality|Haste|Precision|Swiftness|Reach) \(\+[\d.]+%? [a-z ]+\)(, its weakest bonus stat, for a random other one)?\.$/.test(t.line), `compare (${tg}): a worn piece's card says which stat Temper rerolls: "${t.line}"`);
      ok(/^(Reroll (Power|Vitality|Haste|Precision|Swiftness|Reach) \(|Needs)/.test(t.tip), `compare (${tg}): the Temper button's tip names it too: "${t.tip}"`);
      ok(!errs.length, `compare (${tg}): no page errors ${errs.join(' | ')}`);
      await ctx.close();
    }
  }

  if (only.includes('names')) {
    const { ctx, page, errs } = await open(rich, P390, '&botparty=bulwark,lumen,duskblade');
    await delve(page);
    await page.waitForTimeout(600);
    // Stack the party on your hero (the knot at a group start), then let a frame draw.
    const r = await page.evaluate(async () => {
      const s = window.__ember.scene(); const w = s.world;
      s.warp = 0;
      for (let i = 1; i < w.heroes.length; i++) { const q = w.heroData(i).player; q.x = w.player.x + (i - 2) * 14; q.y = w.player.y + 30; q.px = q.x; q.py = q.y; }
      await new Promise((res) => setTimeout(res, 400));
      const me = s.player;
      const box = { l: me.x - me.displayWidth * 0.32, r: me.x + me.displayWidth * 0.32, t: me.y - me.displayHeight * 0.45, b: me.y + me.displayHeight * 0.45 };
      return s.allies.map((al) => { const lb = al.label; const hw = lb.displayWidth / 2; const over = lb.x - hw < box.r && lb.x + hw > box.l && lb.y - lb.displayHeight < box.b && lb.y > box.t; return { name: lb.text, over, alpha: lb.alpha }; });
    });
    await page.screenshot({ path: path.join(out, 'names-390.png') });
    console.log(`  ${JSON.stringify(r)}`);
    ok(r.some((x) => x.over), 'names: at least one ally name lands over your hero in the knot');
    ok(r.every((x) => !x.over || x.alpha < 0.5), 'names: every name over your hero fades back');
    ok(!errs.length, `names: no page errors ${errs.join(' | ')}`);
    await ctx.close();
  }

  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
