// Kiln boss room in the clay glaze (11 Dec 2026). Re-makes this folder's shots with docs/art/kiln-glaze/shots.cjs.
// Usage: npm run build && node docs/art/kiln-boss-clay/shots.cjs <dist> <outDir> <tag>
// Runs: boss room near the north rim and at the centre (430x932, iPhone 15 Pro Max) and 4 heroes at 320x568 (draws).
const { execFileSync } = require('child_process'); const path = require('path');
const [dist = 'dist', out = 'shots', tag = 'after'] = process.argv.slice(2);
const tool = path.resolve(__dirname, '../kiln-glaze/shots.cjs');
const run = (env) => execFileSync('node', [tool, dist, out, tag], { env: { ...process.env, ...env }, stdio: 'inherit' });
run({});
run({ SPOT: '0,0' });
run({ PARTY: '1', VW: '320', VH: '568', DSF: '1' });
