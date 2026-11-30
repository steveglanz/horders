// Contact sheet of the 3D view's pixel hero frames (client/hd2d/art.ts), drawn nearest-neighbour at ZOOM x, on a
// dark floor and on a warm Kiln floor, so a frame can be judged without a delve. No build needed (bundles art.ts).
// Usage: node tools/heroframes.cjs out.png [sets]   sets: comma list of art keys (sb,bw,lu,ew,db), default all.
// ZOOM=6 (default) sets the size. The colour frame is shown, then its glow mask under it (MASK=1).
const { chromium } = require('playwright');
const esbuild = require('esbuild');
const path = require('path');
const out = process.argv[2] || 'tools/shots/heroframes.png';
const sets = (process.argv[3] || 'sb,bw,lu,ew,db').split(',');
const zoom = Number(process.env.ZOOM) || 6;
(async () => {
  const js = esbuild.buildSync({ entryPoints: [path.resolve(__dirname, '../client/hd2d/art.ts')], bundle: true, write: false, format: 'iife', globalName: 'ART' }).outputFiles[0].text;
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 1600, height: 900 } });
  await page.setContent('<body style="margin:0;background:#120d0b"></body>');
  await page.addScriptTag({ content: js });
  await page.evaluate(({ sets, zoom, mask }) => {
    const F = ART.frames(true);
    const spec = (k) => (ART.HERO_SPEC && ART.HERO_SPEC[k]) || ART.HERO;
    document.body.style.cssText = 'margin:0;background:#120d0b;color:#d9c3b0;font:13px system-ui;padding:12px';
    for (const k of sets) {
      const set = F[k]; if (!set) continue;
      const s = spec(k);
      const row = document.createElement('div'); row.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px;align-items:flex-end';
      const h = document.createElement('div'); h.textContent = `${k}  (${s.W}x${s.H}, ${Object.keys(set).length} frames)`; h.style.width = '100%'; row.appendChild(h);
      for (const [name, f] of Object.entries(set)) {
        const fig = document.createElement('figure'); fig.style.cssText = 'margin:0;text-align:center';
        for (const [src, bg] of [[f.m, '#2a1d17'], [f.m, '#8a4a28'], ...(mask ? [[f.e, '#000']] : [])]) {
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
  }, { sets, zoom, mask: !!process.env.MASK });
  await page.screenshot({ path: out, fullPage: true });
  await b.close();
})();
