"""The town of Wick's houses, props and people: cut from ArMM1998's hand-drawn "Zelda-like tilesets and sprites" (CC0,
https://opengameart.org/content/zelda-like-tilesets-and-sprites, gfx_3.zip) into client/townsprites.ts.
Usage: python3 tools/kit/townfolkkit.py <gfx dir from the zip>

The art keeps its own daylight colours here; client/townscene.ts lights it (night, then firelight by level). What this adds:
the awning's five stripes in the five trades' cloth, the forge's mouth, the tower's door and window, the Hoard's gate in clay.
Palette entries named in GLOW are light, not paint: the scene draws them at full strength when the building is lit.
"""
import sys
from pathlib import Path
from PIL import Image

SRC = Path(sys.argv[1])
OV, CH, OB = (Image.open(SRC / f'{n}.png').convert('RGBA') for n in ('Overworld', 'character', 'objects'))

def rgb(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
SHADOW = (1, 2, 3, 90)
# Marker colours, replaced by the scene (townscene.ts GLOW).
PANE, PANE2, DOOR, MAW, MAW2 = rgb('#fe0001'), rgb('#fe0002'), rgb('#fe0003'), rgb('#fe0004'), rgb('#fe0005')

def cut(img, x0, y0, x1, y1):
    c = img.crop((x0, y0, x1, y1))
    px = c.load()
    for y in range(c.height):
        for x in range(c.width):
            p = px[x, y]
            if p[3] < 30: px[x, y] = (0, 0, 0, 0)
            elif p[3] < 255: px[x, y] = SHADOW
    return c

def lum(p): return (p[0] * 3 + p[1] * 6 + p[2]) / 10
def each(c, box, fn):
    px = c.load()
    for y in range(max(0, box[1]), min(c.height, box[3])):
        for x in range(max(0, box[0]), min(c.width, box[2])):
            if px[x, y][3] == 255:
                r = fn(x, y, px[x, y])
                if r: px[x, y] = r
def over(c, s, x, y): c.paste(s, (x, y), Image.eval(s.getchannel('A'), lambda a: 255 if a else 0))

S = {}
# The Long Hall: the timber house, whole. Its panes and its open door are light.
hall = cut(OV, 100, 0, 178, 80)
each(hall, (12, 38, 66, 72), lambda x, y, p: (PANE if lum(p) > 204 else PANE2) if lum(p) > 185 else None)
each(hall, (29, 50, 44, 75), lambda x, y, p: DOOR if lum(p) < 45 else None)
S['hall'] = hall

# The Forge: the house seen from behind, with a stone hearth mouth set in its wall.
forge = cut(OV, 179, 0, 255, 80)
maw = cut(OV, 112, 432, 143, 464)
each(maw, (3, 4, 28, 25), lambda x, y, p: (MAW2 if y > 15 else MAW) if lum(p) < 75 else None)
over(forge, maw, 21, 45)
S['forge'] = forge

# The Trade Hall: the market stall, a stripe of awning for each trade's cloth.
stall = cut(OV, 288, 358, 370, 444)
CLOTH = [('#4a74c0', '#2f4f8e'), ('#4f9a7c', '#2f6a55'), ('#93508f', '#633263'), ('#d0982f', '#94671c'), ('#7f9148', '#56632d')]
def dye(x, y, p):
    if p[2] > p[0] + 60:
        k = min(4, max(0, (x - 3) * 5 // 76))
        return rgb(CLOTH[k][0] if p[1] > 135 else CLOTH[k][1])
each(stall, (0, 0, 82, 52), dye)
S['stall'] = stall
S['goods'] = cut(OV, 376, 324, 415, 344)

# The Journal: the round tower under its shingle cap, on the tower's own foot.
tower = Image.new('RGBA', (52, 104))
wall = cut(OV, 0, 336, 52, 452)
over(tower, wall.crop((0, 64, 52, 116)), 0, 52)
over(tower, cut(OV, 48, 355, 96, 432), 0, 0)
door = hall.crop((28, 54, 45, 77))
over(tower, door, 16, 79)
# Only the round window itself: none of the hall's boards round it.
eye = hall.crop((33, 38, 48, 54))
each(eye, (0, 0, 15, 16), lambda x, y, p: (0, 0, 0, 0) if (x - 7) ** 2 + (y - 7.5) ** 2 > 44 else None)
over(tower, eye, 17, 56)
S['tower'] = tower

# The Hoard's gate: the stone gate in the Court's fired clay, its doors gone.
gate = cut(OV, 62, 496, 130, 556)
CLAY = ['#2e1611', '#4f2417', '#7c3b22', '#a95a36', '#cf8253', '#ebb283']
def fire(x, y, p):
    if 22 <= x < 43 and 27 <= y < 45: return MAW
    if 17 <= x < 47 and 17 <= y < 47 and p[0] > p[2] + 14: return MAW2 if y > 38 else MAW
    if 14 <= x < 50 and 19 <= y < 46 and lum(p) > 170 and p[0] > 150 and y < 45 and 20 <= x <= 44: return MAW
    return rgb(CLAY[min(5, int(lum(p) / 256 * 6.4))])
each(gate, (0, 0, 68, 60), fire)
S['gate'] = gate

for n, b in {
    'shed': (208, 84, 242, 132), 'barrel': (528, 4, 545, 28), 'sack': (513, 0, 528, 16),
    'pot': (562, 14, 577, 31), 'flower': (532, 33, 543, 47), 'bush': (80, 256, 112, 288), 'fence': (4, 308, 30, 322),
    'bench': (450, 105, 498, 128), 'stump': (497, 54, 529, 82), 'grave': (564, 83, 580, 110),
}.items(): S[n] = cut(OV, *b)
S['chimney'] = cut(OV, 384, 272, 400, 296)
for k in range(5):
    S[f'flag{k}'] = cut(OV, 54 + 32 * k, 464, 54 + 32 * k + 28, 496)
for k in range(7):
    S[f'fire{k}'] = cut(OB, 64 + 16 * k, 46, 80 + 16 * k, 64)
# People: down, right, up, left; four steps each; then the same with arms up, for carrying.
for d, name in enumerate(('d', 'r', 'u', 'l')):
    for k in range(4):
        S[f'walk_{name}{k}'] = cut(CH, 16 * k, 32 * d + 5, 16 * k + 16, 32 * d + 28)
        S[f'carry_{name}{k}'] = cut(CH, 144 + 16 * k, 32 * d + 5, 160 + 16 * k, 32 * d + 28)
S['paving'] = cut(OV, 208, 240, 240, 272)

pal, raw, idx = [], [], {}
def code(p):
    if p[3] == 0: return '.'
    if p == SHADOW: return '~'
    if p not in idx:
        # Near twins share one entry (the pack has a few dozen), markers never do.
        near = [k for k, q in enumerate(raw) if p[0] != 254 and q[0] != 254 and sum(abs(a - b) for a, b in zip(p, q)) < 38]
        idx[p] = near[0] if near else len(pal)
        if not near: pal.append('#%02x%02x%02x' % p[:3]); raw.append(p)
    k = idx[p] + 48
    return chr(k + (k >= 92))        # no backslash
rows = []
for n, c in S.items():
    b = c.getbbox() if not n.startswith(('walk', 'carry', 'flag', 'fire', 'paving')) else (0, 0, *c.size)
    c = c.crop(b); px = c.load()
    rows.append(f"  {n}: [{c.width}, {c.height}, '" + ''.join(code(px[x, y]) for y in range(c.height) for x in range(c.width)) + "'],")
assert len(pal) < 76, len(pal)
out = ['// Generated by tools/kit/townfolkkit.py from ArMM1998\'s "Zelda-like tilesets and sprites" (CC0,',
       '// https://opengameart.org/content/zelda-like-tilesets-and-sprites). Do not edit by hand: change the tool and run it again.',
       "// A pixel is one character: '.' is clear, '~' is shadow on what lies under it, else the palette entry's number + 48 (one more past '\\\\').",
       f"export const TOWN_COLORS: readonly string[] = ['{chr(39).join([]) or (chr(39)+', '+chr(39)).join(pal)}'];",
       'export type TownSpriteId =\n  | ' + ' | '.join(f"'{n}'" for n in S) + ';',
       'export const TOWN_ART: Record<TownSpriteId, readonly [w: number, h: number, px: string]> = {', *rows, '};', '']
Path('client/townsprites.ts').write_text('\n'.join(out))
print(len(pal), 'colours', len(S), 'sprites', Path('client/townsprites.ts').stat().st_size, 'bytes'); print(pal)
for n in ('hall','tower','gate','forge','stall','walk_d0','bush','bench'): print(n, S[n].getbbox())
