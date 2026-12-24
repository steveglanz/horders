// Batch 18 step 5, part 2: the Notice Board, the chips' sheets (twist, Omens, Dares, Key, No Key here) and "More about this
// delve" in the win screen's hand. Opens each on phones both ways up (Large text on three of them) and a wide screen, in
// every state: a new board, one with a pick waiting, one paid with times on it; Omens with a world boss's; Dares on and off;
// a Key with lower ones to pick and a first Key; the end screen after a win, a win past the caps with bots, and a loss. The rows that open (batch 18 step 13) are looked at shut and open.
// Checks: every visible word is in one of our own fonts, 16 px or more; no word is cut, off the side or taller than its
// button; no sideways scroll; every button is 44 px tall or more; no round corner or blurred shadow is left; the Key
// slider moves the Key and holds still; a pick taken and a Dare added redraw the sheet; no page error.
// Usage: npm run build && node tools/oldlook18s5b.cjs <outDir>   (KINDS=board,sheets,win,caps,loss VPS=390x844,320x568L DIST=dist DSF=1 CHECK=0)
// About three minutes for all of it; KINDS and VPS split it.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/oldlook18s5b');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const VPS = (process.env.VPS || '390x844,393x690,375x667,320x568,844x390,568x320,390x844L,320x568L,568x320L,1280x800').split(',');
const KINDS = (process.env.KINDS || 'board,sheets,win,caps,loss').split(',');
const read = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, 'heroes', f), 'utf8'));
const T4 = read('hero-t4.json'), H10 = read('hero-h10-keys.json');
// weekOf in sim/content/omens.ts, dayOf in sim/content/bounty.ts.
const DAY = Math.floor(Date.now() / 86400e3), WEEK = Math.floor(Date.now() / (7 * 86400e3));
const TIMES = [['Tam', 171], ['A very long hero name', 204], ['Brenna', 239]].map(([name, seconds], i) => ({ rank: i + 1, name, cls: 'lumen', seconds, level: 14 - i }));
const ME = { rank: 41, name: 'Ember 7', cls: 'emberwright', seconds: 251, level: 9 };
let bad = 0, seen = 0;

