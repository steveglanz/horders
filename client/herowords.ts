/**
 * Batch 17 step 11e (panel, 23 Dec 2026): "Tanks: Anvil Skin or Cooling Shell now. Healers: heal them" went to every
 * class. A call in a party fight now speaks to the hero you play: is the blow on you, and what can you do about it with
 * the skills you brought, right now? No DOM here, so tests can read it. Words open to Steve's veto
 * (docs/design/first-sight.md "Batch 17 step 11e").
 */
import type { World } from '../sim/world';
import { roleOf } from '../sim/content/dungeon';

/** A fill bot's name without "(bot)" (as client/icons.ts botName; kept here so tests can load this without the DOM). */
const shown = (name: string): string => name.replace(/ \(bot\)$/, '');
const roleAt = (w: World, i: number) => roleOf(w.heroes[i].cls, w.heroData(i).player.stance);
/** The role of the hero this screen plays. */
export const myRole = (w: World) => roleAt(w, w.acting);

/** Skills that make a tank blow land softer on yourself (hurtPlayer: these cut an unblockable hit too; shields and dodges don't). */
const GUARDS_ME = ['Anvil Skin', 'Cooling Shell', 'Muster', 'Canopy', 'Gather'];
/** ...and those that cover a friend close to you. */
const GUARDS_FRIEND = ['Cooling Shell', 'Muster', 'Canopy'];
/** The first of `names` on this hero's bar that can be used right now. */
const lit = (w: World, names: string[]): string | undefined => names.find((n) => {
  const slot = w.abilities.findIndex((a) => a.name === n);
  return slot >= 0 && w.canCast(slot);
});
const healerBeside = (w: World): boolean => w.heroes.some((_, i) => i !== w.acting && w.heroData(i).player.hp > 0 && roleAt(w, i) === 'healer');

/** A boss winds up a huge blow on one hero (Anvilfall, Stamp, Ladle Pour): what you do about it. */
export function tankHitLine(w: World, target: number, boss: 'him' | 'her', burn = false): string {
  if (target === w.acting) {
    const guard = lit(w, GUARDS_ME);
    if (guard) return `It's on you: ${guard} now`;
    return healerBeside(w) ? "It's on you: stay near your healer" : "It's on you: a huge hit";
  }
  const who = w.heroes[target] ? shown(w.heroes[target].name) : 'your tank';
  if (myRole(w) === 'healer') return burn ? `It's on ${who}: heal the burn off them` : `It's on ${who}: heal them`;
  // The boss is on someone else and this tank can take it back (World.tauntCue).
  if (w.tauntCue) return `It's on ${who}: take ${boss} back`;
  const cover = lit(w, GUARDS_FRIEND);
  return cover ? `It's on ${who}: ${cover} beside them` : `It's on ${who}: keep hitting ${boss}`;
}

/** The Choir of Iron takes a share of every hero's health. */
export function partyHitLine(w: World): string {
  if (myRole(w) === 'healer') return 'It hits everyone: heal the party';
  return healerBeside(w) ? 'It hits everyone: stay near your healer' : 'It hits everyone';
}

/** One-line boss briefs that a tank or a healer can't follow as written: theirs instead (the rest read SHORT_TIP). */
export const ROLE_BRIEF: Record<string, Partial<Record<'tank' | 'healer' | 'damage', string>>> = {
  ondrel: { tank: 'Turn him away from your party.' },
  grandmotherSlag: { tank: 'Hold her, and dodge the red lanes.', damage: 'Hit her, and dodge the red lanes.' },
  colossus: { tank: 'Keep his plated front on you.' },
};
