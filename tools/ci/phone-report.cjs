// The one table of a Phone checks nightly run (batch 19 step 8): every check in the workflow's matrix, whether it passed,
// and what it said if it did not. The workflow's `report` job prints it to its log and to the run's summary.
//   node tools/ci/phone-report.cjs <dir>   <dir>/phone-<check>/ holds that check's <check>.log and exit-code
// The checks are read from the workflow file, so one that crashed or never started shows as "no result", not as a gap.
// Always exits 0: the check's own job is what goes red.
const fs = require('fs'), path = require('path');
const dir = process.argv[2] || 'results';
const yml = fs.readFileSync(path.resolve(__dirname, '../../.github/workflows/phone-checks-nightly.yml'), 'utf8');
const names = [...yml.matchAll(/^\s+- \{ name: ([\w-]+),/gm)].map((m) => m[1]);
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
const SHOWN = 5;

const rows = names.map((name) => {
  const at = path.join(dir, `phone-${name}`);
  const log = read(path.join(at, `${name}.log`)), code = read(path.join(at, 'exit-code'))?.trim();
  const lines = (log ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
  const said = lines.filter((l) => /^(FAIL|FAILED|ERR)\b/.test(l));
  const state = code === undefined ? 'NO RESULT' : code === '0' ? 'pass' : 'FAIL';
  let notes = [];
  if (state === 'FAIL') {
    // A crash prints no FAIL line: its last lines say why.
    notes = said.length ? said.slice(0, SHOWN) : lines.slice(-SHOWN);
    if (said.length > SHOWN) notes.push(`and ${said.length - SHOWN} more, in the log`);
  } else if (state === 'NO RESULT') notes = ['crashed, timed out or never started: open its job'];
  if (name === 'coldstart') notes.push(...lines.filter((l) => /^coldstart app: (TITLE TO PLAY|PHONE WAIT|AGAINST OLD BUILD)/.test(l)).map((l) => l.replace(/^coldstart app: /, '')));
  return { name, state, notes };
});

const bad = rows.filter((r) => r.state !== 'pass');
console.log(`## Phone checks: ${bad.length ? `${bad.length} of ${rows.length} not passing: ${bad.map((r) => r.name).join(', ')}` : `all ${rows.length} pass`}\n`);
console.log('| Check | Result | Notes |\n|---|---|---|');
for (const r of rows) console.log(`| ${r.name} | ${r.state === 'pass' ? 'pass' : `**${r.state}**`} | ${r.notes.map((n) => n.replace(/\|/g, '/').replace(/</g, '&lt;').slice(0, 300)).join('<br>')} |`);
