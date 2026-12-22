import { World } from '../../sim/world'; import { botChoose, botInput } from '../../sim/bot';
const r: string[] = [];
for (let s = 1; s <= 12; s++) { const w = new World({ seed: s, dungeon: 'ashvents', tier: 7, halls: true, runsDone: 5 } as never);
 while (w.state !== 'ended' && w.time < 600 && !w.enemies.some((e) => e.alive && e.kind === 'ysmeret')) { if (w.state === 'draft') w.choose(botChoose(w)); else w.step(botInput(w)); }
 r.push(`${s}:${w.state === 'ended' ? 'dies ' + w.halls!.packs.filter((p) => p.main && p.state === 'cleared').map((p) => p.role) : 'boss'}`); }
console.log(r.join(' '));
