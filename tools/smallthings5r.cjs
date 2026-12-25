// Batch 16 step 5r (roadmap.md; panel 5o, 20 Dec 2026): the panel's small things, shot and checked on phones.
//   forge   Bags on a phone: the Forge line sits above the bag grid, its cost apart from the iLvl with the ember coin
//           (min-maxer: "Refire your chest to iLvl 48197" under 580 bag tiles)
//   banner  320x568 Large text: a banner whose sentence wraps puts its title above, not beside it (small phone:
//           "Foe trick: Warded | Save a big hit for the shield." read as two broken pieces)
//   draft   320x568 Large text: the first draft after the opening has its caps line plus one plain line (not three
//           lines of caps) and the third card ends on screen (small phone: header 3 lines, card 3 needs a scroll)
//   end     320x568 Large text: a won run with 5 loot pieces and the iLvl line shows all 5 above the buttons (4 of 5)
//   quick   Quick join's wait line counts the seconds and says what happens if no party turns up (co-op duo: grey ~10 s)
//   healer  a bot-filled party: an ally under 35% health has a red "Low" row, "Heal!" when you're the healer; a fall
//           flashes the row (co-op duo as the Lumen: "Cutwick down, noticed after")
//   ward    2D: a warded Clinker under three bots' hits is never drawn solid white (casual: white silhouette at 100%)
//   omen    the Door guard line's tip opens under the chip row, so the Omens strip stays whole (veteran: one icon)
//   band    2D 430x932 and 320x568 in a bot party: a fight banner over the action bar never sits on your hero (survivors fan: hero under the tip)
// Fails on a page error or a check below. Usage: npx vite build && node tools/smallthings5r.cjs <outDir> [kinds,...]
//   (DIST=dist; HERO=tools/heroes/hero-h10-keys.json; POOR=tools/heroes/hero-t4.json)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/smallthings5r');
const only = (process.argv[3] || 'forge,banner,draft,end,quick,healer,ward,omen,band').split(',');
fs.mkdirSync(out, { recursive: true });
const rich = fs.readFileSync(path.resolve(process.env.HERO || 'tools/heroes/hero-h10-keys.json'), 'utf8');
const poor = fs.readFileSync(path.resolve(process.env.POOR || 'tools/heroes/hero-t4.json'), 'utf8');
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const CASUAL = '/mnt/project-files/horders/playtesters/reports/2026-12-19-batch16/heroes/casual-bulwark-l10.json';
const casual = fs.existsSync(CASUAL) ? fs.readFileSync(CASUAL, 'utf8') : poor;
const P320 = { width: 320, height: 568 }, P390 = { width: 390, height: 844 }, P430 = { width: 430, height: 932 };

