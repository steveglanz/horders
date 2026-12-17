/**
 * 1.0 CP6, the Hearthkeeper's lines (docs/design/keeper-lines.md): Wick's one voice reacting to progress.
 * Vision section 3 and world.md part 2 ask for about 30 of her lines. Seven already live where they belong (the two
 * wake lines and "Bring more." in client/opening.ts, the first Quench in sim/content/firstdelve.ts, and the first
 * lines of the Journal, the Weekly Cache and the Notice Board). The rest are here: one short line on the hub's Delve
 * tab after a delve, when something new has happened.
 *
 * Rules (design ruling 30 Nov, simplest option): each line is said once per browser, never again; at most one line
 * per hub visit (a visit ends when the next delve is saved); the first line in KEEPER_LINES whose moment has come and
 * that hasn't been said wins, so a loss is answered first, then a door that opened, then a boss that fell.
 * World.md voice: dry, warm, practical, 15 words or fewer, no exclamation marks, never cheers.
 * Pure: reads the save, never writes it. Which lines were said is a client list (localStorage), not save data.
 */
import { DUNGEONS, type DungeonId } from './content/dungeon';
import { bossesFelled, journalPlaces } from './journal';
import { heroMaxLevel, savedRuns, type Character, type HeroProfile } from './hero';
import { atSeal, sealed } from './content/freepart';

export interface KeeperLine {
  id: string;
  text: string;
  /** True once the moment for this line has come. */
  when(h: HeroProfile): boolean;
  /** True once the line would come too late to mean anything; it is then never said. */
  stale?(h: HeroProfile): boolean;
}

/** Every character of the save: the one in play and the roster (their runs, wins, levels, keys and Grit). */
function characters(h: HeroProfile): Partial<Character>[] {
  return [h, ...Object.values(h.roster ?? {}).filter((c): c is Character => !!c)];
}

/** Delves lost, across every class. */
function losses(h: HeroProfile): number {
  return characters(h).reduce((a, c) => a + Math.max(0, (c.runs ?? 0) - (c.wins ?? 0)), 0);
}

/** The character in play has just lost (Grit is set by a loss and cleared by a win, sim/hero.ts applyRun). */
function justLost(h: HeroProfile): boolean {
  return (h.grit?.stacks ?? 0) > 0;
}

const felled = (d: DungeonId) => (h: HeroProfile) => bossesFelled(h).includes(d);
/** The highest tier any class has opened (tiers are per class). */
function topTier(h: HeroProfile): number {
  return Math.max(...characters(h).map((c) => c.maxTier ?? 1));
}
/**
 * A place's door is open and drawn on the Delve sheet (a showTier holds the Hammerdeep back to tier 7) for some class.
 * Batch 7 step 2 (15 Dec 2026): the later group places and raids also open by hero level (openLevel, placeOpen in
 * sim/hero.ts), so one class must have both the tier and the level; until then the door shows "Level N" and is shut.
 */
const opened = (d: DungeonId) => (h: HeroProfile) => {
  const def = DUNGEONS[d];
  const tier = Math.max(def.unlockTier, def.showTier ?? 0);
  // Batch 10 step 3: a door behind the Court's First Seal hasn't opened, whatever the tier (sealed() is false while
  // the Seal doesn't stand, so nothing changes then).
  if (sealed(h, { place: d })) return false;
  return characters(h).some((c) => (c.maxTier ?? 1) >= tier && (c.level ?? 1) >= (def.openLevel ?? 0));
};
/**
 * First hour (batch 3 step 8, 14 Dec 2026): places now open a tier apart (#1186) and one line is said per visit, so
 * tools/firsthour.cjs heard "There's a flooded foundry under the Kiln" five delves after the Foundry's first win. A
 * door line is dropped once the player has been through that door (the Journal's Places list).
 */
const been = (d: DungeonId) => (h: HeroProfile) => journalPlaces(h).includes(d);

