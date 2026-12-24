// Batch 17 step 11p, the raid testers' small leftovers, in the real build on a phone:
//   chips  a buff chip beside the Omens, the Map button or its Close button, and with a pick open: whole words, or left off
//   ding   the big mid-screen word ("Echo: Plate Shift") in a party, with and without a banner: off the party's names, the
//          boss's bar and the buttons, whole and on the screen
//   ilvl   a chest piece that goes up a level on you: the chest card and the loot list both name that level
// Usage: npm run build && node tools/smallfinds17s11p.cjs [outDir]   (DIST=<dir> KINDS=chips,ding,ilvl VIEWS=2d,3d SIZES=320x568,430x932)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted, holdPhase, pastWin } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/smallfinds17s11p'); fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist');
const KINDS = (process.env.KINDS || 'chips,ding,ilvl').split(',');
const VIEWS = (process.env.VIEWS || '2d,3d').split(','), SIZES = (process.env.SIZES || '320x568,320x568L,375x667L,430x932').split(',');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);

const BASE = JSON.parse(fs.readFileSync(path.join(__dirname, 'heroes/hero-t8.json'), 'utf8'));
// Worn pieces with one Forge level each, so a find takes that level on: iLvl 22 becomes 23 on you.
const FORGED = JSON.parse(fs.readFileSync(path.join(__dirname, 'heroes/matrix/emberwright/hero-t4.json'), 'utf8'));
FORGED.inventory = ['weapon', 'head', 'chest', 'hands', 'ring', 'trinket'].map((slot, k) => ({
  id: `i${k + 1}`, slot, rarity: 'rare', ilvl: 20, forged: 1, name: `Old ${slot}`, stats: [{ stat: 'power', value: 30 }, { stat: 'vitality', value: 90 }],
}));
// Every Kiln Treasure owned at its last rank, so the chest can't lead with a new one.
// Every Kiln Treasure owned at its last rank, so the chest can't lead with a new one.
for (const [id, slot] of [['tastersRing', 'ring'], ['kilnMothersMitts', 'hands'], ['stokersLastTongs', 'weapon']]) FORGED.inventory.push({ id: `t-${id}`, slot, rarity: 'epic', ilvl: 40, treasure: id, rank: 3, name: id, stats: [{ stat: 'vitality', value: 1 }] });
Object.assign(FORGED, { level: 15, maxTier: 10 }); // the Forge cap leaves room for that level
FORGED.equipped = Object.fromEntries(FORGED.inventory.slice(0, 6).map((i) => [i.slot, i.id]));

const HELP = () => {
  const T = window.__t = {};
  T.frames = (n) => new Promise((res) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : res()); f(); });
  T.words = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  T.up = (e) => !!e && !e.hidden && e.checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().height > 0;
  /** The chips whose words run past them, past the screen or under the Map button. */
  T.cut = () => {
    const map = document.getElementById('hallsMapBtn'), m = T.up(map) ? map.getBoundingClientRect() : null;
    return [...document.querySelectorAll('#buffs .buff')].filter(T.up).filter((c) => {
      // With "..." on, words are cut at the chip's padding, and their own box ends at the dots: measured with it off.
      const st = getComputedStyle(c), dots = st.textOverflow === 'ellipsis' ? (parseFloat(st.paddingRight) + parseFloat(st.borderRightWidth)) * (c.getBoundingClientRect().width / c.offsetWidth) : 0;
      c.style.textOverflow = 'clip'; const q = T.words(c), r = c.getBoundingClientRect(), b = { right: r.right - dots }; c.style.textOverflow = '';
      return q.right > b.right + 1 || q.right > innerWidth || (m && q.right > m.left && q.bottom > m.top && q.top < m.bottom);
    }).map((c) => c.textContent);
  };
};

