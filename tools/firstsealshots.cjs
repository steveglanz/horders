// The Court's First Seal's screens (batch 10 step 3, docs/design/free-part.md "What the player sees" 1-3), shot and
// checked in the real build with the QA tool ?seal=1, 3D, at phone sizes (deviceScaleFactor 2). A saved hero who has
// tier 6 open (not won) wins a tier 6 Kiln Mother fight (invulnerable, autopilot), then:
//   end       the end screen's short lines include the button "Tier 7 is sealed. See what's behind ›", shown whole, which
//             opens the Seal's sheet over Wick (fix 9a); the Deeper Door, if offered, reads "One room past the Seal" (9b);
//   keeper    back in Wick the Hearthkeeper says "The Court sealed tier 7. Its Seal hangs on the Delve tab." (every other line counted as said);
//   delve     the Delve sheet's tier row ends "7 · Sealed", the Seal row sits under the places, no party place is drawn,
//             and no Key chip shows;
//   sheet     the sealed tier opens the Seal's sheet: what's behind, the promise, "Break the Seal · Not on sale yet"
//             (tapping it changes nothing), Restore answers that there's no store yet, Not now closes it;
//   trade     the Trade Hall's paid classes are unlit and can't be picked, and its Seal line opens the sheet;
//   settings  Settings shows the Seal's row (Sealed), Restore purchases and the offline line.
// STORE=fake (batch 10 step 9) adds &store=fake: Break the Seal shows the fake store's price, Restore answers "No purchase",
// and at the end Break the Seal breaks it: the button says so, tier 7 and the paid classes open, Settings says Broken.
// Usage: npm run build && node tools/firstsealshots.cjs [outDir]   (HERO=emberwright/hero-t6 SEED=5 VPS=320x568,390x844 STORE=fake)
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const http = require('http'); const fs = require('fs'); const path = require('path');

const out = path.resolve(process.argv[2] || '/tmp/firstsealshots');
fs.mkdirSync(out, { recursive: true });
const HERO = process.env.HERO || 'emberwright/hero-t6';
const SEED = Number(process.env.SEED || 5);
const FAKE = process.env.STORE === 'fake';
const VPS = (process.env.VPS || '320x568,390x844').split(',').map((v) => v.split('x').map(Number));
const keeperIds = JSON.parse(execSync('npx tsx tools/keeper-items.ts', { encoding: 'utf8' })).map((l) => l.id).filter((id) => id !== 'seal');
const dist = path.resolve('dist');
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);

let bad = 0;
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; return c; };
const vis = (page, sel) => page.evaluate((sel) => { const e = document.querySelector(sel); return !!e && !e.hidden && e.getClientRects().length > 0; }, sel);

