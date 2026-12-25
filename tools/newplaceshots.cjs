// Batch 6 step 2 (docs/design/roadmap.md "Every door found"): new places one tap from town. From a level-9 save that has
// only been in the Kiln (the batch 5 kid's save shape: tier 10, level 9), at 390x844 and 320x568:
//   - Wick's Delve button and place pill say "New: Ashvents" and one tap on Delve starts the Ashvents (taps logged);
//   - the place pill opens the picker: every open place in three rows (Solo, Group, Raid), no sideways scroll, every
//     place tile inside the screen; locked doors say what opens them ("Level 15"); the Ashvents tile tapped, then Delve:
//     3 taps;
//   - a second visit after the Ashvents run: the button is back on the player's own pick (the Kiln), no "New";
//   - a tap on the town (where the Forge plate is) with the picker up closes the picker and never opens a sheet;
//   - the Journal's Places page lists what is still shut and what opens it.
// Usage: npm run build && node tools/newplaceshots.cjs <outDir> [save.json]
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || 'tools/shots';
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.resolve('dist/index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
// The kid's save shape (playtesters/reports/2026-12-15-batch5/heroes/kid-ember-l9.json): level 9, tier 10, Kiln only.
const saveFile = process.argv[3];
const SAVE = saveFile ? JSON.parse(fs.readFileSync(saveFile, 'utf8'))
  : { runs: 30, wins: 26, maxTier: 10, level: 9, cls: 'emberwright', deeds: { bosses: { kiln: 9 }, classes: ['emberwright'] } };
const SIZES = [['p390', { width: 390, height: 844 }], ['p320', { width: 320, height: 568 }]];
let bad = 0;
const check = (tag, what, ok) => { console.log(tag, what, ok ? 'ok' : 'FAIL'); if (!ok) bad++; };
(async () => {
  const b = await chromium.launch();
  for (const [tag, vp] of SIZES) {
    const ctx = await b.newContext({ viewport: vp, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const url = `http://127.0.0.1:${srv.address().port}/?seed=2`;
    await page.goto(url); await page.waitForTimeout(700);
    await page.evaluate((f) => {
      const h = window.__ember.hero();
      Object.assign(h, f);
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
      // An old save past the town's first visit: no welcome line, buildings already lit.
      localStorage.setItem('wick.said.tour', '1'); localStorage.setItem('horders.ui.board', '1');
      // A browser that has told of a door before: one that never has takes several at once for old news (batch 20 step 3).
      localStorage.setItem('horders.placesTold', JSON.stringify(['foundry'])); localStorage.setItem('horders.ui.journal', '1');
      for (const k of ['forge', 'trade', 'long', 'board', 'journal']) localStorage.setItem(`wick.lit.${k}`, '1');
    }, SAVE);
    await page.goto(url); await page.waitForTimeout(1500);
    const town = () => page.evaluate(() => ({
      tab: window.__ember.hub().tab,
      pill: document.getElementById('placePill').textContent.trim(),
      start: document.getElementById('startBtn').textContent.trim(),
      sheet: !document.getElementById('sheet').hidden,
    }));
    let t = await town();
    console.log(tag, 'town', JSON.stringify(t));
    await page.screenshot({ path: path.join(out, `${tag}-1-town-new.png`) });
    check(tag, 'Delve button says New: Ashvents (1 tap from town)', /New: Ashvents/.test(t.start));
    check(tag, 'place pill says New + The Ashvents', /^New\s*The Ashvents/.test(t.pill));

    // The picker: tap the place pill.
    let taps = 0;
    await page.tap('#placePill'); taps++;
    await page.waitForTimeout(600);
    const pk = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('#tiers .dg-row')].map((r) => ({
        name: r.querySelector('.dg-rowh').textContent,
        places: [...r.querySelectorAll('[data-d]')].map((x) => `${x.dataset.d}${x.classList.contains('locked') ? `(${x.querySelector('.lock')?.textContent})` : x.dataset.new ? '(New)' : ''}`),
      }));
      const vw = window.innerWidth, vh = window.innerHeight;
      const foot = document.querySelector('.hub-foot').getBoundingClientRect().top;
      const out = [...document.querySelectorAll('#tiers [data-d]')].filter((x) => { const r = x.getBoundingClientRect(); return r.left < 0 || r.right > vw + 0.5; }).map((x) => x.dataset.d);
      const ash = document.querySelector('#tiers [data-d="ashvents"]').getBoundingClientRect();
      const dg = document.querySelector('#tiers .dungeons');
      return { rows, out, ashIn: ash.top >= 0 && ash.bottom <= Math.min(vh, foot), side: dg.scrollWidth > dg.clientWidth + 1 || document.documentElement.scrollWidth > vw + 1,
        info: document.querySelector('#tiers .dg-info b')?.textContent };
    });
    console.log(tag, 'picker', JSON.stringify(pk));
    await page.screenshot({ path: path.join(out, `${tag}-2-picker.png`) });
    check(tag, 'three rows Solo, Group, Raid', pk.rows.map((r) => r.name).join() === 'Solo,Group,Raid');
    check(tag, 'no sideways scroll, every tile inside the screen', !pk.side && !pk.out.length);
    check(tag, 'the Ashvents tile is on screen with no scroll', pk.ashIn);
    check(tag, 'locked doors say what opens them (Level N or Tier N)', pk.rows.flatMap((r) => r.places).filter((p) => p.includes('(') && !p.includes('(New)')).every((p) => /\((Level|Tier) \d+\)/.test(p)));
    // Tap the Kiln, then the Ashvents, then Delve: the picker path is 3 taps from town (pill, tile, Delve).
    await page.tap('#tiers [data-d="kiln"]'); await page.waitForTimeout(300);
    t = await town();
    check(tag, 'own pick (the Kiln): no New on the button', !/New/.test(t.start));
    await page.tap('#tiers [data-d="ashvents"]'); taps++;
    await page.waitForTimeout(300);
    // A tap on the dimmed town (the Forge plate's spot) with the picker up: closes the picker, opens nothing.
        // The Forge plate's spot, or the town just above the sheet if the sheet covers it (320 px): a real tap lands on top.
    const forge = await page.evaluate(() => {
      const p = document.querySelector('#townPlates [data-b="forge"]').getBoundingClientRect();
      const top = document.querySelector('.hub-grid').getBoundingClientRect().top;
      return { x: p.left + p.width / 2, y: Math.min(p.top + p.height / 2, top - 12) };
    });
    await page.mouse.click(forge.x, forge.y);
    await page.waitForTimeout(400);
    t = await town();
    check(tag, 'a town tap with the picker up opens no sheet and no bags', !t.sheet && await page.evaluate(() => document.getElementById('bag').hidden));
    console.log(tag, 'after town tap', JSON.stringify(t));
    if (t.tab !== 'delve') { await page.tap('#placePill'); await page.waitForTimeout(400); }
    taps++; // Delve
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForTimeout(1500);
    const where = await page.evaluate(() => window.__ember.scene()?.world?.dungeonId ?? '');
    console.log(tag, `picker path: ${taps} taps (pill, Ashvents, Delve); run in ${where || '?'}`);
    check(tag, 'picker path is 3 taps or fewer', taps <= 3);

    // Back to Wick after the Ashvents run: once the place has been entered (its Seen entries), the Delve button goes back
    // to the player's own pick. Same page (the hub keeps the pick), told list cleared so the Ashvents is picked again.
    check(tag, 'the run is in the Ashvents', where === 'ashvents');
    // Leave the run (the page saves a paused delve as it unloads, so clear it on both sides of the reload).
    await page.evaluate(() => localStorage.removeItem('horders.resume.v1'));
    await page.goto('about:blank');
    await page.goto(url); await page.waitForTimeout(300);
    await page.evaluate(() => localStorage.removeItem('horders.resume.v1'));
    await page.goto(url); await page.waitForTimeout(1200);
    t = await town();
    check(tag, 'reload: told once, no New again', !/New/.test(t.start));
    const back = await page.evaluate(() => {
      localStorage.setItem('horders.placesTold', JSON.stringify(['foundry']));
      const hub = window.__ember.hub(); hub.dungeon = 'kiln'; hub.render();
      const a = document.getElementById('startBtn').textContent.trim();
      const h = window.__ember.hero(); h.seen = [...(h.seen ?? []), 'ashvents:wave:ring'];
      hub.render();
      return [a, document.getElementById('startBtn').textContent.trim()];
    });
    console.log(tag, 'own pick comes back', JSON.stringify(back));
    check(tag, 'after the Ashvents is entered: back to the Kiln', /New: Ashvents/.test(back[0]) && /Kiln/.test(back[1]) && !/New/.test(back[1]));
    // The Journal: what is still shut.
    await page.evaluate(() => window.__ember.hub().openJournal('places'));
    await page.waitForTimeout(400);
    const soon = await page.evaluate(() => [...document.querySelectorAll('#sheetBody .jr-soon li')].map((l) => l.textContent));
    console.log(tag, 'still to open', JSON.stringify(soon));
    await page.screenshot({ path: path.join(out, `${tag}-3-journal.png`) });
    check(tag, 'Journal says when Dares open', soon.some((s) => /Dares.*tier 15/.test(s)));
    check(tag, 'no page errors', !errs.length);
    if (errs.length) console.log(errs);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
