/**
 * Batch 16 step 5zzzzzd (casual, 5zzzzy panel: "Grate Shield" drawn as a sword): a weapon's picture is the thing its name
 * says. One picture a kind, 16 wide, in winflow.ts IPAL's letters and light from the upper left, like the other pieces.
 * A name with no known last word keeps the sword (tests/weaponpix.test.ts: no weapon in the game has one).
 */
import type { Slot } from '../sim/content/items';

export const WEAPON_PIX: Record<string, string[]> = {
  // Shields, doors, lids and shutters.
  shield: ['..kkkkkkkkkkkk..', '.kBBBBBBBBBBbbk.', 'kBbbbbbggbbbbbik', 'kBbbbbbggbbbbbik', 'kBbbbbkkkkbbbbik', 'kBggbkGggdkbggik', 'kBggbkggddkbggik', 'kBbbbbkkkkbbbbik', 'kBbbbbbggbbbbbik', '.kBbbbbggbbbbik.', '.kBbbbbggbbbbik.', '..kBbbbggbbbik..', '...kbbbggbbik...', '....kkbggbkk....', '......kkkk......'],
  // Hammers, mallets, mauls and maces.
  hammer: ['..kkkkkkkkkkkk..', '.kBBBBBBBBBBBbk.', '.kBbbbbbbbbbbik.', '.kBbbbbbbbbbbik.', '.kBbbbbbbbbbiik.', '..kkkkkggkkkkk..', '......kwwk......', '......kWwk......', '......kWwk......', '......kWwk......', '......kWwk......', '......kggk......', '......kgdk......', '.......kk.......'],
  // Knives, shears, cutters and the like: one short edge.
  knife: ['...........kkk..', '..........kBbk..', '.........kBbbk..', '........kBbbik..', '.......kBbbik...', '......kBbbik....', '.....kBbbik.....', '....kkBbik......', '...kggkik.......', '....kkgk........', '...kwkkgk.......', '..kWwk.kk.......', '.kWwk...........', '.kwk............', '..k.............'],
  // Lamps and lanterns.
  lamp: ['......kkkk......', '.....kg..gk.....', '.....kk..kk.....', '....kkkkkkkk....', '...kGgggggddk...', '....kkkkkkkk....', '...kBkokkokbk...', '...kBkoyyokbk...', '...kBkyYYykbk...', '...kBkyYYykbk...', '...kBkoyyokbk...', '....kkkkkkkk....', '...kGgggggddk...', '...kkkkkkkkkk...'],
  // Guns, cannons and bores.
  gun: ['kkkk.kkkkkkkkkk.', 'kBbkkBBBBBBBBBbk', 'kbkkkbbbbbbbbkkk', 'kbk.kbbbbbbbbkkk', 'kbikkiiiiiiiiiik', 'kkkkkkggkkkkkkk.', '..kWwkggdk......', '.kWwwkkkk.......', '.kWwwk..........', 'kWwwk...........', 'kwwwk...........', '.kkk............'],
  // Pokers, tongs, hooks, rakes: a long iron with a hooked end.
  poker: ['.......kkkkk....', '......kBBBbbk...', '.....kBbkkkbik..', '.....kbk..kbik..', '......k...kbik..', '.........kBbik..', '........kBbik...', '.......kBbik....', '......kBbik.....', '.....kBbik......', '....kBbik.......', '...kggkk........', '..kWwk..........', '.kWwk...........', '.kkk............'],
  // Shovels, ladles, scoops.
  shovel: ['.........kkkkk..', '........kBBBbbk.', '.......kBbbbbbik', '......kBbbbbbbik', '......kBbbbbbik.', '......kbbbbbik..', '.....kkkbbiik...', '....kWwkkkkk....', '...kWwk.........', '..kWwk..........', '.kWwk...........', 'kgwk............', 'kggk............', '.kk.............'],
  // Braziers, buckets, coal pans: something that carries fire.
  brazier: ['.......k........', '......kok..k....', '.....kork.kok...', '....koyok.kork..', '....koyyokoyok..', '...koyYYyoyyok..', '.kkkkkkkkkkkkkk.', 'kGggggggggggggdk', '.kBbbbbbbbbbbik.', '.kBbbbbbbbbbbik.', '..kBbbbbbbbbik..', '...kkkkkkkkkk...', '...kbk....kbk...', '..kbk......kbk..', '..kk........kk..'],
  // Lenses.
  glass: ['....kkkkkk......', '...kGgggggk.....', '..kGkkkkkkgk....', '.kGkcCCCcckgk...', '.kgkCBCcccckdk..', '.kgkCCccccckdk..', '.kgkcccccccdkk..', '..kgkcccccckdk..', '...kgkkkkkkdk...', '....kddddddkk...', '.....kkkkkkWwk..', '..........kwwwk.', '...........kwwwk', '............kwwk', '.............kk.'],
};

/** The last word of a weapon's name -> its picture. */
const KIND: [string, RegExp][] = [
  ['gun', /(gun|cannon|bore|nozzle)$/],
  ['shield', /(shield|aegis|buckler|lid|door|shutter|cover|plate|slab|board|shelf|fender|block|wheel)$/],
  ['hammer', /(hammer|mallet|maul|mace|sledge|spanner|scepter|axe)$/],
  ['lamp', /(lamp|lantern|light|candle|censer|beacon|sunstaff)$/],
  ['knife', /(knife|kris|fangs|blades|edges|shears|cutter|trimmer|scraper|chisel|pick|awl|punch|rasp|saw|skewers|spike)$/],
  ['shovel', /(shovel|ladle|scoop|paddle|oar)$/],
  ['brazier', /(brazier|bucket|pan|hod|scuttle|footwarmer|warmer|mould)$/],
  ['poker', /(poker|tongs|hook|rake|iron|bar|rod|brand)$/],
  ['glass', /(glass|focus)$/],
];

/** Which picture (winflow.ts ICONS) a piece wears: a weapon's by its name, any other piece's by its slot. */
export function pieceKey(slot: Slot, name = ''): string {
  if (slot !== 'weapon') return slot;
  const w = name.trim().toLowerCase();
  const kind = KIND.find(([, re]) => re.test(w))?.[0];
  return kind ?? slot;
}
