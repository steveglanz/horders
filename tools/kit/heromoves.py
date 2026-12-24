# Builds client/hd2d/heromoves.ts: the heroes' own moves (a real dodge roll, one pose set per ability button, the
# Slagbinder's stride), made from the pixels already in client/hd2d/kitkiln.ts. The free packs have no such frames, or
# only behind a download, so each move is posed by hand here: a frame is cut into parts (head, shield, leg ...), the
# parts are turned and moved, and the ink outline is closed again. Same artist's pixels, same palette, same canvas.
# The Emberwright is left out on purpose: its figure waits on Steve's pick (21 Dec 2026).
# usage: python3 tools/kit/heromoves.py client/hd2d/kitkiln.ts client/hd2d/heromoves.ts [contact-sheet.png]
# Keys: roll0.. (the dodge), q0.. e0.. r0.. f0.. (the four ability buttons), low0.. (Slagbinder walking, gun lowered).
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glaze import RG, INK

CH = '0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_abcdefghijklmnopqrstuvwxyz'
KITS = {}
for line in open(sys.argv[1]):
    if line.startswith('export const '):
        name, rest = line[13:].split(': KitSet = ', 1)
        KITS[name] = json.loads(rest.rstrip().rstrip(';'))


def frame(kit, key):
    """A kit frame as an h x w x 4 array (the encoding in client/hd2d/kit.ts)."""
    s = KITS[kit]; w, h, n = s['w'], s['h'], len(CH); px = s['frames'][key]
    out = np.zeros((h * w, 4), np.uint8); i = j = 0
    while j < len(px):
        if px[j] == '~': i += CH.index(px[j + 1]) * n + CH.index(px[j + 2]); j += 3; continue
        c = s['pal'][CH.index(px[j]) * n + CH.index(px[j + 1])]
        out[i] = [int(c[k:k + 2], 16) for k in (1, 3, 5)] + [255]; i += 1; j += 2
    return out.reshape(h, w, 4)


def poly(im, *pts):
    """The part of the frame inside a polygon (corner pixels included)."""
    m = Image.new('1', (im.shape[1], im.shape[0])); ImageDraw.Draw(m).polygon(pts, fill=1, outline=1)
    return np.where(np.array(m)[..., None], im, 0).astype(np.uint8)


def box(im, x0, y0, x1, y1): return poly(im, (x0, y0), (x1, y0), (x1, y1), (x0, y1))
def minus(im, part): return np.where(part[..., 3:] > 0, 0, im).astype(np.uint8)


def epx(a):
    """Scale2x: doubles pixel art without inventing colours, so a turn keeps clean edges."""
    v = a.astype(np.int64); k = (v[..., 0] << 24) | (v[..., 1] << 16) | (v[..., 2] << 8) | v[..., 3]
    p = np.pad(k, 1, mode='edge'); c = p[1:-1, 1:-1]; u, d, l, r = p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]
    o = np.repeat(np.repeat(c, 2, 0), 2, 1)
    ok = (u != d) & (l != r)
    o[0::2, 0::2] = np.where(ok & (l == u), l, c); o[0::2, 1::2] = np.where(ok & (u == r), r, c)
    o[1::2, 0::2] = np.where(ok & (l == d), l, c); o[1::2, 1::2] = np.where(ok & (d == r), r, c)
    return np.stack([(o >> s) & 255 for s in (24, 16, 8, 0)], -1).astype(np.uint8)