/** In the page: what is wrong with the words, buttons and boxes inside `root`. */
function look(root) {
  const OURS = /^["']?Wick (Sign|Text|Body|Head)/, el = document.querySelector(root), vw = document.documentElement.clientWidth;
  const f = new Set(); let words = 0;
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode, p = n.parentElement, t = n.textContent.trim().slice(0, 28);
    if (!t || !p.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    const b = r.getBoundingClientRect(), cs = getComputedStyle(p);
    if (!b.width) continue;
    words++;
    if (!OURS.test(cs.fontFamily)) f.add(`not our font (${cs.fontFamily.split(',')[0]}): ${t}`);
    if (parseFloat(cs.fontSize) < 16) f.add(`small words (${cs.fontSize}): ${t}`);
    if (b.left < -0.5 || b.right > vw + 0.5) f.add(`off the side: ${t}`);
    for (let q = p; q && q !== el.parentElement; q = q.parentElement) {
      const o = getComputedStyle(q), c = q.getBoundingClientRect();
      if ((o.overflowX !== 'visible' || o.clipPath !== 'none' || q.matches('button, .box')) && (b.right > c.right + 0.5 || b.left < c.left - 0.5)) f.add(`cut: ${t}`);
      if (q.matches('button') && (b.bottom > c.bottom + 4 || b.top < c.top - 4)) f.add(`taller than its button: ${t}`);
    }
  }
  if (!words) f.add('no words seen');
  for (const e of [el, ...el.querySelectorAll('.sheet-panel')]) if (e.scrollWidth > e.clientWidth + 1) f.add('sideways scroll');
  for (const b of el.querySelectorAll('button, summary')) {
    // The Omens on the Key are a small plate whose tap area reaches past it (::before).
    const h = b.getBoundingClientRect().height + (b.matches('.key-omens') ? 22 : 0);
    if (b.checkVisibility() && h < 43.5) f.add(`small button: ${b.textContent.trim().slice(0, 20)} ${Math.round(h)}`);
  }
  // A Dare's price stands beside its name, never on it.
  for (const d of el.querySelectorAll('.dare')) {
    const r = document.createRange(); r.selectNodeContents(d.querySelector('b'));
    const n = r.getBoundingClientRect(), t = d.querySelector('.dare-st').getBoundingClientRect();
    if (n.right > t.left && n.left < t.right && n.bottom > t.top + 2 && n.top < t.bottom - 2) f.add(`price over the name: ${d.querySelector('b').textContent}`);
  }
  for (const e of el.querySelectorAll('*')) {
    if (!e.checkVisibility() || e.closest('svg')) continue;
    const cs = getComputedStyle(e), at = `${e.tagName.toLowerCase()}.${e.className || e.id}`.slice(0, 40);
    if (parseFloat(cs.borderTopLeftRadius) > 0) f.add(`round corner: ${at}`);
    if ([...cs.boxShadow.matchAll(/(-?[\d.]+px ?){4}/g)].some((m) => parseFloat(m[0].split(' ')[2]) > 0)) f.add(`soft shadow: ${at}`);
  }
  return [...f];
}

/** In the page: a tap on every shut row that opens. */
function unfold(root) {
  for (const d of document.querySelectorAll(`${root} details:not([open])`)) if (d.checkVisibility()) d.querySelector('summary').click();
}

(async () => {
  const b = await chromium.launch();
  const open = async (hero, v, ui = {}) => {
    const large = v.endsWith('L'), [w, h] = v.replace('L', '').split('x').map(Number), wide = w > 899 && h > 599;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +(process.env.DSF || 1), isMobile: !wide, hasTouch: !wide, reducedMotion: 'reduce' });
    await ctx.route(/challenges\.cloudflare\.com/, (r) => r.abort());
    await ctx.route('https://*.supabase.co/**', (route) => {
      const q = route.request(), u = new URL(q.url()), json = (x) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
      if (u.pathname === '/auth/v1/signup') return json({ access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'u1' } });
      if (u.pathname === '/rest/v1/hero_saves' && q.method() !== 'GET') return route.fulfill({ status: 201, body: '' });
      if (u.pathname.endsWith('/world_boss_status')) return json({ id: 1, name: 'Old Vorhulm', title: 'the Glutton', hp: 312000, max_hp: 500000, omen: 'warded', fighters: 41, my_damage: 800, unclaimed: [] });
      if (u.pathname.endsWith('/strike_world_boss')) return json({ ok: true, dealt: 4200, hp: 307800, max_hp: 500000, name: 'Old Vorhulm' });
      if (u.pathname.endsWith('/top_bounty')) return json({ day: DAY, tier: JSON.parse(q.postData() || '{}').p_tier || 1, top: TIMES, me: ME });
      if (u.pathname.endsWith('/top_keys')) return json({ top: TIMES, me: ME });
      return json([]);
    });
    await ctx.addInitScript(([s, l, ui]) => { localStorage.setItem('horders.hero.v1', JSON.stringify(s)); for (const k in ui) localStorage.setItem(k, ui[k]); if (l) localStorage.setItem('horders.display.v1', JSON.stringify({ text: 'large' })); }, [hero, large, ui]);
    const page = await ctx.newPage(); page.errs = []; page.on('pageerror', (e) => page.errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&god=1&hd2d=0`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(700);
    return page;
  };
  const say = (v, name, f, more = '') => { seen++; if (f.length) bad++; console.log(`${f.length ? 'FAIL' : 'ok  '} ${v} ${name}${more}${f.length ? `\n       ${f.slice(0, 10).join('\n       ')}` : ''}`); };
  const judge = async (page, v, name, root, extra = []) => {
    await page.waitForTimeout(350);
    // A busy machine can still be fading the sheet in: wait for it, and judge it as it is after 5 s.
    await page.waitForFunction((r) => { const e = document.querySelector(r); return [e, ...e.children].some((x) => x.checkVisibility({ opacityProperty: true })) && !e.getAnimations({ subtree: true }).some((a) => a.playState === 'running' && a.effect.getTiming().iterations !== Infinity); }, root, { timeout: 5000 }).catch(() => {});
    const f = process.env.CHECK === '0' ? [] : [...await page.evaluate(look, root), ...extra, ...page.errs];
    const over = await page.evaluate((r) => { const e = document.querySelector(`${r} .sheet-panel`) ?? document.querySelector(r); return e.scrollHeight - e.clientHeight; }, root);
    say(v, name, f, over > 1 ? ` (scrolls ${over} px)` : '');
    await page.screenshot({ path: `${out}/${v}-${name}.png` });
    // What is under the fold, for a person to look at.
    if (over > 1) {
      await page.evaluate((r) => { const e = document.querySelector(`${r} .sheet-panel`) ?? document.querySelector(r); e.scrollTop = 1e5; }, root);
      await page.screenshot({ path: `${out}/${v}-${name}-end.png` });
      await page.evaluate((r) => { const e = document.querySelector(`${r} .sheet-panel`) ?? document.querySelector(r); e.scrollTop = 0; }, root);
    }
  };
  /** Sets the hero up, then opens a chip's sheet the way its chip does. */
  const prep = (page, kind, place, tier, change = {}) => page.evaluate(([kind, place, tier, change]) => {
    const g = window.__ember.hub(); Object.assign(window.__ember.hero(), change);
    document.getElementById('sheet').hidden = true;
    g.fillBots = false; g.dungeon = place; g.tier = tier; g.boss = { ...g.boss, omen: 'warded' }; g.render(); g.openPrep(kind, []);
  }, [kind, place, tier, change]);

  const kinds = {
    async board(v) {
      const h = { ...H10, bountyDay: 0, cache: undefined, rushBest: undefined };
      const page = await open(h, v);
      await prep(page, 'board', 'kiln', 4); await page.waitForTimeout(300);
      await judge(page, v, 'board-new', '#sheet');
      await prep(page, 'board', 'kiln', 4, { cache: { week: WEEK, wins: 3, pending: 2, taken: 0 }, rushBest: H10.rushBest });
      await judge(page, v, 'board-pick', '#sheet');
      const was = await page.locator('#sheet .cache-pick').count();
      await page.evaluate(() => document.querySelector('#sheet [data-cache="embers"]').click());
      const now = await page.evaluate(() => [document.querySelector('#sheet .cache-done')?.textContent ?? '', document.querySelector('#sheet .cache').textContent.includes('waiting')]);
      await prep(page, 'board', 'kiln', 4, { bountyDay: DAY, bountyBest: { day: DAY, seconds: 251 } });
      await judge(page, v, 'board-paid', '#sheet', was && /Taken/.test(now[0]) ? [] : [`a pick did not redraw the board (${was}, ${now})`]);
      await page.context().close();
      const early = await open({ ...T4, runs: 3 }, v);
      await prep(early, 'board', 'kiln', 1, { maxTier: 2 });
      await judge(early, v, 'board-early', '#sheet');
      await early.context().close();
    },
    async sheets(v) {
      const page = await open(H10, v);
      await prep(page, 'heat', 'kiln', 5); await judge(page, v, 'twist', '#sheet');
      await prep(page, 'omens', 'wrackline', 15); await judge(page, v, 'omens', '#sheet');
      await page.evaluate(unfold, '#sheet'); await judge(page, v, 'omens-open', '#sheet');
      await prep(page, 'dares', 'kiln', 5); await judge(page, v, 'dares', '#sheet');
      const dared = await page.evaluate(() => { const bs = [...document.querySelectorAll('#sheet [data-dare]')]; bs[0].click(); document.querySelectorAll('#sheet [data-dare]')[1].click(); return document.querySelectorAll('#sheet .dare.on').length; });
      await judge(page, v, 'dares-on', '#sheet', dared === 2 ? [] : [`${dared} Dares on, not 2`]);
      await prep(page, 'key', 'coldmarrow', 5); await page.waitForTimeout(300);
      const key = await page.evaluate(() => { const s = document.querySelector('#sheet [data-key-pick]'), y = () => s.getBoundingClientRect().top, a = y(), max = s.value; const f = [];
        for (const k of [s.max - 1, 7, 1]) { s.value = k; s.dispatchEvent(new Event('input')); if (Math.abs(y() - a) > 1) f.push(`the slider moved by ${y() - a}`); if (!document.querySelector('#sheet [data-key]').textContent.includes(`+${k}`)) f.push(`the button does not say +${k}`); }
        s.value = max; s.dispatchEvent(new Event('input')); return f; });
      await judge(page, v, 'key', '#sheet', key);
      await prep(page, 'key', 'kiln', 5, { keys: {}, keyBest: {} }); await judge(page, v, 'key-first', '#sheet');
      await prep(page, 'nokey', 'pressworks', 10); await judge(page, v, 'nokey', '#sheet');
      await page.context().close();
    },
  };
  // One delve a kind, then the same end screen at every size.
  const end = async (kind) => {
    const page = await open(kind === 'caps' ? H10 : { ...T4, runs: 9 }, VPS[0].replace('L', ''), { 'horders.ui.seen': '{}' });
    await page.evaluate((k) => { const g = window.__ember.hub(); g.dungeon = k === 'caps' ? 'hammerdeep' : 'kiln'; g.tier = k === 'caps' ? 12 : 3; g.fillBots = true; g.render(); document.getElementById('startBtn').click(); }, kind);
    await page.waitForFunction((k) => {
      const s = window.__ember.scene(), w = s?.world; if (!w || !document.getElementById('title').hidden) return false;
      s.autopilot = true; s.autoPick = true; s.warp = 10;
      for (const h of w.heroes) h.player.hp = h.player.maxHp;
      if (k === 'loss' && w.fightNow() > 1 && w.state === 'running') w.heroPlayer(0).hp = 0;
      else for (const e of w.enemies) if (e.alive && e.hp > 1) e.hp = 1;
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      return !document.querySelector('#end').hidden;
    }, kind, { timeout: 120000, polling: 100 });
    await page.waitForTimeout(600);
    await page.evaluate(() => { document.querySelector('#winflow:not([hidden]) .wf-more, #lossflow:not([hidden]) .lf-more')?.click(); });
    await page.evaluate(() => { const e = document.getElementById('end'); for (const id of ['winflow', 'lossflow']) { const x = document.getElementById(id); if (x) x.hidden = true; } e.classList.remove('flowing'); document.body.classList.remove('wf-on', 'lf-on'); if (!e.classList.contains('more')) document.getElementById('endMore').click(); });
    for (const v of VPS) {
      const [w, h] = v.replace('L', '').split('x').map(Number);
      await page.setViewportSize({ width: w, height: h });
      await page.evaluate((l) => { document.body.classList.toggle('text-large', l); document.getElementById('end').scrollTop = 0; }, v.endsWith('L'));
      await page.waitForTimeout(500);
      await page.evaluate(() => { document.getElementById('end').scrollTop = 0; });
      await judge(page, v, `more-${kind}`, '#end');
      await page.evaluate(unfold, '#end'); await judge(page, v, `more-${kind}-open`, '#end');
      await page.evaluate(() => document.querySelectorAll('#end details').forEach((d) => { d.open = false; }));
    }
    // Equip marks the pieces it put on, whichever fold they stand in (batch 18 step 13).
    if (kind === 'win') {
      const f = await page.evaluate(() => {
        const rows = () => [...document.querySelectorAll('#rewards .item')], name = (e) => e.querySelector('.nm').textContent, tag = (t) => rows().filter((e) => [...e.querySelectorAll('.tagE')].some((x) => x.textContent === t)).map(name);
        const want = tag('Better'), all = rows().map(name).join(), b = document.querySelector('#rewards .eqUp');
        if (!b) return want.length ? ['no Equip button'] : [];
        b.click(); const on = tag('Equipped');
        return [...want.filter((n) => !on.some((m) => m === n || m.startsWith(n.replace(/Better$/, '')))).map((n) => `not marked as worn: ${n}`), ...(rows().length === all.split(',').length ? [] : ['a row went missing'])];
      });
      say(VPS[0], 'equip', f);
    }
    await page.context().close();
  };
  const jobs = [...['win', 'caps', 'loss'].filter((k) => KINDS.includes(k)).map((k) => [k, () => end(k)]), ...VPS.flatMap((v) => ['board', 'sheets'].filter((k) => KINDS.includes(k)).map((k) => [`${v} ${k}`, () => kinds[k](v)]))];
  await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) { const [n, j] = jobs.shift(); try { await j(); } catch (e) { bad++; console.log(`FAIL ${n}: ${e.message.split('\n').slice(0, 2).join(' ')}`); } } }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED of ${seen}` : `ALL PASS (${seen} screens)`);
  process.exit(bad ? 1 : 0);
})();
