// The first hour, scripted (roadmap batch 3 step 8, Checkpoint 6's check run early), and hours 1-5 (batch 4 step 6,
// Checkpoint 6's gate: "a fresh save reaches hour 5 with never more than Play plus 2 new things shown").
//
//   npm run build && node tools/firsthour.cjs [outDir]      MINUTES=60 DELVES=40 SEED=7 VP=390x844 WARP=20 BOT=average|perfect
//   npm run build && MINUTES=300 DELVES=200 WARP=60 node tools/firsthour.cjs [outDir]   (five player-hours, ~20-30 min)
//   npm run build && MINUTES=600 DELVES=600 WARP=60 node tools/firsthour.cjs [outDir]   (ten player-hours, batch 6 step 6, ~40 min)
// The report's "Gaps" section lists hours with no first, each 3-delve stretch with no visible upgrade and where the top
// tier stops climbing (batch 6 step 6: each is a candidate fix step).
//
// Past the first hour a player stops only pushing the top tier (batch 4 step 6). This driver also: taps the end screen's
// "Equip upgrade" when it shows (the green button under the loot; a player who never opens Bags still sees it); tries
// Boss Rush and Quick Delve once each, the first time the Notice Board offers them; after two losses in a row on its top
// tier, takes the loss screen's "Try tier N" (one tier down) for one delve. Batch 4 step 6d, the rest of the game a
// curious player tries: each group place once when its door opens, with Fill with bots (a place that takes no bots,
// Pressworks and every raid but the Strongroom, is logged as "a solo hero can't enter"); a Delver's Key once tier 15 is
// won; one Dare (the first Omen the Dares sheet can add, taken off after); Boss Rush again when the Board says "No best
// time yet" for today's set of bosses, or an hour after the last one. Batch 6 fix step 6d: once tier 15 is won it keeps
// climbing the Delver's Key ladder, a Key every other delve, in the solo place whose Key is highest (ties: the newest
// place), as a Mythic+ player pushes one key; each delve's Key move and each hour's Key runs and top Key level go in the
// report. Batch 7 fix step 5c: once an hour it goes back to a group place or raid it has tried whose door says "N Treasures
// left" (with bots; the one gone back to longest ago), and each hour's group/raid runs and Treasures found go in the
// report. It FAILS too when 3 delves in a row show no visible upgrade (roadmap
// Track F3: "an upgrade at least every 2-3 runs"): a level, a worn piece that raised gear score, a new ability, a new or
// ranked-up Treasure, a Blueprint, or (batch 4 step 6b) a new best time or best try. Embers and a new tier alone don't
// count. A loss screen showing only embers (no Grit, best try or other line) fails too.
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
// Batch 10 step 2: SEAL=1 plays with the Court's First Seal up (?seal=1, a QA tool): tier 7 and up, party places, paid
// classes, Keys and Dares are sealed (sim/content/freepart.ts). The report marks "reached the Seal" (the tier 6 win that
// opens tier 7 on the ladder) and keeps the Play-plus-2 check on that end screen like every other.
const SEAL = process.env.SEAL === '1';
const SEAL_LAST = Number(fs.readFileSync(path.resolve('sim/content/freepart.ts'), 'utf8').match(/lastTier:\s*(\d+)/)[1]);
const [VW, VH] = (process.env.VP || '390x844').split('x').map(Number);
// A player's seconds on each screen, on top of the fight clock (guesses, kept small; the report lists them).
const TIME = { wake: 15, draft: 4, end: 15, town: 20, read: 15, delveSheet: 10 };
const MAX_NEW = 2;
// The Delve button's short place names ("New: Ashvents"), by place id (batch 6 step 2's tap count).
const DOOR_NAME = { kiln: 'Kiln Depths', foundry: 'Drowned Foundry', glarewell: 'Glarewell', coldmarrow: 'Coldmarrow', wrackline: 'Wrackline', hammerdeep: 'Hammerdeep', ashvents: 'Ashvents', pressworks: 'Pressworks', crucible: 'Crucible', hoard: 'Strongroom', smeltery: 'Smeltery', flue: 'Flue' };
const PLACES = ['kiln', 'foundry', 'glarewell', 'coldmarrow', 'wrackline'];
// Fusion ids, read from the content file so this script doesn't need the TS build.
const FUSIONS = [...fs.readFileSync(path.resolve('sim/content/emberwright.ts'), 'utf8').match(/export const FUSIONS[^}]*}/)[0].matchAll(/'([a-zA-Z]+)'/g)].map((m) => m[1]);

