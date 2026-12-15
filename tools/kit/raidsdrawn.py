# Builds client/hd2d/raidsdrawn.ts: the Smeltery's and the Flue's own foes (batch 5 step 2 rosters, docs/design/raid-foes.md),
# drawn by hand in code (teams/visuals.md item 25). Until now each wore the Kiln/Foundry foe it fights as, re-glazed
# blue grey or soot violet (client/reglaze.ts). No free sprite fitted (searched 15 Dec 2026; docs/art/smeltery-flue-foes/README.md),
# so these are pixel art drawn here on the kit's terms, with tools/kit/ashventsdrawn.py's helpers (Pix, shade, ball,
# column, shear, the ink outline): the glaze palette (tools/kit/glaze.py), light from the top left with a little ordered
# dither, a glaze sheen on the lit edge, a 1 px ink outline, facing right, full frame sets (walk 0-7, idle0-3, wind0..,
# atk0.., hit0-1, plus the one-frame `wind`/`atk` older code reads).
# One look per place, baked into the art (REGLAZE `mix: 0`, so the 3D view does not tint them again):
#   Smeltery, where the Colossus was fired: fired clay and cooled iron (the blue grey 'steel' ramp), ember only for the
#     hot metal still in them and for eyes.
#   Flue, the Furnace Regent's chimney: soot-blackened clay, the Court's officials in soot violet ('plum') with brass.
# usage: python3 -I tools/kit/raidsdrawn.py client/hd2d/raidsdrawn.ts <contact-sheet.png> [<key-frames.png>]
import sys, os, json, math
_here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, _here)
_src = open(os.path.join(_here, 'ashventsdrawn.py')).read()
_argv = sys.argv
exec(_src[:_src.index('\n# ------')])  # Pix, shade, ball, column, hot, puff, crack, shear, finish, frames, build
sys.argv = _argv
from glaze import RG, INK
from PIL import Image

STEEL, PLUM, GOLD = RG['steel'], RG['plum'], RG['gold']
SOOT = [RG['ink'][0], RG['ink'][1], RG['ash'][0], RG['ash'][1], RG['ash'][2], RG['ash'][3]]
SHEEN = (CLAY, IRON, ASH, SAND, STEEL, PLUM, GOLD, SOOT)


def finish(P):
    """ashventsdrawn.finish with the sheen on every ramp used here."""
    on = P.on
    sheen = [(x, y) for y in range(P.h) for x in range(P.w)
             if on(x, y) and (x, y) not in P.hot and not on(x - 1, y - 1) and on(x + 1, y + 1)]
    for x, y in sheen:
        c = P.get(x, y)[:3]
        for ramp in SHEEN:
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


def rbox(P, x0, y0, x1, y1, r, ramp, lift=0.0):
    """A rounded block: flat face, edges turning away (normal from the nearest point of the inner box)."""
    for y in range(int(y0), int(y1)):
        for x in range(int(x0), int(x1)):
            cx = min(max(x + 0.5, x0 + r), x1 - r); cy = min(max(y + 0.5, y0 + r), y1 - r)
            dx, dy = (x + 0.5 - cx) / r, (y + 0.5 - cy) / r; d2 = dx * dx + dy * dy
            if d2 > 1: continue
            P.px(x, y, shade(ramp, dx * 0.9, dy * 0.9, math.sqrt(max(0.05, 1 - 0.81 * d2)), x, y, lift))


def limb(P, x0, y0, x1, y1, r, ramp, lift=0.0):
    n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
    for i in range(n + 1):
        t = i / n; ball(P, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, r, ramp, lift)


def eyes(P, x, y, gap, k=1, hurt=False, slant=True):
    """Two angry ember eyes under an ink brow (foe eyes burn); shut ink slits when hurt."""
    for i, ex in enumerate((x, x + gap)):
        if slant:
            P.px(ex - 1 + 2 * i, y - 1, INK); P.px(ex + i, y - 2 + i, INK) if False else None
        for dx in (0, 1):
            if hurt: P.px(ex + dx, y, INK)
            else: hot(P, ex + dx, y, min(4, 2 + k + dx))


def sparks(P, x, y, n, spread=8, seed=0):
    for i in range(n):
        a = (i * 2.399 + seed) % (2 * math.pi); r = 2 + (i * 37 + seed * 11) % spread
        hot(P, x + math.cos(a) * r, y + math.sin(a) * r * 0.7, 4 if i % 2 else 3)


def dust(P, x, y, n=3):
    for i in range(n): ball(P, x + i * 5 - n * 2.5, y - (i % 2), 2.4, 1.7, ASH[2:], 0.1)


def legs4(P, xs, base, lift, ramp=CLAY, r=1.6, top=None):
    for i, x in enumerate(xs):
        l = lift[i]; t = -0.25 if i % 2 else 0.0
        limb(P, x, (top if top is not None else base - 7), x + (1 if l else 0), base - 2 - l, r, ramp, t)
        P.rect(x - 1, base - 2 - l, 4, 2, ramp[1 + (i % 2 == 0)])


WALK8 = [(0, (2, 0, 0, 2)), (-1, (3, 0, 0, 3)), (0, (1, 0, 0, 1)), (1, (0, 0, 0, 0)),
         (0, (0, 2, 2, 0)), (-1, (0, 3, 3, 0)), (0, (0, 1, 1, 0)), (1, (0, 0, 0, 0))]


def poses(walk, idle, rest):
    d = {**{str(i): o for i, o in enumerate(walk)}, **{'idle%d' % i: o for i, o in enumerate(idle)}, **rest}
    wk = sorted(k for k in d if k.startswith('wind')); ak = sorted(k for k in d if k.startswith('atk'))
    d['wind'] = d[wk[-1]]; d['atk'] = d[ak[0]]
    return d


