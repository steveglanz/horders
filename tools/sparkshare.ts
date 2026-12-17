/**
 * 1.0 Checkpoint 4, "no Spark in more than 40% of winning builds" (roadmap batch 10 step 6): per class at average skill,
 * in the six solo/party launch places at their unlock tiers (tools/matrix.ts PLACES, the same runs the merge gate plays),
 * the share of WINNING runs whose main hero holds each Spark, play-changer, Fusion and Relic at the end, and how often
 * each card was offered and taken (a card offered in many runs but taken in under 5% of them is a dead Spark).
 *
 *   npx tsx tools/sparkshare.ts                         all 6 places x 5 classes, seeds 1-20, OUT=sparkshare.json
 *   PLACES=kiln,foundry CLASSES=lumen SEEDS=1-40        any slice (run slices in parallel, each with its own OUT)
 *   BLUEPRINTS=all                                      the main hero holds every Blueprint (the full CP4 pool), as in matrix.ts
 *   REPORT=a.json,b.json npx tsx tools/sparkshare.ts    merge slices and print the tables (markdown)
 *
 * Reading (docs/design/balance.md "Spark share"): the 40% rule is read on choices the player makes between equals:
 * play-changers (one per delve, three or more offered in turn), Fusions and Relics. Plain Sparks sit above 40% by
 * construction (five plain cards, most of them taken by the end of a delve) and the bot takes Relics in a fixed order
 * (BOT_RELICS in sim/bot.ts), so a high Relic share there is the bot's order, not the Relic's strength.
 */
import { readFileSync, writeFileSync } from 'fs';
import { CLASSES, PLACES, playRun } from './matrix';
import { BLUEPRINTS, FUSIONS, SPARKS, TALENTS, type ClassId, type TalentId } from '../sim/content/emberwright';
import { RELICS, type RelicId } from '../sim/content/relics';
import type { DungeonId } from '../sim/content/dungeon';

type Kind = 'plain' | 'change' | 'fusion' | 'relic';
interface Card { kind: Kind; offered: number; taken: number; inWins: number }
interface Cell { place: DungeonId; tier: number; cls: ClassId; runs: number; wins: number; cards: Record<string, Card> }

function kindOf(cls: ClassId, id: string): Kind {
  if (id in RELICS) return 'relic';
  if (FUSIONS[cls].includes(id as TalentId)) return 'fusion';
  if (SPARKS[cls].change.includes(id as TalentId) || BLUEPRINTS[cls].some((b) => b.id === id && b.change)) return 'change';
  return 'plain';
}

function seedList(): number[] {
  const [a, b] = (process.env.SEEDS ?? '1-20').split('-').map(Number);
  const out: number[] = [];
  for (let s = a; s <= (b ?? a); s++) out.push(s);
  return out;
}

export function measure(place: DungeonId, tier: number, cls: ClassId, seeds: number[], hero?: string): Cell {
  const cards: Record<string, Card> = {};
  const card = (id: string) => (cards[id] ??= { kind: kindOf(cls, id), offered: 0, taken: 0, inWins: 0 });
  let wins = 0;
  for (const seed of seeds) {
    const offered = new Set<string>();
    const r = playRun(place, tier, cls, seed, hero, false, (w, h) => {
      if (h !== 0) return;
      for (const c of w.choices) offered.add(c.relic ?? c.id);
    });
    const w = r.world;
    w.use(0);
    const held = new Set<string>(Object.keys(w.talents).filter((id) => (w.talents[id as TalentId] ?? 0) > 0));
    if (w.player.relic) held.add(w.player.relic);
    for (const id of offered) card(id).offered++;
    for (const id of held) { card(id).taken++; if (r.win) card(id).inWins++; }
    if (r.win) wins++;
  }
  return { place, tier, cls, runs: seeds.length, wins, cards };
}

const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);
const name = (id: string) => (id in RELICS ? RELICS[id as RelicId].name : TALENTS[id as TalentId]?.name ?? id);

export function report(cells: Cell[]): string {
  const lines: string[] = [];
  const over: string[] = [];
  const dead: string[] = [];
  for (const cls of CLASSES) {
    const mine = cells.filter((c) => c.cls === cls);
    if (!mine.length) continue;
    lines.push(`\n### ${cls}\n`);
    lines.push(`| card | kind | ${mine.map((c) => `${c.place} t${c.tier} (${c.wins}/${c.runs})`).join(' | ')} | max |`);
    lines.push(`|---|---|${mine.map(() => '---').join('|')}|---|`);
    const ids = [...new Set(mine.flatMap((c) => Object.keys(c.cards)))];
    const order: Kind[] = ['change', 'fusion', 'relic', 'plain'];
    ids.sort((a, b) => order.indexOf(kindOf(cls, a)) - order.indexOf(kindOf(cls, b)) || a.localeCompare(b));
    for (const id of ids) {
      const kind = kindOf(cls, id);
      let max = 0;
      const row = mine.map((c) => {
        const k = c.cards[id];
        if (!k) return '-';
        const share = pct(k.inWins, c.wins);
        if (share > max) max = share;
        // Dead: offered in at least 5 runs of the cell, taken in under 5% of the runs it was offered in.
        if (kind !== 'relic' && k.offered >= 5 && k.taken < 0.05 * k.offered) dead.push(`${cls} ${name(id)} at ${c.place} t${c.tier}: offered ${k.offered}, taken ${k.taken}`);
        return `${share}% (${k.taken}/${k.offered})`;
      });
      if (max > 40 && kind !== 'plain') over.push(`${cls} ${name(id)} (${kind}) ${max}%`);
      lines.push(`| ${name(id)} | ${kind} | ${row.join(' | ')} | ${max}% |`);
    }
  }
  lines.unshift(`Cell: % of winning runs holding the card (runs taken / runs offered). Over 40% (play-changer, Fusion, Relic): ${over.length ? over.join('; ') : 'none'}. Dead (offered >= 5, taken < 5%): ${dead.length ? dead.join('; ') : 'none'}.`);
  return lines.join('\n');
}

if (process.argv[1]?.endsWith('sparkshare.ts')) {
  if (process.env.REPORT) {
    const cells = process.env.REPORT.split(',').flatMap((f) => JSON.parse(readFileSync(f, 'utf8')) as Cell[]);
    console.log(report(cells));
  } else {
    const places = process.env.PLACES?.split(',');
    const classes = (process.env.CLASSES?.split(',') ?? CLASSES) as ClassId[];
    const seeds = seedList();
    const cells: Cell[] = [];
    for (const p of PLACES.filter((p) => !p.lead && (!places || places.includes(p.place)))) {
      for (const cls of classes) {
        const c = measure(p.place, p.tier, cls, seeds, p.hero);
        cells.push(c);
        console.error(`${p.place} t${p.tier} ${cls}: ${c.wins}/${c.runs}`);
      }
    }
    writeFileSync(process.env.OUT ?? 'sparkshare.json', JSON.stringify(cells));
    console.log(report(cells));
  }
}
