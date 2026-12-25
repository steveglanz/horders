import type { Player } from './world';
import { hurtRecap, worstMove } from './hurtrecap';
import type { TryMark } from './hero';
import { ENEMIES } from './content/enemies';
import { OMENS } from './content/omens';
import { CHIP_TIPS } from './content/chiptips';
import { isGoldCircle } from './content/soaks';
import { MAX_TIER } from './content/scaling';

/**
 * 1.0 Checkpoint 2, piece 10 (docs/design/checkpoint-2-grey-box.md): the mastery card on every end screen. It shows how
 * the hero played, not what they got: red blows dodged (x of y), casts Kicked (x of y, kick classes only), gold circles
 * made, the blow that felled them, one lesson line, and the best time for this place and tier. The lesson is a
 * newcomer's: past the first few delves the card only says what happened (docs/design/mystery.md). Game voice (docs/design/world.md part 2): plain, second person, exact numbers.
 */
export interface MasteryInput {
  victory: boolean;
  player: Pick<Player, 'tells' | 'dodges' | 'castsMissed' | 'interrupts' | 'hurtBy' | 'hurtMoves' | 'lastHurtBy' | 'lastBlow' | 'lastSwing' | 'lastTankHit'>;
  /** The class's F is a Kick (an interrupt), and its name ("Quench", "Kick"). */
  kick: boolean;
  fName: string;
  /** The skill on this hero's bar that softens a boss's big blow (client/herowords.ts myGuard), and whether a friend can heal them. */
  guard?: string;
  healer?: boolean;
  /** Gold circles that landed this run, and the ones somebody stood in. */
  soaks: number;
  soaksMade: number;
  /** Run time in seconds; the place's short name ("Kiln Depths") and the tier. */
  time: number;
  place: string;
  tier: number;
  /** Top ten step 13: how many Omens the player dared this run (0 or absent: none). */
  dares?: number;
  /** Whether this run counts for a best time (hero.ts bestKey), the best before this run, and whether it set a new one. */
  timed: boolean;
  bestBefore?: number;
  newBest?: boolean;
  /** Batch 4 step 6b: a loss on an unbeaten tier: how close it came, the closest try before, and the boss's short name. */
  tryNow?: TryMark;
  tryBefore?: TryMark;
  newTry?: boolean;
  boss?: string;
  /** Batch 7 fix step 5e: the Key level of a Key run (its loss shows the closest try at that level). */
  key?: number;
  /** The hero is past their first few delves (client/mystery.ts): no lesson, as a line that says what to do is for a
   *  newcomer (Steve, 23 Dec 2026). They read what took their health instead (hurtrecap.ts). */
  past?: boolean;
}

export interface MasteryTile {
  label: string;
  value: string;
  /** All of them: the tile reads as a clean sweep. */
  clean: boolean;
}

export interface Mastery {
  tiles: MasteryTile[];
  /** "Felled by Ashbuck" on a loss, else ''. */
  blow: string;
  /** For a hero past their first few delves: '' on a loss, and what hurt most on a win. */
  lesson: string;
  /** "Kiln Depths tier 2 best: 6:12" and the like, or '' for a run that sets no best time. */
  best: string;
}

/** A dodge or kick share below this is worth a lesson, once at least LESSON_MIN were missed. */
const LESSON_SHARE = 0.7;
const LESSON_MIN = 2;

/** A hazard with its own answer: when it dealt the last blow of a lost run, its line beats the general lessons
 *  (a Cutwick felled by Kiln Heat was told to stop blue casts, 13 Dec panel). Keyed by the hurtPlayer source name. */
const FELLED_LESSON: Record<string, string> = {
  'Kiln Heat': 'Kiln Heat: get into the green quarter before the heat comes.',
  'its Mirror Ward': 'Mirror Ward sends your own hits back. Quench it, or step away until it ends.',
};

/**
 * Batch 16 step 5zzs (5zzr small phone: felled by Rimehound swings, told that red ground lands where it shows): a foe's
 * plain swing has its own answer (World.runSwing: out of reach or out of its arc as it lands, and it misses).
 */
export function swingLesson(cause: string): string {
  const n = short(cause);
  return `${n[0].toUpperCase()}${n.slice(1)}'s swings: step back or roll as it winds up.`;
}

