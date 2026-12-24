// Batch 16 step 5e (all-8 panel, 19 Dec 2026, W1/W2): the words pass's new lines, shot at 320x568 and 430x932 in 2D.
//   omens  the Omen chip says "Omens" before its glyphs, inside the screen, with the hour-10 hero's many Omens
//   draft  a rank-1 Spark card reads "Rank 1 of 3 · take again for more" whole; the first Blueprint mark brings the
//          lit "Blueprint: ..." line once (a second draft has the plain hint)
//   newab  a skill the end screen named new wears a "New" tag until its first press, then not
//   item   a Treasure's card says how its rank grows ("Find another copy..." / "Top rank: ...")
//   heat   a saved hero in a fresh browser (basic coach on) hears the Heat line in the first 40 s of its first fight
// Fails on a page error or a check below. Usage: npx vite build && node tools/words5eshots.cjs <outDir>  (KINDS=a,b)
const { chromium } = require('playwright');
const { runStarted } = require('./runlib.cjs');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/words5e');
fs.mkdirSync(out, { recursive: true });
const hero = fs.readFileSync(path.resolve('tools/heroes/hero-h10-keys.json'), 'utf8');
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
const KINDS = process.env.KINDS ? process.env.KINDS.split(',') : ['omens', 'draft', 'newab', 'item', 'heat'];

