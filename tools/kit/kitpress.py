# Builds client/hd2d/kitpress.ts: the Pressworks' own foes (batch 5 step 1 roster, docs/design/pressworks-foes.md) drawn
# by hand as the clay tools of the presses, in the glaze palette, so they stop wearing the Kiln/Foundry foe they fight as
# re-glazed red (client/reglaze.ts). No free sprite fit (searched 15 Dec 2026: the free golems, slimes, boars and mimic
# chests found were AI-made, paid, top-down, or 16-28 px; see docs/art/credits.md, Known gaps), so these are drawn here,
# pixel by pixel from shaded solids, on the same grid as the pack foes (1 px = 1 texel, KIT_FOE_K), with the 1 px ink
# outline and the full frame keys the renderer plays (walk 0-3, idle0-3, wind0.., atk0.., hit0-1).
# One look for the whole place: fired clay bodies, the presses' iron (bands, screws, clamps), and the Court's seal pressed
# in seal-wax red (GLAZE.pressworks #a0394a) on every foe. Ember only for eyes (foe eyes burn).
# usage: python3 -I tools/kit/kitpress.py client/hd2d/kitpress.ts <contact-sheet.png>
import sys, os, json, math
_here = os.path.dirname(os.path.abspath(__file__))
sys.argv = [sys.argv[0], '/nonexistent'] + sys.argv[1:]  # kitkiln's helpers read a packs dir they never open here
_src = open(os.path.join(_here, 'kitkiln.py')).read()
exec(_src[:_src.index('\nsets = []')])
from PIL import Image
from glaze import RG

# Seal-wax red, the Court's mark (GLAZE.pressworks in client/reglaze.ts at index 3).
RG['wax'] = [(0x2a, 0x0b, 0x12), (0x4f, 0x15, 0x22), (0x7a, 0x22, 0x34), (0xa0, 0x39, 0x4a), (0xc8, 0x60, 0x6c), (0xe8, 0xa0, 0x9c)]
L = (-0.55, -0.62, 0.56); _n = math.sqrt(sum(c * c for c in L)); L = tuple(c / _n for c in L)  # light: upper left, front


class Cv:
    """A frame being drawn: each pixel holds (ramp, index). Later shapes draw over earlier ones."""
    def __init__(s, w, h): s.w, s.h, s.m = w, h, {}

    def put(s, x, y, ramp, t):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < s.w and 0 <= y < s.h:
            n = len(RG[ramp]); s.m[x, y] = (ramp, max(0, min(n - 1, int(t * n)) if isinstance(t, float) else t))

    def tone(s, ramp, nx, ny, lo=0.12, hi=0.98):
        nz = math.sqrt(max(0.0, 1 - nx * nx - ny * ny)); d = max(0.0, nx * L[0] + ny * L[1] + nz * L[2])
        return lo + (hi - lo) * d

    def ell(s, cx, cy, rx, ry, ramp, lo=0.12, hi=0.98):
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                u, v = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
                if u * u + v * v <= 1: s.put(x, y, ramp, s.tone(ramp, u * 0.9, v * 0.9, lo, hi))

    def cylv(s, x0, x1, y0, y1, ramp, lo=0.12, hi=0.95):
        """Upright cylinder (or a rounded box face): shaded across."""
        for x in range(int(x0), int(x1)):
            u = (x + 0.5 - (x0 + x1) / 2) / ((x1 - x0) / 2)
            for y in range(int(y0), int(y1)): s.put(x, y, ramp, s.tone(ramp, u * 0.92, 0.0, lo, hi))

    def cylh(s, x0, x1, y0, y1, ramp, lo=0.12, hi=0.95):
        """Lying cylinder: shaded top to bottom."""
        for y in range(int(y0), int(y1)):
            v = (y + 0.5 - (y0 + y1) / 2) / ((y1 - y0) / 2)
            for x in range(int(x0), int(x1)): s.put(x, y, ramp, s.tone(ramp, 0.0, v * 0.92, lo, hi))

    def box(s, x0, x1, y0, y1, ramp, t=0.55, bevel=True):
        """A block seen from the front: lit top edge and left edge, shaded right and bottom edges."""
        for y in range(int(y0), int(y1)):
            for x in range(int(x0), int(x1)):
                u = (x - x0) / max(1, x1 - x0 - 1); tt = t + 0.14 * (0.5 - u)
                if bevel and y == int(y0): tt += 0.3
                elif bevel and x == int(x0): tt += 0.15
                elif bevel and (y == int(y1) - 1 or x == int(x1) - 1): tt -= 0.2
                s.put(x, y, ramp, max(0.0, min(0.99, tt)))

    def line(s, x0, y0, x1, y1, ramp, t, w=1):
        n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        for i in range(n + 1):
            x, y = x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n
            for d in range(w): s.put(x + (d if abs(y1 - y0) > abs(x1 - x0) else 0), y + (0 if abs(y1 - y0) > abs(x1 - x0) else d), ramp, t)

    def img(s):
        im = Image.new('RGBA', (s.w, s.h), (0, 0, 0, 0)); p = im.load()
        for (x, y), (r, i) in s.m.items(): p[x, y] = RG[r][i] + (255,)
        return im


