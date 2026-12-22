// Batch 16 step 5zzy (22 Dec 2026): what each ring effect does for one hero. Plays the same Key runs (same seeds, bot
// and boss) with the worn ring as it is, with each named effect in its place, with none, and with another ring from
// the bags worn instead (CAND=<item id>), and prints per variant: wins, foe health taken off a second in rooms, at the
// boss and overall (while a foe is within 500), the share of it off foes above RING.freshAt health, kills and the
// median win time.
//   HERO=<save.json> AT=kiln:44 N=40 S0=1 WHO=avg|casual|bot VS=worn,none,hotRim [CAND=i1516] npx vite-node tools/ringfx.ts
// About 0.4 s a run; run places side by side. VS takes worn, none, hotRim, firstScore, thickGlaze, secondFiring, cand,
// candNone (CAND without its effect) and speed (no effect, its Reach swapped for 42 Swiftness).
import { readFileSync } from 'fs';
import { World, TICK } from '../sim/world';
import type { Enemy, Input } from '../sim/world';
import { botChoose, botInput, reactBot } from '../sim/bot';
import { equippedItems, type HeroProfile } from '../sim/hero';
import { asWorn } from '../sim/forge';
import { RING, RING_FX_IDS, type Item } from '../sim/content/items';
import { keyOmens, keyTier } from '../sim/content/keys';
import type { DungeonId } from '../sim/content/dungeon';
import { toolRules } from './omenopt';

const h: HeroProfile = JSON.parse(readFileSync(process.env.HERO ?? 'tools/heroes/hero-h15-rings.json', 'utf8'));
const cls = h.cls ?? 'emberwright';
const worn = h.inventory.find((i) => i.id === h.equipped.ring)!;
const rings: Record<string, Item> = { worn, none: { ...worn, ringFx: undefined } };
for (const fx of RING_FX_IDS) rings[fx] = { ...worn, ringFx: fx };
rings.speed = { ...rings.none, stats: worn.stats.map((s) => (s.stat === 'reach' ? { stat: 'swiftness', value: 42 } : s)) };
const other = h.inventory.find((i) => i.id === process.env.CAND);
if (other) { rings.cand = asWorn(h, other); rings.candNone = { ...rings.cand, ringFx: undefined }; }
const [place, level] = (process.env.AT ?? 'kiln:22').split(':');
const n = Number(process.env.N ?? 24), s0 = Number(process.env.S0 ?? 1), who = process.env.WHO ?? 'avg';
const tier = keyTier(h.maxTier);

for (const name of (process.env.VS ?? 'worn,none').split(',')) {
  const sum = { room: 0, roomT: 0, boss: 0, bossT: 0, fresh: 0, kills: 0 };
  const wins: number[] = [];
  for (let s = s0; s < s0 + n; s++) {
    const w = new World({
      seed: s * 7919, dungeon: place as DungeonId, tier, cls, halls: true, omens: keyOmens(tier, 2972, Number(level)), rules: toolRules(tier),
      keyLevel: Number(level), grit: 0, firstClear: false, gear: equippedItems(h).map((i) => (i.slot === 'ring' ? rings[name] : i)),
      passives: h.passives, heroLevel: h.level, nextItemId: h.nextItemId, unlockLevel: h.level, runsDone: h.runs ?? 0,
    } as never);
    const drive: (w: World) => Input = who === 'bot' ? (x) => botInput(x, 1)
      : who === 'casual' ? reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt: s }) : reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: s });
    let prev = new Map<Enemy, number>();
    while (w.state !== 'ended' && w.time < 900) {
      if (w.state === 'draft') { w.choose(botChoose(w), 0); continue; }
      w.step(drive(w));
      const now = new Map<Enemy, number>();
      let off = 0, near = false;
      for (const e of w.enemies) {
        const hp = e.alive ? Math.max(0, e.hp) : 0, was = prev.get(e);
        if (was !== undefined && hp < was) {
          off += was - hp;
          sum.fresh += Math.max(0, was - Math.max(hp, RING.freshAt * e.maxHp));
          if (!e.alive) sum.kills++;
        }
        if (e.alive) { now.set(e, hp); near ||= Math.hypot(e.x - w.player.x, e.y - w.player.y) < 500; }
      }
      prev = now;
      if (!off && !near) continue;
      if (w.encounterDef.id === w.dungeonDef.boss) { sum.boss += off; sum.bossT += TICK; } else { sum.room += off; sum.roomT += TICK; }
    }
    if (w.summary().victory) wins.push(w.time);
  }
  wins.sort((a, b) => a - b);
  const all = sum.room + sum.boss;
  console.log(`${place} +${level} ${who} ${name.padEnd(12)} wins ${wins.length}/${n}, damage a second: rooms ${Math.round(sum.room / sum.roomT)}, boss ${Math.round(sum.boss / sum.bossT)}, all ${Math.round(all / (sum.roomT + sum.bossT))}; `
    + `off fresh foes ${(100 * sum.fresh / all).toFixed(1)}%, kills a run ${(sum.kills / n).toFixed(1)}, median win ${wins[wins.length >> 1]?.toFixed(0) ?? '-'} s`);
}