# =====================================================================================================================
# SMELTERY
# ---------------------------------------------------------------------------------------------------------------------
# Billet (fights as the Foundry's Kettle: charges down a lane). A fresh-cast iron billet still half in its clay mould:
# a long bar of cooled blue-grey iron, the clay mould clamped over its back in two halves with an iron strap, its cut
# front end still glowing at the core, two eyes burning in the cut face, on four stubby clay legs. It rears back with
# the core flaring, then runs head down.
def billet(P, by=0, legs=(0, 0, 0, 0), core=1, rear=0.0, lunge=0, steam=0, hurt=False):
    x0, base = 6 + lunge, 40
    top = 17 + by
    legs4(P, (x0 + 9, x0 + 15, x0 + 33, x0 + 39), base, legs, CLAY, 1.7, top + 12)
    rbox(P, x0, top + 2, x0 + 48, top + 15, 3.5, STEEL, 0.05)  # the bar
    for x in range(x0 + 3, x0 + 46, 9):  # cooling scale on the bar
        P.px(x, top + 12, STEEL[1]); P.px(x + 1, top + 12, STEEL[1]); P.px(x + 4, top + 13, STEEL[2])
    rbox(P, x0 + 3, top - 4, x0 + 38, top + 6, 3.0, CLAY, 0.1)  # the mould's top half, riding its back
    for x in range(x0 + 4, x0 + 37): P.px(x, top + 6, CLAY[0])  # the parting line
    for sx in (x0 + 11, x0 + 27):  # iron straps over the mould
        for y in range(top - 4, top + 8): P.px(sx, y, IRON[3] if y > top - 3 else IRON[4]); P.px(sx + 1, y, IRON[1])
        P.px(sx, top + 7, IRON[4])
    crack(P, [(x0 + 18, top - 1), (x0 + 19, top), (x0 + 20, top + 1), (x0 + 22, top + 2)], 2 + (core > 1))
    # The head: the bar's front end, swollen and cut square, the hot core showing as a mouth, eyes under an iron brow.
    fx = x0 + 42
    rbox(P, fx, top, fx + 10, top + 17, 2.5, STEEL, 0.15)
    for x in range(fx + 2, fx + 10): P.px(x, top + 4, IRON[1])  # brow
    for ex in (fx + 3, fx + 7):
        for dx in (0, 1):
            if hurt: P.px(ex + dx, top + 6, INK)
            else: hot(P, ex + dx, top + 6, 4 if dx else 3); hot(P, ex + dx, top + 7, 2 + (core > 1))
    for y in range(top + 10, top + 14):
        for x in range(fx + 3, fx + 10):
            edge = y in (top + 10, top + 13) or x == fx + 3
            if edge: P.px(x, y, INK)
            else: hot(P, x, y, min(4, core + (1 if y in (top + 11, top + 12) and x > fx + 5 else 0)))
    for x in range(fx + 4, fx + 10, 2): P.px(x, top + 10, STEEL[4])  # teeth of the cut
    if steam:
        for i in range(steam): puff(P, x0 + 6 - i * 4, top - 4 - i * 2, 2.2 + i * 0.6)
    if rear:
        P2 = shear(P, x0 + 24, rear); P.im, P.p, P.hot = P2.im, P2.p, P2.hot
    if lunge > 2: dust(P, x0 + 2, base - 2, 3)
    return P


BL = (62, 44)
BILLET = poses([dict(by=b, legs=l) for b, l in WALK8],
               [dict(core=c, by=b) for c, b in ((1, 0), (2, 0), (2, 1), (1, 1))],
               {'wind0': dict(rear=-0.05, core=2, steam=1), 'wind1': dict(rear=-0.1, core=3, steam=2, legs=(0, 0, 1, 1)),
                'wind2': dict(rear=-0.14, core=3, steam=3, legs=(0, 0, 2, 2), by=-1),
                'atk0': dict(rear=0.06, lunge=4, core=3, legs=(3, 0, 0, 3)), 'atk1': dict(rear=0.03, lunge=2, core=2, legs=(0, 2, 2, 0)),
                'atk2': dict(core=1), 'hit0': dict(rear=-0.08, core=0, hurt=True), 'hit1': dict(core=1, hurt=True, by=1)})


# ---------------------------------------------------------------------------------------------------------------------
# Tap Pot (fights as the Kiln's Spout: lobs). A smelter's clay crucible on three stubby legs, a long pouring lip on its
# front, molten iron glowing in its mouth, an iron band with a tap plug, eyes on its belly. It leans back to fill its
# lip, then tips forward and throws a gob of melt.
def tap_pot(P, by=0, feet=(0, 0, 0), glow=1, tip=0.0, gob=None, smoke=0, hurt=False):
    cx, base = 19, 48
    top = 12 + by
    for i, fx in enumerate((12, 19, 26)):
        ball(P, fx, base - 2 - feet[i], 3.0, 2.2, CLAY, -0.25 if i == 0 else 0.0)
    column(P, cx, top, base - 4, lambda y: 9.5 - 3.2 * ((y - top) / (base - 4 - top)) ** 1.6 - (1.2 if y < top + 2 else 0), CLAY)
    # The lip, a spout of clay out to the right, molten inside.
    for i in range(7):
        x = cx + 9 + i; y = top + 1 - i // 2
        P.px(x, y + 1, CLAY[3]); P.px(x, y + 2, CLAY[2]); P.px(x, y + 3, CLAY[1])
        if i < 5 and glow: hot(P, x, y, min(4, glow + 1))
        else: P.px(x, y, CLAY[4])
    # The mouth: soot ring and the melt.
    for x in range(-7, 8):
        for y in (top, top + 1):
            if y == top and abs(x) > 6: continue
            m = glow and abs(x) <= 5
            P.px(cx + x, y, EMBER[min(4, glow + (1 if abs(x) < 3 else 0))] if m else INK, m)
    # The band with its tap plug, the eyes and a grim mouth on the belly.
    for x in range(cx - 9, cx + 10):
        P.px(x, top + 7, STEEL[3] if x < cx + 3 else STEEL[2]); P.px(x, top + 8, STEEL[1])
    ball(P, cx + 7, top + 8, 1.7, 1.7, IRON, 0.2)
    ey = top + 13
    for x in range(cx, cx + 9): P.px(x, ey - 2, CLAY[1])
    for ex in (cx + 1, cx + 6):
        if hurt: P.px(ex, ey, INK); P.px(ex + 1, ey, INK)
        else: hot(P, ex, ey, 3); hot(P, ex + 1, ey, 4); hot(P, ex, ey + 1, 2); hot(P, ex + 1, ey + 1, 3)
        P.px(ex - 1 + (ex > cx + 3) * 3, ey - 1, INK); P.px(ex + (ex > cx + 3), ey - 1, INK)
    for x in range(cx + 1, cx + 8): P.px(x, ey + 4 + (x % 3 == 0), INK); P.px(x, ey + 5 + (x % 3 == 0), EMBER[1] if glow else INK, glow > 0)
    crack(P, [(cx - 5, top + 12), (cx - 6, top + 14), (cx - 5, top + 16), (cx - 7, top + 18)], 2 + (glow > 1))
    if smoke:
        for i in range(smoke): puff(P, cx - 2 + i * 3, top - 3 - i * 3, 2.0 + i * 0.5)
    if tip:
        P2 = shear(P, cx, tip); P.im, P.p, P.hot = P2.im, P2.p, P2.hot
    if gob:
        gx, gy, r = gob
        for y in range(int(gy - r) - 1, int(gy + r) + 2):
            for x in range(int(gx - r) - 1, int(gx + r) + 2):
                d = math.hypot(x + 0.5 - gx, y + 0.5 - gy) / r
                if d <= 1: hot(P, x, y, 4 if d < 0.5 else 3 if d < 0.85 else 2)
    return P


