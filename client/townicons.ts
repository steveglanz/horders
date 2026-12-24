/**
 * The town's and the place chooser's own small pictures (batch 17 step 6): one for each place's door, the sound and
 * Settings buttons, and the chooser's chips. Drawn by hand on their own pixel grid, one character a pixel, in the glaze
 * palette, as the win screen's are (client/winflow.ts ICONS); no icon library. They come out as crisp inline SVG.
 */
import type { DungeonId } from '../sim/content/dungeon';

const PAL: Record<string, string> = {
  k: '#140f12', a: '#4a4044', A: '#6f6467', s: '#9b8f8c', S: '#c9bcb2', W: '#efe5d6',
  n: '#2e3238', N: '#646c76', M: '#a9b2ba', u: '#4d3d35', w: '#9c826a',
  c: '#7c3b22', C: '#a95a36', D: '#cf8253', g: '#a8792c', G: '#ddb255', Y: '#f6e19a',
  r: '#a3221b', R: '#e0502a', o: '#ff9440', y: '#ffd870', t: '#4a8a70', T: '#84c2a0', b: '#3a5c9e', B: '#8fb8e0', p: '#76407a',
};

/** One picture a place, 14 wide and 11 tall. */
export const PLACE_PIX: Record<DungeonId, string[]> = {
  // A beehive kiln with its mouth open.
  kiln: [
    '.....kkkk.....', '...kkDDDDkk...', '..kDDCCCCCck..', '.kDCCCCCCCcck.', '.kDCCkkkkCcck.', 'kDCCkrRRrkCcck',
    'kDCkrRooRrkCck', 'kDCkRoyyoRkCck', 'kDCkRoyyoRkCck', 'kcckoyyyyokcck', 'kkkkkkkkkkkkkk'],
  // An iron wheel, half under water.
  foundry: [
    '.....kkkk.....', '..kkkkMMkkkk..', '..kMMkMMkMNk..', '..kMMMMMMMNk..', 'kkkMMkkkkMNkkk', 'kMMMkk..kkMMNk',
    'kNNMk....kMNNk', 'TTkTTTkkTTTkTT', 'tTTttTTTttTTTt', 'bttbbbttbbbttb', '.bbbbbbbbbbbb.'],
  // A cut glass on its stand, throwing light.
  glarewell: [
    'Y.....kk.....Y', '.Y...kWWk...Y.', '..Y.kWWBBk.Y..', '...kWWBBBbk...', '..kWWBBBBbbk..', 'YYkWBBBBBbpkYY',
    '..kBBBBBbbpk..', '...kBBBbbpk...', '....kBbbpk....', '...kkkkkkkk...', '..kGGGGGGggk..'],
  // Frost over one live coal.
  coldmarrow: [
    '......BB......', '..B...BB...B..', '...B.WBBW.B...', '....BkkkkB....', '.W.BkrRRrkB.W.', 'BBBBkRooRkBBBB',
    '.W.BkrRRrkB.W.', '....BkkkkB....', '...B.WBBW.B...', '..B...BB...B..', '......BB......'],
  // An anchor on the tide line.
  wrackline: [
    '.....kkkk.....', '.....kMMk.....', '.....kkkk.....', '...kkkMNkkk...', '...kMMMNNNk...', '.kk.kkMNkk.kk.',
    'kMMk.kMNk.kMNk', 'kMNkkkMNkkkMNk', '.kMMMMMNNNNNk.', 'TTkkkkkkkkkkTT', 'tTTttTTTttTTTt'],
  // A smith's hammer, head down on the block.
  hammerdeep: [
    '.kkkkkkkkkkk..', 'kMMMMMMMMMMNk.', 'kMNNNNNNNNNNk.', 'kMNNNNNNNNNnk.', '.kkkkwwukkkk..', '....kwwuk.....',
    '....kwwuk.....', '....kwwuk.....', '....kwwuk.....', '..kkkkkkkkkk..', '.kNNNNNNNNnnk.'],
  // Two smoking vents.
  ashvents: [
    '...ss.....s...', '..sSs....sSs..', '...sS.....Ss..', '...ss....ss...', '..kookk.kyok..', '.kaRRAkkaRRAk.',
    '.kaAAAkkaAAAk.', 'kaaAAAAaaAAAAk', 'kaaaAAAaaaAAAk', 'kaaaaaAaaaaaAk', 'kkkkkkkkkkkkkk'],
  // A screw press coming down on a tile.
  pressworks: [
    'kkkkkkkkkkkkkk', 'kNkkkkGGkkkkNk', 'kNk..kGgk..kNk', 'kNk..kGgk..kNk', 'kNkkkkkkkkkkNk', 'kNkMMMMMMMNkNk',
    'kNkkkkkkkkkkNk', 'kNk........kNk', 'kNk.kDDDCk.kNk', 'kNkkkkkkkkkkNk', 'kNNNNNNNNNNNNk'],
  // The great pot, tipped, pouring.
  crucible: [
    '.kk........kk.', 'kaakkkkkkkkaak', 'kakoyyyyyyokak', 'kkkaooooooakkk', '..kAaaaaaaakoy', '..kAaaaaaaakyo',
    '...kAaaaaak.oy', '....kkkkkk..yo', '...........oyy', '........ooyyyo', '......RRooooRR'],
  // The strongroom door, barred, with a coin left outside.
  hoard: [
    '..kkkkkkkkkk..', '.kNNNNNNNNNnk.', 'kNkkkkkkkkkknk', 'kNkGGGGGGGgknk', 'kNkGGkkkGGgknk', 'kNkGGkkkGGgknk',
    'kNkGGGkGGGgknk', 'kNkGGGkGGGgknk', 'kNkgggggggGkkk', 'kNkkkkkkkkkYGk', 'kkkkkkkkkkkGgk'],
  // Hot ingots, stacked.
  smeltery: [
    '..............', '....kkkkkk....', '...kyyyyyok...', '...kooooRRk...', '...kkkkkkkk...', '.kkkkkkkkkkkk.',
    'kyyyyokkyyyyok', 'koooRRkkoooRRk', 'kkkkkkkkkkkkkk', '.r..r.rr..r.r.', '..............'],
  // The Regent's iron crown, one coal in it.
  flue: [
    '..............', 'kk....kk....kk', 'kMk..kMNk..kNk', 'kMMkkMMNNkkNNk', 'kMMMMMkkNNNNNk', 'kMMMMkRRkNNNNk',
    'kMMMkRooRkNNNk', 'kMMMMkRRkNNNNk', 'kkkkkkkkkkkkkk', 'kGGGGGGGGggggk', 'kkkkkkkkkkkkkk'],
};

