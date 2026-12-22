// Batch 16 step 5zzi probe: living Fill bots outside a locked room, built as roomfeel builds a group run.
import { readFileSync } from 'fs';
import { World } from '../../sim/world';
import { roomGap, HALLS } from '../../sim/halls';
import { equippedItems } from '../../sim/hero';
import { fillClasses, standInGear, BOT_FILL } from '../../sim/content/botfill';
import { botTree } from '../../sim/content/trees';
import { botInput, botChoose, reactBot } from '../../sim/bot';
import { toolOmens, toolRules } from '../omenopt';
const [file, place, T, ...pl] = process.argv.slice(2); const tier = Number(T);
const hp = JSON.parse(readFileSync(file, 'utf8')); const cls = hp.cls ?? 'emberwright';
for (const player of pl.length ? pl : ['avg', 'casual', 'driver']) {
  let drops = 0, at0 = 0, late = 0, outT = 0, fT = 0, playerOut = 0, longest = 0, wins = 0; const rows: string[] = [];
  for (let seed = 1; seed <= Number(process.env.N ?? 12); seed++) {
    const bots = fillClasses([{ cls }] as never);
    const w = new World({ seed, dungeon: place, tier, halls: true, omens: toolOmens(tier, seed), rules: toolRules(tier), cls, gear: equippedItems(hp), passives: hp.passives, heroLevel: hp.level, unlockLevel: hp.level, nextItemId: hp.nextItemId,
      party: bots.map((b, k) => ({ cls: b, name: b + k, passives: botTree(b, hp.level - 1), unlockLevel: hp.level, gear: standInGear(equippedItems(hp), BOT_FILL.gearScale) })), partySize: 1 + bots.length, fillBots: bots.length } as never);
    const cas = player === 'avg' ? reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed }) : reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt: seed });
    const lateSeen = new Set<string>(); const since = new Map<number, number>();
    while (w.state !== 'ended' && w.time < 900) {
      if (w.state === 'draft') { const h = Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0)); w.use(h); const p = botChoose(w); w.use(0); w.choose(p, h); continue; }
      w.step(w.heroes.map((_, i) => { w.use(i); const x = i ? botInput(w, 1) : player === 'driver' && w.time % 2.5 > 1 ? { x: 0, y: 0 } : cas(w); w.use(0); return x; }));
      const m = w.halls!; if (w.bossUp) continue;
      const out = (r: number, i: number) => w.heroes[i].player.hp > 0 && roomGap(m.rooms[r], w.heroes[i].player.x, w.heroes[i].player.y) < 0;
      m.rooms.forEach((rm, r) => {
        if (rm.lock === undefined || rm.lock < HALLS.lockDelay) return;
        fT++; let any = false;
        for (let i = 1; i < w.heroes.length; i++) if (out(r, i)) { any = true; if (rm.lock >= HALLS.lockDelay + 1) { const k = `${r}:${i}`; if (!lateSeen.has(k)) { lateSeen.add(k); rows.push(`s${seed} r${r} ${w.heroes[i].cls} t${w.time.toFixed(0)}`); } since.set(i, (since.get(i) ?? 0) + 1); longest = Math.max(longest, since.get(i)!); } } else since.delete(i);
        if (any) outT++; if (out(r, 0)) playerOut++;
      });
      for (const e of w.events as { type: string; room: number }[]) if (e.type === 'hallsGrateDrop') { drops++; for (let i = 1; i < w.heroes.length; i++) if (out(e.room, i)) at0++; }
    }
    late += lateSeen.size; if (w.summary().victory) wins++;
  }
  console.log(`${place} t${tier} ${cls} ${player}: wins ${wins} | drops ${drops} | bots outside at the drop ${at0} | still outside 1 s after ${late} | locked time with a bot out ${(100 * outT / fT).toFixed(1)}% | longest ${(longest / 30).toFixed(1)} s | player out ${(100 * playerOut / fT).toFixed(1)}% |`, rows.slice(0, 8).join('; '));
}
