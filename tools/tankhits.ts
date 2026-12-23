/**
 * Batch 16 step 5zzzv (5zzzt panel, casual at Ashvents t9: felled by Bellow Slam, never told how to live through it): the
 * blow a group boss lands on its tank (TANK_HITS, sim/mastery.ts), by how the hero in seat 0 uses its guard (the bar's R).
 * Bots play the rest at average skill, and seat 0 too apart from the guard:
 *   save   pressed as the blow winds up, kept for nothing else      spend  pressed whenever it is ready in the boss fight
 *   none   never pressed
 * Prints, for blows on seat 0: how many met a guard, what a blow took (share of max health) with and without it, the
 * times one felled seat 0, seat 0's other falls to the boss fight, and wins.
 *
 *   npx tsx tools/tankhits.ts        PLACE=ashvents TIER=9 CLS=bulwark HERO=hero-t10 (or a file) SEEDS=1-8 POLICY=save,spend,none
 */
import { World } from '../sim/world';
import { botChoose, reactBot } from '../sim/bot';
import { equippedItems, HeroProfile, toTreasures } from '../sim/hero';
import { BOT_FILL, fillClasses, standInGear } from '../sim/content/botfill';
import { botTree } from '../sim/content/trees';
import type { ClassId } from '../sim/content/emberwright';
import type { DungeonId } from '../sim/content/dungeon';
import { toolOmens, toolRules } from './omenopt';
import { readFileSync } from 'fs';

const place = (process.env.PLACE ?? 'ashvents') as DungeonId, tier = Number(process.env.TIER ?? 9), cls = (process.env.CLS ?? 'bulwark') as ClassId;
const hero = process.env.HERO ?? 'hero-t10', file = hero.endsWith('.json') ? hero : new URL(`./heroes/matrix/${cls}/${hero}.json`, import.meta.url);
const [s0, s1] = (process.env.SEEDS ?? '1-8').split('-').map(Number);
const HITS = ['Anvilfall', 'Stamp', 'Bellow Slam', 'Ladle Pour'];
const main = toTreasures(JSON.parse(readFileSync(file, 'utf8')) as HeroProfile);
const mean = (a: number[]) => (a.length ? `${Math.round((100 * a.reduce((x, y) => x + y, 0)) / a.length)}% (${Math.round(100 * Math.min(...a))}-${Math.round(100 * Math.max(...a))})` : '-');

for (const policy of (process.env.POLICY ?? 'save,spend,none').split(',')) {
  const on: number[] = [], off: number[] = [], hpAt: number[] = [];
  let runs = 0, wins = 0, reached = 0, felled = 0, falls = 0, blows = 0, guards = 0;
  for (let seed = s0; seed <= (s1 ?? s0); seed++) {
    const mates = fillClasses([{ cls }]);
    const w = new World({
      seed, dungeon: place, tier, cls, halls: true, omens: toolOmens(tier, seed, { OMENS: process.env.OMENS ?? 'rotate' }), rules: toolRules(tier),
      gear: equippedItems(main), passives: main.passives, heroLevel: main.level, nextItemId: main.nextItemId, unlockLevel: main.level,
      party: mates.map((c) => ({ cls: c, name: `${c} (bot)`, gear: standInGear(equippedItems(main), BOT_FILL.gearScale), passives: botTree(c, main.level - 1), unlockLevel: main.level })),
      partySize: 1 + mates.length, fillBots: mates.length,
    });
    const drive = w.heroes.map((_, i) => reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed * 16 + i }));
    const me = w.heroData(0).player;
    const guarded = () => me.bastionT > 0 || (me.shellUntil ?? -1) > w.time || (me.cryUntil ?? -1) > w.time || (me.canopyUntil ?? -1) > w.time;
    let met = false;
    const W = w as unknown as { noteHurt: (p: unknown, a: number, c: string, b: string) => void }, note = W.noteHurt.bind(w);
    W.noteHurt = (p, a, c, b) => {
      if (p === me && w.bossIndex >= 0) {
        if (HITS.includes(b)) {
          blows++; if (guarded()) guards++; hpAt.push(me.hp / me.maxHp);
          // (A felling blow is booked as the health that was left, so it says nothing about the blow's size.)
          if (a >= me.hp - 0.01) felled++; else (guarded() ? on : off).push(a / me.maxHp);
        } else if (a >= me.hp - 0.01) falls++;
      }
      note(p, a, c, b);
    };
    while (w.state !== 'ended' && w.time < 1500) {
      if (w.state === 'draft') { const h = Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0)); w.use(h); const pick = botChoose(w); w.use(0); w.choose(pick, h); continue; }
      w.step(w.heroes.map((_, i) => {
        w.use(i); const inp = drive[i](w);
        if (i === 0 && w.bossIndex >= 0) {
          if (inp.cast === 2) inp.cast = undefined;
          if (w.canCast(2) && (policy === 'spend' || (policy === 'save' && w.busterTarget === 0))) inp.cast = 2;
        }
        w.use(0); return inp;
      }));
      if (w.bossIndex >= 0 && !met) { met = true; reached++; }
    }
    runs++; if (w.summary().victory) wins++;
  }
  console.log(`${place} t${tier} ${cls} ${policy.padEnd(5)}: ${wins} of ${runs} won (${reached} met the boss) · ${blows} blows, ${guards} met the guard · took ${mean(on)} guarded, ${mean(off)} bare · health as one landed ${mean(hpAt)} · felled by one ${felled}, by anything else ${falls}`);
}
