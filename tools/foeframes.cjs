// Contact sheet of the 3D view's pixel foe frames (client/hd2d/foes48.ts), nearest-neighbour at ZOOM x, on a dark
// floor and a warm Kiln floor, so a frame can be judged without a delve. No build needed (bundles foes48.ts).
// Usage: node tools/foeframes.cjs out.png [keys]   keys: comma list of texture keys, default all sets.
// ZOOM=8 (default) sets the size. MASK=1 also shows each frame's glow mask. FLOOR=#hex swaps the warm Kiln floor
// (e.g. FLOOR=#4a5550 for the Foundry's green-grey stone). LIST=1 prints each set's frame names (after the fill) as JSON
// and which sets the fill gave frames to; the polish bar P4 check (docs/design/polish.md) reads it.
// CHECK=1 (CI's art job, batch 12 step 4): no sheet (the full sheet at ZOOM 8 is too big for a small runner), every
// frame of the table renderer.ts builds (the sets, the re-glazed foes, the Pressworks' press tools, then fillFrames)
// drawn and checked instead (tools/framecheck.cjs: right size, not blank, not a filled box, a frame 0); exit 1 on a fail.
const { chromium } = require('playwright');
const esbuild = require('esbuild');
const path = require('path');
const out = process.argv[2] || 'tools/shots/foeframes.png';
const only = process.argv[3] ? process.argv[3].split(',') : null;
const zoom = Number(process.env.ZOOM) || 8;
(async () => {
  // Every place's pixel sets: foes48.ts (Kiln, Foundry, Glarewell), the files split off it (foescold48.ts, foeshammer48.ts) and the bosses (bosses48.ts, glassheir48.ts, maelra48.ts, ebb48.ts, bankedqueen48.ts, uncle48.ts, glut48.ts, slag48.ts, colossus48.ts, regent48.ts, fork48.ts, stamp48.ts) and batch 13 step 6c's taster48.ts and slagling48.ts.
  const entry = "export { foeSets } from './foes48'; export { coldSets } from './foescold48'; export { hammerSets } from './foeshammer48'; export { bossSets } from './bosses48'; export { heirSets } from './glassheir48'; export { maelraSets } from './maelra48'; export { ebbSets } from './ebb48'; export { queenSets } from './bankedqueen48'; export { uncleSets } from './uncle48'; export { glutSets } from './glut48'; export { slagSets } from './slag48'; export { colossusSets } from './colossus48'; export { regentSets } from './regent48'; export { forkSets } from './fork48'; export { stampSets } from './stamp48'; export { tasterSets } from './taster48'; export { slaglingSets } from './slagling48'; export { fillFrames } from './framefill'; export { reglazeSets } from './reglaze48'; export { pressSets } from './press48';";
  const js = esbuild.buildSync({ stdin: { contents: entry, resolveDir: path.resolve(__dirname, '../client/hd2d'), loader: 'ts' }, bundle: true, write: false, format: 'iife', globalName: 'FOES' }).outputFiles[0].text;
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 1800, height: 900 } });
  await page.setContent('<body style="margin:0;background:#120d0b"></body>');
  await page.addScriptTag({ content: js });
  if (process.env.CHECK) {
    const { checkFrames, report } = require('./framecheck.cjs');
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    // The same table as renderer.ts PIX, in the same order.
    const r = await checkFrames(page, () => {
      const P = { ...FOES.foeSets(), ...FOES.coldSets(), ...FOES.hammerSets(), ...FOES.bossSets(), ...FOES.heirSets(), ...FOES.maelraSets(), ...FOES.ebbSets(), ...FOES.queenSets(), ...FOES.uncleSets(), ...FOES.glutSets(), ...FOES.slagSets(), ...FOES.colossusSets(), ...FOES.regentSets(), ...FOES.forkSets(), ...FOES.stampSets(), ...FOES.tasterSets(), ...FOES.slaglingSets() };
      Object.assign(P, FOES.reglazeSets(P)); Object.assign(P, FOES.pressSets()); FOES.fillFrames(P);
      return P;
    }, ['0']);
    for (const e of errs) r.fails.push(`page error: ${e}`);
    report('foe frames', r);
    await b.close();
    return;
  }
  await page.evaluate(({ only, zoom, mask, floor }) => {
    const sets = { ...FOES.foeSets(), ...FOES.coldSets(), ...FOES.hammerSets(), ...FOES.bossSets(), ...FOES.heirSets(), ...FOES.maelraSets(), ...FOES.ebbSets(), ...FOES.queenSets(), ...FOES.uncleSets(), ...FOES.glutSets(), ...FOES.slagSets(), ...FOES.colossusSets(), ...FOES.regentSets(), ...FOES.forkSets(), ...FOES.stampSets(), ...FOES.tasterSets(), ...FOES.slaglingSets() };
    // Batch 14 fix 6c: the renderer fills a set's missing hit (recoil) and idle (breath) frames; show them as it does.
    const filled = FOES.fillFrames(sets); window.FILLED = filled;
    document.body.style.cssText = 'margin:0;background:#120d0b;color:#d9c3b0;font:13px system-ui;padding:12px';
    for (const [k, set] of Object.entries(sets)) {
      if (only && !only.includes(k)) continue;
      const row = document.createElement('div'); row.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px;align-items:flex-end';
      const f0 = set[0];
      const h = document.createElement('div'); h.textContent = `${k}  (${f0.w}x${f0.h})`; h.style.width = '100%'; row.appendChild(h);
      for (const [name, f] of Object.entries(set)) {
        const fig = document.createElement('figure'); fig.style.cssText = 'margin:0;text-align:center';
        for (const [src, bg] of [[f.m, '#2a1d17'], [f.m, floor], ...(mask ? [[f.e, '#000']] : [])]) {
          const c = document.createElement('canvas'); c.width = f.w * zoom; c.height = f.h * zoom;
          c.style.cssText = `display:block;background:${bg};margin-bottom:2px`;
          const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0, c.width, c.height);
          fig.appendChild(c);
        }
        const cap = document.createElement('figcaption'); cap.textContent = name; fig.appendChild(cap);
        row.appendChild(fig);
      }
      document.body.appendChild(row);
    }
  }, { only, zoom, mask: !!process.env.MASK, floor: process.env.FLOOR || '#8a4a28' });
  if (process.env.LIST) {
    const r = await page.evaluate(() => ({ filled: window.FILLED, frames: Object.fromEntries([...document.querySelectorAll('body > div')].map(d => [d.firstChild.textContent.split(' ')[0], [...d.querySelectorAll('figcaption')].map(c => c.textContent)])) }));
    console.log(JSON.stringify(r));
  }
  await page.screenshot({ path: out, fullPage: true });
  await b.close();
})();
