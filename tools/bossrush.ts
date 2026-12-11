/**
 * Top ten step 14, Boss Rush (sim/content/bossrush.ts, docs/design/boss-rush.md): plays whole Rushes with the average
 * skill bot (tools/matrix.ts) and prints, per class, Rushes finished, the median Rush time, where the losses fell and
 * the median seconds per boss.
 *
 *   npx tsx tools/bossrush.ts                          every class, seeds 1-20, the full Rush with hero-t13 gear
 *   MAXTIER=4 HERO=hero-t4 npx tsx tools/bossrush.ts   the Rush at the First Seal (Kiln + Foundry)
 *   CLASSES=lumen SEEDS=1-5                            any slice
 */
import { existsSync, readFileSync } from 'fs';
import { World } from '../sim/world';
import { botChoose, reactBot } from '../sim/bot';
import { equippedItems, HeroProfile, toTreasures } from '../sim/hero';
import type { ClassId } from '../sim/content/emberwright';
import { RUSH_RUN, RushCarry, carryOf, rushOptions, rushPlaces } from '../sim/content/bossrush';

const heroFile = (cls: ClassId, file?: string): HeroProfile | null => {
  if (!file) return null;
  const f = new URL(`./heroes/matrix/${cls}/${file}.json`, import.meta.url);
  return existsSync(f) ? toTreasures(JSON.parse(readFileSync(f, 'utf8'))) : null;
};

export interface RushResult {
  /** Bosses felled. */
  felled: number;
  of: number;
  /** Seconds, all legs. */
  time: number;
  /** Seconds per leg played (the last one is the loss on a failed Rush). */
  legs: number[];
  /** Health share left after each leg. */
  hp: number[];
}

/** One whole Rush with the average skill bot. */
export function playRush(cls: ClassId, seed: number, maxTier: number, hero?: string, skill = 1): RushResult {
  const h = heroFile(cls, hero);
  const places = rushPlaces(maxTier);
  const base = { seed, cls, ...(h ? { gear: equippedItems(h), passives: h.passives, heroLevel: h.level, nextItemId: h.nextItemId } : {}) };
  const out: RushResult = { felled: 0, of: places.length, time: 0, legs: [], hp: [] };
  let carry: RushCarry | undefined;
  for (let leg = 0; leg < places.length; leg++) {
    const w = new World(rushOptions(base, places, leg, carry));
    const drive = reactBot(0.3, skill, { forget: 0.2, stepErr: 0.5, salt: seed * 16 + leg });
    while (w.state !== 'ended' && w.time < 600) {
      if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
      w.step(drive(w));
    }
    out.legs.push(w.time);
    out.time += w.time;
    const won = w.summary().victory;
    carry = carryOf(w, carry);
    out.hp.push(carry.hp);
    if (!won) break;
    out.felled++;
  }
  return out;
}

const med = (xs: number[]) => { if (!xs.length) return NaN; const s = [...xs].sort((a, b) => a - b); return Math.round(s[s.length >> 1]); };

if (process.argv[1]?.endsWith('bossrush.ts')) {
  // TUNE=bossHp=1.5,doorLevels=3: try RUSH_RUN values without editing them.
  for (const kv of (process.env.TUNE ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (RUSH_RUN as Record<string, unknown>)[k] = Number(v); }
  const [a, b] = (process.env.SEEDS ?? '1-20').split('-').map(Number);
  const maxTier = Number(process.env.MAXTIER ?? 14);
  const hero = process.env.HERO ?? 'hero-t13';
  const places = rushPlaces(maxTier);
  console.log(`Boss Rush: ${places.join(', ')} | hero ${hero} | seeds ${a}-${b ?? a}`);
  for (const cls of (process.env.CLASSES ?? 'emberwright,duskblade,bulwark,lumen,slagbinder').split(',') as ClassId[]) {
    const done: number[] = [];
    const fell = places.map(() => 0);
    const per: number[][] = places.map(() => []);
    for (let s = a; s <= (b ?? a); s++) {
      const r = playRush(cls, s, maxTier, hero);
      if (r.felled === r.of) done.push(r.time);
      else fell[r.felled]++;
      r.legs.forEach((t, k) => { if (k < r.felled) per[k].push(t); });
    }
    const n = (b ?? a) - a + 1;
    console.log(`${cls.padEnd(11)} finished ${done.length}/${n}  rush med ${med(done)} s  lost at ${places.map((p, k) => `${p} ${fell[k]}`).join(' ')}  boss med ${per.map((x) => med(x)).join('/')}`);
  }
}
