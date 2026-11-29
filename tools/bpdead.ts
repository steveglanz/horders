/**
 * 1.0 CP4 Blueprints check (docs/design/blueprints.md): does each Blueprint card change a run? Plays the Foundry at
 * tier 4 with an average-skill bot on seeds 1-2, once with the card held at max rank and once without, with the draft
 * and the bot's picks blind to it. Identical runs = DEAD (the card did nothing for today's kit). A card that only
 * fires on a rare event (Martyr's Halo needs a killing blow) can read DEAD on a run that never had one.
 *
 *   npx tsx tools/bpdead.ts                              every Blueprint
 *   LIST="slagbinder:searingShell,deepCoat;lumen:noonfire" npx tsx tools/bpdead.ts   candidates
 */
import { World } from '../sim/world';
import { botChoose, reactBot } from '../sim/bot';
import { BLUEPRINTS, TALENTS, TalentId } from '../sim/content/emberwright';
import type { ClassId } from '../sim/content/emberwright';
function run(cls: ClassId, seed: number, force?: TalentId): string {
  const w = new World({ seed, cls, tier: 4, dungeon: 'foundry', halls: true, omens: [] });
  const hide = <T>(f: () => T): T => {
    if (!force) return f();
    const t = (w as any).talents; const r0 = t[force]; delete t[force];
    try { return f(); } finally { t[force] = r0; }
  };
  if (force) {
    (w as any).talents = { [force]: TALENTS[force].maxRank };
    const orig = w.rollDraft.bind(w); (w as any).rollDraft = () => hide(orig);
  }
  const bot = reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed * 16 });
  while (w.state !== 'ended' && w.time < 240) {
    if (w.state === 'draft') { w.choose(hide(() => botChoose(w))); continue; }
    w.step(bot(w));
  }
  const s = w.summary();
  return `${s.victory}|${w.time.toFixed(2)}|${Math.round(w.player.hp)}|${Math.round((w as any).damageDealt ?? 0)}`;
}
const LIST = process.env.LIST ? Object.fromEntries(process.env.LIST.split(';').map((x) => { const [c, ids] = x.split(':'); return [c, ids.split(',').map((id) => ({ id }))]; })) : BLUEPRINTS;
for (const cls of Object.keys(LIST) as ClassId[]) {
  const base = [1, 2].map((s) => run(cls, s));
  for (const b of (LIST as any)[cls] as { id: TalentId }[]) {
    const r = [1, 2].map((s) => run(cls, s, b.id));
    console.log(cls, b.id, r.every((x, k) => x === base[k]) ? 'DEAD' : 'ok', r.join(' '), 'base', base.join(' '));
  }
}
