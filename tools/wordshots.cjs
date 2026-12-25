// Batch 15 step 13e (19 Dec 2026 panel, W2): the words six testers met with no explanation, shot at 320x568 and 430x932.
//   frame  the foe frame (#target) with every job line (JOB_LINE) in turn: the line fits beside the name, no "…" cut
//   heat   the resource bar: "skills spend it" fits, and "fire hits ×2!" in Overheat
//   bags   the first Bags open shows the lit Gear score / set line; it is gone once the Bags close and open again
//   boss   the end screen's world boss card reads "You hit 4,000" in gold, not a red "−4,000"
// Fails on a page error or a check below. Usage: npx vite build && node tools/wordshots.cjs tools/heroes/phone/kid-l9.json <outDir>
// (a hero with set pieces in the bag: that one, or any save with some). KINDS=a,b to pick.
// The heat and bags words show in a hero's first five delves only (mystery.md), so the save's `runs` must be under 5.
const { chromium } = require('playwright');
const { runStarted, shot: take } = require('./runlib.cjs');
const http = require('http'), fs = require('fs'), path = require('path');
const heroFile = process.argv[2]; const out = path.resolve(process.argv[3] || 'tools/shots');
fs.mkdirSync(out, { recursive: true });
const hero = fs.readFileSync(heroFile, 'utf8');
const dist = path.resolve('dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
const KINDS = process.env.KINDS ? process.env.KINDS.split(',') : ['frame', 'heat', 'bags', 'boss'];
const JOBS = ['Charges: step aside', 'Big hits: keep clear', 'Casts: Quench it mid-cast', 'Hits from afar: keep moving', 'Heals foes: break it first', 'Comes in numbers', 'Bursts: lead it away', 'Shield in front: go round'];
const NAMES = ['Hound', 'Hoarfrost Weaver', 'Sluice Crawler'];

(async () => {
  const b = await chromium.launch();
  let bad = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  for (const viewport of [{ width: 320, height: 568 }, { width: 430, height: 932 }]) for (const kind of KINDS) {
    const ctx = await b.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    let save = hero;
    if (kind === 'bags') { const h = JSON.parse(hero); h.tipsSeen = (h.tipsSeen ?? []).filter((t) => t !== 'bags'); save = JSON.stringify(h); }
    await ctx.addInitScript((h) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('horders.hero.v1', h); sessionStorage.setItem('seeded', '1'); } }, save);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=5&hd2d=0&god=1`);
    await page.waitForFunction(() => !!window.__ember?.hub());
    await page.waitForTimeout(700);
    const tag = `${viewport.width}x${viewport.height}-${kind}`;
    const shot = (n = '') => take(page, { path: path.join(out, `${tag}${n}.png`) });
    const startRun = async () => {
      await page.evaluate(() => { const h = window.__ember.hub(); h.dungeon = 'kiln'; h.tier = 1; h.render(); document.getElementById('startBtn').click(); });
      await runStarted(page);
    };

    if (kind === 'frame') {
      // A real elite on the frame first (the run's own targeting), then every job line on it in turn.
      await startRun();
      // Walk the hero (teleport) to the nearest tough foe (or put a Spout beside it), so the run's own targeting puts it on the frame.
      await page.evaluate(() => {
        const w = window.__ember.scene().world; const p = w.player;
        const e = w.enemies.filter((x) => x.alive && x.def.rank !== 'normal').sort((a, c) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(c.x - p.x, c.y - p.y))[0];
        if (e) { p.x = e.x + 90; p.y = e.y; } else w.spawn('emberSpitter', p.x + 90, p.y); // the Kiln's rooms wake as you walk in: a Spout beside you
      });
      await page.waitForFunction(() => !document.getElementById('target').hidden, null, { timeout: 30000 }).catch(() => {});
      const real = await page.evaluate(() => ({ shown: !document.getElementById('target').hidden, name: document.getElementById('tName').textContent, title: document.getElementById('tTitle').textContent }));
      await page.evaluate(() => window.__ember.scene().scene.pause());
      await shot('-real');
      ok(real.shown && !/^(Charger|Caster|Brute|Swarm|Spitter|Mender|Bomber|Shielder)$/.test(real.title), `(${tag}) live frame: "${real.name}" / "${real.title}"`);
      for (const nm of NAMES) for (const [k, line] of JOBS.entries()) {
        const r = await page.evaluate(([n, l]) => {
          const box = document.getElementById('target'); box.hidden = false;
          document.getElementById('hud').classList.remove('vsboss');
          document.getElementById('tName').textContent = n; const t = document.getElementById('tTitle'); t.textContent = l;
          const tr = t.getBoundingClientRect(), br = box.getBoundingClientRect();
          return { cut: t.scrollWidth > t.clientWidth + 1, inBox: tr.right <= br.right + 1 && tr.left >= br.left - 1, onScreen: br.right <= innerWidth && br.left >= 0, h: Math.round(tr.height) };
        }, [nm, line]);
        ok(!r.cut && r.inBox && r.onScreen, `(${tag}) "${nm}" + "${line}": ${r.cut ? 'cut' : 'whole'}, ${r.inBox ? 'inside the frame' : 'OUTSIDE the frame'}, ${r.h} px tall`);
        if (nm === 'Hoarfrost Weaver' && k === 3) await shot('-longest');
      }
    } else if (kind === 'heat') {
      await startRun();
      await page.evaluate(() => window.__ember.scene().scene.pause());
      for (const over of [false, true]) {
        const r = await page.evaluate((o) => {
          const sc = window.__ember.scene(); const w = sc.world;
          w.player.heat = o ? 90 : 40; if (o) Object.defineProperty(w, 'overheated', { value: true, configurable: true });
          sc.hud.tick(w, { avg: 60, p95ms: 16 }, true);
          const t = document.getElementById('heatText'); const i = t.querySelector('i');
          return { text: t.innerText.replace(/\s+/g, ' '), cut: !!i && i.scrollWidth > i.clientWidth + 1, right: Math.round(t.getBoundingClientRect().right) };
        }, over);
        await shot(over ? '-over' : '');
        ok(!r.cut && r.right <= viewport.width && (over ? /fire hits ×2!/.test(r.text) : /skills spend it/.test(r.text)), `(${tag}) heat bar "${r.text}"${r.cut ? ' CUT' : ''}`);
      }
    } else if (kind === 'bags') {
      const first = await page.evaluate(async () => {
        window.__ember.hub().go('bags'); await new Promise((r) => setTimeout(r, 400));
        const h = document.querySelector('#bagList [data-bagshint]'); return h ? h.innerText : '';
      });
      await shot();
      ok(/Gear score is the average item level/.test(first), `(${tag}) first Bags open: "${first}"`);
      const again = await page.evaluate(async () => {
        document.getElementById('bagClose').click(); await new Promise((r) => setTimeout(r, 300));
        window.__ember.hub().go('bags'); await new Promise((r) => setTimeout(r, 400));
        return !!document.querySelector('#bagList [data-bagshint]');
      });
      ok(!again, `(${tag}) second Bags open: no line`);
    } else if (kind === 'boss') {
      // The card as strikeBoss draws it (main.ts), from a stubbed strike reply: the panel's faked backend can't reach it.
      await startRun();
      const r = await page.evaluate(async () => {
        const sc = window.__ember.scene(); const w = sc.world; sc.scene.pause(); w.victory = true; w.state = 'ended';
        window.__ember.cloud.bossStatus = async () => ({ id: 1, name: 'glut', title: '', hp: 308000, max_hp: 500000, omen: null, fighters: 0, my_damage: 84000, unclaimed: [] });
        window.__ember.cloud.strike = async () => ({ ok: true, id: 1, dealt: 4000, hp: 308000, max_hp: 500000, name: 'glut' });
        await window.__ember.strikeBoss(4000, 60, 0, 0);
        document.getElementById('end').hidden = false; document.getElementById('end').classList.add('more');
        const s = document.querySelector('#endBoss .top span');
        return s ? { text: s.textContent, color: getComputedStyle(s).color } : null;
      }).catch((e) => ({ err: String(e) }));
      await page.waitForTimeout(300);
      await shot();
      ok(!!r && r.text === 'You hit 4,000', `(${tag}) world boss card: ${JSON.stringify(r)}`);
    }
    ok(!errs.length, `(${tag}) page errors: ${errs.length ? errs.join(' | ') : 'none'}`);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