async function one(b, kind, view, size) {
  const res = [], ok = (c, m) => res.push([!!c, `(${kind} ${view} ${size}) ${m}`]);
  const large = size.endsWith('L'), [W, H] = size.replace('L', '').split('x').map(Number), v3 = view === '3d';
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, reducedMotion: kind === 'ilvl' ? 'reduce' : 'no-preference' });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([h, l]) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); localStorage.setItem('horders.hero.v1', h); localStorage.setItem('horders.display.v1', JSON.stringify(l ? { text: 'large' } : {})); }, [JSON.stringify(kind === 'ilvl' ? FORGED : BASE), large]);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const shot = (n) => page.screenshot({ path: path.join(out, `${kind}-${view}-${size}-${n}.png`) });
  try {
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=${v3 ? 1 : 0}${kind === 'ilvl' ? '' : '&god=1'}`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(400);
    await page.evaluate(HELP);
    await page.evaluate((k) => { if (k === 'ilvl') { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 1; h.render(); } document.getElementById('startBtn').click(); }, kind);
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 90000 });
    const start = async (omens) => {
      await page.evaluate((n) => {
        window.__omens = n;
        const s = window.__ember.scene(); window.__old = s.world; s.scene.resume();
        const party = ['lumen', 'duskblade', 'emberwright'].map((cls) => ({ cls, name: `${{ lumen: 'Lumen', duskblade: 'Cutwick', emberwright: 'Emberwright' }[cls]} (bot)` }));
        s.scene.restart({ opts: { seed: 5, invulnerable: true, cls: 'bulwark', dungeon: 'smeltery', tier: 15, halls: true, omens: ['quickened', 'twiceFired', 'warded', 'volatileGround', 'sharedPain', 'kindledDead', 'offTheLeash'].slice(0, window.__omens), party, fillBots: 3 }, hud: s.hud, onEnd: () => {} });
      }, omens);
      await page.waitForFunction(() => window.__ember.scene().world !== window.__old, null, { timeout: 30000 });
      await runStarted(page, { ticks: 3 });
    };
    if (kind === 'chips') {
      const bad = []; let looks = 0; const chips = new Set();
      // The tester's row had six glyphs (the chip was 124 px wide); a Key run can have more, a low tier fewer.
      for (const n of [3, 6]) {
      await start(n);
      // A Ward and Anvil Skin that stay, as the tester's did, through a fight, its end, the map, and a pick.
      await page.evaluate(() => { const w = window.__ember.scene().world, step = w.step.bind(w); w.step = (...a) => { const r = step(...a); w.player.ward = 55; w.player.bastionT = window.__two ? 5 : 0; return r; }; });
      const look = async (at) => { for (let i = 0; i < 7; i++) { await page.evaluate(() => window.__t.frames(3)); const q = await page.evaluate(() => [window.__t.cut(), [...document.querySelectorAll('#buffs .buff')].filter(window.__t.up).map((c) => c.textContent), window.__t.up(document.getElementById('omenChips'))]); if (i > 3) { looks++; q[1].forEach((c) => chips.add(`${at}: ${c}`)); if (q[0].length) bad.push(`${at}: ${q[0].join(', ')}`); } } await shot(at.replace(/ /g, '-')); };
      for (const two of [false, true]) {
        const t = `${two ? ' two' : ''} ${n} omens`;
        await page.evaluate((v) => { window.__two = v; window.__ember.scene().world.__held = undefined; }, two);
        await holdPhase(page, 'fight'); await look(`fight${t}`);
        await page.evaluate(() => { const w = window.__ember.scene().world; clearInterval(w.__pick); w.__pick = 1; });
        await holdPhase(page, 'cleared'); await look(`between${t}`);
        await page.evaluate(() => { const w = window.__ember.scene().world; w.state = 'running'; }); await page.waitForTimeout(150); await page.locator('#hallsMapBtn').tap(); await look(`map${t}`);
        await page.locator('#hallsMapBtn').tap(); await page.evaluate(() => { const w = window.__ember.scene().world; w.player.pendingLevels = 1; w.state = 'draft'; w.choices = [{ id: 'thickHide', nextRank: 1 }]; }); await look(`pick${t}`);
        await page.evaluate(() => { const s = window.__ember.scene(); while (s.world.state === 'draft' && s.world.choicesOf(0).length) s.pick(0); });
        await page.waitForTimeout(300);
      }
      }
      ok(looks >= 40 && [...chips].some((c) => /Ward 55/.test(c)) && !bad.length, `${bad.length} of ${looks} looks have a cut chip ${JSON.stringify([...new Set(bad)])} | seen ${JSON.stringify([...chips])}`);
    }
    if (kind === 'ding') {
      await start(3);
      await page.evaluate(() => window.__ember.scene().world.hallsEnterBoss());
      await page.waitForFunction(() => { const w = window.__ember.scene().world; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w.state === 'running' && w.bossIndex >= 0 && w.phase === 'fight'; }, null, { timeout: 60000, polling: 100 });
      if (v3) await page.waitForFunction(() => window.__ember.look3d(), null, { timeout: 90000 });
      await page.waitForTimeout(600);
      const r = await page.evaluate(async () => {
        const T = window.__t, s = window.__ember.scene(), h = s.hud, d = document.getElementById('ding'), bad = [], hidden = []; let n = 0;
        const line = () => { h.clearBanner(); h.banner('Phase 3: Meltdown', 'His plate cracks: hit him anywhere. The heat keeps rising'); };
        for (const [with_, up] of [['alone', () => h.clearBanner()], ['a banner', line], ['a banner after', null]]) for (const id of ['shift', 'mill', 'long']) {
          h.clearBanner(); await T.frames(4); up?.(); await T.frames(4);
          if (id === 'long') h.ding('Playing for the Boss chest'); else s.handleEvents([{ type: 'echo', id }]);
          if (!up) line();
          d.style.animation = 'none'; d.style.opacity = '1'; await T.frames(5); // still, so it is measured at its own size
          n++;
          const words = [...d.childNodes].length ? T.words(d) : d.getBoundingClientRect();
          const tag = `${d.textContent} (${with_})`;
          if (getComputedStyle(d).visibility === 'hidden' || !d.classList.contains('show')) hidden.push(tag);
          else {
            // (Step 5zzzp: in a fight the word speaks from the foe frame's own place.)
            const on = ['party', ...(d.classList.contains('head') ? [] : ['target']), 'actionbar', 'banner'].filter((k) => { const e = document.getElementById(k); if (!T.up(e) || (k === 'banner' && (!e.classList.contains('show') || e.classList.contains('hush')))) return false; const q = k === 'banner' ? T.words(e) : e.getBoundingClientRect(); return Math.min(q.right, words.right) - Math.max(q.left, words.left) > 1 && Math.min(q.bottom, words.bottom) - Math.max(q.top, words.top) > 1; });
            if (on.length || words.left < 0 || words.right > innerWidth) bad.push(`${tag} ${on.length ? `over ${on.join(' and ')}` : 'off the screen'} at ${[words.left, words.top, words.right, words.bottom].map(Math.round)}`);
          }
          if (id === 'shift') { T.shots = (T.shots ?? 0) + 1; }
          d.style.animation = d.style.opacity = '';
        }
        h.clearBanner(); await T.frames(4); s.handleEvents([{ type: 'echo', id: 'shift' }]); d.style.animation = 'none'; d.style.opacity = '1'; await T.frames(4);
        return { n, bad, hidden, party: T.up(document.getElementById('party')) };
      });
      await shot('echo');
      ok(r.party && r.n === 9 && !r.bad.length, `${r.bad.length} of ${r.n} covered or cut ${JSON.stringify(r.bad)} | left out: ${JSON.stringify(r.hidden)}`);
      ok(!r.hidden.some((t) => /alone/.test(t)), 'with no banner up it always shows');
    }
    if (kind === 'ilvl') {
      await page.waitForFunction(() => { const w = window.__ember.scene()?.world; return w?.state === 'running' || w?.state === 'draft'; }, null, { timeout: 60000 });
      await page.evaluate(() => { const w = window.__ember.scene().world; w.runDrops.push({ id: `i${w.nextItemId++}`, slot: 'chest', rarity: 'epic', ilvl: 22, name: 'The Spare Back Plate', stats: [{ stat: 'power', value: 260 }] }); });
      await page.waitForFunction(() => {
        const s = window.__ember.scene(); const w = s?.world; if (!w) return false;
        s.autopilot = true; s.autoPick = true; s.warp = 10;
        for (const h of w.heroes) h.player.hp = h.player.maxHp;
        for (const e of w.enemies) if (e.alive && e.hp > 1) e.hp = 1;
        if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
        return !document.querySelector('#end').hidden;
      }, null, { timeout: 120000, polling: 100 });
      await page.waitForTimeout(400);
      await page.locator('#winflow').click({ position: { x: 20, y: 20 } }); await page.waitForTimeout(300);
      await page.locator('#winflow .wf-chest').click(); await page.waitForTimeout(600);
      const card = await page.evaluate(() => document.querySelector('#winflow .wf-up')?.textContent ?? ''); await shot('card');
      await pastWin(page);
      const r = await page.evaluate(() => {
        const T = window.__t, el = [...document.querySelectorAll('#rewards .item')].find((e) => /Spare Back Plate/.test(e.textContent)), il = el?.querySelector('.il');
        el?.scrollIntoView({ block: 'center' });
        const q = il && T.words(il), b = el?.getBoundingClientRect(), nm = el && T.words(el.querySelector('.nm'));
        return { il: il?.textContent, fits: !!q && q.right <= b.right && q.left >= b.left && !(q.left < nm.right - 1 && q.top < nm.bottom - 1 && q.bottom > nm.top + 1), others: [...document.querySelectorAll('#rewards .item .il')].map((e) => e.textContent) };
      });
      await shot('list');
      ok(/iLvl 20 to 23/.test(card), `the chest card names the level it has on you (${card})`);
      ok(/22/.test(r.il ?? '') && /23/.test(r.il ?? '') && r.fits, `the list names both ${JSON.stringify(r)}`);
    }
  } catch (e) { ok(false, e.message.split('\n')[0]); await shot('error').catch(() => {}); }
  ok(!errs.length, `no page errors ${errs.slice(0, 2).join(' | ')}`);
  await ctx.close();
  return res;
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let fails = 0;
  // Chips and the end screen are the same page elements in both views, and only a 320 px row is tight.
  const todo = KINDS.flatMap((k) => VIEWS.filter((v) => k === 'ding' || v === VIEWS[0]).flatMap((v) => SIZES.filter((s) => k === 'ding' || process.env.SIZES || (k === 'ding' ? v === '2d' || s !== '375x667L' && s !== '320x568' : s.startsWith('320'))).map((s) => [k, v, s])));
  // Three pages at a time: more starve each other on a small machine.
  await Promise.all([0, 1, 2].map(async () => { for (let q; (q = todo.shift());) for (const [c, m] of await one(b, ...q)) { console.log(`${c ? 'ok    ' : 'FAILED'} ${m}`); if (!c) fails++; } }));
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  await b.close(); srv.close(); process.exit(fails ? 1 : 0);
})();
