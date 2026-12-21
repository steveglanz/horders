// Batch 16 step 5zzd (5zza panel, 21 Dec 2026): the panel's small things a page shows, checked in the real build, 2D.
//   more    320 Large text: "Go deeper, or see more" stays inside the screen (sp 039-end3.png: it ended at x 338)
//   chip    430 normal text: a long mark chip ("Split Flame 4s: step off your red mark, away from allies!") stays inside
//           the screen (sf-011-boss2.png: cut at "away f")
//   bag     320 Large text: "Bags & Forge" is one line (sp-048-forge2.png: two lines, half under the gear sheet)
//   toast   320 Large text: a loot toast ends left of the skill tiles, and none shows through the Spark draft (sp-026)
//   float   320 Large text: a call-out made over the boss frame drops under it (sp-033-b4.png: "Snuffer Hunt!")
//   nokey   a hero with Keys open, on a group place: a dim "No Key here" chip whose tap says why
//   keyloss the Key sheet at a floored Key says a loss keeps it (5zza: "-1 on a loss", then +65 again)
//   cb      Colour-blind on: a line naming a red mark says pink, and a 320 loot row shows its rarity word
// Fails on a page error or a check below. Usage: npx vite build && node tools/smallthings5zzd.cjs <outDir>
//   (KINDS=more,chip,...  DIST=<dir> to test another build)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2] || '/tmp/smallthings5zzd');
fs.mkdirSync(out, { recursive: true });
const heroT4 = fs.readFileSync(path.resolve('tools/heroes/hero-t4.json'), 'utf8');
const heroKeys = fs.readFileSync(path.resolve('tools/heroes/hero-h10-keys.json'), 'utf8');
const dist = path.resolve(process.env.DIST || 'dist');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const p = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith(dist) && fs.existsSync(p) && !fs.statSync(p).isDirectory() ? p : path.join(dist, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0);
const KINDS = process.env.KINDS ? process.env.KINDS.split(',') : ['more', 'chip', 'bag', 'toast', 'float', 'nokey', 'keyloss', 'cb'];
const SET = {
  more: { size: [320, 568], text: 'large' }, chip: { size: [430, 932], text: 'normal' }, bag: { size: [320, 568], text: 'large' },
  toast: { size: [320, 568], text: 'large' }, float: { size: [320, 568], text: 'large' }, nokey: { size: [390, 844], text: 'normal', keys: true },
  keyloss: { size: [390, 844], text: 'normal', keys: true }, cb: { size: [320, 568], text: 'large', palette: 'colorblind' },
};

