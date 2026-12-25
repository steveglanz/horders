// Batch 16 steps 5zzp and 5zzzzl ("Steer the effects"): a won Key offers two effects; the player picks where the win goes.
// Real build, 2D, the hour-10 Key save made strong (worn iLvl 85, own Kiln Key +46), at 430x932, 320x568 and 844x390, normal
// and Large text, with and without a "Wear" button; once with nothing yet, once with both tricks at 4 of 5 wins, once with every effect at rank 1 and 4 of 5 wins in. Checks:
//   sheet  the Key sheet says a win works on an effect, which are held and which are under way
//   chest  the opened chest shows two cards and one is marked, all on screen and uncut; before a tap neither is ticked, has its
//          last pip lit or says it is learned (step 5zzzzza), both say what the win would make of them; a tap on the other
//          ticks it and moves the win, a tap back returns it, and the saved hero has it
//   end    the end screen's short lines and its More line name the picked one, uncut
//   card   the worn piece's card says "rank N of 3" and what it does
// Usage: npx vite build && node tools/keyfxcheck.cjs <outDir>   (DIST=folder for another build, SEED, ONLY=844x390). Exits 1 on a FAIL.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/keyfx');
fs.mkdirSync(out, { recursive: true });
const SEED = process.env.SEED || '5';
// Step 5zzzzx: a hero with no trick yet is offered the class's two skill tricks; one with both, the effects.
const EFFECTS = /(Second Firing|Thick Glaze|First Score|Hot Rim)/, TRICKS = /(Brush Fire|Poker Step)/;
const hero = (raise, wear, last, second) => {
  const h = JSON.parse(fs.readFileSync(path.join(__dirname, 'heroes/hero-h10-keys.json'), 'utf8'));
  h.keys = { ...h.keys, kiln: 46 }; h.keyBest = { ...h.keyBest, kiln: 45 };
  for (const it of h.inventory) if (Object.values(h.equipped).includes(it.id)) {
    it.ilvl = 85;
    // Raising: every effect sits on a piece at rank 1, so whichever the seed picks goes to rank 2.
    const k = ['weapon', 'head', 'chest', 'hands'].indexOf(it.slot);
    if (raise && k >= 0) it.keyFx = { id: ['secondFiring', 'thickGlaze', 'firstScore', 'hotRim'][k], rank: 1 };
  }
  if (last) h.fxWork = { brushFire: 4, pokerStep: 4 };
  if (second) { h.fxWork = { pokerStep: 4 }; h.tricks = { known: ['brushFire'], on: 'brushFire' }; }
  if (raise) h.tricks = { known: ['brushFire', 'pokerStep'], on: 'pokerStep' };
  if (raise) h.fxWork = { secondFiring: 4, thickGlaze: 4, firstScore: 4, hotRim: 4 };
  if (wear) {
    // The lowest worn piece is a plain helm, so the win's piece is one to put on: the chest screen gets its Wear button.
    const helm = h.inventory.find((i) => i.id === h.equipped.head);
    helm.ilvl = 78;
    for (const k of ['treasure', 'rank', 'mythic', 'set', 'weaponFx']) delete helm[k];
  }
  return JSON.stringify(h);
};
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' }[path.extname(f)] || 'application/octet-stream' });
  r.end(fs.readFileSync(f));
}).listen(0);

