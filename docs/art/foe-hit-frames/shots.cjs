// Batch 14 fix 6c: each filled set's standing frame beside its new hit0/hit1 (recoil) and idle1 (breath), then its wind/atk.
// Usage from the repo root: ZOOM=4 node docs/art/foe-hit-frames/shots.cjs out.png rift,ashling,ashmaw  (no build needed)
const { chromium } = require('playwright');
const esbuild = require('esbuild');
const fs = require('fs');
const src = fs.readFileSync(require('path').resolve(__dirname, '../../../tools/foeframes.cjs'), 'utf8');
const entry = src.match(/const entry = "(.*?)";/)[1];
const keys = process.argv[3].split(','), zoom = +(process.env.ZOOM || 4);
(async () => {
  const js = esbuild.buildSync({ stdin: { contents: entry, resolveDir: require('path').resolve(__dirname, '../../../client/hd2d'), loader: 'ts' }, bundle: true, write: false, format: 'iife', globalName: 'FOES' }).outputFiles[0].text;
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1400, height: 400 } });
  await page.setContent('<body style="margin:0;background:#2a1d17;color:#eee;font:12px sans-serif"></body>'); await page.addScriptTag({ content: js });
  await page.evaluate(({ keys, zoom }) => {
    const sets = {}; for (const [n, fn] of Object.entries(FOES)) if (n !== 'fillFrames') Object.assign(sets, fn());
    FOES.fillFrames(sets);
    for (const k of keys) { const s = sets[k]; const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px;align-items:flex-end;padding:4px';
      const l = document.createElement('div'); l.textContent = k; l.style.width = '90px'; row.appendChild(l);
      for (const n of ['idle0', 'hit0', 'hit1', 'idle1', 'wind', 'atk']) { const f = s[n]; if (!f) continue; const c = document.createElement('canvas'); c.width = f.w * zoom; c.height = f.h * zoom; c.style.background = '#8a4a28'; c.title = n;
        const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(f.m, 0, 0, c.width, c.height); const fig = document.createElement('figure'); fig.style.margin = 0; fig.appendChild(c); const cap = document.createElement('figcaption'); cap.textContent = n; fig.appendChild(cap); row.appendChild(fig); }
      document.body.appendChild(row); }
  }, { keys, zoom });
  await page.screenshot({ path: process.argv[2], fullPage: true }); await b.close();
})();