/** The buttons and chips. */
export const TOWN_PIX: Record<string, string[]> = {
  sound: [
    '....kk......', '...kWk..kk..', 'kkkWWk.kGGk.', 'kSSWWkk.kGGk', 'kSSWWkGk.kGk', 'kSSWWkGk.kGk', 'kSSWWkk.kGGk', 'kkkSWk.kGGk.',
    '...kSk..kk..', '....kk......'],
  mute: [
    '....kk......', '...ksk......', 'kkkssk.kk.kk', 'kAAsskkRkkRk', 'kAAssk.kRRk.', 'kAAssk.kRRk.', 'kAAsskkRkkRk', 'kkkAsk.kk.kk',
    '...kAk......', '....kk......'],
  gear: [
    '....kkkk....', '.kk.kSSk.kk.', 'kSSkkSSkkSsk', 'kSSSSSSSSssk', '.kSSkkkkSsk.', 'kkSSk..kSskk', 'kSSSk..kSssk', '.kSSkkkkSsk.',
    'kSSSSSSSssak', 'kSskkSskkssk', '.kk.kssk.kk.', '....kkkk....'],
  back: ['....kk....', '...kWk....', '..kWWkkkkk', '.kWWWWWWWk', 'kWWWWWWWSk', '.kSSSSSSSk', '..kSSkkkkk', '...kSk....', '....kk....'],
  down: ['kkkkkkkkk', 'kYGGGGGgk', '.kGGGGgk.', '..kGGgk..', '...kgk...', '....k....'],
  star: ['.....kk.....', '....kYGk....', '....kYGk....', 'kkkkYGGgkkkk', 'kYYYGGGGGGgk', '.kYGGGGGGgk.', '..kGGGGGgk..', '..kYGGGGgk..', '.kYGGkkGGgk.', '.kGkk..kkgk.', '.kk......kk.'],
  key: ['..kkkk......', '.kYGGgk.....', 'kYGkkGgk....', 'kGk..kGkkkkk', 'kGk..kGGGGGk', 'kGgkkGgkgkgk', '.kGGggkkgkgk', '..kkkk.kkkkk'],
  dare: ['kkk......kkk', 'kWRk....kRrk', '.kRRk..kRrk.', '..kRRkkRrk..', '...kRRRrk...', '...kRRRrk...', '..kRRkkRrk..', '.kRRk..kRrk.', 'kRrk....krrk', 'kkk......kkk'],
  // Shut a sheet.
  close: ['.kk....kk.', 'kWWk..kWWk', 'kWWWkkWWSk', '.kWWWWWSk.', '..kWWWSk..', '..kWWWSk..', '.kWWWWWSk.', 'kWWSkkWWSk', 'kWSk..kWSk', '.kk....kk.'],
  // The Forge's anvil on its block, a bar on it still hot.
  anvil: [
    '....RooyyyooR.......', 'kkkkkkkkkkkkkkkkkk..', 'kMMMMMMMMMMMMMMNkkk.', 'kNNNNNNNNNNNNNNNNNNk', '.kkNNNNNNNNNNNNNNkk.',
    '...kkknNNNNNnkkk....', '......knNNNnk.......', '......knNNNnk.......', '.....kknNNNnkk......', '...kkNNNNNNNNNkk....',
    '...kNNNNNNNNNnnk....', '..kkkkkkkkkkkkkkk...', '..kwwwwwwwwwwwwuk...', '..kwuwwwwuwwwwuuk...', '..kkkkkkkkkkkkkkk...'],
  // A reward still to earn.
  gem: ['...kk...', '..kGGk..', '.kYGGgk.', 'kYGGGggk', '.kGGggk.', '..kggk..', '...kk...'],
  tick: ['.......kk', '......kTk', 'kk...kTtk', 'kTk.kTtk.', 'kTTkTtk..', '.kTTtk...', '..kTk....', '...k.....'],
  party: ['..kkk...kkk.', '.kWWSk.kDDCk', '.kWSSk.kDCCk', '..kkk...kkk.', '.kBBbk.kTTtk', 'kBBbbbkTTttk', 'kBbbbbkTtttk', 'kkkkkkkkkkkk'],
  // A hero yet to be taken on: an empty helm.
  helm: ['....kkkk....', '..kkMMMMkk..', '.kMMWWMMNNk.', '.kMWMMMMNNk.', 'kMMMMMMMNNNk', 'kMkkkkkkkkNk', 'kMkrkkkkrkNk', 'kMMkkMNkkNNk', '.kMMkMNkNNk.', '.kMMkMNkNNk.', '..kkkkkkkk..'],
  // What is still to come, shut in a strapped chest.
  chest: ['..kkkkkkkk..', '.kDDGDDGDCk.', 'kDCCGCCGCCck', 'kCCCGCCGCcck', 'kkkkkkkkkkkk', 'kGGGGYYGGGgk', 'kCCCkYGkCcck', 'kCCCGkkGCcck', 'kCCCGCCGCcck', 'kcccgccgccck', 'kkkkkkkkkkkk'],
  // The win screen's ember flame.
  flame: ['....k.....', '...kok....', '...kokR...', '..koRRk.k.', '..koyRkkok', '.koyyoRkok', '.koyyyoRRk', 'kRoyyyyoRk', 'kRoyyyyoRk', 'kRoyWyyRk.', '.kRooyoRk.', '..kkkkkk..'],
};

/** Rows of palette letters as an SVG `px` CSS pixels to a drawn one, a rect for each run of one colour. */
export function pixSvg(rows: string[], px = 2, cls = ''): string {
  const w = rows[0].length, h = rows.length;
  let out = '';
  rows.forEach((row, y) => {
    for (let x = 0; x < w;) {
      let e = x + 1;
      while (e < w && row[e] === row[x]) e++;
      const col = PAL[row[x]];
      if (col) out += `<rect x="${x}" y="${y}" width="${e - x}" height="1" fill="${col}"/>`;
      x = e;
    }
  });
  return `<svg class="pix${cls ? ` ${cls}` : ''}" width="${w * px}" height="${h * px}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${out}</svg>`;
}
export const townPix = (name: keyof typeof TOWN_PIX, px = 2): string => pixSvg(TOWN_PIX[name], px);
export const placePix = (id: DungeonId, px = 2): string => pixSvg(PLACE_PIX[id], px, 'door');
export { PAL as TOWN_PIX_PAL };
