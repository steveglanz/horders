// Batch 16 step 5zy (Steve's pick "All three", 22 Dec 2026; docs/design/party-share.md): your share in a bot party
// shows. As a Lumen in a bot-filled Ashvents t9 run on a phone, checks: (1) in the first fight your damage numbers draw
// in PARTY_NUM.mine (gold, larger) and the bots' draw none (Steve, 22 Dec); (2) the aimed heal floats big
// (AIM_HEAL_NUM, 30 px) on the friend; (3) the end screen's short lines say "Your share: N% of the damage, M% of the
// healing" and More shows the party's damage bar with yours outlined. Shots at 390x844 and 320x568. Fails on a page
// error or a check. Usage: npx vite build && node tools/partyshare5zy.cjs <outDir>   (DIST=dist; HERO as healaim5zs)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/partyshare5zy');
fs.mkdirSync(out, { recursive: true });
const CASUAL = '/mnt/project-files/horders/playtesters/reports/2026-12-19-batch16/heroes/casual-bulwark-l10.json';
const heroFile = process.env.HERO || (fs.existsSync(CASUAL) ? CASUAL : 'tools/heroes/hero-t4.json');
const hero = JSON.stringify({ ...JSON.parse(fs.readFileSync(path.resolve(heroFile), 'utf8')), cls: 'lumen' });
const dist = path.resolve(process.env.DIST || 'dist');
const srv = http.createServer((q, r) => { const p = path.join(dist, new URL(q.url, 'http://x').pathname); const f = fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html'); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const MINE = '#ffd27a', OTHER = '#b9aea4', AIM = '#b8ffc8';

(async () => {
  const b = await chromium.launch();
  for (const vp of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
    const tag = `${vp.width}x${vp.height}`;
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    await ctx.addInitScript((s) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.clear(); localStorage.setItem('horders.hero.v1', s); sessionStorage.setItem('seeded', '1');
    }, hero);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=0&god=1`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(800);
    await page.evaluate(() => { const hb = window.__ember.hub(); hb.dungeon = 'ashvents'; hb.tier = 9; hb.fillBots = true; hb.render(); document.getElementById('startBtn').click(); });
    // Two-fight places open on a Spark pick (batch F): pick it.
    await page.waitForFunction(() => { const w = window.__ember.scene()?.world; if (w?.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w?.state === 'running' && w.tick > 20; }, null, { timeout: 120000, polling: 200 });

    // 1. Damage numbers in the first fight: sample every live float a few times a second while the party fights.
    await page.evaluate(() => {
      const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true;
      window.__seen = [];
      window.__samp = setInterval(() => {
        const w = s.world; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0);
        for (const f of s.floats) if (f.life > 0 && /^\d+$/.test(f.txt.text)) window.__seen.push({ mine: !!f.num?.mine, t: f.txt.text, c: f.txt.style.color, a: f.dim ?? 1, px: parseFloat(f.txt.style.fontSize) / s.textK });
      }, 60);
    });
    // Wait for 12 of your numbers (bots fight beside you the whole time).
    await page.waitForFunction(() => window.__seen.filter((x) => x.c === '#ffd27a').length >= 12, null, { timeout: 90000 }).catch(() => {});
    await page.evaluate(() => window.__ember.scene().scene.pause());
    await page.screenshot({ path: path.join(out, `hits-${vp.width}.png`) });
    await page.evaluate(() => window.__ember.scene().scene.resume());
    const h = await page.evaluate(() => { clearInterval(window.__samp); const s = window.__seen; const by = (c) => s.filter((x) => x.c === c); return { n: s.length, mine: by('#ffd27a').length, mineMinPx: Math.min(...by('#ffd27a').map((x) => x.px)), other: by('#b9aea4').length, otherMaxA: Math.max(0, ...by('#b9aea4').map((x) => x.a)), otherMaxPx: Math.max(0, ...by('#b9aea4').map((x) => x.px)), bots: s.filter((x) => !x.mine).length }; });
    ok(h.mine > 0 && h.mineMinPx >= 12.5, `${tag}: your hits draw gold, at least 13 px ${JSON.stringify(h)}`);
    // (Step 5zzz: by whose hit it was. By colour, your own crits counted as a bot's.)
    // Steve, 22 Dec 07:05Z: no bot damage numbers at all.
    ok(h.other === 0 && h.bots === 0, `${tag}: no bot damage numbers (grey ${h.other}, not yours ${h.bots})`);

    // 2. The aimed heal floats big on the friend (no foes from here, so nothing else moves health).
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = false; for (const e of s.world.enemies) e.alive = false; });
    // Killing the room clears it: take its draft(s) so the run is running again before the heal.
    await page.waitForFunction(() => { const w = window.__ember.scene().world; if (w.state === 'draft' && w.choicesOf(0).length) w.choose(0); return w.state === 'running'; }, null, { timeout: 20000, polling: 200 });
    await page.waitForTimeout(400);
    const j = await page.evaluate(() => {
      const w = window.__ember.scene().world;
      for (const e of w.enemies) e.alive = false;
      const k = w.heroes.findIndex((_, i) => i !== w.acting);
      const q = w.heroData(k).player; q.hp = q.maxHp * 0.4; q.x = w.player.x + w.burstRadius + 80; q.y = w.player.y;
      return k;
    });
    await page.waitForTimeout(300);
    const box = await page.evaluate((k) => { const r = document.querySelector(`#party .pf[data-h="${k}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, j);
    await page.touchscreen.tap(box.x, box.y);
    await page.waitForTimeout(250);
    const max = await page.evaluate((k) => window.__ember.scene().world.heroData(k).player.maxHp, j);
    await page.evaluate(() => { const w = window.__ember.scene().world; w.player.heat = Math.max(w.player.heat, 100); window.__ember.scene().cast(0); });
    await page.waitForFunction(() => window.__ember.scene().world.player.healAim === undefined, null, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(150);
    const a = await page.evaluate(() => { const s = window.__ember.scene(); return s.floats.filter((f) => f.life > 0 && f.txt.style.color === '#b8ffc8').map((f) => ({ t: f.txt.text, px: Math.round(parseFloat(f.txt.style.fontSize) / s.textK) })); });
    await page.evaluate(() => window.__ember.scene().scene.pause());
    await page.screenshot({ path: path.join(out, `aimed-${vp.width}.png`) });
    await page.evaluate(() => window.__ember.scene().scene.resume());
    const big = a.find((x) => x.px >= 29 && Number(x.t.slice(1)) >= max * 0.14);
    ok(!!big, `${tag}: the aimed heal floats big on the friend ${JSON.stringify(a)} (friend max ${Math.round(max)})`);

    // 3. Win the run, then the end screen's short lines and More.
    await page.waitForFunction(() => {
      const s = window.__ember.scene(); const w = s?.world; if (!w) return false;
      s.autopilot = true; s.autoPick = true; s.warp = 10;
      for (const hh of w.heroes) hh.player.hp = hh.player.maxHp;
      for (const e of w.enemies) if (e.alive && e.hp > 1) e.hp = 1;
      if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
      return !document.querySelector('#end').hidden;
    }, null, { timeout: 600000, polling: 250 });
    await page.waitForTimeout(1500);
    // The win's chest flow: tap past the splash, open the chest, then "More about this delve" to the end screen.
    for (let k = 0; k < 12; k++) {
      const st = await page.evaluate(() => { const wf = document.getElementById('winflow'); if (!wf || wf.hidden || getComputedStyle(wf).display === 'none') return 'gone'; const m = wf.querySelector('.wf-more'); return m && m.getBoundingClientRect().height > 0 ? 'more' : wf.querySelector('.wf-chest') && !wf.querySelector('.wf-chest').hidden ? 'chest' : 'tap'; });
      if (st === 'gone') break;
      if (st === 'more') await page.evaluate(() => document.querySelector('#winflow .wf-more').click());
      else if (st === 'chest') { const c = await page.locator('#winflow .wf-chest').boundingBox(); await page.mouse.click(c.x + c.width / 2, c.y + c.height * 0.7); }
      else await page.mouse.click(vp.width / 2, vp.height / 2);
      await page.waitForTimeout(1200);
    }
    await page.waitForTimeout(600);
    // The win flow's More opens the end screen's full view: the party bar is there.
    const more = await page.evaluate(() => document.getElementById('end').classList.contains('more'));
    ok(more, `${tag}: the win flow opened the end screen's More view`);
    const m = await page.evaluate(() => {
      const bar = document.querySelector('#endParty .ep-bar'); bar?.scrollIntoView({ block: 'center' }); const r = bar?.getBoundingClientRect();
      const me = bar?.querySelector('i.me');
      const at = r ? document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) : null;
      return { bar: !!r && r.width > 100 && r.height > 10 && !!at && bar.contains(at), parts: bar ? bar.children.length : 0, me: !!me && me.getBoundingClientRect().width > 0, head: document.querySelector('#endParty .ep-h')?.textContent ?? '', pcts: [...document.querySelectorAll('#endParty .ep s')].map((s) => s.textContent), label: bar?.getAttribute('aria-label') };
    });
    await page.screenshot({ path: path.join(out, `end-more-${vp.width}.png`) });
    ok(m.bar && m.parts === 4 && m.me && /^You \d+% · Party$/.test(m.head) && m.pcts.length === 3 && m.pcts.every((p) => /^\d+%$/.test(p)), `${tag}: More shows the party's damage bar, yours outlined, a share on each friend ${JSON.stringify(m)}`);
    // Show less: the short phone screen, where the share line is one of the first lines.
    await page.evaluate(() => document.getElementById('endMore').click());
    await page.waitForTimeout(500);
    const e = await page.evaluate(() => {
      // Shown = on top at its middle (not under the win flow's layer) and not cut.
      const top = (d) => { d.scrollIntoView({ block: 'center' }); const r = d.getBoundingClientRect(); if (!r.height) return false; const at = document.elementFromPoint(r.x + Math.min(20, r.width / 2), r.y + r.height / 2); return !!at && d.contains(at); };
      const lines = [...document.querySelectorAll('#endBrief > div')].map((d) => ({ t: d.textContent, shown: top(d), cut: d.scrollWidth > d.clientWidth + 1 }));
      return { lines, share: window.__ember.scene().world.partyShare() };
    });
    await page.screenshot({ path: path.join(out, `end-short-${vp.width}.png`) });
    const sl = e.lines.find((l) => /^Your share: \d+% (of the damage|damage, \d+% healing)$/.test(l.t));
    ok(!!sl && sl.shown && !sl.cut, `${tag}: the short end screen says your share in one line ${JSON.stringify(e.lines)}`);
    ok(!errs.length, `${tag}: no page errors ${errs.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
