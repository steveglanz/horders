// Batch 16 step 5l (20 Dec 2026 panel, 5 testers): every HUD chip and tag answers a tap with one plain line.
//
// For each place (Kiln, Coldmarrow, bot-filled Ashvents) at 320x568 and 430x932 this starts a delve, then:
//   (a) the goal line between fights ("N rooms to the boss" and the like; was "Door guard: N rooms on" before batch 16 step 5q) shows a line on a tap;
//   (b) puts every buff chip it can on the hero (Shielded, Hot Heels, Ward, Stored dmg, a set proc, two gear powers, ...),
//       taps each chip on the screen (the "+N" chip on a narrow phone too) and checks the tip box shows a line;
//   (c) the Omen chip's tap lists each Omen's line;
//   (d) the foe frame's "Break its shield" answers a tap (a ward put on the nearest foe, which is then targeted);
//   (e) a gear chip is not pushed out by a set proc ("Banked Heart" turning into "Planted").
// The Blueprint tag on a draft card, on a stubbed draft: a hold shows its line and picks nothing; a tap picks the card
// (batch 16 step 5zk; 5l had a tap only show the line, and 4 of 4 taps on a Blueprint card picked nothing).
// Words: sim/content/chiptips.ts (tests/chiptips.test.ts).
//
//   npx vite build && node tools/chiptaps.cjs [hero.json]
// Prints ok/FAIL lines; exits 1 on any FAIL. 2D (hd2d=0), god mode, backend blocked.
const { chromium } = require('playwright');
const { runStarted } = require('./runlib.cjs');
const http = require('http'); const fs = require('fs'); const path = require('path');

const HERO_FILE = process.argv[2] || '/mnt/project-files/horders/playtesters/reports/2026-12-19-batch16/heroes/casual-bulwark-l10.json';
const HERO = fs.readFileSync(HERO_FILE, 'utf8');
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.endsWith(path.sep) || p === dist ? path.join(dist, 'index.html') : p;
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);

let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; return ok; };
const SIZES = (process.env.SIZES || '320x568,430x932').split(',').map((s) => s.split('x').map(Number));
const PLACES = (process.env.PLACES || 'kiln,coldmarrow,ashvents').split(',');