(async () => {
  const b = await chromium.launch();
  const open = async (hero, viewport, { query = '', text = 'normal' } = {}) => {
    const ctx = await b.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    await ctx.addInitScript(([s, t]) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.clear(); localStorage.setItem('horders.hero.v1', s); sessionStorage.setItem('seeded', '1');
      localStorage.setItem('horders.display.v1', JSON.stringify({ text: t }));
    }, [hero, text]);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=0&god=1${query}`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(800);
    return { ctx, page, errs };
  };
  const run = async (page, place, tier, bots = false) => {
    await page.evaluate(([pl, t, fb]) => { const hb = window.__ember.hub(); hb.dungeon = pl; hb.tier = t; hb.fillBots = fb; hb.render(); document.getElementById('startBtn').click(); }, [place, tier, bots]);
    await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running' && window.__ember.scene().world.tick > 20, null, { timeout: 120000 });
  };
  const done = async (tag, ctx, errs) => { ok(!errs.length, `${tag}: no page errors ${errs.slice(0, 2).join(' | ')}`); await ctx.close(); };

  if (only.includes('forge')) {
    for (const vp of [P390, P320]) {
      const { ctx, page, errs } = await open(rich, vp);
      const f = await page.evaluate(() => {
        window.__ember.hub().openBag();
        const heads = [...document.querySelectorAll('#bagList .sec-h span:first-child')].map((e) => e.textContent);
        const go = document.querySelector('#bagList [data-fgo]');
        const name = go?.firstChild?.textContent ?? '', cost = go?.querySelector('.cost');
        const gap = go && cost ? (() => { const rg = document.createRange(); rg.selectNodeContents(go.firstChild); return Math.round(cost.getBoundingClientRect().left - rg.getBoundingClientRect().right); })() : -1;
        // Since batch 17 step 6b the price stands on its own line under the words when they fill the button.
        const under = !!go && !!cost && (() => { const rg = document.createRange(); rg.selectNodeContents(go.firstChild); return cost.getBoundingClientRect().top >= rg.getBoundingClientRect().bottom - 2; })();
        const plate = document.querySelector('#bagList .fg-plate')?.getBoundingClientRect().top ?? 1e9, bagTop = [...document.querySelectorAll('#bagList .sec-h')].find((e) => /^Bag/.test(e.textContent))?.getBoundingClientRect().top ?? -1;
        return { above: plate < bagTop, heads, name, cost: cost?.textContent ?? '', coin: !!cost?.querySelector('.coin, .pix'), gap, under };
      });
      const tg = `forge ${vp.width}`;
      await page.screenshot({ path: path.join(out, `forge-${vp.width}.png`) });
      ok(f.above, `${tg}: Forge line above the bag grid (${f.heads.join(' / ')})`);
      ok(/to iLvl \d+$/.test(f.name) && /^\d+$/.test(f.cost) && f.coin && (f.gap >= 8 || f.under), `${tg}: "${f.name}" then the coin and ${f.cost}, ${f.gap} px apart`);
      await done(tg, ctx, errs);
    }
  }

  if (only.includes('banner')) {
    const { ctx, page, errs } = await open(poor, P320, { text: 'large' });
    await run(page, 'kiln', 3);
    for (const [title, sub] of [['Foe trick: Warded', 'Save a big hit for the shield.'], ['Cracking version', 'Quench her Snuff first.'], ['The Jar and the Snuffers', 'Jar into your light.']]) {
      const r = await page.evaluate(([t, s]) => {
        window.__ember.scene().hud.banner(t, s);
        const bt = document.getElementById('bannerTitle').getBoundingClientRect(), bs = document.getElementById('bannerSub').getBoundingClientRect();
        const lines = Math.round(bs.height / parseFloat(getComputedStyle(document.getElementById('bannerSub')).lineHeight || '16'));
        return { cls: document.getElementById('banner').className, beside: bs.top < bt.bottom - 2, lines };
      }, [title, sub]);
      await page.evaluate(() => window.__ember.scene().scene.pause());
      await page.waitForTimeout(450);
      await page.screenshot({ path: path.join(out, `banner-${title.replace(/\W+/g, '').toLowerCase()}.png`) });
      await page.evaluate(() => window.__ember.scene().scene.resume());
      ok(!r.beside || r.lines <= 1, `banner 320 "${title}": ${r.beside ? 'one line beside its title' : 'title above its sentence'} ${JSON.stringify(r)}`);
    }
    await done('banner', ctx, errs);
  }

  if (only.includes('draft')) {
    const { ctx, page, errs } = await open(poor, P320, { text: 'large' });
    await run(page, 'kiln', 3);
    await page.waitForTimeout(800);
    await page.evaluate(() => {
      const h = window.__ember.hero(); h.tipsSeen = (h.tipsSeen ?? []).filter((k) => k !== 'runLevel' && k !== 'sparkWord');
      const w = window.__ember.scene().world, p = w.player; w.gainXp(((p.xpToNext - p.xp) * 1.01) / (w.loadout.xpMult || 1));
    });
    const d = await page.waitForFunction(() => {
      const dr = document.getElementById('draft'); const cards = document.querySelectorAll('#cards .card');
      if (dr.hidden || cards.length < 3) return null;
      const lv = document.getElementById('draftLevel'), lh = parseFloat(getComputedStyle(lv).lineHeight) || 16;
      return { text: lv.innerText, lines: Math.round(lv.getBoundingClientRect().height / lh), card3: Math.round(cards[2].getBoundingClientRect().bottom), vh: innerHeight, scroll: dr.scrollHeight - dr.clientHeight };
    }, null, { timeout: 30000 }).then((h) => h.jsonValue(), () => null);
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(out, 'draft-320.png') });
    ok(!!d && /starts over/.test(d.text) && d.lines <= 2, `draft 320: header ${d ? `${d.lines} lines "${d.text.replace(/\n/g, ' / ')}"` : 'never opened'}`);
    ok(!!d && d.card3 <= d.vh, `draft 320: card 3 ends on screen ${JSON.stringify(d)}`);
    await done('draft', ctx, errs);
  }

  if (only.includes('end')) {
    const { ctx, page, errs } = await open(poor, P320, { text: 'large' });
    await run(page, 'coldmarrow', 4);
    const r = await page.evaluate(async () => {
      const sc = window.__ember.scene(); const w = sc.world; const hero = window.__ember.hero();
      hero.tipsSeen = (hero.tipsSeen ?? []).filter((k) => k !== 'ilvl');
      w.victory = true; w.state = 'ended'; w.time = 88;
      // Five spare pieces, as the panel's run (none of them worn).
      const worn = new Set(Object.values(hero.equipped));
      const items = hero.inventory.filter((it) => worn.has(it.id)).slice(-5).map((it, k) => ({ ...it, id: `${it.id}-5r${k}` }));
      sc.scene.pause();
      sc.hud.showEnd(w, { heroXp: 40, items, levelsGained: 1, carriedEmbers: 12 }, hero);
      document.getElementById('end').scrollTo(0, 0);
      await new Promise((res) => setTimeout(res, 1600));
      const foot = document.querySelector('#end .end-foot').getBoundingClientRect();
      const rows = [...document.querySelectorAll('#rewards .item')].filter((e) => e.getClientRects().length);
      return { items: items.length, rows: rows.length, seen: rows.filter((e) => e.getBoundingClientRect().bottom <= foot.top + 1).length, h: rows.map((e) => Math.round(e.getBoundingClientRect().height)), ilvl: !!document.querySelector('#rewards .firstSight'), deeper: !document.getElementById('endDeeper').hidden };
    });
    await page.screenshot({ path: path.join(out, 'end-320.png') });
    ok(r.rows === 5 && r.seen === 5, `end 320: ${r.seen} of ${r.rows} loot lines above the buttons ${JSON.stringify(r)}`);
    await done('end', ctx, errs);
  }

  if (only.includes('quick')) {
    const { ctx, page, errs } = await open(poor, P390);
    await page.evaluate(() => document.getElementById('quickBtn')?.click());
    const lines = [];
    for (const t of [200, 1300, 2300]) { await page.waitForTimeout(t - (lines.length ? [200, 1300, 2300][lines.length - 1] : 0)); lines.push(await page.evaluate(() => document.querySelector('#coop .cnote')?.textContent ?? '')); }
    console.log(`     quick join lines: ${JSON.stringify(lines)}`);
    ok(/host one/.test(lines[0]) && lines.slice(1).some((l) => /\d s\b/.test(l) || /unreachable|open/.test(l)), 'quick: the wait line counts and says what comes next');
    await done('quick', ctx, errs);
  }

  if (only.includes('healer')) {
    // The casual's Bulwark save, and the same save as a Lumen (the healer).
    for (const [cls, want] of [['bulwark', 'Low'], ['lumen', 'Heal!']]) {
      const { ctx, page, errs } = await open(JSON.stringify({ ...JSON.parse(casual), cls }), P390);
      await run(page, 'ashvents', 9, true);
      const r = await page.evaluate(async () => {
        const w = window.__ember.scene().world;
        const j = w.heroes.findIndex((_, k) => k !== w.acting);
        const q = w.heroData(j).player; q.hp = q.maxHp * 0.2;
        await new Promise((res) => setTimeout(res, 400));
        const el = document.querySelector(`#party .pf[data-h="${j}"]`);
        const res = { me: w.heroes[w.acting].cls, low: el.classList.contains('low'), mark: el.querySelector('.pfd').textContent };
        q.hp = q.maxHp; await new Promise((r2) => setTimeout(r2, 400));
        res.cleared = !el.classList.contains('low');
        q.hp = 0; await new Promise((r2) => setTimeout(r2, 150));
        res.fell = el.classList.contains('fell');
        return res;
      });
      await page.screenshot({ path: path.join(out, `healer-${cls}.png`) });
      ok(r.me === cls && r.low && r.mark === want && r.cleared && r.fell, `healer (${cls}): an ally at 20% reads "${r.mark}" (want "${want}"), clears at full, flashes on a fall ${JSON.stringify(r)}`);
      await done(`healer ${cls}`, ctx, errs);
    }
  }

  if (only.includes('ward')) {
    const { ctx, page, errs } = await open(casual, P430);
    await run(page, 'ashvents', 9, true);
    let white = 0, n = 0;
    for (let k = 0; k < 60; k++) {
      await page.waitForTimeout(100);
      const r = await page.evaluate(() => {
        const s = window.__ember.scene(), w = s.world;
        let first = null;
        w.enemies.forEach((e) => { if (e.alive && e.kind === 'clinker') { e.ward = 1e6; e.hp = e.maxHp; first ??= e; } });
        if (first && !window.__tp) { window.__tp = 1; w.player.x = first.x + 60; w.player.y = first.y + 60; }
        let wh = 0, c = 0;
        for (const spr of s.enemySprites) if (spr.visible && spr.texture.key === 'clinker') { c++; if (spr.isTinted && spr.tintMode === 1 && spr.tintTopLeft === 0xffffff) wh++; }
        return { wh, c };
      });
      white += r.wh; n += r.c;
      if (k === 30) await page.screenshot({ path: path.join(out, 'ward-2d.png') });
    }
    ok(n > 10 && white === 0, `ward: warded Clinkers drawn solid white in ${white} of ${n} samples`);
    await done('ward', ctx, errs);
  }

  if (only.includes('omen')) {
    for (const vp of [P430, P320]) {
      const { ctx, page, errs } = await open(rich, vp);
      await run(page, 'kiln', 15);
      await page.waitForTimeout(2000);
      const bx = await page.evaluate(() => { const r = document.getElementById('next').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, t: document.getElementById('next').textContent }; });
      await page.touchscreen.tap(bx.x, bx.y);
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => {
        const tip = document.getElementById('tip'), tr = tip && !tip.hidden ? tip.getBoundingClientRect() : null;
        const chips = [...document.querySelectorAll('#omenChips > *, #buffs > *')].filter((e) => e.getClientRects().length);
        const hit = (a, c) => Math.min(a.right, c.right) - Math.max(a.left, c.left) > 1 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 1;
        return { tip: !!tr, covered: tr ? chips.filter((e) => hit(e.getBoundingClientRect(), tr)).length : -1, chips: chips.length };
      });
      await page.screenshot({ path: path.join(out, `omen-${vp.width}.png`) });
      ok(/Door guard/.test(bx.t) && r.tip && r.covered === 0, `omen ${vp.width}: "${bx.t}" tip covers ${r.covered} of ${r.chips} chips`);
      await done(`omen ${vp.width}`, ctx, errs);
    }
  }

  if (only.includes('band')) {
    // In a party the phone banner sits just over the action bar (index.html "#hud:has(#party) ~ #banner"), as in the
    // panel's bot-filled Ashvents run.
    for (const vp of [P430, P320]) {
    const { ctx, page, errs } = await open(casual, vp);
    await run(page, 'ashvents', 9, true);
    const r = await page.evaluate(async () => {
      const s = window.__ember.scene(), w = s.world;
      const worst = { gap: 1e9 };
      for (let k = 0; k < 4; k++) {
        s.hud.banner('Chimney Pots', 'Chimney Pots keep their distance and lob fire where you stand. Keep moving and run them down.');
        // A corridor's lead holding the camera above the hero (the hero drawn low, toward the banner), as walking up a
        // long corridor's far end does; k = 0 and 2 leave it be.
        const hold = k % 2 ? setInterval(() => { if (s.halls) s.halls.leadY = -(k === 1 ? 160 : 260); }, 10) : 0;
        await new Promise((res) => setTimeout(res, 1500));
        clearInterval(hold);
        const bn = document.getElementById('banner').getBoundingClientRect();
        const cam = s.cameras.main, rect = s.game.canvas.getBoundingClientRect(), zc = cam.zoom * (rect.width / s.game.canvas.width);
        const hy = rect.top + (w.player.y - cam.worldView.y) * zc;
        // The hero's feet to the banner's top (the figure stands ~70 px tall over its feet).
        const gap = Math.round(bn.top - hy);
        if (gap < worst.gap) Object.assign(worst, { gap, hy: Math.round(hy), bannerTop: Math.round(bn.top), bannerBottom: Math.round(bn.bottom) });
      }
      return worst;
    });
    await page.screenshot({ path: path.join(out, `band-${vp.width}.png`) });
    ok(r.bannerTop > vp.height / 2 ? r.gap >= 12 : r.hy - 70 > r.bannerBottom || r.hy < r.bannerTop, `band ${vp.width}: the hero clear of the fight banner ${JSON.stringify(r)}`);
    await done(`band ${vp.width}`, ctx, errs);
    }
  }

  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
