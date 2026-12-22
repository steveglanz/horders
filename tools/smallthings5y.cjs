// Batch 16 step 5y (roadmap.md; panel 5t, 20 Dec 2026): the panel's small things, shot and checked on phones.
//   fork    2D 430x932, Kiln t15 (hour-10 save): while the room before the fork is in its fight, both door signs stand
//           (min-maxer: "two unlabelled brown arches on the right wall; I could not tell which was hard"), and the big
//           "Two doors" line waits for a quiet room
//   tip     320x568: a first-time tip in the lower-left corner is see-through, so the floor under it shows (small phone:
//           "the tutorial tip box sits on top of the lower-left play area during a fight")
//   plates  320x568: each town plate answers a tap over at least 44 px of height (small phone measured the 30 px box)
//   bots    the Long Hall's bot seats (Host a party, Fill Ashvents t9) read like a player's seat: the class, then "Bot · <role>" (co-op duo, survivors
//           fan: "Bot Bulwark" read as a placeholder)
//   end     a won Fill Ashvents t9 (panel casual save) with an "Equip upgrade": after Main menu the Forge plate says
//           "Equip" (casual: "the Equip upgrade vanished"; the plate said "New"), and a Weekly Cache line names the
//           Notice Board (co-op duo: "pick yours in Wick" had no button), whose plate says "pick N"
// Fails on a page error or a check below. Usage: npx vite build && node tools/smallthings5y.cjs <outDir> [kinds,...]
//   (DIST=dist; HERO=tools/heroes/hero-h10-keys.json; SEED for end, default 4)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/smallthings5y');
const only = (process.argv[3] || 'fork,tip,plates,bots,end').split(',');
fs.mkdirSync(out, { recursive: true });
const rich = fs.readFileSync(path.resolve(process.env.HERO || 'tools/heroes/hero-h10-keys.json'), 'utf8');
const poor = fs.readFileSync(path.resolve('tools/heroes/hero-t4.json'), 'utf8');
const CASUAL = '/mnt/project-files/horders/playtesters/reports/2026-12-19-batch16/heroes/casual-bulwark-l10.json';
const casual = fs.existsSync(CASUAL) ? fs.readFileSync(CASUAL, 'utf8') : rich;
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const P320 = { width: 320, height: 568 }, P430 = { width: 430, height: 932 };

