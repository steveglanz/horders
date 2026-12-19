// Batch 15 step 13f (19 Dec 2026): the panel's small things, each checked on a phone in the 2D look (this container
// draws no 3D). Prints ok/FAIL per check and saves a shot of each; exits 1 on a FAIL.
//   banner   320x568: a room line too long for one line wraps whole, no "…" (small phone B2)
//   party    320/390/430: a pack's intro line in a 4-hero Fill with bots start stays off the party frames (co-op duo)
//            and a heal landing on an ally flashes their row with the amount (co-op duo)
//   feather  a loss after the Phoenix Feather: no banner left on the end screen or the hub (small phone B1)
//   tip      390/430: a fight tip with no button to point at (the Heat word line, delve 2) sits above the action bar,
//            off Roll and the ability tiles (new player)
//   heat     the HEAT label keeps a dark edge over a bright floor (kid B4: 3D wall pillars behind it); shot + style read
//   endwin   320x568: a win with the Deeper Door card, first view: the button row covers no Hero XP row (small phone B3)
// Usage: npx vite build && node tools/smallthings13f.cjs <outDir> [banner,party,feather,tip,heat,endwin]
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = path.resolve(process.argv[2] || 'tools/shots/smallthings13f'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve('dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.png') ? 'image/png' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
let bad = 0;
const only = new Set((process.argv[3] || 'banner,party,feather,tip,heat,endwin').split(','));
const check = (what, ok, note) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${note ? ' ' + note : ''}`); if (!ok) bad++; };
const rect = (sel) => { const e = document.querySelector(sel); if (!e || e.hidden || !e.offsetParent && getComputedStyle(e).position !== 'fixed') return null; const r = e.getBoundingClientRect(); return r.width && r.height ? { l: r.left, r: r.right, t: r.top, b: r.bottom } : null; };
const hit = (a, c) => !!a && !!c && a.l < c.r - 0.5 && c.l < a.r - 0.5 && a.t < c.b - 0.5 && c.t < a.b - 0.5;

(async () => {
  const b = await chromium.launch();
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const open = async (W, H, seed = 5) => {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`${base}?seed=${seed}&god=1&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hero); await page.waitForTimeout(500);
    // A seasoned hero (past the opening, every place open), as nametagshots.cjs.
    await page.evaluate(() => {
      const h = window.__ember.hero();
      h.cls = 'lumen'; h.runs = Math.max(h.runs ?? 0, 20); h.wins = Math.max(h.wins ?? 0, 12); h.maxTier = Math.max(h.maxTier ?? 1, 12); h.level = Math.max(h.level ?? 1, 14);
      localStorage.setItem('horders.hero.v1', JSON.stringify(h));
    });
    await page.goto(`${base}?seed=${seed}&god=1&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub); await page.waitForTimeout(800);
    return { ctx, page, errs };
  };
  const start = async (page, place, tier = 3, heroes = 1) => {
    await page.evaluate(([d, t]) => { const h = window.__ember.hub(); h.dungeon = d; h.tier = t; h.render(); document.getElementById('startBtn').click(); }, [place, tier]);
    await page.waitForFunction((n) => { const s = window.__ember.scene(); return s?.world?.tick > 0 && s.world.heroes.length >= n; }, heroes, { timeout: 30000 });
    await page.waitForTimeout(400);
    await page.evaluate(() => window.__ember.scene().scene.pause());
  };

  // banner: 320x568, a solo delve. The room line (and a longer one) wrap whole instead of ending in "…".
  if (only.has('banner')) {
    const { ctx, page, errs } = await open(320, 568);
    await start(page, 'coldmarrow');
    for (const [k, [title, sub]] of Object.entries({
      room: ['The Coldmarrow', 'A room wakes when you walk in. The door guard must fall.'],
      long: ['Burn groups', 'More Burn groups come every room past the first, so keep your fire moving between them.'],
    })) {
      const r = await page.evaluate(([t, s]) => {
        const hud = window.__ember.scene().hud; hud.banner(t, s);
        const sub = document.getElementById('bannerSub'); const ban = document.getElementById('banner');
        const rg = document.createRange(); rg.selectNodeContents(sub);
        const bar = document.getElementById('actionbar').getBoundingClientRect(); const q = ban.getBoundingClientRect();
        return { text: sub.textContent, clipped: sub.scrollHeight > sub.clientHeight + 1, lines: Math.round(sub.getBoundingClientRect().height / (parseFloat(getComputedStyle(sub).lineHeight) || 15)), overBar: q.bottom > bar.top + 0.5, cls: ban.className };
      }, [title, sub]);
      await page.screenshot({ path: path.join(out, `banner-320-${k}.png`) });
      check(`banner 320x568 ${k}: "${r.text}" whole (${r.lines} lines, ${r.cls})`, !/…$/.test(r.text) && !r.clipped && r.lines <= 2 && !r.overBar && sub.startsWith(r.text.replace(/[.!?]$/, '')));
    }
    check('banner 320x568: no page errors', !errs.length, errs[0]);
    await ctx.close();
  }

  // party: a 4-hero Fill with bots start; the pack line the co-op duo saw on the party frames.
  if (only.has('party')) for (const [W, H] of [[320, 568], [390, 844], [430, 932]]) {
    const { ctx, page, errs } = await open(W, H);
    await start(page, 'pressworks', 10, 4);
    const r = await page.evaluate(([src, hitSrc]) => {
      const rect = eval(src), hit = eval(hitSrc);
      const hud = window.__ember.scene().hud;
      hud.banner('The Crier\'s Brushes', 'Three Soot Brushes lunge down red lines while the Crier calls Mirror Ward. Step aside, then Quench the Ward.');
      const party = rect('#party'), ban = rect('#banner'), bar = rect('#actionbar'), target = rect('#target');
      return { party, ban, over: hit(party, ban), overBar: hit(bar, ban), overTarget: hit(target, ban) };
    }, [`(${rect.toString()})`, `(${hit.toString()})`]);
    await page.screenshot({ path: path.join(out, `party-${W}x${H}.png`) });
    // heal: an ally hurt, then healed for a quarter of their health: their row flashes and floats the amount.
    const heal = await page.evaluate(() => {
      const sc = window.__ember.scene(); const w = sc.world; const hud = sc.hud;
      const j = w.heroes.findIndex((_, k) => k !== w.acting); const p = w.heroData(j).player;
      p.hp = Math.round(p.maxHp * 0.5); hud.tick(w, { avg: 60, p95ms: 16 }, true);
      p.hp += Math.round(p.maxHp * 0.25); hud.tick(w, { avg: 60, p95ms: 16 }, true);
      const row = document.querySelector(`#party .pf[data-h="${j}"]`);
      return { healed: row?.classList.contains('healed'), text: row?.querySelector('.pfh')?.textContent, gain: Math.round(p.maxHp * 0.25) };
    });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(out, `heal-${W}x${H}.png`) });
    check(`heal ${W}x${H}: a healed ally's row flashes "${heal.text}"`, !!heal.healed && heal.text === `+${heal.gain.toLocaleString('en-US')}`);
    check(`party ${W}x${H}: party frames shown`, !!r.party);
    check(`party ${W}x${H}: the pack line is off the party frames, the action bar and the target frame`, !r.over && !r.overBar && !r.overTarget, JSON.stringify({ ban: r.ban, party: r.party }));
    check(`party ${W}x${H}: no page errors`, !errs.length, errs[0]);
    await ctx.close();
  }

  // feather: the Feather's banner, then the loss: nothing of it on the end screen or the hub.
  if (only.has('feather')) {
    const { ctx, page, errs } = await open(320, 568);
    await start(page, 'kiln');
    await page.evaluate(() => {
      const sc = window.__ember.scene(); const w = sc.world;
      sc.hud.banner('Phoenix Feather', 'You rise from the ashes');
      w.victory = false; w.state = 'ended'; w.time = 120; w.bossSpawned = true; w.player.lastHurtBy = 'Crock';
      sc.hud.showEnd(w, { heroXp: 40, items: [], levelsGained: 0, carriedEmbers: 3 }, window.__ember.hero());
    });
    await page.waitForTimeout(600);
    const onEnd = await page.evaluate(() => ({ show: document.getElementById('banner').classList.contains('show'), text: document.getElementById('banner').textContent.trim() }));
    await page.screenshot({ path: path.join(out, 'feather-end.png') });
    check('feather: end screen has no banner', !onEnd.show && !onEnd.text, JSON.stringify(onEnd));
    await page.evaluate(() => { const m = document.getElementById('menuBtn') || document.getElementById('endMenu'); m?.click(); });
    await page.waitForTimeout(600);
    const hubText = await page.evaluate(() => document.body.innerText);
    check('feather: hub look text has no "Phoenix Feather" banner', !/You rise from the ashes/.test(hubText));
    check('feather: no page errors', !errs.length, errs[0]);
    await ctx.close();
  }

  // tip: the Heat word line on delve 2 (no button to point at) sits above the action bar.
  if (only.has('tip')) for (const [W, H] of [[390, 844], [430, 932], [320, 568]]) {
    const { ctx, page, errs } = await open(W, H);
    await start(page, 'kiln', 2);
    const r = await page.evaluate(([src, hitSrc]) => {
      const rect = eval(src), hit = eval(hitSrc);
      const sc = window.__ember.scene(); const coach = sc.hud.coach;
      coach.show('tip', 'Your skills cost Heat. The number is how much you have, up to 100. From 70, your fire hits twice as hard.');
      const tip = rect('#coach'), bar = rect('#actionbar'), roll = rect('#rollBtn') || rect('.ab.roll') || rect('#roll');
      const tiles = [...document.querySelectorAll('#actionbar button, #actionbar .ab')].map((e) => { const q = e.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom }; }).filter((q) => q.r > q.l);
      return { tip, bar, onBar: hit(tip, bar), onButton: tiles.some((q) => hit(tip, q)), roll };
    }, [`(${rect.toString()})`, `(${hit.toString()})`]);
    await page.screenshot({ path: path.join(out, `tip-${W}x${H}.png`) });
    check(`tip ${W}x${H}: the Heat line is off the action bar and every button`, !!r.tip && !r.onBar && !r.onButton, JSON.stringify({ tip: r.tip, bar: r.bar }));
    check(`tip ${W}x${H}: no page errors`, !errs.length, errs[0]);
    await ctx.close();
  }

  // heat: the label's shadow (a dark edge all round, not only under it), over a white floor.
  if (only.has('heat')) {
    const { ctx, page, errs } = await open(430, 932);
    await start(page, 'kiln', 2);
    const r = await page.evaluate(() => {
      // A lit stone pillar's colours behind the label (kid-3d-hounds.png: grey stone and fire), under the HUD.
      const d = document.createElement('div');
      d.style.cssText = 'position:fixed;inset:0;z-index:5;pointer-events:none;background:repeating-linear-gradient(90deg,#c9c3bb 0 26px,#8d8780 26px 30px,#e8a050 30px 44px)';
      document.body.appendChild(d);
      return getComputedStyle(document.getElementById('heatText')).textShadow;
    });
    await page.screenshot({ path: path.join(out, 'heat-430-bright.png') });
    check(`heat: the label has a dark edge on every side (${r})`, (r.match(/rgb\(20, 15, 18\)/g) || []).length >= 5 && /-1px -1px/.test(r));
    check('heat: no page errors', !errs.length, errs[0]);
    await ctx.close();
  }

  // endwin: 320x568, a win with the Deeper Door card up: the first view's button row covers no Hero XP row.
  if (only.has('endwin')) {
    const { ctx, page, errs } = await open(320, 568);
    await start(page, 'coldmarrow', 3);
    await page.evaluate(() => {
      const sc = window.__ember.scene(); const w = sc.world; const hero = window.__ember.hero();
      w.victory = true; w.state = 'ended'; w.time = 241; w.deeperOpen = true;
      const rewards = { heroXp: 454, items: hero.inventory.slice(0, 3), levelsGained: 1, carriedEmbers: 18 };
      sc.hud.showEnd(w, rewards, hero);
      sc.hud.deeperCard(w, rewards);
    });
    await page.waitForTimeout(1800);
    const r = await page.evaluate(([src, hitSrc]) => {
      const rect = eval(src), hit = eval(hitSrc);
      const foot = rect('.end-foot'); const xp = [...document.querySelectorAll('#endXp .kv, #endXp .meter, #endXp .top')].filter((e) => e.offsetParent).map((e) => { const q = e.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom, w: e.className }; });
      const deeper = rect('#endDeeper');
      return { foot, xp, deeper, covered: xp.filter((q) => hit(foot, q) && q.b <= innerHeight && q.t >= 0).map((q) => q.w), deeperCovered: hit(foot, deeper) };
    }, [`(${rect.toString()})`, `(${hit.toString()})`]);
    await page.screenshot({ path: path.join(out, 'endwin-320-deeper.png') });
    check('endwin 320x568: Deeper Door card shown', !!r.deeper);
    check('endwin 320x568: the button row covers no Hero XP row or the Deeper card', !r.covered.length && !r.deeperCovered, JSON.stringify(r));
    check('endwin: no page errors', !errs.length, errs[0]);
    await ctx.close();
  }

  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
