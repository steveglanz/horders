# Builds client/hd2d/beastsdrawn.ts: foes that read as stock animals or beasts, redrawn as clay and iron things
# (roadmap batch 14 fix step 6a, polish.md P2 material rule). They wore free-kit animals (client/hd2d/kitsprites.ts):
# the Foundry's Kettle a brown werewolf and its Ballast a minotaur. Each is drawn here as the pottery its name and its
# old 2D body (client/textures.ts drawKettle / drawBallast) already describe, with tools/kit/raidsdrawn.py's helpers
# (Pix, shade, ball, column, rbox, limb, shear, the ink outline): the glaze palette (tools/kit/glaze.py), light from the
# top left with a little ordered dither, a glaze sheen on the lit edge, a 1 px ink outline, facing right, full frame
# sets (walk 0-7, idle0-3, wind0.., atk0.., hit0-1, plus the one-frame `wind`/`atk` older code reads). The Foundry's
# two accents (rust, verdigris; client/style.ts ACCENTS) are drawn in, as the kit sets had them.
# usage: python3 -I tools/kit/beastsdrawn.py client/hd2d/beastsdrawn.ts <contact-sheet.png> [<key-frames.png>]
import sys, os, json, math
_here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, _here)
_src = open(os.path.join(_here, 'raidsdrawn.py')).read()
_argv = sys.argv
__file__ = os.path.join(_here, 'raidsdrawn.py')
exec(_src[:_src.index('\n# =====')])  # + rbox, limb, eyes, sparks, dust, legs4, WALK8, poses, finish (sheen on every ramp)
sys.argv = _argv
from glaze import RG, INK
from PIL import Image

RUST, VERD = RG['rust'], RG['verdigris']
SHEEN = (CLAY, IRON, ASH, SAND, STEEL, RUST, VERD)


def stamp(P, src):
    P.im, P.p, P.hot = src.im, src.p, src.hot


# =====================================================================================================================
# HAMMERDEEP
# ---------------------------------------------------------------------------------------------------------------------
# Anvil Guard (caster: Ground Pound, a cast you Quench; fights as the Kiln's Crock). The Iron Uncle's pride (world.md):
# a broad clay brute of Court terracotta fitted with stolen Wick iron a size too big. A blued-steel bucket helm sits low
# and tipped forward over a fanged clay jaw, fire behind its eye slit and a crest blade on top; a three-lame pauldron
# and spike on its back shoulder, a strap across its chest, a riveted iron belt with a brass buckle, iron sabatons, the
# fire of the kiln showing through cracks in its clay. Its front fist is a whole anvil, horn forward. Ground Pound: it
# heaves the anvil up over its helm (the cast), then brings it down into the floor in sparks and a ring of dust.
def anvil(P, ax, ay, hot_face=0):
    """An anvil, face top at (ax, ay), horn pointing right: polished face, stepped waist, wide foot, heel at the back."""
    rbox(P, ax - 9, ay, ax + 8, ay + 5, 1.5, IRON, 0.15)  # the face block
    for x in range(ax - 8, ax + 8): P.px(x, ay, IRON[5] if (x - ax) % 5 else SAND[5])  # the polished face
    for i in range(9):  # the horn, tapering forward and a touch down
        r = 2.3 - i * 0.24
        ball(P, ax + 8 + i, ay + 2 + i * 0.12, max(0.6, r), max(0.6, r * 0.9), IRON, 0.1)
    rbox(P, ax - 11, ay, ax - 7, ay + 3, 1.0, IRON, 0.0)  # the heel
    rbox(P, ax - 5, ay + 5, ax + 5, ay + 9, 1.2, IRON, -0.15)  # the waist
    rbox(P, ax - 8, ay + 8, ax + 7, ay + 12, 1.4, IRON, -0.05)  # the foot
    P.px(ax - 6, ay + 9, IRON[5]); P.px(ax + 4, ay + 9, IRON[4])
    for x in range(ax - 4, ax + 3, 3): P.px(x, ay + 3, IRON[1])  # hammer pocks in the side
    if hot_face:
        for x in range(ax - 6, ax + 6, 2): hot(P, x, ay, 3 + (x % 4 == 0)); 
        for x in range(ax - 5, ax + 5, 3): hot(P, x, ay - 1, 2)


