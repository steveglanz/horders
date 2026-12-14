// The first hour, scripted (roadmap batch 3 step 8, Checkpoint 6's check run early).
//
//   npm run build && node tools/firsthour.cjs [outDir]      MINUTES=60 DELVES=40 SEED=7 VP=390x844 WARP=20 BOT=average|perfect
//
// SEED is the opening's seed; each later delve adds one (?seedstep=1), as a player's delves each roll their own. One
// seed for every delve rolled the same play-changer wheel each time (no Fusion in the hour, 14 Dec).
//
// A fresh save in the real build (2D, phone, fake backend) taps through the wake screen and the opening, then plays
// delves until the player's clock passes MINUTES (or DELVES more delves) with the game's autopilot as the AVERAGE-SKILL bot (GameScene.autoAverage: reactBot 0.3 s,
// forgets 20%, steps off by up to 0.5 rad, the balance grids' reference). Between delves it goes home to Wick, as a
// player would, and records what each screen shows for the first time:
//   - the end screen: a new ability, the first Blueprint / Treasure / Weekly Cache / Deed / Key / Deeper Door /
//     new-in-run star (a line about a system already met, like "3 new in your Journal", is not new);
//   - Wick (the town): a building lit since the last visit, a new "New" badge, the Hearthkeeper's line, the home hub's
//     next-step box;
//   - the Delve sheet: a place newly open, a prep chip (Omens, Heat, Dares, Board, Keys...) or a hint line first shown.
// The player: delves the newest open launch place (Kiln, Foundry, Glarewell, Coldmarrow, Wrackline) at the tier the hub
// picks (a win on your top tier moves it up), takes the bot's Spark picks, leaves the Deeper Door, never opens a menu
// it isn't sent to. Minutes are the sim's fight time plus MENU seconds per screen (see TIME below), so they are a
// player's clock, not this script's.
//
// FAILS (exit 1) when one screen shows more than 2 new things at once (the Play/Delve button is not counted), when a
// delve sends you home with nothing earned (no embers, item, level, Blueprint or Treasure), on a page error, or when the
// hour doesn't reach the Foundry, or no Fusion is offered by 45 minutes. Writes report.json + report.md (per delve: place, tier, result, minutes, what it
// earned, what each screen showed new) and a shot of every screen with something new into outDir.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const out = path.resolve(process.argv[2] || '/tmp/firsthour');
fs.mkdirSync(out, { recursive: true });
const DELVES = Number(process.env.DELVES || 40);
const MINUTES = Number(process.env.MINUTES || 60);
const SEED = process.env.SEED || '7';
const WARP = Number(process.env.WARP || 20);
const BOT = process.env.BOT || 'average';
const [VW, VH] = (process.env.VP || '390x844').split('x').map(Number);
// A player's seconds on each screen, on top of the fight clock (guesses, kept small; the report lists them).
const TIME = { wake: 15, draft: 4, end: 15, town: 20, read: 15, delveSheet: 10 };
const MAX_NEW = 2;
const PLACES = ['kiln', 'foundry', 'glarewell', 'coldmarrow', 'wrackline'];
// Fusion ids, read from the content file so this script doesn't need the TS build.
const FUSIONS = [...fs.readFileSync(path.resolve('sim/content/emberwright.ts'), 'utf8').match(/export const FUSIONS[^}]*}/)[0].matchAll(/'([a-zA-Z]+)'/g)].map((m) => m[1]);

const dist = path.resolve('dist');
const files = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);

