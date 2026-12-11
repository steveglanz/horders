// Builds the Quick Delve server check (server/quick-delve.ts + the sim) into one file for Supabase Edge Functions:
// supabase/functions/quick-delve/index.ts (git-ignored: build it, then put it live). Usage: npx tsx tools/quickfn.ts
// Going live (needs Steve's yes): the Supabase CLI with his access token, or paste the file into the dashboard's
// Edge Functions editor as a function named quick-delve. Then GET .../functions/v1/quick-delve must answer this hash.
import { build } from 'esbuild';
import { mkdirSync, statSync } from 'node:fs';
import { simHash } from './simhash';

const out = 'supabase/functions/quick-delve/index.ts';
mkdirSync('supabase/functions/quick-delve', { recursive: true });
const hash = simHash();
await build({
  entryPoints: ['server/quick-delve.ts'],
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  outfile: out,
  define: { __SIM_HASH__: JSON.stringify(hash) },
  banner: { js: `// @ts-nocheck\n// Built by tools/quickfn.ts from server/quick-delve.ts and sim/ (sim ${hash}). Do not edit.` },
  logLevel: 'warning',
});
console.log(`${out}: ${(statSync(out).size / 1024).toFixed(0)} KB, sim ${hash}`);