def anvil_guard(P, by=0, feet=(0, 0), arm=0, back=0, glow=1, slam=0, ring=0, lean=0.0, hurt=False):
    cx, base = 30, 77
    top = 38 + by
    # Clay legs in iron sabatons.
    for i, (fx, t) in enumerate(((cx - 10, -0.25), (cx + 3, 0.0))):
        l = feet[i]
        rbox(P, fx + 1, top + 20, fx + 8, base - 6 - l, 2.5, CLAY, t)
        rbox(P, fx - 1, base - 8 - l, fx + 11, base - l, 2.2, IRON, t)
        P.px(fx + 1, base - 7 - l, IRON[5]); P.px(fx + 5, base - 6 - l, IRON[4])
    # The back arm: clay down to an iron cuff and a clay fist (0 at its side, 1 braced forward, 2 up beside the anvil).
    BF = {0: (-17, 22), 1: (-14, 12), 2: (-1, -12)}[back]
    sx, sy = cx - 12, top + 4
    fx, fy = cx + BF[0], top + BF[1]
    limb(P, sx, sy, (sx + fx) / 2 - 1, (sy + fy) / 2, 4.0, CLAY, -0.3)
    limb(P, (sx + fx) / 2 - 1, (sy + fy) / 2, fx, fy, 3.4, CLAY, -0.3)
    rbox(P, fx - 4, fy - 4, fx + 4, fy, 1.2, IRON, -0.2)
    ball(P, fx, fy + 2, 3.6, 3.4, CLAY, -0.2)
    # The torso: broad fired-clay shoulders narrowing to the belt.
    def half(y):
        t = (y - top) / 22
        return 15.5 - 5.0 * max(0.0, t - 0.25) ** 1.2 if t > 0.08 else 12 + 44 * t
    column(P, cx + lean, top - 1, top + 22, half, CLAY, 0.05)
    crack(P, [(cx - 8, top + 8), (cx - 7, top + 9), (cx - 7, top + 10), (cx - 6, top + 11), (cx - 6, top + 12), (cx - 5, top + 14)], 2 + (glow > 1))
    crack(P, [(cx + 7, top + 13), (cx + 8, top + 14), (cx + 8, top + 15), (cx + 9, top + 16)], 2 + (glow > 1))
    # The strap across the chest, back shoulder to front hip, riveted.
    for i in range(20):
        x, y = cx - 11 + i * 1.05 + lean, top + 2 + i * 0.85
        if P.on(x, y): P.px(x, y, IRON[3]); P.px(x, y + 1, IRON[1])
        if i % 6 == 3: P.px(x, y, IRON[5])
    # The belt: a band of iron, rivets and a brass buckle.
    rbox(P, cx - 12 + lean, top + 18, cx + 13 + lean, top + 23, 1.2, IRON, 0.0)
    for x in range(int(cx - 10), int(cx + 12), 4): P.px(x + lean, top + 20, IRON[5]); P.px(x + lean, top + 21, IRON[0])
    rbox(P, cx + 1 + lean, top + 18, cx + 6 + lean, top + 23, 0.8, GOLD, 0.2); P.px(cx + 3 + lean, top + 20, INK)
    # The stolen pauldron on the back shoulder: three blued lames and a spike.
    for i in range(3):
        rbox(P, cx - 17 + lean + i, top - 2 + i * 3, cx - 6 + lean, top + 3 + i * 3, 1.6, STEEL, 0.15 - i * 0.1)
    for j in range(4): P.px(cx - 14 + lean, top - 3 - j, IRON[4] if j < 3 else SAND[5])
    # The front arm: shoulder, elbow, then the anvil that is its fist, held by the heel (0 at its side, 1 lifting,
    # 2 over the helm, held from under its foot, 3 slammed down into the floor).
    AF = {0: (21, 20), 1: (19, 0), 2: (21, -30), 3: (26, 32)}[arm]
    ax, ay = int(cx + AF[0] + slam), int(top + AF[1])
    sx, sy = cx + 7 + lean, top + 7
    ex, ey = (ax - 1, ay + 12) if arm == 2 else (ax - 9, ay + 3)
    mx, my = ((sx + ex) / 2 + 3, (sy + ey) / 2 + 1) if arm == 2 else ((sx + ex) / 2 + 1, (sy + ey) / 2 + 3)
    def front_arm():
        limb(P, sx, sy, mx, my, 3.8, CLAY, 0.0)
        limb(P, mx, my, ex, ey, 3.3, CLAY, 0.0)
        rbox(P, ex - 4, ey - 3, ex + 3, ey + 2, 1.2, IRON, 0.1)  # the iron cuff where clay meets anvil
    front_arm()  # under the jaw and the helm, so the shoulder tucks in beneath them
    # The fanged clay jaw jutting out under the helm: an underbite, fangs up out of a mouth lit by the fire inside.
    ball(P, cx + 10 + lean, top + 4, 7.5, 3.6, CLAY, 0.15)
    for x in range(int(cx + 5), int(cx + 17)):
        if P.on(x + lean, top + 2): P.px(x + lean, top + 2, INK2 if hurt or not glow else EMBER[1 + min(2, glow)], not hurt and glow > 0)
    for i, x in enumerate(range(int(cx + 6), int(cx + 17), 3)):
        P.px(x + lean, top + 3, SAND[5]); P.px(x + lean, top + 2 - (i % 2), SAND[5] if i % 2 else SAND[4])

    # The bucket helm, too big: blued steel, low and tipped forward, a dent, rivets, a glowing slit, a crest blade.
    hx0, hy0 = cx - 6 + lean, top - 18
    rbox(P, hx0, hy0, hx0 + 20, hy0 + 18, 3.0, STEEL, 0.1)
    for x in range(int(hx0) + 1, int(hx0) + 20): P.px(x, hy0 + 17, STEEL[0]); P.px(x, hy0 + 16, STEEL[2])  # the rim
    P.px(hx0 + 5, hy0 + 6, STEEL[1]); P.px(hx0 + 6, hy0 + 7, STEEL[1]); P.px(hx0 + 5, hy0 + 7, STEEL[3])  # a dent
    for x in (hx0 + 3, hx0 + 17): P.px(x, hy0 + 14, IRON[1]); P.px(x, hy0 + 13, STEEL[5])
    sy0 = hy0 + 8
    P.rect(hx0 + 9, sy0, 11, 3, INK)
    for x in range(int(hx0) + 10, int(hx0) + 20):
        if hurt: continue
        hot(P, x, sy0 + 1, 4 if glow > 1 else (3 if x % 2 else 2))
        if glow > 1 and x % 2: hot(P, x, sy0, 3); hot(P, x, sy0 + 2, 2)
    if hurt: P.rect(hx0 + 10, sy0 + 1, 9, 1, STEEL[1])
    for x in range(int(hx0) + 3, int(hx0) + 17):  # the crest blade
        P.px(x, hy0 - 1, IRON[4] if x % 3 else IRON[3]); P.px(x, hy0 - 2 - (hx0 + 6 < x < hx0 + 13), IRON[3])
    anvil(P, ax, ay, hot_face=(arm == 2 and glow > 1))
    if lean: stamp(P, shear(P, cx, lean * 0.02))
    if slam:
        gx = cx + 25 + slam
        for x, y, k in ((gx - 12, base - 1, 4), (gx + 10, base - 2, 3), (gx - 15, base - 4, 2), (gx + 13, base - 4, 3),
                        (gx - 3, base, 4), (gx + 4, base - 1, 3)):
            hot(P, x, y, k)
        dust(P, gx - 9, base - 2, 3); dust(P, gx + 7, base - 3, 2)
    if ring:  # the shockwave rolling out along the floor
        for x in range(4, P.w - 2, 2):
            if not P.on(x, base - 1) and abs(x - cx - 25) > 6: P.px(x, base - 1 - (x % 4 == 0), ASH[3 + (x % 6 == 0)])
    return P


