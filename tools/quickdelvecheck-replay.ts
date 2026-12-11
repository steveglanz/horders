// Replays a Quick Delve claim (from tools/quickdelvecheck.cjs) with the server check, here in Node.
// Usage: npx tsx tools/quickdelvecheck-replay.ts <claim.json>
import { readFileSync } from 'node:fs';
import { checkQuickDelve, type QuickClaim } from '../sim/quickcheck';
import { simHash } from './simhash';

const claim = JSON.parse(readFileSync(process.argv[2], 'utf8')) as QuickClaim;
const t0 = performance.now();
const r = checkQuickDelve(claim, claim.opts.bounty!, simHash());
console.log(JSON.stringify(r), `${Math.round(performance.now() - t0)} ms`);
process.exit(r.ok ? 0 : 1);