/** In the order they win when several are due at once. */
export const KEEPER_LINES: readonly KeeperLine[] = [
  // A loss is answered first.
  { id: 'loss1', text: "You came back. That's the part that counts. The embers help. DELIBERATE BREAK: this line is far too long for the town bubble and must fail keeperfit on a small phone.", when: (h) => justLost(h) && losses(h) >= 1 },
  { id: 'loss3', text: "Three in a row. A tier lower is no shame. Nobody counts.", when: (h) => (h.grit?.stacks ?? 0) >= 3 },
  { id: 'loss2', text: 'Everyone falls down there. The ones I like get up again.', when: (h) => justLost(h) && losses(h) >= 2 },
  // Batch 10 step 3 (free-part.md "What the player sees" 1): the tier 6 win that reaches the First Seal, said once.
  // Short enough for the town bubble at 320 px (tools/keeperfit.cjs). Ahead of the door lines: it is the news.
  // Batch 10 fix 9a: it says where to look (the kid: "who is the Court?"; neither tester found the Seal from it).
  { id: 'seal', text: 'The Court sealed tier 7. Its Seal hangs on the Delve tab.', when: (h) => atSeal(h) },
  // Doors that opened: something new to do.
  // A new place's door first, while it is news (first hour, 14 Dec: behind the tier lines it came delves late).
  { id: 'openFoundry', text: "Bellows' flooded foundry is open. Wipe your feet.", when: opened('foundry'), stale: been('foundry') },
  { id: 'openHammerdeep', text: 'The Hammerdeep takes a group. Bring a shield and a healer.', when: opened('hammerdeep'), stale: been('hammerdeep') },
  { id: 'openGlarewell', text: "The Glarewell is open. Whatever she shows you, don't stare.", when: opened('glarewell'), stale: been('glarewell') },
  { id: 'openColdmarrow', text: "The Coldmarrow is open. Your coal is all the warm you'll get.", when: opened('coldmarrow'), stale: been('coldmarrow') },
  { id: 'openWrackline', text: 'The Wrackline is open. What floats ends up there. Try not to.', when: opened('wrackline'), stale: been('wrackline') },
  // Batch 7 step 2 (15 Dec 2026): the six later doors. These are short enough for the town bubble, one line at 320 px
  // (tools/keeperfit.cjs), which the older lines above are not.
  { id: 'openAshvents', text: 'The Ashvents. Split up.', when: opened('ashvents'), stale: been('ashvents') },
  { id: 'openPressworks', text: 'Pressworks. Take turns.', when: opened('pressworks'), stale: been('pressworks') },
  { id: 'openCrucible', text: 'Crucible. Bring three.', when: opened('crucible'), stale: been('crucible') },
  { id: 'openStrongroom', text: 'Strongroom. Stay lean.', when: opened('hoard'), stale: been('hoard') },
  { id: 'openSmeltery', text: 'Smeltery. Work his back.', when: opened('smeltery'), stale: been('smeltery') },
  { id: 'openFlue', text: 'The Flue. Mind the soot.', when: opened('flue'), stale: been('flue') },
  { id: 'classes', text: 'Others in Wick want to go down too. Lend one your coal.', when: (h) => savedRuns(h) >= 2 },
  { id: 'tier2', text: "She'll be hotter next time. That's how you know she noticed.", when: (h) => topTier(h) >= 2 },
  { id: 'tier3', text: 'From here the Court bends its rules. Read the Omens first.', when: (h) => topTier(h) >= 3 },
  { id: 'tier15', text: "Tier fifteen, as deep as the Court digs. Mind the bottom step.", when: (h) => topTier(h) >= 15 },
  // Bosses that fell (the Kiln Mother's is the opening's "Bring more.").
  { id: 'downFoundry', text: "Dowager Bellows is quiet. Wick's pipes stopped knocking.", when: felled('foundry') },
  { id: 'downHammerdeep', text: "The Iron Uncle is down. Thank whoever went down with you.", when: felled('hammerdeep') },
  { id: 'downGlarewell', text: "The Glass Heir won't be looking at anything for a while. Good.", when: felled('glarewell') },
  { id: 'downColdmarrow', text: "Warmth, out of the Coldmarrow. I didn't know it kept any.", when: felled('coldmarrow') },
  { id: 'downWrackline', text: 'Aunt Ebb lets go of nothing. You pried her fingers open.', when: felled('wrackline') },
  { id: 'downAshvents', text: "Fork's vents are cold.", when: felled('ashvents') },
  { id: 'downPressworks', text: 'Cousin Stamp is flat out.', when: felled('pressworks') },
  { id: 'downCrucible', text: 'Slag has set, at last.', when: felled('crucible') },
  { id: 'downStrongroom', text: "Glut's lost his appetite.", when: felled('hoard') },
  { id: 'downSmeltery', text: 'The Colossus is scrap.', when: felled('smeltery') },
  { id: 'downFlue', text: 'The Regent fell. Breathe.', when: felled('flue') },
  // Things found and done.
  { id: 'forge', text: "The smith's Forge is warm now. Don't tell her I said thanks.", when: (h) => (h.forged ?? 0) >= 1 },
  { id: 'blueprint', text: 'A new Spark in your pool. Try it before you hate it.', when: (h) => (h.blueprints?.length ?? 0) >= 1 },
  { id: 'treasure', text: 'That one has a name. Somebody down there will want it back.', when: (h) => heldTreasureRank(h) >= 1 },
  { id: 'treasure3', text: "That one's at its last rank. It knows your hands now.", when: (h) => heldTreasureRank(h) >= 3 },
  { id: 'title', text: 'A title. Wear it if you like. Nobody in Wick will call you it.', when: (h) => (h.titles?.length ?? 0) >= 1 },
  { id: 'quick', text: 'Your name went up on the board. Pell read it out twice.', when: (h) => (h.deeds?.bounties ?? 0) >= 1 },
  { id: 'twoClasses', text: "Two of you have brought fire home now. Wick's starting to talk.", when: (h) => (h.deeds?.classes?.length ?? 0) >= 2 },
  { id: 'key', text: 'A Key makes the door meaner each turn. Stop when you like.', when: (h) => characters(h).some((c) => Object.values(c.keyBest ?? {}).some((n) => (n ?? 0) >= 1)) },
  { id: 'named', text: 'Ten of their named ones. The Court must be short of names.', when: (h) => (h.deeds?.named ?? 0) >= 10 },
  { id: 'quench', text: "A hundred casts Quenched. They'll gargle for a week.", when: (h) => (h.deeds?.interrupts ?? 0) >= 100 },
  { id: 'maxLevel', text: "You've learned all a body can. The rest is gear and nerve.", when: (h) => characters(h).some((c) => (c.level ?? 1) >= heroMaxLevel()) },
  { id: 'allClasses', text: "Every trade in Wick has been down. I never thought I'd see it.", when: (h) => (h.deeds?.classes?.length ?? 0) >= 5 },
];

/** The best rank of any Treasure in any class's bags (0: none held). */
function heldTreasureRank(h: HeroProfile): number {
  let best = 0;
  for (const c of characters(h)) for (const it of c.inventory ?? []) if (it.treasure) best = Math.max(best, it.rank ?? 1);
  return best;
}

/** The line to say now: the first one whose moment has come and that hasn't been said. */
export function keeperLine(h: HeroProfile, said: ReadonlySet<string>): KeeperLine | undefined {
  return KEEPER_LINES.find((l) => !said.has(l.id) && l.when(h) && !l.stale?.(h));
}

/**
 * The first time a browser meets these lines, a save that has already played past the opening counts every line that
 * is already due as said, so an old save isn't handed twenty stale lines one visit at a time. A new save starts empty.
 */
export function keeperBackfill(h: HeroProfile): string[] {
  return savedRuns(h) > 1 ? KEEPER_LINES.filter((l) => l.when(h)).map((l) => l.id) : [];
}