AG = (74, 80)
_ag_walk = [dict(by=b, feet=f) for b, f in
            ((0, (3, 0)), (1, (4, 0)), (0, (1, 0)), (-1, (0, 0)), (0, (0, 3)), (1, (0, 4)), (0, (0, 1)), (-1, (0, 0)))]
ANVIL_GUARD = poses(_ag_walk, [dict(by=b, glow=g) for b, g in ((0, 1), (0, 1), (1, 2), (1, 1))],
                    {'wind0': dict(arm=1, back=1, glow=1, by=1), 'wind1': dict(arm=2, back=2, glow=2, by=-1),
                     'wind2': dict(arm=2, back=2, glow=2, by=-2, feet=(1, 0)),
                     'atk0': dict(arm=3, back=1, glow=2, by=3, slam=1, lean=0.6), 'atk1': dict(arm=3, back=1, glow=1, by=2, ring=1),
                     'atk2': dict(arm=0, glow=1, by=1),
                     'hit0': dict(glow=0, hurt=True, by=-1, lean=-0.5), 'hit1': dict(glow=1, hurt=True, by=1)})


# =====================================================================================================================
# FOUNDRY
# ---------------------------------------------------------------------------------------------------------------------
# Kettle (charger: runs a red lane). A waterlogged clay kettle galloping on four stubby legs, its long spout thrust
# forward like a horn along the lane it runs. Rust glaze over its top half, running in drips; a riveted verdigris hoop
# round the belly; the handle arches over its back as a ridge of clay spines. The lid rattles on a slit of fire, slit
# eyes over the spout and a fanged crack of a mouth under it. It rears back with the lid jumping and steam building,
# then charges head down with steam jetting off the spout and trailing off its back.
def kettle(P, by=0, legs=(0, 0, 0, 0), lid=0, glow=1, rear=0.0, lunge=0, jet=0, trail=1, hurt=False):
    cx, cy, base = 29 + lunge, 27 + by, 42
    rx, ry = 15.0, 11.5
    # The handle over its back, behind everything: an arch of clay with short spines on its crown.
    hx, hy = cx - 5, cy - 9
    for a in range(0, 181, 6):
        r = math.radians(a)
        x, y = hx - math.cos(r) * 9.5, hy - math.sin(r) * 7.5
        P.px(x, y, CLAY[3] if a < 100 else CLAY[2]); P.px(x, y + 1, CLAY[1]); P.px(x + 1, y + 1, CLAY[2])
        if a in (48, 90, 132): P.px(x, y - 1, CLAY[4]); P.px(x, y - 2, CLAY[5])
    # Far legs, then the body, then the near legs.
    xs = (cx - 9, cx - 3, cx + 5, cx + 11)
    for i in (1, 3):
        l = legs[i]; limb(P, xs[i], cy + 7, xs[i] + (1 if l else 0), base - 2 - l, 1.9, CLAY, -0.3)
        P.rect(xs[i] - 1, base - 2 - l, 4, 2, CLAY[1])
    for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
        for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
            dx, dy = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry; d2 = dx * dx + dy * dy
            if d2 > 1: continue
            # Rust glaze over the top half, running down in three drips.
            drip = {cx - 9: 4, cx - 2: 6, cx + 6: 3}
            edge = cy - 1 + max([n for dx0, n in drip.items() if abs(x - dx0) <= 1] or [0])
            ramp = RUST if y < edge else CLAY
            c = shade(ramp, dx, dy, math.sqrt(1 - d2), x, y, -0.1 if ramp is RUST else 0.05)
            if ramp is RUST and y == edge - 1: c = RUST[1]  # the glaze's dark running edge
            P.px(x, y, c)
    for i in (0, 2):
        l = legs[i]; limb(P, xs[i], cy + 7, xs[i] + (1 if l else 0), base - 2 - l, 2.0, CLAY, 0.0)
        P.rect(xs[i] - 1, base - 2 - l, 4, 2, CLAY[2])
    # The verdigris hoop round the belly, riveted.
    hy0 = cy + 6
    for x in range(int(cx - rx), int(cx + rx) + 1):
        if not P.on(x, hy0): continue
        nx = (x + 0.5 - cx) / rx
        P.px(x, hy0, shade(VERD, nx, -0.4, 0.8, x, hy0, 0.15)); P.px(x, hy0 + 1, shade(VERD, nx, 0.4, 0.8, x, hy0 + 1, -0.1))
        if (x - int(cx)) % 5 == 0: P.px(x, hy0, VERD[5])
    # The spout: out of the front low on the belly, thrust forward and up like a horn, tapering to its mouth.
    sx0, sy0 = cx + 11, cy + 1
    tip = (sx0 + 15, sy0 - 7 + (2 if lunge > 2 else 0))
    n = 14
    for i in range(n + 1):
        t = i / n
        x, y = sx0 + (tip[0] - sx0) * t, sy0 + (tip[1] - sy0) * t - math.sin(t * math.pi) * 1.5
        ball(P, x, y, 3.4 - 1.9 * t, 3.0 - 1.6 * t, CLAY, 0.05)
    P.px(tip[0] + 1, tip[1], INK); P.px(tip[0] + 1, tip[1] + 1, INK2)
    for x in range(sx0 + 2, sx0 + 9, 3): P.px(x, sy0 - 2 - (x - sx0) // 3, RUST[3])  # glaze run down the spout
    # The lid on its crown, rattling up on a slit of fire, with a knob.
    ly = cy - ry + 1 - lid
    if lid:
        for x in range(int(cx - 6), int(cx + 5)):
            for y in range(int(ly) + 2, int(cy - ry) + 2):
                if not P.on(x, y): hot(P, x, y, min(4, glow + 1 + (abs(x - cx + 1) < 3)))
    for y in range(int(ly) - 2, int(ly) + 2):
        for x in range(int(cx - 7), int(cx + 6)):
            nx = (x + 0.5 - cx + 0.5) / 6.5; ny = (y - ly) / 2.5
            if nx * nx + max(0, ny) ** 2 * 0.3 > 1: continue
            P.px(x, y, shade(RUST, nx, -0.5 + ny * 0.5, 0.7, x, y, 0.15))
    for x in range(int(cx - 7), int(cx + 6)): P.px(x, int(ly) + 2, RUST[1])
    ball(P, cx - 0.5, ly - 3.5, 1.8, 1.6, CLAY, 0.3)
    # The face, on the front of the body above the spout: an iron-dark brow, slit ember eyes; a fanged crack of a mouth
    # under the spout with the fire behind it.
    ey = cy - 4
    for x in range(int(cx + 5), int(cx + 14)): P.px(x, ey - 2 + (x > cx + 9), INK2)
    for ex in (cx + 6, cx + 11):
        for dx in (0, 1):
            if hurt: P.px(ex + dx, ey, INK)
            else: hot(P, ex + dx, ey, min(4, 3 + dx + (glow > 2) - 1)); hot(P, ex + dx, ey + 1, 2)
    my = cy + 2
    for i, x in enumerate(range(int(cx + 2), int(cx + 9))):
        y = my + (1 if i % 2 else 0)
        if P.on(x, y):
            P.px(x, y, EMBER[1 + min(2, glow)] if glow else INK, glow > 0)
            if i % 2 == 0 and P.on(x, y - 1): P.px(x, y - 1, SAND[5])  # a fang of biscuit clay
    crack(P, [(cx - 8, cy + 1), (cx - 7, cy + 2), (cx - 7, cy + 3), (cx - 6, cy + 5), (cx - 6, cy + 6)], 2 + (glow > 1))
    if rear: stamp(P, shear(P, cx - 6, rear))
    # Steam: a jet off the spout when it charges, a trail off its back as it runs.
    if jet:
        for i in range(jet + 1): puff(P, tip[0] + 3 + i * 3.4, tip[1] - 1 - i * 0.8, 1.6 + i * 0.5, 2)
    for i in range(trail): puff(P, cx - rx - 2 - i * 3.5, cy - 6 - i * 2.2, 2.0 + i * 0.6, 2)
    if lunge > 2: dust(P, cx - 10, base - 2, 3)
    return P


KT = (70, 50)
KETTLE = poses([dict(by=b, legs=l, lid=(i % 2), trail=1 + (i % 4 == 0)) for i, (b, l) in enumerate(WALK8)],
               [dict(lid=l, glow=g, trail=t) for l, g, t in ((0, 1, 1), (1, 1, 1), (1, 2, 2), (0, 1, 1))],
               {'wind0': dict(rear=-0.05, lid=1, glow=2, trail=2), 'wind1': dict(rear=-0.1, lid=2, glow=2, trail=2, legs=(0, 0, 1, 1), jet=1),
                'wind2': dict(rear=-0.14, lid=3, glow=3, trail=3, legs=(0, 0, 2, 2), by=-1, jet=1),
                'atk0': dict(rear=0.08, lunge=4, lid=1, glow=3, legs=(3, 0, 0, 3), jet=3, trail=3),
                'atk1': dict(rear=0.04, lunge=2, lid=1, glow=2, legs=(0, 2, 2, 0), jet=2, trail=2),
                'atk2': dict(lid=0, glow=1, trail=2),
                'hit0': dict(rear=-0.1, lid=2, glow=0, hurt=True, trail=0), 'hit1': dict(lid=1, glow=1, hurt=True, by=1)})


# ---------------------------------------------------------------------------------------------------------------------
# Ballast (brute: slams; the 3D view hangs its anchor beside it). A squat clay hulk sunk in the Foundry's flood, inside
# a riveted iron diving shell: a round helmet with one porthole for a face (two ember eyes peering out of the dark
# glass), a verdigris-green brass rim and bolts, an air hose off its back, a barrel of clay for a body bound in
# verdigris hoops, a chain over its shoulder, iron cuffs on fists like mallets and lead boots. It lifts both fists over
# its helmet and brings them down on the floor.
def ballast(P, by=0, feet=(0, 0), arms=(0, 0), lift=0, slam=0, glow=1, lean=0.0, hurt=False):
    cx, base = 28, 66
    # Lead boots and short clay legs.
    for i, (fx, t) in enumerate(((cx - 9, -0.25), (cx + 3, 0.0))):
        l = feet[i]
        rbox(P, fx + 1, base - 18 + by, fx + 8, base - 5 - l, 2.5, CLAY, t)
        rbox(P, fx - 1, base - 7 - l, fx + 10, base - l, 2.5, IRON, t)
        for x in range(fx + 1, fx + 9, 3): P.px(x, base - 6 - l, IRON[4])
    top = 30 + by
    # The arms: shoulder to fist; a pose sets each fist (arms 0 = down at its side, 1 = raised, 2 = over the helmet,
    # 3 = slammed down in front).
    FIST = {0: (-15, 20), 1: (-15, -6), 2: (-14, -23), 3: (9, 31)}
    FIST_F = {0: (16, 20), 1: (15, -6), 2: (17, -23), 3: (21, 31)}
    def arm(front):
        sx, sy = (cx + 12, top + 3) if front else (cx - 12, top + 3)
        fx, fy = (FIST_F if front else FIST)[arms[1 if front else 0]]
        fx, fy = cx + fx + (slam if front else 0), top + fy
        t = 0.0 if front else -0.3
        limb(P, sx, sy, (sx + fx) / 2, (sy + fy) / 2 + 1, 4.4, CLAY, t)
        limb(P, (sx + fx) / 2, (sy + fy) / 2 + 1, fx, fy - 3, 3.8, CLAY, t)
        rbox(P, fx - 4, fy - 5, fx + 5, fy - 1, 1.5, VERD, t)  # the cuff
        rbox(P, fx - 4, fy - 2, fx + 5, fy + 5, 2.8, IRON, t + 0.05)  # the fist, iron-capped like a mallet
        P.px(fx - 2, fy + 1, IRON[5]); P.px(fx + 2, fy + 1, IRON[4])
    arm(False)
    # The body: a barrel of clay, widest at the belly, bound in two verdigris hoops.
    def half(y):
        t = (y - top) / 24
        return 13.5 - 2.5 * abs(t - 0.45) ** 1.4 * 3
    column(P, cx + lean, top, top + 24, half, CLAY)
    for yb in (top + 7, top + 18):
        hw = half(yb) + 0.6
        for x in range(int(cx + lean - hw), int(cx + lean + hw) + 1):
            nx = max(-0.95, min(0.95, (x + 0.5 - cx - lean) / hw))
            P.px(x, yb, shade(VERD, nx, -0.5, math.sqrt(1 - nx * nx), x, yb, 0.2))
            P.px(x, yb + 1, shade(VERD, nx, 0.5, math.sqrt(1 - nx * nx), x, yb + 1, -0.2))
            if (x - int(cx)) % 4 == 0: P.px(x, yb, VERD[5])
    # The chain over its shoulder, back shoulder down to its front hip.
    for i in range(10):
        t = i / 9; x, y = cx - 10 + 21 * t + lean, top + 1 + 21 * t
        if i % 2: P.px(x, y, IRON[4]); P.px(x + 1, y, IRON[2]); P.px(x, y + 1, IRON[1])
        else: P.px(x - 1, y, IRON[3]); P.px(x + 1, y, IRON[3]); P.px(x, y - 1, IRON[4]); P.px(x, y + 1, IRON[1]); P.px(x, y, INK)
    crack(P, [(cx - 6, top + 11), (cx - 5, top + 12), (cx - 5, top + 13), (cx - 3, top + 14), (cx - 2, top + 15)], 2 + (glow > 1))
    # The air hose off the back of the helmet, looping down to the hoop.
    for a in range(0, 181, 8):
        r = math.radians(a); x, y = cx - 12 + lean - math.sin(r) * 5, top - 5 + a / 180 * 12
        P.px(x, y, IRON[2]); P.px(x - 1, y, IRON[1])
    # The helmet: an iron dome, the porthole set in its front (face right) in a verdigris rim with bolts.
    hx, hy = cx + 1 + lean, top - 8 - lift
    ball(P, hx, hy, 12, 11, IRON, 0.05)
    for x in range(int(hx - 12), int(hx + 13)):  # the collar where it bolts to the body
        if P.on(x, top - 1): P.px(x, top - 1, VERD[2]); P.px(x, top, VERD[1])
    for x in range(int(hx - 11), int(hx + 12), 4): P.px(x, top - 1, VERD[5])
    px_, py_ = hx + 5, hy + 1
    ball(P, px_, py_, 6.2, 6.0, VERD, 0.2)
    for y in range(int(py_ - 5), int(py_ + 6)):
        for x in range(int(px_ - 5), int(px_ + 6)):
            d = math.hypot(x + 0.5 - px_, y + 0.5 - py_)
            if d < 4.3: P.px(x, y, INK if d > 3 or (x + y) % 2 else INK2)
    for a in range(0, 360, 60):
        r = math.radians(a + 30); P.px(px_ + math.cos(r) * 5.4, py_ + math.sin(r) * 5.4, VERD[5])
    for x in range(int(px_ - 3), int(px_ - 1)): P.px(x, py_ - 3, ASH[4])  # a glint on the glass
    for ex in (px_ - 2, px_ + 1):
        if hurt: P.px(ex, py_ + 1, CLAY[2]); P.px(ex + 1, py_ + 1, CLAY[2])
        else: hot(P, ex, py_ + 1, min(4, 2 + glow)); hot(P, ex + 1, py_ + 1, min(4, 3 + (glow > 1))); hot(P, ex + 1, py_, 2 + (glow > 1))
    # A bolt on the crown and the vent on top.
    rbox(P, hx - 2, hy - 14, hx + 3, hy - 10, 1.2, VERD, 0.2)
    arm(True)
    if lean: stamp(P, shear(P, cx, lean * 0.02))
    if slam:
        fx = cx + 22 + slam
        for x, y, k in ((fx - 6, base - 1, 4), (fx + 6, base - 2, 3), (fx - 9, base - 4, 2), (fx + 8, base - 5, 3), (fx, base, 4)):
            hot(P, x, y, k)
        dust(P, fx - 2, base - 2, 3)
    return P


BA = (64, 74)
_ba_walk = [dict(by=b, feet=f, arms=(0, 0), lean=0.0) for b, f in
            ((0, (2, 0)), (1, (3, 0)), (0, (1, 0)), (-1, (0, 0)), (0, (0, 2)), (1, (0, 3)), (0, (0, 1)), (-1, (0, 0)))]
BALLAST = poses(_ba_walk, [dict(by=b, glow=g) for b, g in ((0, 1), (0, 1), (1, 2), (1, 1))],
                {'wind0': dict(arms=(1, 1), glow=2, by=-1), 'wind1': dict(arms=(2, 2), glow=3, by=-2, lift=1),
                 'atk0': dict(arms=(3, 3), glow=3, by=2, slam=1), 'atk1': dict(arms=(3, 3), glow=2, by=1),
                 'hit0': dict(arms=(0, 0), glow=0, hurt=True, lift=1), 'hit1': dict(glow=1, hurt=True, by=1)})


# =====================================================================================================================
# GLAREWELL
# ---------------------------------------------------------------------------------------------------------------------
# Inkpot (swarm; lunges; world bible: a black-glazed pot that is hard to hit in shadow). A small squat pot glazed black
# with the Glarewell's violet sheen running in it, its lip brimming with its own ink, which spills down its sides and
# carries it on four running legs of ink that splash where they land. Two ember eyes in the black glaze over a crack of
# a mouth with needle teeth of biscuit clay; a band of bare clay at its foot where the glaze stopped. It sinks back with
# the ink welling over the lip, then lunges, ink claws flung out ahead of it along the lunge.
INKG = [RG['ink'][0], RG['ink'][0], RG['ink'][1], RG['plum'][0], RG['lens'][1], RG['plum'][2], RG['lens'][3]]  # black glaze, violet sheen
INKF = [RG['ink'][0], RG['ink'][1], RG['plum'][0], RG['plum'][1], RG['lens'][3]]  # wet ink


def inkpot(P, by=0, legs=(0, 0, 0, 0), well=1, jaw=0, lean=0.0, lunge=0, claws=0, splash=0, hurt=False):
    cx, cy, base = 18 + lunge, 16 + by, 28
    rx, ry = 9.5, 7.5
    # Ink streaming off its back as it runs.
    for i, (y, n) in enumerate(((cy - 1, 2), (cy + 3, 3))):
        for j in range(n + abs(legs[0] - legs[1])):
            P.px(cx - rx - 1 - j, y + (1 if (j + i) % 3 == 0 else 0), INKF[1 + (j < 2)])
    # Legs of ink: four tendrils from under the belly, thinning to a splash on the floor; far pair first.
    xs = (cx - 6, cx - 2, cx + 2, cx + 6)
    def leg(i, far):
        l = legs[i]; x0 = xs[i]; fx = x0 + (-2 if i < 2 else 2) + l
        ramp = INKF[:3] if far else INKF[1:]
        limb(P, x0, cy + 5, (x0 + fx) / 2, base - 4 - abs(l) * 0.5, 1.4, ramp, 0.0)
        limb(P, (x0 + fx) / 2, base - 4 - abs(l) * 0.5, fx, base - 2, 1.0, ramp, 0.0)
        for dx in (-1, 0, 1, 2): P.px(fx + dx - 1, base - 1, INKF[1 if far else 2])
    leg(1, True); leg(3, True)
    # The pot: a round black-glazed belly; bare clay at the foot where the glaze stopped.
    for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
        for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
            dx, dy = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry; d2 = dx * dx + dy * dy
            if d2 > 1: continue
            foot = y > cy + ry - 4 - (1 if (x * 3) % 5 == 0 else 0)
            P.px(x, y, shade(CLAY if foot else INKG, dx, dy, math.sqrt(1 - d2), x, y, -0.05 if foot else -0.05))
    # Violet running in the glaze: two streaks down from the shoulder, top left (where the light catches).
    for x0, n in ((cx - 5, 5), (cx - 2, 3)):
        for k in range(n): P.px(x0 - (k > 2), cy - 5 + k, INKG[6] if k < 2 else INKG[5])
    # The neck and lip.
    column(P, cx, cy - ry - 1, cy - ry + 1, lambda y: 4.2, INKG, 0.0)
    ball(P, cx, cy - ry - 1.5, 5.8, 1.5, INKG, 0.1)
    # Ink brimming over the lip, and running down the sides.
    ball(P, cx, cy - ry - 2 - (well > 1), 4.0, 0.8 + well * 0.5, INKF, 0.35)
    for x in range(int(cx - 4), int(cx + 4)): P.px(x, cy - ry - 1, INK)  # the dark of the mouth under the brim
    P.px(cx - 2, cy - ry - 2 - (well > 1), INKF[4]); P.px(cx - 1, cy - ry - 2 - (well > 1), INKF[3])  # wet glint
    if well > 1: P.px(cx - 1, cy - ry - 5 - (well > 2), INKF[4]); P.px(cx, cy - ry - 5 - (well > 2), INKF[3])
    for x0, n in ((cx - 5, 2 + well), (cx + 4, 3 + well), (cx + 1, 1 + well)):
        for k in range(n):
            if P.on(x0, cy - ry - 1 + k): P.px(x0, cy - ry - 1 + k, INKF[1] if k < n - 1 else INKF[3])
    # Face on its front: ember eyes in the black, a crack of a mouth with needle teeth of biscuit clay.
    ey = cy - 2
    for ex in (cx + 3, cx + 7):
        for dx in (0, 1):
            if hurt: P.px(ex + dx, ey, CLAY[3])
            else: hot(P, ex + dx, ey, 3 + dx)
        P.px(ex - 1, ey - 1, INK)
    my = cy + 2
    for i, x in enumerate(range(int(cx + 2), int(cx + 9))):
        if not P.on(x, my): continue
        for k in range(1 + jaw): P.px(x, my + k, INK)
        if i % 2 == 0: P.px(x, my, SAND[5])
        if jaw and i % 2 == 1 and P.on(x, my + jaw + 1): P.px(x, my + jaw, SAND[4])
    leg(0, False); leg(2, False)
    # Ink claws: three tendrils off its front, curled back for the wind-up or flung out along the lunge.
    if claws:
        reach = (-3, 0, 6, 10)[claws] if claws < 4 else 10
        for d in (-1, 0, 1):
            tx, ty = cx + rx + reach, cy + 3 + d * 3 - (2 if claws == 1 else 0)
            P.line(cx + rx - 2, cy + 4, tx, ty, INKF[2]); P.px(tx, ty, INKF[4])
    if lean: stamp(P, shear(P, cx, lean))
    if splash:
        for i in range(splash + 2):
            a = i * 1.1; P.px(cx + rx + 6 + math.cos(a) * (3 + i), base - 3 - abs(math.sin(a)) * (2 + i), INKF[3 + (i % 2)])
    return P


IP = (44, 32)
_ip_legs = [(2, 0, -2, 0), (1, -1, -1, 1), (0, -2, 0, 2), (-1, -1, 1, 1), (-2, 0, 2, 0), (-1, 1, 1, -1), (0, 2, 0, -2), (1, 1, -1, -1)]
INKPOT_P = poses([dict(by=(0, -1, 0, 1)[i % 4], legs=l, well=1 + (i % 2)) for i, l in enumerate(_ip_legs)],
                 [dict(well=w, by=b) for w, b in ((1, 0), (2, 0), (2, 1), (1, 1))],
                 {'wind0': dict(by=1, lean=-0.04, claws=1, well=2), 'wind1': dict(by=2, lean=-0.08, claws=1, well=3, jaw=1),
                  'atk0': dict(lunge=5, lean=0.07, claws=3, jaw=2, legs=(-2, -2, 2, 2), splash=2),
                  'atk1': dict(lunge=3, lean=0.03, claws=2, jaw=1, splash=1), 'atk2': dict(lunge=1, well=1),
                  'hit0': dict(lean=-0.08, well=3, hurt=True), 'hit1': dict(by=1, well=2, hurt=True)})



def ink_frames():
    """The Inkpot's frames with the sheen also on its glaze and ink ramps (only here: the Kettle and the Ballast use
    the second ink step for brows and seams, which must stay dark)."""
    global SHEEN
    old = SHEEN; SHEEN = old + (INKG, INKF)
    try: return frames(*IP, inkpot, INKPOT_P)
    finally: SHEEN = old


sets = [
    ('ANVIL_GUARD_CLAY_KIT', build('anvilGuardClay', frames(*AG, anvil_guard, ANVIL_GUARD), [])),
    ('KETTLE_CLAY_KIT', build('kettleClay', frames(*KT, kettle, KETTLE), [])),
    ('BALLAST_CLAY_KIT', build('ballastClay', frames(*BA, ballast, BALLAST), [])),
    ('INKPOT_CLAY_KIT', build('inkpotClay', ink_frames(), [])),
]

ts = ['// Generated by tools/kit/beastsdrawn.py, do not edit. Foes that wore stock animals or beasts, redrawn in code as clay',
      '// and iron things (roadmap batch 14 fix 6a; docs/art/clay-beasts/README.md), in the glaze palette (tools/kit/glaze.py).',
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
if len(sys.argv) > 3: contact(sys.argv[3], 6, {'0', 'idle0', 'wind', 'atk', 'hit0'})
