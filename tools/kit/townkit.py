# Town of Wick buildings from Kenney's "Tiny Town" (CC0, https://kenney.nl/assets/tiny-town, mirror
# https://opengameart.org/content/tiny-town; License.txt in the zip: "free to use in personal, educational and
# commercial projects", credit not required but given in docs/art/credits.md). Hand-made pixel art, no AI.
#
# The pack's 16 px tiles are cut and re-joined at the pixel level into the town's four houses (the Long Hall, the
# Trade Hall, the Journal and the Forge), then every colour is mapped into the glaze ramps (tools/kit/glaze.py): slate
# roofs to iron, timber to sand, stone to ash, the outline to ink, window glass to gold when lit and ink when dark.
# Writes client/townkit.ts (a palette and one string per sprite, '.' = clear). The scene keeps its 128x160 grid.
#
# Usage: curl -sLO https://opengameart.org/sites/default/files/kenney_tiny-town.zip && unzip -d tt kenney_tiny-town.zip
#        python3 tools/kit/townkit.py tt/Tilemap/tilemap_packed.png [preview.png]
import sys
from PIL import Image

SRC = Image.open(sys.argv[1]).convert('RGBA')
T = 16


def tile(i):
    r, c = divmod(i, 12)
    return SRC.crop((c * T, r * T, c * T + T, r * T + T))


# Kenney's colours, by role.
OUT, LIGHT, MID, DARK, WOOD, WOOD_D, WOOD_L = '#3f2631', '#c0cbdc', '#8b9bb4', '#5a6988', '#bd6c4a', '#763b36', '#eaa56c'
hx = lambda c: '#%02x%02x%02x' % c[:3]

# Glaze steps (glaze.py RAMPS: ink, ash, sand, gold, iron, ember).
INK0, INK1 = '#140f12', '#241b1f'
ASH = ['#2c2427', '#4a4044', '#6f6467', '#9b8f8c', '#c9bcb2', '#efe5d6']
SAND = ['#2f2522', '#4d3d35', '#74604f', '#9c826a', '#c6a98a', '#e9d2b0']
GOLD = ['#3d2a10', '#6e4c1a', '#a8792c', '#ddb255', '#f6e19a']
IRON = ['#1a1c20', '#2e3238', '#464c55', '#646c76', '#8a929c', '#bcc2c8']
EMBER = ['#5c1010', '#a3221b', '#e0502a', '#ff9440', '#ffd870']


def maps(on):
    d = 0 if on else 1  # a dark building sits one step lower on every ramp
    return {
        'roof': {DARK: IRON[2 - d], MID: IRON[3 - d], LIGHT: IRON[4 - d]},
        'stone': {DARK: ASH[1], MID: ASH[2 - d], LIGHT: ASH[3 - d]},
        'wood': {WOOD_D: SAND[1 - d], WOOD: SAND[2 - d], WOOD_L: SAND[3 - d], '#773833': SAND[1 - d]},
        'glass': {LIGHT: GOLD[4] if on else INK1, MID: GOLD[3] if on else ASH[0]},
        'fire': {LIGHT: EMBER[3] if on else INK1, MID: EMBER[2] if on else ASH[0]},
        'metal': {MID: GOLD[3] if on else IRON[1], LIGHT: GOLD[4] if on else IRON[2], DARK: IRON[2]},
    }


class Canvas:
    """A sprite being built: each pixel holds (kenney colour, role) so the glaze map runs once at the end."""

    def __init__(self, w, h):
        self.w, self.h = w, h
        self.px = [[None] * w for _ in range(h)]

    def paste(self, img, x, y, role, sub=None, glass=None):
        """`sub` = (x0, y0, x1, y1) crop of img; `glass` = rect inside the crop whose light/mid pixels are glass."""
        if sub: img = img.crop(sub)
        for j in range(img.height):
            for i in range(img.width):
                p = img.getpixel((i, j))
                if p[3] == 0 or not (0 <= x + i < self.w and 0 <= y + j < self.h): continue
                c = hx(p)
                r = role
                if c in (WOOD, WOOD_D, WOOD_L, '#773833'): r = 'wood'
                if glass and glass[0] <= i < glass[2] and glass[1] <= j < glass[3] and c in (LIGHT, MID): r = glass[4]
                self.px[y + j][x + i] = (c, r)

    def render(self, on):
        m = maps(on)
        out = []
        for row in self.px:
            line = []
            for v in row:
                if v is None: line.append(None); continue
                c, r = v
                line.append(INK0 if c == OUT else m.get(r, {}).get(c) or m['stone'].get(c) or m['wood'].get(c) or c)
            out.append(line)
        return out


def strip(tiles, w):
    """A row of tiles cut to width w: the left part of the joined row plus the last 8 px (the right edge)."""
    row = Image.new('RGBA', (T * len(tiles), T))
    for k, t in enumerate(tiles): row.paste(tile(t), (k * T, 0))
    out = Image.new('RGBA', (w, T))
    out.paste(row.crop((0, 0, w - 8, T)), (0, 0))
    out.paste(row.crop((row.width - 8, 0, row.width, T)), (w - 8, 0))
    return out