(async () => {
  const b = await chromium.launch();
  let bad = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  const one = async ([W, H, text, raise, wear, last, second]) => {
    const tag = `${W}x${H} ${text} ${raise ? 'raise' : 'new'}${wear ? ' wear' : ''}${last ? ' last' : ''}${second ? ' second' : ''}`;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    await ctx.addInitScript(([sv, d]) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.clear(); localStorage.setItem('horders.hero.v1', sv); sessionStorage.setItem('seeded', '1');
      localStorage.setItem('horders.display.v1', JSON.stringify(d));
    }, [hero(raise, wear, last, second), { text }]);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    const shot = (n) => page.screenshot({ path: path.join(out, `${tag.replace(/ /g, '-')}-${n}.png`) });
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=${SEED}&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub() && document.getElementById('wake')?.hidden !== false, null, { timeout: 60000 });
    await page.waitForTimeout(800);
    await page.evaluate(() => { const hb = window.__ember.hub(); hb.dungeon = 'kiln'; hb.render(); document.querySelector('.prep-chip[data-prep="key"]').click(); });
    await page.waitForTimeout(400);
    const sheet = await page.evaluate(() => document.querySelector('#sheetBody .key-fxline')?.innerText ?? '');
    await shot('1-sheet');
    if (!second) ok((raise ? /^Every win: pick an effect to work on/ : /^Every win: pick a skill trick to work on/).test(sheet) && /Yours: .*1\/3 \(4 of 5 wins\)/.test(sheet) === raise, `(${tag}) sheet: "${sheet}"`);
    await page.locator('#sheetBody [data-key]').tap();
    await page.waitForFunction(() => {
      const s = window.__ember.scene(); const w = s?.world; if (!w) return false;
      s.autopilot = true; s.autoPick = true; s.warp = 10;
      for (const h of w.heroes) h.player.hp = h.player.maxHp;
      for (const e of w.enemies) if (e.alive && e.hp > 1) e.hp = 1;
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      return !document.querySelector('#end').hidden;
    }, null, { timeout: 300000, polling: 250 });
    await page.waitForFunction(() => !document.querySelector('#winflow .wf-chest')?.hidden, null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const box = await page.locator('#winflow .wf-chest').boundingBox();
    if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.7);
    await page.waitForTimeout(3500);
    const look = () => page.evaluate(() => {
      const cards = [...document.querySelectorAll('#winflow .wf-steer button')];
      const all = [...document.querySelectorAll('#winflow p, #winflow button, #winflow .wf-steer span')].filter((x) => x.getBoundingClientRect().height && !x.closest('[hidden]'));
      return { wear: document.querySelector('#winflow .wf-wear')?.hidden === false, cards: cards.map((c) => ({ id: c.dataset.fx, tick: c.querySelector('b').textContent.includes('✓'), lit: c.querySelectorAll('i.in, i.now').length, next: c.querySelectorAll('i.next').length, on: c.getAttribute('aria-pressed') === 'true', text: `${c.querySelector('b').textContent}, ${c.querySelector('.sw').innerText.replace(/\s+/g, ' ')}, ${c.querySelector('.sp').getBoundingClientRect().height ? c.querySelector('.sp').getAttribute('aria-label') : 'NO PIPS'}` })),
        cut: all.filter((x) => { const q = x.getBoundingClientRect(); return q.left < -1 || q.right > innerWidth + 1 || q.bottom > innerHeight + 1 || q.top < -1 || (x.clientWidth && x.scrollWidth > x.clientWidth + 1); }).map((x) => x.className || x.textContent) };
    });
    const chest = await look();
    await shot('2-chest');
    if (second) {
      // Step 5zzzzzk: a trick learned while another is worn: the card and the end screen say it isn't on yet.
      await page.locator('#winflow [data-fx="pokerStep"]').tap(); await page.waitForTimeout(300);
      const got = await look(), card = got.cards.find((c) => c.id === 'pokerStep'); await shot('2b-picked');
      ok(card.tick && /Learned\. Wear it on the Hero tab/.test(card.text) && !got.cut.length, `(${tag}) card: ${card.text}, cut: ${JSON.stringify(got.cut)}`);
      await page.locator('#winflow .wf-more').click(); await page.waitForTimeout(600); await shot('3-end');
      const note = await page.evaluate(() => document.querySelector('#end .steer-note')?.textContent ?? '');
      ok(/^Learned: Poker Step/.test(note) && /You still wear Brush Fire: swap on the Hero tab\.$/.test(note) && !errs.length, `(${tag}) end: ${note} ${errs[0] ?? ''}`);
      return ctx.close();
    }
    ok(chest.cards.length === 2 && chest.cards.filter((c) => c.on).length === 1 && chest.cards.every((c) => (raise ? EFFECTS : TRICKS).test(c.text) && (raise ? /Would be rank 2/ : last ? /Would be learned/ : /Would be 1 of 5/).test(c.text) && !c.tick && c.next === 1 && c.lit === (raise || last ? 4 : 0)), `(${tag}) cards: ${JSON.stringify(chest.cards)}`);
    ok(!chest.cut.length && chest.wear === !!wear, `(${tag}) chest screen: Wear button ${chest.wear}, cut: ${JSON.stringify(chest.cut)}`);
    const from = chest.cards.find((c) => c.on)?.id, to = chest.cards.find((c) => !c.on)?.id;
    await page.locator(`#winflow [data-fx="${to}"]`).tap({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(300);
    const moved = await look();
    await shot('2b-picked');
    const read = () => page.evaluate(() => { const h = JSON.parse(localStorage.getItem('horders.hero.v1')); return { work: h.fxWork ?? {}, known: h.tricks?.known ?? [], ranks: Object.fromEntries(h.inventory.filter((i) => i.keyFx).map((i) => [i.keyFx.id, i.keyFx.rank])) }; });
    const saved = await read();
    const said = (cs, id) => cs.every((c) => c.on === (c.id === id) && c.tick === c.on && /Would be/.test(c.text) === !c.on);
    ok(said(moved.cards, to) && !moved.cut.length && (last ? saved.known.join() === to && saved.work[from] === 4 && !saved.work[to] : raise ? saved.ranks[to] === 2 && saved.ranks[from] === 1 && saved.work[from] === 4 && !saved.work[to] : saved.work[to] === 1 && !saved.work[from]), `(${tag}) tap moves the win ${from} -> ${to}, saved: ${JSON.stringify(saved)}`);
    if (last) {
      // The tester's own path: the trick given up by a tap comes back with one, and is given up again for the rest of the check.
      await page.locator(`#winflow [data-fx="${from}"]`).tap();
      const back = await look(), kept = await read();
      ok(said(back.cards, from) && kept.known.join() === from && kept.work[to] === 4, `(${tag}) tap back returns the win to ${from}: ${JSON.stringify(kept)}`);
      await page.locator(`#winflow [data-fx="${to}"]`).tap();
    }
    const name = { secondFiring: 'Second Firing', thickGlaze: 'Thick Glaze', firstScore: 'First Score', hotRim: 'Hot Rim', brushFire: 'Brush Fire', pokerStep: 'Poker Step' }[to];
    await page.locator('#winflow .wf-more').click();
    await page.waitForTimeout(600);
    const end = await page.evaluate(() => ({
      brief: document.getElementById('endBrief')?.innerText ?? '',
      cut: [...document.querySelectorAll('#endBrief *')].filter((x) => x.clientWidth && x.scrollWidth > x.clientWidth + 1).length,
      full: [...document.querySelectorAll('#end *')].filter((x) => !x.children.length || x.matches('p,li')).map((x) => x.textContent).join(' | '),
    }));
    await shot('3-end');
    const note = await page.evaluate(() => document.querySelector('#end .steer-note')?.textContent ?? '');
    ok(end.brief.includes(name) && note.startsWith(last ? `Learned: ${name}` : name) && !end.cut, `(${tag}) end lines: "${end.brief.replace(/\n+/g, ' / ')}"${end.cut ? ' CUT' : ''}`);
    await page.locator('#menuBtn').click();
    await page.waitForTimeout(800);
    const card = await page.evaluate(() => {
      const h = window.__ember.hero(), hb = window.__ember.hub();
      const it = h.inventory.filter((i) => i.keyFx).sort((a, z) => z.keyFx.rank - a.keyFx.rank)[0];
      if (!it) return { text: '', worn: false };
      hb.openItem(it.id);
      return { text: document.querySelector('#sheetBody .key-fx, .key-fx')?.innerText ?? '', worn: h.equipped[it.slot] === it.id };
    });
    await page.waitForTimeout(500);
    await shot('4-card');
    ok(!raise || (card.worn && card.text.includes(`${name}, rank 2 of 3`)), `(${tag}) card: "${card.text}"`);
    ok(!errs.length, `(${tag}) no page error ${errs[0] ?? ''}`);
    await ctx.close();
  };
  const jobs = [[430, 932, 'normal', false], [430, 932, 'normal', true], [320, 568, 'normal', false], [320, 568, 'large', true],
    [320, 568, 'large', false, true], [320, 568, 'normal', true, true], [844, 390, 'normal', false, true], [844, 390, 'large', true],
    [430, 932, 'normal', false, false, true], [320, 568, 'large', false, false, true],
    [430, 932, 'normal', false, false, false, true], [320, 568, 'large', false, false, false, true]];
  const only = process.env.ONLY; // e.g. ONLY=844x390
  if (only) jobs.splice(0, jobs.length, ...jobs.filter(([w, h]) => `${w}x${h}` === only));
  for (let i = 0; i < jobs.length; i += 4) await Promise.all(jobs.slice(i, i + 4).map((j) => one(j).catch((e) => ok(false, `(${j.join(' ')}) ${e.message.split('\n')[0]}`))));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
