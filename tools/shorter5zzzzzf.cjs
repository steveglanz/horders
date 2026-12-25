// Batch 16 step 5zzzzzf (5zzzzze panel, 24 Dec 2026): how many lines of words "More about this delve" and the gear card show
// before a scroll, and that what left them is one tap away.
//   win    a party win below the caps      key   a won Key past the caps     loss  a lost delve
//   tip    a Treasure on the Hero page     worn  its card in the Bags        spare a spare piece's card beside the worn one
// Usage: npm run build && node tools/shorter5zzzzzf.cjs <outDir>   (KINDS=  SIZES=320,430  DIST=<dir>  DSF=2  COUNT=1: only count, for an
// older build). Under a minute.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/shorter5zzzzzf');
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve(process.env.DIST || 'dist'), COUNT = process.env.COUNT === '1';
const save = (f) => fs.readFileSync(path.join(__dirname, 'heroes', f), 'utf8');
const T8 = save('hero-t8.json'), KEYS = save('hero-h10-keys.json');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const KINDS = (process.env.KINDS || 'win,key,loss,tip,worn,spare').split(','), SIZES = (process.env.SIZES || '320,430').split(',');
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

async function open(b, [W, H], hero) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +(process.env.DSF || 1), isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  await ctx.route(/challenges\.cloudflare\.com/, (r) => r.abort());
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.addInitScript(([s, l]) => { localStorage.setItem('horders.hero.v1', s); localStorage.setItem('horders.display.v1', JSON.stringify(l ? { text: 'large' } : {})); }, [hero, W < 390]);
  const page = await ctx.newPage(); page.errs = []; page.on('pageerror', (e) => page.errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&god=1&hd2d=0`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(600);
  return page;
}

/** In the page: the lines of words in `root` a player sees without a scroll, top to bottom, buttons of `skip` left out. */
function lines(root, skip) {
  const el = document.querySelector(root), foot = document.querySelector('#end:not([hidden]) .end-foot')?.getBoundingClientRect().top ?? innerHeight;
  // (Words under a sheet's buttons don't count.)
  const seen = (p, q) => { if (root === '#tip') return true; const h = document.elementFromPoint(q.left + Math.min(4, q.width / 2), (q.top + q.bottom) / 2); return !!h && (p.contains(h) || h.contains(p)); };
  const rows = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode, p = n.parentElement;
    if (!n.textContent.trim() || p.closest(skip) || !p.checkVisibility({ visibilityProperty: true })) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    for (const q of r.getClientRects()) if (q.width > 1 && q.top >= -1 && q.bottom <= foot + 1 && seen(p, q)) rows.push((q.top + q.bottom) / 2);
  }
  rows.sort((a, b) => a - b);
  return rows.filter((y, k) => !k || y - rows[k - 1] > 5).length;
}

const item = (k, slot, rarity, name) => ({ id: `zz${k}`, slot, rarity, ilvl: rarity === 'common' ? 1 : 60, name, stats: [{ stat: 'power', value: rarity === 'common' ? 0.1 : 90 }] });
const ENDS = {
  win: { hero: T8, place: 'hammerdeep', tier: 5, won: true, items: [item(0, 'weapon', 'epic', 'Wedging Mallet'), item(1, 'head', 'common', 'Glazed Half-Mask'), item(2, 'ring', 'common', 'Pewter Band')], more: { heroXp: 344, carriedEmbers: 18, embersGained: 138, cacheOpened: true, cacheWins: 1, blueprint: 'grudge', collectionRewards: [{ name: 'Ventwalker set', embers: 80, title: 'the Ventwalker' }], achievements: [{ id: 'twiceBurned', name: 'Twice-Burned', embers: 40, title: 'Twice-Burned' }] } },
  key: { hero: KEYS, place: 'kiln', tier: 15, won: true, items: [item(0, 'ring', 'common', 'Pewter Band'), item(1, 'head', 'common', 'Glazed Half-Mask')], more: { heroXp: 0, carriedEmbers: 30, embersGained: 232, cacheOpened: true, cacheWins: 1, treasures: [{ treasure: 'queensQuilt', rank: 3, ilvl: [46, 47], embers: 50 }], keyFrom: 19, keyTo: 20, keyEmbers: 152, keyCapUp: 1 } },
  loss: { hero: T8, place: 'hammerdeep', tier: 5, won: false, items: [item(0, 'ring', 'common', 'Pewter Band')], more: { heroXp: 90, carriedEmbers: 7, embersGained: 7 } },
};

async function end(page, kind) {
  const e = ENDS[kind];
  await page.evaluate(([d, t]) => { const h = window.__ember.hub(); h.fillBots = true; h.dungeon = d; h.tier = t; h.render(); document.getElementById('startBtn').click(); }, [e.place, e.tier]);
  await runStarted(page, { ticks: 3, timeout: 90000 });
  await page.evaluate(async (e) => {
    const s = window.__ember.scene(), w = s.world, h = window.__ember.hero(); s.scene.pause();
    w.heroes.forEach((_, k) => { if (k !== w.acting) w.heroes[k].damageDealt = 60000 + 9000 * k; }); w.damageDealt = 35324;
    Object.assign(w.player, { tells: 53, dodges: 48, interrupts: 5, castsMissed: 5, hurtBy: { 'Kiln Heat': 530, 'Fire Rings': 400 } });
    if (!e.won) { w.player.lastHurtBy = 'Kiln Heat'; }
    w.victory = e.won; w.state = 'ended';
    s.hud.showEnd(w, { levelsGained: 0, embers: 0, items: e.items, achievements: [], collectionNew: [], collectionRewards: [], ...e.more }, h);
    document.querySelectorAll('#winflow, #lossflow').forEach((q) => { q.hidden = true; });
    const x = document.getElementById('end'); x.hidden = false; x.classList.remove('flowing'); document.body.classList.remove('wf-on', 'lf-on');
    if (!x.classList.contains('more')) document.getElementById('endMore').click();
    await new Promise((r) => setTimeout(r, 900));
  }, e);
  return '#end .endwrap';
}

const CARDS = {
  tip: async (page) => { await page.evaluate(() => { const h = window.__ember.hub(); h.go('hero'); }); await page.waitForTimeout(400); await page.evaluate(() => { const e = document.querySelector('.slot[data-slot="hands"]'); e.scrollIntoView({ block: 'center' }); }); await page.waitForTimeout(400); await page.locator('.slot[data-slot="hands"]').tap(); return '#tip'; },
  worn: async (page) => { await page.evaluate(() => { const h = window.__ember.hub(); h.openBag(); h.openItem(window.__ember.hero().equipped.hands); }); return '#sheet .sheet-panel'; },
  spare: async (page) => { await page.evaluate(() => { const h = window.__ember.hub(), me = window.__ember.hero(); me.inventory.push({ id: 'zs', slot: 'chest', rarity: 'rare', ilvl: 30, name: 'Banded Kilnplate', stats: [{ stat: 'power', value: 40 }, { stat: 'swiftness', value: 7 }, { stat: 'reach', value: 17 }] }); h.openBag(); h.openItem('zs'); }); return '#sheet .sheet-panel'; },
};

(async () => {
  const b = await chromium.launch();
  const todo = KINDS.flatMap((k) => SIZES.map((s) => [k, s === '320' ? [320, 568] : [430, 932]]));
  await Promise.all([0, 1, 2, 3].map(async () => {
    while (todo.length) {
      const [k, size] = todo.shift(), tag = `${size.join('x')}${size[0] < 390 ? ' Large' : ''} ${k}`;
      try {
        const page = await open(b, size, ENDS[k]?.hero ?? KEYS);
        const root = ENDS[k] ? await end(page, k) : await CARDS[k](page);
        await page.waitForTimeout(600);
        const n = await page.evaluate(`(${lines})(${JSON.stringify(root)}, '.end-foot, .sheet-acts')`);
        await page.screenshot({ path: path.join(out, `${k}-${size[0]}.png`) });
        console.log(`lines ${tag}: ${n}`);
        if (!COUNT) {
          const r = await page.evaluate(([root, isEnd]) => {
            const el = document.querySelector(root), shut = [...el.querySelectorAll('details')].filter((d) => d.checkVisibility() && !d.open);
            const small = shut.filter((d) => d.querySelector('summary').getBoundingClientRect().height < 43.5).map((d) => d.textContent.slice(0, 20));
            const face = el.innerText, out = {};
            if (root !== '#tip') shut.forEach((d) => d.querySelector('summary').click());
            const all = el.innerText;
            return { small, folds: shut.length, face, all, wide: isEnd ? document.getElementById('end').scrollWidth - innerWidth : 0 };
          }, [root, !!ENDS[k]]);
          await page.waitForTimeout(400);
          await page.screenshot({ path: path.join(out, `${k}-${size[0]}-open.png`), fullPage: false });
          const has = { win: [/Your damage/, /You did \d+% of party damage/, /\+138/, /Hero level/], key: [/Your damage/, /Key up to \+20/, /took a better copy/], loss: [/Felled by/], tip: [/Treasure, rank 3 of 3 · Wrackrider set/], worn: [/Treasure, rank 3 of 3 · Wrackrider set/], spare: [/Wearing now/, /(Better|A trade|A poor trade|Weaker): /] }[k];
          const later = { win: [/48 of 53/, /Ventwalker/, /Twice-Burned/, /Weekly Cache/, /Slain/, /Run level/, /Fights cleared/], key: [/48 of 53/, /The Key paid \+152/, /New best Key here/], loss: [/48 of 53/, /Hurt most by/], tip: [], worn: [/Planted/, /Upgrade to|Refire to/], spare: [/Banked Heart/, /Upgrade to|Equip it/] }[k];
          const miss = [...has.filter((x) => !x.test(r.face)).map((x) => `not on the page: ${x}`), ...later.filter((x) => x.test(r.face)).map((x) => `still on the page: ${x}`), ...later.filter((x) => !x.test(r.all)).map((x) => `lost: ${x}`), ...(k === 'tip' ? [] : r.small.map((x) => `small row: ${x}`)), ...(r.wide > 1 ? ['sideways scroll'] : []), ...page.errs];
          ok(!miss.length, `(${tag}) ${miss.join(' | ') || `${r.folds} rows that open`}`);
        }
        await page.context().close();
      } catch (e) { ok(false, `(${tag}) ${e.message.split('\n')[0]}`); }
    }
  }));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
