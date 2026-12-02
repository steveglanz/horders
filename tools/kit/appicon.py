# App icon, favicon and Android splash from the game's own sprites (Steve picked this on 02 Dec 2026, "9 A" in the
# icon thread): the Bulwark (CraftPix Free Fantasy Knight, shading softened to the boss's) bracing in front of the Iron
# Uncle (chierit Boss: Minotaur, CC BY 4.0) with his axe raised. Credits: docs/art/credits.md.
# Reads client/hd2d/kitsprites.ts and kitbosses.ts (no packs needed). 128 px pixel-art scene, scaled by whole steps.
# usage: python3 -I tools/kit/appicon.py   (run from the repo root; rewrites every file listed in OUT below)
import base64, glob, io, json, math, re
from PIL import Image, ImageDraw

CH = '0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_abcdefghijklmnopqrstuvwxyz'
BG_PAGE = (18, 11, 10)  # the game's --bg (#120b0a), so the splash hands over to the page with no flash
GLOW = [(14, 7, 6), (28, 12, 9), (46, 19, 11), (70, 28, 14), (96, 40, 18)]
OL = (10, 6, 5, 255)


def load(path):
    out = {}
    for line in open(path):
        m = re.match(r'export const (\w+)(?::\s*\w+)?\s*=\s*(\{.*\});?\s*$', line)
        if m: out[m.group(1)] = json.loads(m.group(2))
    return out


