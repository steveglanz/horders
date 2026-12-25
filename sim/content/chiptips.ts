/**
 * Batch 16 step 5l (20 Dec 2026 panel, 5 testers): every HUD chip and tag answers a tap with one plain line. The run
 * badge's tap tip (batch 15 step 13b) is the model. Kept here (no DOM) so tests can read them. Words open to Steve's veto
 * (docs/design/first-sight.md "Batch 16 step 5l").
 *
 * Each line says what the chip means for you now, from the rule in the sim (sim/world.ts), not from the chip's name.
 */
import { setBonusText } from './ruletext';
import { SETS, type SetId } from './sets';

export const CHIP_TIPS = {
  /** p.shieldT: a Roll's guard, Flicker after Blink, a Relic's shield and the like (hurtPlayer skips blockable hits). */
  shielded: 'Shielded: most hits can\'t touch you for a moment.',
  /** p.hasteT (Hot Heels, after Blink): moveSpeed x1.3. */
  hotHeels: 'Hot Heels: you run 30% faster for a moment.',
  /** p.brilliance (Lumen): healing past full stores it; each basic attack spends up to 10 of it as extra damage. */
  stored: 'Stored damage: healing past full health stores it. Your basic attacks spend it as extra damage.',
  /** ...and High Noon's sunbeam spends all of it. */
  storedNoon: ' High Noon\'s sunbeam spends all of it at once.',
  /** p.ward: a shield that soaks damage before your health. */
  ward: (n: number) => `Ward: a shield that takes the next ${n} damage before your health does.`,
  /** An ability that has its cost and is off cooldown. */
  ready: (name: string, resource: string) => `${name} is ready: you have the ${resource} for it and it is off cooldown.`,
  /** Pressworks: Pressed (was the chip's title). */
  pressed: 'Pressed: you took the last Downstroke.',
  /** A soak circle (Kiln Brand, vents, Tithe, a TOGETHER ring): hurts when it lands without enough heroes inside. */
  soak: 'Gold circles hit hard when they land without enough heroes inside.',
  // Batch 16 step 5zzzzzt: three gold circles that do something else said the line above.
  /** The Banked Queen's Snuffed Out ring (World.queenRing). */
  relight: 'Snuffed Out: this gold ring lights your coal again if you stand in it as it lands.',
  /** Old Vorhulm's Banked Coals (World.feedVorhulm). */
  bankedCoal: 'Banked Coal: he eats it if nobody stands on it as it lands.',
  /** Oskel's plate, for a hero who isn't Pressed. */
  downstroke: 'Downstroke: the plate hits everyone if it lands with nobody under it. Whoever takes one is Pressed, and can\'t take the next.',
  /** Carry the ember (World.weaponsTick, moveSpeed): what holding one costs, and what still works. */
  ember: 'Set every ember in the gold ring. In a fight, stand on one for a second to take it. Holding one you walk slower, with no basic attack; skills and Roll still work.',
  /** Hold the hearth (HEARTH_JOB): what the clock counts, and what stops it. */
  hearth: 'The room clears when the count ends. It runs by itself while the hearth burns. Foes that reach the fire put it out; stand by it to light it again.',
  /** The Hoard's Craw. */
  swallowed: 'A swallowed hero can\'t act until they are freed.',
  /** The Flue's Decree. */
  decree: 'A Decree burns you and anyone near you until its count ends.',
  spent: 'You just passed a Decree, so you can\'t take another for a few seconds.',
  /** TOGETHER spread marks. */
  spread: 'Your mark bursts on anyone near you when it ends, and feeds the boss\'s adds.',
  /** The Furnace Regent's Summons. */
  summons: 'When the count ends, anyone outside his gold ring takes a big hit.',
  /** The Brimming's islands. */
  islands: 'The pit burns anyone off the cooling islands. Each island sinks when its count ends.',
  /** A Mythic power or a Treasure's power from worn gear (effectText follows, at the worn rank). */
  gear: (name: string, text: string) => `${name} (from your gear): ${text}`,
  /** The "+N" chip on a narrow phone: the chips that didn't fit, one line each. */
  more: 'More effects on you now:',
  /** Foe frame states. */
  warded: 'Warded: a shield takes your hits before its health does. The shield shows at the end of its health bar.',
  mirrored: 'Mirror Ward: part of every hit you land on it comes back and hurts you.',
  /** Dowager Bellows' stacks (World.temper, FOUNDRY.temperCut): "Armor ×3" on her frame. */
  armor: 'Her armor: each stack makes your hits 15% weaker.',
  // Batch 16 step 5zzzzzt: the rest of the foe frame. What a thing is, never its answer (docs/design/mystery.md).
  named: 'Named: a tougher foe with a trait of its own.',
  trait: (affix: string, does: string) => `Named: a tougher foe with a trait of its own. ${affix}: ${does[0].toLowerCase()}${does.slice(1)}`,
  version: (name: string) => `${name}: this boss comes in a few versions, and each fights a little differently. This is the one you met.`,
  objective: 'Objective: a thing to break, not a foe that chases you.',
  stunned: 'Stunned: it can\'t act for a moment.',
  boil: 'A boss left standing too long hits harder, and harder again the longer it stands.',
  flames: 'Two flames share one health bar: a hit on either counts.',
  phase: 'The fight\'s stages. The boss brings new moves in each.',
  /** The boss bar's notches (furyPlan) and the "Next at 80%" line. */
  notches: 'Each mark on the bar is a turn in the fight: the boss cracks there, then starts something new.',
  /** The Key's level beside the clock. */
  key: (level: number, par: string) => `Key +${level}, and the delve's clock. Par here is ${par}.`,
  /** A party row: who it is. */
  friend: (name: string, cls: string, role: 'tank' | 'healer' | 'dps', bot: boolean) =>
    `${name}: ${cls}, ${role === 'tank' ? 'the tank' : role === 'healer' ? 'the healer' : 'here for damage'}.${bot ? ' A bot plays this hero.' : ''}`,
  /** ...and what the row's tag or dimmed picture means. */
  friendLow: 'Low on health.',
  friendPressed: 'Pressed: they took the last Downstroke.',
  friendSpent: 'They just passed a Decree, so they can\'t take another for a few seconds.',
  /** A draft card's "New" mark (a Blueprint before the word is taught, hero.blueprintMark); "Blueprint" uses BLUEPRINT_WORD. */
  newCard: 'New: a card you found in a delve. It can come up in every delve now.',
  /** The Halls goal line (guardLine). */
  // Batch 16 step 5q: the line now counts rooms to the boss; the tip names the door guard (the Map and its gold mark do).
  doorGuard: 'Rooms still to walk before the boss. The last one holds the door guard: win its fight and the boss door opens. A side room is a bonus: it doesn\'t count.',
  findGuard: 'This room holds the door guard: win its fight and the boss door opens.',
  bossDoor: 'The door guard is beaten: walk to the boss door and through it to the boss.',
};