(async () => {
  const b = await chromium.launch();
  const open = async (hero, viewport, seed = 7) => {
    const ctx = await b.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    await ctx.addInitScript((s) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.clear(); localStorage.setItem('horders.hero.v1', s); sessionStorage.setItem('seeded', '1');
    }, hero);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=${seed}&hd2d=0&god=1`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(800);
    return { ctx, page, errs };
  };
  const run = async (page, place, tier, bots = false) => {
    await page.evaluate(([pl, t, fb]) => { const hb = window.__ember.hub(); hb.dungeon = pl; hb.tier = t; hb.fillBots = fb; hb.render(); document.getElementById('startBtn').click(); }, [place, tier, bots]);
    await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running' && window.__ember.scene().world.tick > 20, null, { timeout: 120000 });
  };
  const done = async (tag, ctx, errs) => { ok(!errs.length, `${tag}: no page errors ${errs.slice(0, 2).join(' | ')}`); await ctx.close(); };

  if (only.includes('fork')) {
    const { ctx, page, errs } = await open(rich, P430);
    await run(page, 'kiln', 15);
    // Autopilot until the room right before the fork wakes (its fight), then look at the signs a few times.
    const hit = await page.waitForFunction(() => {
      const sc = window.__ember.scene(); const w = sc.world; const m = w.halls;
      sc.autopilot = true; sc.autoPick = true; sc.warp = 2;
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      const doors = m.packs.filter((p) => p.fork);
      const before = m.corridors.filter((c) => doors.some((d) => d.room === c.b)).map((c) => c.a);
      const fight = m.packs.find((p) => p.state === 'awake' && before.includes(p.room));
      if (doors.some((d) => d.state !== 'asleep')) return 'past';
      if (!fight) return false;
      sc.warp = 1;
      return 'fight';
    }, null, { timeout: 200000, polling: 200 }).then((h) => h.jsonValue());
    ok(hit === 'fight', `fork: reached the fight in the room before the fork (${hit})`);
    await page.waitForTimeout(400);
    const looks = [];
    for (let i = 0; i < 4; i++) {
      looks.push(await page.evaluate(() => {
        const sc = window.__ember.scene(); const w = sc.world;
        const pop = document.getElementById('ipop');
        return {
          awake: w.halls.packs.some((p) => p.state === 'awake'),
          signs: sc.gateTexts.map((t) => (t.visible && t.alpha > 0 ? t.text.replace('\n', ' / ') : '')),
          pop: !!pop && !pop.hidden && /Two doors/.test(pop.textContent ?? ''),
        };
      }));
      if (i === 0) await page.screenshot({ path: path.join(out, 'fork-fight-430.png') });
      await page.waitForTimeout(700);
    }
    const inFight = looks.filter((l) => l.awake);
    ok(inFight.length > 0 && inFight.every((l) => /^Hard door/.test(l.signs[0]) && /^Easy door/.test(l.signs[1])), `fork: both door signs stand during the fight (${inFight.map((l) => l.signs.join(' | ')).join(' ; ')})`);
    ok(inFight.every((l) => !l.pop), 'fork: the "Two doors" line does not pop over the fight');
    await done('fork', ctx, errs);
  }

  if (only.includes('tip')) {
    const { ctx, page, errs } = await open(poor, P320);
    await run(page, 'kiln', 3);
    const t = await page.evaluate(() => {
      const sc = window.__ember.scene();
      sc.scene.pause();
      sc.hud.coach.show('tip', 'Heat is fuel for your skills: more is better. The number is how much you have, up to 100. From 80, your fire hits twice as hard.');
      const el = document.getElementById('coach'); const sp = el.querySelector('span');
      const r = sp.getBoundingClientRect(); const cs = getComputedStyle(sp);
      const a = /rgba?\(([^)]+)\)/.exec(cs.backgroundColor)?.[1].split(',').map(Number) ?? [];
      return { w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left), bottom: Math.round(r.bottom), alpha: a.length > 3 ? a[3] : 1, font: cs.fontSize };
    });
    await page.screenshot({ path: path.join(out, 'tip-320.png') });
    ok(t.alpha <= 0.65, `tip 320: the corner tip is see-through (background alpha ${t.alpha}, ${t.w}x${t.h} at x ${t.left}, font ${t.font})`);
    await done('tip', ctx, errs);
  }

  if (only.includes('plates')) {
    const { ctx, page, errs } = await open(rich, P320);
    const plates = await page.evaluate(() => {
      window.__ember.hub().go('town');
      return [...document.querySelectorAll('#townPlates .town-plate')].map((p) => {
        const r = p.getBoundingClientRect(); const x = r.left + r.width / 2;
        let top = r.top, bot = r.bottom;
        while (top > 0 && p.contains(document.elementFromPoint(x, top - 1))) top--;
        while (bot < innerHeight && p.contains(document.elementFromPoint(x, bot + 1))) bot++;
        return { name: p.querySelector('.tn')?.firstChild?.textContent ?? p.textContent, box: Math.round(r.height), tap: Math.round(bot - top) };
      });
    });
    await page.screenshot({ path: path.join(out, 'plates-320.png') });
    ok(plates.length >= 5 && plates.every((p) => p.tap >= 44), `plates 320: every plate answers taps over >= 44 px (${plates.map((p) => `${p.name} box ${p.box} tap ${p.tap}`).join(', ')})`);
    await done('plates', ctx, errs);
  }

  if (only.includes('bots')) {
    const { ctx, page, errs } = await open(rich, P430);
    const seats = await page.evaluate(async () => { const hb = window.__ember.hub(); hb.dungeon = 'ashvents'; hb.tier = 9; hb.go('group'); hb.render(); document.getElementById('hostBtn').click(); await new Promise((r) => setTimeout(r, 600)); return [...document.querySelectorAll('#openSeats .seat.bot')].map((s) => s.textContent.trim()); });
    await page.screenshot({ path: path.join(out, 'bots-430.png') });
    ok(seats.length > 0 && seats.every((s) => !/^Bot /.test(s) && /Bot · /.test(s)), `bots: seats read "<class> Bot · <role>" (${seats.join(' | ')})`);
    await done('bots', ctx, errs);
  }

  if (only.includes('end')) {
    const { ctx, page, errs } = await open(casual, P430, Number(process.env.SEED || 4));
    await run(page, 'ashvents', 9, true);
    await page.waitForFunction(() => {
      const s = window.__ember.scene(); const w = s?.world; if (!w) return false;
      s.autopilot = true; s.autoPick = true; s.warp = 10;
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      return !document.querySelector('#end').hidden;
    }, null, { timeout: 600000, polling: 250 });
    await page.waitForTimeout(2000);
    const end = await page.evaluate(() => ({
      title: document.querySelector('#endTitle').textContent,
      text: document.querySelector('#end').innerText,
      equip: [...document.querySelectorAll('#end button')].some((x) => x.offsetParent && /^Equip/.test(x.textContent.trim())),
    }));
    await page.screenshot({ path: path.join(out, 'end-430.png') });
    ok(end.title === 'Victory' && end.equip, `end: a win with an Equip button (${end.title}, equip ${end.equip})`);
    const cache = /Weekly Cache/.test(end.text);
    if (cache) ok(/Weekly Cache pick: Notice Board/.test(end.text), 'end: the Weekly Cache line names the Notice Board');
    await page.evaluate(() => [...document.querySelectorAll('#end button')].find((x) => /Main menu/.test(x.textContent)).click());
    await page.waitForTimeout(1500);
    const plates = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#townPlates .town-plate[data-b]')].map((p) => [p.dataset.b, { tag: p.querySelector('.tb')?.textContent ?? '', does: p.querySelector('small')?.textContent ?? '' }])));
    await page.screenshot({ path: path.join(out, 'hub-after-430.png') });
    ok(plates.forge?.tag === 'Equip', `end: after Main menu the Forge plate says Equip (${JSON.stringify(plates.forge)})`);
    if (cache) ok(/^pick \d/.test(plates.board?.tag ?? ''), `end: the Notice Board plate says pick N (${JSON.stringify(plates.board)})`);
    else console.log('note: this seed opened no Weekly Cache pick');
    await done('end', ctx, errs);
  }

  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
