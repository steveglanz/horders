/** A picture for each Relic, 14 x 14, in the icons' own colours (client/pixicons.ts PIX_PAL). Shown on its card and in pause. */
import type { RelicId } from '../sim/content/relics';
import { gridSvg } from './pixicons';

export const RELIC_PIX: Record<RelicId, readonly string[]> = {
  // A stub of candle, and the wick you kept back, coiled beside it.
  spareWick: [
    '....y.........', '....oy........', '...oYy........', '...oYyo.......', '....yo........', '....k.........', '..BBkBB.......',
    '..BwBBbB......', '..BwBBBb..ss..', '..BwBBBb.s..g.', '..BwBBBb.sgg.g', '..BwBBBb.g..sg', '.GggggggGgss.g', '..GGGGGG..ggg.'],
  // A pot, and its lid sliding off.
  looseLid: [
    '..........I...', '.......TT.I...', '....TTTtt.....', '.TTTtttnn..I..', '.tttnnn.......', '..n...........', '..nkkkkkkkkn..',
    '..TTTttttttn..', '.TTttttttttnn.', '.TsssssgggggG.', '.TTttttttttnn.', '.TTtttttttnnn.', '..Ttttttttnn..', '...nnnnnnnn...'],
  // One brick, still hot along its foot.
  fireBrick: [
    '..............', '..............', '...TTTTTTTTTT.', '..TTTTTTTTTTtn', '.TTTTTTTTTTttn', '.ttttttttttnnn', '.ttnntttttknnn',
    '.tttttttntknnn', '.ttttttttttnnn', '.trrtttrrttnn.', '.oorrorroorr..', '.yyooyyooyo...', '..............', '..............'],
  // A jug tipped, and what runs out of it.
  slipGlaze: [
    '..............', '......TTTT....', '....TTttttnn..', '...Tttttttn.n.', '..UTtttttnn.n.', '.UuTttttnn..n.', '.UucTttnnnnn..',
    '.Uuc.nnn......', '.Uuc..........', '.Uuc..........', '.UucUU........', 'UUuuuuUUU.....', 'uuuuuuuuuUU...', '.uuuuuuuuu....'],
  // A long-handled pan of coals.
  warmingPan: [
    '............nn', '...........nTn', '..........nTn.', '.........nTn..', '..ssssg.nTn...', '.sgroogGGn....', 'sgooyyogG.....',
    'sroyYyyoG.....', 'sgoyyyorG.....', 'groooorrG.....', 'gGrorrrGG.....', '.GGrrrGG......', '..GGGGG.......', '..............'],
  // A drawstring purse with embers in it.
  deepPocket: [
    '.....y..o.....', '...o.yo.......', '....yooy.y....', '...nyoyon.....', '..tnnnnnnt....', '...sgggggG....', '...nttttnn....',
    '..nTtttttnn...', '.nTTttttttnn..', '.nTttttttttn..', '.nTtttttttnn..', '.nttttttttnn..', '..nnttttnnn...', '....nnnnn.....'],
  // A blue rag, wrung out.
  wetRag: [
    '..........UU..', '.........UuuU.', '........UuuuI.', '.......UuuuI..', '......UuuuI...', '.....UuIuI....', '....UuIuuI....',
    '...UuIuuI.....', '..UuuuuI......', '.UuuuuI...U...', '.UuuuI...UuU..', '..III.....u...', '....U.........', '...UuU........'],
  sandGlass: [
    '.gggggggggggG.', '.GGGGGGGGGGGG.', '..U........u..', '..Usssssssgu..', '..Uossssggou..', '...UossggGu...', '....Uogou.....',
    '.....Usu......', '....U.s.u.....', '...U..s..u....', '..U..sgs..u...', '..Uossssggou..', '.gggggggggggG.', '.GGGGGGGGGGGG.'],
  // A cup worn so thin the fire shows through.
  thinWall: [
    '..............', '..............', '.Bk.kkkkkk.kB.', '.BBkkkkkkkkBb.', '.BBBBBBbbbbbb.', '.BBoooBBbbbkb.', '..BoyyoBbbkb..',
    '..BoyYyoBbbk..', '..BBoyyoBbbb..', '...BBooBBbb...', '...BBBBBbbb...', '....BBbbbb....', '....bbbbbb....', '..............'],
  // A lump of clay with a thumb's print in it.
  wetClay: [
    '..............', '......TTTT....', '....TTTTTtt...', '...TTsTtttttt.', '..TTsTtnnttttn', '..TTTtnkknttnn', '.TTTttnkkntttn',
    '.TTttttnnttttn', '.Tttttttttttnn', '.tttttttttnnn.', '..ttttttnnnn..', '.U.nnnnnnn..U.', '.uU..U....UUu.', '..uuuuuUuuuu..'],
  // A bucket and its brush.
  kilnWash: [
    '..........nT..', '.........nTn..', '........nTn...', '..BBBBBggBBB..', '.BwwwwwBBwwwb.', '.iBBBwBBBBBbi.', '.iiiBwbiiiiiI.',
    '.iiiBBbiiiiII.', '..iiBbiiiiII..', '..IIIbIIIIII..', '..iiiiiiiiII..', '...iiiiiiII...', '...iiiiiIII...', '....IIIIII....'],
  // A jar crazed all over, and shut tight.
  crackleJar: [
    '.....sggG.....', '....sgggGG....', '...ssggggGG...', '....kkkkkk....', '...Cccccccc...', '..CcckcccckC..', '.CckcckcckccC.',
    '.CcckcckkcccC.', '.CkcckccckckC.', '.CckkcckcckcC.', '.ccckcckccccc.', '..cckccckckc..', '...cckccccc...', '....cccccc....'],
};

export const relicPix = (id: RelicId, size = 48): string => gridSvg(RELIC_PIX[id], size);