const fails = [];
const fail = (m) => { console.log('FAIL', m); fails.push(m); process.exitCode = 1; };
const seen = new Set(); // every "first time" key met so far
const firstTime = (key) => (seen.has(key) ? false : (seen.add(key), true));

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => fail('pageerror ' + e.message));
  await page.route('https://*.supabase.co/**', async (route) => {
    const req = route.request(); const u = new URL(req.url());
    const json = (b, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.pathname === '/auth/v1/signup') return json({ access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'u1' } });
    if (u.pathname === '/rest/v1/hero_saves' && req.method() === 'GET') return json([]);
    if (u.pathname === '/rest/v1/hero_saves') return route.fulfill({ status: 201, body: '' });
    if (u.pathname.endsWith('/world_boss_status')) return json({ id: 1, name: 'Old Vorhulm', title: 'the Glutton', hp: 312000, max_hp: 500000, omen: 'warded', fighters: 41, my_damage: 0, unclaimed: [] });
    return json([], 200);
  });
  if (process.env.DEBUG) {
    page.on('console', (m) => console.log('  [page]', m.text()));
    await page.addInitScript(() => { const b = history.back.bind(history); history.back = () => { console.log('history.back ' + new Error().stack.split('\n').slice(2, 6).join(' | ')); b(); }; });
  }
  await page.goto(`http://127.0.0.1:${files.address().port}/?hd2d=0&seed=${SEED}&seedstep=1`);
  await page.waitForFunction(() => !!window.__ember);
  await page.waitForTimeout(800);

  const heroState = () => page.evaluate(() => {
    const h = window.__ember.hero();
    return { level: h.level, embers: h.embers, items: h.inventory.length, nextItemId: h.nextItemId, blueprints: (h.blueprints ?? []).length,
      treasures: h.inventory.filter((i) => i.treasure).map((i) => i.treasure), maxTier: h.maxTier, runs: h.runs };
  });

  // ---- one delve, from a started World to its end screen
  const playRun = async () => {
    await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running', null, { timeout: 60000 });
    await page.evaluate(([warp, avg, fus]) => {
      const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = warp; s.autoAverage = avg;
      // Record every draft shown (picks are the bot's), to see the first Fusion offered.
      const w = s.world; const orig = w.choose.bind(w);
      window.__run = { drafts: 0, fusionOffered: '', banners: [] };
      w.choose = (c, i) => {
        if (!i) { window.__run.drafts++; const f = w.choices.find((o) => fus.includes(o.id)); if (f && !window.__run.fusionOffered) window.__run.fusionOffered = f.id; }
        return orig(c, i);
      };
      new MutationObserver(() => {
        const b = document.querySelector('#banner');
        const t = b?.classList.contains('show') ? document.querySelector('#bannerTitle')?.textContent?.trim() : '';
        if (t && !window.__run.banners.includes(t)) window.__run.banners.push(t);
      }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden'] });
    }, [WARP, BOT === 'average', FUSIONS]);
    const t0 = Date.now();
    while (Date.now() - t0 < 600000) {
      const st = await page.evaluate(() => ({ end: !document.querySelector('#end').hidden, state: window.__ember.scene()?.world?.state }));
      if (st.end) break;
      await page.waitForTimeout(250);
    }
    await page.waitForTimeout(900);
    return page.evaluate((fus) => {
      const w = window.__ember.scene().world; const s = w.summary();
      return { victory: s.victory, time: Math.round(s.time), dungeon: w.dungeonId, tier: w.tier, first: !!w.firstDelve, drafts: window.__run.drafts,
        fusionOffered: window.__run.fusionOffered, fusionTaken: Object.keys(w.talents).find((id) => fus.includes(id) && w.talents[id] > 0) || '',
        banners: window.__run.banners };
    }, FUSIONS);
  };

  // ---- what the end screen shows
  const endSnap = () => page.evaluate(() => {
    // Only what is on screen: phones fold the run chips and more behind "More about this delve" (kid playtest 13 Dec).
    const shown = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
    const notes = [...document.querySelectorAll('#endXp .note .n, #endMastery .m-home')].filter(shown).map((e) => ({ t: e.textContent.trim(), cls: e.firstElementChild?.className ?? '' }));
    return { title: document.querySelector('#endTitle').textContent.trim(), notes, star: [...document.querySelectorAll('#endShape .shape.new')].filter(shown).length,
      deeper: shown(document.querySelector('#endDeeper')), home: document.querySelector('#end').classList.contains('home'), openloss: document.querySelector('#end').classList.contains('openloss'),
      again: document.querySelector('#againBtn').textContent.trim(), loot: document.querySelectorAll('#rewards .item').length };
  });
  const endNew = (e, before, after) => {
    const n = [];
    for (const { t, cls } of e.notes) {
      const ab = t.match(/New ability: (.*)$/);
      if (ab) n.push(`new ability: ${ab[1]}`);
      else if (/can now (show up|be offered)/.test(t) && firstTime('end:blueprint')) n.push('first Blueprint');
      else if (/Weekly Cache opened/.test(t) && firstTime('end:cache')) n.push('Weekly Cache');
      else if (/deednote/.test(cls) && firstTime('end:deed')) n.push('first Deed');
      else if (/keynote/.test(cls) && firstTime('end:key')) n.push("Delver's Key");
    }
    if (after.treasures.length > before.treasures.length && firstTime('end:treasure')) n.push('first Treasure');
    if (e.star && firstTime('end:star')) n.push('new-in-run star');
    if (e.deeper && firstTime('end:deeper')) n.push('Deeper Door');
    // The opening's Home card and loss card are the screen itself, not something new on it.
    return n;
  };

  // ---- what Wick shows on the way home, then the Delve sheet
  const townSnap = () => page.evaluate(() => {
    const txt = (sel) => { const e = document.querySelector(sel); return e && !e.hidden && getComputedStyle(e).display !== 'none' ? e.textContent.trim().replace(/\s+/g, ' ') : ''; };
    const plates = [...document.querySelectorAll('#townPlates [data-b]')].map((e) => ({ b: e.dataset.b, fresh: e.classList.contains('fresh'), badge: e.querySelector('.tb')?.textContent.trim() ?? '' }));
    return { hub: !document.querySelector('#title').hidden, plates, say: txt('#townSay'), keeper: txt('#keeperLine'), next: txt('#homeNext'), sheet: txt('#sheet').slice(0, 80) };
  });
  const townNew = (t) => {
    const n = [];
    for (const p of t.plates) {
      // A building and its Delve-sheet chip (the Notice Board) are one new thing: the key is the thing, not the screen.
      if (p.fresh && firstTime(`thing:${p.b}`)) n.push(`${p.b} lit`);
      else if (p.badge === 'New' && firstTime(`town:new:${p.b}`)) n.push(`${p.b} "New"`);
      else if (p.badge && !/^\+?\d/.test(p.badge) && p.badge !== 'New' && firstTime(`town:badge:${p.b}:${p.badge.replace(/\d+/g, 'N')}`)) n.push(`${p.b} "${p.badge}"`);
    }
    if (t.next && firstTime('town:next')) n.push('next-step box');
    if (t.sheet && firstTime(`town:sheet:${t.sheet.slice(0, 20)}`)) n.push(`sheet open: ${t.sheet.slice(0, 40)}`);
    return n;
  };
  // A player taps what says New (or just lit), looks, and comes back: the next visit's New marks are new again.
  const readNew = async (t) => {
    const opened = [];
    for (const p of t.plates) {
      if (!(p.fresh || p.badge === 'New')) continue;
      await page.evaluate((b) => document.querySelector(`#townPlates [data-b="${b}"]`)?.click(), p.b);
      await page.waitForTimeout(500);
      const what = await page.evaluate(() => {
        const vis = (id) => { const e = document.getElementById(id); return !!e && !e.hidden; };
        const r = vis('bag') ? 'Bags & Forge' : vis('sheet') ? `sheet ${document.getElementById('sheetTitle').textContent.trim()}` : `tab ${window.__ember.hub().tab}`;
        // Back out the way a player would (the hub's back stack follows these; a stray history.back() leaves the page).
        if (vis('sheet')) document.querySelector('#sheet .sheet-x').click();
        else if (vis('bag')) document.getElementById('bagClose').click();
        else if (vis('townBack')) document.getElementById('townBack').click();
        return r;
      });
      clock += TIME.read;
      opened.push(`${p.b}: ${what}`);
      await page.waitForTimeout(400);
      // A building can open a sheet over a tab (the Board): back out until Wick shows again.
      for (let k = 0; k < 3 && !(await page.evaluate(() => window.__ember.hub().tab === 'town' && document.getElementById('sheet').hidden && document.getElementById('bag').hidden)); k++) {
        await page.evaluate(() => { const v = (id) => !document.getElementById(id).hidden; if (v('sheet')) document.querySelector('#sheet .sheet-x').click(); else if (v('bag')) document.getElementById('bagClose').click(); else document.getElementById('townBack').click(); });
        await page.waitForTimeout(400);
      }
    }
    return opened;
  };
  const delveSnap = async () => {
    await page.evaluate(() => { const h = window.__ember.hub(); h.go('delve'); });
    await page.waitForTimeout(400);
    const d = await page.evaluate(() => ({
      open: [...document.querySelectorAll('#tiers [data-d]')].filter((b) => !b.disabled).map((b) => b.dataset.d),
      chips: [...document.querySelectorAll('#tiers [data-prep]')].map((b) => b.dataset.prep),
      tiers: document.querySelectorAll('#tiers [data-t]').length,
      hints: [...document.querySelectorAll('#tiers .hint')].map((e) => e.textContent.trim()).filter(Boolean),
    }));
    return d;
  };
  const delveNew = (d) => {
    const n = [];
    for (const p of d.open) if (firstTime(`place:${p}`) && p !== 'kiln') n.push(`place open: ${p}`);
    for (const c of d.chips) if (firstTime(`thing:${c}`)) n.push(`chip: ${c}`);
    return n;
  };
  // Hint lines under the chips are text, not new things to tap; listed in the report, not counted.
  // The tier row comes with the tier it shows (the opening's win opens tier 2 and says so), so it is text here too.
  const delveText = (d) => [...(d.tiers > 1 && firstTime('tier-row') ? ['(tier row)'] : []), ...d.hints.filter((h) => firstTime(`hint:${h.replace(/\d+/g, 'N').slice(0, 50)}`))];

  const report = { seed: SEED, bot: BOT, vp: `${VW}x${VH}`, time: TIME, delves: [], firsts: {}, fails };
  let clock = 0; // a player's seconds so far
  const mark = (k) => { if (report.firsts[k] === undefined) report.firsts[k] = Math.round(clock / 6) / 10; };
  const shot = async (name) => page.screenshot({ path: path.join(out, `${name}.png`) });
  const said = [];
  const screen = async (label, list, i) => {
    if (list.length > MAX_NEW) fail(`delve ${i} ${label}: ${list.length} new things at once (${list.join('; ')})`);
    if (list.length) await shot(`d${String(i).padStart(2, '0')}-${label}`);
  };

  // ---- the opening (wake screen, two lines, the Kiln; a lost fight comes back as the rematch)
  for (let k = 0; k < 3; k++) { await page.touchscreen.tap(VW / 2, VH * 0.6); await page.waitForTimeout(500); }
  clock += TIME.wake;
  let i = 0;
  const go = async (place, tier) => {
    await page.evaluate(([p, t]) => { const h = window.__ember.hub(); if (p) { h.dungeon = p; h.tier = t; h.render(); } document.getElementById('startBtn').click(); }, [place, tier]);
  };
  while (i <= DELVES && clock < MINUTES * 60) {
    const before = await heroState();
    const run = await playRun();
    clock += run.time + run.drafts * TIME.draft;
    const after = await heroState();
    const e = await endSnap();
    const eNew = endNew(e, before, after);
    clock += TIME.end;
    const earned = [];
    if (after.embers > before.embers) earned.push(`+${after.embers - before.embers} embers`);
    if (after.nextItemId > before.nextItemId && e.loot) earned.push(`${e.loot} item${e.loot > 1 ? 's' : ''}`);
    if (after.level > before.level) earned.push(`level ${after.level}`);
    if (after.blueprints > before.blueprints) earned.push('Blueprint');
    if (after.treasures.length > before.treasures.length) earned.push('Treasure');
    if (after.maxTier > before.maxTier) earned.push(`tier ${after.maxTier} open`);
    if (run.fusionOffered) mark('first Fusion offered');
    if (run.fusionTaken) mark('first Fusion taken');
    if (after.treasures.length) mark('first Treasure');
    if (after.blueprints) mark('first Blueprint');
    if (run.victory) mark(`first win ${run.first ? '(opening)' : ''}`.trim());
    const row = { i, place: run.dungeon, tier: run.tier, won: run.victory, opening: run.first, fight: run.time, drafts: run.drafts, minutes: Math.round(clock / 6) / 10,
      earned, endTitle: e.title, newEnd: eNew, fusion: run.fusionOffered ? `${run.fusionOffered}${run.fusionTaken ? ' (taken)' : ''}` : '', banners: run.banners.length };
    console.log(`delve ${i}${run.first ? ' (opening)' : ''}: ${run.dungeon} t${run.tier} ${run.victory ? 'WIN ' : 'LOSS'} ${run.time}s, clock ${row.minutes} min, earned [${earned.join(', ')}]`);
    console.log(`  end screen new (${eNew.length}): ${eNew.join('; ') || '-'}`);
    await screen('end', eNew, i);
    if (!earned.length) fail(`delve ${i} (${run.dungeon} t${run.tier}, ${run.victory ? 'won' : 'lost'}) sent you home with nothing earned`);
    // The opening lost: its card's button goes back to her door (the rematch), not home.
    if (e.openloss) { row.next = 'rematch'; report.delves.push(row); await page.click('#againBtn'); continue; }
    // Home: the opening's card has one button ("Home to the Forge"); later delves go home with Main menu.
    if (e.home) await page.click('#againBtn'); else await page.evaluate(() => document.getElementById('menuBtn').click());
    await page.waitForFunction(() => !!window.__ember.hub() && !document.querySelector('#title').hidden, null, { timeout: 30000 });
    // Main menu goes back to the pane the delve started from (the Delve sheet); a player taps back to Wick to look.
    row.landed = await page.evaluate(() => window.__ember.hub().tab);
    if (row.landed !== 'town') { await page.waitForTimeout(400); await page.evaluate(() => document.getElementById('townBack').click()); }
    await page.waitForTimeout(1500); // the lit windows come on over ~1 s
    const t = await townSnap();
    const tNew = townNew(t);
    clock += TIME.town;
    for (const s of [t.say, t.keeper].map((x) => x.replace(/^Hearthkeeper\s*/, ''))) if (s && !said.includes(s)) { said.push(s); row.said = [...(row.said ?? []), s]; }
    console.log(`  Wick new (${tNew.length}): ${tNew.join('; ') || '-'}${row.said ? `  | says: ${row.said.join(' / ')}` : ''}`);
    await screen('town', tNew, i);
    for (const p of t.plates) if (p.fresh) mark(`${p.b} lit`);
    row.newTown = tNew;
    if (process.env.DEBUG) fs.writeFileSync(path.join(out, `hero-${i}.json`), await page.evaluate(() => localStorage.getItem('horders.hero.v1')));
    row.read = await readNew(t);
    if (row.read.length) console.log(`  read: ${row.read.join('; ')}`);
    if (i === DELVES || clock >= MINUTES * 60) { report.delves.push(row); break; }
    // The home hub (right after the opening) has one way down, the Delve button: no Hearth, no Delve sheet.
    const home = !t.plates.length || !(await page.evaluate(() => !!document.querySelector('#townPlates [data-spot="hearth"]')));
    let place = '', tier = 1;
    if (!home) {
      const d = await delveSnap();
      const dNew = delveNew(d);
      row.text = delveText(d);
      clock += TIME.delveSheet;
      for (const p of d.open) mark(`${p} open`);
      for (const c of d.chips) mark(`chip ${c}`);
      console.log(`  Delve sheet new (${dNew.length}): ${dNew.join('; ') || '-'}${row.text.length ? `  | text: ${row.text.join(' / ')}` : ''}`);
      await screen('delve', dNew, i);
      row.newDelve = dNew;
      // The curious player: the newest open launch place, at the top tier (the sheet's line: "Win your top tier to open
      // the next"). The hub's own pick is logged: after the opening it stays on tier 1.
      place = [...PLACES].reverse().find((p) => d.open.includes(p)) || 'kiln';
      tier = d.tiers;
      row.hubPick = await page.evaluate(() => `${window.__ember.hub().dungeon} t${window.__ember.hub().tier}`);
    }
    report.delves.push(row);
    await go(place, tier);
    i++;
  }
  if (report.firsts['foundry open'] === undefined) fail('the hour never opened the Foundry');
  // Hour-one target (roadmap.md batch 3): the first Fusion offered by 45 minutes (only judged when the run got there).
  const fus = report.firsts['first Fusion offered'];
  if (clock >= 45 * 60 && !(fus <= 45)) fail(`first Fusion offered at ${fus ?? 'never'} min, target 45`);
  report.minutes = Math.round(clock / 6) / 10;
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
  const md = [`# First hour, scripted (seed ${SEED}, ${BOT} bot, ${VW}x${VH})`, '',
    `Player clock = fight time + ${TIME.draft} s per Spark pick + ${TIME.end} s end screen + ${TIME.town} s in Wick + ${TIME.delveSheet} s on the Delve sheet (wake ${TIME.wake} s).`, '',
    '| # | Place | Tier | Result | Fight s | Clock min | Earned | New on end screen | New in Wick | New on Delve sheet |', '|---|---|---|---|---|---|---|---|---|---|',
    ...report.delves.map((r) => `| ${r.i}${r.opening ? ' (opening)' : ''} | ${r.place} | ${r.tier} | ${r.won ? 'win' : 'loss'} | ${r.fight} | ${r.minutes} | ${r.earned.join(', ')} | ${r.newEnd.join('; ') || '-'} | ${(r.newTown ?? []).join('; ') || '-'} | ${(r.newDelve ?? []).join('; ') || '-'} |`),
    '', '## Minutes to each first', '', ...Object.entries(report.firsts).map(([k, v]) => `- ${k}: ${v} min`),
    '', '## Hearthkeeper lines heard', '', ...said.map((s) => `- ${s}`),
    '', `## Result: ${fails.length ? 'FAIL' : 'PASS'}`, '', ...fails.map((f) => `- ${f}`)].join('\n');
  fs.writeFileSync(path.join(out, 'report.md'), md + '\n');
  console.log(`\nclock ${report.minutes} min; firsts: ${JSON.stringify(report.firsts)}`);
  console.log(fails.length ? `FAIL (${fails.length})` : 'ALL PASS');
  await browser.close();
  files.close();
})().catch((e) => { console.error(e); process.exit(1); });