def put(im, deg=0, at=(0, 0), dx=0, dy=0, sx=1, sy=1):
    """Turn a part clockwise by `deg` about `at`, scale it, and move it. Whole pixels out, no blending."""
    h, w = im.shape[:2]
    if deg == 0 and sx == 1 and sy == 1:
        out = np.zeros_like(im); ys, xs = np.nonzero(im[..., 3]); y2, x2 = ys + dy, xs + dx
        ok = (y2 >= 0) & (y2 < h) & (x2 >= 0) & (x2 < w); out[y2[ok], x2[ok]] = im[ys[ok], xs[ok]]; return out
    big = epx(epx(im)); a = np.deg2rad(deg); yy, xx = np.mgrid[0:h, 0:w].astype(float)
    ux, uy = xx - at[0] - dx, yy - at[1] - dy
    x0 = (np.cos(a) * ux + np.sin(a) * uy) / sx + at[0]; y0 = (-np.sin(a) * ux + np.cos(a) * uy) / sy + at[1]
    bx, by = np.floor((x0 + 0.5) * 4).astype(int), np.floor((y0 + 0.5) * 4).astype(int)
    ok = (bx >= 0) & (bx < 4 * w) & (by >= 0) & (by < 4 * h)
    out = np.zeros_like(im); out[ok] = big[by[ok], bx[ok]]; return out


def stack(*parts):
    """Back to front, then the ink outline closed wherever a cut left a bare edge."""
    o = np.zeros_like(parts[0])
    for p in parts: o = np.where(p[..., 3:] > 0, p, o)
    return ink(o)


def ink(o):
    a = o[..., 3] > 0; col = a & (o[..., :3] != np.array(INK)).any(-1)
    p = np.pad(col, 1); near = p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    o = o.copy(); o[near & ~a] = INK + (255,); return o


def clean(o, least=14):
    """Drops the specks a cut leaves behind (loose groups of fewer than `least` pixels)."""
    a = o[..., 3] > 0; seen = np.zeros_like(a); o = o.copy()
    for y, x in zip(*np.nonzero(a)):
        if seen[y, x]: continue
        seen[y, x] = True; grp, todo = [], [(y, x)]
        while todo:
            q = todo.pop(); grp.append(q)
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    v, u = q[0] + dy, q[1] + dx
                    if 0 <= v < a.shape[0] and 0 <= u < a.shape[1] and a[v, u] and not seen[v, u]: seen[v, u] = True; todo.append((v, u))
        if len(grp) < least:
            for q in grp: o[q] = 0
    return o


def paint(like, mask, col):
    o = np.zeros_like(like); o[mask] = tuple(col) + (255,); return o


def limb(like, x0, y0, x1, y1, r, ramp):
    """A round limb, lit from the upper left, for an arm no frame has."""
    h, w = like.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]; L = max(1e-6, (x1 - x0) ** 2 + (y1 - y0) ** 2)
    t = np.clip(((xx - x0) * (x1 - x0) + (yy - y0) * (y1 - y0)) / L, 0, 1)
    ox, oy = xx - (x0 + t * (x1 - x0)), yy - (y0 + t * (y1 - y0)); d = np.hypot(ox, oy); o = np.zeros_like(like)
    lit = -(ox + 1.4 * oy) / r
    for m, c in ((d <= r, ramp[1]), ((d <= r) & (lit > 0.1), ramp[2]), ((d <= r) & (lit > 1.0), ramp[3])): o[m] = c + (255,)
    return o


def stroke(like, cx, cy, r, thick, a0, a1, cols, gone=0.0, seed=1):
    """The light a swung blade leaves, from a0 (its tail) to a1 (its front), in degrees: white-hot at the front, then each
    colour of `cols` behind it, thinning to a tail that breaks into streaks along the swing. `gone` (0-1) is how much of
    it has burnt out. (Until batch 18 row 11 it was a flat crescent of one pale colour, like the packs' own.)"""
    h, w = like.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]; d = np.hypot(xx - cx, yy - cy)
    ang = np.rad2deg(np.arctan2(yy - cy, xx - cx)); t = (a1 - ang) / (a1 - a0); rr = np.random.default_rng(seed)
    lane = np.clip(d.astype(int), 0, 199); part = np.clip((t * 7).astype(int), 0, 6)
    streak = rr.random((200, 7))[lane, part]; speck = rr.random((h, w)); wide = thick * np.minimum(1, 0.4 + t * 4) * (1 - 0.7 * t)
    m = (t >= 0) & (t <= 1) & (d <= r) & (d > r - wide) & (streak > (t - 0.3 + gone) * 1.2) & (speck > (t - 0.5 + gone) * 0.8)
    step = np.clip(np.floor((t + gone * 0.6) * 3.2 + (r - d) / thick * 0.9 + (streak - 0.5) * 0.7), 0, len(cols) - 1).astype(int)
    o = np.zeros_like(like)
    for k, c in enumerate(cols): o[m & (step == k)] = tuple(c) + (255,)
    return o


