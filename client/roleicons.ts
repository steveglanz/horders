/**
 * Role icons for the action bar (Steve's playtest, 20 Dec 2026: "I'm not sure the icons are helpful at all. Maybe we
 * need more generic icons for what a skill does, like a sword icon would mean it's an attack, a dodge icon, a shield
 * icon for a defensive move"). Every ability button shows what KIND of move it is, the same picture across classes:
 *   attack (sword): hits one foe        area (burst): hits everything round it
 *   move (dash arrow): takes you somewhere   defend (shield): you take less, or a ward
 *   heal (cross): mends                 stop (open hand): stops a cast (every class's F)
 *   dodge (arc): nothing touches you    boost (chevrons): makes you stronger for a while
 * Hand-pixeled on a 16 px grid (the hand-crafted UI direction, teams/visuals.md: pixel icons, not line glyphs), one
 * dark outline added round the art, drawn as crisp SVG rects in the button's colour (currentColor).
 * Grid letters: '#' the button's colour, 'h' its light side, 'd' its shade, 'w' white heat, 'g' gold, 'b' dark leather.
 */
import type { ClassId } from '../sim/content/emberwright';
import type { AltId } from '../sim/content/classes';
import type { PixId } from './pixicons';

export type Role = 'attack' | 'area' | 'move' | 'defend' | 'heal' | 'stop' | 'dodge' | 'boost';

export const ROLE_GRID: Record<Role, readonly string[]> = {
  attack: [
    '................',
    '.............h#.',
    '............h#d.',
    '...........h#d..',
    '..........h#d...',
    '.........h#d....',
    '........h#d.....',
    '.......h#d......',
    '...g..h#d.......',
    '....g.#d........',
    '.....g..........',
    '....b.g.........',
    '...b...g........',
    '.gg.............',
    '.gg.............',
    '................',
  ],
  area: [
    '.......#........',
    '.......#........',
    '.#.....#.....#..',
    '..#...###...#...',
    '...#.#####.#....',
    '....##hhh##.....',
    '...##hhhhh##....',
    '.###hhhwhhh###..',
    '...##hhhhh##....',
    '....##hhh##.....',
    '...#.#####.#....',
    '..#...###...#...',
    '.#.....#.....#..',
    '.......#........',
    '.......#........',
    '................',
  ],
  move: [
    '................',
    '................',
    '................',
    '.........##.....',
    '.........###....',
    '.##......####...',
    '.....#########..',
    '.###.##########.',
    '.....##########.',
    '.##..#########..',
    '.........####...',
    '.........###....',
    '.........##.....',
    '................',
    '................',
    '................',
  ],
  defend: [
    '................',
    '...##########...',
    '..#hhhhh#####d..',
    '..#hhhhh#####d..',
    '..#hhhhh#####d..',
    '..#hhhhh#####d..',
    '..#hhhhh#####d..',
    '..##hhhh####dd..',
    '...#hhhh####d...',
    '...##hhh###dd...',
    '....#hhh###d....',
    '....##hh##dd....',
    '.....##h#dd.....',
    '......##dd......',
    '.......dd.......',
    '................',
  ],
  heal: [
    '................',
    '................',
    '......####......',
    '......#hh#......',
    '......#hh#......',
    '......#hh#......',
    '..#####hh#####..',
    '..#hhhhhhhhhh#..',
    '..#hhhhhhhhhh#..',
    '..#####hh#####..',
    '......#hh#......',
    '......#hh#......',
    '......#hh#......',
    '......####......',
    '................',
    '................',
  ],
  stop: [
    '................',
    '.......##.......',
    '.....#.##.##....',
    '....##.##.##....',
    '....##.##.##....',
    '....##.##.##.##.',
    '....##.##.##.##.',
    '....##.##.##.##.',
    '....###########.',
    '.##.##########..',
    '.###.#########..',
    '..############..',
    '...##########...',
    '....########....',
    '.....######.....',
    '................',
  ],
  dodge: [
    '................',
    '....######......',
    '..##hhhhhh##....',
    '.#hh######hh#...',
    '.#h#......#h#...',
    '#h#........#h#..',
    '#h#........#h#..',
    '#h#......#######',
    '#h#.......#####.',
    '##.........###..',
    '............#...',
    '................',
    '................',
    'dd.dd.dd.dd.....',
    '................',
    '................',
  ],
  boost: [
    '................',
    '.......##.......',
    '......####......',
    '.....##hh##.....',
    '....##hhhh##....',
    '...##hh##hh##...',
    '..##hh#..#hh##..',
    '..###......###..',
    '.......##.......',
    '......####......',
    '.....##hh##.....',
    '....##hhhh##....',
    '...##hh##hh##...',
    '..##hh#..#hh##..',
    '..###......###..',
    '................',
  ],
};

