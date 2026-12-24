// Batch 16 step 5zzzzj (23 Dec 2026): does a hero fight better after gear swaps itself and lowers a stat?
//   MODE=run   the pieces a run puts on (World.pickUp, tiers 1-5): plays each save's delves, notes every swap and how many
//              lower max health, then plays the same delves (same seeds and bot, gear held fixed) in the gear before and
//              after a sample of the falling ones.
//   MODE=copy  a higher copy of a worn Treasure (rankUpTreasures): counts which lower a stat that works, then the same
//              before and after, and a third way: the held roll raised to the copy's level.
//   MODE=roll  step 5zzzzr: a better roll of a worn Treasure at its own item level (betterRoll), the held roll and the new
//              one. SHAPE=down takes only the rolls that lower more stats than they raise, SHAPE=up only the others.
//   MODE=run|copy|roll [AT=place:tier[:Key],...] [FIND=20] [TAKE=6] [N=16] [WHO=casual|avg] [OUT=x.json] npx vite-node tools/swapworth.ts <hero.json> ...
import { readFileSync, writeFileSync } from 'fs';
import { World } from '../sim/world';
import { botChoose, reactBot } from '../sim/bot';
import { betterRoll, critRoom, equippedItems, loadoutFrom, rankUpTreasures, makeItem, toTreasures, type HeroProfile } from '../sim/hero';
import { raisedStats } from '../sim/forge';
import { TREASURES, type Item, type Stat } from '../sim/content/items';
import { keyOmens } from '../sim/content/keys';
import type { DungeonId } from '../sim/content/dungeon';
import { Rng } from '../sim/rng';
import { toolRules } from './omenopt';

const rollMode = process.env.MODE === 'roll';
const copyMode = process.env.MODE === 'copy' || rollMode;
const shape = process.env.SHAPE;
const at = (process.env.AT ?? (copyMode ? 'kiln:15:30' : 'kiln:3')).split(',').map((a) => a.split(':'));
const find = Number(process.env.FIND ?? 20), take = Number(process.env.TAKE ?? 6), n = Number(process.env.N ?? 16);
const who = process.env.WHO ?? 'casual';
const proto = World.prototype as unknown as { pickUp(this: World & Guts, item: Item): void };
interface Guts { gear: Item[]; events: { type: string; equipped?: boolean; delta?: number }[] }
const real = proto.pickUp;

interface Swap { cls: string; place: string; tier: number; key: number; file: string; name: string; note: string; ways: Item[][] }

function play(h: HeroProfile, place: string, tier: number, key: number, seed: number, gear: Item[]) {
  const w = new World({
    seed: seed * 7919, dungeon: place as DungeonId, tier, cls: h.cls ?? 'emberwright', halls: true, rules: toolRules(tier),
    ...(key ? { omens: keyOmens(tier, 2972, key), keyLevel: key } : {}), grit: 0, firstClear: false, gear: structuredClone(gear),
    passives: h.passives, heroLevel: h.level, nextItemId: h.nextItemId, unlockLevel: h.level, runsDone: h.runs ?? 0,
  } as never);
  const drive = who === 'casual' ? reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt: seed }) : reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed });
  let lost = 0, hp = w.player.hp;
  while (w.state !== 'ended' && w.time < 900) {
    if (w.state === 'draft') { w.choose(botChoose(w), 0); continue; }
    w.step(drive(w));
    lost += Math.max(0, hp - w.player.hp) / w.player.maxHp;
    hp = w.player.hp;
  }
  return { won: w.summary().victory, time: w.time, lost };
}

