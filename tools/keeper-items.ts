// Prints every Hearthkeeper line from sim/keeper.ts as JSON [{id, text}] for tools/keeperfit.cjs (batch 7 step 2).
import { KEEPER_LINES } from '../sim/keeper';
console.log(JSON.stringify(KEEPER_LINES.map((l) => ({ id: l.id, text: l.text }))));
