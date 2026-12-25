// Batch 16 step 5zzzz (23 Dec 2026): how long the rooms and the boss of a Delver's Key run last, by save, place and Key.
//   HERO=<save.json> KEYS=10,15,20,25,own PLACES=kiln,foundry WHO=avg|casual SEEDS=8 S0=1 npx vite-node tools/keyfights.ts
// own = the save's own Key in that place (keyLevelOf). The run is started as client/main.ts starts a Key (the week's Key
// Omens, no Heat, no Grit). Room = one awake pack; the door guard is a room. Boss times are won runs only, as the gate's.
// Every hero is `cls` of the save, else CLS, else the Emberwright. Prints one table row per place and Key.
// BOSS=<n> tries another boss health share, BOSS_HIT=<n> another share of its hits, HPL / DMGL other KEYS growth.
// GROW=coldmarrow:1.3:2 tries a place's KEYS.growBy row for the hero's class (health : damage), TRICK=brushFire wears a skill trick.
// SHARE=1 instead prints, per row, the wins and median boss seconds only (for fitting).
import { readFileSync } from 'fs';
import { World } from '../sim/world';
import { botChoose, reactBot } from '../sim/bot';
import { equippedItems, HeroProfile, keyLevelOf } from '../sim/hero';
import { KEYS, keyOmens, keyTier } from '../sim/content/keys';
import { SOLO_DUNGEON_IDS, type DungeonId } from '../sim/content/dungeon';
import type { ClassId } from '../sim/content/emberwright';
import { toolRules } from './omenopt';

const env = process.env;
if (env.HPL) KEYS.hpPerLevel = Number(env.HPL);
if (env.BOSS !== undefined) KEYS.bossFull = Number(env.BOSS);
if (env.DMGL) KEYS.dmgPerLevel = Number(env.DMGL);
const hero: HeroProfile & { cls?: ClassId } = JSON.parse(readFileSync(env.HERO!, 'utf8'));
const cls = (hero.cls ?? env.CLS ?? 'emberwright') as ClassId;
if (env.BOSS_HIT) KEYS.bossHitBy[cls] = Number(env.BOSS_HIT);
if (env.GROW) for (const g of env.GROW.split(',')) { const [d, hp, dmg] = g.split(':'); (KEYS.growBy[cls] ??= {})[d as DungeonId] = { hp: Number(hp), dmg: Number(dmg) }; }
const places = (env.PLACES ?? SOLO_DUNGEON_IDS.join(',')).split(',') as DungeonId[];
const n = Number(env.SEEDS ?? 8), s0 = Number(env.S0 ?? 1), who = env.WHO ?? 'avg';
const med = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b.length ? (b[(b.length - 1) >> 1] + b[b.length >> 1]) / 2 : NaN; };
const s = (x: number) => (Number.isNaN(x) ? '-' : `${Math.round(x)}`);

for (const place of places) {
  for (const k of (env.KEYS ?? '10,15,20,25,own').split(',')) {
    const level = k === 'own' ? keyLevelOf(hero, place) : Number(k);
    const tier = keyTier(hero.maxTier);
    const rooms: number[] = [], bosses: number[] = [], runs: number[] = [], lost: number[] = [];
    let wins = 0, inBoss = 0, longer = 0;
    for (let seed = s0; seed < s0 + n; seed++) {
      const w = new World({
        seed, dungeon: place, tier, cls, halls: true, omens: keyOmens(tier, Number(env.WEEK ?? 2972), level), rules: toolRules(tier),
        keyLevel: level, grit: 0, firstClear: false, gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level,
        nextItemId: hero.nextItemId, unlockLevel: hero.level, trick: env.TRICK || undefined, runsDone: hero.runs ?? 0,
      } as never);
      const drive = who === 'casual' ? reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt: seed }) : reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed });
      const open = new Map<number, number>();
      const mine: number[] = [];
      let b0 = -1, b1 = -1, hurt = 0;
      while (w.state !== 'ended' && w.time < 900) {
        if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
        w.step(drive(w));
        w.halls?.packs.forEach((p, i) => {
          if (p.enc === 'shrine') return;
          if (p.state === 'awake' && !open.has(i)) open.set(i, w.time);
          if (p.state === 'cleared' && open.has(i)) { mine.push(w.time - open.get(i)!); open.delete(i); }
        });
        if (w.encounterDef.id === w.dungeonDef.boss && w.enemies.some((e) => e.alive && e.def.rank === 'boss')) {
          if (b0 < 0) b0 = w.time;
          b1 = w.time;
          for (const ev of w.events) if (ev.type === 'playerHurt' && ev.amount > 0) hurt += ev.amount / w.player.maxHp;
        }
      }
      rooms.push(...mine);
      if (b0 >= 0) { inBoss++; lost.push(hurt); }
      if (w.summary().victory) { wins++; bosses.push(b1 - b0); runs.push(w.time); if (Math.max(...mine) > b1 - b0) longer++; }
    }
    const label = `| ${env.HERO!.split('/').pop()!.replace('.json', '')} ${cls} | ${place} | +${level}${k === 'own' ? ' own' : ''} |`;
    if (env.SHARE) console.log(`${label} ${wins}/${n} | ${s(med(bosses))} |`);
    else console.log(`${label} ${wins}/${n} | ${inBoss - wins} | ${s(med(rooms))} | ${s(Math.max(...rooms))} | ${s(med(bosses))} | ${s(Math.min(...bosses))}-${s(Math.max(...bosses))} | ${Math.round(100 * med(lost))}% | ${longer}/${wins} | ${s(med(runs))} |`);
  }
}
