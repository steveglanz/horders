// Batch 12 step 6 (17 Dec 2026, batch 10 panel issue 7): a Key win's time against par and the shorter end screen past
// the caps, shot at 320x568 and 390x844 on a capped hero (the batch 10 panel's hour-10 save). Kinds:
//   key      Key win at 1:51, Key +10 -> +12, 3 pieces of loot (past the caps: no XP bar, loot folded)
//   keyslow  Key win at 9:12, Key stays +10
//   keyloss  Key lost at 5:10, Key +10 -> +9
//   plain    plain tier-15 win, 3 pieces (past the caps)
//   opened   as plain, the fold tapped open
//   young    the same save at level 14 / tier 10 (under the caps): XP bar and loot rows as before, par line still shown
// Prints the short screen's lines and the loot box's text; fails on a cut line, a page error, an XP bar past the caps
// or a missing one before them, and loot not folded past the caps.
// Batch 12 fixes 9a-9c: par is the place's (Kiln 4:45); the loss's Key line must be on the short screen; kind keyrun
// starts a real Key from the hub (onKey), checks the run HUD names the Key ("Key +N"), ends it as a win and checks the
// end button names the next Key ("Key +M again").
// Usage: npx vite build && node tools/keyparshots.cjs <hero.json> <outDir>
const { chromium } = require('playwright');
const { runStarted, pastWin } = require('./runlib.cjs');
const http = require('http'), fs = require('fs'), path = require('path');
const heroFile = process.argv[2]; const out = path.resolve(process.argv[3] || 'tools/shots');
fs.mkdirSync(out, { recursive: true });
const hero = fs.readFileSync(heroFile, 'utf8');
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
(async () => {
  const b = await chromium.launch();
  let bad = 0;
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) for (const kind of (process.env.KINDS ? process.env.KINDS.split(',') : ['key', 'keyslow', 'keyloss', 'plain', 'opened', 'young', 'keyrun'])) {
    const ctx = await b.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, hero);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub());
    await page.waitForTimeout(600);
    if (kind === 'keyrun') {
      await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.render(); h.onKey(); });
      await runStarted(page, { ticks: 30 });
      const tag = `${viewport.width}x${viewport.height}-keyrun`;
      const hud = await page.evaluate(() => ({ timer: document.getElementById("timer").innerText, hp: document.querySelector("#hud .hp").getBoundingClientRect().width, next: document.getElementById("next").innerText, level: window.__ember.scene().world.keyLevel }));
      await page.screenshot({ path: path.join(out, `${tag}-hud.png`) });
      await page.evaluate(() => { const w = window.__ember.scene().world; w.victory = true; w.time = 120; });
      await page.waitForFunction(() => !document.getElementById('end').hidden, null, { timeout: 10000 });
      await page.waitForTimeout(800);
      await pastWin(page);
      const again = await page.evaluate(() => ({ text: document.getElementById('againBtn').innerText, key: window.__ember.hero().keys?.kiln }));
      await page.evaluate(() => document.querySelector('#end').scrollTo(0, 1e4));
      await page.screenshot({ path: path.join(out, `${tag}-end.png`) });
      const ok = hud.level > 0 && hud.timer.startsWith(`Key +${hud.level} · `) && again.text === `On to Key +${again.key}` && !errs.length;
      if (!ok) bad++;
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${tag}: HUD "${hud.timer}" over "${hud.next}", health bar ${Math.round(hud.hp)} px (Key +${hud.level}) | end button "${again.text}" (Key now +${again.key})${errs.length ? ` ERR ${errs[0]}` : ''}`);
      await ctx.close();
      continue;
    }
    await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 10; h.render(); document.getElementById('startBtn').click(); });
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 20000 });
    const res = await page.evaluate((kind) => {
      const sc = window.__ember.scene(); const w = sc.world; const hero = window.__ember.hero();
      sc.scene.pause();
      if (kind === 'young') { hero.level = 14; hero.maxTier = 10; hero.xp = 1200; }
      const key = kind.startsWith('key') || kind === 'young';
      w.victory = kind !== 'keyloss'; w.state = 'ended';
      w.time = kind === 'keyslow' ? 552 : kind === 'keyloss' ? 310 : kind === 'plain' || kind === 'opened' ? 201 : 111;
      // Three pieces from the bag that are not worn: real items, so the fold's "better than yours" is the real check.
      const worn = new Set(Object.values(hero.equipped));
      const items = kind === 'keyloss' ? [] : hero.inventory.filter((i) => !worn.has(i.id)).slice(-3);
      const rewards = { heroXp: kind === 'young' ? 840 : 0, items, levelsGained: 0, carriedEmbers: 22 };
      if (key) Object.assign(rewards, { keyFrom: 10, keyTo: kind === 'keyslow' ? 10 : kind === 'keyloss' ? 9 : 12, keyEmbers: kind === 'keyloss' ? 40 : 80 });
      sc.hud.showEnd(w, rewards, hero);
      if (kind === 'opened') document.querySelector('#rewards .lootFold')?.click();
      const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
      const brief = [...document.querySelectorAll('#endBrief div')].filter((d) => d.offsetParent);
      return {
        brief: brief.map((d) => d.innerText), cut: brief.filter((d) => d.scrollWidth > d.clientWidth + 1).map((d) => d.innerText),
        bar: vis(document.querySelector('#endXp .meter')), fold: vis(document.querySelector('#rewards .lootFold')) ? document.querySelector('#rewards .lootFold').innerText : '',
        rows: [...document.querySelectorAll('#rewards .item')].filter(vis).length, items: items.length,
        keynote: document.querySelector('#endXp .keynote')?.textContent.trim() ?? '',
      };
    }, kind);
    await page.waitForTimeout(1500);
    const tag = `${viewport.width}x${viewport.height}-${kind}`;
    await page.evaluate(() => document.querySelector('#end').scrollTo(0, 0));
    await page.screenshot({ path: path.join(out, `${tag}.png`) });
    const capped = kind !== 'young';
    const par = kind === 'keyloss' ? res.brief.some((l) => /^Fell at \d+:\d\d \. Key down 1 to \+9$/.test(l))
      : kind.startsWith('key') || kind === 'young' ? res.brief.some((l) => /^Key .*, par 4:45$/.test(l)) : true;
    const ok = !res.cut.length && !errs.length && par && res.bar === !capped
      && (!res.items || (capped ? (kind === 'opened' ? res.rows === res.items : !!res.fold && res.rows === 0) : res.rows === res.items && !res.fold));
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${tag}: ${res.brief.join(' | ')} | XP bar ${res.bar ? 'shown' : 'hidden'} | loot ${res.fold ? `folded "${res.fold}"` : `${res.rows}/${res.items} rows`}${res.keynote ? ` | More: ${res.keynote}` : ''}${res.cut.length ? ` CUT: ${res.cut}` : ''}${errs.length ? ` ERR ${errs[0]}` : ''}`);
    await ctx.close();
  }
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
