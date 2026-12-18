// Batch 14 fix 7g (18 Dec 2026 all-8 panel, issue 7): the small things, shot at 320x568 and 430x932 (iPhone Pro Max
// width). Kinds:
//   interrupt  a Quench lands: one "Interrupted!" (the mid-screen pop), no second float over the foe
//   deeper     the "Deeper, and back" end screen after a won Deeper Door room (one item)
//   chip       the home hub (right after the opening): tapping the hero chip gets the Hearthkeeper's answer
//   locked     the Delve sheet: tapping a locked place (Ashvents, Level 9 / Tier 7) says what opens it
//   cooldown   the four ability tiles mid-cooldown: the count sits off the ability name
//   large      Settings > Large text: the hub's words grow (town plates, the Hearthkeeper's line, chips)
// Fails on a page error or a check below. Usage: npx vite build && node tools/smallfixshots.cjs <hero.json> <outDir>
// (a level 9 or so hero past tier 1 with a locked Ashvents: the batch 14 panel's kid-ember-l9.json). KINDS=a,b to pick.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const heroFile = process.argv[2]; const out = path.resolve(process.argv[3] || 'tools/shots');
fs.mkdirSync(out, { recursive: true });
const hero = fs.readFileSync(heroFile, 'utf8');
const dist = path.resolve('dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
const KINDS = process.env.KINDS ? process.env.KINDS.split(',') : ['interrupt', 'deeper', 'chip', 'locked', 'cooldown', 'large'];
const overlap = (a, b) => !!a && !!b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

(async () => {
  const b = await chromium.launch();
  let bad = 0;
  for (const viewport of [{ width: 320, height: 568 }, { width: 430, height: 932 }]) for (const kind of KINDS) {
    const ctx = await b.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    let save = hero;
    if (kind === 'chip') {
      // The home hub: one delve, one win, an Emberwright (client/opening.ts homeHub).
      const h = JSON.parse(hero); Object.assign(h, { cls: 'emberwright', runs: 1, wins: 1, level: 2, maxTier: 1, roster: {} }); save = JSON.stringify(h);
    }
    await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, save);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0&god=1`);
    await page.waitForFunction(() => !!window.__ember?.hub());
    await page.waitForTimeout(700);
    const tag = `${viewport.width}x${viewport.height}-${kind}`;
    const shot = (n = '') => page.screenshot({ path: path.join(out, `${tag}${n}.png`) });
    let ok = true; let note = '';

    const startRun = async () => {
      await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 1; h.render(); document.getElementById('startBtn').click(); });
      await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 20, null, { timeout: 20000 });
    };

    if (kind === 'interrupt') {
      await startRun();
      const r = await page.evaluate(async () => {
        const sc = window.__ember.scene(); const p = sc.world.player;
        sc.handleEvents([{ type: 'interrupt', x: p.x + 60, y: p.y - 20, name: 'Mirror Ward' }]);
        sc.scene.pause();
        await new Promise((res) => setTimeout(res, 120));
        const texts = sc.children.list.filter((o) => o.type === 'Text' && /Interrupted/.test(o.text ?? '')).length;
        const pop = document.getElementById('ipop');
        return { texts, pop: pop && !pop.hidden ? pop.innerText.replace(/\n/g, ' / ') : '' };
      });
      await shot();
      ok = r.texts === 0 && /^Interrupted!/.test(r.pop);
      note = `pop "${r.pop}", floats saying Interrupted: ${r.texts}`;
    } else if (kind === 'deeper') {
      await startRun();
      const r = await page.evaluate(() => {
        const sc = window.__ember.scene(); const w = sc.world; const hero = window.__ember.hero();
        sc.scene.pause(); w.victory = true; w.state = 'ended';
        const worn = new Set(Object.values(hero.equipped));
        const spare = hero.inventory.filter((i) => !worn.has(i.id)).slice(-1);
        const items = spare.length ? spare : hero.inventory.slice(-1).map((i) => ({ ...i, id: 'deeper-shot' }));
        hero.embers += 46; // as applyDeeper does
        sc.hud.showDeeperEnd(w, { won: true, embers: 46, lost: 0, items }, hero);
        document.getElementById('end').hidden = false;
        const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden';
        const parts = ['endTitle', 'endSub', 'endBrief', 'endMastery', 'endXp', 'rewards'].map((id) => document.getElementById(id)).filter(vis);
        const rects = parts.map((e) => e.getBoundingClientRect());
        const top = Math.min(...rects.map((x) => x.top)), bottom = Math.max(...rects.map((x) => x.bottom));
        return { text: parts.map((e) => e.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | '), fill: Math.round((100 * (bottom - top)) / innerHeight) };
      });
      await page.waitForTimeout(900);
      await shot();
      ok = /You have \d+ embers/.test(r.text) && /\+46/.test(r.text);
      note = `${r.text} (content ${r.fill}% of the screen)`;
    } else if (kind === 'chip') {
      const home = await page.evaluate(() => document.querySelector('#title .hub')?.classList.contains('home1') || !document.getElementById('heroChip').hidden);
      await shot('-before');
      await page.tap('#heroChip');
      await page.waitForTimeout(400);
      const say = await page.evaluate(() => { const s = document.getElementById('townSay'); return s && !s.hidden ? s.innerText.replace(/\s+/g, ' ') : ''; });
      await shot();
      ok = home && /hero page opens after your next delve/i.test(say);
      note = `after tap: "${say}"`;
    } else if (kind === 'locked') {
      await page.evaluate(() => document.getElementById('placePill')?.click());
      await page.waitForTimeout(500);
      const id = await page.evaluate(() => document.querySelector('#tiers .dg.locked')?.dataset.d ?? '');
      if (id) {
        await page.evaluate((d) => document.querySelector(`#tiers .dg[data-d="${d}"]`).scrollIntoView({ block: 'center' }), id);
        await page.tap(`#tiers .dg[data-d="${id}"]`, { force: true }); // aria-disabled: Playwright calls it not enabled, a finger still taps it
        await page.waitForTimeout(400);
      }
      const r = await page.evaluate(() => {
        const i = document.querySelector('#tiers .dg-info.lockwhy');
        i?.scrollIntoView({ block: 'center' });
        return { why: i ? i.innerText.replace(/\s+/g, ' ') : '', picked: window.__ember.hub().dungeon };
      });
      await page.waitForTimeout(200);
      await shot();
      ok = !!id && /^The .+ Opens (at|when)/.test(r.why) && r.picked !== id;
      note = `tapped ${id || '(no locked place)'}: "${r.why}", still picked ${r.picked}`;
    } else if (kind === 'cooldown') {
      await startRun();
      const r = await page.evaluate(async () => {
        const sc = window.__ember.scene(); const w = sc.world;
        w.player.cds = w.player.cds.map((_, i) => w.abilityCooldown(i) * 0.6 || 5);
        sc.hud.update?.(w);
        sc.scene.resume();
        await new Promise((res) => setTimeout(res, 150));
        sc.scene.pause();
        await new Promise((res) => setTimeout(res, 60));
        return [...document.querySelectorAll('#abilities .ab')].filter((b) => b.offsetParent).map((b) => {
          const cd = b.querySelector('.cd'), n = b.querySelector('.n');
          const range = document.createRange(); range.selectNodeContents(cd);
          const dr = cd.textContent ? range.getBoundingClientRect() : null;
          const nr = n?.getBoundingClientRect();
          return { name: n?.textContent ?? '', count: cd.textContent, cooling: b.classList.contains('cooling'), over: overlapIn(dr, nr) };
          function overlapIn(a, c) { return !!a && !!c && a.width > 0 && a.left < c.right && c.left < a.right && a.top < c.bottom - 1 && c.top < a.bottom - 1; }
        });
      });
      await page.evaluate(() => document.getElementById('abilities').scrollIntoView({ block: 'end' }));
      await shot();
      const counting = r.filter((t) => t.count);
      ok = counting.length >= 3 && counting.every((t) => t.cooling && !t.over);
      note = r.map((t) => `${t.name}: "${t.count}"${t.over ? ' OVER NAME' : ''}`).join(', ');
    } else if (kind === 'large') {
      const size = () => page.evaluate(() => {
        const f = (sel) => { const e = document.querySelector(sel); return e && e.offsetParent ? parseFloat(getComputedStyle(e).fontSize) : 0; };
        return { plate: f('#title .town-plate .tn'), say: f('#townSay'), chip: f('#heroChip'), scene: document.querySelector('.town-scene')?.getBoundingClientRect().width ?? 0 };
      });
      const before = await size();
      await shot('-normal');
      await page.evaluate(() => document.body.classList.add('text-large'));
      await page.waitForTimeout(300);
      const after = await size();
      await shot();
      const grew = ['plate', 'say', 'chip'].filter((k) => before[k] && after[k] > before[k]);
      // Nothing runs off the screen at Large: every town plate stays inside the width.
      const offs = await page.evaluate(() => [...document.querySelectorAll('#title .town-plate')].filter((p) => p.offsetParent).filter((p) => { const r = p.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; }).map((p) => p.innerText.split('\n')[0]));
      // and the town scene keeps its size (its pixel scale), so the plates don't pile up.
      ok = grew.length >= 3 && !offs.length && after.scene >= before.scene;
      note = Object.keys(before).map((k) => `${k} ${before[k]} -> ${after[k]}`).join(', ') + (offs.length ? ` OFF SCREEN: ${offs}` : '');
    }
    ok = ok && !errs.length;
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${tag}: ${note}${errs.length ? ` ERR ${errs[0]}` : ''}`);
    await ctx.close();
  }
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