def wave(like, cx, cy, r, half, cols, gone=0.0, seed=1):
    """A shield's shove through the air: a short front that is hottest in its middle and tears at both ends."""
    up, down = stroke(like, cx, cy, r, 6, -half, 4, cols, gone, seed), stroke(like, cx, cy, r, 6, half, -4, cols, gone, seed + 1)
    return np.where(up[..., 3:] > 0, up, down)


# The colours of the light: the same as client/hd2d/smears.ts, front to tail.
hexes = lambda *cs: [tuple(int(c[k:k + 2], 16) for k in (0, 2, 4)) for c in cs]
SHEARS, SHIELD = hexes('fff0fa', 'ff86c6', 'b8439c', '4f2a78'), hexes('fff4d2', 'ffd073', 'b98a45', '5d5a66')


def biggest(o):
    """The largest joined-up group of pixels: the figure without what the artist drew loose round it."""
    im = Image.fromarray((o[..., 3] > 0).astype(np.uint8) * 255); best = None
    for y, x in zip(*np.nonzero(o[..., 3])):
        if im.getpixel((int(x), int(y))) != 255: continue
        ImageDraw.floodfill(im, (int(x), int(y)), 100); m = np.array(im) == 100; im.paste(1, mask=Image.fromarray(m))
        if best is None or m.sum() > best.sum(): best = m
    return np.where(best[..., None], o, 0).astype(np.uint8)


def rim(im, col):
    """Lights the figure's own edge (the colour pixels that touch its outline)."""
    a = im[..., 3] > 0; body = a & (im[..., :3] != np.array(INK)).any(-1); out = np.pad(~a, 2, constant_values=True)
    near = np.zeros_like(a)
    for dy, dx in ((-2, 0), (2, 0), (0, -2), (0, 2), (-1, -1), (-1, 1), (1, -1), (1, 1)): near |= out[2 + dy:out.shape[0] - 2 + dy, 2 + dx:out.shape[1] - 2 + dx]
    o = im.copy(); o[body & near] = tuple(col) + (255,); return o


