// Batch 8 step 6 (Checkpoint 6): copies the real hero files we hold in project files into tests/fixtures/real-saves/,
// with anything that could name a person stripped (player names, link codes, account ids). The files are our own
// test heroes (balance runs, the AI playtest panel, the 20-hour run), not players' saves.
// Usage: node tools/realsaves.cjs [projectFilesRoot]   (default /mnt/project-files/horders)
// tests/real-saves.test.ts loads every file this writes the way client/save.ts does and checks nothing is lost.
const fs = require('node:fs');
const path = require('node:path');

const root = process.argv[2] ?? '/mnt/project-files/horders';
const out = path.join(__dirname, '..', 'tests', 'fixtures', 'real-saves');
// Where hero files live in project files (all of them as of 16 Dec 2026), and a short tag for each.
const SOURCES = [
  ['skills/balance/heroes-r2', 'r2'],
  ['classes/plant-to-shoot/heroes', 'plant'],
  ['design/heroes', 'design'],
  ['playtesters/reports/2026-12-13-full-build/heroes', 'panel13'],
  ['playtesters/reports/2026-12-15-batch5/heroes', 'panel15'],
  ['playtesters/reports/2026-12-16-batch7', 'panel16'],
  // Played on the live site's own build of 20 Dec 2026 (main 1704435), batch 20 step 8.
  ['engineering/batch20-step8/heroes', 'live1704435'],
];
/** Keys that name a person or link a device to an account; dropped wherever they appear. */
const PERSONAL = new Set(['name', 'heroName', 'playerName', 'displayName', 'link', 'linkCode', 'code', 'account', 'accountId', 'userId', 'user', 'email', 'device', 'deviceId']);

function strip(v, top) {
  if (Array.isArray(v)) return v.map((x) => strip(x, false));
  if (!v || typeof v !== 'object') return v;
  const o = {};
  for (const [k, x] of Object.entries(v)) {
    // Item and Treasure names are game text, not a person's: only the save's own top-level fields and its roster/wear are stripped.
    if (PERSONAL.has(k) && (top || k !== 'name')) continue;
    o[k] = strip(x, k === 'roster' || k === 'wear');
  }
  return o;
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

fs.mkdirSync(out, { recursive: true });
let n = 0;
for (const [rel, tag] of SOURCES) {
  const dir = path.join(root, rel);
  if (!fs.existsSync(dir)) { console.log(`missing ${dir}`); continue; }
  for (const f of walk(dir).filter((p) => p.endsWith('.json')).sort()) {
    const raw = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (!raw || raw.version !== 1 || !Array.isArray(raw.inventory)) continue;
    const name = [tag, ...path.relative(dir, f).replace(/\.json$/, '').split(path.sep)].join('-') + '.json';
    fs.writeFileSync(path.join(out, name), JSON.stringify(strip(raw, true)) + '\n');
    n++;
  }
}
console.log(`${n} hero files written to ${path.relative(process.cwd(), out)}`);
