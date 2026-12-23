// Batch 17 step 11e (panel, 23 Dec 2026): a call in a fight speaks to the hero you play. In the real build, 2D, at
// 430x932 and 320x568 with Large text, one class at a time in a bot party: the sim's own cast is started and the line
// that shows is read off the banner.
//   call    Anvilfall, Stamp and Ladle Pour on you and on a friend, and the Choir of Iron: names only this hero's skills
//           (step 5zzzv: with your skills cooling it says which one to keep; Cousin Fork's Bellow Slam too)
//   loss    felled by each of those blows, the loss screen's front says what to do about it, whole (step 5zzzv)
//   ebb     the Wrackline's Ebb says the water hurts you
//   mirror  a Glass Warden's frame says "Returns your hits" whole, and your own hit coming back says so
//   armor   Dowager Bellows' frame says "Armor", not "Temper", and a tap explains it
// Fails on a page error, a cut line or a check below. Usage: npx vite build && node tools/herowords17s11e.cjs <outDir>
//   (KINDS=, SIZES=430x932,320x568, CLS=, DIST=<dir> to test another build: main fails)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { runStarted } = require('./runlib.cjs');
const out = path.resolve(process.argv[2] || '/tmp/herowords17s11e');
fs.mkdirSync(out, { recursive: true });
const HERO = fs.readFileSync(path.resolve('tools/heroes/hero-t4.json'), 'utf8');
const dist = path.resolve(process.env.DIST || 'dist');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const KINDS = (process.env.KINDS || 'call,loss,ebb,mirror,armor').split(',');
const SIZES = (process.env.SIZES || '430x932,320x568').split(',');
const CLS = (process.env.CLS || 'bulwark,lumen,emberwright,duskblade,slagbinder').split(',');
const mates = (cls) => ['bulwark', 'lumen', 'emberwright', 'duskblade'].filter((c) => c !== cls).slice(0, 3).map((c) => ({ cls: c, name: `${{ bulwark: 'Bulwark', lumen: 'Lumen', emberwright: 'Emberwright', duskblade: 'Cutwick' }[c]} (bot)` }));