def frame(s, key):
    """Decodes one kit frame (same RLE as client/hd2d/kit.ts frameOf)."""
    px, w, h, n = s['frames'][key], s['w'], s['h'], len(CH)
    im = Image.new('RGBA', (w, h)); d = im.load()
    pal = [tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) for c in s['pal']]
    i = j = 0
    while j < len(px):
        if px[j] == '~': i += CH.index(px[j + 1]) * n + CH.index(px[j + 2]); j += 3; continue
        d[i % w, i // w] = pal[CH.index(px[j]) * n + CH.index(px[j + 1])] + (255,); i += 1; j += 2
    u = s.get('up', 1)
    return im.resize((w * u, h * u), Image.NEAREST) if u > 1 else im


def crop(im): return im.crop(im.getbbox())


def outlined(im):
    w, h = im.size; o = Image.new('RGBA', (w + 2, h + 2)); o.alpha_composite(im, (1, 1)); a = o.load(); add = []
    for y in range(h + 2):
        for x in range(w + 2):
            if a[x, y][3] == 0 and any(0 <= x + dx < w + 2 and 0 <= y + dy < h + 2 and a[x + dx, y + dy][3]
                                       for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                add.append((x, y))
    for p in add: a[p] = OL
    return o


# The knight's own palette mapped onto the boss's: navy lines instead of black, softer value steps, leather browns.
REPAINT = {(64, 52, 23): (70, 45, 32), (86, 70, 31): (113, 78, 57), (113, 91, 41): (154, 106, 78), (146, 117, 53): (221, 153, 112),
           (154, 124, 56): (221, 153, 112), (211, 151, 65): (255, 236, 208),
           (0, 0, 0): (40, 52, 67), (5, 4, 3): (40, 52, 67), (14, 12, 12): (40, 52, 67), (12, 12, 12): (40, 52, 67),
           (33, 24, 27): (52, 50, 60), (45, 27, 30): (60, 50, 52), (50, 50, 50): (55, 72, 92), (89, 87, 87): (82, 106, 111),
           (128, 123, 122): (150, 165, 160), (166, 158, 154): (150, 165, 160), (203, 198, 193): (212, 217, 213),
           (38, 50, 66): (55, 72, 92), (64, 83, 107): (75, 98, 126), (89, 118, 156): (110, 130, 155), (135, 169, 213): (161, 174, 191),
           (152, 189, 237): (194, 210, 230), (220, 234, 238): (230, 236, 240), (223, 224, 232): (230, 236, 240)}


def repaint(im):
    im = im.copy(); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a and (r, g, b) in REPAINT: px[x, y] = REPAINT[(r, g, b)] + (a,)
    return im


def background(N=128, cx=60, cy=58, k=2.2, floor=True):
    """Dark field with a stepped, dithered ember glow, and a darker floor band."""
    im = Image.new('RGBA', (N, N)); d = im.load()
    rs = [r * k for r in (31, 25, 19, 13)]
    for y in range(N):
        for x in range(N):
            dd = math.hypot(x + .5 - cx, y + .5 - cy); chk = (x + y) % 2 == 0; c = GLOW[0]
            for r, col in zip(rs, GLOW[1:]):
                if dd < r + 1.5 and (dd < r or chk): c = col
            if floor and y >= 114: c = tuple(v * 7 // 10 for v in c)
            d[x, y] = c + (255,)
    return im


def shadow(c, cx, cy, rx, ry):
    d = c.load()
    for y in range(c.height):
        for x in range(c.width):
            if ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1:
                r, g, b, a = d[x, y]
                if a: d[x, y] = (r * 45 // 100, g * 45 // 100, b * 45 // 100, a)


def figures():
    """The two figures and their shadows on a transparent 128 px layer."""
    H = load('client/hd2d/kitsprites.ts'); B = load('client/hd2d/kitbosses.ts')
    boss = crop(frame(B['UNCLE_KIT'], 'wind'))
    knight = crop(frame(H['BW_KIT'], 'atk1')); knight = repaint(crop(knight.crop((0, 0, 48, knight.height))))
    bx, by, kx, ky = 128 - boss.width + 2, 4, 0, 57
    return boss, (bx, by), knight, (kx, ky)


def scene():
    c = background()
    boss, (bx, by), knight, (kx, ky) = figures()
    shadow(c, bx + boss.width * 0.5, by + boss.height - 1, boss.width * 0.45, 4)
    shadow(c, kx + knight.width * 0.5, ky + knight.height - 1, knight.width * 0.45, 3)
    c.alpha_composite(outlined(boss), (bx, by)); c.alpha_composite(outlined(knight), (kx, ky))
    return c.convert('RGB')


def fig_layer():
    """Figures only, transparent, for the Android adaptive foreground."""
    c = Image.new('RGBA', (128, 128))
    boss, (bx, by), knight, (kx, ky) = figures()
    c.alpha_composite(outlined(boss), (bx, by)); c.alpha_composite(outlined(knight), (kx, ky))
    return c


def up(im, s): return im.resize((s, s), Image.NEAREST if s % im.width == 0 else Image.LANCZOS)


def main():
    sc = scene()
    big = up(sc, 1024)
    big.save('assets/icon-only.png')
    # Android adaptive: launchers crop the layer to a circle or squircle, so the figures sit inside the safe zone
    # (shrunk to 0.84, centred) over the glow background.
    bgl = background(floor=False).convert('RGB'); up(bgl, 1024).save('assets/icon-background.jpg', quality=95)
    fg = Image.new('RGBA', (1024, 1024)); f = fig_layer().resize((860, 860), Image.NEAREST); fg.alpha_composite(f, (82, 70))
    fg.save('assets/icon-foreground.png')
    adapt = Image.open('assets/icon-background.jpg').convert('RGBA'); adapt.alpha_composite(fg)
    # splash: the scene on the page colour
    sp = Image.new('RGB', (2732, 2732), BG_PAGE); sp.paste(up(sc, 1024), (854, 854)); sp.save('assets/splash.jpg', quality=92)
    # web: iPhone Home Screen icon (180, no alpha) and favicon (64 px PNG inlined in index.html)
    up(sc, 180).save('client/public/apple-touch-icon.png')
    fav = io.BytesIO(); sc.resize((64, 64), Image.LANCZOS).save(fav, 'PNG', optimize=True)
    uri = 'data:image/png;base64,' + base64.b64encode(fav.getvalue()).decode()
    html = open('client/index.html').read()
    html, n = re.subn(r'<!-- App icon[^\n]*-->\n<link rel="icon"[^\n]*/>',
                      '<!-- App icon (tools/kit/appicon.py), inlined because the build is one file. -->\n'
                      f'<link rel="icon" type="image/png" href="{uri}" />', html)
    assert n == 1, 'favicon link not found'
    open('client/index.html', 'w').write(html)
    # store listing icons
    for s in (1024, 512, 192, 180, 48, 32): up(sc, s).save(f'docs/store/icons/icon-{s}.png')
    # iOS app icon (1024, no alpha)
    big.save('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
    # Android legacy, round and adaptive layers, every density
    for d in glob.glob('android/app/src/main/res/mipmap-*dpi'):
        s = Image.open(f'{d}/ic_launcher.png').size[0]
        sq = up(sc, s).convert('RGBA'); m = Image.new('L', (s * 4, s * 4), 0)
        ImageDraw.Draw(m).rounded_rectangle([0, 0, s * 4 - 1, s * 4 - 1], radius=s * 4 * 0.18, fill=255); sq.putalpha(m.resize((s, s), Image.LANCZOS))
        sq.save(f'{d}/ic_launcher.png')
        rd = adapt.resize((s, s), Image.LANCZOS); m = Image.new('L', (s * 4, s * 4), 0)
        ImageDraw.Draw(m).ellipse([0, 0, s * 4 - 1, s * 4 - 1], fill=255); rd.putalpha(m.resize((s, s), Image.LANCZOS))
        rd.save(f'{d}/ic_launcher_round.png')
        Image.open('assets/icon-background.jpg').convert('RGB').resize((s, s), Image.LANCZOS).save(f'{d}/ic_launcher_background.png')
        fg.resize((s, s), Image.LANCZOS).save(f'{d}/ic_launcher_foreground.png')
    # Android splash: the scene centred on the page colour, a third of the short side, whole-pixel steps where possible
    for f in glob.glob('android/app/src/main/res/drawable*/splash.png'):
        w, h = Image.open(f).size; s = max(128, (min(w, h) * 4 // 10) // 128 * 128) if min(w, h) >= 320 else min(w, h) * 4 // 10
        im = Image.new('RGB', (w, h), BG_PAGE); im.paste(up(sc, s), ((w - s) // 2, (h - s) // 2)); im.save(f)
    print('done')


if __name__ == '__main__':
    main()