TP = (44, 52)
_w3 = [(0, (2, 0, 0)), (-1, (3, 0, 0)), (0, (1, 0, 0)), (1, (0, 0, 0)), (0, (0, 0, 2)), (-1, (0, 0, 3)), (0, (0, 0, 1)), (1, (0, 0, 0))]
TAP = poses([dict(by=b, feet=f) for b, f in _w3],
            [dict(glow=g, by=b, smoke=s) for g, b, s in ((1, 0, 0), (2, 0, 1), (2, 1, 1), (1, 1, 0))],
            {'wind0': dict(tip=-0.06, glow=2, by=1), 'wind1': dict(tip=-0.12, glow=3, by=1, smoke=1),
             'wind2': dict(tip=-0.16, glow=3, by=2, smoke=2),
             'atk0': dict(tip=0.14, glow=3, by=-1, gob=(38, 6, 2.8)), 'atk1': dict(tip=0.07, glow=2, gob=(41, 2, 2.0), smoke=1),
             'atk2': dict(glow=1, smoke=2), 'hit0': dict(tip=-0.1, glow=0, hurt=True), 'hit1': dict(glow=1, hurt=True, by=1)})


# ---------------------------------------------------------------------------------------------------------------------
# Platehand (fights as the Kiln's Crock, the big caster: Ground Pound). A squat clay smith-golem with an iron collar
# and a small head sunk between its shoulders, whose hands are two great plates of cooled iron, as if cast onto its
# wrists. Ground Pound: the plates go up over its head, the seams in its belly glow, and they come down flat on the
# floor in a burst of sparks.
def platehand(P, by=0, legs=(0, 0), arms='down', glow=1, hurt=False, slam=0):
    cx, base = 32, 60
    top = 18 + by
    for i, (lx, l) in enumerate(((cx - 7, legs[0]), (cx + 6, legs[1]))):
        limb(P, lx, top + 28, lx, base - 4 - l, 3.2, CLAY, -0.2 if i == 0 else 0)
        rbox(P, lx - 4, base - 5 - l, lx + 5, base - 1 - l, 1.5, CLAY, 0)
    # Arms first on the far side, then the body, then the near arm.
    def arm(side, near):
        sx, sy = cx + side * 11, top + 8
        if arms == 'down': ex, ey, px, py, pw, ph = cx + side * 16, top + 24, cx + side * 17, top + 29, 12, 10
        elif arms == 'up': ex, ey, px, py, pw, ph = cx + side * 8, top - 10, cx + side * 7, top - 17, 12, 9
        else: ex, ey, px, py, pw, ph = cx + side * 19, top + 30, cx + side * 21, base - 6, 15, 6  # slammed flat
        limb(P, sx, sy, ex, ey, 3.0, CLAY, 0.05 if near else -0.3)
        rbox(P, px - pw / 2, py - ph / 2, px + pw / 2, py + ph / 2, 2.0, STEEL, 0.1 if near else -0.15)
        for x in range(int(px - pw / 2) + 2, int(px + pw / 2) - 1, 4): P.px(x, int(py), STEEL[1])  # rivet row
    arm(-1, False)
    column(P, cx, top, top + 30, lambda y: 13 - 2.5 * abs((y - top - 14) / 15) ** 2, CLAY)  # the barrel body
    for x in range(cx - 12, cx + 13):  # iron collar
        for y in (top, top + 1, top + 2): P.px(x, y, shade(IRON, (x - cx) / 13, -0.4 if y == top else 0.3, 0.8, x, y))
    ball(P, cx + 3, top - 3, 6.0, 5.0, CLAY, 0.25)  # the small head, sunk in
    for x in range(cx + 1, cx + 9): P.px(x, top - 5, CLAY[1])
    for ex in (cx + 2, cx + 6):
        P.px(ex, top - 5, INK); P.px(ex + 1, top - 5 + (ex > cx + 3) * 0, INK)
        if hurt: P.px(ex, top - 3, INK); P.px(ex + 1, top - 3, INK)
        else:
            hot(P, ex, top - 4, 3 + (glow > 1)); hot(P, ex + 1, top - 4, 4); hot(P, ex, top - 3, 2); hot(P, ex + 1, top - 3, 3)
    for x in range(cx + 2, cx + 8): P.px(x, top, INK)
    # Belly seams (the kiln-cracks of its firing) glow brighter as it winds up.
    crack(P, [(cx - 2, top + 9), (cx - 1, top + 11), (cx - 3, top + 13), (cx - 2, top + 15), (cx, top + 17), (cx + 1, top + 19)], 1 + glow)
    crack(P, [(cx + 6, top + 12), (cx + 7, top + 14), (cx + 6, top + 16)], 1 + glow)
    arm(1, True)
    if slam:
        sparks(P, cx - 21, base - 9, 4 + slam * 2, 7, 1); sparks(P, cx + 22, base - 9, 4 + slam * 2, 7, 3)
        dust(P, cx - 22, base - 2, 2); dust(P, cx + 22, base - 2, 2)
    return P


