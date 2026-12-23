/**
 * Batch 16 step 5zzzk: the card stops of a run, by place and class (docs/design/first-sight.md, "Batch 16 step 5zzzk").
 *
 *   npx tsx tools/cardstops.ts                              every gate cell, seeds 1-8, average skill
 *   PLACES=kiln CLASSES=lumen SEEDS=1-16 TIER=2 npx tsx tools/cardstops.ts
 *
 * A card is one draft screen (a deal of Sparks, or the Relic); taking the second Spark of a deal is no new screen. A
 * stop is a row of screens with no play between them. Picks counts every Spark and Relic taken. The bots walk
 * the main path only, so a side room's cards are on top. Plays the runs as the gate does (tools/matrix.ts playRun).
 */
import { CLASSES, PLACES, playRun } from './matrix';
import type { ClassId } from '../sim/content/emberwright';

const range = (s: string): number[] => { const [a, b = a] = s.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); };
const avg = (x: number[]): number => x.reduce((a, b) => a + b, 0) / Math.max(1, x.length);

const seeds = range(process.env.SEEDS ?? '1-8');
const places = process.env.PLACES?.split(',');
const classes = (process.env.CLASSES?.split(',') as ClassId[] | undefined) ?? CLASSES;
console.log('| Place, tier | Class | Wins | Picks a run | Screens a run (range) | Stops a run | Longest row (max) | Runs with 3+ in a row | Before the first fight | Run | Rows |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|');
for (const p of PLACES) {
  if (places && !places.includes(p.place)) continue;
  const tier = Number(process.env.TIER ?? p.tier);
  for (const cls of p.lead ? [p.lead] : classes) {
    const cards: number[] = [], picks: number[] = [], stops: number[] = [], long: number[] = [], before: number[] = [], time: number[] = [];
    const shapes = new Map<string, number>();
    let wins = 0;
    for (const seed of seeds) {
      const at: number[] = [];
      let took = 0;
      let early = 0;
      const r = playRun(p.place, tier, cls, seed, p.hero, !!p.lead, (w, h) => {
        if (h !== 0) return;
        took++;
        if (w.player.dealTook) return;
        at.push(w.time);
        if (!w.halls?.packs.some((k) => k.state !== 'asleep')) early++;
      });
      const rows: number[] = [];
      at.forEach((t, i) => { if (i === 0 || t - at[i - 1] > 0.5) rows.push(1); else rows[rows.length - 1]++; });
      cards.push(at.length); picks.push(took); stops.push(rows.length); long.push(Math.max(0, ...rows)); before.push(early); time.push(r.time);
      if (r.win) wins++;
      const s = rows.join('+');
      shapes.set(s, (shapes.get(s) ?? 0) + 1);
    }
    const top = [...shapes].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${k} (${n})`).join(', ');
    console.log(`| ${p.place} ${tier} | ${cls} | ${wins}/${seeds.length} | ${avg(picks).toFixed(1)} | ${avg(cards).toFixed(1)} (${Math.min(...cards)}-${Math.max(...cards)}) | ${avg(stops).toFixed(1)} | ${avg(long).toFixed(1)} (${Math.max(...long)}) | ${long.filter((n) => n >= 3).length}/${seeds.length} | ${avg(before).toFixed(1)} | ${Math.round(avg(time))} s | ${top} |`);
  }
}
