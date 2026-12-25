import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, test } from 'vitest';

// Batch 19 step 8: the nightly's one table must never read green over a check that failed, crashed or never started.
const made: string[] = [];
afterEach(() => { for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true }); });
const yml = readFileSync('.github/workflows/phone-checks-nightly.yml', 'utf8');
const checks = [...yml.matchAll(/- \{ name: ([\w-]+), tool: ([\w-]+)/g)].map((m) => m[1]);

function report(results: Record<string, { log: string; code: string }>): string {
  const dir = mkdtempSync(join(tmpdir(), 'phone-')); made.push(dir);
  for (const [name, r] of Object.entries(results)) {
    mkdirSync(join(dir, `phone-${name}`));
    writeFileSync(join(dir, `phone-${name}`, `${name}.log`), r.log);
    writeFileSync(join(dir, `phone-${name}`, 'exit-code'), `${r.code}\n`);
  }
  return execFileSync('node', ['tools/ci/phone-report.cjs', dir], { encoding: 'utf8' });
}
const allPass = () => Object.fromEntries(checks.map((c) => [c, { log: 'ok   fine\nALL PASS\n', code: '0' }]));

test('every check passing reads as all pass', () => {
  expect(checks.length).toBeGreaterThanOrEqual(14);
  expect(report(allPass())).toContain(`all ${checks.length} pass`);
});

test('a failure, a crash and a missing check are each named', () => {
  const r = allPass();
  r['uxaudit-p320'] = { log: 'ok   one\nFAIL (p320) town: under 44 px: #setBtn "Settings" 40x40\n1 FAILED\n', code: '1' };
  r.bannerline = { log: 'Error: boom\n', code: '1' };
  delete r.soakcheck;
  const out = report(r);
  expect(out).toContain(`3 of ${checks.length} not passing: uxaudit-p320, bannerline, soakcheck`);
  expect(out).toContain('#setBtn "Settings" 40x40');
  expect(out).toContain('Error: boom');
  expect(out).toMatch(/soakcheck \| \*\*NO RESULT\*\*/);
});

test('coldstart gives its numbers when it passes', () => {
  const r = allPass();
  r.coldstart = { log: "coldstart app: PHONE WAIT 3.7 s median of 3 (from the title's first frame)\n", code: '0' };
  expect(report(r)).toContain('PHONE WAIT 3.7 s');
});

test('coldstart against the old build is shown, and named when main is slower', () => {
  const r = allPass();
  const line = 'coldstart app: AGAINST OLD BUILD PHONE WAIT 3.94 s, old 3.92 s: +0.5% (medians of 9 loads each, limit +10.0%)';
  r.coldstart = { log: `${line}\n`, code: '0' };
  expect(report(r)).toContain('AGAINST OLD BUILD PHONE WAIT 3.94 s');
  r.coldstart = { log: `FAIL ${line.replace('+0.5%', '+14.0%')}\n`, code: '1' };
  const out = report(r);
  expect(out).toContain('1 of');
  expect(out).toContain('+14.0%');
});