async function one(b, size) {
  const [W, H] = size.split('x').map(Number);
  const res = []; const ok = (c, m) => { res.push(c); console.log(`${c ? 'ok    ' : 'FAILED'} ${size} ${m}`); };
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await ctx.addInitScript(([sv, large]) => { localStorage.setItem('horders.hero.v1', sv); localStorage.setItem('horders.display.v1', JSON.stringify(large ? { text: 'large' } : {})); }, [HERO, W < 400]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => ok(false, `page error: ${e.message}`));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?hd2d=0&seed=5`);
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('startBtn').click());
  await runStarted(page);
  const start = async (o) => {
    await page.evaluate((opts) => { const s = window.__ember.scene(); s.scene.restart({ opts: { seed: 5, invulnerable: true, ...opts }, hud: s.hud, onEnd: () => {} }); }, o);
    await page.waitForTimeout(400);
    await runStarted(page, { ticks: 60 });
  };
  /** The banner as a player reads it, once `title` shows; `cut` when any of its words run out of the box or the screen. */
  const banner = async (title) => {
    await page.waitForFunction((t) => document.getElementById('banner').classList.contains('show') && document.getElementById('bannerTitle').textContent.startsWith(t), title, { timeout: 8000 }).catch(() => {});
    return page.evaluate(() => {
      const s = document.getElementById('bannerSub'), r = document.createRange(); r.selectNodeContents(s); const q = r.getBoundingClientRect();
      return { title: document.getElementById('bannerTitle').textContent, sub: s.textContent, cut: s.scrollHeight > s.clientHeight + 2 || q.right > innerWidth + 1 || q.left < -1 };
    });
  };
  const shot = (n) => page.screenshot({ path: path.join(out, `${size}-${n}.png`) });
  if (KINDS.includes('call')) {
    for (const cls of CLS) for (const [place, tier, boss, cast, name, field] of [['hammerdeep', 6, 'ondrel', 'anvilfall', 'Anvilfall', 'anvilTarget'], ['pressworks', 10, 'oskel', 'stamp', 'Stamp', 'stampTarget'], ['crucible', 8, 'grandmotherSlag', 'ladlePour', 'Ladle Pour', 'ladleTarget'], ['ashvents', 9, 'ysmeret', 'bellowSlam', 'Bellow Slam', 'bellowTarget'], ['hammerdeep', 6, 'ondrel', 'choir', 'Choir of Iron', '']]) {
      await start({ cls, dungeon: place, tier, route: [boss], fillBots: 3, party: mates(cls) });
      await page.waitForFunction(() => window.__ember.scene().world.bossIndex >= 0, null, { timeout: 30000 });
      // (2: on you with every skill cooling, batch 16 step 5zzzv: the guard to keep for the next one.)
      for (const on of field ? [0, 1, 2] : [0]) {
        const mine = await page.evaluate(({ cast, name, field, on }) => {
          const w = window.__ember.scene().world, i = w.bossIndex;
          w.cancelCast(i); w.player.heat = 100; w.player.cds = w.player.cds.map(() => (on === 2 ? 30 : 0)); w.player.gcd = 0; window.__ember.scene().forkWords.said.clear();
          if (field) w[field] = on % 2;
          // Started inside a step, so its event reaches the page like any other.
          const step = w.step.bind(w);
          w.step = (inp) => { step(inp); w.step = step; w.startCast(i, cast, name, 2.5, false); };
          return w.abilities.map((a) => a.name);
        }, { cast, name, field, on });
        const got = await banner(name);
        const named = ['Anvil Skin', 'Cooling Shell', 'Muster', 'Canopy', 'Gather'].filter((s) => got.sub.includes(s));
        ok(got.title.startsWith(name) && got.sub && !/Tanks:|Healers:/.test(got.sub) && named.every((s) => mine.includes(s)) && !got.cut, `${cls} ${name}${field ? ['', ' on a friend', ' on you, skills cooling'][on] || (field ? ' on you' : '') : ''}: "${got.sub}"${got.cut ? ' CUT' : ''}`);
        if (cls === 'bulwark' || cls === 'emberwright') await shot(`${cls}-${cast}-${on}`);
        await page.waitForTimeout(300);
      }
    }
  }
  if (KINDS.includes('loss')) {
    for (const [place, tier, boss, cast, name, field] of [['ashvents', 9, 'ysmeret', 'bellowSlam', 'Bellow Slam', 'bellowTarget'], ['hammerdeep', 6, 'ondrel', 'anvilfall', 'Anvilfall', 'anvilTarget'], ['pressworks', 10, 'oskel', 'stamp', 'Stamp', 'stampTarget'], ['crucible', 8, 'grandmotherSlag', 'ladlePour', 'Ladle Pour', 'ladleTarget']]) {
      await start({ cls: 'bulwark', dungeon: place, tier, route: [boss], fillBots: 3, party: mates('bulwark'), unlockLevel: 10 });
      await page.waitForFunction(() => window.__ember.scene().world.bossIndex >= 0, null, { timeout: 30000 });
      await page.evaluate(({ cast, name, field }) => {
        const s = window.__ember.scene(), w = s.world, step = w.step.bind(w); let k = 0;
        w.step = (inp) => {
          step(inp);
          if (k++ === 0) { w.invulnerable = false; w.cancelCast(w.bossIndex); w[field] = 0; w.player.tells = 9; w.player.dodges = 2; w.startCast(w.bossIndex, cast, name, 0.5, false); }
          for (let i = 0; i < w.heroes.length; i++) w.heroData(i).player.hp = Math.min(w.heroData(i).player.hp, i ? 0 : 1);
        };
      }, { cast, name, field });
      const done = await page.waitForFunction(() => window.__ember.scene().world.state === 'ended', null, { timeout: 20000 }).then(() => true, () => false);
      await page.evaluate(() => { const s = window.__ember.scene(); s.hud.showEnd(s.world, { heroXp: 120, items: [], levelsGained: 0, carriedEmbers: 6 }, window.__ember.hero()); });
      await page.waitForTimeout(1500);
      const got = await page.evaluate(() => { const e = document.querySelector('#lossflow .lf-tip span'), r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(); return { tip: e.textContent, seen: q.height > 0, cut: q.left < -1 || q.right > innerWidth + 1 || q.bottom > innerHeight + 1 }; });
      ok(done && got.seen && !got.cut && got.tip.startsWith(`You can't dodge ${name}.`) && /Save Anvil Skin/.test(got.tip), `felled by ${name}: "${got.tip}"${got.cut ? ' CUT' : ''}`);
      await shot(`loss-${cast}`);
    }
  }
  if (KINDS.includes('ebb')) {
    await start({ cls: 'emberwright', dungeon: 'wrackline', tier: 5, halls: true });
    await page.evaluate(() => { const w = window.__ember.scene().world, step = w.step.bind(w); w.step = (inp) => { step(inp); w.step = step; w.events.push({ type: 'castStart', index: Math.max(0, w.bossIndex), id: 'ebb', name: 'The Ebb' }); }; });
    const got = await banner('The Ebb');
    ok(/hurts you/.test(got.sub) && !got.cut, `The Ebb: "${got.sub}"${got.cut ? ' CUT' : ''}`);
    await shot('ebb');
  }
  /** The foe frame's state words, and whether they fit it whole. */
  const frame = () => page.evaluate(() => { const e = document.getElementById('tPhase'); const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(), box = document.getElementById('target').getBoundingClientRect(); return { text: e.textContent, tip: e.getAttribute('data-tip') || '', cut: q.right > box.right + 1 || q.left < box.left - 1 || q.right > innerWidth, tall: q.height }; });
  if (KINDS.includes('mirror')) {
    await start({ cls: 'emberwright', dungeon: 'foundry', tier: 2, route: ['glass'] });
    await page.waitForFunction(() => window.__ember.scene().world.enemies.some((e) => e.alive && e.kind === 'glassWarden'), null, { timeout: 30000 });
    await page.evaluate(() => {
      const w = window.__ember.scene().world; const e = w.enemies.find((q) => q.alive && q.kind === 'glassWarden');
      for (const o of w.enemies) if (o.alive && o !== e) o.alive = false;
      e.maxHp = e.hp = 1e6; e.stunT = 0; window.__up = setInterval(() => { e.aux2 = 3; e.castId = ''; e.abilityT = 9; }, 20);
    });
    await page.waitForFunction(() => /hits|Mirrored/.test(document.getElementById('tPhase').textContent), null, { timeout: 10000 }).catch(() => {});
    const f = await frame();
    ok(/Returns your hits/.test(f.text) && !f.cut && f.tip.includes('comes back'), `Mirror Ward frame: "${f.text}"${f.cut ? ' CUT' : ''}, tip "${f.tip}"`);
    const line = await page.evaluate(async () => {
      const s = window.__ember.scene(), w = s.world; w.invulnerable = false; w.player.maxHp = w.player.hp = 400;
      const step = w.step.bind(w); w.step = (inp) => { step(inp); w.step = step; w.hurtPlayer(60, -1, false, 'its Mirror Ward'); };
      for (let k = 0; k < 60; k++) { await new Promise((r) => requestAnimationFrame(r)); const t = s.floats.find((q) => q.life > 0 && /Mirror Ward|came back/.test(q.txt.text)); if (t) { const b = t.txt.getBounds(), v = s.cameras.main.worldView; return { text: t.txt.text, cut: b.left < v.left - 1 || b.right > v.right + 1 }; } }
      return { text: '', cut: false };
    });
    await shot('mirror');
    ok(/^Your hits came back/.test(line.text) && !line.cut, `your own hit: "${line.text}"${line.cut ? ' CUT' : ''}`);
    await page.evaluate(() => clearInterval(window.__up));
  }
  if (KINDS.includes('armor')) {
    await start({ cls: 'duskblade', dungeon: 'foundry', tier: 2, route: ['maelra'] });
    await page.waitForFunction(() => window.__ember.scene().world.bossIndex >= 0, null, { timeout: 30000 });
    await page.evaluate(() => { window.__ember.scene().world.temper = 3; });
    await page.waitForFunction(() => /×3/.test(document.getElementById('tPhase').textContent), null, { timeout: 5000 }).catch(() => {});
    const f = await frame();
    ok(/Armor ×\d/.test(f.text) && !f.cut && /steam vent/.test(f.tip), `Dowager Bellows' frame: "${f.text}"${f.cut ? ' CUT' : ''}, tip "${f.tip}"`);
    await shot('armor');
  }
  await ctx.close();
  return res;
}
(async () => {
  const b = await chromium.launch();
  const all = (await Promise.all(SIZES.map((s) => one(b, s)))).flat();
  const bad = all.filter((c) => !c).length;
  console.log(bad ? `${bad} FAILED of ${all.length}` : `ALL PASS (${all.length})`);
  await b.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
