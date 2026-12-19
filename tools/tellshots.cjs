// Batch 15 step 9 (polish.md F1): a shot of each tell a boss shows, in the real 3D build at 390x844. For each boss (its
// place at the matrix tier, solo Emberwright; group places with three bot allies), the hero can't die and the bot plays;
// the first time each tell is ~half way (a red mark, a gold ring, a cast bar, a boss swing wind-up) the fight freezes
// and a shot is taken. Prints one row per tell: boss, what, warning s, owner or cause, shot file.
// Usage: npx vite build && npx vite build -c vite.hd2d.config.ts && node tools/tellshots.cjs <outDir> [boss,...]
// SECS=70 sim seconds per boss (default 70), SEED=3.
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const out = path.resolve(process.argv[2] || 'tellshots');
fs.mkdirSync(out, { recursive: true });
const BOSSES = [
  ['kiln', 'kilnMother', 1], ['foundry', 'maelra', 4], ['glarewell', 'lensmother', 7], ['coldmarrow', 'nhevra', 10],
  ['wrackline', 'hessa', 13], ['hammerdeep', 'ondrel', 4, 1], ['ashvents', 'ysmeret', 9, 1], ['pressworks', 'oskel', 10, 1],
  ['crucible', 'grandmotherSlag', 12, 1], ['hoard', 'vorhulm', 12, 1], ['smeltery', 'colossus', 12, 1], ['flue', 'regent', 12, 1],
].filter((b) => !process.argv[3] || process.argv[3].split(',').includes(b[1]));
const srv = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  const f = path.join('dist', p === '/hd2d.js' ? 'hd2d.js' : 'index.html');
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' });
  r.end(fs.readFileSync(path.resolve(f)));
}).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.route('https://*.supabase.co/**', (r) => r.abort());
  await ctx.addInitScript(() => localStorage.setItem('horders.display.v1', JSON.stringify({ graphics: 'full', look: '3d' })));
  await ctx.addInitScript((h) => localStorage.setItem('horders.hero.v1', h), fs.readFileSync('tools/heroes/hero-t4.json', 'utf8'));
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const seed = Number(process.env.SEED || 3);
  await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=${seed}&god=1`);
  await page.waitForTimeout(700);
  await page.evaluate(() => document.getElementById('startBtn').click());
  await page.waitForFunction(() => window.__ember.scene()?.world?.tick > 0, null, { timeout: 60000 });
  const rows = [];
  for (const [dungeon, boss, tier, group] of BOSSES) {
    await page.evaluate(({ dungeon, boss, tier, group, seed }) => {
      const s = window.__ember.scene();
      const party = group ? [{ cls: 'bulwark', name: 'Bulwark (bot)' }, { cls: 'lumen', name: 'Lumen (bot)' }, { cls: 'duskblade', name: 'Cutwick (bot)' }] : undefined;
      s.scene.restart({ opts: { seed, cls: 'emberwright', dungeon, route: [boss], tier, invulnerable: true, ...(party ? { party, partySize: 4, fillBots: 3 } : {}) }, hud: s.hud, onEnd: () => {} });
    }, { dungeon, boss, tier, group, seed });
    await page.waitForTimeout(1200);
    await page.evaluate(() => { const s = window.__ember.scene(); s.autopilot = true; s.autoPick = true; s.warp = 2; window.__seenTells = {}; });
    const t0 = await page.evaluate(() => window.__ember.scene().world.time);
    let shots = 0;
    while (shots < 12) {
      const hit = await page.waitForFunction(({ boss, until }) => {
        const s = window.__ember.scene(); const w = s.world;
        if (w.time > until || w.state === 'ended') return { done: true };
        const e = w.enemies.find((o) => o.alive && o.kind === boss);
        if (!e) return false;
        const seen = window.__seenTells;
        const name = (k) => (k >= 0 && w.enemies[k] ? w.enemies[k].def.name : '');
        for (const t of w.telegraphs) {
          if (!t.alive || t.t / t.dur < 0.5) continue;
          const who = name(t.owner) || t.cause || '(no owner, no cause)';
          const key = `mark ${t.kind} ${t.shape} ${t.art || ''} ${who} ${t.dur.toFixed(1)}`;
          if (seen[key]) continue;
          seen[key] = 1; s.warp = 0;
          return { key, what: `${t.kind === 'soak' ? 'gold ring' : t.kind === 'bloom' ? 'bloom' : 'red mark'} (${t.shape}${t.art ? ', ' + t.art : ''})`, warn: t.dur, who };
        }
        for (const o of w.enemies) {
          if (!o.alive || !o.castId || o.def.rank === 'normal') continue;
          const dur = o.castDur ?? o.castMax ?? 0;
          const key = `cast ${o.def.name} ${o.castId}`;
          if (seen[key]) continue;
          if (dur && o.castT !== undefined && o.castT > dur * 0.5) continue;
          seen[key] = 1; s.warp = 0;
          return { key, what: `cast bar: ${o.castName ?? o.castId}`, warn: dur, who: o.def.name };
        }
        if (e.swingT > 0) {
          const key = `swing ${e.def.name}`;
          if (!seen[key]) { seen[key] = 1; s.warp = 0; return { key, what: 'boss swing wind-up', warn: e.swingT, who: e.def.name }; }
        }
        return false;
      }, { boss, until: t0 + Number(process.env.SECS || 70) }, { timeout: 240000, polling: 'raf' }).then((h) => h.jsonValue()).catch((e) => ({ done: true, err: String(e).slice(0, 80) }));
      if (hit.done) { if (hit.err) errs.push(`${boss}: ${hit.err}`); break; }
      await page.waitForTimeout(250);
      const file = `${boss}-${String(++shots).padStart(2, '0')}.jpg`;
      await page.screenshot({ path: path.join(out, file), type: 'jpeg', quality: 78 });
      rows.push({ place: dungeon, tier, boss, ...hit, file });
      console.log(`${dungeon} | ${boss} | ${hit.what} | ${Number(hit.warn).toFixed(2)} | ${hit.who} | ${file}`);
      await page.evaluate(() => { window.__ember.scene().warp = 2; });
    }
  }
  fs.writeFileSync(path.join(out, 'tells.json'), JSON.stringify(rows, null, 1));
  console.log('errors:', errs.length ? errs : 'none');
  await b.close(); srv.close();
})();
