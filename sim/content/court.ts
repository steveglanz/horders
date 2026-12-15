/**
 * The rest of the Court speaks (roadmap batch 5 step 5, 15 Dec 2026). Until now only the Kiln Mother had taunts
 * (sim/content/kilnmother.ts); the other eleven bosses said one shared Boil-over line. Each now has about nine lines on
 * seven moments of the fight, in the Court's voice (docs/design/world.md, voice guide): grand, old, greedy, dryly funny,
 * 12 words or fewer, no exclamation marks, no banned words, each boss in their own manner (world.md, "The Court").
 * The Colossus doesn't talk (world.md: "It groans like a cooling kiln"), so its lines say what it sounds like.
 *
 * A line is picked from the run's seed alone (no run-rng draws, so bot balance is unchanged), and each moment speaks
 * once a fight. Drafts: Steve can veto any line.
 */
import type { EnemyKind } from './enemies';

/**
 * enter: met at the boss door. fury: her first Fury step (80%), or 75% health for a boss without Fury steps.
 * last: the last Fury step (20%), or 20% health. heroLow: a hero first drops under 30%. heroFalls: the hero (or the
 * whole party) falls. falls: the boss falls. boil: Boil-over (shown with the Boil-over banner, not as a bossSay).
 */
export type CourtSay = 'enter' | 'fury' | 'last' | 'heroLow' | 'heroFalls' | 'falls' | 'boil';

export type CourtBoss = 'maelra' | 'lensmother' | 'nhevra' | 'hessa' | 'ondrel' | 'ysmeret' | 'oskel' | 'grandmotherSlag' | 'vorhulm' | 'colossus' | 'regent';

