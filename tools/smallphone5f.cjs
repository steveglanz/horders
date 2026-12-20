// Batch 16 step 5f (all-8 panel, 19 Dec 2026, small phone 320x568 + min-maxer at 430x932): three spots, shot and checked.
//   cd     an ability on cooldown: its count and its name don't overlap, and the name is not under the dark sweep
//   top    a named foe's frame with a long answer line, and a fight-intro card: how much of the top they cover
//   end    a win past the caps with 7 folded loot pieces: room for loot under the sticky buttons, and the opened
//          rows scroll clear of them
//   heal   a heal number has its own shape (italic, rises straight) beside a damage number
// Fails on a page error or a check below. Usage: npx vite build && node tools/smallphone5f.cjs <outDir>
//   (KINDS=cd,top,end,heal  SIZES=320x568,430x932  CB=1 turns Colour-blind danger colours on)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/smallphone5f');
fs.mkdirSync(out, { recursive: true });
const hero = fs.readFileSync(path.resolve('tools/heroes/hero-h10-keys.json'), 'utf8');
const dist = path.resolve('dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
const KINDS = process.env.KINDS ? process.env.KINDS.split(',') : ['cd', 'top', 'end', 'heal'];
const SIZES = (process.env.SIZES || '320x568,430x932').split(',').map((s) => { const [width, height] = s.split('x').map(Number); return { width, height }; });

(async () => {
  const b = await chromium.launch();
  let bad = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  for (const viewport of SIZES) for (const kind of KINDS) {
    const ctx = await b.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.addInitScript(([s, cb]) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.clear(); localStorage.setItem('horders.hero.v1', s); sessionStorage.setItem('seeded', '1');
      if (cb) localStorage.setItem('horders.display.v1', JSON.stringify({ palette: 'colorblind' }));
    }, [hero, !!process.env.CB]);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0&god=1`);
    await page.waitForFunction(() => !!window.__ember?.hub());
    await page.waitForTimeout(700);
    const tag = `${viewport.width}x${viewport.height}-${kind}`;
    const shot = (n = '') => page.screenshot({ path: path.join(out, `${tag}${n}.png`) });
    const startRun = async () => {
      await page.evaluate(() => { const hb = window.__ember.hub(); hb.dungeon = 'kiln'; hb.tier = 15; hb.render(); document.getElementById('startBtn').click(); });
      await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 20, null, { timeout: 30000 });
    };
    if (kind === 'cd') {
      await startRun();
      // Every ability's cooldown running (3-6 s, as in the panel's shot), then the run paused so each tile shows its count.
      await page.evaluate(() => { const s = window.__ember.scene(); const p = s.world.player; p.cds = [3.4, 4.6, 6.2, 5.1]; });
      await page.waitForTimeout(120);
      await page.evaluate(() => window.__ember.scene().scene.pause());
      await page.waitForTimeout(200);
      const r = await page.evaluate(() => [...document.querySelectorAll('#abilities .ab:not(.roll)')].map((t) => {
        const cd = t.querySelector('.cd'), n = t.querySelector('.n');
        if (!cd || !n || !cd.textContent.trim()) return { n: n?.textContent, cooling: false };
        const rg = document.createRange(); rg.selectNodeContents(cd); const c = rg.getBoundingClientRect();
        const rn = document.createRange(); rn.selectNodeContents(n); const nr = rn.getBoundingClientRect();
        const z = (e) => Number(getComputedStyle(e).zIndex) || 0;
        // The name sits above the count's dark sweep when it is painted over it (z-index), else the sweep dims it.
        return { n: n.textContent, cd: cd.textContent, cooling: true, gap: Math.round(nr.top - c.bottom), nameOver: z(n) > z(cd), name: n.scrollHeight <= n.clientHeight + 1 };
      }));
      await shot();
      const cool = r.filter((x) => x.cooling);
      ok(cool.length > 0 && cool.every((x) => x.gap >= 0 && x.nameOver && x.name), `(${tag}) count clear of the name ${JSON.stringify(r)}`);
    } else if (kind === 'top') {
      await startRun();
      // Straight into the Kiln Mother's room, so the target frame is up; then the panel's long answer line in its title.
      await page.evaluate(() => { const s = window.__ember.scene(); window.__uxEnd ??= s.onEnd; s.scene.restart({ opts: { seed: 7, invulnerable: true, cls: window.__ember.hero().cls ?? 'emberwright', dungeon: 'kiln', route: ['kilnMother'], tier: 10 }, hud: s.hud, onEnd: window.__uxEnd }); });
      await page.waitForTimeout(1500);
      await page.waitForFunction(() => window.__ember.scene()?.world?.state === 'running', null, { timeout: 120000 });
      await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.warp = 2; });
      await page.waitForFunction(() => !document.getElementById('target').hidden, null, { timeout: 120000, polling: 200 });
      await page.evaluate(() => { const s = window.__ember.scene(); s.warp = 0; s.scene.pause(); });
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => {
        // The panel's shot was a named foe (no tNext line, rank shown); this is the Kiln Mother's frame with both, the
        // worst case: name, rank and answer, the bar, and the next Fury step.
        document.getElementById('hud').classList.remove('vsboss');
        document.getElementById('tName').textContent = 'Spout';
        document.getElementById('tTitle').textContent = 'Hits from afar: keep moving';
        window.__ember.scene().hud.banner('The Jar and the Snuffers', 'Jar into your light.');
        const t = document.getElementById('target').getBoundingClientRect();
        const bn = document.getElementById('banner').getBoundingClientRect();
        const ti = document.getElementById('tTitle'), nm = document.getElementById('tName');
        const oneLine = Math.abs(ti.getBoundingClientRect().top - nm.getBoundingClientRect().top) < 6;
        return { targetTop: Math.round(t.top), targetBottom: Math.round(t.bottom), targetH: Math.round(t.height), bannerTop: Math.round(bn.top), bannerBottom: Math.round(bn.bottom), bannerH: Math.round(bn.height), oneLine, next: !document.getElementById('tNext').hidden };
      });
      await page.waitForTimeout(500);
      await shot();
      const H = viewport.height;
      // The small phone tester wanted "a thin strip": the frame plus the intro card end above 40% of the screen (a card
      // anchored low, over the action bar, as at 430x932 with party frames, is out of the top band); the
      // frame's name, rank and answer on one line, at most 64 px with the next-step line (77 px on 19 Dec without it).
      ok(r.oneLine && r.targetH <= (r.next ? 64 : 50) && r.bannerH <= 44 && (r.bannerTop >= H * 0.5 || (r.bannerBottom <= H * 0.4 && r.bannerTop >= r.targetBottom)), `(${tag}) top ${JSON.stringify(r)} of ${H}`);
    } else if (kind === 'end') {
      await startRun();
      const r = await page.evaluate(async () => {
        const sc = window.__ember.scene(); const w = sc.world; const hero = window.__ember.hero();
        w.victory = true; w.state = 'ended'; w.time = 111;
        const worn = new Set(Object.values(hero.equipped));
        const items = hero.inventory.filter((i) => !worn.has(i.id)).slice(-7);
        sc.scene.pause();
        sc.hud.showEnd(w, { heroXp: 0, items, levelsGained: 0, carriedEmbers: 22, keyFrom: 10, keyTo: 12, keyEmbers: 80 }, hero);
        const end = document.getElementById('end'); end.scrollTo(0, 0);
        await new Promise((res) => setTimeout(res, 600));
        const foot = document.querySelector('#end .end-foot').getBoundingClientRect();
        const loot = document.getElementById('rewards').getBoundingClientRect();
        const fold = document.querySelector('#rewards .lootFold');
        const firstRoom = Math.round(foot.top - loot.top);
        fold?.click();
        await new Promise((res) => setTimeout(res, 300));
        end.scrollTo(0, end.scrollHeight);
        await new Promise((res) => setTimeout(res, 300));
        const rows = [...document.querySelectorAll('#rewards .item')];
        const last = rows[rows.length - 1]?.getBoundingClientRect();
        const foot2 = document.querySelector('#end .end-foot').getBoundingClientRect();
        const btns = [...document.querySelectorAll('#end .end-foot button')].filter((x) => x.offsetParent).map((x) => ({ t: x.textContent, h: Math.round(x.getBoundingClientRect().height), cut: x.scrollWidth > x.clientWidth + 1 }));
        return { items: items.length, folded: !!fold, rows: rows.length, footH: Math.round(foot.height), firstRoom, lastBottom: Math.round(last?.bottom ?? -1), footTop: Math.round(foot2.top), btns };
      });
      await shot('-opened');
      await page.evaluate(() => { document.querySelector('#rewards .lootFold')?.click(); document.getElementById('end').scrollTo(0, 0); });
      await page.waitForTimeout(300);
      await shot();
      ok(r.rows >= 7 && r.lastBottom > 0 && r.lastBottom <= r.footTop, `(${tag}) last loot row ${r.lastBottom} clear of the footer at ${r.footTop}`);
      ok(r.btns.every((x) => x.h >= 44 && !x.cut), `(${tag}) footer buttons whole, 44 px+ ${JSON.stringify(r.btns)}`);
      if (viewport.height < 700) ok(r.footH <= 90, `(${tag}) footer ${r.footH} px tall (one row), loot gets ${r.firstRoom} px at first`);
      else console.log(`info (${tag}) footer ${r.footH} px, loot ${r.firstRoom} px at first`);
    } else if (kind === 'heal') {
      await startRun();
      const r = await page.evaluate(() => {
        const s = window.__ember.scene(); const p = s.world.player;
        s.healText(p.x, p.y, 14);
        s.floatText(p.x + 30, p.y, '68', '#ffffff', 14);
        const live = s.floats.filter((f) => f.life > 0);
        const heal = live.find((f) => f.txt.text.startsWith('+')), dmg = live.find((f) => f.txt.text === '68');
        return { heal: heal && { text: heal.txt.text, style: heal.txt.style.fontStyle, vx: heal.vx, color: heal.txt.style.color }, dmg: dmg && { style: dmg.txt.style.fontStyle, vx: dmg.vx } };
      });
      await page.waitForTimeout(150);
      await page.evaluate(() => window.__ember.scene().scene.pause());
      await shot();
      ok(!!r.heal && /italic/.test(r.heal.style) && r.heal.vx === 0 && !!r.dmg && !/italic/.test(r.dmg.style), `(${tag}) heal ${JSON.stringify(r)}`);
    }
    ok(errs.length === 0, `(${tag}) no page errors ${errs.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