def eye(c, x, y, big=False):
    c.put(x, y, 'ember', 4); c.put(x + 1, y, 'ember', 3)
    if big: c.put(x, y + 1, 'ember', 2); c.put(x + 1, y + 1, 'ember', 2)


def face(c, x, y, gap=5, mw=0, mo=1, my=5, small=False):
    """Angry eyes (ink brows slanting in, ember eyes with a hot core) and, if mw, a jagged mouth of clay teeth over an
    ember throat: the Court's tools are pottery come alive (art direction), and foes must read as creatures."""
    for ex, sl in ((x, 1), (x + gap, -1)):
        if small:
            c.put(ex, y, 'ember', 4); c.put(ex + 1, y, 'ember', 3); c.put(ex + (0 if sl > 0 else 1), y - 1, 'ink', 0)
            continue
        for d in range(3): c.put(ex + d, y - 2 + (d if sl > 0 else 2 - d) // 2, 'ink', 0)
        c.put(ex, y, 'ember', 2); c.put(ex + 1, y, 'ember', 4); c.put(ex + 2, y, 'ember', 3)
        c.put(ex, y + 1, 'ember', 1); c.put(ex + 1, y + 1, 'ember', 2); c.put(ex + 2, y + 1, 'ember', 1)
    if mw:
        my = y + my
        for i in range(mw):
            for j in range(mo + 1): c.put(x - 1 + i, my + j, 'ink', 0 if j in (0, mo) or mo < 2 else 1)
            if mo >= 2:
                for j in range(1, mo): c.put(x - 1 + i, my + j, 'ember', 1 if j == 1 else 2)
            if i % 2 == 0: c.put(x - 1 + i, my, 'sand', 5)
            if i % 2 == 1 and mo >= 2: c.put(x - 1 + i, my + mo, 'sand', 4)


def seal(c, cx, cy, r):
    """The Court's seal in wax: a round blob with a pressed ring and a three-point crown in it."""
    c.ell(cx, cy, r, r, 'wax', 0.2, 0.95)
    for a in range(0, 360, 12):
        c.put(cx + math.cos(math.radians(a)) * (r - 2), cy + math.sin(math.radians(a)) * (r - 2), 'wax', 1)
    if r >= 5:
        for dx in (-2, 0, 2): c.put(cx + dx, cy - 1, 'wax', 5)
        for dx in (-2, -1, 0, 1, 2): c.put(cx + dx, cy, 'wax', 4)


def dust(c, x, y, n=3, spread=6):
    for i in range(n):
        c.ell(x + (i - (n - 1) / 2) * spread, y - (i % 2), 2.2, 1.6, 'ash', 0.45, 0.95)


def rivets(c, x0, x1, y, step=7):
    for x in range(int(x0) + 3, int(x1) - 2, step): c.put(x, y, 'iron', 5)


# ---- Press Weight: the brute. A squat clay weight, iron-banded, an iron ring on top, on two stubby feet. Weight Drop:
# it hops up, tucks its feet and slams down (dust). Fights as the Urn Warden.
def press_weight(by=0, lift=(0, 0), sq=0, ring=0, lean=0, puff=0):
    by = int(by)
    c = Cv(92, 90); ox = 4 + lean; top = 22 + by
    for i, fx in enumerate((22, 52)):  # feet
        c.box(ox + fx, ox + fx + 15, 78 - lift[i], 86 - lift[i], 'clay', 0.35)
    bot = 80 + min(by, 0) // 3 + max(0, by)
    for y in range(top, bot):  # trapezoid body, wider at the foot
        f = (y - top) / max(1, bot - top); hw = 28 + 8 * f + sq
        for x in range(int(ox + 44 - hw), int(ox + 44 + hw)):
            u = (x - (ox + 44 - hw)) / (2 * hw); t = 0.78 - 0.5 * u
            if y < top + 2: t += 0.18
            if y > bot - 3: t -= 0.15
            c.put(x, y, 'clay', max(0.05, min(0.97, t)))
    for yb in (top + 4, bot - 8):  # iron bands with rivets
        f = (yb - top) / max(1, bot - top); hw = 28 + 8 * f + sq + 1
        c.cylh(ox + 44 - hw, ox + 44 + hw, yb, yb + 5, 'iron', 0.15, 0.9); rivets(c, ox + 44 - hw, ox + 44 + hw, yb + 2)
    rx = 12 - abs(ring)  # iron ring handle on a lug
    c.box(ox + 36, ox + 52, top - 5, top + 1, 'iron', 0.45)
    for a in range(0, 360, 2):
        for th in (0, 1, 2):
            x = ox + 44 + ring + math.cos(math.radians(a)) * (rx - th); y = top - 15 + math.sin(math.radians(a)) * (10 - th)
            if y < top - 4: c.put(x, y, 'iron', 0.9 if (a > 180 and a < 300) else 0.45 if th else 0.3)
    seal(c, ox + 28, top + 30, 9)
    face(c, ox + 50, top + 17, 11, 16, 2 + max(0, -by) // 4 + (1 if puff else 0), 7)
    if puff: dust(c, ox + 6, 86, 2, 6); dust(c, ox + 82, 86, 2, 6)
    return c.img()


# ---- Mallet: the charger. A clay mallet head lying on four stubby legs, iron hoops and an iron striking face, its haft
# up behind like a tail. It shows its lane (rears back), then charges. Fights as the Kettle.
def mallet(by=0, legs=(0, 0, 0, 0), dx=0, haft=0, rear=0, puff=0):
    c = Cv(84, 58); x0 = 12 + dx; y0 = 16 + by
    c.line(x0 + 12, y0 + 4, x0 + 1 - haft, y0 - 12 + rear, 'sand', 0.75, 4)  # haft (wood, sand ramp)
    c.line(x0 + 12, y0 + 5, x0 + 2 - haft, y0 - 11 + rear, 'sand', 0.35, 1)
    for i, lx in enumerate((10, 19, 33, 42)):  # legs
        ly = y0 + 24 - (rear if i >= 2 else 0)
        c.box(x0 + lx, x0 + lx + 6, ly, ly + 10 - legs[i], 'clay', 0.4 if i in (0, 2) else 0.3)
    c.cylh(x0 + 3, x0 + 52, y0 - rear // 2, y0 + 26 - rear // 2, 'clay', 0.1, 0.97)  # the head
    for hx in (x0 + 6, x0 + 44):
        c.cylh(hx, hx + 4, y0 - 1 - rear // 2, y0 + 27 - rear // 2, 'iron', 0.12, 0.9)
    c.ell(x0 + 54, y0 + 13 - rear // 2, 5, 14, 'iron', 0.15, 0.85)  # striking face
    c.ell(x0 + 53, y0 + 13 - rear // 2, 3, 11, 'iron', 0.35, 0.99)
    seal(c, x0 + 22, y0 + 12 - rear // 2, 6)
    face(c, x0 + 33, y0 + 8 - rear // 2, 6, 10, 3 if (rear or puff) else 2, 6)
    if puff: dust(c, x0 + 2, 53, 3, 5)
    return c.img()


# ---- Hand Press: the caster. A little screw press: clay pillars and crossbeam on a clay base, an iron screw with a
# T-bar that turns, an iron platen that rises and slams (its Ground Pound). Fights as the Crock.
def hand_press(by=0, plat=0, bar=12, lift=(0, 0), lean=0, puff=0):
    c = Cv(70, 78); ox = 8 + lean; top = 18 + by
    for i, fx in enumerate((6, 38)):
        c.box(ox + fx, ox + fx + 10, 69 - lift[i], 75 - lift[i], 'clay', 0.3)
    c.box(ox + 2, ox + 52, 60, 70, 'clay', 0.5)  # base
    seal(c, ox + 27, 64, 4)
    c.cylv(ox + 5, ox + 12, top + 8, 61, 'clay', 0.12, 0.92); c.cylv(ox + 42, ox + 49, top + 8, 61, 'clay', 0.12, 0.92)
    c.box(ox + 1, ox + 53, top, top + 10, 'clay', 0.62)  # crossbeam
    rivets(c, ox + 1, ox + 53, top + 8, 9)
    sy = top - 12  # screw above the beam, its T-bar turning (bar = half length seen)
    c.cylv(ox + 25, ox + 30, sy, top, 'iron', 0.15, 0.95)
    for y in range(sy + 1, top, 3): c.put(ox + 26, y, 'iron', 0); c.put(ox + 28, y + 1, 'iron', 0)
    c.cylh(ox + 27.5 - bar, ox + 27.5 + bar, sy - 3, sy + 1, 'iron', 0.15, 0.95)
    c.ell(ox + 27.5 - bar, sy - 1, 2, 2, 'iron', 0.3, 0.9); c.ell(ox + 27.5 + bar, sy - 1, 2, 2, 'iron', 0.3, 0.9)
    py = top + 10 + plat  # screw below the beam down to the platen
    c.cylv(ox + 25, ox + 30, top + 10, py, 'iron', 0.15, 0.9)
    c.box(ox + 14, ox + 41, py, py + 6, 'iron', 0.55)
    for tx in range(ox + 15, ox + 41, 3): c.put(tx, py + 6, 'iron', 4); c.put(tx + 1, py + 6, 'iron', 2)
    face(c, ox + 22, top + 4, 8, 0)
    if puff: dust(c, ox + 10, 60, 2, 6); dust(c, ox + 44, 60, 2, 6)
    return c.img()


# ---- Grease Pot: the mender. A round clay pot dipped in black grease that runs down its belly, a lid, two nubs of
# feet. Its mend lifts the lid. Fights as the Censer.
DRIPS = ((-9, 4), (-4, 8), (1, 3), (6, 10), (10, 5))
def grease_pot(by=0, lid=0, lift=(0, 0), lean=0, drip=0):
    c = Cv(40, 50); cx = 20 + lean; cy = 30 + by
    for i, fx in enumerate((-7, 4)): c.box(cx + fx, cx + fx + 5, 44 - lift[i], 48 - lift[i], 'clay', 0.3)
    c.ell(cx, cy, 13, 13, 'clay', 0.1, 0.98)
    for (x, y), (r, i) in list(c.m.items()):  # grease: the top of the belly, with runs down it
        d = next((ln for dxx, ln in DRIPS if abs(x - (cx + dxx)) <= 1), 0)
        if r == 'clay' and y < cy - 3 + (d + drip if d else 0): c.m[x, y] = ('ash', max(0, min(2, i // 2)) if i < 5 else 3)
    c.cylv(cx - 7, cx + 7, cy - 17, cy - 11, 'ash', 0.05, 0.6)  # neck
    c.cylh(cx - 9, cx + 9, cy - 19, cy - 16, 'clay', 0.15, 0.95)  # lip
    ly = cy - 22 - lid
    c.ell(cx, ly, 8, 3, 'clay', 0.2, 0.98); c.ell(cx, ly - 3, 2, 2, 'iron', 0.3, 0.95)
    if lid: c.box(cx - 6, cx + 6, ly + 2, cy - 18, 'ink', 0, False)
    face(c, cx - 2, cy - 8, 6, 9, 3 if lid else 2, 4)
    seal(c, cx - 5, cy + 6, 4)
    return c.img()


# ---- Mould: the twist. A two-part clay mould clamped with iron; it stands still, its top lifts and a Blank drops out.
# Eyes burn in the seam. Fights as the Wall Crack.
def mould(open_=0, by=0, shake=0, blank=False):
    c = Cv(58, 56); ox = 4 + shake; low = 30
    c.box(ox + 2, ox + 50, low, 50, 'clay', 0.42)  # lower half
    c.box(ox + 2, ox + 50, 50, 53, 'clay', 0.22, False)
    top = low - 13 - open_ + by
    if open_:  # the hollow: dark, a Blank's shape glowing inside
        c.box(ox + 6, ox + 46, low - 2, low + 4, 'ink', 0, False)
        if blank: c.ell(ox + 26, low + 1, 6, 2, 'sand', 0.5, 0.98)
        for i in range(ox + 6, ox + 46, 3): c.put(i, low - 2, 'sand', 5); c.put(i + 1, low + 3, 'sand', 4)
    else:
        for i in range(ox + 3, ox + 49):
            c.put(i, low - 1, 'ink', 0)
            if i % 3 == 0: c.put(i, low - 2, 'sand', 5)
    c.box(ox + 2, ox + 50, top, low - 1 - (2 if open_ else 0), 'clay', 0.62)
    seal(c, ox + 16, top + 6, 5)
    face(c, ox + 25, top + 7, 7, 0)
    for kx in (ox + 7, ox + 42):  # iron clamps: a bar across both halves, a screw on top
        c.cylv(kx, kx + 4, top - 2, 52, 'iron', 0.15, 0.9)
        c.cylh(kx - 2, kx + 6, top - 4, top - 1, 'iron', 0.2, 0.95)
        c.box(kx - 1, kx + 5, 49, 53, 'iron', 0.4)
    return c.img()


# ---- Blank: the Mould's spill. A small unstamped disc of pale clay on its edge, two burning eyes; it rolls and hops.
def blank(by=0, roll=0, lean=0):
    c = Cv(22, 26); cx = 11 + lean; cy = 13 + by
    c.ell(cx, cy, 7, 9, 'sand', 0.15, 0.98)
    c.ell(cx + 1, cy, 5, 7, 'sand', 0.35, 0.99)
    for k in range(3):  # a pressed rim mark that turns as it rolls
        a = math.radians(roll * 30 + k * 120); c.put(cx + 1 + 4 * math.cos(a), cy + 6 * math.sin(a), 'sand', 1)
    face(c, cx, cy - 2, 4, 5, 1, 4, small=True)
    return c.img()


def frames(walk, idle, wind, atk, hit):
    a = {}
    for i, f in enumerate(walk): a[str(i)] = f
    for i, f in enumerate(idle): a['idle%d' % i] = f
    for i, f in enumerate(wind): a['wind%d' % i] = f
    for i, f in enumerate(atk): a['atk%d' % i] = f
    for i, f in enumerate(hit): a['hit%d' % i] = f
    a['wind'] = wind[-1]; a['atk'] = atk[0]
    return a


STEP = [(3, 0), (0, 0), (0, 3), (0, 0)]; BOB = [0, 1, 0, 1]
sets = []
sets.append(('PRESS_WEIGHT_KIT', 'husk', frames(
    [press_weight(by=BOB[i], lift=STEP[i], ring=(-1, 0, 1, 0)[i]) for i in range(4)],
    [press_weight(by=(0, 0, 1, 1)[i], ring=(0, 1, 0, -1)[i]) for i in range(4)],
    [press_weight(by=-4, lift=(2, 2), ring=1), press_weight(by=-10, lift=(5, 5), ring=2)],
    [press_weight(by=2, sq=3, puff=1), press_weight(by=1, sq=1, puff=1), press_weight(by=0)],
    [press_weight(lean=-3, ring=-2), press_weight(lean=-1, ring=-1)])))
LEGS = [(3, 0, 0, 3), (0, 0, 0, 0), (0, 3, 3, 0), (0, 0, 0, 0)]
sets.append(('MALLET_KIT', 'ashbuck', frames(
    [mallet(by=BOB[i], legs=LEGS[i], haft=(0, 1, 2, 1)[i]) for i in range(4)],
    [mallet(by=(0, 0, 1, 1)[i], haft=(0, 1, 1, 0)[i]) for i in range(4)],
    [mallet(dx=-2, rear=3, haft=-2), mallet(dx=-4, rear=6, haft=-4, legs=(0, 0, 2, 2))],
    [mallet(dx=6, legs=(3, 0, 3, 0), haft=4, puff=1), mallet(dx=4, legs=(0, 3, 0, 3), haft=3, puff=1), mallet(dx=1)],
    [mallet(dx=-3, haft=-2), mallet(dx=-1, haft=-1)])))
BAR = [12, 8, 2, 8]
sets.append(('HAND_PRESS_KIT', 'cinderBrute', frames(
    [hand_press(by=BOB[i], lift=STEP[i], bar=BAR[i]) for i in range(4)],
    [hand_press(by=(0, 0, 1, 1)[i], bar=BAR[i]) for i in range(4)],
    [hand_press(plat=-6, bar=8, by=-1), hand_press(plat=-8, bar=2, by=-2), hand_press(plat=-8, bar=8, by=-2)],
    [hand_press(plat=28, bar=12, by=1, puff=1), hand_press(plat=24, bar=12, puff=1), hand_press(plat=8, bar=8)],
    [hand_press(lean=-3, bar=12), hand_press(lean=-1, bar=10)])))
sets.append(('GREASE_POT_KIT', 'acolyte', frames(
    [grease_pot(by=BOB[i], lift=STEP[i], lean=(1, 0, -1, 0)[i], drip=(0, 1, 1, 0)[i]) for i in range(4)],
    [grease_pot(by=(0, 0, 1, 1)[i], drip=(0, 1, 2, 1)[i]) for i in range(4)],
    [grease_pot(lid=2, by=1), grease_pot(lid=4, by=1)],
    [grease_pot(lid=6, by=-1, drip=2), grease_pot(lid=5, drip=2), grease_pot(lid=2, drip=1)],
    [grease_pot(lean=-2), grease_pot(lean=-1)])))
sets.append(('MOULD_KIT', 'rift', frames(
    [mould(), mould(by=-1), mould(), mould(by=-1)],
    [mould(), mould(by=-1), mould(), mould(by=-1)],
    [mould(shake=1), mould(open_=3, shake=-1)],
    [mould(open_=9, blank=True), mould(open_=8), mould(open_=3)],
    [mould(shake=-2), mould(shake=1)])))
sets.append(('BLANK_KIT', 'ashling', frames(
    [blank(by=(0, -2, 0, -1)[i], roll=i) for i in range(4)],
    [blank(by=(0, 0, -1, 0)[i]) for i in range(4)],
    [blank(by=1, lean=-1), blank(by=2, lean=-2)],
    [blank(by=-3, lean=2, roll=1), blank(by=-1, lean=1, roll=2)],
    [blank(lean=-2), blank(lean=-1)])))

out_sets = [(var, build(name, {k: outline(f) for k, f in anims.items()}, [])) for var, name, anims in sets]
ts = ['// Generated by tools/kit/kitpress.py, do not edit. The Pressworks\' foes, drawn for Horders as clay press tools in the glaze palette',
      '// (tools/kit/glaze.py + seal-wax red). Two chars a pixel (palette index in KIT_CH), "~" + two chars = a run of transparent pixels.',
      "import type { KitSet } from './kit';"]
for var, (name, W, H, pal, out) in out_sets:
    ts.append('export const %s: KitSet = %s;' % (var, json.dumps({'w': W, 'h': H, 'pal': pal, 'frames': {k: v[0] for k, v in out.items()}})))
    print(var, W, H, len(pal), len(out))
open(sys.argv[2], 'w').write('\n'.join(ts) + '\n')
S = 4; rows = [[c for _, (_, c) in out.items()] for _, (_, _, _, _, out) in out_sets]
Wc = max(sum(c.width * S + 6 for c in r) for r in rows) + 10; Hc = sum(max(c.height for c in r) * S + 10 for r in rows) + 10
cv = Image.new('RGB', (Wc, Hc), (74, 60, 50)); y = 10
for r in rows:
    x = 10
    for c in r:
        c2 = c.resize((c.width * S, c.height * S), Image.NEAREST); cv.paste(c2, (x, y), c2); x += c2.width + 6
    y += max(c.height for c in r) * S + 10
cv.save(sys.argv[3])
