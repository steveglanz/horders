import { World } from '../../sim/world';
import { botChoose, botInput } from '../../sim/bot';
const out: string[] = [];
for (const cls of ['bulwark', 'emberwright'] as const) for (let seed = 1; seed <= 6; seed++) {
  const w = new World({ seed, tier: 2, halls: true, cls, runsDone: 5 } as never);
  let guard = 0;
  while (w.state !== 'ended' && guard++ < 200000) { if (w.state === 'draft') w.choose(botChoose(w)); else w.step(botInput(w)); }
  out.push(`${cls} ${seed} ${w.victory ? 'W' : 'L'} ${w.time.toFixed(1)} chest=${w.halls?.chest?.open ?? '-'}`);
}
console.log(out.join('\n'));