/** A gold circle's tap line, by its telegraph's owner (sim/content/soaks.ts names them). */
export function soakTip(owner: number): string {
  return owner === -6 ? CHIP_TIPS.relight : owner === -4 ? CHIP_TIPS.bankedCoal : owner === -3 ? CHIP_TIPS.downstroke : CHIP_TIPS.soak;
}

/** `rank`: the worn set Treasure's. A verb set's live chip ("Kilnstopper +10%", "Planted"): the set's name and the bonus that chip shows (`both`: the
 *  2-piece line that says what the state is, then the 3-piece line it adds, as Planted with 3 pieces). */
export function setChipTip(set: SetId, piece: 0 | 1, both = false, rank = 1): string {
  return `${SETS[set].name} set: ${both ? `${setBonusText(set, 0, rank)} ${setBonusText(set, 1, rank)}` : setBonusText(set, piece, rank)}`;
}

/** The Halls goal line's tap tip, from the line guardLine (sim/halls.ts) gave. */
export function goalTip(line: string): string {
  if (/^\d+ rooms? to the boss$/.test(line)) return CHIP_TIPS.doorGuard;
  if (line === 'Boss after this room') return CHIP_TIPS.findGuard;
  if (line === 'The boss door is open') return CHIP_TIPS.bossDoor;
  return '';
}

/**
 * Batch 16 step 5ze (5z panel, casual: "Boss: 3 revive" was unclear): the party's boss revive chip on a tap. A boss fight
 * allows a few pick-ups (REVIVE_RULES.bossCap); a downed hero stays down once they are spent. Words open to Steve's veto.
 */
export const REVIVE_TIP = {
  left: 'Boss revives: a downed hero can be pulled back up this many more times in this boss fight. Stand in their green circle to pull them up.',
  used: 'Boss revives used: a hero who goes down now stays down for the rest of this boss fight.',
};
