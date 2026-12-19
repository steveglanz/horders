// Batch 15 step 9 (polish.md F7): hit feel on every foe kind, place by place, in the real 3D build at 390x844.
// Each place's whole delve at its matrix tier, solo Emberwright (group places with three bot allies), the hero can't
// die and the bot plays. Wraps the scene's feel calls and counts, per foe kind: hits, the white flash the 3D renderer
// was handed (hitFx), the push it was handed, and kills that broke into clay shards. Records a clip per place.
// The feel kit's own rules (client/feel.ts): normal foes flash white and are pushed; elites flash but plant their feet;
// rares and bosses brighten instead of flashing white and are never pushed; every kill shatters.
// Usage: npx vite build && npx vite build -c vite.hd2d.config.ts && node tools/feelcheck.cjs <outDir> [place,...]
// SECS=150 sim seconds per place (default 150), SEED=3, CLIP=25 seconds of clip per place (0: none).
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const out = path.resolve(process.argv[2] || 'feelcheck');
fs.mkdirSync(out, { recursive: true });
const PLACES = [
  ['kiln', 1], ['foundry', 4], ['glarewell', 7], ['coldmarrow', 10], ['wrackline', 13], ['hammerdeep', 4, 1], ['ashvents', 9, 1],
  ['pressworks', 10, 1], ['crucible', 12, 1], ['hoard', 12, 1], ['smeltery', 12, 1], ['flue', 12, 1],
].filter((p) => !process.argv[3] || process.argv[3].split(',').includes(p[0]));
const srv = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  const f = path.join('dist', p === '/hd2d.js' ? 'hd2d.js' : 'index.html');
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' });
  r.end(fs.readFileSync(path.resolve(f)));
}).listen(0);
const clipS = Number(process.env.CLIP ?? 25);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const all = {};
  const errs = [];
  for (const [place, tier, group] of PLACES) {
    const size = { width: 390, height: 844 };
    const ctx = await b.newContext({ viewport: size, deviceScaleFactor: 1, isMobile: true, hasTouch: true, ...(clipS ? { recordVideo: { dir: out, size } } : {}) });
    await ctx.route('https://*.supabase.co/**', (r) => r.abort());
    await ctx.addInitScript(() => localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full', shake: 'full', look: '3d' })));
    await ctx.addInitScript((h) => localStorage.setItem('horders.hero.v1', h), fs.readFileSync('tools/heroes/hero-t4.json', 'utf8'));
    const page = await ctx.newPage();
    const t0 = Date.now();
    page.on('pageerror', (e) => errs.push(`${place}: ${e.message}`));
    const seed = Number(process.env.SEED || 3);
    await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=${seed}&god=1`);
    await page.waitForTimeout(700);
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 60000 });
    await page.evaluate(({ place, tier, group, seed }) => {
      const s = window.__ember.scene();
      const party = group ? [{ cls: 'bulwark', name: 'Bulwark (bot)' }, { cls: 'lumen', name: 'Lumen (bot)' }, { cls: 'duskblade', name: 'Cutwick (bot)' }] : undefined;
      s.scene.restart({ opts: { seed, cls: 'emberwright', dungeon: place, tier, halls: true, invulnerable: true, ...(party ? { party, partySize: 4, fillBots: 3 } : {}) }, hud: s.hud, onEnd: () => {} });
    }, { place, tier, group, seed });
    await page.waitForTimeout(1500);
    const clipAt = (Date.now() - t0) / 1000;
    await page.evaluate(() => {
      const s = window.__ember.scene();
      const P = Object.getPrototypeOf(s);
      const k = (window.__feel = {});
      const row = (kind, rank) => (k[kind] ??= { rank, hits: 0, flash: 0, push: 0, kills: 0, shards: 0 });
      if (!P.__wrapped) {
        P.__wrapped = true;
        const fh = P.feelHit, fx = P.hitFx, de = P.death, sh = P.shatter;
        P.feelHit = function (w, x, y, ...a) {
          const foe = a[3];
          const e = foe !== undefined ? w.enemies[foe] : w.enemies.find((o) => o.alive && o.x === x && o.y === y);
          if (e) row(e.kind, e.def.rank).hits++;
          return fh.call(this, w, x, y, ...a);
        };
        P.hitFx = function (i) {
          const r = fx.call(this, i); const e = this.world.enemies[i];
          if (r && e) { const q = row(e.kind, e.def.rank); q.flash = Math.max(q.flash, r.flash); q.push = Math.max(q.push, Math.hypot(r.x, r.y)); }
          return r;
        };
        P.death = function (kind, ...a) { window.__lastKind = kind; return de.call(this, kind, ...a); };
        P.shatter = function (x, y, n, r) {
          const kind = window.__lastKind; window.__lastKind = undefined;
          if (kind) { const w = this.world; const q = row(kind, (w.enemies.find((o) => o.kind === kind) || { def: { rank: '?' } }).def.rank); q.kills++; q.shards += n; }
          return sh.call(this, x, y, n, r);
        };
      }
      s.autopilot = true; s.autoPick = true; s.warp = 1;
    });
    const secs = Number(process.env.SECS || 150);
    // The clip plays at warp 1; after it the fight runs at warp 2.
    if (clipS) await page.waitForTimeout(clipS * 1000);
    await page.evaluate(() => { window.__ember.scene().warp = 2; });
    await page.waitForFunction((secs) => { const w = window.__ember.scene().world; return w.state === 'ended' || w.time > secs; }, secs, { timeout: 600000, polling: 500 }).catch(() => errs.push(`${place}: time out`));
    const feel = await page.evaluate(() => ({ feel: window.__feel, time: window.__ember.scene().world.time, state: window.__ember.scene().world.state }));
    // A rank the wrap could not read (a kill whose foe slot was reused) takes the rank of the same kind's hits.
    all[place] = feel;
    const video = page.video();
    await ctx.close();
    if (clipS && video) {
      const raw = await video.path();
      try { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(clipAt + 1), '-t', String(clipS), '-i', raw, '-c:v', 'libvpx', '-b:v', '900k', path.join(out, `${place}.webm`)]); fs.unlinkSync(raw); } catch (e) { errs.push(`${place}: ffmpeg ${e.message.slice(0, 80)}`); }
    }
    const rows = Object.entries(feel.feel || {}).sort((a, b) => b[1].hits - a[1].hits);
    console.log(`\n### ${place} (tier ${tier}, ${Math.round(feel.time)} s, ${feel.state})\n\n| Foe kind | Rank | Hits | White flash | Push (units) | Kills | Shards |\n|---|---|---|---|---|---|---|`);
    for (const [kind, r] of rows) console.log(`| ${kind} | ${r.rank} | ${r.hits} | ${r.flash.toFixed(2)} | ${r.push.toFixed(1)} | ${r.kills} | ${r.shards} |`);
  }
  fs.writeFileSync(path.join(out, 'feel.json'), JSON.stringify(all, null, 1));
  console.log('\nerrors:', errs.length ? errs : 'none');
  await b.close(); srv.close();
})();
