# Builds client/hd2d/ashventsdrawn.ts: the Ashvents' last four foes, drawn by hand in code (teams/visuals.md item 26,
# part 2). No free sprite fitted Chimney Pot, Fire Screen, Firebox or Split Pot (searches listed in
# docs/art/ashvents-clay/README.md), so these are pixel art drawn here on the same terms as the kit's Kiln foes: the
# glaze palette (tools/kit/glaze.py: clay body, iron trim, ember only for fire, eyes and danger), light from the top
# left, a glaze sheen on the lit edge, ember cracks, a 1 px ink outline, facing right, and full frame sets (walk 0-7,
# idle0-3, wind0.., atk0.., hit0-1, plus the one-frame `wind`/`atk` older code reads). The 3D view then glazes them
# sulphur like the rest of the Ashvents (REGLAZE `pix` in client/reglaze.ts).
# usage: python3 -I tools/kit/ashventsdrawn.py client/hd2d/ashventsdrawn.ts <contact-sheet.png> [<big-sheet.png>]
# Needs no packs. build() (palette + run-length encoding, feet on a shared baseline) comes from tools/kit/kitsprites.py.
import sys, os, json, math, random
_here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, _here)
_src = open(os.path.join(_here, 'kitsprites.py')).read()
_argv = sys.argv; sys.argv = [_argv[0], '', '', '']  # kitsprites.py's top reads its packs dir from argv[1]; unused here
exec(_src[:_src.index('\nsets = []')])
sys.argv = _argv
from glaze import RG, INK
from PIL import Image

CLAY, EMBER, IRON, ASH, SAND = RG['clay'], RG['ember'], RG['iron'], RG['ash'], RG['sand']
INK2 = RG['ink'][1]
LIGHT = (-0.55, -0.68, 0.48)
_ln = math.sqrt(sum(v * v for v in LIGHT)); LIGHT = tuple(v / _ln for v in LIGHT)
BAYER = [[0.0, 0.5], [0.75, 0.25]]
DITHER = 0.45  # how much of each step's width is dithered (the Kiln kit art is mostly flat bands)


class Pix:
    """A frame being drawn: RGBA pixels, plus which pixels glow (fire, eyes) so later passes leave them alone."""

    def __init__(self, w, h):
        self.w, self.h = w, h
        self.im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); self.p = self.im.load(); self.hot = set()

    def px(self, x, y, c, hot=False):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < self.w and 0 <= y < self.h:
            self.p[x, y] = tuple(c[:3]) + (255,)
            if hot: self.hot.add((x, y))
            else: self.hot.discard((x, y))

    def get(self, x, y):
        return self.p[x, y] if 0 <= x < self.w and 0 <= y < self.h else (0, 0, 0, 0)

    def on(self, x, y):
        return self.get(x, y)[3] > 0

    def rect(self, x, y, w, h, c, hot=False):
        for yy in range(int(y), int(y + h)):
            for xx in range(int(x), int(x + w)): self.px(xx, yy, c, hot)

    def line(self, x0, y0, x1, y1, c, hot=False):
        n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        for i in range(n + 1):
            t = i / max(1, n); self.px(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, c, hot)


def shade(ramp, nx, ny, nz, x, y, lift=0.0):
    """The ramp colour for a surface normal, light from the top left, ordered dither between steps."""
    d = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]
    i = 0.18 + 0.82 * max(0.0, d) + lift
    v = i * (len(ramp) - 1) + (BAYER[y % 2][x % 2] - 0.375) * DITHER + 0.3
    return ramp[max(0, min(len(ramp) - 1, int(v)))]


def ball(P, cx, cy, rx, ry, ramp, lift=0.0, hot=False):
    for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
        for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
            dx, dy = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry; d2 = dx * dx + dy * dy
            if d2 > 1: continue
            P.px(x, y, shade(ramp, dx, dy, math.sqrt(1 - d2), x, y, lift), hot)


def column(P, cx, y0, y1, half, ramp, lift=0.0, dy=0.0):
    """A turned clay body (pot, chimney): each row's half-width from half(y); rounded across, a touch darker low down."""
    for y in range(int(y0), int(y1) + 1):
        hw = half(y)
        if hw <= 0: continue
        for x in range(int(math.floor(cx - hw)), int(math.ceil(cx + hw))):
            nx = max(-0.97, min(0.97, (x + 0.5 - cx) / hw))
            P.px(x, y, shade(ramp, nx, dy, math.sqrt(1 - nx * nx), x, y, lift - 0.12 * (y - y0) / max(1, y1 - y0)))


def hot(P, x, y, k=3):
    P.px(x, y, EMBER[k], True)


def ember_ball(P, cx, cy, r):
    for y in range(int(cy - r) - 1, int(cy + r) + 2):
        for x in range(int(cx - r) - 1, int(cx + r) + 2):
            d = math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r
            if d <= 1: hot(P, x, y, 4 if d < 0.45 else 3 if d < 0.8 else 2)