const swaps: Swap[] = [];
const count = { swaps: 0, hpFalls: 0, falls: 0, atBoss: 0 };
const shares: number[] = [];
const fellBy: Record<string, number> = {};
for (const file of process.argv.slice(2)) {
  const h: HeroProfile = JSON.parse(readFileSync(file, 'utf8'));
  toTreasures(h);
  const cls = h.cls ?? 'emberwright';
  const found: Swap[] = [];
  if (copyMode) {
    for (const held of equippedItems(h)) {
      if (!held.treasure) continue;
      for (let s = 1; s <= find; s++) {
        if (rollMode) {
          const copy = makeItem(new Rng(s * 7919), 'i99999', held.slot, held.rarity, held.ilvl, cls, TREASURES[held.treasure].place, TREASURES[held.treasure]);
          copy.slot = held.slot;
          const roll = held.strong && !copy.strong ? undefined : betterRoll(copy, held, h);
          if (!roll) continue;
          count.swaps++;
          const down = roll.moves.filter((m) => m.by < 0).length > roll.moves.filter((m) => m.by > 0).length;
          if (down) count.falls++;
          if (shape && down !== (shape === 'down')) continue;
          const rest = equippedItems(h).filter((i) => i.id !== held.id);
          for (const [place, t, k] of at) found.push({ cls, place, tier: +t, key: +(k ?? 0), file, name: held.name, note: roll.moves.map((m) => `${m.stat} ${m.by}`).join(' '), ways: [[...rest, held], [...rest, { ...held, stats: roll.stats }]] });
          continue;
        }
        const c: HeroProfile = structuredClone(h);
        const mine = c.inventory.find((i) => i.id === held.id)!;
        mine.rank = 3;
        const copy = makeItem(new Rng(s * 7919), 'i99999', held.slot, held.rarity, held.ilvl + 1, cls, TREASURES[held.treasure].place, TREASURES[held.treasure]);
        copy.slot = held.slot;
        c.inventory.push(copy);
        rankUpTreasures(c, [copy]);
        const room = critRoom(h, held);
        const of = (it: Item, stat: Stat) => { const v = it.stats.reduce((a, x) => a + (x.stat === stat ? x.value : 0), 0); return stat === 'crit' ? Math.min(v, room) : v; };
        const stats = [...new Set([...held.stats, ...mine.stats].map((x) => x.stat))];
        const down = stats.filter((x) => of(mine, x) < of(held, x) - 0.05);
        count.swaps++;
        if (!down.length) continue;
        count.falls++;
        for (const d of down) fellBy[d] = (fellBy[d] ?? 0) + 1;
        if (down.includes('vitality')) count.hpFalls++;
        const keep: Item = { ...structuredClone(held), stats: raisedStats(held), ilvl: held.ilvl + 1 };
        const rest = equippedItems(h).filter((i) => i.id !== held.id);
        for (const [place, t, k] of at) found.push({ cls, place, tier: +t, key: +(k ?? 0), file, name: held.name, note: down.map((d) => `${d} ${of(held, d)}>${of(mine, d)}`).join(' '), ways: [[...rest, held], [...rest, mine], [...rest, keep]] });
      }
    }
  } else {
    for (const [place, t] of at) for (let s = 1; s <= find; s++) {
      proto.pickUp = function (item) {
        const was = [...this.gear], hp = this.player.maxHp, n0 = this.events.length;
        real.call(this, item);
        const ev = this.events[n0];
        if (!ev?.equipped || !was.some((g) => g.slot === item.slot)) return;
        count.swaps++;
        const boss = !!this.encounterDef && this.encounterDef.id === this.dungeonDef.boss;
        if (this.player.maxHp >= hp - 0.5) return;
        count.hpFalls++;
        if (boss) count.atBoss++;
        shares.push(1 - this.player.maxHp / hp);
        found.push({ cls, place, tier: +t, key: 0, file, name: item.name, note: `${item.slot} hp ${Math.round(hp)}>${Math.round(this.player.maxHp)} +${ev.delta}`, ways: [was, [...this.gear]] });
      };
      play(h, place, +t, 0, s, equippedItems(h));
    }
  }
  // An even spread over what was found, not the first few of one piece.
  for (let k = 0; k < Math.min(take, found.length); k++) swaps.push(found[Math.floor((k + 0.5) * found.length / Math.min(take, found.length))]);
}
shares.sort((a, b) => a - b);
console.log(JSON.stringify(count), shares.length ? `share of max health lost: median ${(100 * shares[shares.length >> 1]).toFixed(1)}%, worst ${(100 * shares[shares.length - 1]).toFixed(1)}%` : '', JSON.stringify(fellBy));

proto.pickUp = () => {};
const names = copyMode && !rollMode ? ['before', 'after', 'held roll raised'] : ['before', 'after'];
const sum: Record<string, Record<string, { n: number; wins: number; lost: number; time: number }>> = {};
const rows = swaps.map((x, k) => {
  const h: HeroProfile = JSON.parse(readFileSync(x.file, 'utf8'));
  const res = x.ways.map((gear, i) => {
    const r = { n, wins: 0, lost: 0, time: 0 };
    // Its own seeds for each swap, the same for each way of it.
    for (let s = 0; s < n; s++) { const o = play(h, x.place, x.tier, x.key, 1000 + k * 50 + s, gear); r.wins += +o.won; r.lost += o.lost; r.time += o.time; }
    for (const g of ['all', x.cls]) { const c = ((sum[g] ??= {})[names[i]] ??= { n: 0, wins: 0, lost: 0, time: 0 }); c.n += n; c.wins += r.wins; c.lost += r.lost; c.time += r.time; }
    return r;
  });
  console.log(`${x.cls} ${x.place} t${x.tier}${x.key ? ` +${x.key}` : ''} ${x.name} (${x.note}): wins ${res.map((r) => r.wins).join(' / ')} of ${n}`);
  return { ...x, ways: undefined, dmg: x.ways.map((g) => { const l = loadoutFrom(h.passives, g); return l.dmgMult * l.hasteMult; }), res };
});
for (const [g, by] of Object.entries(sum)) for (const [w, c] of Object.entries(by)) console.log(`${g.padEnd(12)} ${w.padEnd(17)} wins ${c.wins}/${c.n}, health lost a minute ${(100 * c.lost / (c.time / 60)).toFixed(0)}%, mean length ${(c.time / c.n).toFixed(0)} s`);
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify({ count, shares, fellBy, sum, rows }));
