// Contact sheet of the 3D view's pixel foe frames (client/hd2d/foes48.ts), nearest-neighbour at ZOOM x, on a dark
// floor and a warm Kiln floor, so a frame can be judged without a delve. No build needed (bundles foes48.ts).
// Usage: node tools/foeframes.cjs out.png [keys]   keys: comma list of texture keys, default all sets.
// ZOOM=8 (default) sets the size. MASK=1 also shows each frame's glow mask. FLOOR=#hex swaps the warm Kiln floor
// (e.g. FLOOR=#4a5550 for the Foundry's green-grey stone).
// CHECK=1 (CI's art job, batch 12 step 4): no sheet (the full sheet at ZOOM 8 is too big for a small runner), every
// frame drawn and checked instead (tools/framecheck.cjs: right size, not blank, not a filled box); exit 1 on any fail.
const { chromium } = require('playwright');
const esbuild = require('esbuild');
const path = require('path');
const out = process.argv[2] || 'tools/shots/foeframes.png';
const only = process.argv[3] ? process.argv[3].split(',') : null;
const zoom = Number(process.env.ZOOM) || 8;
(async () => {
  // Every place's pixel sets: foes48.ts (Kiln, Foundry, Glarewell), the files split off it (foescold48.ts, foeshammer48.ts) and the bosses (bosses48.ts, glassheir48.ts, maelra48.ts, ebb48.ts, bankedqueen48.ts, uncle48.ts, glut48.ts, slag48.ts, colossus48.ts, regent48.ts, fork48.ts, stamp48.ts), then
  // the re-glazed Ashvents/Pressworks foes (reglaze48.ts) and the Pressworks' own press tools (press48.ts), as renderer.ts does.
  const entry = "export { foeSets } from './foes48'; export { coldSets } from './foescold48'; export { hammerSets } from './foeshammer48'; export { bossSets } from './bosses48'; export { heirSets } from './glassheir48'; export { maelraSets } from './maelra48'; export { ebbSets } from './ebb48'; export { queenSets } from './bankedqueen48'; export { uncleSets } from './uncle48'; export { glutSets } from './glut48'; export { slagSets } from './slag48'; export { colossusSets } from './colossus48'; export { regentSets } from './regent48'; export { forkSets } from './fork48'; export { stampSets } from './stamp48'; export { reglazeSets } from './reglaze48'; export { pressSets } from './press48';";
  const js = esbuild.buildSync({ stdin: { contents: entry, resolveDir: path.resolve(__dirname, '../client/hd2d'), loader: 'ts' }, bundle: true, write: false, format: 'iife', globalName: 'FOES' }).outputFiles[0].text;
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 1800, height: 900 } });
  await page.setContent('<body style="margin:0;background:#120d0b"></body>');
  await page.addScriptTag({ content: js });
  if (process.env.CHECK) {
    const { checkFrames, report } = require('./framecheck.cjs');
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    const r = await checkFrames(page, () => { const P = { ...FOES.foeSets(), ...FOES.coldSets(), ...FOES.hammerSets(), ...FOES.bossSets(), ...FOES.heirSets(), ...FOES.maelraSets(), ...FOES.ebbSets(), ...FOES.queenSets(), ...FOES.uncleSets(), ...FOES.glutSets(), ...FOES.slagSets(), ...FOES.colossusSets(), ...FOES.regentSets(), ...FOES.forkSets(), ...FOES.stampSets() }; Object.assign(P, FOES.reglazeSets(P)); Object.assign(P, FOES.pressSets()); return P; }, ['0']);
    for (const e of errs) r.fails.push(`page error: ${e}`);
    report('foe frames', r);
    await b.close();
    return;
  }
  await page.evaluate(({ only, zoom, mask, floor }) => {
    // The same table the 3D view builds (renderer.ts PIX): the pixel sets, then the re-glazed foes and the Pressworks'
    // own clay press tools over them.
    const sets = { ...FOES.foeSets(), ...FOES.coldSets(), ...FOES.hammerSets(), ...FOES.bossSets(), ...FOES.heirSets(), ...FOES.maelraSets(), ...FOES.ebbSets(), ...FOES.queenSets(), ...FOES.uncleSets(), ...FOES.glutSets(), ...FOES.slagSets(), ...FOES.colossusSets(), ...FOES.regentSets(), ...FOES.forkSets(), ...FOES.stampSets() };
    Object.assign(sets, FOES.reglazeSets(sets)); Object.assign(sets, FOES.pressSets());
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
  await page.screenshot({ path: out, fullPage: true });
  await b.close();
})();