// Boss Rush's door (RUSH_RUN.openTier), read the same way.
const RUSH_OPEN = Number(fs.readFileSync(path.resolve('sim/content/bossrush.ts'), 'utf8').match(/openTier:\s*(\d+)/)[1]);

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
  await page.goto(`http://127.0.0.1:${files.address().port}/?hd2d=0&seed=${SEED}&seedstep=1${SEAL ? '&seal=1' : ''}`);
  await page.waitForFunction(() => !!window.__ember);
  await page.waitForTimeout(800);

  const heroState = () => page.evaluate(() => {
    const h = window.__ember.hero();
    const worn = Object.values(h.equipped).map((id) => h.inventory.find((i) => i.id === id)).filter(Boolean);
    return { level: h.level, embers: h.embers, items: h.inventory.length, nextItemId: h.nextItemId, blueprints: (h.blueprints ?? []).length,
      treasures: h.inventory.filter((i) => i.treasure).map((i) => i.treasure), tRanks: h.inventory.filter((i) => i.treasure).reduce((a, i) => a + (i.rank ?? 1), 0), fx: h.inventory.reduce((a, i) => a + (i.keyFx?.rank ?? 0), 0) + (h.tricks?.known.length ?? 0),
      gear: worn.length ? Math.round((worn.reduce((a, i) => a + i.ilvl, 0) / worn.length) * 10) / 10 : 0, // as the hub shows it (one decimal)
      rarities: [...new Set(h.inventory.map((i) => i.rarity))], maxTier: h.maxTier, runs: h.runs, rushBest: JSON.stringify(h.rushBest ?? {}),
      keys: { ...(h.keys ?? {}) }, keyTop: Math.max(0, ...Object.values(h.keys ?? {})), keyBest: Math.max(0, ...Object.values(h.keyBest ?? {})) };
  });

  // ---- one delve, from a started World to its end screen
  const playRun = async () => {
    await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running', null, { timeout: 60000 });
    // Every World the run starts gets the autopilot (a Boss Rush starts one World per boss).
    const arm = () => page.evaluate(([warp, avg, fus]) => {
      const s = window.__ember.scene(); const w = s?.world;
      if (!w || w.__armed) return; w.__armed = true;
      s.autopilot = true; s.autoPick = true; s.warp = warp; s.autoAverage = avg;
      // Record every draft shown (picks are the bot's), to see the first Fusion offered.
      const orig = w.choose.bind(w);
      if (!window.__run) window.__run = { drafts: 0, fusionOffered: '', banners: [], worlds: 0, legTime: 0, last: null };
      if (!window.__obs) {
        window.__obs = new MutationObserver(() => {
          const b = document.querySelector('#banner');
          const t = b?.classList.contains('show') ? document.querySelector('#bannerTitle')?.textContent?.trim() : '';
          if (t && window.__run && !window.__run.banners.includes(t)) window.__run.banners.push(t);
        });
        window.__obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden'] });
      }
      window.__run.worlds++;
      if (window.__run.last) window.__run.legTime += window.__run.last.time;
      window.__run.last = w;
      w.choose = (c, i) => {
        if (!i) { window.__run.drafts++; const f = w.choices.find((o) => fus.includes(o.id)); if (f && !window.__run.fusionOffered) window.__run.fusionOffered = f.id; }
        return orig(c, i);
      };
    }, [WARP, BOT === 'average', FUSIONS]);
    await page.evaluate(() => { window.__run = undefined; });
    await arm();
    const t0 = Date.now();
    while (Date.now() - t0 < 900000) {
      const st = await page.evaluate(() => ({ end: !document.querySelector('#end').hidden, state: window.__ember.scene()?.world?.state }));
      if (st.end) break;
      if (st.state === 'running') await arm();
      await page.waitForTimeout(250);
    }
    await page.waitForTimeout(900);
    return page.evaluate((fus) => {
      const w = window.__ember.scene().world; const s = w.summary();
      const rush = document.querySelector('#end').classList.contains('rush');
      // A Rush's clock is every leg's, and it "wins" when every boss fell.
      return { victory: rush ? document.querySelector('#end').classList.contains('win') : s.victory, time: Math.round(window.__run.legTime + s.time), rush, worlds: window.__run.worlds,
        dungeon: rush ? 'boss rush' : w.dungeonId, tier: w.tier, first: !!w.firstDelve, drafts: window.__run.drafts,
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
      again: document.querySelector('#againBtn').textContent.trim(), loot: document.querySelectorAll('#rewards .item').length,
      eqUp: shown(document.querySelector('#end .eqUp')) ? document.querySelector('#end .eqUp').textContent.trim() : '',
      // Batch 4 step 6b: the best line (a win's time, a loss's best try) as the short screen shows it, and whether it is new.
      best: shown(document.querySelector('#endMastery .m-best')) ? document.querySelector('#endMastery .m-best').textContent.trim() : '',
      bestNew: shown(document.querySelector('#endMastery .m-best.new')),
      // Batch 6 step 3 moved phones to a short screen (#endBrief: headline + 2 lines); the notes and the best line above
      // wait behind "More" there, so the short lines are what a phone player sees.
      brief: shown(document.querySelector('#endBrief')) ? [...document.querySelectorAll('#endBrief div')].map((d) => d.textContent.trim()) : [] };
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
      // Batch 6 fix step 6c: the first time a place's built-up fire is taken.
      else if (/built-up fire/i.test(t) && firstTime('end:fire')) n.push('built-up fire taken');
    }
    // On a phone the notes wait behind More; the short screen says "Built-up fire: +N embers" (the 10-hour re-run of
    // 15 Dec never marked it taken because it read only the hidden note).
    if (e.brief.some((l) => /built-up fire/i.test(l)) && firstTime('end:fire')) n.push('built-up fire taken');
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
    // Batch 6 step 2: a place opened since the last visit is picked once and the Delve button says "New: <place>".
    const door = (document.getElementById('startBtn').textContent.match(/New: (.+?) \d+$/) || [])[1] || '';
    return { hub: !document.querySelector('#title').hidden, plates, say: txt('#townSay'), keeper: txt('#keeperLine'), next: txt('#homeNext'), sheet: txt('#sheet').slice(0, 80), door };
  });
  const townNew = (t) => {
    const n = [];
    for (const p of t.plates) {
      // A building and its Delve-sheet chip (the Notice Board) are one new thing: the key is the thing, not the screen.
      // A badge on a just-lit plate is part of that one new thing (the home hub's Forge lights saying "Upgrade"), so the
      // same word on that plate later is not new again.
      const bkey = `town:badge:${p.b}:${p.badge.replace(/\d+/g, 'N')}`;
      if (p.fresh && firstTime(`thing:${p.b}`)) { n.push(`${p.b} lit`); if (p.badge && p.badge !== 'New') firstTime(bkey); }
      else if (p.badge === 'New' && firstTime(`town:new:${p.b}`)) n.push(`${p.b} "New"`);
      // Batch L step L7: batch 16 step 5y renamed the Forge's "+N" (better gear in the bag) to "Equip"; "+N" was never
      // counted as new, so "Equip" isn't either (with one chest of 2 pieces, delve 1 often leaves a bag upgrade).
      else if (p.badge && !/^\+?\d/.test(p.badge) && p.badge !== 'New' && p.badge !== 'Equip' && firstTime(bkey)) n.push(`${p.b} "${p.badge}"`);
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
        const r = vis('bag') ? 'Bags & Forge' : vis('sheet') ? document.getElementById('sheet').dataset.hand === 'item' ? 'sheet item' : `sheet ${document.getElementById('sheetTitle').textContent.trim()}` : `tab ${window.__ember.hub().tab}`;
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
      open: [...document.querySelectorAll('#tiers [data-d]')].filter((b) => !b.disabled && !b.classList.contains('locked')).map((b) => b.dataset.d),
      chips: [...document.querySelectorAll('#tiers [data-prep]')].map((b) => b.dataset.prep),
      tiers: document.querySelectorAll('#tiers [data-t]').length,
      // Batch L step L7: since batch 16 step 5s (#1458) a place's tier row starts at its door, so the row's length is not
      // the top tier (the driver sat on Wrackline t5 for hours); read the highest number.
      top: Math.max(0, ...[...document.querySelectorAll('#tiers [data-t]')].map((b) => Number(b.dataset.t))),
      hints: [...document.querySelectorAll('#tiers .hint')].map((e) => e.textContent.trim()).filter(Boolean),
    }));
    return d;
  };
  const announced = new Set();
  const delveNew = (d) => {
    const n = [];
    for (const p of d.open) if (firstTime(`place:${p}`) && p !== 'kiln') {
      n.push(`place open: ${p}`);
      const short = (DOOR_NAME[p] || p);
      report.doorTaps[p] = announced.has(short) ? 1 : 3;
    }
    for (const c of d.chips) if (firstTime(`thing:${c}`)) n.push(`chip: ${c}`);
    return n;
  };
  // Hint lines under the chips are text, not new things to tap; listed in the report, not counted.
  // The tier row comes with the tier it shows (the opening's win opens tier 2 and says so), so it is text here too.
  const delveText = (d) => [...(d.tiers > 1 && firstTime('tier-row') ? ['(tier row)'] : []), ...d.hints.filter((h) => firstTime(`hint:${h.replace(/\d+/g, 'N').slice(0, 50)}`))];

  const report = { seed: SEED, bot: BOT, vp: `${VW}x${VH}`, time: TIME, delves: [], firsts: {}, fails, doorTaps: {}, rateAsks: [] };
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
  const go = async (place, tier, mode) => {
    // Boss Rush and Quick Delve start from their Notice Board buttons (the board chip on the Delve sheet opens it).
    // Batch 4 step 6d: a Delver's Key (the Key chip's sheet, "Use the key") in the picked solo place.
    if (mode === 'key') {
      const ok = await page.evaluate((p) => {
        const h = window.__ember.hub(); h.dungeon = p; h.render();
        document.querySelector('#tiers [data-prep="key"]')?.click();
        const b = document.querySelector('#sheet [data-key]');
        if (!b) return false; b.click(); return true;
      }, place);
      if (ok) return mode;
      await page.evaluate(() => { const x = document.querySelector('#sheet .sheet-x'); if (x && !document.getElementById('sheet').hidden) x.click(); });
    }
    // A Dare: the Dares chip's sheet, the first Omen row it can add, then the usual Delve button.
    if (mode === 'dare') {
      const id = await page.evaluate(([p, t]) => {
        const h = window.__ember.hub(); h.dungeon = p; h.tier = t; h.render();
        document.querySelector('#tiers [data-prep="dares"]')?.click();
        const b = document.querySelector('#sheet [data-dare]:not([disabled])');
        const got = b?.dataset.dare ?? '';
        b?.click();
        const x = document.querySelector('#sheet .sheet-x'); if (x && !document.getElementById('sheet').hidden) x.click();
        return got;
      }, [place, tier]);
      if (id) { await page.evaluate(() => document.getElementById('startBtn').click()); return `dare:${id}`; }
    }
    // A group place with Fill with bots (on by default for a solo hero): its door, the tier picked, the Delve button.
    if (mode === 'group' || mode === 'groupback') {
      const ok = await page.evaluate(([p, t]) => {
        const h = window.__ember.hub(); h.dungeon = p; h.tier = t; h.render();
        if (!document.querySelector('#tiers [data-fill]')?.classList.contains('on')) document.querySelector('#tiers [data-fill]')?.click();
        const b = document.getElementById('startBtn'); if (b.disabled) return false; b.click(); return true;
      }, [place, tier]);
      if (ok) return mode;
    }
    if (mode === 'rush' || mode === 'bounty') {
      const ok = await page.evaluate((m) => {
        document.querySelector('#tiers [data-prep="board"]')?.click();
        const b = document.querySelector(m === 'rush' ? '#sheet [data-rush]' : '#sheet [data-bounty]');
        if (!b) return false; b.click(); return true;
      }, mode);
      if (ok) return mode;
      await page.evaluate(() => { const x = document.querySelector('#sheet .sheet-x'); if (x && !document.getElementById('sheet').hidden) x.click(); });
    }
    await page.evaluate(([p, t]) => { const h = window.__ember.hub(); if (p) { h.dungeon = p; h.tier = t; h.render(); } document.getElementById('startBtn').click(); }, [place, tier]);
    return '';
  };
  // Hours 1-5: visible upgrades (Track F3), the player's own choices past the first hour, and an hour-by-hour table.
  let lastMode = '';
  // Batch 4 step 6d: what the curious player has tried past the solo path (group places by id, Key, Dare, Rush bests).
  const groupTried = new Set();
  let rushAt = -1;
  // Batch 7 fix step 5c: when the player last went back to a group place or raid for its Treasures (data-left door).
  let groupBackAt = -1;
  const groupBackLast = {};
  const tierAt = {}, dryRuns = []; // minute each top tier opened; each 3-delve stretch with no visible upgrade (batch 6 step 6)
  let dry = 0, dryFrom = 0, lossStreak = 0, nextMode = '', tried = {}, firstWinRun = '';
  const hours = [];
  let hourRow = null;
  const newHour = (st) => { hourRow = { hour: hours.length + 1, delves: 0, wins: 0, losses: 0, upgrades: 0, dry: 0, keyRuns: 0, keyWins: 0, groupRuns: 0, groupWins: 0, treasures: 0, firsts: [], places: new Set(), maxNew: 0, start: st }; hours.push(hourRow); };
  while (i <= DELVES && clock < MINUTES * 60) {
    const before = await heroState();
    // SAVE_DIR=<dir> (batch 16 step 3): the save as each delve starts (go-<i>.json, the hero that delve plays), for
    // tools/heroes/matrix's low-tier hero files.
    // (The opening, delve 0, starts before any save exists.)
    const goSave = process.env.SAVE_DIR ? await page.evaluate(() => localStorage.getItem('horders.hero.v1')) : null;
    if (goSave) { fs.mkdirSync(process.env.SAVE_DIR, { recursive: true }); fs.writeFileSync(path.join(process.env.SAVE_DIR, `go-${i}.json`), goSave); }
    const run = await playRun();
    clock += run.time + run.drafts * TIME.draft;
    const after = await heroState();
    // Batch L step L7: since #1487 a win opens the Victory + chest layer (#winflow) over the end screen and hides it
    // (#end.flowing), so the driver read no "Equip upgrade" on any win. A player taps through it ("Wear it" presses the
    // same .eqUp); lift the layer as its own close() does (without opening More) and read the end screen as before.
    if (await page.evaluate(() => { const f = document.getElementById('winflow'); if (!f || f.hidden) return false; f.hidden = true; document.getElementById('end')?.classList.remove('flowing'); document.body.classList.remove('wf-on'); return true; })) await page.waitForTimeout(150);
    // Batch 17 step 4: a loss has its own layer too (#lossflow); lift it the same way.
    if (await page.evaluate(() => { const f = document.getElementById('lossflow'); if (!f || f.hidden) return false; f.hidden = true; document.getElementById('end')?.classList.remove('flowing'); document.body.classList.remove('lf-on'); return true; })) await page.waitForTimeout(150);
    const e = await endSnap();
    const eNew = endNew(e, before, after);
    clock += TIME.end;
    const earned = [];
    if (after.embers > before.embers) earned.push(`+${after.embers - before.embers} embers`);
    if (after.nextItemId > before.nextItemId && e.loot) earned.push(`${e.loot} item${e.loot > 1 ? 's' : ''}`);
    if (after.level > before.level) earned.push(`level ${after.level}`);
    if (after.blueprints > before.blueprints) earned.push('Blueprint');
    if (after.treasures.length > before.treasures.length) earned.push('Treasure');
    if (after.maxTier > before.maxTier) { earned.push(`tier ${after.maxTier} open`); tierAt[after.maxTier] = Math.round(clock / 6) / 10; }
    // The green "Equip upgrade" under the loot: one tap, as a player would.
    let worn = 0;
    if (e.eqUp) {
      await page.evaluate(() => document.querySelector('#end .eqUp')?.click());
      await page.waitForTimeout(300);
      worn = (await heroState()).gear - after.gear;
      earned.push(`${e.eqUp.replace(/^Equip /, 'wore ')}${worn > 0 ? ` (gear score ${after.gear}->${Math.round((after.gear + worn) * 10) / 10})` : ''}`);
    }
    for (const r of after.rarities) if (!before.rarities.includes(r)) mark(`first ${r}`);
    if (SEAL && after.maxTier > SEAL_LAST && before.maxTier <= SEAL_LAST) {
      mark('reached the Seal');
      report.seal = { delve: i, minutes: Math.round(clock / 6) / 10, newOnEndScreen: eNew.length, newThings: eNew };
      console.log(`  reached the Seal at delve ${i}, ${report.seal.minutes} min, ${eNew.length} new on the end screen`);
    }
    if (!hourRow) newHour(before);
    // Track F3: something visibly better (not embers or a tier alone).
    const ups = [];
    if (after.level > before.level) ups.push('level');
    if (e.eqUp) ups.push('gear');
    if (e.notes.some((n) => /New ability/.test(n.t))) ups.push('ability');
    if (after.tRanks > before.tRanks) ups.push('Treasure');
    // Batch 16 step 5zzp: an effect a won Key added or raised.
    if (after.fx > before.fx) { ups.push('effect'); earned.push('effect'); }
    if (after.blueprints > before.blueprints) ups.push('Blueprint');
    // Batch 17 step 12i: a copy that raised a WORN Treasure ("Your Dowager's Shawl: iLvl 68 to 69", most late Key wins).
    // The line says "(Bags)" instead of "Your" for one that is not worn (client/ui.ts bi.treasures).
    if (run.victory && e.brief.some((l) => /^Your .+: iLvl \d+ to \d+/.test(l))) { ups.push('worn Treasure raised'); earned.push('worn Treasure raised'); }
    // Batch 4 step 6b (roadmap: "no 3-delve stretch without a visible upgrade or a new best"): a new best time or best try.
    const briefNew = e.brief.some((l) => /^(New best time|Your closest try here yet)/.test(l));
    if (e.bestNew || briefNew) ups.push(run.victory ? 'new best time' : 'new best try');
    if (e.brief.some((l) => /New skill:/.test(l)) && !ups.includes('ability')) ups.push('ability');
    // ...and a loss screen never shows only embers: something past "Fights cleared", the embers and "No loot".
    if (!run.victory && !run.first && !e.openloss) {
      const more = e.notes.filter((n) => !/^(Fights cleared|You fell, but kept|No loot)/.test(n.t));
      // ...on a phone the notes wait behind More: the short screen's lines count too (a Key move, a level, Grit...),
      // but not what felled you, the embers kept or "No loot" (batch 6 fix step 6d: Key losses said "Key down to +5").
      const briefMore = (e.brief ?? []).filter((l) => !/^(Felled by|Kept (your )?\d+ ember|\+\d+ embers (home|for the Forge)|No loot)/.test(l));
      if (!more.length && !briefMore.length && !e.best && !e.loot) fail(`delve ${i} (${run.dungeon} t${run.tier}) lost and showed only embers`);
    }
    hourRow.delves++; if (run.victory) hourRow.wins++; else hourRow.losses++;
    hourRow.places.add(`${run.dungeon}${run.rush ? '' : ` t${run.tier}`}`);
    hourRow.maxNew = Math.max(hourRow.maxNew, eNew.length);
    if (run.rush) mark(rushAt >= 0 && report.firsts['first Boss Rush played'] !== undefined ? 'Boss Rush again' : 'first Boss Rush played');
    if (run.rush) { rushAt = clock; if (e.bestNew) mark(`Boss Rush new best (${after.rushBest})`); }
    if (lastMode === 'key') mark(`first Key played (${run.dungeon})`);
    // Batch 6 fix step 6d: the Key ladder, per delve (the Key's move in its place) and per hour (runs, wins, top level).
    let keyMove = '';
    if (lastMode === 'key') {
      const from = before.keys[run.dungeon] ?? 1, to = after.keys[run.dungeon] ?? 1;
      keyMove = `+${from} -> +${to}`;
      hourRow.keyRuns++; if (run.victory) hourRow.keyWins++;
      if (after.keyBest > before.keyBest) mark(`Key best +${after.keyBest} (${run.dungeon})`);
    }
    if (lastMode.startsWith('dare:')) mark(`first Dare played (${lastMode.slice(5)})`);
    if (lastMode === 'group') mark(`first ${run.dungeon} played (with bots)`);
    if (lastMode === 'group' || lastMode === 'groupback') { hourRow.groupRuns++; if (run.victory) hourRow.groupWins++; }
    if (lastMode === 'groupback') mark(`went back for Treasures (${run.dungeon})`);
    if (after.treasures.length > before.treasures.length || after.tRanks > before.tRanks) hourRow.treasures++;
    if (lastMode === 'bounty') mark('first Quick Delve played');
    // Two losses in a row on the top tier: the loss screen's "Try tier N", once.
    if (!lastMode) lossStreak = run.victory ? 0 : lossStreak + 1;
    // The entrance's and Boss Rush's cards are picked before arm() listens, so a Fusion held at the end counts as offered
    // too (24 Dec: three runs took one in the first Boss Rush, at 21-24 min, and were logged as offered at 39-210).
    if (run.fusionOffered || run.fusionTaken) mark('first Fusion offered');
    if (run.fusionTaken) mark('first Fusion taken');
    if (after.treasures.length) mark('first Treasure');
    if (after.blueprints) mark('first Blueprint');
    if (run.victory) mark(`first win ${run.first ? '(opening)' : ''}`.trim());
    // Batch 4 fix step 6c: each older place's own first win (its sure first-clear item) is a first, once per place.
    if (run.victory && firstWinRun && run.dungeon === firstWinRun && (!lastMode || lastMode.startsWith('dare:'))) mark(`older place first win: ${firstWinRun}`);
    const row = { i, place: run.dungeon, tier: run.tier, won: run.victory, opening: run.first, fight: run.time, drafts: run.drafts, minutes: Math.round(clock / 6) / 10,
      earned, ups, endTitle: e.title, best: e.best, brief: e.brief, newEnd: eNew, mode: lastMode, key: keyMove, fusion: run.fusionOffered || run.fusionTaken ? `${run.fusionOffered || run.fusionTaken}${run.fusionTaken ? ' (taken)' : ''}` : '', banners: run.banners.length };
    console.log(`delve ${i}${run.first ? ' (opening)' : ''}${lastMode ? ` [${lastMode}${keyMove ? ` ${keyMove}` : ''}]` : ''}: ${run.dungeon} t${run.tier} ${run.victory ? 'WIN ' : 'LOSS'} ${run.time}s, clock ${row.minutes} min, earned [${earned.join(', ')}]`);
    console.log(`  end screen new (${eNew.length}): ${eNew.join('; ') || '-'}`);
    await screen('end', eNew, i);
    if (!earned.length) fail(`delve ${i} (${run.dungeon} t${run.tier}, ${run.victory ? 'won' : 'lost'}) sent you home with nothing earned`);
    // The opening lost: its card's button goes back to her door (the rematch), not home.
    if (e.openloss) { row.next = 'rematch'; report.delves.push(row); await page.evaluate(() => document.getElementById('againBtn').click()); continue; }
    // Home: the opening's card has one button ("Back to Wick"), then the class pick; later delves go home with Main menu.
    if (e.home) { await page.click('#againBtn'); await page.click('#classPick [data-pick="emberwright"]'); } else await page.evaluate(() => document.getElementById('menuBtn').click());
    await page.waitForFunction(() => !!window.__ember.hub() && !document.querySelector('#title').hidden, null, { timeout: 30000 });
    // Batch 11 step 6: the store rating ask that came due on this way home (the web build logs it, never calls the sheet).
    const asks = await page.evaluate(() => window.__ember.rateAsks?.().length ?? 0);
    if (asks > report.rateAsks.length) {
      report.rateAsks.push({ delve: i, place: run.dungeon, tier: run.tier, won: run.victory, minutes: row.minutes });
      console.log(`  rating ask due here (delve ${i}, ${run.dungeon} t${run.tier}, ${row.minutes} min)`);
      if (!run.victory) fail(`delve ${i}: the rating ask came due after a loss`);
    }
    // Main menu goes back to the pane the delve started from (the Delve sheet); a player taps back to Wick to look.
    row.landed = await page.evaluate(() => window.__ember.hub().tab);
    if (row.landed !== 'town') { await page.waitForTimeout(400); await page.evaluate(() => document.getElementById('townBack').click()); }
    await page.waitForTimeout(1500); // the lit windows come on over ~1 s
    // The Dare tried once comes off again (the player saw what it does; the solo path stays comparable).
    if (lastMode.startsWith('dare:')) await page.evaluate(() => { const h = window.__ember.hero(); delete h.dares; window.__ember.hub().save?.(); });
    const t = await townSnap();
    const tNew = townNew(t);
    clock += TIME.town;
    for (const s of [t.say, t.keeper].map((x) => x.replace(/^Hearthkeeper\s*/, ''))) if (s && !said.includes(s)) { said.push(s); row.said = [...(row.said ?? []), s]; }
    console.log(`  Wick new (${tNew.length}): ${tNew.join('; ') || '-'}${row.said ? `  | says: ${row.said.join(' / ')}` : ''}`);
    await screen('town', tNew, i);
    for (const p of t.plates) if (p.fresh) mark(`${p.b} lit`);
    // Batch 6 step 2: taps from Wick to each new door. One (the Delve button) when the town picked it; else the picker's
    // three (place pill, the place's tile, Delve). The Delve button itself is not a new thing (MAX_NEW).
    if (t.door && !announced.has(t.door)) { announced.add(t.door); row.door = t.door; mark(`new door on Delve button: ${t.door}`); console.log(`  Delve button: New: ${t.door} (1 tap)`); }
    row.newTown = tNew;
    hourRow.maxNew = Math.max(hourRow.maxNew, tNew.length);
    if (process.env.DEBUG) fs.writeFileSync(path.join(out, `hero-${i}.json`), await page.evaluate(() => localStorage.getItem('horders.hero.v1')));
    row.read = await readNew(t);
    // Badges that point at power: the Trade Hall's "N pts" (talent points: the player taps talents in the order shown
    // until none is left) and the Forge's "+N" (better gear in the bag: Bags' "Equip best").
    const tb = t.plates.find((p) => p.b === 'trade')?.badge ?? '';
    if (/pt/.test(tb)) {
      const n = await page.evaluate(() => {
        let n = 0;
        for (let guard = 0; guard < 60; guard++) {
          const pts = () => document.querySelector('#heroStrip .hs-pts')?.textContent ?? '';
          const was = pts(); if (!was) break;
          let did = false;
          for (const b of document.querySelectorAll('#heroCard [data-p]')) { b.click(); if (pts() !== was) { did = true; n++; break; } }
          if (!did) break;
        }
        return n;
      });
      clock += TIME.read;
      if (n) { row.talents = n; console.log(`  spent ${n} talent point${n > 1 ? 's' : ''} (Trade Hall "${tb}")`); }
    }
    const fb = t.plates.find((p) => p.b === 'forge')?.badge ?? '';
    // Batch L step L7: batch 16 step 5y renamed this badge "+N" -> "Equip"; the driver missed it, never wore bag
    // upgrades, and the badge (it outranks "Upgrade") stopped every Forge Upgrade too.
    if (/^\+\d/.test(fb) || fb === 'Equip') {
      const g0 = (await heroState()).gear;
      await page.evaluate(() => {
        document.querySelector('#townPlates [data-b="forge"]')?.click();
        document.querySelector('#bag [data-ebest]')?.click();
        document.getElementById('bagClose')?.click();
      });
      await page.waitForTimeout(400);
      for (let k = 0; k < 3 && !(await page.evaluate(() => window.__ember.hub().tab === 'town' && document.getElementById('bag').hidden)); k++) {
        await page.evaluate(() => { if (!document.getElementById('bag').hidden) document.getElementById('bagClose').click(); else document.getElementById('townBack')?.click(); });
        await page.waitForTimeout(300);
      }
      clock += TIME.read;
      const g1 = (await heroState()).gear;
      row.equipBest = `${fb}: gear score ${g0}->${g1}`;
      console.log(`  Equip best (Forge "${fb}"): gear score ${g0}->${g1}`);
      if (g1 > g0) row.ups.push('Equip best');
    }
    // Batch 4 step 6a: the Forge's "Upgrade" (embers can raise a worn piece). A player taps the plate, which opens the
    // cheapest such piece's card, taps Upgrade while it lights (up to 5), closes it, and looks at the plate again.
    // Batch 5 step 6 (Track F3 strict): only what the screen shows counts, so the driver reads the gear score printed on
    // the item sheet the Forge plate opens (or, before that sheet had one, the bag's Equipped header behind it), before
    // the first tap and after the last.
    let forgeTaps = 0, forgeSpent = 0, shown0 = '', shown1 = '';
    const ilvls0 = await page.evaluate(() => { const h = window.__ember.hero(); return Object.values(h.equipped).map((id) => h.inventory.find((i) => i.id === id)?.ilvl ?? 0).reduce((a, b) => a + b, 0); });
    const forgeG0 = (await heroState()).gear;
    for (let visit = 0; visit < 6; visit++) {
      const fb2 = (await townSnap()).plates.find((p) => p.b === 'forge')?.badge ?? '';
      if (fb2 !== 'Upgrade' && fb2 !== 'Refire') break; // batch 8 step 4 badges "Refire" past the caps (fix 9b found the driver stopped there)
      const r = await page.evaluate(() => {
        const e0 = window.__ember.hero().embers;
        document.querySelector('#townPlates [data-b="forge"]')?.click();
        // Batch 16 step 5zzzzs: after the first buy the plate opens the bags; their gold button opens the piece.
        if (document.getElementById('sheet').hidden) document.querySelector('#bagList [data-fgo]')?.click();
        // Batch 17 step 12: since batch 16 step 5zzzs (#1615) a worn piece's sheet has the bare number in [data-gs]
        // ("Your gear score" is its own span), so read the number there with or without the words.
        const shown = () => (/^(?:Gear score )?([\d.]+)$/.exec((document.querySelector('#sheet:not([hidden]) #sheetBody [data-gs]') ?? document.querySelector('#bagList .sec-h .gold'))?.textContent.trim() ?? '') ?? [])[1] ?? '';
        const s0 = shown();
        let n = 0;
        for (let k = 0; k < 5; k++) {
          const b = document.querySelector('#sheet:not([hidden]) #sheetBody [data-u]');
          if (!b || b.disabled) break;
          b.click(); n++;
        }
        const s1 = shown();
        if (!document.getElementById('sheet').hidden) document.querySelector('#sheet .sheet-x')?.click();
        document.getElementById('bagClose')?.click();
        return { n, spent: e0 - window.__ember.hero().embers, s0, s1 };
      });
      await page.waitForTimeout(300);
      for (let k = 0; k < 3 && !(await page.evaluate(() => window.__ember.hub().tab === 'town' && document.getElementById('bag').hidden)); k++) {
        await page.evaluate(() => { if (!document.getElementById('sheet').hidden) document.querySelector('#sheet .sheet-x')?.click(); else if (!document.getElementById('bag').hidden) document.getElementById('bagClose').click(); else document.getElementById('townBack')?.click(); });
        await page.waitForTimeout(300);
      }
      clock += 5 + 2 * r.n;
      forgeTaps += r.n; forgeSpent += r.spent;
      if (r.n) { if (!shown0) shown0 = r.s0; shown1 = r.s1; }
      if (!r.n) break;
    }
    if (forgeTaps) {
      const ilvls1 = await page.evaluate(() => { const h = window.__ember.hero(); return Object.values(h.equipped).map((id) => h.inventory.find((i) => i.id === id)?.ilvl ?? 0).reduce((a, b) => a + b, 0); });
      const forgeG1 = (await heroState()).gear;
      row.forge = `${forgeTaps} Upgrade${forgeTaps > 1 ? 's' : ''}, ${forgeSpent} embers, worn item levels +${ilvls1 - ilvls0}, gear score ${forgeG0}->${forgeG1}, sheet shows ${shown0 || '?'}->${shown1 || '?'}`;
      console.log(`  Forge "Upgrade": ${row.forge}`);
      // Track F3 strict (batch 5 step 6): the gear score printed on the sheet moved, not only an item level underneath.
      if (ilvls1 > ilvls0 && shown0 && shown1 && shown1 !== shown0) row.ups.push('Forge upgrade');
      else if (ilvls1 > ilvls0) { row.forgeHidden = true; console.log('  Forge upgrade raised a worn item level but the shown gear score did not move'); }
    }
    row.embersHeld = (await heroState()).embers;
    if (row.ups.length) { dry = 0; hourRow.upgrades++; } else if (!run.first) {
      if (!dry) dryFrom = i;
      dry++; hourRow.dry++;
      if (dry === 3) dryRuns.push({ from: dryFrom, to: i, min: Math.round(clock / 6) / 10, len: 3 });
      if (dry > 3) Object.assign(dryRuns.at(-1), { to: i, len: dry, until: Math.round(clock / 6) / 10 });
      if (dry === 3) fail(`delves ${dryFrom}-${i} (to ${Math.round(clock / 6) / 10} min): 3 in a row with no visible upgrade (Track F3)`);
    }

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
      hourRow.maxNew = Math.max(hourRow.maxNew, dNew.length);
      const hs = await heroState();
      if (hs.maxTier >= RUSH_OPEN) mark('Boss Rush open');
      // The curious player: the newest open launch place, at the top tier (the sheet's line: "Win your top tier to open
      // the next"). The hub's own pick is logged: after the opening it stays on tier 1.
      place = [...PLACES].reverse().find((p) => d.open.includes(p)) || 'kiln';
      tier = d.top || d.tiers;
      // The curious player tries what the Notice Board offers, once each, the first time it is there.
      const board = d.chips.includes('board');
      if (board && hs.maxTier >= RUSH_OPEN && !tried.rush) { tried.rush = true; nextMode = 'rush'; }
      else if (board && !tried.bounty) { tried.bounty = true; nextMode = 'bounty'; }
      // Batch 4 step 6d, the rest of the game a curious player takes after hour 1, once each (a Rush again whenever the
      // Board says it has no best for today's set of bosses, or an hour after the last one):
      else if (board && tried.rush && (clock - rushAt >= 3600 || await page.evaluate(() => { document.querySelector('#tiers [data-prep="board"]')?.click(); const t = /No best time yet/.test(document.querySelector('#sheet .rush')?.textContent ?? ''); const x = document.querySelector('#sheet .sheet-x'); if (x && !document.getElementById('sheet').hidden) x.click(); return t; }))) { nextMode = 'rush'; }
      //   a group place the first time its door opens (Fill with bots, the top tier it can take);
      //   (Pressworks and the raids but the Strongroom take no bots: their door opens, the Delve button says why not.)
      else if (await (async () => {
        for (const g of d.open.filter((p) => !PLACES.includes(p) && !groupTried.has(p))) {
          groupTried.add(g);
          const why = await page.evaluate(([p, t]) => { const h = window.__ember.hub(); h.dungeon = p; h.tier = t; h.render(); const b = document.getElementById('startBtn'); return b.disabled ? b.textContent.trim() : ''; }, [g, tier]);
          if (!why) { place = g; return true; }
          mark(`${g} open, a solo hero can't enter ("${why}")`);
          row.next = `${row.next ? `${row.next}, ` : ''}${g}: "${why}"`;
        }
        return false;
      })()) { nextMode = 'group'; }
      //   batch 7 fix step 5c: once an hour, a group place or raid already tried whose door says "N Treasures left"
      //   (data-left) and that a solo hero can enter with bots, the one gone back to longest ago (ties: the newest).
      else if ((groupBackAt < 0 || clock - groupBackAt >= 3600) && await (async () => {
        const left = await page.evaluate((t) => { const h = window.__ember.hub(); h.tier = t; h.render(); return [...document.querySelectorAll('#tiers [data-d][data-left]')].map((b) => b.dataset.d); }, tier);
        const can = [];
        for (const g of left.filter((p) => !PLACES.includes(p) && groupTried.has(p))) {
          const why = await page.evaluate(([p, t]) => { const h = window.__ember.hub(); h.dungeon = p; h.tier = t; h.render(); const b = document.getElementById('startBtn'); return b.disabled ? b.textContent.trim() : ''; }, [g, tier]);
          if (!why) can.push(g);
        }
        if (!can.length) return false;
        place = can.reverse().reduce((a, p) => ((groupBackLast[p] ?? -1) < (groupBackLast[a] ?? -1) ? p : a));
        groupBackAt = clock; groupBackLast[place] = clock;
        row.next = `${row.next ? `${row.next}, ` : ''}Treasures left in ${place}`;
        return true;
      })()) { nextMode = 'groupback'; }
      //   the Delver's Key ladder once tier 15 is won (the tier cap: "Tier 15 is the top. Delver's Keys keep going."):
      //   batch 6 fix step 6d, a Key every other delve (not right after one), in the open solo place whose Key is
      //   highest (ties: the newest), so the ladder climbs instead of one Key played once.
      else if (hs.maxTier > 15 && d.chips.includes('key') && lastMode !== 'key') {
        tried.key = true; nextMode = 'key';
        place = [...PLACES].reverse().filter((p) => d.open.includes(p)).reduce((a, p) => ((hs.keys[p] ?? 1) > (hs.keys[a] ?? 1) ? p : a), place);
      }
      //   a Dare once its chip is there (the first Omen it can add, taken off again after).
      else if (!tried.dare && d.chips.includes('dares')) { tried.dare = true; nextMode = 'dare'; }
      else if (lossStreak >= 2 && tier > 1) { tier--; lossStreak = 0; row.next = `try tier ${tier}`; }
      // Batch 4 fix step 6c: an older solo place that still pays a first win at this tier says so on its door ("First
      // win: Legendary", data-firstwin): the curious player takes the newest of those over the place it keeps losing in.
      firstWinRun = '';
      if (!nextMode || nextMode === 'dare') {
        const tagged = await page.evaluate((t) => { const h = window.__ember.hub(); h.tier = t; h.render(); return [...document.querySelectorAll('#tiers [data-d][data-firstwin]')].map((b) => b.dataset.d); }, tier);
        const pick = [...PLACES].reverse().find((p) => tagged.includes(p));
        if (pick) { place = pick; firstWinRun = pick; row.next = `${row.next ? `${row.next}, ` : ''}first win offered in ${pick} t${tier}`; }
      }
      // Batch 6 fix step 6c: past tier 15, the one solo place whose fire has built up says so on its door ("Fire built
      // up", data-grown) and in a hint line: the player goes there, for a plain delve or for the Key it was about to use.
      if (!firstWinRun && (!nextMode || nextMode === 'dare' || nextMode === 'key')) {
        const grown = await page.evaluate((t) => { const h = window.__ember.hub(); h.tier = t; h.render(); return document.querySelector('#tiers [data-d][data-grown]')?.dataset.d ?? ''; }, tier);
        if (grown) { place = grown; mark('built-up fire offered'); row.next = `${row.next ? `${row.next}, ` : ''}built-up fire in ${grown} t${tier}`; }
      }
      row.hubPick = await page.evaluate(() => `${window.__ember.hub().dungeon} t${window.__ember.hub().tier}`);
    }
    report.delves.push(row);
    lastMode = await go(place, tier, nextMode);
    nextMode = '';
    // The hour-by-hour table: a new row each time the player's clock passes a whole hour.
    if (clock >= (hours.length) * 3600) newHour(await heroState());
    i++;
  }
  if (report.firsts['foundry open'] === undefined) fail('the hour never opened the Foundry');
  // Hour-one target (roadmap.md batch 3): the first Fusion offered by 45 minutes (only judged when the run got there).
  const fus = report.firsts['first Fusion offered'];
  if (clock >= 45 * 60 && !(fus <= 45)) fail(`first Fusion offered at ${fus ?? 'never'} min, target 45`);
  report.minutes = Math.round(clock / 6) / 10;
  // Batch 10 step 2: with the Seal up, an hour of play reaches it (tier 7 opened at 43.6 bot min, free-part.md).
  if (SEAL && clock >= 60 * 60 && !report.seal) fail('SEAL=1: the Seal was not reached in an hour');
  const endState = await heroState();
  report.hours = hours.map((h, k) => {
    const end = hours[k + 1]?.start ?? endState;
    return { hour: h.hour, delves: h.delves, wins: h.wins, losses: h.losses, withUpgrade: h.upgrades, dry: h.dry, maxNewOnOneScreen: h.maxNew,
      level: `${h.start.level}->${end.level}`, gear: `${h.start.gear}->${end.gear}`, topTier: `${h.start.maxTier}->${end.maxTier}`, embersHeld: end.embers,
      keyRuns: h.keyRuns, keyWins: h.keyWins, groupRuns: h.groupRuns, groupWins: h.groupWins, treasures: h.treasures, keyTop: h.start.keyTop || end.keyTop ? `+${h.start.keyTop || 1} -> +${end.keyTop || 1}` : 'no Key yet', keyBest: end.keyBest, played: [...h.places].join(', '),
      firsts: Object.entries(report.firsts).filter(([, m]) => m > (k ? k * 60 : -1) && m <= (k + 1) * 60).map(([f]) => f) };
  });
  // Batch 6 step 6 (hours 5-10): the gaps a long run leaves, each a candidate fix step. An hour (past the first) with no
  // first; each 3-delve stretch with no visible upgrade, by the hour it ends in; and where the top tier stops climbing.
  const lastTier = Math.max(0, ...Object.keys(tierAt).map(Number));
  report.gaps = {
    hoursWithNoFirst: report.hours.filter((h) => h.hour > 1 && h.delves && !h.firsts.length).map((h) => h.hour),
    dryStretches: dryRuns.map((d) => ({ ...d, hour: Math.min(report.hours.length, Math.floor(d.min / 60) + 1) })),
    tierAt, topTier: endState.maxTier, topTierFrom: tierAt[lastTier] ?? 0, keyTop: endState.keyTop, keyBest: endState.keyBest,
    placesPlayed: [...new Set(report.delves.map((r) => r.place))],
  };
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
  const md = [`# ${MINUTES > 60 ? `First ${Math.round(MINUTES / 60)} hours` : 'First hour'}, scripted (seed ${SEED}, ${BOT} bot, ${VW}x${VH})`, '',
    `Player clock = fight time + ${TIME.draft} s per Spark pick + ${TIME.end} s end screen + ${TIME.town} s in Wick + ${TIME.delveSheet} s on the Delve sheet (wake ${TIME.wake} s).`, '',
    '| # | Place | Tier | Result | Fight s | Clock min | Earned | Upgrade | New on end screen | New in Wick | New on Delve sheet |', '|---|---|---|---|---|---|---|---|---|---|---|',
    ...report.delves.map((r) => `| ${r.i}${r.opening ? ' (opening)' : ''}${r.mode ? ` (${({ bounty: 'Quick Delve', rush: 'Boss Rush', key: `Delver's Key ${r.key ?? ''}`.trim(), group: 'group, bots', groupback: 'group, bots, back for Treasures' })[r.mode] ?? r.mode.replace(/^dare:/, 'Dare: ')})` : ''}${r.next ? ` -> ${r.next}` : ''} | ${r.place} | ${r.tier} | ${r.won ? 'win' : 'loss'} | ${r.fight} | ${r.minutes} | ${r.earned.join(', ')} | ${(r.ups ?? []).join(', ') || '-'} | ${r.newEnd.join('; ') || '-'} | ${(r.newTown ?? []).join('; ') || '-'} | ${(r.newDelve ?? []).join('; ') || '-'} |`),
    '', '## Hour by hour', '', '| Hour | Delves | Won | Lost | With a visible upgrade | Without | Most new on one screen | Level | Gear score | Top tier | Key runs (won) | Top Key level | Group/raid runs (won) | Treasures found or ranked | Embers held at the end | Played | Firsts this hour |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|',
    ...report.hours.map((h) => `| ${h.hour} | ${h.delves} | ${h.wins} | ${h.losses} | ${h.withUpgrade} | ${h.dry} | ${h.maxNewOnOneScreen} | ${h.level} | ${h.gear} | ${h.topTier} | ${h.keyRuns} (${h.keyWins}) | ${h.keyTop} | ${h.groupRuns} (${h.groupWins}) | ${h.treasures} | ${h.embersHeld} | ${h.played} | ${h.firsts.join('; ') || '-'} |`),
    '', '## Minutes to each first', '', ...Object.entries(report.firsts).map(([k, v]) => `- ${k}: ${v} min`),
    '', '## Gaps (batch 6 step 6: each is a candidate fix step)', '',
    `- Hours with no first: ${report.gaps.hoursWithNoFirst.join(', ') || 'none'}`,
    `- 3 delves in a row with no visible upgrade: ${report.gaps.dryStretches.map((d) => `delves ${d.from}-${d.to} (${d.len} delves, from hour ${d.hour}, ${d.min}${d.until ? `-${d.until}` : ''} min)`).join('; ') || 'none'}`,
    `- Top tier opened at (min): ${Object.entries(tierAt).map(([t, m]) => `t${t} ${m}`).join(', ') || '-'}; top tier ${report.gaps.topTier} since ${report.gaps.topTierFrom} min`,
    `- Places played: ${report.gaps.placesPlayed.join(', ')}`,
    ...(SEAL ? [`- First Seal (SEAL=1): ${report.seal ? `reached at delve ${report.seal.delve}, ${report.seal.minutes} min; ${report.seal.newOnEndScreen} new on that end screen (${report.seal.newThings.join('; ') || '-'})` : 'not reached'}`] : []),
    `- Store rating ask (batch 11 step 6): ${report.rateAsks.map((r) => `delve ${r.delve} (${r.place} t${r.tier}, ${r.won ? 'win' : 'loss'}, ${r.minutes} min)`).join('; ') || 'never due'}`,
    `- Delver's Key ladder: top Key +${report.gaps.keyTop || 0}, best Key won +${report.gaps.keyBest || 0}`,
    '', '## Taps from Wick to each new door (1: the Delve button said New; 3: place pill, tile, Delve)', '', ...Object.entries(report.doorTaps).map(([k, v]) => `- ${k}: ${v}`),
    '', '## Hearthkeeper lines heard', '', ...said.map((s) => `- ${s}`),
    '', `## Result: ${fails.length ? 'FAIL' : 'PASS'}`, '', ...fails.map((f) => `- ${f}`)].join('\n');
  fs.writeFileSync(path.join(out, 'report.md'), md + '\n');
  console.log(`\nclock ${report.minutes} min; firsts: ${JSON.stringify(report.firsts)}`);
  console.log(fails.length ? `FAIL (${fails.length})` : 'ALL PASS');
  await browser.close();
  files.close();
})().catch((e) => { console.error(e); process.exit(1); });