(async () => {
  const browser = await chromium.launch();
  try {
    for (const [W, H] of SIZES) {
      for (const place of PLACES) {
        console.log(`-- ${place}${place === 'ashvents' ? ' (Fill with bots)' : ''} at ${W}x${H}`);
        const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true });
        await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, HERO);
        await ctx.route('https://*.supabase.co/**', (r) => r.abort());
        await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
        const page = await ctx.newPage();
        const errs = [];
        page.on('pageerror', (e) => errs.push(e.message));
        await page.goto(`http://127.0.0.1:${srv.address().port}/?hd2d=0&god=1&seed=7`);
        await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
        await page.waitForTimeout(1200);
        await page.evaluate((pl) => {
          const hb = window.__ember.hub();
          hb.dungeon = pl; hb.tier = pl === 'kiln' ? 3 : pl === 'coldmarrow' ? 7 : 9; hb.fillBots = pl === 'ashvents';
          hb.render(); document.getElementById('startBtn').click();
        }, place);
        await runStarted(page, { timeout: 120000 });
        const run = await page.evaluate(() => { const w = window.__ember.scene().world; return { place: w.dungeonId, tier: w.tier, bots: w.heroes.length - 1, halls: !!w.hallsOn }; });
        console.log(`     delve: ${run.place} tier ${run.tier}, ${run.bots} bot(s), halls ${run.halls}`);

        const tipText = () => page.evaluate(() => { const t = document.getElementById('tip'); return t && !t.hidden ? t.textContent.trim() : ''; });
        const tapAt = async (box) => { await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); await page.waitForTimeout(120); };
        const hideTip = () => page.evaluate(() => { const t = document.getElementById('tip'); if (t) t.hidden = true; });

        // (a) the goal line between fights.
        const goal = await page.evaluate(() => { const n = document.getElementById('next'); const r = n.getBoundingClientRect(); return { text: n.textContent, tip: n.getAttribute('data-tip'), box: { x: r.x, y: r.y, width: r.width, height: r.height } }; });
        if (run.halls && /door|boss/i.test(goal.text)) {
          await tapAt(goal.box);
          const t = await tipText();
          check(!!t && t === goal.tip, `(a) goal line "${goal.text}" answers a tap: "${t}"`);
          await hideTip();
        } else console.log(`     (a) goal line now "${goal.text}" (no door or boss words: skipped)`);

        // (b) every buff chip, with the run held still so no chip changes under the finger.
        const chips = await page.evaluate(() => {
          const s = window.__ember.scene(), w = s.world, p = w.player;
          Object.assign(p, { shieldT: 999, hasteT: 999, ward: 120, brilliance: 7, kbT: 999, gwT: 999, relayT: 999 });
          w.loadout.mythics.push('bankedHeart', 'giantsBane');
          w.invulnerable = true;
          return true;
        });
        await page.waitForTimeout(400);
        await page.evaluate(() => window.__ember.scene().scene.pause());
        await page.waitForTimeout(200);
        const list = await page.evaluate(() => [...document.querySelectorAll('#buffs .buff')].map((c) => { const r = c.getBoundingClientRect(); return { text: c.textContent, tip: c.getAttribute('data-tip'), more: c.classList.contains('more'), box: { x: r.x, y: r.y, width: r.width, height: r.height } }; }));
        check(chips && list.length >= 2, `(b) ${list.length} chips on screen: ${list.map((c) => c.text).join(' | ')}`);
        for (const c of list) {
          const hit = await page.evaluate((b) => { const e = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return e ? `${e.tagName}#${e.id}.${e.className}` : ''; }, c.box);
          if (process.env.DEBUG) console.log('     hit', c.text, hit, JSON.stringify(c.box));
          await tapAt(c.box);
          const t = await tipText();
          const lines = c.more ? await page.evaluate(() => (document.getElementById('tip')?.innerHTML.match(/<br>/g) || []).length) : 1;
          check(t.length > 12 && (c.more ? lines === parseInt(c.text.slice(1), 10) : t === c.tip), `(b) "${c.text}" -> ${c.more ? `${lines} lines: ` : ''}"${t.slice(0, 110)}${t.length > 110 ? '...' : ''}"`);
          await hideTip();
        }
        if (W <= 360) check(list.some((c) => c.more), '(b) the narrow phone folds chips into "+N" (tapped above)');
        // (e) the gear chips stand before the set procs, so a proc folds first.
        const order = list.map((c) => c.text);
        const gearAt = order.indexOf('Banked Heart'), setAt = order.findIndex((t) => /Kilnstopper|Glarewarden|Relayer/.test(t));
        check(gearAt < 0 ? order.some((t) => /^\+\d/.test(t)) && setAt < 0 : setAt < 0 || gearAt < setAt, `(e) gear chip before set procs: ${order.join(' | ')}`);

        // (c) the Omen chip lists each Omen.
        const om = await page.evaluate(() => { const b = document.querySelector('#omenChips:not([hidden]) button'); if (!b) return null; const r = b.getBoundingClientRect(); return { n: b.querySelectorAll('[data-omen]').length, box: { x: r.x, y: r.y, width: r.width, height: r.height } }; });
        if (om) {
          await tapAt(om.box);
          const t = await page.evaluate(() => document.getElementById('tip')?.innerHTML ?? '');
          const lines = (t.match(/<b>(?!This delve)/g) || []).length;
          check(lines === om.n, `(c) the Omen chip lists ${lines} of ${om.n} Omens`);
          await hideTip();
        } else console.log('     (c) no Omens on this delve');

        // (d) the foe frame's Warded.
        await page.evaluate(() => { const s = window.__ember.scene(); s.scene.resume(); s.autopilot = true; s.autoPick = true; });
        // Halls rooms wake their foes as you walk in: autopilot on until some are up (god mode, so no loss).
        await page.waitForFunction(() => window.__ember.scene().world.enemies.some((e) => e.alive && e.def.rank !== 'boss'), null, { timeout: 60000, polling: 250 }).catch(() => {});
        const ward = await page.evaluate(() => {
          const s = window.__ember.scene(), w = s.world, p = w.player;
          let best = -1, bd = 1e12;
          // The frame shows the nearest elite (or rare, or objective) within 700: bring one near and ward it.
          w.enemies.forEach((e, i) => { if (e.alive && e.def.rank !== 'boss' && e.def.rank !== 'normal') { const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2; if (d < bd) { bd = d; best = i; } } });
          if (best < 0) {
            // No elite on this map yet: the nearest foe stands in for one (its own copy of its def, as an elite).
            w.enemies.forEach((e, i) => { if (e.alive && e.def.rank !== 'boss') { const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2; if (d < bd) { bd = d; best = i; } } });
            if (best < 0) return false;
            w.enemies[best].def = { ...w.enemies[best].def, rank: 'elite' };
          }
          const e = w.enemies[best];
          if (bd > 600 ** 2) { e.x = p.x + 150; e.y = p.y; }
          // Every foe up gets a ward (the frame may pick a caster or a rare over this one), big enough to last the tap.
          for (const f of w.enemies) if (f.alive && f.def.rank !== 'boss') { f.ward = f.maxHp * 50; f.named = -1; }
          return true;
        });
        await page.waitForTimeout(500);
        if (process.env.DEBUG) console.log('     dbg', JSON.stringify(await page.evaluate(() => { const s = window.__ember.scene(), w = s.world, p = w.player; return { paused: s.scene.isPaused(), state: w.state, n: w.enemies.filter((e) => e.alive).length, near: w.enemies.filter((e) => e.alive && e.ward > 0).map((e) => [e.kind, e.def.rank, Math.round(Math.hypot(e.x - p.x, e.y - p.y))]), boss: w.bossIndex, hidden: document.getElementById('target').hidden }; })));
        // While a line speaks over the frame, its own words are hidden (#target.said): wait for them to come back.
        await page.waitForFunction(() => { const e = document.getElementById('tPhase'); return !document.getElementById('target').hidden && getComputedStyle(e).visibility === 'visible' && /shield|Warded/.test(e.textContent); }, null, { timeout: 20000, polling: 100 }).catch(() => {});
        const fr = await page.evaluate(() => { const t = document.getElementById('target'); const e = document.getElementById('tPhase'); if (t.hidden) return null; const r = e.getBoundingClientRect(); return { text: e.textContent, tip: e.getAttribute('data-tip'), box: { x: r.x, y: r.y, width: r.width, height: r.height } }; });
        if (ward && fr && /Break its shield|Warded/.test(fr.text)) {
          await page.evaluate(() => window.__ember.scene().scene.pause());
          await page.waitForTimeout(400); // the frame steps down as a room's banner comes: measure it once it stands still
          fr.box = await page.evaluate(() => { const r = document.getElementById('tPhase').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
          await tapAt(fr.box);
          const t = await tipText();
          check(!!t && t === fr.tip, `(d) foe frame "${fr.text}" answers a tap: "${t}"`);
          await hideTip();
        } else check(false, `(d) no foe frame with "Break its shield" or "Warded" (${fr ? `"${fr.text}"` : 'frame hidden'})`);

        // The Blueprint tag on a draft card, once per size (Kiln): a tap shows its line and picks nothing.
        if (place === 'kiln') {
          const bp = await page.evaluate(() => {
            const s = window.__ember.scene(); const w = s.world; s.scene.pause();
            const ui = s.hud;
            return !!ui;
          });
          const r = await page.evaluate(() => {
            const s = window.__ember.scene(), w = s.world, ui = s.hud;
            if (!ui) return null;
            const was = ui.bpMark;
            ui.bpMark = () => 'Blueprint';
            w.player.pendingLevels = Math.max(1, w.player.pendingLevels);
            w.choices = w.choices.length ? w.choices : w['rollDraft']();
            w.state = 'draft';
            ui.draftShownFor = -1;
            ui.showDraft(w);
            ui.bpMark = was;
            return document.querySelector('#cards .bpm') ? {} : { none: true };
          });
          await page.waitForTimeout(800); // the cards slide in (batch 16 step 5g)
          if (r && !r.none) Object.assign(r, await page.evaluate(() => {
            const m = document.querySelector('#cards .bpm'); const b = m.getBoundingClientRect();
            return { box: { x: b.x, y: b.y, width: b.width, height: b.height }, tip: m.getAttribute('data-tip') };
          }));
          if (r && !r.none && bp) {
            let picked = false;
            await page.exposeFunction('__picked5l', () => { picked = true; });
            await page.evaluate(() => { const ui = window.__ember.scene().hud; const h = ui.handlers; ui.handlers = { ...h, onPick: () => window.__picked5l() }; });
            // Batch 16 step 5zk (veteran, 5zf panel: 4 of 4 taps on a Blueprint card did nothing): a tap on the tag picks
            // the card like a tap anywhere on it; a hold says what the tag is (tips.ts) and picks nothing.
            const hold = await page.evaluate(async () => {
              const m = document.querySelector('#cards .bpm'); const b = m.getBoundingClientRect();
              const o = { bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true, clientX: b.x + b.width / 2, clientY: b.y + b.height / 2 };
              m.dispatchEvent(new PointerEvent('pointerdown', o));
              await new Promise((res) => setTimeout(res, 600));
              m.dispatchEvent(new PointerEvent('pointerup', o));
              const t = document.getElementById('tip');
              return t && !t.hidden ? t.textContent.trim() : '';
            });
            check(!!hold && hold === r.tip && !picked, `(f) a hold on the BLUEPRINT tag says what it is ("${hold}") and picks no card (picked ${picked})`);
            await hideTip();
            await page.waitForTimeout(1300); // tips.ts swallows the click that ends a hold (1.2 s); a real hold ends in one
            await tapAt(r.box);
            await page.waitForTimeout(200);
            check(picked, `(f) a tap on the BLUEPRINT tag picks its card (picked ${picked})`);
          } else check(false, `(f) could not stub a draft with a Blueprint tag (${JSON.stringify(r)})`);
        }
        check(!errs.length, `no page errors ${errs.length ? JSON.stringify(errs.slice(0, 3)) : ''}`);
        await ctx.close();
      }
    }
  } finally { await browser.close(); srv.close(); }
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