def spin(ball, feet, cx, steps, hop=None):
    """The tucked body turned over, its lowest pixel kept on the floor (feet) plus a small hop, its middle on cx."""
    out = []
    ys, xs = np.nonzero(ball[..., 3]); at = ((xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2)
    for i, deg in enumerate(steps):
        t = put(ball, deg, at); ys, xs = np.nonzero(t[..., 3])
        out.append(ink(put(t, dx=int(round(cx - (xs.min() + xs.max()) / 2)), dy=int(feet - ys.max() - (hop[i] if hop else 0)))))
    return out


def lit(figure, light):
    """Light goes behind the figure and gets no ink line round it."""
    return np.where(figure[..., 3:] > 0, figure, light).astype(np.uint8)


def seq(name, frames): return {f'{name}{i}': f for i, f in enumerate(frames)}


def bulwark():
    K = 'BW_KIT'; g = frame(K, 'guard'); a = frame(K, 'atk0'); f = {}
    feet = 78
    # The blow itself: the pack's frame without the grey scribble it draws in the air (smears.ts draws the light, and knows
    # which way the blow goes). The same key as the pack's frame, so it takes its place.
    f['strike0'] = f['atk0'] = biggest(frame(K, 'strike0'))
    edge = box(g, 93, 22, 100, 58); body = minus(g, edge)                       # the shield seen edge on, and the man
    face = box(a, 90, 27, 109, 62)                                             # the shield seen face on
    up, legs = box(body, 50, 10, 95, 51), box(body, 50, 50, 95, 82)
    sword = box(g, 55, 48, 65, 70); arm_up = minus(up, sword)
    hip = (82, 51)
    lean = lambda d, dx=0, dy=0, p=up: put(p, d, hip, dx, dy)
    # Dodge: tucked behind the shield and over. Head down on the chest, knees up, the shield round his back.
    head = box(g, 75, 16, 91, 32); chest = poly(g, (70, 30), (91, 30), (91, 56), (74, 56), (68, 40)); thigh = poly(g, (70, 56), (77, 50), (84, 52), (74, 66), (68, 66))
    ball = stack(put(face, 100, (99, 45), -20, -8), put(chest, 38, (82, 43)), put(thigh, -70, (76, 58), 12, -6), put(head, 62, (82, 24), 11, 11))
    f |= seq('roll', [stack(put(legs, 0, hip), lean(24, 2, 3, stack(up, edge)))] + spin(ball, feet, 80, [20, 110, 200, 290], [1, 3, 3, 0]) + [stack(put(legs, sy=0.8, at=(82, feet)), lean(16, 0, 5, stack(up, edge)))])
    # Q Rim Smash: the shield drawn back to the shoulder, then driven out at arm's length.
    push = lambda dx: stack(legs, limb(g, 86, 36, 92 + dx, 40, 2.2, RG['cobalt']), lean(12, 3, 1, minus(up, box(g, 87, 28, 95, 41))), put(edge, 6, (96, 40), dx + 5, 2))
    burst = lambda x, r, gone: wave(g, x - r, 42, r + 3, 68, SHIELD, gone, int(x))
    f |= seq('q', [stack(legs, put(edge, -12, (96, 40), -10, -1), lean(-10, -2)), lit(push(9), burst(119, 18, 0)), lit(push(11), burst(124, 22, 0.15)), lit(push(8), burst(129, 26, 0.4)), g])
    # E Charge: head down behind the shield, legs at a run.
    run = lambda k: put(box(frame(K, k), 50, 59, 82, 82), dx=9)
    waist = minus(box(body, 66, 10, 95, 58), sword)
    rush = lambda k, dy: stack(run(k), lean(20, 3, 3 + dy, stack(minus(up, sword), waist)), put(edge, 14, (96, 40), 7, 7 + dy))
    f |= seq('e', [rush('walk1', 0), rush('walk3', -1), rush('walk6', 0), rush('walk4', -1)])
    # R Anvil Skin: he plants, the shield comes round to the front, and the steel lights along every edge.
    plant = stack(put(legs, sy=0.86, at=(82, feet)), put(up, dy=4), put(face, dx=-8, dy=6))
    f |= seq('r', [stack(legs, up, put(face, dx=-4)), plant, rim(plant, RG['gold'][4]), rim(plant, RG['cobalt'][4]), plant])
    # F Shield Toss: wound up behind him, thrown, and the empty arm following through.
    bare = minus(up, box(g, 87, 28, 95, 41))
    throw = lambda d, x, y: stack(legs, limb(g, 88, 34, x - 4, y, 2.1, RG['cobalt']), hand(g, x - 3, y), lean(d, 1, 0, bare))
    f |= seq('f', [stack(put(edge, -35, (96, 40), -30, -8), legs, lean(-14, -2)), throw(16, 107, 32), throw(12, 106, 37), throw(5, 101, 44)])
    return f


def cutwick():
    K = 'DB_KIT'; i0 = frame(K, 'idle0'); w = {k: frame(K, 'walk%d' % k) for k in range(8)}; a = frame(K, 'atk'); f = {}
    feet = 68; bone = RG['ash'][5]
    # Dodge: a low dive into a tight tuck.
    r = w[4]; head = box(r, 91, 12, 104, 35); chest = poly(r, (83, 26), (96, 26), (105, 36), (100, 42), (93, 46), (82, 44))
    hips = poly(r, (81, 44), (95, 44), (97, 56), (80, 56)); shin = poly(r, (85, 56), (96, 56), (92, 64), (84, 64))
    ball = stack(put(shin, -60, (90, 58), 8, -10), put(hips, -45, (88, 50), 4, -8), put(chest, 30, (92, 36), 0, 2), put(head, 70, (97, 26), 5, 12))
    dive = put(minus(w[3], box(w[3], 60, 34, 84, 42)), 34, (92, 44), 2, 5)
    f |= seq('roll', [ink(dive)] + spin(ball, feet, 92, [30, 120, 210, 300], [3, 4, 2, 0]) + [ink(put(a, dy=0, sy=0.86, at=(100, feet), dx=-8))])
    blade = lambda x0, y0, x1, y1: limb(i0, x0, y0, x1, y1, 1.2, (bone,) * 5)
    streak = lambda rows: paint(i0, np.isin(np.arange(i0.shape[0])[:, None], [y for y, _, _ in rows]) & np.logical_or.reduce([(np.arange(i0.shape[0])[:, None] == y) & (np.arange(i0.shape[1]) >= x0) & (np.arange(i0.shape[1]) <= x1) for y, x0, x1 in rows]), RG['plum'][3])
    # Q Rending Dash: flat out, the blade a line in front of the body, streaks behind.
    flat = lambda k, d: put(minus(w[k], box(w[k], 60, 35, 83, 43)), d, (92, 44), 4, 5)
    f |= seq('q', [ink(put(a, sy=0.82, at=(100, feet), dx=-10)), stack(streak([(30, 44, 70), (41, 34, 66), (52, 40, 62)]), flat(3, 26), blade(112, 47, 142, 50)), stack(streak([(33, 30, 64), (44, 22, 60), (55, 36, 58)]), flat(6, 26), blade(112, 47, 144, 50)), stack(streak([(36, 34, 52)]), flat(3, 16), blade(108, 42, 134, 60)), a])
    # E Sidestep: the body slips back out of its own shadow.
    ghost = lambda im, dx, c: np.where(((np.indices(im.shape[:2]).sum(0) % 2 == 0) & (np.roll(im, dx, 1)[..., 3] > 0))[..., None], np.array(c + (255,), np.uint8), 0).astype(np.uint8)
    slip = stack(box(i0, 70, 55, 106, 72), put(box(i0, 68, 8, 108, 57), -20, (93, 56)))
    over = lambda b, t: np.where(t[..., 3:] > 0, t, b).astype(np.uint8)
    f |= seq('e', [over(ghost(i0, 6, RG['plum'][2]), slip), over(ghost(i0, 12, RG['plum'][2]), slip), over(ghost(i0, 16, RG['plum'][1]), ink(put(i0, -8, (93, feet))))])
    # The blow itself: the pack's frame is half hidden by a flat pale crescent wider than he is ("a paper cut-out", three of
    # three testers, batch 18 row 11). So his own lunge with the blade out in front takes its place; smears.ts draws the light.
    lunge = minus(a, poly(a, (88, 10), (94, 10), (108, 32), (101, 34)))
    f['strike0'] = f['atk0'] = stack(lunge, blade(111, 42, 137, 50))
    # R Execution: both hands high, up off the floor, then the blade straight down through it.
    hi = frame(K, 'wind0'); low = lunge
    cut = lambda gone: stroke(i0, 104, 38, 33, 13, -92, 66, SHEARS, gone, 5)
    f |= seq('r', [ink(put(hi, dx=2)), ink(put(hi, 5, (88, 66), 5, 0)), lit(stack(low, blade(112, 44, 134, 64)), cut(0)), lit(stack(low, blade(112, 44, 134, 65)), cut(0.35)), stack(low, blade(112, 44, 134, 65)), a])
    # F Kick: weight back on one leg, the other out straight.
    top = put(box(i0, 68, 8, 108, 55), -22, (92, 56)); stand = box(i0, 83, 52, 92, 72)
    kick = lambda d, dx: stack(stand, put(poly(i0, (90, 50), (102, 50), (102, 72), (91, 72)), d, (94, 53), dx, 0), top)
    f |= seq('f', [stack(stand, put(poly(i0, (90, 50), (102, 50), (102, 72), (91, 72)), -50, (94, 53), 0, -2), put(box(i0, 68, 8, 108, 55), -8, (92, 56))), kick(-98, 4), kick(-92, 4), kick(-45, 1)])
    return f


def hand(like, x, y): return limb(like, x, y, x + 1, y, 2.6, RG['ash'])


def lumen():
    K = 'LU_KIT'; w = frame(K, 'walk6'); f = {}; feet = 88
    body = minus(w, poly(w, (88, 38), (100, 38), (100, 52), (88, 50))); legs = box(body, 58, 76, 92, 92); top = minus(body, legs)
    ball = stack(put(legs, -20, (78, 78), 3, -14), put(top, 24, (78, 66)))
    f |= seq('roll', [ink(put(w, 20, (78, 80), 2, 1))] + spin(ball, feet, 78, [15, 105, 195, 285], [2, 4, 2, 0]) + [w])
    return f


def slagbinder():
    K = 'SB_KIT'; i0 = frame(K, 'idle0'); a = frame(K, 'atk0'); f = {}; feet = 58
    head = box(i0, 26, 3, 36, 12); gun = poly(i0, (33, 11), (62, 9), (62, 17), (48, 19), (46, 25), (36, 25), (32, 18))
    L, R = box(i0, 15, 39, 28, 60), box(i0, 31, 40, 46, 60); trunk = minus(minus(minus(minus(i0, head), gun), L), R)
    top = lambda d, dx=0, dy=0: stack(put(trunk, dx=dx, dy=dy), put(gun, d, (33, 17), dx, dy), put(head, dx=dx, dy=dy))
    # Walking: the gun carried low across the body and real strides (the pack's walk shuffles with the gun up).
    st = [(24, -22, 0, 0), (12, -10, 0, 0), (-4, 6, 0, 3), (-20, 22, 0, 0), (-10, 12, 0, 0), (6, -4, 3, 0)]
    bob = [1, 0, -1, 1, 0, -1]
    step = lambda l, r, ly, ry, by: stack(put(R, r, (36, 38), -4, by - ry), put(L, l, (24, 38), 3, by - ly), top(30, 0, by))
    f |= seq('low', [step(*s, b) for s, b in zip(st, bob)])
    # Dodge: gun hugged in, over the shoulder.
    ball = stack(put(gun, 70, (33, 17), -12, 6), put(R, -75, (36, 40), -6, -8), put(box(trunk, 17, 12, 46, 40), 26, (30, 26)), put(head, 62, (31, 8), 9, 9))
    f |= seq('roll', [stack(put(L, sy=.85, at=(24, feet)), put(R, sy=.85, at=(36, feet)), put(top(20), 18, (30, 40), 2, 4))] + spin(ball, feet, 33, [20, 110, 200, 290], [1, 3, 3, 0]) + [stack(put(L, sy=.8, at=(24, feet)), put(R, sy=.8, at=(36, feet)), top(24, 0, 5))])
    squat = lambda d, dy=4: stack(put(L, 8, (24, 38), -1, 0), put(R, -8, (36, 38), 1, 0), top(d, 0, dy))
    # Q Molten Plating: the gun swung up, slag running over the coat.
    f |= seq('q', [squat(-18, 2), rim(squat(-31, 5), RG['ember'][3]), rim(squat(-31, 5), RG['ember'][4]), rim(squat(-20, 4), RG['ember'][3])])
    # E Recoil: the muzzle at the floor, knees up, thrown clear by the blast.
    blast = poly(a, (48, 2), (76, 2), (76, 17), (48, 17)); blast = put(blast, 55, (50, 9), 2, 27, 0.75, 0.9)
    leap = lambda dy, fire: stack(*([blast] if fire else []), put(L, 44, (24, 40), 5, dy - 2), put(R, 30, (36, 40), -2, dy - 3), put(top(52), -10, (30, 38), 0, dy))
    f |= seq('e', [squat(50), leap(-2, True), leap(-2, False), leap(0, False)])
    # R Cooling Shell: down on one knee behind the gun, the shell set grey.
    kneel = stack(put(R, -30, (36, 40), 4, 6), put(L, 62, (24, 42), 1, 9), top(12, 0, 10))
    f |= seq('r', [squat(10), kneel, rim(kneel, RG['ash'][5]), rim(kneel, RG['ash'][4]), kneel])
    # F Clinker: gun dropped to one hand, the other arm throws.
    toss = lambda x, y, rock, d: stack(L, R, put(stack(trunk, put(gun, 48, (33, 17)), head), d, (30, 38)), limb(i0, 30, 17, x, y, 2.2, RG['gold']), hand(i0, x, y), *([limb(i0, x, y - 4, x, y - 4, 2.6, RG['ember'])] if rock else []))
    f |= seq('f', [toss(18, 9, True, -8), toss(26, 9, True, -4), toss(46, 12, False, 10), toss(44, 20, False, 6)])
    return f


OUT = [('BW', bulwark()), ('DB', cutwick()), ('LU', lumen()), ('SB', slagbinder())]
ts = ['// Generated by tools/kit/heromoves.py, do not edit. The heroes\' own moves, posed from the frames in kitkiln.ts: the dodge',
      '// roll (roll0..), one move per ability button (q0.. e0.. r0.. f0..) and the Slagbinder\'s walk (low0..). Same encoding.',
      "import type { KitSet } from './kit';"]
rows = []
for k, fr in OUT:
    s = KITS[k + '_KIT']; pal, idx, enc = [], {}, {}
    for name, im in fr.items():
        if not (k == 'DB' and name[0] == 'e'): im = fr[name] = clean(im)  # (the Sidestep's shadow is loose pixels on purpose)
        assert im.shape[:2] == (s['h'], s['w']), name
        edge = im[..., 3] > 0
        if edge[0].any() or edge[:, 0].any() or edge[:, -1].any(): print('touches the canvas edge:', k, name)
        o, run = [], 0
        for p in im.reshape(-1, 4).tolist():
            if not p[3]: run += 1; continue
            while run: n = min(run, len(CH) ** 2 - 1); o.append('~' + CH[n // len(CH)] + CH[n % len(CH)]); run -= n
            hx = '#%02x%02x%02x' % tuple(p[:3])
            if hx not in idx: idx[hx] = len(pal); pal.append(hx)
            o.append(CH[idx[hx] // len(CH)] + CH[idx[hx] % len(CH)])
        enc[name] = ''.join(o)
    ts.append('export const %s_MOVES: KitSet = %s;' % (k, json.dumps({'w': s['w'], 'h': s['h'], 'pal': pal, 'frames': enc})))
    rows.append((k, fr)); print(k, len(fr), 'frames', len(pal), 'colours')
open(sys.argv[2], 'w').write('\n'.join(ts) + '\n')
if len(sys.argv) > 3:
    S = 3; W = 1900; sheet = Image.new('RGB', (W, 4000), (120, 90, 70)); d = ImageDraw.Draw(sheet); y = 4
    for k, fr in rows:
        x = 4; last = ''
        for name, im in fr.items():
            b = Image.fromarray(im); bb = b.getbbox(); b = b.crop((bb[0], 0, bb[2], im.shape[0])); b = b.resize((b.width * S, b.height * S), 0)
            if x + b.width > W or (last and name[:-1] != last and x > W * .55): x = 4; y += im.shape[0] * S + 14
            last = name[:-1]; sheet.paste(b, (x, y + 10), b); d.text((x, y), k + ' ' + name, fill='white'); x += b.width + 10
        y += im.shape[0] * S + 14
    sheet.crop((0, 0, W, y)).save(sys.argv[3])