def roof(w, h, red=False):
    """Slate roof w x h: the ridge rows of the top tile, the eave rows of the bottom tile, rows between repeated."""
    a, b = (48, 60) if not red else (52, 64)
    top, bot = strip([a, a + 1, a + 1, a + 1, a + 2], w), strip([b, b + 1, b + 1, b + 1, b + 2], w)
    img = Image.new('RGBA', (w, h))
    img.paste(top.crop((0, 2, w, 10)), (0, 0))
    for y in range(8, h - 8, 6): img.paste(top.crop((0, 9, w, 15)), (0, y))
    img.paste(bot.crop((0, 8, w, 16)), (0, h - 8))
    return img


def wall(w, stone=False):
    a = 76 if stone else 72
    return strip([a, a + 1, a + 1, a + 1, a + 3], w)


WIN = (84, (1, 1, 15, 15), (3, 3, 11, 10))      # window crop and its glass rect inside the crop
WIN_S = (88, (1, 1, 15, 15), (3, 3, 11, 10))
DOOR = (85, (2, 3, 14, 16), (5, 9, 7, 13))     # door crop and its handle rect inside the crop
DOOR_S = (89, (2, 3, 14, 16), (5, 9, 7, 13))


def house(w, rh, stone, parts, gable=None):
    """parts: list of (kind, x) along the wall. gable: x of a chimney gable over the roof's right end."""
    c = Canvas(w, rh + T)
    c.paste(roof(w, rh), 0, 0, 'roof')
    c.paste(wall(w, stone), 0, rh, 'stone' if stone else 'wood')
    for kind, x in parts:
        if kind == 'win': t, sub, g = WIN_S if stone else WIN; c.paste(tile(t), x, rh + 1, 'stone' if stone else 'wood', sub, (*g, 'glass'))
        if kind == 'fire': t, sub, g = WIN; c.paste(tile(t), x, rh + 1, 'wood', sub, (*g, 'fire'))
        if kind == 'door':
            t, sub, hd = DOOR_S if stone else DOOR
            c.paste(tile(t), x, rh + 3, 'stone' if stone else 'wood', sub, (*hd, 'metal'))
            # The gable over the door: Kenney's front gable, its foot on the eave line.
            c.paste(tile(63), x - 2, rh - 15, 'roof', (0, 0, 16, 15))
    if gable is not None:
        # A chimney stack: the vent box off the top of Kenney's gable tile, standing on the roof.
        c.paste(tile(51), gable, 0, 'stone', (2, 2, 14, 10))
    return c


SPRITES = {
    'long': house(48, 20, False, [('win', 2), ('door', 18), ('win', 32)]),
    'trade': house(40, 16, False, [('win', 2), ('door', 15), ('win', 25)]),
    'journal': house(40, 16, True, [('win', 2), ('door', 15), ('win', 25)]),
    'forge': house(48, 16, True, [('win', 2), ('door', 16), ('fire', 30)], gable=4),
}

pal = []
def idx(c):
    if c not in pal: pal.append(c)
    return pal.index(c)

lines = ['// Generated by tools/kit/townkit.py from Kenney "Tiny Town" (CC0, https://kenney.nl/assets/tiny-town), recoloured',
         '// into the glaze ramps. Do not edit by hand: change the tool and run it again.',
         'export interface TownSprite { w: number; h: number; lit: string; dark: string }']
body = []
for name, cv in SPRITES.items():
    enc = {}
    for on in (True, False):
        px = cv.render(on)
        enc[on] = ''.join('.' if v is None else chr(65 + idx(v)) for row in px for v in row)
    body.append(f"  {name}: {{ w: {cv.w}, h: {cv.h}, lit: '{enc[True]}', dark: '{enc[False]}' }},")
assert len(pal) < 58
lines.append(f"export const TOWN_PAL: readonly string[] = {pal!r};".replace("'", "'"))
lines.append('export const TOWN_SPRITES: Record<\'long\' | \'trade\' | \'journal\' | \'forge\', TownSprite> = {')
lines += body + ['};', '']
open('client/townkit.ts', 'w').write('\n'.join(lines))
print('palette', len(pal), {k: (v.w, v.h) for k, v in SPRITES.items()})

if len(sys.argv) > 2:
    S = 6
    sheet = Image.new('RGBA', (sum(v.w + 4 for v in SPRITES.values()) * S, 2 * 40 * S), (20, 15, 18, 255))
    x = 0
    for cv in SPRITES.values():
        for k, on in enumerate((True, False)):
            for j, row in enumerate(cv.render(on)):
                for i, v in enumerate(row):
                    if v: sheet.paste(tuple(int(v[n:n + 2], 16) for n in (1, 3, 5)), ((x + i) * S, (k * 40 + j) * S, (x + i + 1) * S, (k * 40 + j + 1) * S))
        x += cv.w + 4
    sheet.save(sys.argv[2])
