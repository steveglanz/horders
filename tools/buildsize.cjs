// Prints the build's download size (top ten step 15, "Steady on every phone"; Eternal Hero's reviews punish big,
// slow updates). Runs in CI from tools/neverlose.cjs after `npm run build`, so every PR's test log shows it.
//   node tools/buildsize.cjs        reads dist/
// "To the first delve" is what a phone fetches before its first 3D fight, gzipped as a web server sends it: index.html
// (the whole 2D game; the title screen needs only this) and hd2d.js (three.js and the 3D look, fetched while the
// title screen is idle or on the first Delve, client/hd2d/api.ts). Songs stream one at a time when a place starts, so they are
// listed apart (the store app ships them inside the package).
const fs = require('fs'), path = require('path'), zlib = require('zlib');

const dist = path.resolve(process.argv[2] || 'dist');
if (!fs.existsSync(dist)) { console.log(`build size: no ${dist} (run npm run build first)`); process.exit(0); }

const mb = (n) => (n / 1048576).toFixed(2) + ' MB';
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = walk(dist).map((f) => ({ name: path.relative(dist, f), raw: fs.statSync(f).size }));

const FIRST = ['index.html', 'hd2d.js'];
let firstRaw = 0, firstGz = 0;
for (const name of FIRST) {
  const f = files.find((x) => x.name === name);
  if (!f) { console.log(`build size: ${name} missing`); continue; }
  const gz = zlib.gzipSync(fs.readFileSync(path.join(dist, name)), { level: 9 }).length;
  firstRaw += f.raw; firstGz += gz;
  console.log(`build size: ${name} ${mb(f.raw)} (${mb(gz)} gzipped)`);
}
const music = files.filter((f) => f.name.startsWith('music' + path.sep));
const musicRaw = music.reduce((s, f) => s + f.raw, 0);
const all = files.reduce((s, f) => s + f.raw, 0);
console.log(`build size: TO THE FIRST DELVE ${mb(firstGz)} gzipped (${mb(firstRaw)} raw)`);
console.log(`build size: songs ${music.length} files, ${mb(musicRaw)} (one streams per place)`);
console.log(`build size: whole dist ${mb(all)} in ${files.length} files`);