/** What each ability does, by class and slot (Q, E, R, F). Slot 3 is every class's Quench. */
export const ABILITY_ROLE: Record<ClassId, readonly Role[]> = {
  // Flame Wave (cone, knocks a pack back), Blink, Combustion (blasts a crowd), Quench.
  emberwright: ['area', 'move', 'area', 'stop'],
  // Rending Dash (the gap-closer), Sidestep (dodges every hit), Execution (one huge strike), Kick.
  duskblade: ['move', 'dodge', 'attack', 'stop'],
  // Rim Smash (wide hit), Charge (rush), Anvil Skin, Shield Toss.
  bulwark: ['area', 'move', 'defend', 'stop'],
  // Radiant Burst (heals you, burns all close), Glimmer Step, Sanctuary (heals inside), Hush.
  lumen: ['area', 'move', 'heal', 'stop'],
  // Molten Plating (a shield), Recoil (leap), Cooling Shell, Clinker.
  slagbinder: ['defend', 'move', 'defend', 'stop'],
};

/** The ability options (ALT_ABILITIES) wear their own role. */
export const ALT_ROLE: Record<AltId, Role> = {
  emberWard: 'defend', emberDart: 'attack', whiteHeat: 'area',
  hamstring: 'attack', wideCut: 'area', quicken: 'boost',
  muster: 'defend', clout: 'attack', gather: 'defend',
  glowPool: 'heal', sunlance: 'attack', canopy: 'defend',
  cinderSump: 'area', slagSpray: 'area', slagMortar: 'area',
};

/**
 * Batch 18 step 12 (24 Dec, 2 of 3 testers: "Flame Wave and Combustion use the identical starburst"). The buttons show the
 * KIND of move and share pictures on purpose (Steve, 20 Dec). The pause list has room for more: moves of one class that
 * would show the same picture there get their own (PixId), by slot and by option. The rest keep their button's picture.
 */
export const LIST_PIX: Partial<Record<ClassId, Partial<Record<number, PixId>>>> = {
  emberwright: { 0: 'flameCone', 2: 'burst' },
  duskblade: { 2: 'dropCut' },
  bulwark: { 2: 'anvil' },
  lumen: { 2: 'mendHeart' },
  slagbinder: { 0: 'crust', 2: 'coolLadle' },
};
export const ALT_LIST_PIX: Partial<Record<AltId, PixId>> = {
  whiteHeat: 'meltCore', hamstring: 'bloodBlade', muster: 'shieldReach', gather: 'pincer', glowPool: 'glareLedge',
  cinderSump: 'stillWater', slagSpray: 'slagDrip', slagMortar: 'lob',
};

/** Roll, every class's dodge. */
export const ROLL_ROLE: Role = 'dodge';

/** Plain words for each role (button titles, the pause list). */
export const ROLE_WORD: Record<Role, string> = {
  attack: 'Attack', area: 'Hits all around', move: 'Move', defend: 'Defend', heal: 'Heal', stop: 'Stops casts', dodge: 'Dodge', boost: 'Power up',
};

const FILLS: Record<string, string> = { '#': 'currentColor', w: '#fffbea', g: '#ffc861', b: '#5a3a24' };
const OUTLINE = '#140c09';
const svgCache = new Map<string, string>();

/** A pixel rect run per row for each fill letter, as one path. */
function runs(grid: readonly string[], test: (c: string, x: number, y: number) => boolean): string {
  let d = '';
  for (let y = -1; y <= grid.length; y++) {
    let x = -1;
    while (x <= 16) {
      if (!test(grid[y]?.[x] ?? '.', x, y)) { x++; continue; }
      const x0 = x;
      while (x <= 16 && test(grid[y]?.[x] ?? '.', x, y)) x++;
      d += `M${x0 + 1} ${y + 1}h${x - x0}v1h-${x - x0}Z`;
    }
  }
  return d;
}

/** The role's icon as an inline SVG, `size` CSS px square (18 grid cells with the outline), crisp at any scale. */
export function roleIcon(role: Role, size = 30): string {
  const key = `${role}:${size}`;
  const hit = svgCache.get(key);
  if (hit) return hit;
  const g = ROLE_GRID[role];
  const on = (c: string) => c !== '.' && c !== undefined;
  const filled = (x: number, y: number) => on(g[y]?.[x] ?? '.');
  const outline = runs(g, (c, x, y) => !on(c) && (filled(x + 1, y) || filled(x - 1, y) || filled(x, y + 1) || filled(x, y - 1)));
  let body = `<path fill="${OUTLINE}" d="${outline}"/>`;
  // The button's colour under its light side and shade, then the light (white over it) and the shade (dark over it).
  body += `<path fill="currentColor" d="${runs(g, (c) => c === '#' || c === 'h' || c === 'd')}"/>`;
  const light = runs(g, (c) => c === 'h'), shade = runs(g, (c) => c === 'd');
  if (light) body += `<path fill="#fff" fill-opacity="0.5" d="${light}"/>`;
  if (shade) body += `<path fill="#000" fill-opacity="0.38" d="${shade}"/>`;
  for (const c of ['w', 'g', 'b']) { const p = runs(g, (q) => q === c); if (p) body += `<path fill="${FILLS[c]}" d="${p}"/>`; }
  const svg = `<svg class="role" width="${size}" height="${size}" viewBox="0 0 18 18" shape-rendering="crispEdges" aria-hidden="true">${body}</svg>`;
  svgCache.set(key, svg);
  return svg;
}
