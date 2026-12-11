// The Quick Delve server check (sim/quickcheck.ts) only replays runs played on the same sim. This hash names that sim:
// SHA-256 of every sim/**/*.ts file (path and text, line endings made \n so a Windows checkout hashes the same).
// vite.config.ts puts it in the client as __SIM_HASH__, tools/quickfn.ts puts it in the server function.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

function files(dir: string): string[] {
  return readdirSync(dir).sort().flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : [];
  });
}

export function simHash(root = process.cwd()): string {
  const h = createHash('sha256');
  for (const f of files(join(root, 'sim'))) {
    h.update(relative(root, f).split('\\').join('/'));
    h.update('\0');
    h.update(readFileSync(f, 'utf8').replace(/\r\n/g, '\n'));
    h.update('\0');
  }
  return h.digest('hex').slice(0, 16);
}

if (process.argv[1]?.endsWith('simhash.ts')) console.log(simHash());
