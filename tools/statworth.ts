// Batch 16 step 5zzze (22 Dec 2026): is a point of item score worth the same whichever stat it is? Plays the same runs
// (same seeds, bot and boss) with a hero's gear as it is and with S item score of one stat added on top, and prints
// per stat: wins, foe health taken off a second (while a foe is within 500), health lost a minute (share of max
// health) and the median win time. A fair score gives every stat about the same gain.
//   HERO=<save.json> AT=kiln:15:44 S=60 N=100 S0=1 WHO=avg|casual|bot VS=none,power,swiftness npx vite-node tools/statworth.ts
// AT is place:tier[:Key level]. VS takes none and any stat, or stat=<amount> for a set amount (reach=-120 takes away).
import { readFileSync } from 'fs';
import { World, TICK } from '../sim/world';
import type { Enemy, Input } from '../sim/world';
import { botChoose, botInput, reactBot } from '../sim/bot';
import { STAT_SCORE, equippedItems, type HeroProfile } from '../sim/hero';
import type { Item, Stat } from '../sim/content/items';
import { keyOmens } from '../sim/content/keys';
import type { DungeonId } from '../sim/content/dungeon';
import { toolRules } from './omenopt';

const h: HeroProfile = JSON.parse(readFileSync(process.env.HERO ?? 'tools/heroes/hero-h15-rings.json', 'utf8'));
const cls = h.cls ?? 'emberwright';
const [place, t, k] = (process.env.AT ?? 'kiln:15:44').split(':');
const tier = Number(t), key = Number(k ?? 0), S = Number(process.env.S ?? 60);
const n = Number(process.env.N ?? 24), s0 = Number(process.env.S0 ?? 1), who = process.env.WHO ?? 'avg';
const worn = equippedItems(h);
const host = worn.find((i) => i.slot === 'chest') ?? worn[0];

for (const v of (process.env.VS ?? 'none,power,vitality,haste,crit,swiftness,reach').split(',')) {
  const [stat, set] = v.split('=') as [Stat | 'none', string | undefined];
  const add = stat === 'none' ? 0 : set !== undefined ? Number(set) : S / STAT_SCORE[stat];
  const gear: Item[] = stat === 'none' ? worn : worn.map((i) => (i === host ? { ...i, stats: [...i.stats, { stat, value: add }] } : i));
  let off = 0, near = 0, lost = 0, time = 0;
  const wins: number[] = [];
  for (let s = s0; s < s0 + n; s++) {
    const w = new World({
      seed: s * 7919, dungeon: place as DungeonId, tier, cls, halls: true, rules: toolRules(tier),
      ...(key ? { omens: keyOmens(tier, 2972, key), keyLevel: key } : {}), grit: 0, firstClear: false, gear,
      passives: h.passives, heroLevel: h.level, nextItemId: h.nextItemId, unlockLevel: h.level, runsDone: h.runs ?? 0,
    } as never);
    const drive: (w: World) => Input = who === 'bot' ? (x) => botInput(x, 1)
      : who === 'casual' ? reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt: s }) : reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: s });
    let prev = new Map<Enemy, number>(), hp = w.player.hp;
    while (w.state !== 'ended' && w.time < 900) {
      if (w.state === 'draft') { w.choose(botChoose(w), 0); continue; }
      w.step(drive(w));
      const now = new Map<Enemy, number>();
      let hit = 0, close = false;
      for (const e of w.enemies) {
        const left = e.alive ? Math.max(0, e.hp) : 0;
        hit += Math.max(0, (prev.get(e) ?? left) - left);
        if (e.alive) { now.set(e, left); close ||= Math.hypot(e.x - w.player.x, e.y - w.player.y) < 500; }
      }
      prev = now;
      if (hit || close) { off += hit; near += TICK; }
      lost += Math.max(0, hp - w.player.hp) / w.player.maxHp;
      hp = w.player.hp;
    }
    time += w.time;
    if (w.summary().victory) wins.push(w.time);
  }
  wins.sort((a, b) => a - b);
  console.log(`${cls} ${place} t${tier}${key ? ` +${key}` : ''} ${who} ${`${stat}${stat === 'none' ? '' : ` +${add.toFixed(1)}`}`.padEnd(17)} wins ${wins.length}/${n}, damage a second ${Math.round(off / near)}, `
    + `health lost a minute ${(100 * lost / (time / 60)).toFixed(1)}%, median win ${wins[wins.length >> 1]?.toFixed(0) ?? '-'} s`);
}
