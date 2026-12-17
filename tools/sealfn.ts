// Builds the First Seal server check (server/seal-verify.ts + server/sealcheck.ts, batch 10 step 5) into one file for
// Supabase Edge Functions: supabase/functions/seal-verify/index.ts (git-ignored: build it, then put it live).
// Usage: npx tsx tools/sealfn.ts
// Going live needs Steve's go (docs/store/closed-test.md D3): migration 0013 first, the store keys as Edge Function
// secrets, then this file as a function named seal-verify. Then GET .../functions/v1/seal-verify answers which keys
// are set ({ apple, google }).
import { build } from 'esbuild';
import { mkdirSync, statSync } from 'node:fs';

const out = 'supabase/functions/seal-verify/index.ts';
mkdirSync('supabase/functions/seal-verify', { recursive: true });
await build({
  entryPoints: ['server/seal-verify.ts'],
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  outfile: out,
  banner: { js: '// @ts-nocheck\n// Built by tools/sealfn.ts from server/seal-verify.ts and server/sealcheck.ts. Do not edit.' },
  logLevel: 'warning',
});
console.log(`${out}: ${(statSync(out).size / 1024).toFixed(1)} KB`);
