// Batch 8 step 6 (Checkpoint 6 "a Quick Delve takes 3 to 5 minutes"): plays the Quick Delve the way the client starts
// it (client/main.ts with bounty on: today's seed, place, route and Omen, the hero's own gear, talents and level, Halls
// map, grit 0) with the average-skill bot (GameScene.autoAverage), for real hero files and a run of days, and prints
// each run's game time, its drafts, when the boss came out, and the medians.
// Env: DAYS (10), DAY0 (20800), CLASSES (emberwright,bulwark,lumen), HEROES (tests/fixtures/real-saves),
//      FILES (r2-<cls>-hero-t4-0,r2-<cls>-hero-t10-0,r2-<cls>-hero-t13-0), PERFECT=1 for the perfect bot,
//      QUICKHP / QUICKHIT (QUICK_RUN.bossHp / bossHit), HEADSTART (BOUNTY.headStart).
// Game time is the sim clock: it stops while a draft is open, so a player's wall time adds their draft picks.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { QUICK_RUN, World } from '../sim/world';
import { botChoose, botInput, reactBot } from '../sim/bot';
import { BOUNTY, bountyFor } from '../sim/content/bounty';
import { altsOn, equippedItems, HeroProfile, newHero, shareEmbers, toTree } from '../sim/hero';

// QUICKHP / QUICKHIT override QUICK_RUN (sim/world.ts) for a tuning grid.
if (process.env.QUICKHP) QUICK_RUN.bossHp = Number(process.env.QUICKHP);
if (process.env.HEADSTART) BOUNTY.headStart = Number(process.env.HEADSTART);
if (process.env.QUICKHIT) QUICK_RUN.bossHit = Number(process.env.QUICKHIT);
const days = Number(process.env.DAYS ?? 10);
const day0 = Number(process.env.DAY0 ?? 20800);
const classes = (process.env.CLASSES ?? 'emberwright,bulwark,lumen').split(',');
const dir = process.env.HEROES ?? 'tests/fixtures/real-saves';
const files = (process.env.FILES ?? 'r2-<cls>-hero-t4-0,r2-<cls>-hero-t10-0,r2-<cls>-hero-t13-0').split(',');

const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`;
const all: number[] = [], wins: number[] = [], toBoss: number[] = [], bossFight: number[] = [];
const byFile: Record<string, number[]> = {};
let won = 0, n = 0;
for (const cls of classes) for (const pat of files) {
  const file = pat.replace('<cls>', cls);
  const h: HeroProfile = toTree(shareEmbers({ ...newHero(), ...JSON.parse(readFileSync(join(dir, `${file}.json`), 'utf8')) }));
  const times: number[] = (byFile[file] = []);
  for (let d = 0; d < days; d++) {
    const b = bountyFor(day0 + d, h.maxTier);
    const w = new World({
      seed: b.seed, tier: b.tier, dungeon: b.dungeon, route: [...b.route], omens: [b.twist], bounty: b.day, grit: 0, halls: true,
      day: b.day, cls: h.cls ?? 'emberwright', stance: h.stance, alts: altsOn(h.cls ?? 'emberwright', h), blueprints: h.blueprints,
      gear: equippedItems(h), passives: h.passives, heroLevel: h.level, unlockLevel: h.level, nextItemId: h.nextItemId, runsDone: h.runs,
    });
    const avg = process.env.PERFECT ? undefined : reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: w.seed });
    let drafts = 0, bossAt = 0;
    while (w.state !== 'ended' && w.time < 1200) {
      if (w.state === 'draft') { drafts++; w.choose(botChoose(w)); continue; }
      w.step(avg ? avg(w) : botInput(w));
      if (!bossAt && w.bossSpawned) bossAt = w.time;
    }
    if (bossAt) { toBoss.push(bossAt); bossFight.push(w.time - bossAt); }
    n++;
    all.push(w.time);
    times.push(w.time);
    if (w.victory) { won++; wins.push(w.time); }
    console.log(`${file} L${h.level} day ${b.day} ${b.dungeon} t${b.tier} ${b.twist.padEnd(14)} ${w.victory ? 'WIN ' : 'LOSS'} ${mmss(w.time)} drafts ${drafts}${bossAt ? ` (boss door at ${mmss(bossAt)})` : ''}`);
  }
}
console.log('--');
for (const [f, t] of Object.entries(byFile)) console.log(`${f.padEnd(26)} median ${mmss(median(t))}  min ${mmss(Math.min(...t))}  max ${mmss(Math.max(...t))}`);
console.log(`ALL ${n} runs: median ${mmss(median(all))}; wins ${won}/${n}, median win ${wins.length ? mmss(median(wins)) : '-'}; in 3-5 min ${all.filter((t) => t >= 180 && t <= 300).length}/${n}`);
console.log(`median entrance to boss ${mmss(median(toBoss))}, boss fight ${mmss(median(bossFight))}`);