PH = (68, 66)
PLATE = poses([dict(by=b, legs=(l[0], l[3])) for b, l in WALK8],
              [dict(glow=g, by=b) for g, b in ((1, 0), (1, 1), (2, 1), (1, 0))],
              {'wind0': dict(arms='up', glow=2, by=-1), 'wind1': dict(arms='up', glow=3, by=-2),
               'atk0': dict(arms='slam', glow=3, by=2, slam=2), 'atk1': dict(arms='slam', glow=2, by=1, slam=1),
               'hit0': dict(glow=0, hurt=True, by=1), 'hit1': dict(glow=1, hurt=True)})


# ---------------------------------------------------------------------------------------------------------------------
# Flywheel (fights as the Kiln's Wall Crack: stands still, throws off Swarf). A great cooled-iron flywheel on a clay
# housing, its spokes turning, one eye burning in its hub. Its stationary frames turn the wheel a spoke at a time; the
# wind-up spins it to a blur with the rim glowing, the strike flings swarf from the rim.
def flywheel(P, ang=0.0, glow=1, blur=0, fling=0, hurt=False):
    cx, cy, R, base = 25, 24, 17, 56
    # The housing: two clay cheeks on a footing, the axle block between them.
    rbox(P, cx - 15, cy + 8, cx - 8, base - 3, 2.0, CLAY, -0.2)
    rbox(P, cx + 8, cy + 8, cx + 15, base - 3, 2.0, CLAY, 0.0)
    rbox(P, cx - 19, base - 6, cx + 20, base, 2.0, CLAY, 0.05)
    for x in range(cx - 17, cx + 18, 6): P.px(x, base - 3, CLAY[1])
    # The wheel: a thick rim, six spokes, a hub.
    for y in range(cy - R - 1, cy + R + 2):
        for x in range(cx - R - 1, cx + R + 2):
            d = math.hypot(x + 0.5 - cx, y + 0.5 - cy)
            if R - 4 <= d <= R:
                nx, ny = (x + 0.5 - cx) / R, (y + 0.5 - cy) / R
                c = shade(STEEL, nx * 0.8, ny * 0.8, 0.6, x, y, 0.05 if d > R - 2 else -0.15)
                if glow > 1 and d > R - 1.5: hot(P, x, y, min(4, glow - 1 + (int(math.degrees(math.atan2(ny, nx)) + ang * 57) // 30) % 2))
                else: P.px(x, y, c)
    for k in range(6):
        a = ang + k * math.pi / 3
        for r in range(4, R - 3):
            x, y = cx + math.cos(a) * r, cy + math.sin(a) * r
            P.px(x, y, STEEL[3]); P.px(x + 0.6, y + 0.6, STEEL[1])
            if blur:
                for b in range(1, blur + 1):
                    a2 = a - b * 0.18; P.px(cx + math.cos(a2) * r, cy + math.sin(a2) * r, STEEL[2] if b == 1 else STEEL[1])
    # Rim teeth (it bites swarf off whatever it turns against).
    for k in range(12):
        a = ang * 0.5 + k * math.pi / 6
        P.px(cx + math.cos(a) * (R + 1), cy + math.sin(a) * (R + 1), STEEL[4])
    ball(P, cx, cy, 4.5, 4.5, IRON, 0.25)  # the hub
    if hurt: P.px(cx, cy, INK); P.px(cx + 1, cy, INK)
    else:
        P.px(cx - 1, cy - 2, INK); P.px(cx + 2, cy - 2, INK)
        hot(P, cx, cy, 4); hot(P, cx + 1, cy, 3); hot(P, cx, cy + 1, 2)
    if fling:
        for i in range(3 + fling * 2):
            a = -0.4 + i * 0.5; r = R + 3 + (i % 3) * 2
            P.px(cx + math.cos(a) * r, cy + math.sin(a) * r, STEEL[5]); hot(P, cx + math.cos(a) * (r + 1), cy + math.sin(a) * (r + 1), 3)
    return P


FW = (52, 58)
FLYW = poses([dict(ang=i * math.pi / 12, glow=1 + (i % 4 == 2)) for i in range(8)],
             [dict(ang=i * math.pi / 24, glow=1) for i in range(4)],
             {'wind0': dict(ang=0.2, glow=2, blur=1), 'wind1': dict(ang=0.6, glow=3, blur=2), 'wind2': dict(ang=1.0, glow=3, blur=3),
              'atk0': dict(ang=1.4, glow=3, blur=2, fling=2), 'atk1': dict(ang=1.7, glow=2, blur=1, fling=1),
              'hit0': dict(ang=0.1, glow=0, hurt=True), 'hit1': dict(ang=0.15, glow=1, hurt=True)})


# ---------------------------------------------------------------------------------------------------------------------
# Swarf (the Flywheel's swarm): a curl of iron shaving, sharp-edged, blued, with two eyes in its curl. It springs along.
def swarf(P, by=0, coil=0, bite=0, hurt=False):
    cx, cy = 11, 11 + by
    for i in range(46):
        t = i / 45; a = -0.6 + t * 5.4 + coil * 0.15; r = 8.5 - t * 6.2
        x, y = cx + math.cos(a) * r, cy + math.sin(a) * r * 0.85
        for w in range(2): P.px(x, y + w, STEEL[4 - w - (1 if math.sin(a) > 0 else 0)])
    P.px(cx + 8, cy - 4, STEEL[5]); P.px(cx + 9, cy - 5, STEEL[5])  # the sharp tip
    if bite: P.px(cx + 10, cy - 5, STEEL[5]); P.px(cx + 11, cy - 6, STEEL[4])
    for x in (cx - 1, cx + 2):
        if hurt: P.px(x, cy, INK)
        else: hot(P, x, cy, 4)
    for x in (cx - 3, cx + 4): P.px(x, cy + 8 - (by < 0), STEEL[2]); P.px(x, cy + 9 - (by < 0), STEEL[1])  # little feet
    return P


SW = (24, 24)
SWARF = poses([dict(by=b, coil=c) for b, c in ((0, 0), (-1, 1), (-2, 2), (-1, 1), (0, 0), (-1, -1), (-2, -2), (-1, -1))],
              [dict(coil=c) for c in (0, 1, 0, -1)],
              {'wind0': dict(by=1, coil=2), 'atk0': dict(by=-3, coil=-2, bite=1), 'atk1': dict(by=-1, bite=1),
               'hit0': dict(hurt=True, by=1), 'hit1': dict(hurt=True)})


# =====================================================================================================================
# FLUE
# ---------------------------------------------------------------------------------------------------------------------
# Soot Brush (fights as the Kiln's Hound: a red lunge line). A chimney sweep's brush run wild: a long body of bristling
# soot, a clay ferrule for a head with ember eyes and a mouth of bristles, its handle trailing behind as a tail, on
# four thin clay legs. It shakes soot when it stops; for the lunge it crouches with the bristles standing up, then
# throws itself forward in a cloud.
def soot_brush(P, by=0, legs=(0, 0, 0, 0), bristle=0, rear=0.0, lunge=0, cloud=0, jaw=0, hurt=False):
    x0, base = 8 + lunge, 40
    cy = 22 + by
    legs4(P, (x0 + 10, x0 + 15, x0 + 30, x0 + 35), base, legs, CLAY, 1.3, cy + 5)
    # The handle tail: a long clay-and-wood stick out of the back, tipped up.
    for i in range(12):
        x = x0 + 3 - i; y = cy - 1 - i * 0.45
        P.px(x, y, SAND[3]); P.px(x, y + 1, SAND[1])
    ball(P, x0 - 9, cy - 6.5, 1.6, 1.6, SAND, 0.2)
    # The body: a mass of soot bristles, spiky at the edge.
    for y in range(cy - 11, cy + 9):
        for x in range(x0, x0 + 38):
            u, v = (x + 0.5 - (x0 + 19)) / 19, (y + 0.5 - cy) / (7.5 + bristle)
            spike = 0.16 * math.sin(x * 2.3 + y * 1.7) + 0.1 * math.sin(x * 5.1)
            d2 = u * u + v * v
            if d2 > 1 + spike: continue
            k = shade(SOOT, u * 0.8, v * 0.8, math.sqrt(max(0.05, 1 - min(1, d2))), x, y, 0.0)
            if (x * 7 + y * 3) % 11 == 0: k = SOOT[min(5, SOOT.index(k) + 1)] if k in SOOT else k
            P.px(x, y, k)
    for i in range(9):  # bristle tips standing out from the top
        x = x0 + 4 + i * 4; P.px(x, cy - 8 - bristle - (i % 2), SOOT[3]); P.px(x + 1, cy - 9 - bristle * 2 + (i % 2), SOOT[2])
    # The ferrule head: a clay cuff with an iron band, eyes, a bristled mouth.
    hx = x0 + 36
    rbox(P, hx - 2, cy - 7, hx + 9, cy + 6, 2.5, CLAY, 0.15)
    for y in range(cy - 7, cy + 6): P.px(hx, y, IRON[3]); P.px(hx + 1, y, IRON[1])
    if hurt: P.px(hx + 4, cy - 2, INK); P.px(hx + 7, cy - 2, INK)
    else:
        P.px(hx + 3, cy - 4, INK); P.px(hx + 4, cy - 4, INK); P.px(hx + 8, cy - 4, INK)
        hot(P, hx + 4, cy - 2, 4); hot(P, hx + 3, cy - 2, 3); hot(P, hx + 7, cy - 2, 4)
    for x in range(hx + 3, hx + 10):  # the mouth: bristle teeth over a dark gape
        P.px(x, cy + 2 + jaw, INK)
        if jaw: P.px(x, cy + 1, EMBER[2] if x % 2 else INK, x % 2 == 1)
        if x % 2: P.px(x, cy + 3 + jaw, SOOT[4])
    if cloud:
        for i in range(cloud + 1): ball(P, x0 - 2 - i * 4, cy + 4 - i * 2, 3.0 + i * 0.5, 2.4 + i * 0.4, SOOT[1:], 0.05)
    if rear:
        P2 = shear(P, x0 + 20, rear); P.im, P.p, P.hot = P2.im, P2.p, P2.hot
    return P


SB = (66, 46)
BRUSH = poses([dict(by=b, legs=l, bristle=(i % 2)) for i, (b, l) in enumerate(WALK8)],
              [dict(bristle=b, by=y) for b, y in ((0, 0), (1, 0), (1, 1), (0, 1))],
              {'wind0': dict(rear=-0.05, bristle=1, legs=(0, 0, 1, 1)), 'wind1': dict(rear=-0.1, bristle=2, legs=(0, 0, 2, 2), jaw=1),
               'wind2': dict(rear=-0.13, bristle=3, legs=(0, 0, 2, 2), jaw=1, by=1),
               'atk0': dict(rear=0.06, lunge=5, legs=(3, 0, 0, 3), jaw=1, cloud=2), 'atk1': dict(rear=0.03, lunge=3, legs=(0, 2, 2, 0), cloud=1),
               'atk2': dict(cloud=1), 'hit0': dict(rear=-0.08, hurt=True, bristle=2), 'hit1': dict(hurt=True, by=1)})


# ---------------------------------------------------------------------------------------------------------------------
# Crier (fights as the Foundry's Glass Warden: Mirror Ward). The Regent's town crier, a clay figure shaped like a great
# bell (its robe is the bell, soot violet with a brass hem), a small clay head under a three-cornered hat, a brass
# handbell in one hand and a scroll of orders in the other. It waddles; for Mirror Ward it lifts the bell and rings, and
# rings of sound stand round it.
def crier(P, by=0, feet=(0, 0), bell='side', ring=0, tilt=0, hurt=False):
    cx, base = 24, 62
    top = 20 + by
    for i, (fx, l) in enumerate(((cx - 5, feet[0]), (cx + 5, feet[1]))):
        rbox(P, fx - 3, base - 4 - l, fx + 4, base - l, 1.5, CLAY, -0.2 if i == 0 else 0)
    # Far arm with the scroll.
    limb(P, cx - 9, top + 10, cx - 13, top + 19, 2.0, PLUM, -0.3)
    rbox(P, cx - 17, top + 17, cx - 11, top + 26, 1.0, SAND, 0.2)
    for y in range(top + 19, top + 25, 2): P.px(cx - 15, y, SAND[1]); P.px(cx - 14, y, SAND[1])
    # The bell robe: narrow at the shoulders, flaring to a lip, with a brass hem and a row of buttons.
    column(P, cx, top + 4, base - 4, lambda y: 7.5 + 7.5 * ((y - top - 4) / (base - 8 - top)) ** 2.2, PLUM)
    for x in range(cx - 16, cx + 17):
        for y in (base - 6, base - 5):
            hw = 7.5 + 7.5 * ((y - top - 4) / (base - 8 - top)) ** 2.2
            if abs(x + 0.5 - cx) <= hw: P.px(x, y, shade(GOLD, (x - cx) / hw, -0.3 if y == base - 6 else 0.4, 0.8, x, y))
    for y in range(top + 9, base - 8, 5): P.px(cx + 3, y, GOLD[4]); P.px(cx + 3, y + 1, GOLD[2])
    # Clay collar and head, hat.
    ball(P, cx + 1, top + 3, 7.0, 2.5, SAND, 0.2)
    ball(P, cx + 2, top - 3, 5.0, 5.0, CLAY, 0.25)
    for x in range(cx - 6, cx + 10): P.px(x, top - 7, INK); P.px(x, top - 8, PLUM[2] if x < cx + 6 else PLUM[1])
    for x in range(cx - 3, cx + 7):
        for y in range(top - 12, top - 8): P.px(x, y, shade(PLUM, (x - cx - 2) / 5, (y - top + 10) / 3, 0.7, x, y))
    P.px(cx + 8, top - 9, GOLD[4]); P.px(cx - 5, top - 9, GOLD[3])  # the hat's brass points
    if hurt: P.px(cx + 3, top - 3, INK); P.px(cx + 6, top - 3, INK)
    else:
        hot(P, cx + 3, top - 3, 3); hot(P, cx + 4, top - 3, 4); hot(P, cx + 6, top - 3, 4)
        for x in range(cx + 3, cx + 7): P.px(x, top + (1 if ring else 0), INK)  # mouth (open when it rings)
        if ring: P.px(cx + 4, top - 1 + 1, EMBER[1])
    # Near arm with the handbell.
    if bell == 'side': hx, hy = cx + 11, top + 16
    elif bell == 'up': hx, hy = cx + 10, top - 12
    else: hx, hy = cx + 15, top + 2  # thrust forward
    limb(P, cx + 7, top + 8, hx, hy + 3, 2.0, PLUM, 0.1)
    P.px(hx, hy - 3, IRON[4]); P.px(hx, hy - 2, IRON[3])
    column(P, hx, hy - 1, hy + 4, lambda y: 1.5 + (y - hy + 1) * 0.7, GOLD, 0.15)
    P.px(hx, hy + 5, IRON[2])
    if ring:
        for k in range(1, ring + 1):
            rr = 5 + k * 5
            for a in range(-60, 61, 12):
                r = math.radians(a)
                P.px(hx + math.cos(r) * rr, hy + math.sin(r) * rr, GOLD[4] if k == 1 else SAND[5])
                P.px(hx - math.cos(r) * rr, hy + math.sin(r) * rr, GOLD[3] if k == 1 else SAND[4])
    if tilt:
        P2 = shear(P, cx, tilt * 0.05); P.im, P.p, P.hot = P2.im, P2.p, P2.hot
    return P


CR = (60, 70)
CRIER = poses([dict(by=b, feet=f, tilt=t) for b, f, t in
               ((0, (0, 0), 0), (-1, (2, 0), -1), (-1, (3, 0), -1), (0, (1, 0), 0),
                (0, (0, 0), 0), (-1, (0, 2), 1), (-1, (0, 3), 1), (0, (0, 1), 0))],
              [dict(by=b) for b in (0, 0, 1, 1)],
              {'wind0': dict(bell='up', by=-1), 'wind1': dict(bell='up', ring=1, by=-1), 'wind2': dict(bell='up', ring=2, by=-2),
               'atk0': dict(bell='fwd', ring=2), 'atk1': dict(bell='fwd', ring=1), 'atk2': dict(bell='side'),
               'hit0': dict(hurt=True, tilt=-2), 'hit1': dict(hurt=True, by=1)})


# ---------------------------------------------------------------------------------------------------------------------
# Beadle (fights as the Kiln's Crock, the big caster: Ground Pound). The Regent's enforcer: a broad clay officer in a
# soot violet greatcoat with brass buttons, a tall chimney hat that smokes, a heavy iron-headed staff of office. Ground
# Pound: he hoists the staff in both hands overhead and brings it down; the floor spits sparks.
def beadle(P, by=0, legs=(0, 0), staff='hold', smoke=1, glow=1, hurt=False, slam=0):
    cx, base = 30, 66
    top = 26 + by
    for i, (lx, l) in enumerate(((cx - 6, legs[0]), (cx + 6, legs[1]))):
        limb(P, lx, top + 28, lx, base - 4 - l, 2.8, SOOT, -0.2 if i == 0 else 0)
        rbox(P, lx - 3, base - 4 - l, lx + 5, base - l, 1.3, SOOT, 0.1)
    # The coat: broad shoulders, a skirt flaring over the legs.
    column(P, cx, top, top + 30, lambda y: 11 + 2.5 * ((y - top) / 30) ** 1.5 - (2.5 if y < top + 2 else 0), PLUM)
    for y in range(top + 4, top + 28, 5): P.px(cx + 4, y, GOLD[4]); P.px(cx + 4, y + 1, GOLD[2]); P.px(cx - 2, y, GOLD[3])
    for x in range(cx - 11, cx + 12): P.px(x, top + 16, INK2); P.px(x, top + 17, SAND[2] if abs(x - cx) < 2 else PLUM[0])  # belt
    rbox(P, cx - 1, top + 15, cx + 3, top + 19, 0.8, GOLD, 0.3)
    # Head, jowls, chimney hat.
    ball(P, cx + 3, top - 4, 6.0, 5.5, CLAY, 0.25)
    for x in range(cx - 4, cx + 11): P.px(x, top - 8, INK); P.px(x, top - 9, SOOT[3])  # brim
    rbox(P, cx - 2, top - 21, cx + 8, top - 9, 1.0, SOOT, 0.1)
    for x in range(cx - 2, cx + 8): P.px(x, top - 12, PLUM[3]); P.px(x, top - 11, PLUM[2])  # hat band
    for x in range(cx - 1, cx + 7): P.px(x, top - 21, INK)
    if glow: hot(P, cx + 2, top - 21, 2); hot(P, cx + 3, top - 21, 3)
    for i in range(smoke): puff(P, cx + 2 - i * 2, top - 25 - i * 4, 2.0 + i * 0.6)
    for x in range(cx + 2, cx + 10): P.px(x, top - 6, CLAY[1])
    if hurt: P.px(cx + 4, top - 4, INK); P.px(cx + 8, top - 4, INK)
    else:
        hot(P, cx + 4, top - 4, 3); hot(P, cx + 5, top - 4, 4); hot(P, cx + 8, top - 4, 4)
        for x in range(cx + 3, cx + 9): P.px(x, top, INK)
    # The staff and the arms holding it.
    if staff == 'hold': sx0, sy0, sx1, sy1, hx, hy = cx + 14, base - 2, cx + 14, top - 10, cx + 13, top + 12
    elif staff == 'up': sx0, sy0, sx1, sy1, hx, hy = cx - 8, top - 16, cx + 14, top - 26, cx + 4, top - 18
    else: sx0, sy0, sx1, sy1, hx, hy = cx + 6, top + 8, cx + 24, base - 4, cx + 12, top + 14  # slammed
    P.line(sx0, sy0, sx1, sy1, SAND[2]); P.line(sx0, sy0 + 1, sx1, sy1 + 1, SAND[1])
    ball(P, sx1, sy1, 3.2, 3.2, IRON, 0.2)
    for d in (-1, 1): P.px(sx1 + d * 3, sy1, IRON[4])
    if staff == 'hold':
        limb(P, cx + 9, top + 3, hx, hy, 2.4, PLUM, 0.1)
    else:
        limb(P, cx - 8, top + 3, hx - 4, hy + 2, 2.4, PLUM, -0.2); limb(P, cx + 9, top + 3, hx, hy, 2.4, PLUM, 0.1)
    ball(P, hx, hy, 2.2, 2.2, CLAY, 0.2)
    if slam: sparks(P, sx1, sy1, 4 + slam * 2, 7, 2); dust(P, sx1 - 2, base - 2, 3)
    return P


BD = (68, 76)
BEADLE = poses([dict(by=b, legs=(l[0], l[3])) for b, l in WALK8],
               [dict(smoke=s, by=b) for s, b in ((1, 0), (2, 0), (2, 1), (1, 1))],
               {'wind0': dict(staff='up', by=-1, smoke=2), 'wind1': dict(staff='up', by=-2, smoke=2, glow=2),
                'atk0': dict(staff='slam', by=1, slam=2, glow=2), 'atk1': dict(staff='slam', by=1, slam=1),
                'hit0': dict(hurt=True, by=1, smoke=0), 'hit1': dict(hurt=True, smoke=1)})


# ---------------------------------------------------------------------------------------------------------------------
# Damper (fights as the Foundry's Twin Jug: two halves, the Rekindle). The flue's damper plate, a round soot-iron disc
# split down its spindle: each half walks on two clay legs, flat face forward, eyes in the plate and the fire it held
# back glowing along the split. Half A carries the turning handle, half B the spindle. It rears back with the split
# blazing, then lunges and spits embers.
def damper(P, b=False, by=0, feet=(0, 0), glow=1, rear=0.0, spray=0, hurt=False):
    cx, cy, R, base = 18, 22 + by, 13, 46
    for i, (fx, l) in enumerate(((cx - 4, feet[0]), (cx + 4, feet[1]))):
        limb(P, fx, cy + 9, fx, base - 3 - l, 1.6, CLAY, -0.2 if i == 0 else 0)
        P.rect(fx - 2, base - 3 - l, 5, 2, CLAY[1 + i])
    # The half disc: A keeps the left half (flat edge on the right, facing the foe), B the right half.
    for y in range(cy - R, cy + R + 1):
        for x in range(cx - R, cx + R + 1):
            dx, dy = x + 0.5 - cx, y + 0.5 - cy; d = math.hypot(dx, dy)
            if d > R or (dx > 1.5 if not b else dx < -1.5): continue
            P.px(x, y, shade(IRON, dx / R * 0.8, dy / R * 0.8, 0.6, x, y, 0.1 if d < R - 2 else -0.05))
    for a in range(0, 360, 30):  # rivet ring
        r = math.radians(a); x, y = cx + math.cos(r) * (R - 3), cy + math.sin(r) * (R - 3)
        if (x - cx < 0) != b: P.px(x, y, IRON[5])
    # The split: the fire behind the plate along the cut edge.
    ex = cx + (1 if not b else -2)
    for y in range(cy - R + 2, cy + R - 1):
        hot(P, ex, y, min(4, glow + (1 if abs(y - cy) < 4 else 0))); P.px(ex + (1 if not b else -1), y, INK)
    if not b:  # the handle: an iron crank on the back edge
        P.line(cx - R, cy - 2, cx - R - 4, cy - 6, IRON[3]); ball(P, cx - R - 4, cy - 7, 1.6, 1.6, SAND, 0.2)
    else:  # the spindle through the top and bottom
        P.line(cx, cy - R - 3, cx, cy - R, IRON[4]); P.line(cx, cy + R, cx, cy + R + 2, IRON[2])
    fx = cx - 6 if not b else cx + 3
    if hurt: P.px(fx, cy - 3, INK); P.px(fx + 3, cy - 3, INK)
    else:
        P.px(fx - 1, cy - 5, INK); P.px(fx + 4, cy - 5, INK)
        hot(P, fx, cy - 3, 4); hot(P, fx + 1, cy - 3, 3); hot(P, fx + 3, cy - 3, 4)
        for x in range(fx, fx + 4): P.px(x, cy + 2, INK)
    if rear:
        P2 = shear(P, cx - 4, rear); P.im, P.p, P.hot = P2.im, P2.p, P2.hot
    if spray: sparks(P, cx + 10, cy - 2, 3 + spray * 2, 6, 5)
    return P


DP = (40, 50)
_dp_walk = [dict(by=b, feet=f) for b, f in
            ((0, (2, 0)), (-1, (3, 0)), (0, (1, 0)), (1, (0, 0)), (0, (0, 2)), (-1, (0, 3)), (0, (0, 1)), (1, (0, 0)))]
DAMPER = poses(_dp_walk, [dict(glow=g, by=b) for g, b in ((1, 0), (2, 0), (2, 1), (1, 1))],
               {'wind0': dict(rear=-0.08, glow=2), 'wind1': dict(rear=-0.16, glow=3, by=-1), 'wind2': dict(rear=-0.22, glow=3, by=-2),
                'atk0': dict(rear=0.12, glow=3, by=-1, spray=2), 'atk1': dict(rear=0.06, glow=2, spray=1), 'atk2': dict(glow=1),
                'hit0': dict(rear=-0.12, glow=0, hurt=True), 'hit1': dict(glow=1, hurt=True, by=1)})


sets = [
    ('BILLET_KIT', build('billetClay', frames(*BL, billet, BILLET), [])),
    ('TAP_POT_KIT', build('tapPotClay', frames(*TP, tap_pot, TAP), [])),
    ('PLATEHAND_KIT', build('platehandClay', frames(*PH, platehand, PLATE), [])),
    ('FLYWHEEL_KIT', build('flywheelClay', frames(*FW, flywheel, FLYW), [])),
    ('SWARF_KIT', build('swarfClay', frames(*SW, swarf, SWARF), [])),
    ('SOOT_BRUSH_KIT', build('sootBrushClay', frames(*SB, soot_brush, BRUSH), [])),
    ('CRIER_KIT', build('crierClay', frames(*CR, crier, CRIER), [])),
    ('BEADLE_KIT', build('beadleClay', frames(*BD, beadle, BEADLE), [])),
    ('DAMPER_KIT', build('damperClay', frames(*DP, damper, DAMPER), [])),
    ('DAMPER_B_KIT', build('damperClayB', frames(*DP, lambda P, **o: damper(P, b=True, **o), DAMPER), [])),
]

ts = ['// Generated by tools/kit/raidsdrawn.py, do not edit. The Smeltery\'s and the Flue\'s own foes, pixel art drawn in code',
      '// (no free sprite fitted; docs/art/smeltery-flue-foes/README.md), in the glaze palette (tools/kit/glaze.py).',
      '// Two chars a pixel (palette index in KIT_CH), "~" + two chars = a run of transparent pixels.',
      "import type { KitSet } from './kit';"]
sheet = []
for var, (name, W, H, pal, out) in sets:
    ts.append('export const %s: KitSet = %s;' % (var, json.dumps({'w': W, 'h': H, 'pal': pal, 'frames': {k: v[0] for k, v in out.items()}})))
    sheet.append((var, out)); print(var, W, H, len(pal), len(out))
open(sys.argv[1], 'w').write('\n'.join(ts) + '\n')


def contact(path, S, keys=None):
    rows = [[c for k, (_, c) in out.items() if keys is None or k in keys] for _, out in sheet]
    Wc = max(sum(c.width * S + 6 for c in r) for r in rows) + 10; Hc = sum(max(c.height for c in r) * S + 10 for r in rows) + 10
    cv = Image.new('RGB', (Wc, Hc), (74, 60, 50)); y = 10
    for r in rows:
        x = 10
        for c in r:
            c2 = c.resize((c.width * S, c.height * S), Image.NEAREST); cv.paste(c2, (x, y), c2); x += c2.width + 6
        y += max(c.height for c in r) * S + 10
    cv.save(path)


contact(sys.argv[2], 3)
if len(sys.argv) > 3: contact(sys.argv[3], 4, {'0', 'idle0', 'wind', 'atk', 'hit0'})