(async () => {
  const b = await chromium.launch();
  let bad = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  for (const viewport of [{ width: 320, height: 568 }, { width: 430, height: 932 }]) for (const kind of KINDS) {
    const ctx = await b.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    const h = JSON.parse(hero);
    if (kind === 'draft') { h.blueprints = ['emberRain', 'cinderTide']; h.bpPicked = []; h.tipsSeen = [...(h.tipsSeen ?? []).filter((t) => t !== 'bpWord'), 'sparkWord']; }
    if (kind === 'newab') h.tipsSeen = [...(h.tipsSeen ?? []).filter((t) => !t.startsWith('ab')), 'abNew:emberwright:1'];
    await ctx.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { localStorage.clear(); localStorage.setItem('horders.hero.v1', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(h));
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    const q = kind === 'heat' ? '?seed=5&hd2d=0&god=1&coach=1&tips=1' : '?seed=5&hd2d=0&god=1';
    await page.goto(`http://127.0.0.1:${srv.address().port}/${q}`);
    await page.waitForFunction(() => !!window.__ember?.hub());
    await page.waitForTimeout(700);
    const tag = `${viewport.width}x${viewport.height}-${kind}`;
    const shot = (n = '') => page.screenshot({ path: path.join(out, `${tag}${n}.png`) });
    const startRun = async () => {
      await page.evaluate(() => { const hb = window.__ember.hub(); hb.dungeon = 'kiln'; hb.tier = 15; hb.render(); document.getElementById('startBtn').click(); });
      await runStarted(page);
    };
    if (kind === 'omens') {
      await startRun();
      // The chip says its word on a hero's first delves only (batch 18 step 5).
      await page.evaluate(() => { window.__ember.scene().hud.heroRuns = () => 2; });
      await page.waitForTimeout(500);
      const r = await page.evaluate(() => {
        const c = document.querySelector('#omenChips button'); if (!c) return null;
        const row = document.getElementById('fxRow').getBoundingClientRect(), cr = c.getBoundingClientRect();
        return { word: c.querySelector('.omen-word')?.textContent, glyphs: c.querySelectorAll('span').length, right: Math.round(Math.max(cr.right, row.right)), left: Math.round(cr.left) };
      });
      await page.evaluate(() => window.__ember.scene().scene.pause());
      await shot();
      // Under 360 px wide with 5+ glyphs the word steps aside (index.html), so the buff chips stay clear of the Map button.
      const wordShown = await page.evaluate(() => { const e = document.querySelector('#omenChips .omen-word'); return !!e && getComputedStyle(e).display !== 'none'; });
      const wantWord = viewport.width >= 360 || r.glyphs < 5;
      ok(!!r && r.word === 'Omens' && wordShown === wantWord && r.left >= 0 && r.right <= viewport.width, `(${tag}) Omen chip ${JSON.stringify(r)} word shown ${wordShown}`);
      // A delve with 2 Omens: the word shows at every width.
      const few = await page.evaluate(() => { const c = document.querySelector('#omenChips button'); [...c.querySelectorAll('span')].slice(2).forEach((e) => e.remove()); const e = c.querySelector('.omen-word'); return getComputedStyle(e).display !== 'none'; });
      await shot('-two');
      ok(few, `(${tag}) two Omens: the word shows`);
    } else if (kind === 'draft') {
      await startRun();
      // The Blueprint line is for a hero's first delves only (batch 16 step 5zzzzu).
      await page.evaluate(() => { window.__ember.scene().hud.heroRuns = () => 2; });
      const show = (ids) => page.evaluate((x) => {
        const s = window.__ember.scene(); const w = s.world; s.paused = true; w.state = 'draft';
        w.choices = x.map((id) => ({ id, nextRank: 1 })); s.hud.draftShownFor = -1; s.hud.showDraft(w);
        const cards = [...document.querySelectorAll('#cards .card')];
        return { hint: document.getElementById('draftHint').textContent, lit: document.getElementById('draftHint').classList.contains('lit'),
          ranks: cards.map((c) => { const e = c.querySelector('.rank'); return { t: e.textContent, cut: e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > c.getBoundingClientRect().right + 1 }; }) };
      }, ids);
      const r1 = await show(['emberRain', 'cinderTide', 'extraOrb']);
      await page.waitForTimeout(500); await shot('-1');
      ok(/^Blueprint: /.test(r1.hint) && r1.lit, `(${tag}) first Blueprint draft line: "${r1.hint}"`);
      const multi = r1.ranks.filter((x) => /Rank 1 of/.test(x.t));
      ok(multi.length > 0 && multi.every((x) => /take again for more/.test(x.t) && !x.cut), `(${tag}) rank lines ${JSON.stringify(r1.ranks)}`);
      const r2 = await show(['emberRain', 'cinderTide', 'extraOrb']);
      ok(!/^Blueprint: /.test(r2.hint), `(${tag}) second draft hint: "${r2.hint}"`);
    } else if (kind === 'newab') {
      await startRun();
      const r = await page.evaluate(() => { const bs = [...document.querySelectorAll('#abilities .ab')]; return bs.map((x) => ({ n: x.querySelector('.n')?.textContent, isNew: !!x.dataset.new, tag: x.querySelector('.newtag')?.textContent ?? '' })); });
      await page.evaluate(() => window.__ember.scene().scene.pause());
      await shot();
      ok(r[1]?.isNew && r[1].tag === 'New' && r.filter((x) => x.isNew).length === 1, `(${tag}) new tag before press ${JSON.stringify(r)}`);
      await page.evaluate(() => { window.__ember.scene().scene.resume(); const x = document.querySelectorAll('#abilities .ab')[1]; x.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); x.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); });
      await page.waitForTimeout(300);
      const after = await page.evaluate(() => ({ tag: !!document.querySelector('#abilities .newtag'), seen: JSON.parse(localStorage.getItem('horders.hero.v1')).tipsSeen.includes('abSeen:emberwright:1') }));
      ok(!after.tag && after.seen, `(${tag}) after first press ${JSON.stringify(after)}`);
    } else if (kind === 'item') {
      const lines = [];
      for (const rank of [1, 3]) {
        lines.push(await page.evaluate(async (k) => {
          const hb = window.__ember.hub(); const it = hb.hero().inventory.find((i) => i.treasure && i.rank === k);
          hb.go('bags'); await new Promise((x) => setTimeout(x, 400)); hb.openItem(it.id); await new Promise((x) => setTimeout(x, 400));
          const e = document.querySelector('#sheet .tr-how'); return e ? e.textContent : '';
        }, rank));
        await shot(`-r${rank}`);
      }
      ok(/Find another copy/.test(lines[0]) && /Top rank/.test(lines[1]), `(${tag}) Treasure rank lines ${JSON.stringify([...new Set(lines)])}`);
    } else if (kind === 'heat') {
      await startRun();
      const r = await page.waitForFunction(() => { const c = document.getElementById('coach'); const w = window.__ember.scene().world; return c && !c.hidden && /is fuel for your skills/.test(c.textContent) ? { text: c.textContent, t: Math.round(w.time) } : false; }, null, { timeout: 60000, polling: 200 }).then((x) => x.jsonValue()).catch(() => null);
      await shot();
      ok(!!r && r.t <= 40, `(${tag}) Heat line on a saved hero: ${JSON.stringify(r)}`);
    }
    ok(!errs.length, `(${tag}) page errors: ${errs.length ? errs.join(' | ') : 'none'}`);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