(async () => {
  const b = await chromium.launch();
  let bad = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  for (const kind of KINDS) {
    const s = SET[kind];
    const [W, H] = s.size;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    let save = s.keys ? heroKeys : heroT4;
    if (kind === 'keyloss') { const h = JSON.parse(save); h.keys = { ...h.keys, kiln: 10 }; h.keyBest = { ...h.keyBest, wrackline: 14 }; save = JSON.stringify(h); }
    await ctx.addInitScript(([sv, d]) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.clear(); localStorage.setItem('horders.hero.v1', sv); sessionStorage.setItem('seeded', '1');
      localStorage.setItem('horders.display.v1', JSON.stringify(d));
    }, [save, { text: s.text, ...(s.palette ? { palette: s.palette } : {}) }]);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=7&hd2d=0&god=1`);
    await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
    await page.waitForTimeout(800);
    const tag = `${kind} ${W}x${H} ${s.text}${s.palette ? ' ' + s.palette : ''}`;
    const shot = () => page.screenshot({ path: path.join(out, `${kind}-${W}x${H}.png`) });
    const startRun = async () => {
      await page.evaluate(() => { const hb = window.__ember.hub(); hb.dungeon = 'coldmarrow'; hb.tier = 4; hb.render(); document.getElementById('startBtn').click(); });
      await page.waitForFunction(() => {
        const w = window.__ember.scene()?.world; if (!w) return false;
        if (w.state === 'draft') { if (w.choicesOf(0).length) w.choose(0); return false; }
        return w.state === 'running' && w.tick > 20;
      }, null, { timeout: 120000, polling: 200 });
      await page.evaluate(() => { window.__ember.scene().warp = 0; });
    };
    if (kind === 'more') {
      // The end screen's two ways as the win flow draws them, with the Deeper Door's words.
      const r = await page.evaluate(async () => {
        let wf = document.getElementById('winflow'); if (!wf) { wf = document.createElement('div'); wf.id = 'winflow'; document.body.appendChild(wf); }
        wf.hidden = false;
        wf.innerHTML = '<div class="wf-row"><button type="button" class="wf-back">Back to town</button><button type="button" class="wf-more">Go deeper, or see more</button></div>';
        await document.fonts.ready;
        const m = wf.querySelector('.wf-more').getBoundingClientRect(), bk = wf.querySelector('.wf-back').getBoundingClientRect();
        return { moreL: Math.round(m.left), moreR: Math.round(m.right), backL: Math.round(bk.left), backR: Math.round(bk.right), vw: innerWidth };
      });
      await shot();
      ok(r.moreR <= r.vw && r.backL >= 0 && r.backR <= r.moreL, `(${tag}) both ways inside the screen, side by side ${JSON.stringify(r)}`);
    } else if (kind === 'chip') {
      await startRun();
      const r = await page.evaluate(async () => {
        const bf = document.getElementById('buffs');
        const c = document.createElement('span'); c.className = 'buff debuff'; c.id = 'longChip';
        c.textContent = 'Split Flame 4s: step off your red mark, away from allies!';
        // The HUD redraws #buffs every frame; the game is still (warp 0), so read at once.
        bf.prepend(c);
        const q = c.getBoundingClientRect();
        return { l: Math.round(q.left), r: Math.round(q.right), h: Math.round(q.height), vw: innerWidth, sw: c.scrollWidth, cw: c.clientWidth };
      });
      await shot();
      ok(r.r <= r.vw && r.sw <= r.cw + 1, `(${tag}) the long mark chip wraps inside the screen ${JSON.stringify(r)}`);
    } else if (kind === 'bag') {
      // A purse of five figures, as an hour-10 hero carries (the pill takes the room the title had).
      await page.evaluate(() => { window.__ember.hub().openBag(); document.getElementById('bagEmbers').textContent = '12,345'; });
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => { const h2 = document.querySelector('#bag .bag-top h2'); const q = h2.getBoundingClientRect(); return { h: Math.round(q.height), lh: parseFloat(getComputedStyle(h2).lineHeight) || parseFloat(getComputedStyle(h2).fontSize) * 1.3, r: Math.round(q.right), vw: innerWidth }; });
      await shot();
      ok(r.h < r.lh * 1.5 && r.r <= r.vw, `(${tag}) "Bags & Forge" on one line ${JSON.stringify(r)}`);
    } else if (kind === 'toast') {
      await startRun();
      const r = await page.evaluate(async () => {
        const sc = window.__ember.scene();
        const t = document.getElementById('toasts');
        const el = document.createElement('div'); el.className = 'toast'; el.innerHTML = '<b>Quilted Jacket of the Long Night</b><span class="ts">to bags</span>';
        t.appendChild(el);
        await new Promise((res) => setTimeout(res, 50));
        const q = el.getBoundingClientRect();
        const tiles = [...document.querySelectorAll('#abilities .ab')].filter((x) => x.getBoundingClientRect().width > 0).map((x) => x.getBoundingClientRect());
        const left = Math.min(...tiles.map((x) => x.left));
        const over = tiles.filter((x) => q.right > x.left && q.left < x.right && q.bottom > x.top && q.top < x.bottom).length;
        document.getElementById('draft').hidden = false;
        const vis = getComputedStyle(t).visibility;
        document.getElementById('draft').hidden = true;
        el.remove();
        return { toastR: Math.round(q.right), tilesL: Math.round(left), over, inDraft: vis, sc: !!sc };
      });
      await shot();
      ok(r.over === 0, `(${tag}) a long loot toast clear of the skill tiles ${JSON.stringify(r)}`);
      ok(r.inDraft === 'hidden', `(${tag}) toasts wait while the Spark draft is up (${r.inDraft})`);
    } else if (kind === 'float') {
      await startRun();
      const r = await page.evaluate(async () => {
        const sc = window.__ember.scene(); const cam = sc.cameras.main;
        // A target frame as a boss fight shows it, then a call-out made right on it.
        const tg = document.getElementById('target'); tg.hidden = false;
        await new Promise((res) => setTimeout(res, 600));
        const v = cam.worldView;
        sc.floatText(v.centerX, v.y + 30, 'Snuffer Hunt!', '#ff6a5a', 18);
        sc.warp = 1;
        await new Promise((res) => setTimeout(res, 250));
        sc.warp = 0;
        const c = sc.game.canvas.getBoundingClientRect(), vv = cam.worldView;
        const f = sc.floats.filter((x) => x.life > 0 && x.txt.text === 'Snuffer Hunt!')[0];
        const sy = (wy) => c.top + ((wy - vv.y) / vv.height) * c.height;
        const tb = tg.getBoundingClientRect(), row = document.querySelector('#hud > .row').getBoundingClientRect();
        return { found: !!f, top: f ? Math.round(sy(f.txt.y - f.txt.displayHeight / 2)) : null, targetB: Math.round(tb.bottom), targetW: Math.round(tb.width), rowB: Math.round(row.bottom) };
      });
      await shot();
      const under = r.targetW > 0 ? Math.max(r.targetB, r.rowB) : r.rowB;
      ok(r.found && r.top >= under - 1, `(${tag}) the call-out sits under the top HUD and the foe frame ${JSON.stringify(r)}`);
    } else if (kind === 'nokey') {
      const r = await page.evaluate(async () => {
        const hb = window.__ember.hub(); hb.dungeon = 'pressworks'; hb.render();
        await new Promise((res) => setTimeout(res, 200));
        const chip = [...document.querySelectorAll('.prep-chip')].find((c) => /No Key here/.test(c.textContent));
        chip?.click();
        await new Promise((res) => setTimeout(res, 300));
        const sh = document.getElementById('sheet');
        return { chip: !!chip, sheet: !sh.hidden ? document.getElementById('sheetBody').innerText.replace(/\s+/g, ' ') : '' };
      });
      await shot();
      ok(r.chip && /solo places/.test(r.sheet) && /Kiln/.test(r.sheet), `(${tag}) "No Key here" chip says why ${JSON.stringify(r)}`);
    } else if (kind === 'keyloss') {
      // Kiln Key +10 under a best of +14 in the Wrackline: the floor (3 under) holds the Kiln at +11.
      const r = await page.evaluate(async () => {
        const hb = window.__ember.hub(); hb.dungeon = 'kiln'; hb.render();
        await new Promise((res) => setTimeout(res, 200));
        [...document.querySelectorAll('.prep-chip')].find((c) => c.dataset.prep === 'key')?.click();
        await new Promise((res) => setTimeout(res, 300));
        const body = document.getElementById('sheetBody').innerText.replace(/\s+/g, ' ');
        return { body: body.slice(0, 600) };
      });
      await shot();
      ok(/stays \+11 on a loss/.test(r.body) && !/−1 on a loss/.test(r.body), `(${tag}) the Key sheet says a loss keeps +11 ${JSON.stringify(r)}`);
      ok(/1 iLvl over a piece you wear/.test(r.body), `(${tag}) the Key sheet names the chest piece over what you wear`);
    } else if (kind === 'cb') {
      await startRun();
      const r = await page.evaluate(async () => {
        const p = document.createElement('div'); p.id = 'cbLine'; p.textContent = 'Cinder Mark 1s: step off the red mark!';
        document.getElementById('hud').appendChild(p);
        await new Promise((res) => setTimeout(res, 50));
        const line = p.textContent; p.remove();
        // A loot row as the short phone end screen draws it.
        const rw = document.getElementById('rewards');
        const box = document.createElement('div'); box.innerHTML = '<div class="item r-epic"><div class="info"><span class="nm">Bed Warmer</span><div class="st">Chest · <span class="il">iLvl 40</span> · <span class="rn">Epic</span></div></div></div>';
        rw.appendChild(box);
        const rn = box.querySelector('.rn'); const fs = getComputedStyle(rn).fontSize;
        box.remove();
        return { line, rarityFont: fs, cb: document.body.classList.contains('cb') };
      });
      await shot();
      ok(r.line === 'Cinder Mark 1s: step off the pink mark!', `(${tag}) colour-blind words say pink ${JSON.stringify(r)}`);
      ok(r.cb && parseFloat(r.rarityFont) > 0, `(${tag}) the loot row's rarity word shows (font ${r.rarityFont})`);
    }
    ok(errs.length === 0, `(${tag}) no page errors ${errs.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAIL` : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
