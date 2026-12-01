// node tools/kit/itch.cjs <luizmelo slug or itch.io page url> <outdir>: download a free itch.io pack the way a browser does (name your own price, 0).
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [slug, out] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true }); const p = await ctx.newPage();
  const B = slug.startsWith("http") ? slug : `https://luizmelo.itch.io/${slug}`;
  await p.goto(B, { waitUntil: 'domcontentloaded' });
  const url = await p.evaluate(async (B) => { const c = document.querySelector('meta[name=csrf_token]')?.content || document.querySelector('[name=csrf_token]')?.value; const r = await fetch(B + '/download_url', { method: 'POST', body: new URLSearchParams({ csrf_token: c }) }); return (await r.json()).url; }, B);
  await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(2500);
  const btns = p.locator('.download_btn');
  console.log('buttons', await btns.count());
  for (let i = 0; i < await btns.count(); i++) {
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), btns.nth(i).click()]);
    const f = `${out}/${d.suggestedFilename()}`; await d.saveAs(f); console.log(slug, f, fs.statSync(f).size);
  }
  await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });
