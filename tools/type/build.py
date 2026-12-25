"""Builds the game's own two pixel typefaces from the letters drawn in wicktext.txt and wicksign.txt.
Usage: pip install fonttools brotli && python3 tools/type/build.py [preview.png]

Each letter is drawn by hand, one character a pixel: # is ink. A block is a line of letters, then their rows. Rows run from
the top of a capital (7 pixels tall, 9 in Wick Sign) down through the descender. wicktext-bold.txt has the letters a wider
stroke would clog. To change a letter, edit its pixels and run this.

One em of Wick Text is 12 of its pixels (16 of Wick Sign's), so 12, 18 and 24 px text lands on whole or half screen pixels. "Wick Body" is Wick Text
on a 10 px em: the same letters at the size a system font draws them, for the screens whose sizes were set for one.
"""
import re, sys, pathlib
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

HERE = pathlib.Path(__file__).parent
OUT = HERE.parent.parent / 'client/fonts'
U = 100  # font units a pixel

def read(name, cap):
    glyphs = {}
    for block in re.split(r'\n\s*\n', (HERE / name).read_text().strip('\n')):
        lines = block.split('\n')
        chars = lines[0].split(' ')
        rows = [l.split(' ') for l in lines[1:]]
        for k, ch in enumerate(chars):
            col = [r[k] for r in rows]
            assert len(set(map(len, col))) == 1, (name, ch, col)
            assert len(rows) >= cap, (name, ch)
            glyphs[ch] = col
        assert all(len(r) == len(chars) for r in rows), (name, chars, [len(r) for r in rows])
    return glyphs

def bold(col):
    """The text face's bold: every stroke one pixel wider to the right."""
    return [''.join('#' if '#' in ('.' + r + '.')[i:i + 2] else '.' for i in range(len(r) + 1)) for r in col]

# The text face's b, h, k and l carry a one pixel flag on the left. After a letter with nothing at the top right it hangs
# into the gap, or the word falls apart ("tou gher"). Not after a v: in "iLvl" the l's flag closed the v up.
KERN = 'feature kern { pos [%s] [%s] -%d; } kern;' % (
    ' '.join(f'u{ord(c):04X}' for c in 'acegimnopqrstuwxyz'), ' '.join(f'u{ord(c):04X}' for c in 'bhkl'), U)

def runs(col):
    """Rectangles, tall ones first: equal runs in neighbouring rows join, so no hairline shows between them."""
    live, out = {}, []
    for y, r in enumerate(col + ['']):
        now = {(m.start(), m.end()) for m in re.finditer('#+', r)}
        for k in [k for k in live if k not in now]: out.append((k[0], live.pop(k), k[1], y))
        for k in now: live.setdefault(k, y)
    return out

def make(family, glyphs, cap, em, file, space, style='Regular', kern=False):
    order, cmap, tt, adv = ['.notdef', 'space', 'nbsp'], {32: 'space', 160: 'nbsp'}, {}, {}
    def add(name, col, width):
        pen = TTGlyphPen(None)
        for x0, y0, x1, y1 in runs(col):
            a, b, l, r = (cap - y0) * U, (cap - y1) * U, x0 * U, x1 * U
            pen.moveTo((l, b)); pen.lineTo((l, a)); pen.lineTo((r, a)); pen.lineTo((r, b)); pen.closePath()
        tt[name] = pen.glyph(); adv[name] = (width * U, 0)
    add('.notdef', ['####', '#..#', '#..#', '#..#', '####'], 5)
    for n in ('space', 'nbsp'): add(n, [], space)
    for ch, col in glyphs.items():
        n = f'u{ord(ch):04X}'
        order.append(n); cmap[ord(ch)] = n
        add(n, col, len(col[0]) + 1)
        # Left side bearing is each letter's own blank columns.
        lsb = min((r.index('#') for r in col if '#' in r), default=0)
        adv[n] = (adv[n][0], lsb * U)
    fb = FontBuilder(em * U, isTTF=True)
    fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(tt)
    fb.setupHorizontalMetrics(adv)
    asc, desc = round(em * U * .8), round(em * U * .24)
    fb.setupHorizontalHeader(ascent=asc, descent=-desc)
    fb.setupNameTable({'familyName': family, 'styleName': style, 'copyright': 'Drawn for Horders'})
    fb.setupOS2(sTypoAscender=asc, sTypoDescender=-desc, usWinAscent=asc, usWinDescent=desc, sCapHeight=cap * U,
                usWeightClass=700 if style == 'Bold' else 400)
    fb.setupPost()
    if kern: fb.addOpenTypeFeatures(KERN)
    fb.font.flavor = 'woff2'
    fb.save(OUT / file)

text, sign = read('wicktext.txt', 7), read('wicksign.txt', 9)
fat = {**{c: bold(g) for c, g in text.items()}, **read('wicktext-bold.txt', 7)}
make('Wick Text', text, 7, 12, 'wicktext.woff2', 3, kern=True)
make('Wick Body', text, 7, 10, 'wickbody.woff2', 3, kern=True)
make('Wick Body', fat, 7, 10, 'wickbody-bold.woff2', 3, 'Bold', kern=True)
# Names and titles. Two ems for the same letters, as above: Wick Sign for the screens redrawn since 20 Dec, Wick Head for the older ones.
make('Wick Sign', sign, 9, 16, 'wicksign.woff2', 4)
make('Wick Head', sign, 9, 13, 'wickhead.woff2', 4)

if len(sys.argv) > 1:
    from PIL import Image, ImageDraw
    img = Image.new('RGB', (420, 330), '#241b1f'); d = ImageDraw.Draw(img)
    def write(g, s, x, y, c, sp):
        for ch in s:
            if ch == ' ': x += sp; continue
            col = g[ch]
            for j, r in enumerate(col):
                for i, p in enumerate(r):
                    if p == '#': d.point((x + i, y + j), c)
            x += len(col[0]) + 1
    y = 6
    for s in ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz 0123456789', 'Trade Hall  Long Hall  Forge  Notice Board  Journal', 'Hearth  Kiln Depths  Drowned Foundry  Glarewell', 'Victory  You fell  DELVE  Delve again  Back to town', 'Catch two Sparks  Ring of Ash  Kindled Ground  Twin Cinders', 'Quenched Voidjaw Maxed! (what?) +102 · 4/5 45% & 1:07']:
        write(sign, s, 6, y, '#f6e19a', 4); y += 16
    y += 4
    for g, c in ((text, '#efe5d6'), (fat, '#efe5d6')):
        for s in ['ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789', 'Wick lit up while you were below. Tap a name to go in. The bar below picks', 'where you delve. Your basic attack fires one more shot. Rank 1 of 3 · take', 'Higher tier: tougher foes, more loot. +102 embers, 45% (2/4) & "Quick jaw" 0:07', 'Upgrade gear  Classes & talents  Play with friends  Daily runs  Not open yet', 'Sparks are power-ups for this delve. Pick two. Hold a card to read more.']:
            write(g, s, 6, y, c, 3); y += 13
        y += 6
    img.resize((1680, 1320), 0).save(sys.argv[1])