def puff(P, cx, cy, r, k=3):
    """A ball of smoke: pale ash, lit from the top left."""
    ball(P, cx, cy, r, r * 0.85, ASH[1:k + 3], 0.05)


def crack(P, pts, k=3):
    """A glowing crack along pts, only where the body is (never on air or the outline)."""
    for i, (x, y) in enumerate(pts):
        if P.on(x, y) and P.on(x - 1, y) and P.on(x + 1, y) and P.on(x, y - 1) and P.on(x, y + 1):
            hot(P, x, y, 4 if i % 3 == 1 else k)


def shear(P, x0, k):
    """Leans the frame: column x is moved up by k * (x - x0) pixels (a rear-up or a lunge without uneven pixels)."""
    out = Pix(P.w, P.h)
    for x in range(P.w):
        s = int(round(k * (x - x0)))
        for y in range(P.h):
            c = P.get(x, y)
            if c[3]: out.px(x, y - s, c, (x, y) in P.hot)
    return out


def finish(P):
    """A glaze sheen on the lit (upper-left) edge, then the 1 px ink outline round everything (cf. kitkiln.clay_glaze)."""
    on = P.on
    sheen = [(x, y) for y in range(P.h) for x in range(P.w)
             if on(x, y) and (x, y) not in P.hot and not on(x - 1, y - 1) and on(x + 1, y + 1)]
    for x, y in sheen:
        c = P.get(x, y)[:3]
        for ramp in (CLAY, IRON, ASH, SAND):
            if c in ramp: P.px(x, y, ramp[min(len(ramp) - 1, ramp.index(c) + 2)]); break
    im = P.im.crop((-1, -1, P.w + 1, P.h + 1)); w, h = im.size; p = im.load()
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0)); q = out.load()
    for y in range(h):
        for x in range(w):
            if p[x, y][3]: continue
            if any(0 <= x + dx < w and 0 <= y + dy < h and p[x + dx, y + dy][3] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                q[x, y] = INK + (255,)
    out.alpha_composite(im)
    return out


def frames(W, H, draw, poses):
    return {k: finish(draw(Pix(W, H), **o)) for k, o in poses.items()}


# ---------------------------------------------------------------------------------------------------------------------
# Chimney Pot (fights as the Kiln's Spout: lobs embers). A tall terracotta chimney pot come alive: a crown of four
# battlements round a sooty mouth with fire deep inside, two raised bands, slit ember eyes and a cracked grin under the
# top band, soot run down its front, shuffling on three stubby feet. It squats to build heat and spits a coal out of
# its top.
def chimney_pot(P, by=0, squash=0, feet=(0, 0, 0), glow=1, eyes=1, lob=None, smoke=None, lean=0, hurt=False):
    cx, base = 20, 50
    top = 10 + by + squash
    # The three feet: stubby clay pads, the back one in shadow.
    for i, (fx, t) in enumerate(((14, -0.25), (20, 0.0), (26, 0.0))):
        lift = feet[i]
        ball(P, fx + (1 if i == 2 else 0), base - 2 - lift, 3.2, 2.4, CLAY, t)
    # The pot: wide at the foot, nipped at the waist, flaring to the crown.
    def half(y):
        t = (y - top) / max(1, base - 3 - top)
        if t < 0.1: return 7.6 - t * 10 + squash * 0.3
        w = 6.2 + 3.0 * (t - 0.35) ** 2 * 4 if t > 0.35 else 6.2 + (0.35 - t) * 6.5
        return w + squash * 0.35
    column(P, cx + lean, top, base - 3, half, CLAY)
    # Two raised bands: a lip of lighter clay over a shadow line.
    for yb in (top + 7, base - 12 + squash // 2):
        hw = half(yb) + 0.8
        for x in range(int(cx + lean - hw), int(cx + lean + hw) + 1):
            nx = max(-0.95, min(0.95, (x + 0.5 - cx - lean) / hw))
            P.px(x, yb, shade(CLAY, nx, -0.6, math.sqrt(1 - nx * nx), x, yb, 0.25))
            P.px(x, yb + 1, shade(CLAY, nx, 0.5, math.sqrt(1 - nx * nx), x, yb + 1, -0.15))
    # The rolled lip: a thick ring of clay round the mouth, lit on top, a shadow under it.
    lw = 9.2 + squash * 0.3
    for y in range(top - 3, top + 1):
        for x in range(int(math.floor(cx + lean - lw)), int(math.ceil(cx + lean + lw))):
            nx = max(-0.97, min(0.97, (x + 0.5 - cx - lean) / lw)); ny = (y - (top - 1.5)) / 2.2
            P.px(x, y, shade(CLAY, nx, ny, math.sqrt(max(0.05, 1 - nx * nx)), x, y, 0.2))
    for x in range(int(cx + lean - lw) + 1, int(cx + lean + lw)): P.px(x, top + 1, CLAY[0])
    # The mouth: an ellipse of soot on top of the lip, the fire down in its throat (brighter as it builds to a spit).
    for x in range(-6, 7):
        for y in (top - 3, top - 2):
            if y == top - 3 and abs(x) > 4: continue
            fire = glow and abs(x) <= 2 + glow // 2 and y == top - 2
            P.px(cx + lean + x, y, EMBER[min(4, glow + 1 - (abs(x) > 2))] if fire else (INK if abs(x) < 5 else INK2), fire)
    if glow > 1:
        for x in (-2, 0, 1): hot(P, cx + lean + x, top - 4, 4 if x == 0 else 3)
    # Soot run from the crown down its front and back (iron-dark streaks of three lengths).
    for x, n in ((cx + lean + 6, 6), (cx + lean - 6, 5), (cx + lean - 3, 3)):
        for y in range(top + 2, top + 2 + n):
            if P.on(x, y): P.px(x, y, IRON[1] if y < top + 2 + n // 2 else CLAY[1])
    # The face under the top band, toward the front (it faces right): a heavy brow, slit eyes, a cracked grin.
    ey = top + 11
    for x in range(20, 30): P.px(x + lean, ey - 2, CLAY[1])  # the brow's shadow
    for (x0, k) in ((21, 3), (26, 4)):
        for dx in range(3):
            if hurt: P.px(x0 + dx + lean, ey, INK)
            else:
                hot(P, x0 + dx + lean, ey, min(4, k + eyes - 1 - (dx == 0)))
                if dx == 1: hot(P, x0 + dx + lean, ey - 1, min(4, k + eyes - 2))
    gy = ey + 5
    for i, x in enumerate(range(20, 30)):
        y = gy + (1 if i % 3 == 1 else 0) - (1 if i in (0, 9) else 0)
        P.px(x + lean, y, EMBER[2 + glow // 2] if glow else INK, glow > 0)
        if glow and i % 3 == 2: P.px(x + lean, y - 1, SAND[5])  # a tooth of biscuit clay
    # Cracks with fire behind them.
    crack(P, [(14 + lean, 26 + by), (15 + lean, 27 + by), (15 + lean, 28 + by), (14 + lean, 29 + by), (15 + lean, 30 + by)], 2 + (glow > 1))
    crack(P, [(24 + lean, 36 + by), (25 + lean, 37 + by), (24 + lean, 38 + by)], 2 + (glow > 1))
    # Smoke over the crown, and the coal it lobs.
    if smoke: [puff(P, x, y, r) for x, y, r in smoke]
    if lob:
        x, y, r = lob; ember_ball(P, x, y, r)
        for i in range(1, 4): hot(P, x - i * 1.6, y + i * 1.4, 2 if i > 1 else 3)
    return P


CP = (40, 54)
_cp_walk = [dict(by=b, feet=f, smoke=[(17 + d, 4 - b, 2.2)]) for b, f, d in
            ((0, (0, 1, 0), 0), (1, (0, 0, 0), 0), (0, (1, 0, 0), -1), (-1, (2, 0, 0), -1),
             (0, (0, 0, 1), -1), (1, (0, 0, 0), 0), (0, (0, 0, 2), 0), (-1, (0, 1, 1), 0))]
_cp_idle = [dict(by=b, glow=g, smoke=[(17 + d, 4 - b, 2 + d * 0.3)]) for b, g, d in ((0, 1, 0), (0, 1, 1), (1, 2, 1), (0, 1, 0))]
CHIMNEY = {**{str(i): o for i, o in enumerate(_cp_walk)}, **{'idle%d' % i: o for i, o in enumerate(_cp_idle)},
           'wind0': dict(by=1, squash=1, glow=2, eyes=2, feet=(0, 0, 0)),
           'wind1': dict(by=2, squash=2, glow=3, eyes=2),
           'wind2': dict(by=3, squash=3, glow=3, eyes=2, lean=-1),
           'atk0': dict(by=-3, squash=-1, glow=3, eyes=2, lob=(21, 1, 3.2), smoke=[(14, 4, 2.6)]),
           'atk1': dict(by=-1, glow=2, eyes=1, lob=(29, -2, 2.6), smoke=[(15, 3, 3.2), (21, 2, 2.4)]),
           'atk2': dict(by=0, glow=1, smoke=[(16, 1, 3.6), (22, 0, 2.8)]),
           'hit0': dict(by=0, lean=-2, glow=0, hurt=True), 'hit1': dict(by=1, lean=-1, glow=1, hurt=True)}
CHIMNEY['wind'] = CHIMNEY['wind2']; CHIMNEY['atk'] = CHIMNEY['atk0']


# ---------------------------------------------------------------------------------------------------------------------
# Fire Screen (fights as the Foundry's Glass Warden: Mirror Ward). A hearth's folding fire screen got up on its own: three
# fired-clay panels in iron frames, the middle one pierced in a sunburst with the fire behind it showing through, a clay
# mask on its arched crest, iron claw feet. It waddles side to side; for Mirror Ward it throws its wings open and the
# sunburst blazes.
def fire_screen(P, by=0, spread=0, tilt=0, glow=1, lift=(0, 0), eyes=1, ward=0, hurt=False):
    cx, base = 26, 60
    mw = 9  # half-width of the middle panel
    top = 14 + by  # the middle panel's shoulders (its arch rises 4 above, the finial above that)

    def arch(x, x0, x1, y, rise):
        """The arched top edge of a panel at column x: `rise` pixels higher at its middle than at its sides."""
        t = (x + 0.5 - (x0 + x1 + 1) / 2) / ((x1 - x0 + 1) / 2)
        return y - int(round(rise * math.sqrt(max(0, 1 - t * t))))

    def panel(x0, x1, y0, y1, rise, side, t, rails=True):
        """An iron frame round a clay panel; side shades it as turned away (-1 far, 1 near, 0 flat on)."""
        for x in range(x0, x1 + 1):
            ya = arch(x, x0, x1, y0, rise)
            for y in range(ya, y1 + 1):
                nx = (x + 0.5 - (x0 + x1 + 1) / 2) / ((x1 - x0 + 1) / 2)
                if x in (x0, x1) or y in (ya, ya + 1, y1) or (rails and y == y1 - 6):
                    P.px(x, y, shade(IRON, nx * 0.5 + side * 0.3, -0.7 if y <= ya + 1 else 0.25, 0.7, x, y, t))
                else:
                    c = shade(CLAY, nx * 0.45 + side * 0.55, -0.05, 0.8, x, y, t)
                    P.px(x, y, c)

    def foot(fx, y, l):
        P.rect(fx, y + 1 - l, 3, 2, IRON[2]); P.px(fx + 2, y + 3 - l, IRON[3]); P.px(fx, y + 3 - l, IRON[1])

    def wing(side, up):
        w = 8 + spread * 2
        x0 = cx - mw - w - 1 if side < 0 else cx + mw + 2
        y0, y1 = top + 8 + up, base - 4 - up
        panel(x0, x0 + w - 1, y0, y1, 2, side * (1 - spread / 3), -0.3 if side < 0 else 0.0)
        for i in range(3):  # a pierced row of three small flames in each wing
            x = x0 + 2 + i * (w - 4) // 2; y = y0 + 6
            if glow: hot(P, x, y, min(4, glow + 1)); hot(P, x, y + 1, max(1, glow))
            else: P.px(x, y, INK); P.px(x, y + 1, INK)
        foot(x0 + (1 if side < 0 else w - 4), y1, 0)
        # the hinge pins between wing and middle panel
        hx = x0 + w if side < 0 else x0 - 1
        for y in range(y0 + 3, y1 - 2, 7): P.px(hx, y, IRON[4]); P.px(hx, y + 1, IRON[1])

    wing(-1, lift[0])
    # The middle panel, flat on, arched, with a brass-dark finial knob on top.
    y0, y1 = top, base - 4
    panel(cx - mw, cx + mw, y0, y1, 4, 0, 0.08)
    ball(P, cx + 0.5, y0 - 5.5, 1.8, 1.6, IRON, 0.3)
    # The mask: a round clay face set into the arch, a heavy brow, ember eyes, a slot mouth.
    my = y0 + 3
    ball(P, cx + 0.5, my + 1, 6.0, 5.0, [IRON[0]] * 2, 0)  # the mask's dark setting
    ball(P, cx + 0.5, my + 1, 5.0, 4.2, CLAY, 0.35)
    for x in range(cx - 4, cx + 6): P.px(x, my - 1, CLAY[1])
    for ex in (cx - 2, cx + 2):
        for dx in (0, 1):
            if hurt: P.px(ex + dx, my + 1, INK)
            else: hot(P, ex + dx, my, min(4, 3 + eyes)); hot(P, ex + dx, my + 1, min(4, 3 + (eyes > 1)))
    for x in range(cx - 1, cx + 3): P.px(x, my + 4, EMBER[2] if glow else INK2, glow > 0)
    # The sunburst under it: eight rays pierced through the clay from a hub, the fire behind showing through.
    hx, hy = cx + 0.5, y0 + 19
    for a in range(8):
        ang = a * math.pi / 4 + math.pi / 8
        for r in range(4, 9):
            x, y = hx + math.cos(ang) * r, hy + math.sin(ang) * r * 1.15
            k = min(4, max(1, glow + (1 if r < 6 else 0)))
            P.px(x, y, EMBER[k] if glow else INK, glow > 0)
            if r < 7: P.px(x + (1 if math.cos(ang) > 0 else -1) * 0, y + 0, EMBER[k] if glow else INK, glow > 0)
    ball(P, hx, hy, 2.6, 2.6, CLAY, 0.3)
    P.px(hx, hy, EMBER[min(4, glow + 2)] if glow else INK2, glow > 0)
    # The kick plate: a row of pierced slots.
    for x in range(cx - mw + 2, cx + mw - 1, 3):
        P.px(x, y1 - 3, EMBER[1 + min(2, glow)] if glow else INK, glow > 0); P.px(x, y1 - 2, INK2)
    foot(cx - mw + 1, y1, lift[0]); foot(cx + mw - 3, y1, lift[1])
    wing(1, lift[1])
    # Mirror Ward: the ward's edge as a ring of glints round the screen.
    if ward:
        for a in range(0, 360, 20 if ward > 1 else 30):
            r = math.radians(a + ward * 7)
            x, y = cx + math.cos(r) * (mw + 11 + spread * 2), y0 + 18 + math.sin(r) * 24
            if 0 < y < base - 2: P.px(x, y, SAND[5] if a % 40 else EMBER[4], a % 40 == 0)
    if tilt:
        P2 = shear(P, cx, tilt * 0.06); P.im, P.p, P.hot = P2.im, P2.p, P2.hot
    return P


FS = (56, 66)
_fs_walk = [dict(by=b, lift=l, tilt=t) for b, l, t in
            ((0, (0, 0), 0), (-1, (2, 0), -1), (-1, (3, 0), -1), (0, (1, 0), 0),
             (0, (0, 0), 0), (-1, (0, 2), 1), (-1, (0, 3), 1), (0, (0, 1), 0))]
_fs_idle = [dict(glow=g) for g in (1, 2, 2, 1)]
SCREEN = {**{str(i): o for i, o in enumerate(_fs_walk)}, **{'idle%d' % i: o for i, o in enumerate(_fs_idle)},
          'wind0': dict(spread=1, glow=2, eyes=2), 'wind1': dict(spread=2, glow=2, eyes=2, ward=1),
          'wind2': dict(spread=3, glow=3, eyes=2, ward=1, by=-1),
          'atk0': dict(spread=3, glow=3, eyes=2, ward=2, by=-1), 'atk1': dict(spread=2, glow=2, ward=1),
          'hit0': dict(spread=0, glow=0, hurt=True, tilt=-1), 'hit1': dict(glow=1, hurt=True)}
SCREEN['wind'] = SCREEN['wind2']; SCREEN['atk'] = SCREEN['atk0']


# ---------------------------------------------------------------------------------------------------------------------
# Firebox (fights as the Kiln's Crock: the big one, Ground Pound). A squat brick firebox on four stubby legs: a domed clay
# top, iron corner straps, a stovepipe smoking off its back, two round draught holes for eyes, and an iron door for a
# jaw with a grate of teeth and the fire behind. Ground Pound: it rears onto its back legs with the door gaping and the
# fire roaring, then comes down on the floor in a burst of sparks.
def firebox(P, by=0, legs=(0, 0, 0, 0), jaw=1, glow=1, rear=0.0, smoke=None, slam=0, eyes=1, hurt=False):
    x0, x1, base = 10, 48, 50
    top = 26 + by
    # Legs: thick clay stumps, the far pair darker.
    for i, (lx, t) in enumerate(((13, -0.3), (39, -0.3), (16, 0.0), (42, 0.0))):
        l = legs[i]
        for y in range(base - 7 + by, base - l + 1):
            for x in range(lx, lx + 5):
                P.px(x, y, shade(CLAY, (x - lx - 2) / 3, 0.2, 0.8, x, y, t))
        P.rect(lx - 1, base - l, 7, 1, CLAY[1])
    # The box: bricks in courses, rounded across (light on the left).
    yb = base - 6 + by
    for y in range(top, yb + 1):
        for x in range(x0, x1 + 1):
            nx = (x + 0.5 - (x0 + x1) / 2) / ((x1 - x0) / 2 + 1)
            c = shade(CLAY, nx * 0.8, 0.15, math.sqrt(1 - nx * nx * 0.64), x, y, -0.02)
            row = (y - top) // 4
            if (y - top) % 4 == 3 or (x + (row % 2) * 4) % 8 == 0: c = CLAY[max(0, CLAY.index(c) - 2)]  # mortar
            P.px(x, y, c)
    # The dome on top (a rounded cap of clay, lit) and its iron rim.
    for y in range(top - 7, top + 1):
        t = (top - y) / 7
        hw = ((x1 - x0) / 2 + 1) * math.sqrt(max(0, 1 - t * t))
        mx = (x0 + x1) / 2
        for x in range(int(mx - hw), int(mx + hw) + 1):
            nx = (x + 0.5 - mx) / max(1, hw + 1)
            P.px(x, y, shade(CLAY, nx * 0.9, -0.5 - 0.4 * t, 0.6, x, y, 0.1))
    for x in range(x0 - 1, x1 + 2): P.px(x, top, IRON[2] if x < 30 else IRON[1]); P.px(x, top + 1, IRON[0])
    # Iron corner straps, riveted.
    for sx in (x0, x1 - 1):
        for y in range(top + 1, yb + 1): P.px(sx, y, IRON[3] if sx == x0 else IRON[1]); P.px(sx + 1, y, IRON[2])
        for y in range(top + 4, yb, 5): P.px(sx + (1 if sx == x0 else 0), y, IRON[4])
    # The stovepipe off the back of the dome, smoking.
    for y in range(top - 15, top - 3):
        for x in range(15, 20):
            P.px(x, y, shade(IRON, (x - 17) / 2.6, 0, 0.8, x, y, 0.1))
    P.rect(14, top - 16, 7, 2, IRON[3]); P.rect(14, top - 15, 7, 1, IRON[2])
    if smoke: [puff(P, x, y, r) for x, y, r in smoke]
    # Two draught holes for eyes, high on the front.
    for ex in (34, 41):
        ball(P, ex, top + 3, 2.2, 1.8, IRON, 0.1)
        if hurt: P.px(ex, top + 3, INK); P.px(ex + 1, top + 3, INK)
        else:
            hot(P, ex, top + 3, min(4, 3 + eyes - 1)); hot(P, ex + 1, top + 3, 3)
            hot(P, ex, top + 2, 3); hot(P, ex + 1, top + 2, min(4, 2 + eyes))
    # The door: an iron plate hinged along its top, hanging open by `jaw`, the grate's teeth and the fire behind.
    dx0, dx1, dy0 = 31, 46, top + 7
    dh = yb - dy0 - 1
    for y in range(dy0, dy0 + dh):
        for x in range(dx0, dx1):
            fy = (y - dy0) / dh
            if fy < 0.35: c = INK2
            else: c = EMBER[min(4, max(1, glow + int((fy - 0.35) * 4)))] if glow else INK
            P.px(x, y, c, glow > 0 and fy >= 0.35)
    for x in range(dx0 + 1, dx1, 3):  # the grate's bars, glowing at their tips: teeth
        for y in range(dy0 + 1, dy0 + 4): P.px(x, y, IRON[3])
        P.px(x, dy0 + 4, EMBER[4] if glow > 1 else SAND[5], glow > 1)
    # The door itself, swung out and down from the top hinge: its face shrinks as it opens (seen edge-on).
    open_h = max(1, dh - jaw * 3)
    for y in range(dy0 - (1 if jaw == 0 else 0), dy0 + open_h) if jaw < 3 else []:
        pass
    if jaw == 0:
        for y in range(dy0, dy0 + dh):
            for x in range(dx0, dx1): P.px(x, y, shade(IRON, (x - 38) / 9, 0.1, 0.8, x, y, 0.05))
        for x in range(dx0 + 2, dx1 - 1, 3): P.px(x, dy0 + dh // 2, EMBER[2] if glow else INK, glow > 0)  # vents
    else:
        # the open door hangs below the opening like a lower jaw, its inside lit by the fire
        jy = dy0 + dh
        for y in range(jy, jy + 2 + jaw):
            for x in range(dx0 + 1 + (y - jy) // 2, dx1 + 1 + jaw):
                P.px(x, y, IRON[1] if y > jy else IRON[3])
        for x in range(dx0 + 2, dx1 + jaw, 3): P.px(x, jy - 1, SAND[5])  # teeth on the jaw's lip
    # The door's hinge and latch.
    P.rect(dx0 - 1, dy0 - 1, dx1 - dx0 + 2, 1, IRON[3]); P.px(dx1, dy0 + 3, IRON[4])
    # Cracks with the fire showing.
    crack(P, [(20, top + 6), (21, top + 7), (21, top + 8), (22, top + 9), (22, top + 10), (23, top + 11)], 2 + (glow > 1))
    crack(P, [(27, top + 13), (26, top + 14), (27, top + 15)], 2 + (glow > 1))
    if rear:
        P2 = shear(P, 16, rear); P.im, P.p, P.hot = P2.im, P2.p, P2.hot
    if slam:
        for x, y, k in ((6, base - 1, 4), (9, base - 3, 3), (52, base - 1, 4), (49, base - 4, 3), (4, base - 5, 2),
                        (54, base - 6, 2), (30, base, 3), (24, base - 1, 2)):
            hot(P, x, y, k)
        for x, y, r in ((7, base - 3, 2.2), (51, base - 3, 2.4)): puff(P, x, y, r, 2)
    return P


FB = (60, 54)
_fb_walk = [dict(by=b, legs=l, jaw=j, smoke=[(16 - i % 3, 6 + b - (i % 4), 2.0 + (i % 3) * 0.4)]) for i, (b, l, j) in enumerate(
    ((0, (2, 0, 0, 2), 1), (1, (0, 0, 0, 0), 1), (0, (0, 2, 2, 0), 2), (-1, (0, 3, 3, 0), 1),
     (0, (0, 2, 2, 0), 1), (1, (0, 0, 0, 0), 1), (0, (2, 0, 0, 2), 2), (-1, (3, 0, 0, 3), 1)))]
_fb_idle = [dict(jaw=j, glow=g, smoke=[(16, 6 - i, 2.2 + i * 0.2)]) for i, (j, g) in enumerate(((1, 1), (1, 2), (2, 2), (1, 1)))]
FIREBOX = {**{str(i): o for i, o in enumerate(_fb_walk)}, **{'idle%d' % i: o for i, o in enumerate(_fb_idle)},
           'wind0': dict(jaw=2, glow=2, rear=0.06, eyes=2, smoke=[(15, 4, 2.6)]),
           'wind1': dict(jaw=3, glow=3, rear=0.14, eyes=2, legs=(0, 0, 0, 0), smoke=[(14, 3, 3.0)]),
           'wind2': dict(jaw=3, glow=3, rear=0.2, eyes=2, smoke=[(13, 2, 3.2), (18, 0, 2.2)]),
           'atk0': dict(jaw=0, glow=3, by=2, slam=1, eyes=2), 'atk1': dict(jaw=1, glow=2, by=1, slam=1, smoke=[(16, 5, 2.4)]),
           'atk2': dict(jaw=1, glow=1, smoke=[(16, 5, 2.2)]),
           'hit0': dict(jaw=2, glow=1, rear=-0.05, hurt=True), 'hit1': dict(jaw=1, glow=1, hurt=True)}
FIREBOX['wind'] = FIREBOX['wind2']; FIREBOX['atk'] = FIREBOX['atk0']


# ---------------------------------------------------------------------------------------------------------------------
# Split Pot (fights as the Foundry's Twin Jug; two of them, `splitPotB` its other half). One round pot broken top to
# bottom: each half walks on its own, its round back behind it, the jagged break to the front with the dark inside
# showing, the fire at its heart and two eyes peering out of the dark. Half A keeps the handle, half B the lip and a
# drip of glaze. It rears back with the break blazing, then lunges and spits embers out of the break.
def split_pot(P, b=False, by=0, feet=(0, 0), glow=1, rear=0.0, spray=0, eyes=1, hurt=False):
    cx, cy, R, base = 18, 30 + by, 11.5, 46
    seed = 7 if b else 3
    rnd = random.Random(seed)
    # The break's line (x offset from the pot's centre per row): jagged, a little forward of centre.
    brk = {}
    off = 2.2 if b else 1.0
    for y in range(int(cy - R) - 1, int(cy + R) + 2):
        off += rnd.choice((-1, 0, 0, 1)) * 0.9
        off = max(1.0 if b else -1.0, min(4.0 if b else 3.0, off)); brk[y] = cx + off
    # Feet: two clay stubs.
    for fx, l, t in ((cx - 5, feet[0], -0.25), (cx + 1, feet[1], 0.0)):
        ball(P, fx + 2, base - 2 - l, 3.0, 2.2, CLAY, t)
    # The back half: a round pot shell, its outside lit, up to the break.
    for y in range(int(cy - R) - 1, int(cy + R) + 2):
        for x in range(int(cx - R) - 1, int(cx + R) + 2):
            dx, dy = (x + 0.5 - cx) / R, (y + 0.5 - cy) / (R * 0.95); d2 = dx * dx + dy * dy
            if d2 > 1 or x > brk.get(y, cx): continue
            P.px(x, y, shade(CLAY, dx, dy, math.sqrt(1 - d2), x, y, 0.02))
    # The inside, seen through the break: the far inner wall dark, its fire at the bottom; the break's edge is the
    # pot's wall thickness (pale biscuit clay where it snapped).
    for y in range(int(cy - R) + 2, int(cy + R) - 1):
        bx = brk.get(y, cx)
        ix0 = int(bx) - 4 + (1 if abs(y - cy) > R * 0.6 else 0)
        for x in range(ix0, int(bx) + 1):
            if not P.on(x, y): continue
            fy = (y - (cy - R)) / (2 * R)
            if glow and fy > 0.55 + (0.12 if glow < 2 else 0): P.px(x, y, EMBER[min(4, glow + int((fy - 0.55) * 6))], True)
            else: P.px(x, y, INK2 if (x + y) % 3 else INK)
        P.px(int(bx) + 1, y, SAND[5] if y < cy else SAND[4])  # the snapped wall's edge
        if (y + seed) % 4 == 0: P.px(int(bx) + 2, y, SAND[3])  # a chip of it standing proud
    # The rim: a thick rolled lip at the top, broken off at the split.
    for x in range(int(cx - R * 0.55), int(brk.get(int(cy - R) + 1, cx)) + 2):
        P.px(x, int(cy - R) + 1, CLAY[5] if x < cx - 2 else CLAY[4]); P.px(x, int(cy - R) + 2, CLAY[2])
    # Eyes peering out of the dark inside.
    ey = int(cy - 3)
    exs = [int(brk.get(ey, cx)) - 2, int(brk.get(ey, cx))]
    if hurt:
        for x in exs: P.px(x, ey, CLAY[1])
    else:
        for i, x in enumerate(exs): hot(P, x, ey, min(4, 3 + eyes - 1 + (i == 1)))
    # Half A: a loop handle on its back. Half B: a drip of dark glaze over its shoulder and a lug.
    if not b:
        for a in range(0, 181, 15):
            r = math.radians(a)
            x, y = cx - R - 0.5 - math.sin(r) * 3.6, cy - 4 + math.cos(r) * 4.2 - 2
            P.px(x, y, CLAY[3] if a < 90 else CLAY[2])
            P.px(x + 1, y, CLAY[2])
    else:
        # Half B: the pouring lip on its back, pinched out of the rim, and a lug on its belly.
        ly = int(cy - R) + 1
        for i, (x, y) in enumerate(((cx - R * 0.55 - 1, ly), (cx - R * 0.55 - 2, ly - 1), (cx - R * 0.55 - 3, ly - 1), (cx - R * 0.55 - 4, ly - 2))):
            P.px(x, y, CLAY[4 if i < 2 else 5]); P.px(x, y + 1, CLAY[2])
        ball(P, cx - R + 0.5, cy + 2, 1.6, 2.2, CLAY, 0.1)
    # A crack running back from the break.
    crack(P, [(cx - 3, cy + 3), (cx - 4, cy + 4), (cx - 4, cy + 5), (cx - 6, cy + 6), (cx - 7, cy + 7)] if not b else
          [(cx - 2, cy - 5), (cx - 3, cy - 4), (cx - 5, cy - 3), (cx - 6, cy - 3), (cx - 7, cy - 2)], 2 + (glow > 1))
    if rear:
        P2 = shear(P, cx - 6, rear); P.im, P.p, P.hot = P2.im, P2.p, P2.hot
    if spray:
        for i, (dx, dy) in enumerate(((4, -2), (7, -3), (9, 0), (6, 2), (11, -5), (13, -1), (10, 3))[:3 + spray * 2]):
            hot(P, cx + 5 + dx, cy - 2 + dy, 4 if i % 2 else 3)
    return P


SP = (40, 50)
_sp_walk = [dict(by=b, feet=f) for b, f in
            ((0, (2, 0)), (-1, (3, 0)), (0, (1, 0)), (1, (0, 0)), (0, (0, 2)), (-1, (0, 3)), (0, (0, 1)), (1, (0, 0)))]
_sp_idle = [dict(glow=g, by=b) for g, b in ((1, 0), (2, 0), (2, 1), (1, 1))]
SPLIT = {**{str(i): o for i, o in enumerate(_sp_walk)}, **{'idle%d' % i: o for i, o in enumerate(_sp_idle)},
         'wind0': dict(rear=-0.08, glow=2, eyes=2), 'wind1': dict(rear=-0.16, glow=2, eyes=2, by=-1),
         'wind2': dict(rear=-0.22, glow=3, eyes=2, by=-2),
         'atk0': dict(rear=0.12, glow=3, eyes=2, by=-1, spray=2), 'atk1': dict(rear=0.06, glow=2, spray=1),
         'atk2': dict(glow=1),
         'hit0': dict(rear=-0.12, glow=1, hurt=True), 'hit1': dict(glow=1, hurt=True, by=1)}
SPLIT['wind'] = SPLIT['wind2']; SPLIT['atk'] = SPLIT['atk0']


sets = [
    ('CHIMNEY_POT_KIT', build('chimneyClay', frames(*CP, chimney_pot, CHIMNEY), [])),
    ('FIRE_SCREEN_KIT', build('screenClay', frames(*FS, fire_screen, SCREEN), [])),
    ('FIREBOX_KIT', build('fireboxClay', frames(*FB, firebox, FIREBOX), [])),
    ('SPLIT_POT_KIT', build('splitClay', frames(*SP, split_pot, SPLIT), [])),
    ('SPLIT_POT_B_KIT', build('splitClayB', frames(*SP, lambda P, **o: split_pot(P, b=True, **o), SPLIT), [])),
]

ts = ['// Generated by tools/kit/ashventsdrawn.py, do not edit. The Ashvents\' last four foes, pixel art drawn in code',
      '// (no free sprite fitted; docs/art/ashvents-clay/README.md), in the glaze palette (tools/kit/glaze.py).',
      '// Two chars a pixel (palette index in KIT_CH), "~" + two chars = a run of transparent pixels.',
      "import type { KitSet } from './kit';"]
sheet = []
for var, (name, W, H, pal, out) in sets:
    ts.append('export const %s: KitSet = %s;' % (var, json.dumps({'w': W, 'h': H, 'pal': pal, 'frames': {k: v[0] for k, v in out.items()}})))
    sheet.append((var, out)); print(var, W, H, len(pal), len(out))
open(sys.argv[1], 'w').write('\n'.join(ts) + '\n')
S = 4
rows = [[c for _, (_, c) in out.items()] for _, out in sheet]
Wc = max(sum(c.width * S + 6 for c in r) for r in rows) + 10; Hc = sum(max(c.height for c in r) * S + 10 for r in rows) + 10
cv = Image.new('RGB', (Wc, Hc), (74, 60, 50)); y = 10
for r in rows:
    x = 10
    for c in r:
        c2 = c.resize((c.width * S, c.height * S), Image.NEAREST); cv.paste(c2, (x, y), c2); x += c2.width + 6
    y += max(c.height for c in r) * S + 10
cv.save(sys.argv[2])
