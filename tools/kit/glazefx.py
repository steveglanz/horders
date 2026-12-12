# Shared glaze passes for the free-pack foes (art direction "fired clay, one hand", 11 Dec 2026): a 1 px ink outline,
# ember cracks that ride the body, a lit-edge sheen, and the packs' full frame sets under the keys the renderer plays
# (walk 0..n-1, idle0.., wind0.., atk0.., hit0..). tools/kit/kitkiln.py has its own copies of outline/foe_full/clay_glaze
# (the Kiln and heroes); tools/kit/kitsprites.py (the other places) uses this module.
import colorsys, random
from PIL import Image
from glaze import RG, INK, to_ramp


def solid(f):
    """Drops half-transparent pixels and makes the rest opaque (the renderer has no partial alpha)."""
    f = f.copy(); px = f.load()
    for y in range(f.height):
        for x in range(f.width):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255) if a >= 128 else (0, 0, 0, 0)
    return f


def pick(fr, k):
    if k >= len(fr): return [fr[i % len(fr)] for i in range(k)]
    return [fr[round(i * (len(fr) - 1) / max(1, k - 1))] if k > 1 else fr[0] for i in range(k)]


def inside(p, w, h, x, y):
    return 0 <= x < w and 0 <= y < h and p[x, y][3] > 0


def outline(f):
    """A 1 px ink outline round the figure, outside its pixels (the canvas grows by 1 px each side)."""
    f = f.crop((-1, -1, f.width + 1, f.height + 1)); w, h = f.size; p = f.load()
    o = Image.new('RGBA', f.size, (0, 0, 0, 0)); q = o.load()
    for y in range(h):
        for x in range(w):
            if p[x, y][3] > 0: continue
            if any(inside(p, w, h, x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))): q[x, y] = INK + (255,)
    o.alpha_composite(f); return o


def crack_template(seed, n):
    """Cracks as short walks in the figure's own box (0-1 across, 0-1 down), so they ride the body frame to frame."""
    r = random.Random(seed); out = []
    for _ in range(n):
        u, v = r.uniform(0.3, 0.7), r.uniform(0.3, 0.6); pts = []
        for _ in range(r.randint(5, 8)):
            pts.append((u, v)); u += r.choice((-1, 0, 1)) * 0.04; v += 0.05
        out.append(pts)
    return out


def part_glaze(f, rules, body, cracks=(), crack='ember', sheen=True):
    """Each pixel goes to the ramp of the first rule whose test(h 0-360, s, v) holds, at the pixel's own lightness times
    the rule's k; the rest go to `body` = (ramp, k). Pixels on the upper-left lit edge of the body take a light sheen;
    cracks (crack_template) draw in the `crack` ramp, only well inside the body. Then the 1 px ink outline."""
    f = solid(f); p = f.load(); w, h = f.size; isbody = set()
    for y in range(h):
        for x in range(w):
            c = p[x, y]
            if not c[3]: continue
            hh, s, v = colorsys.rgb_to_hsv(*[q / 255 for q in c[:3]])
            for test, ramp, k in rules:
                if test(hh * 360, s, v): p[x, y] = to_ramp(c[:3], ramp, k) + (255,); break
            else:
                p[x, y] = to_ramp(c[:3], body[0], body[1]) + (255,); isbody.add((x, y))
    ins = lambda x, y: inside(p, w, h, x, y)
    if sheen:
        rr = RG[body[0]]
        lit = [(x, y) for (x, y) in isbody if not ins(x - 1, y - 1) and ins(x + 1, y + 1)]
        for x, y in lit: p[x, y] = rr[min(len(rr) - 1, rr.index(p[x, y][:3]) + 2)] + (255,)
    b = f.getbbox()
    if b and cracks:
        bw, bh = b[2] - b[0], b[3] - b[1]; cr = RG[crack]
        for pts in cracks:
            for k, (u, v) in enumerate(pts):
                x, y = int(b[0] + u * bw), int(b[1] + v * bh)
                if all(ins(x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)):
                    p[x, y] = (cr[-1] if k % 3 == 0 else cr[-2]) + (255,)
                    if ins(x + 1, y): p[x + 1, y] = cr[1] + (255,)
    return outline(f)


def foe_full(walk, atk, impact, idle=None, hit=None, n_walk=8, n_hit=4):
    """Every frame the pack has, under named keys: walk 0..n-1, idle0-3, wind0.. (the attack before the blow lands),
    atk0.. (the blow and its follow-through), hit0... `wind` and `atk` stay as the one-frame poses older code asks for."""
    a = {}
    for i, f in enumerate(pick(walk, min(n_walk, len(walk)))): a[str(i)] = f
    if idle:
        for i, f in enumerate(pick(idle, 4)): a['idle%d' % i] = f
    impact = max(1, min(len(atk) - 1, impact))
    for i, f in enumerate(atk[1:impact]): a['wind%d' % i] = f
    for i, f in enumerate(atk[impact:]): a['atk%d' % i] = f
    a['wind'] = atk[impact - 1]; a['atk'] = atk[impact]
    for i, f in enumerate(pick(hit, min(n_hit, len(hit))) if hit else []): a['hit%d' % i] = f
    return a
