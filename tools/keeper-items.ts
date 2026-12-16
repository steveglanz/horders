// Prints every Hearthkeeper line from sim/keeper.ts as JSON [{id, text}] for tools/keeperfit.cjs (batch 7 step 2),
// plus the town bubble's two other lines (the home hub's and the Long Hall's), read from their source files since
// those modules need a browser.
import { readFileSync } from 'fs';
import { KEEPER_LINES } from '../sim/keeper';
const grab = (file: string, re: RegExp): string => {
  const m = readFileSync(file, 'utf8').match(re);
  if (!m) throw new Error(`keeper-items: no match for ${re} in ${file}`);
  return m[1];
};
const extra = [
  { id: 'homeTown', text: grab('client/opening.ts', /^\s*town: '([^']+)'/m) },
  { id: 'longHall', text: grab('client/hub.ts', /LONG_HALL_LINE = '([^']+)'/) },
];
console.log(JSON.stringify([...KEEPER_LINES.map((l) => ({ id: l.id, text: l.text })), ...extra]));