async function run(browser, vw, vh) {
  const tag = `${vw}x${vh}${FAKE ? '-fake' : ''}`;
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const hero = JSON.parse(fs.readFileSync(path.resolve(`tools/heroes/matrix/${HERO}.json`), 'utf8'));
  hero.maxTier = 6; // tier 6 open, not yet won
  await ctx.addInitScript(({ h, said }) => {
    if (sessionStorage.getItem('seeded')) return;
    localStorage.setItem('horders.hero.v1', h);
    localStorage.setItem('horders.ui.keeper', said);
    sessionStorage.setItem('seeded', '1');
  }, { h: JSON.stringify(hero), said: JSON.stringify(keeperIds) });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=${SEED}&seal=1${FAKE ? '&store=fake' : ''}`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(600);
  const before = await page.evaluate(() => [...document.querySelectorAll('.tierrow button')].map((b) => b.textContent));
  ok(!before.some((t) => /Sealed/.test(t)), `(${tag}) before the tier 6 win, no sealed tier: ${before.join(' ')}`);

  // Win tier 6 (the Kiln Mother alone, invulnerable).
  await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 6; h.render(); document.getElementById('startBtn').click(); });
  await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running', null, { timeout: 120000 });
  await page.evaluate((seed) => {
    const s = window.__ember.scene();
    s.scene.restart({ opts: { seed, cls: 'emberwright', dungeon: 'kiln', route: ['kilnMother'], tier: 6, invulnerable: true }, hud: s.hud, onEnd: s.onEnd });
  }, SEED);
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running', null, { timeout: 120000 });
  await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 3; });
  for (let i = 0; ; i++) {
    const st = await page.evaluate(() => {
      const e = document.getElementById('end'); const w = window.__ember.scene()?.world;
      const b = w?.enemies.find((q) => q.def.rank === 'boss' && q.hp > 0);
      return { end: !!e && !e.hidden, state: w?.state, t: Math.round(w?.time ?? 0), boss: b ? `${b.kind} ${Math.round(b.hp)}/${b.maxHp}` : '-' };
    });
    if (st.end) break;
    if (i % 20 === 0) console.log(`(${tag}) waiting for the end screen: ${JSON.stringify(st)}`);
    if (i > 600) throw new Error(`(${tag}) no end screen`);
    // Keep her at 1 health (as a11yshots.cjs does): the win is only the way to the end screen, and 2% of her health took
    // the autopilot 2-3 game minutes, many real ones on a software GPU.
    await page.evaluate(() => { const w = window.__ember.scene()?.world; const e = w?.enemies.find((q) => q.def.rank === 'boss' && q.hp > 0); if (e && w.time > 4) e.hp = Math.min(e.hp, 1); });
    await page.waitForTimeout(500);
  }
  await page.waitForTimeout(800);
  // A win opens on Victory and a chest (client/winflow.ts) over the end screen: go through them as a player does, by
  // taps, then "More about this delve" to the end screen's full notes.
  const layer = () => page.evaluate(() => {
    const f = document.getElementById('winflow');
    if (!f || f.hidden || getComputedStyle(f).display === 'none') return 'gone';
    const shown = (q) => { const e = f.querySelector(q); return !!e && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }); };
    return shown('.wf-more') ? 'more' : shown('.wf-chest') ? 'chest' : 'victory';
  });
  const steps = [];
  for (let k = 0; k < 20; k++) {
    const at = await layer();
    if (at === 'gone') break;
    if (steps[steps.length - 1] !== at) steps.push(at);
    if (at === 'more') { await page.screenshot({ path: `${out}/${tag}-0-chest.png` }); await page.locator('#winflow .wf-more').tap(); }
    else if (at === 'chest') { const c = await page.locator('#winflow .wf-chest').boundingBox(); await page.touchscreen.tap(c.x + c.width / 2, c.y + c.height * 0.7); }
    else await page.touchscreen.tap(vw / 2, vh / 2);
    await page.waitForTimeout(1200);
  }
  ok(await layer() === 'gone' && steps.includes('more'), `(${tag}) Victory and the chest lead on to the end screen: ${steps.join(' > ')}`);
  // Fix 9b: the Deeper Door's card never shows a bare "Tier 7" beside the sealed line.
  const dd = await page.evaluate(() => { const d = document.getElementById('endDeeper'); return d && !d.hidden ? d.querySelector('.dd-top')?.textContent ?? '' : null; });
  await page.screenshot({ path: `${out}/${tag}-1-end.png` });
  if (dd === null) {
    // This boss-only run isn't on the map, so the door isn't offered: draw its card as main.ts would at the Seal.
    const drawn = await page.evaluate(() => {
      const s = window.__ember.scene(); const w = s.world; const h = window.__ember.hero();
      s.hud.deeperCard({ deeperOpen: true, tier: w.tier }, { carriedEmbers: 18 }, !h.sealBroken && w.tier >= 6);
      const d = document.getElementById('endDeeper'); return d.querySelector('.dd-top')?.textContent ?? '';
    });
    await page.screenshot({ path: `${out}/${tag}-1-end-deeper.png` });
    ok(/One room past the Seal/.test(drawn) && !/Tier 7/.test(drawn), `(${tag}) Deeper Door card at the Seal (drawn): "${drawn}"`);
  } else ok(/One room past the Seal/.test(dd) && !/Tier 7/.test(dd), `(${tag}) Deeper Door at the Seal: "${dd}"`);
  // The Deeper Door's card may cover the end screen: leave it.
  await page.evaluate(() => { const d = document.getElementById('endDeeper'); if (d) d.hidden = true; });
  const brief = await page.evaluate(() => [...document.querySelectorAll('#endBrief > div')].map((d) => d.textContent));
  ok(brief.some((b) => /^Tier 7 is sealed\. See what's behind ›$/.test(b)), `(${tag}) end screen: ${brief.join(' | ')}`);
  // The Seal's button stands in the full notes (More), shown whole and really visible. Show less goes back to the win
  // screen since batch 16 step 5zzzzf (#1632), and More brings the notes and the button back.
  const whole = (sel) => page.evaluate((sel) => {
    const b = [...document.querySelectorAll(sel)].find((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
    if (!b) return false;
    b.scrollIntoView({ block: 'center' });
    const r = b.getBoundingClientRect();
    return b.scrollWidth <= b.clientWidth + 1 && r.left >= 0 && r.right <= innerWidth;
  }, sel);
  ok(await page.evaluate(() => document.getElementById('end').classList.contains('more')), `(${tag}) the end screen opens at its full notes`);
  ok(await whole('#end [data-seal-end]'), `(${tag}) the full notes' Seal button is shown whole`);
  await page.screenshot({ path: `${out}/${tag}-1a-end-notes.png` });
  await page.locator('#endMore').tap();
  await page.waitForTimeout(300);
  ok(await page.locator('#winflow').isVisible(), `(${tag}) Show less goes back to the win screen`);
  await page.screenshot({ path: `${out}/${tag}-1-end-short.png` });

  // Fix 9a: the Seal line is a button to the sheet, over Wick, and the keeper's line says where the Seal hangs.
  await page.locator('#winflow .wf-more').tap();
  await page.waitForTimeout(600);
  ok(await whole('#end [data-seal-end]'), `(${tag}) More shows the Seal button again`);
  await page.locator('#end [data-seal-end]:visible').first().tap();
  await page.waitForTimeout(800);
  const fromEnd = await page.evaluate(() => ({ sheet: !document.getElementById('sheet').hidden, title: document.getElementById('sheetTitle').textContent, end: !document.getElementById('end').hidden }));
  ok(fromEnd.sheet && fromEnd.title === "The Court's First Seal" && !fromEnd.end, `(${tag}) the end line opens the Seal's sheet: ${JSON.stringify(fromEnd)}`);
  await page.screenshot({ path: `${out}/${tag}-1b-end-to-sheet.png` });
  await page.locator('#sheetBody [data-seal-no]').tap();
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__ember.hub().go('town'));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${tag}-2-keeper.png` });
  const say = await page.evaluate(() => document.getElementById('townSay').textContent);
  ok(/The Court sealed tier 7\. Its Seal hangs on the Delve tab\./.test(say), `(${tag}) keeper: "${say}"`);

  // The Delve sheet.
  await page.evaluate(() => window.__ember.hub().go('delve'));
  await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('.tierrow')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${tag}-3-delve.png` });
  const d = await page.evaluate(() => ({
    tiers: [...document.querySelectorAll('.tierrow button')].map((b) => b.textContent),
    row: document.querySelector('.seal-row-btn')?.textContent ?? '',
    places: [...document.querySelectorAll('#tiers [data-d]')].map((b) => b.dataset.d),
    key: !!document.querySelector('[data-prep="key"]'),
  }));
  ok(d.tiers[d.tiers.length - 1] === '7 · Sealed' && d.tiers[d.tiers.length - 2] === '6', `(${tag}) tier row: ${d.tiers.join(' ')}`);
  ok(/The Court's First Seal/.test(d.row) && /See what's behind/.test(d.row), `(${tag}) Seal row: "${d.row}"`);
  ok(!d.places.some((p) => !['kiln', 'foundry', 'glarewell', 'coldmarrow', 'wrackline'].includes(p)), `(${tag}) places drawn: ${d.places.join(', ')}`);
  ok(!d.key, `(${tag}) no Key chip`);
  await page.evaluate(() => document.querySelector('.seal-row-btn').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${tag}-3b-delve-row.png` });

  // The sheet, from the sealed tier.
  await page.evaluate(() => document.querySelector('.tierrow .sealed-tier').click());
  await page.waitForTimeout(400);
  ok(await vis(page, '#sheet'), `(${tag}) the sealed tier opens the sheet`);
  await page.screenshot({ path: `${out}/${tag}-4-sheet.png` });
  await page.evaluate(() => document.querySelector('#sheetBody .seal-buy').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${tag}-4b-sheet-buttons.png` });
  const s = await page.evaluate(() => ({ title: document.getElementById('sheetTitle').textContent, buy: document.querySelector('#sheetBody .seal-buy').textContent, items: [...document.querySelectorAll('#sheetBody .seal-list li')].map((l) => l.textContent) }));
  ok(s.title === "The Court's First Seal" && s.items.length === 5, `(${tag}) sheet "${s.title}": ${s.items.join(' / ')}`);
  if (!FAKE) {
    ok(s.buy === 'Break the Seal · Not on sale yet', `(${tag}) buy button: "${s.buy}"`);
    const htmlBefore = await page.evaluate(() => document.getElementById('sheetBody').innerHTML);
    await page.locator('#sheetBody .seal-buy').tap({ force: true });
    await page.waitForTimeout(300);
    const htmlAfter = await page.evaluate(() => document.getElementById('sheetBody').innerHTML);
    ok(htmlBefore === htmlAfter && await vis(page, '#sheet'), `(${tag}) Break the Seal does nothing else`);
  } else {
    const dis = await page.evaluate(() => document.querySelector('#sheetBody .seal-buy').getAttribute('aria-disabled'));
    ok(s.buy === 'Break the Seal · $0.00 (test store)' && dis === 'false', `(${tag}) buy button: "${s.buy}" disabled=${dis}`);
  }
  await page.locator('#sheetBody [data-seal-restore]').tap();
  await page.waitForTimeout(400);
  const msg = await page.evaluate(() => document.getElementById('sealMsg').textContent);
  ok(FAKE ? /No purchase of the First Seal/.test(msg) : /nothing to restore/.test(msg), `(${tag}) Restore: "${msg}"`);
  const near = await page.evaluate(() => { const m = document.getElementById('sealMsg').getBoundingClientRect(); const b = document.querySelector('#sheetBody .seal-buy').getBoundingClientRect(); return Math.round(m.top - b.bottom); });
  ok(near >= 0 && near < 24, `(${tag}) Restore's answer sits right under Break the Seal (${near} px)`);
  await page.evaluate(() => document.getElementById('sealMsg').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${tag}-4c-sheet-restore.png` });
  await page.locator('#sheetBody [data-seal-no]').tap();
  await page.waitForTimeout(300);
  ok(!(await vis(page, '#sheet')), `(${tag}) Not now closes the sheet`);

  // The Trade Hall.
  await page.evaluate(() => window.__ember.hub().go('hero'));
  await page.waitForTimeout(500);
  await page.evaluate(() => document.getElementById('classes').scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${tag}-5-trade.png` });
  const t = await page.evaluate(() => ({
    shut: [...document.querySelectorAll('#classes [data-cls][data-sealed]')].map((b) => b.dataset.cls),
    line: document.querySelector('#classes .seal-line')?.textContent ?? '',
  }));
  ok(t.shut.join() === 'bulwark,lumen,slagbinder', `(${tag}) unlit classes: ${t.shut.join(', ')}`);
  ok(/wait behind the Court's First Seal/.test(t.line), `(${tag}) Trade Hall line: "${t.line}"`);
  await page.locator('#classes [data-cls="bulwark"]').tap({ force: true });
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => window.__ember.hub().hero().cls === 'emberwright'), `(${tag}) a sealed class can't be picked`);
  await page.locator('#classes .seal-line').tap();
  await page.waitForTimeout(300);
  ok(await vis(page, '#sheet'), `(${tag}) the Trade Hall line opens the sheet`);
  await page.evaluate(() => { document.getElementById('sheet').hidden = true; });

  // Settings.
  await page.evaluate(() => document.getElementById('setBtn').click());
  await page.waitForTimeout(400);
  await page.evaluate(() => document.getElementById('sealBox').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${tag}-6-settings.png` });
  const st = await page.evaluate(() => ({ shown: !document.getElementById('sealBox').hidden, text: document.getElementById('sealBoxBody').textContent }));
  ok(st.shown && /Sealed/.test(st.text) && /Restore purchases/.test(st.text) && /Offline/.test(st.text), `(${tag}) Settings: ${st.text.replace(/\s+/g, ' ').slice(0, 160)}`);
  if (FAKE) {
    // Break it through the fake store.
    await page.evaluate(() => { document.getElementById('setBtn')?.click(); window.__ember.hub().openSeal(); });
    await page.waitForTimeout(400);
    await page.evaluate(() => document.querySelector('#sheetBody .seal-buy').scrollIntoView({ block: 'center' }));
    await page.locator('#sheetBody .seal-buy').tap();
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${out}/${tag}-7-broken.png` });
    const b = await page.evaluate(() => ({ buy: document.querySelector('#sheetBody .seal-buy')?.textContent ?? '(sheet gone)', open: !document.getElementById('sheet').hidden, broken: !!window.__ember.hero().sealBroken, fin: window.__ember.fakeStore().s.finishes }));
    ok(b.broken && b.fin === 1, `(${tag}) bought: sealBroken ${b.broken}, acknowledged ${b.fin}`);
    ok(b.open && b.buy === 'The Seal is broken', `(${tag}) button after buying: "${b.buy}" (sheet open ${b.open})`);
    // Fix 9c: the payoff (what opened), Close for Not now, no Restore line, the answer by the button.
    const v = await page.evaluate(() => ({
      head: document.querySelector('#sheetBody .seal-opened')?.textContent ?? '', list: document.querySelector('#sheetBody .seal-list-h')?.textContent ?? '',
      no: document.querySelector('#sheetBody [data-seal-no]')?.textContent ?? '', restore: !!document.querySelector('#sheetBody .seal-restore')?.getClientRects().length,
    }));
    ok(v.head === 'The Seal is broken. Every door is open.' && v.list === 'Open now' && v.no === 'Close' && !v.restore, `(${tag}) broken view: ${JSON.stringify(v)}`);
    await page.waitForTimeout(900);
    const top = await page.evaluate(() => { const h = document.querySelector('#sheetBody .seal-opened').getBoundingClientRect(); const p = document.querySelector('.sheet-panel').getBoundingClientRect(); return h.top >= p.top && h.bottom <= p.bottom && h.height > 0; });
    ok(top, `(${tag}) the "every door is open" head is in view after buying`);
    await page.screenshot({ path: `${out}/${tag}-7b-broken-top.png` });
    await page.evaluate(() => { document.getElementById('sheet').hidden = true; window.__ember.hub().go('delve'); });
    await page.waitForTimeout(500);
    const tiers = await page.evaluate(() => [...document.querySelectorAll('.tierrow button')].map((x) => x.textContent));
    ok(tiers.includes('7') && !tiers.some((x) => /Sealed/.test(x)), `(${tag}) tiers after: ${tiers.join(' ')}`);
    await page.evaluate(() => window.__ember.hub().go('hero'));
    await page.waitForTimeout(400);
    const shut = await page.evaluate(() => document.querySelectorAll('#classes [data-sealed]').length);
    ok(shut === 0, `(${tag}) Trade Hall classes unlit after: ${shut}`);
    await page.evaluate(() => document.getElementById('setBtn').click());
    await page.waitForTimeout(400);
    const st2 = await page.evaluate(() => document.getElementById('sealBoxBody').textContent);
    ok(/Broken ✓/.test(st2), `(${tag}) Settings after: ${st2.replace(/\s+/g, ' ').slice(0, 80)}`);
  }
  ok(!errs.length, `(${tag}) no page errors${errs.length ? `: ${errs.join(' | ')}` : ''}`);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  for (const [w, h] of VPS) await run(browser, w, h);
  await browser.close();
  srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
