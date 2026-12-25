/**
 * Top ten step 5 (docs/design/top-ten.md idea 7, roadmap "The top ten" row 5): the Sealed Jar. One per solo delve, in the
 * door guard's room once the guard falls. Stand on it to break it, or walk on to the boss door and leave it sealed. It
 * breaks into one of four results, and the odds are on its sign the whole time (never hidden):
 *  - spark:   one more Spark pick, dealt at once.
 *  - relic:   a Relic swap: your Relic and two others, take one (keeping yours is allowed).
 *  - embers:  the run's embers carried home are doubled (win or loss).
 *  - cracked: a small bad Omen for the rest of the run (the boss fight), but the boss's item rolls one rarity higher.
 * Not in the opening, the ease-in delves (a save's 2nd and 3rd), a Quick Delve (the same run for everyone, checked by the
 * server replay) or a party run. The roll is on its own stream, so a jar left sealed changes nothing else in the run.
 */
import type { OmenId } from './omens';

export type JarResult = 'spark' | 'relic' | 'embers' | 'cracked';

export const SEALED_JAR = {
  /** The odds, in the order the sign lists them. They add up to 1. */
  odds: [['spark', 0.3], ['relic', 0.2], ['embers', 0.3], ['cracked', 0.2]] as [JarResult, number][],
  /** How close a hero stands to count as on the jar, and how long it takes to break. */
  r: 46,
  breakT: 1,
  /** The run's embers multiply by this on an embers result. */
  embers: 2,
  /** Rarity steps the boss's item rolls up on a cracked result (capped at Mythic). */
  bossUp: 1,
  /**
   * The Omens a cracked jar can add: the ones that bite in a boss fight (Kindled Dead, Shared Pain and Close Ranks are
   * about elites and plain foes, so they would be no risk at the boss). The first not already on the run is taken, in
   * an order rolled on the jar's stream.
   */
  omens: ['volatileGround', 'quickened', 'twiceFired', 'warded'] as OmenId[],
};

/** Words for each result, for the sign, the break line and the end screen. */
export const JAR_TEXT: Record<JarResult, { name: string; line: string }> = {
  spark: { name: 'Spark', line: 'A Spark spills out. Pick one more.' },
  relic: { name: 'Relic swap', line: 'A Relic rolls out. Keep yours or swap.' },
  embers: { name: 'Embers x2', line: 'Embers pour out. This run carries twice as many home.' },
  // (Batch 19 step 5: it said "Cracked 20%", and no tester could say what that gives. A boss Cracks; the jar doesn't.)
  cracked: { name: 'Bad Omen + loot', line: 'A bad Omen leaks out, but the boss drops better loot.' },
};

/**
 * The sign over the jar: what it is, how to break it, and the odds. `narrow` (phones; playtest 11 Dec: the one-line
 * odds ran off a 430 px screen) puts two odds on each line. `said`: the jar's banner is up and says the first line, so
 * the sign is the odds alone (batch 16 step 5zzzzp).
 */
export function jarSign(narrow = false, said = false): string {
  const odds = SEALED_JAR.odds.map(([r, p]) => `${JAR_TEXT[r].name} ${Math.round(p * 100)}%`);
  const rows = narrow ? [odds.slice(0, 2), odds.slice(2)].filter((r) => r.length) : [odds];
  return `${said ? '' : 'Sealed Jar · stand on it to break\n'}${rows.map((r) => r.join(' · ')).join('\n')}`;
}

/** The title of the jar's banner, as it shows. */
export const JAR_BANNER = 'A Sealed Jar';

/** The result for a roll `x` in [0, 1). */
export function jarResult(x: number): JarResult {
  for (const [r, p] of SEALED_JAR.odds) {
    x -= p;
    if (x < 0) return r;
  }
  return SEALED_JAR.odds[SEALED_JAR.odds.length - 1][0];
}
