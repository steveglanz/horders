// Batch 16 step 5zzzw (23 Dec 2026): what each weapon effect does for one hero, and which of two weapons wins more.
// Plays the same delves (same seeds, bot and boss) with a different weapon in hand, and prints per weapon: wins, foe
// health taken off a second in rooms, at the boss and overall (while a foe is within 500), health lost a minute (share of
// max health) and the median win time.
//   HERO=<save.json> AT=kiln:15:44 N=40 S0=1 WHO=avg|casual|bot VS=worn,none,bankedFlame:3 [CAND=i143] [CANDS='{"swiftness":16.2,...}'] npx vite-node tools/weaponworth.ts
// AT is place:tier[:Key level]. VS takes worn, none (the worn weapon with no effect), <effect>[:rank] (that effect on the
// worn weapon's stats), cand (CAND, a bag item, as Equip would leave it), candNone and cand+<effect>[:rank], and
// none+<stat>=<amount> (no effect, that much more of one stat). CANDS gives cand these stats instead.
import { readFileSync } from 'fs';
import { World, TICK } from '../sim/world';
import type { Enemy, Input } from '../sim/world';
import { botChoose, botInput, reactBot } from '../sim/bot';
import { equippedItems, type HeroProfile } from '../sim/hero';
import { asWorn } from '../sim/forge';
import { TREASURES, type Item, type Stat, type TreasureId, type WeaponFxId } from '../sim/content/items';
import { keyOmens } from '../sim/content/keys';
import type { DungeonId } from '../sim/content/dungeon';
import { toolRules } from './omenopt';

const h: HeroProfile = JSON.parse(readFileSync(process.env.HERO ?? 'tools/heroes/hero-h10-keys.json', 'utf8'));
const cls = h.cls ?? 'emberwright';
const [place, t, k] = (process.env.AT ?? 'kiln:15:22').split(':');
const tier = Number(t), key = Number(k ?? 0);
const n = Number(process.env.N ?? 24), s0 = Number(process.env.S0 ?? 1), who = process.env.WHO ?? 'avg';
const worn = equippedItems(h).find((i) => i.slot === 'weapon')!;
const bare = (it: Item): Item => ({ ...it, treasure: undefined, rank: undefined, weaponFx: undefined, mythic: undefined });
const other = h.inventory.find((i) => i.id === process.env.CAND);
let cand: Item | undefined = other && asWorn(h, other);
if (process.env.CANDS) cand = { ...(cand ?? worn), stats: Object.entries(JSON.parse(process.env.CANDS)).map(([stat, value]) => ({ stat: stat as Stat, value: value as number })) };

function weapon(v: string): Item {
  if (v === 'worn') return worn;
  if (v === 'cand') return cand!;
  const base = bare(v.startsWith('cand') ? cand! : worn);
  if (v === 'none' || v === 'candNone') return base;
  if (v.startsWith('none+')) {
    const [stat, add] = v.slice(5).split('=');
    return { ...base, stats: [...base.stats, { stat: stat as Stat, value: Number(add) }] };
  }
  const [fx, rank] = v.replace('cand+', '').split(':') as [WeaponFxId, string | undefined];
  const treasure = (Object.keys(TREASURES) as TreasureId[]).find((id) => { const r = TREASURES[id].rule; return 'weaponFx' in r && r.weaponFx === fx; });
  return { ...base, weaponFx: fx, ...(rank ? { treasure, rank: Number(rank) } : {}) };
}

for (const v of (process.env.VS ?? 'worn,none').split(',')) {
  const gear = equippedItems(h).map((i) => (i.slot === 'weapon' ? weapon(v) : i));
  let room = 0, roomT = 0, boss = 0, bossT = 0, lost = 0, time = 0;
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
      let hit = 0, near = false;
      for (const e of w.enemies) {
        const left = e.alive ? Math.max(0, e.hp) : 0;
        hit += Math.max(0, (prev.get(e) ?? left) - left);
        if (e.alive) { now.set(e, left); near ||= Math.hypot(e.x - w.player.x, e.y - w.player.y) < 500; }
      }
      prev = now;
      if (hit || near) { if (w.encounterDef.id === w.dungeonDef.boss) { boss += hit; bossT += TICK; } else { room += hit; roomT += TICK; } }
      lost += Math.max(0, hp - w.player.hp) / w.player.maxHp;
      hp = w.player.hp;
    }
    time += w.time;
    if (w.summary().victory) wins.push(w.time);
  }
  wins.sort((a, b) => a - b);
  console.log(`${cls} ${place} t${tier}${key ? ` +${key}` : ''} ${who} ${v.padEnd(20)} wins ${wins.length}/${n}, damage a second: rooms ${Math.round(room / roomT)}, boss ${Math.round(boss / bossT)}, `
    + `all ${Math.round((room + boss) / (roomT + bossT))}; health lost a minute ${(100 * lost / (time / 60)).toFixed(1)}%, median win ${wins[wins.length >> 1]?.toFixed(0) ?? '-'} s`);
}