export const COURT_TAUNTS: Record<CourtBoss, Record<CourtSay, string[]>> = {
  /** Dowager Bellows (the Drowned Foundry): fussy, put-upon, house-proud about a flooded house. */
  maelra: {
    enter: ['Wipe your feet. Oh, what is the point now.', 'Visitors. And the place not even dry.'],
    fury: ['The damp. Do you know what it does to bellows?', "Now look. You've put me in a Temper."],
    last: ['I had this house just so. Then the river came.'],
    heroLow: ["Mind my floor. You're dripping, little thief."],
    heroFalls: ['Leave it there. Everything else down here is wet.'],
    falls: ['Take it, then. The river took everything else.'],
    boil: ["I've been patient long enough. Now I boil."],
  },
  /** The Glass Heir (the Glarewell): the vain youngest; curious, spoiled, bored easily. */
  lensmother: {
    enter: ['Hold still. I want to see what all the fuss is about.', "You're short. Grandmother said thieves were tall.", "I can wait. I'm very good at looking."],
    fury: ['You scratched my lens. Do you know what they cost?', "Look at me when I'm burning you."],
    last: ["This isn't fun anymore. I'm telling Grandmother."],
    heroLow: ["Oh, you've gone all dim. How dull."],
    heroFalls: ["Already? I'd only just started looking."],
    falls: ["Take it. I'll find something prettier to watch."],
    boil: ["I'm bored. Let's make it brighter in here."],
  },
  /** The Banked Queen (the Coldmarrow): quiet, hungry, the only one who isn't funny. */
  nhevra: {
    enter: ["Shut the door. You're letting the warm in.", 'You brought a coal. Give it here.'],
    fury: ['Closer. I have been cold a long time.', 'Snuffers. Bring me that light.'],
    last: ['Give me your fire. Then I will sleep again.'],
    heroLow: ["There. Isn't that better."],
    heroFalls: ['Lie still. The cold is very patient.'],
    falls: ['Keep it, then. It was never warm enough.'],
    boil: ['No more waiting. I will take it warm.'],
  },
  /** Aunt Ebb (the Wrackline): brisk, a dockside bargainer, "dear". */
  hessa: {
    enter: ['Mine, dear. Everything that floats down here. You too.', 'Another one off the barge. Papers, dear. No papers.'],
    fury: ["Tide's turning, dear. Mind your raft.", "I'll pull the plug on you, dear."],
    last: ['Last call on the quay, dear. Everyone off.'],
    heroLow: ['Taking on water, dear? It happens.'],
    heroFalls: ["Down the drain, dear. I'll keep your boots."],
    falls: ['Fine. Take it and shove off.'],
    boil: ["That's my patience gone, dear. Out with the tide."],
  },
  /** The Iron Uncle (the Hammerdeep): boastful, a collector showing off; his armor is a size too big. */
  ondrel: {
    enter: ['Mind the anvils. Every one of them came from your town.', 'Admire the collection. Touch nothing.'],
    fury: ["You dented it. That was your grandfather's helmet.", "Now you've scuffed the shine. Stand back."],
    last: ["Fine. I'll show you what all this iron is for."],
    heroLow: ["Thin armor, that. Mine's twice as thick."],
    heroFalls: ['Another set for the collection. Lovely.'],
    falls: ['Off you go. Mind my things on the way out.'],
    boil: ['Right. No more showing off. Now I mean it.'],
  },
  /** Cousin Fork (the Ashvents): a forked flame, two voices that finish each other's lines. */
  ysmeret: {
    enter: ["We're of two minds about you. Both of them say burn.", 'Left of me, or right of me? Wrong, either way.'],
    fury: ['Stop hitting me. You mean us. I said me.', "She started it. I'll finish it."],
    last: ['Together, then. For once, together.'],
    heroLow: ['Almost out. Mostly out. We agree on that.'],
    heroFalls: ['We win. I win. Fine, we both win.'],
    falls: ['Your fault. No, yours. Let the thief take it.'],
    boil: ['Enough arguing. For once we agree. Burn.'],
  },
  /** Cousin Stamp (the Pressworks): clipped, bureaucratic, "next". */
  oskel: {
    enter: ['Name. Trade. Business in the works. Quickly.', "Unmarked delver. That won't do."],
    fury: ['Rejected. Rejected. Stamped. Next.', 'Form not in order. Stamping.'],
    last: ['Final notice. Report under the press.'],
    heroLow: ['Damaged goods. Set aside for pressing.'],
    heroFalls: ['Stamped and filed. Next.'],
    falls: ['Approved. Take it and go. Next.'],
    boil: ['Overtime. Pressing double.'],
  },
  /** Grandmother Slag (the Crucible): the matriarch; slow, certain, bored by you. */
  grandmotherSlag: {
    enter: ['I am old. I hoarded fire before your town had a name.', 'Another one. They used to send bigger thieves.'],
    fury: ['You are still here. How tiresome.', 'Fetch me my ladle.'],
    last: ['I outlast everything. I will outlast you.'],
    heroLow: ['Tired, child? I have been tired for ages.'],
    heroFalls: ['Into the pot. Everything goes into the pot.'],
    falls: ['Take it. I had it first. I will have it last.'],
    boil: ['I have grown bored of you.'],
  },
  /** Uncle Glut (the Strongroom): greedy, chewing, delighted. */
  vorhulm: {
    enter: ["Is that for me? It's always for me.", "Come in. Don't mind the crumbs."],
    fury: ['Mm. You smell of Wick.', "Hold still. I'm still hungry."],
    last: ['Seconds. I always have seconds.'],
    heroLow: ['Softening up nicely. Lovely.'],
    heroFalls: ['Leave the embers on the plate, there.'],
    falls: ["Take it. I couldn't eat another bite."],
    boil: ["Dinner's late. I get cross when dinner's late."],
  },
  /** The Colossus (the Smeltery): not family, and doesn't talk. It groans like a cooling kiln. */
  colossus: {
    enter: ['A long groan, like a kiln cooling.', 'Its plates grind. Then they settle.'],
    fury: ['Clay creaks. Something inside it cracks.', 'It groans, deep and slow, and turns.'],
    last: ['A sound like a kiln door falling open.'],
    heroLow: ['It leans closer. The heat comes off it in waves.'],
    heroFalls: ['It ticks as it cools. Nothing else.'],
    falls: ['It sags. The groan goes on after it stops.'],
    boil: ['Its cracks glow white. The groan gets louder.'],
  },
  /** The Furnace Regent (the Flue): pompous, official, "by order of". */
  regent: {
    enter: ['Burn. By order of the Regent, for Grandmother, who is asleep.', 'Halt. You have no Decree to be in the Flue.'],
    fury: ['A Decree for you. Read it quickly.', 'Stand still. By order of the Regent.'],
    last: ['Emergency powers. I hereby grant them to myself.'],
    heroLow: ['Duly noted. The thief is failing.'],
    heroFalls: ['Sentence carried out. Enter it in the record.'],
    falls: ['Noted. Grandmother will hear of this, eventually.'],
    boil: ['New Decree. Everything burns hotter.'],
  },
};

/** True for a boss with Court lines here (the Kiln Mother has her own, in kilnmother.ts). */
export function courtSpeaks(kind: EnemyKind | string): kind is CourtBoss {
  return Object.prototype.hasOwnProperty.call(COURT_TAUNTS, kind);
}

/** The line for one moment of one run for one boss: picked from the seed alone, so it never draws on the run's rng. */
export function courtTaunt(boss: CourtBoss, say: CourtSay, seed: number): string {
  const lines = COURT_TAUNTS[boss][say];
  let h = (seed * 2654435761) >>> 0;
  const key = boss + say;
  for (let k = 0; k < key.length; k++) h = Math.imul(h ^ key.charCodeAt(k), 16777619) >>> 0;
  return lines[h % lines.length];
}