/**
 * Batch 16 step 5zzzv (5zzzt casual: felled by Bellow Slam, told "Red ground lands where it shows. Walk out, or roll
 * through it."): the big blow a group or raid boss lands on whoever holds it. It goes through dodges and shields, so the
 * answers are the hero's own guard, kept for it, and enough health. tools/tankhits.ts measured it: Anvil Skin
 * turns a quarter of max health into a tenth, and it is ready for about half of them.
 * Words open to Steve's veto.
 */
export const TANK_HITS = ['Anvilfall', 'Stamp', 'Bellow Slam', 'Ladle Pour'];
export function tankHitLesson(blow: string, guard?: string, healer = false): string {
  const how = guard
    ? `Save ${guard} for it${healer ? ', and stay near your healer while it cools down' : ', and press it when the warning shows'}.`
    : healer ? 'Stay near your healer, to be healed up before it lands.' : 'Be healed up before it lands.';
  return `You can't dodge ${blow}. ${how}`;
}

/** A loss's lesson when nothing hurt you on record: no tip in it, so the short end screen leaves it behind More (endbrief.ts frontTip). */
export const LESSON_CARRY = 'Your gear and levels carry into the next delve.';

export function clock(t: number): string {
  const s = Math.max(0, Math.floor(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** A boss's full title is long for a phone: the name before the comma ("Smolderhusk, the Kiln Mother" -> "Smolderhusk"). */
const short = (n: string) => n.split(',')[0].replace(/^The /, 'the ');

/**
 * Batch 16 step 5zzzzzt: what a tap on "Felled by Kiln Brand (gold circle)" says, on the down chip and the loss screen: what
 * the thing was. '' for a foe's own blow, whose name says it already.
 */
export function felledWhat(cause: string | undefined): string {
  if (!cause) return '';
  const omen = OMEN_BY_NAME.get(cause);
  return omen ? `Omen: ${omen.name}. ${omen.text}` : isGoldCircle(cause) ? `${cause}: ${CHIP_TIPS.soak}` : '';
}

/**
 * Batch 15 step 13e (panel 19 Dec: "Felled by Spout" and "Kindled Dead" named things the player never saw named in the
 * fight). A plain foe's blow says what kind of foe it was, and an Omen's says it is an Omen; its lesson is the Omen's
 * own rule and answer. Bosses and named foes are named on screen already. Words open to Steve's veto.
 */
const JOB_WHAT: Record<string, string> = {
  Charger: 'a charging foe', Brute: 'a heavy foe', Caster: 'a casting foe', Spitter: 'a ranged foe',
  Mender: 'a healing foe', Swarm: 'a swarm foe', Bomber: 'a bursting foe', Shielder: 'a shield foe',
};
/** The short end screen's line length (tests/end-brief.test.ts): past it the blow keeps only the name. */
const BLOW_MAX = 34;
const FOE_JOB = new Map<string, string>();
for (const d of Object.values(ENEMIES)) if (d.title && JOB_WHAT[d.title] && !FOE_JOB.has(d.name)) FOE_JOB.set(d.name, d.title);
const OMEN_BY_NAME = new Map(Object.values(OMENS).map((o) => [o.name, o] as const));

/** "Felled by Spout, a ranged foe", "Felled by Kindled Dead (an Omen)", "Felled by the Kiln Mother". */
export function felledBy(cause: string): string {
  const job = FOE_JOB.get(cause);
  const name = `Felled by ${short(cause)}`;
  const what = OMEN_BY_NAME.has(cause) ? ' (an Omen)' : isGoldCircle(cause) ? ' (gold circle)' : job ? `, ${JOB_WHAT[job]}` : '';
  return (name + what).length <= BLOW_MAX ? name + what : name;
}

/**
 * Batch 16 step 5c (19 Dec panel: the casual fell twice "without knowing which attack"; the end screen named only the
 * foe, after the fact). The blow by its attack's name when it had one: "Felled by Ground Pound (Morrowfang)", or just
 * "Felled by Ground Pound" past the short line's length; else the foe or hazard as felledBy says it. The down banner
 * (client/ui.ts) and the end screen use it. Words open to Steve's veto.
 */
export function blowLine(cause: string, blow?: string): string {
  if (!blow || blow === cause) return felledBy(cause);
  // Batch 16 step 5zj: an Omen's own mark says it is an Omen: "Felled by Fire Circle (an Omen)".
  if (OMEN_BY_NAME.has(cause) && `Felled by ${blow} (an Omen)`.length <= BLOW_MAX) return `Felled by ${blow} (an Omen)`;
  const foe = short(cause);
  const both = `Felled by ${blow} (${foe})`;
  return blow === foe || both.length > BLOW_MAX ? `Felled by ${blow}` : both;
}

/**
 * Batch 16 step 5k (20 Dec panel: a new player went 37 -> 6 health and a casual 379 -> 107 with only a number and the red
 * edge to show for it). A hit that takes at least this share of the hero's max health names its attack by the hero as it
 * lands; smaller hits stay quiet. The world puts the line on its playerHurt event (World.hurtPlayer).
 */
export const BIG_HIT_SHARE = 0.15;

/** The blow name of a foe's lunge (World.runLunge): every kind has the same one, so the words name the foe too. */
export const LUNGE_BLOW = 'Lunge';

/**
 * The words for a big hit, short enough to float over a hero on a 320 px phone: the attack's own name when it had one
 * ("Ground Pound!"), else the foe or hazard as the fight names it ("Slag Brute!", "Kiln Heat!"). '' when nothing is known.
 * Words open to Steve's veto.
 */
export function bigHitLine(cause: string | undefined, blow?: string, swing = false, mark = false): string {
  // Batch 17 step 11e (new player: 39 and 69 health to a Mirror Ward, never knew it was their own hits): say so.
  if (cause === 'its Mirror Ward' && !blow) return 'Your hits came back!';
  const name = (blow || (cause ? short(cause) : '')).replace(/^its /, '');
  if (!name || name === 'the dungeon') return '';
  // Batch 16 step 5zzk (5zze panel, 4 testers: "Crock!" says who hit, not what with): a foe's plain swing says so.
  // Batch 16 step 5zzzzf (5zzzzb veteran and casual: "Crock!", "Cousin Fork!" say who, not what): so does its lunge, and a
  // red mark it drew with no cast (`mark`).
  if (blow === LUNGE_BLOW && cause) return `${short(cause)}'s lunge!`;
  return `${name[0].toUpperCase()}${name.slice(1)}${blow ? '' : swing ? "'s swing" : mark ? "'s red mark" : ''}!`;
}

/**
 * Batch 16 step 5p (20 Dec panel, 5 testers: 565 -> 219 in 4 s, 217 -> 39 in a Smoker ring, 566 -> 437 in one step, all
 * with no name). Damage that adds up names itself too: when this share of max health goes inside BURST_WINDOW seconds,
 * from one hit or many, what took most of it floats over the hero like a big hit (World.hurtPlayer). tools/burstfeel.ts
 * measured the drops: a pack (several foes at once), a source ticking (Mirror Ward reflections, a Beadle's swings, Lob
 * after Lob) and single hits just under BIG_HIT_SHARE. 12% so the veteran's 13.6% step counts; quiet in hour-10 Kiln t15
 * rooms (about 2 a run, tools/burstfeel.ts). Words and numbers open to Steve's veto.
 */
export const BURST_SHARE = 0.12;
export const BURST_WINDOW = 2;
/**
 * Batch 16 step 5v (20 Dec panel: the veteran went 338 -> 27 of 946 over about 30 s in a Crock room and 974 -> 330 in the
 * boss fight with no name; every hit was under BURST_SHARE in BURST_WINDOW, about 1-2% of max health a second). A slow
 * drain names itself when it matters: as the hero's health falls past half and past a quarter, what took most of it in
 * the last DRAIN_WINDOW seconds floats over the hero ("Warded Crock ×4!"). Each line names once, then waits until health
 * is back DRAIN_REARM above it, so a fight floats at most two drain names per heal. Words and numbers open to Steve's veto.
 */
// Step 5zp (5zl panel: the veteran went 238 -> 67 of 986 in "Hold the hearth" with no name: under a quarter already, so
// no line was left to cross; tools/hearthdrain.ts: a hero holding the hearth with no foe near loses health only to its
// own Overheat): a tenth is a third line, so a drain that starts under a quarter still names itself once before the end.
export const DRAIN_LINES = [0.5, 0.25, 0.1];
export const DRAIN_WINDOW = 10;
export const DRAIN_REARM = 0.1;
/**
 * Batch 16 step 5zc (20 Dec panel: the veteran stood in Kiln lava at 161 -> 113 -> 66 of 946 over ~3 s with no name; both
 * DRAIN_LINES had already named it, and lava's ~3% a second never makes BURST_SHARE). A floor hazard that ticks while you
 * stand in it (`causes`, as World.hurtPlayer is told them: lava, open water, being Frozen, the Tide) names itself again
 * every `every` seconds while your health is under `under` ("Lava!"), however small each tick. Design call, open to
 * Steve's veto.
 */
export const HAZARD_NAME = { under: 0.5, every: 2, causes: ['lava', 'open water', 'being Frozen', 'the Tide'] as string[],
  /** Batch 16 step 5zz part 2 (5zv veteran at Kiln t15: 674 -> 554 in 6 s outside the green, no name): a room rule's
   * burn names itself at any health, at most once every `every` s, while it ticks. */
  always: ['Kiln Heat'] as string[] };

/** Past this many hits from one source the count stops helping ("Lava ×38!"): a pool or ring floats its bare name. */
export const BURST_COUNT_MAX = 6;

/** The words for a burst: the biggest source's big-hit line, with its hit count when it hit 2 to BURST_COUNT_MAX times ("Lob ×3!"). */
export function burstLine(line: string, hits: number): string {
  if (!line) return '';
  return hits >= 2 && hits <= BURST_COUNT_MAX ? `${line.slice(0, -1)} ×${hits}!` : line;
}

/** An Omen's blow teaches its rule: "Kindled Dead: tough foes ... die. Step away after a kill." */
function omenLesson(cause: string): string | undefined {
  const o = OMEN_BY_NAME.get(cause);
  return o ? `${o.name}: ${o.text}${o.tip ? ` ${o.tip}` : ''}` : undefined;
}

export function mastery(m: MasteryInput): Mastery {
  const p = m.player;
  const tells = p.tells ?? 0;
  const dodges = Math.min(tells, p.dodges ?? 0);
  // Casts stopped, of casts stopped plus the ones that went off.
  const kicks = m.kick ? p.interrupts ?? 0 : 0;
  const casts = m.kick ? kicks + (p.castsMissed ?? 0) : 0;
  const tiles: MasteryTile[] = [];
  if (tells > 0) tiles.push({ label: 'Red hits dodged', value: `${dodges} of ${tells}`, clean: dodges === tells });
  if (casts > 0) tiles.push({ label: 'Blue casts stopped', value: `${kicks} of ${casts}`, clean: kicks === casts });
  if (m.soaks > 0) tiles.push({ label: 'Gold circles stood in', value: `${m.soaksMade} of ${m.soaks}`, clean: m.soaksMade === m.soaks });

  const blow = !m.victory && p.lastHurtBy ? blowLine(p.lastHurtBy, p.lastBlow) : '';

  // One lesson, the most useful first: a hazard that felled you, a missed gold circle, then red blows, then casts, then what took the most health.
  const missedSoaks = m.soaks - m.soaksMade;
  const missedDodges = tells - dodges;
  const missedKicks = casts - kicks;
  let lesson = '';
  const clean = tiles.length > 0 && tiles.every((t) => t.clean);
  const felled = !m.victory && p.lastHurtBy ? FELLED_LESSON[p.lastHurtBy] ?? omenLesson(p.lastHurtBy) ?? (p.lastTankHit && p.lastBlow ? tankHitLesson(p.lastBlow, m.guard, m.healer) : undefined) ?? (p.lastSwing ? swingLesson(p.lastHurtBy) : undefined) : undefined;
  // (hurtBy starts over with each fight, so a win's line is about its last one, the boss, and says so: step 5zzzzzk.)
  // Past the first few delves: what happened, never what to do. A loss says who hurt most above the card (#endCause).
  if (m.past) lesson = !m.victory ? '' : clean ? 'Clean run.' : hurtRecap(p).replace(/ Last blow: .*$/, '').replace(/^H/, 'In the last fight, h');
  else if (felled) lesson = felled;
  else if (missedSoaks > 0) lesson = 'Stand in gold circles before they land. An empty one hurts.';
  else if (missedDodges >= LESSON_MIN && dodges / tells < LESSON_SHARE) lesson = 'Red ground lands where it shows. Walk out, or roll through it.';
  else if (missedKicks >= LESSON_MIN && kicks / casts < LESSON_SHARE) lesson = `Stop blue casts with ${m.fName}, the blue button, before the bar fills.`;
  else if (!m.victory) {
    const by = Object.entries(p.hurtBy ?? {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    const total = by.reduce((s, [, v]) => s + v, 0);
    const worst = by.length ? worstMove(p, by[0][0]) : '';
    // Batch 16 step 5zzzv: a big blow on whoever holds the boss that took the most has its own answer too.
    if (total > 0 && m.guard && TANK_HITS.includes(worst)) lesson = `Watch ${short(by[0][0])}, ${worst} most of all: save ${m.guard} for it.`;
    else lesson = total > 0
      ? `Watch ${short(by[0][0])}${worst ? `, ${worst} most of all` : ''}: it took ${Math.round((100 * by[0][1]) / total)}% of your health.`
      : LESSON_CARRY;
  } else {
    // Batch L step L7c (21 Dec panel): at tier 15 there is no next tier ("Tier 15 is the top"), and a Key win's next
    // step is the next Key, so a win past the tiers points at Delver's Keys instead.
    if (m.key) lesson = clean ? 'Clean run. Try a higher Key.' : 'Win a higher Key for better loot.';
    else if (m.tier >= MAX_TIER) lesson = clean ? `Clean run. Tier ${MAX_TIER} is the top: Delver's Keys go on.` : `Tier ${MAX_TIER} is the top. Delver's Keys go on, with better loot.`;
    else lesson = clean ? 'Clean run. Try the next tier.' : 'Win the next tier for better loot.';
  }

  // Top ten step 13: a run with Dares says so; a won one reads as a clean tile. After the lesson, so it never changes it.
  if (m.dares) tiles.push({ label: m.dares === 1 ? 'Dare' : 'Dares', value: m.victory ? `${m.dares} met` : `${m.dares}`, clean: m.victory });

  let best = '';
  if (m.timed) {
    const where = `${m.place} tier ${m.tier}`;
    if (m.victory && m.newBest) best = m.bestBefore !== undefined ? `New best for ${where}: ${clock(m.time)} (was ${clock(m.bestBefore)})` : `First win in ${where}: ${clock(m.time)}`;
    else if (m.bestBefore !== undefined) best = `Best for ${where}: ${clock(m.bestBefore)}${m.victory ? ` (this run ${clock(m.time)})` : ''}`;
    else if (!m.victory && m.tryNow) best = tryLine(where, m.tryNow, m.tryBefore, !!m.newTry, m.boss ?? 'the boss');
    else best = `No best time in ${where} yet. Win it to set one.`;
  } else if (m.key && !m.victory && m.tryNow) best = tryLine(`${m.place} Key +${m.key}`, m.tryNow, m.tryBefore, !!m.newTry, m.boss ?? 'the boss');
  return { tiles, blow, lesson, best };
}

/** Batch 4 step 6b: "Aunt Ebb at 22% health" when the try fell to the boss, else "fight 3 of 5". */
export function tryText(t: TryMark, boss: string): string {
  return t.boss !== undefined ? `${short(boss)} at ${t.boss}% health` : `fight ${t.fight} of ${t.of}`;
}

/**
 * Batch 4 step 6b (roadmap "A top-tier loss still shows progress"): a loss on a tier not yet won shows how close it came
 * and banks it as a best try, like a win's best time: "New best try in Wrackline tier 14: Aunt Ebb at 22% health (was
 * fight 4 of 5)", or "Best try in ...: X (this run Y)" when it came no closer.
 */
export function tryLine(where: string, now: TryMark, before: TryMark | undefined, isNew: boolean, boss: string): string {
  if (isNew) return before ? `New best try in ${where}: ${tryText(now, boss)} (was ${tryText(before, boss)})` : `First try in ${where}: ${tryText(now, boss)}. Come back closer.`;
  return `Best try in ${where}: ${tryText(before ?? now, boss)} (this run ${tryText(now, boss)})`;
}
