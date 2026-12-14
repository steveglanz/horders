# Builds client/hd2d/kitshapes.ts: step 5 of the 11 Dec art direction ("better clay shapes"), free sprites whose shape
# is already a pot, jar or golem, swapped in for the generic-fantasy ones. Same clay glaze, ink outline and full frame
# sets as tools/kit/kitkiln.py (its helpers are reused by running everything above its `sets = []` line, as kitkiln.py
# does with kitsprites.py), in its own output file so the hero work in kitkiln.py/kitkiln.ts is left alone.
# usage: python3 -I tools/kit/kitshapes.py <packs dir> client/hd2d/kitshapes.ts <contact-sheet.png>
# Packs: monsters-creatures-fantasy-2 (LuizMelo, CC0), unzipped into <packs>/<slug>/x as for kitkiln.py; kalponic-golem
# (Kalponic Studio, https://kalponic-studio.itch.io/pixel-fantasy-golem-character, the free "Golem v5.zip"; licence allows
# edits and commercial use, no resale of the art) into <packs>/kalponic-golem/x; halloween-pumpkin-free (graphscriptdev, CC0)
# and crab-pixel-art (Camacebra Games, CC0) into <packs>/<slug>/x.
import sys, os, json
_here = os.path.dirname(os.path.abspath(__file__))
_src = open(os.path.join(_here, 'kitkiln.py')).read()
exec(_src[:_src.index('\nsets = []')])
from PIL import Image

cg = lambda seed, n=2: (lambda f, c=crack_template(seed, n): clay_glaze(f, c))
sets = []
# Crock: MCF 2 Mimic, a toothed clay jar (art direction: "the jar mimic reads more like a Crock than the mushroom does").
# The Twin Jugs use the same pack figure with attack_1 in rust/verdigris glazes; the Crock is plain Kiln clay with 3
# cracks and uses attack_2 (it rears back, then lunges; the bite lands on frame 9 of 13), idle = the awake idle.
_m = M2 + 'Mimic/'
sets.append(('CROCK_JAR_KIT', glazed('cinderBrute', foe_full(strip(_m + 'walk.png'), strip(_m + 'attack_2.png'), 9, idle=strip(_m + 'idle_transformed.png'), hit=strip(_m + 'hurt.png')), cg(13, 3))))

# Urn Warden: Kalponic Studio's Pixel Fantasy Golem (v5, the free colour), a slab-built stone giant (art direction step 5:
# "golem Urn Warden"). Its licence lets us edit, modify and sell games with it (https://kalponic-studio.itch.io/pixel-fantasy-golem-character).
# Each sheet is a 4x4 grid of 256 px cells, 16 frames, facing right. Not every sheet is side-on: Walk turns to face the
# camera after frame 8 and A1/A2 are front-on, so we take Walk 0-7 (side-on stride), Idle (3/4 right, 16 frames, picked
# to 4), A3 (a side-on lunging punch: frames 1-5 haul back, the fist lands on frame 6, 7-14 follow through and recover;
# frame 15 is empty) and GetHit 2/4/6/8 (the reel). Plain Kiln clay with 3 cracks, as before.
def grid(path, c=256):
    im = Image.open(P + '/' + path).convert('RGBA')
    fr = [im.crop((i * c, j * c, i * c + c, j * c + c)) for j in range(im.height // c) for i in range(im.width // c)]
    return [f for f in fr if f.getbbox()]
_g = 'kalponic-golem/x/V5/'
_hit = grid(_g + 'GetHit.png')
sets.append(('URN_GOLEM_KIT', glazed('husk', foe_full(grid(_g + 'Walk.png')[:8], grid(_g + 'A3.png'), 6, idle=grid(_g + 'Idle.png'), hit=[_hit[i] for i in (2, 4, 6, 8)]), cg(12, 3))))


# The Censer and the Sherds: free sprites whose colours are fire-bright (an orange pumpkin, a red crab), so a plain
# clay_glaze would turn their whole body ember, the danger colour. unfire() first sets every body pixel to a grey of its
# own lightness times k (the glaze then maps it onto the clay ramp), and paints the pixels `glow` picks bright ember
# instead, so only those burn. `glow` returns a colour, None (clay) or False (drop the pixel).
def unfire(f, glow, k=1.0):
    f = solid(f.copy()); p = f.load(); w, h = f.size
    keep = {}
    for y in range(h):
        for x in range(w):
            c = p[x, y]
            if not c[3]: continue
            g = glow(c[:3], x, y, p, w, h)
            if g is False: p[x, y] = (0, 0, 0, 0); continue
            if g: keep[x, y] = g
            else:
                l = min(255, int(lum(c[:3]) * 255 * k)); p[x, y] = (l, l, l, 255)
    for (x, y), g in keep.items(): p[x, y] = g + (255,)
    return f

def interior(p, w, h, x, y):
    return all(0 <= x + dx < w and 0 <= y + dy < h and p[x + dx, y + dy][3] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))

# Censer: graphscriptdev's Halloween Pumpkin (CC0, https://graphscriptdev.itch.io/halloween-pumpkin-free), a ribbed round
# body with carved eyes and mouth. In clay it is a lidded clay censer: the carvings are its holes, and the embers inside
# show through them (dark pixels inside the body turn ember), and only the foot of the green stem stays, as
# the lid's knob in dark ash (the curl is cut: it read as a pumpkin). Hand-cut from the
# one sheet (32 px cells on a 48 px step, labels on the left): idle 01 + idle 02 (its sway, also its walk: it stands and
# circles its ward), attack (it gapes, the blow on frame 2 of 4), hurt (the white flash frame dropped; the renderer flashes).
_pk = Image.open(P + '/halloween-pumpkin-free/x/Halloween Pumpkin/Halloween Pumpkin.png').convert('RGBA')
def _pump(bottom, n):
    return [_pk.crop((95 + 48 * i, bottom - 35, 95 + 48 * i + 32, bottom + 1)) for i in range(n)]
_pi = _pump(207, 2) + _pump(335, 3)
def _green(c): return c[1] > c[0] + 10 and c[1] > c[2]
def _holes(c, x, y, p, w, h):
    if _green(c):  # the stem: keep its bottom 2 rows (green right below) as the knob, drop the curl above
        below = [p[x, y + d][:3] for d in (1, 2) if y + d < h and p[x, y + d][3]]
        return INK if any(not _green(b) for b in below) else False
    if lum(c) < 0.25 and interior(p, w, h, x, y): return RG['ember'][3] if lum(c) < 0.15 else RG['ember'][2]
    return None
_cg = lambda seed, n: (lambda f, c=crack_template(seed, n): clay_glaze(unfire(f, _holes, 0.8), c))
sets.append(('CENSER_POT_KIT', glazed('acolyte', foe_full(_pi, _pump(143, 4), 2, idle=_pi, hit=_pump(399, 2)), _cg(15, 0))))

# Sherds: Camacebra Games' Crab Enemy (CC0, https://camacebra.itch.io/crab-pixel-art, 18-20 px frames), a pot shard
# scuttling on its legs. Clay all over with one ember crack across the shell, its eye whites ember (foe eyes burn).
# Moving 1-4 is the walk, Idle 1-5 the idle, Attack 1-4 the pinch (it lands on frame 3). No hit frames in the pack.
_cr = 'crab-pixel-art/x/Crab Enemy Camacebra Games/'
def _crabs(d, names):
    fr = [Image.open(P + '/' + _cr + d + n + '.png').convert('RGBA') for n in names]
    W = max(f.width for f in fr); H = max(f.height for f in fr); out = []
    for f in fr:  # one canvas, bottoms aligned
        c = Image.new('RGBA', (W, H), (0, 0, 0, 0)); c.alpha_composite(f, ((W - f.width) // 2, H - f.height)); out.append(c)
    return out
def _eyes(c, x, y, p, w, h):
    return RG['ember'][4] if lum(c) > 0.8 else None
_sc = lambda seed, n: (lambda f, c=crack_template(seed, n): clay_glaze(unfire(f, _eyes, 1.5), c))
_cw = _crabs('Moving/', ['CrabMoving%d' % i for i in range(1, 5)])
sets.append(('SHERD_CRAB_KIT', glazed('ashling', foe_full(_cw, _crabs('Attack/', ['Crab_Attack%d' % i for i in range(1, 5)]), 2,
                                                         idle=_crabs('Idle/', ['Crab%d' % i for i in range(1, 6)])), _sc(16, 1))))

ts = ['// Generated by tools/kit/kitshapes.py, do not edit. Free sprites by LuizMelo (CC0), Kalponic Studio, graphscriptdev (CC0) and Camacebra Games (CC0) (docs/art/credits.md),',
      '// in the glaze palette (tools/kit/glaze.py). Two chars a pixel (palette index in KIT_CH), "~" + two chars = a run of transparent pixels.',
      "import type { KitSet } from './kit';"]
sheet = []
for var, (name, W, H, pal, out) in sets:
    ts.append('export const %s: KitSet = %s;' % (var, json.dumps({'w': W, 'h': H, 'pal': pal, 'frames': {k: v[0] for k, v in out.items()}})))
    sheet.append((var, out)); print(var, W, H, len(pal), len(out))
open(sys.argv[2], 'w').write('\n'.join(ts) + '\n')
S = 3; rows = [[c for _, (_, c) in out.items()] for _, out in sheet]
Wc = max(sum(c.width * S + 6 for c in r) for r in rows) + 10; Hc = sum(max(c.height for c in r) * S + 10 for r in rows) + 10
cv = Image.new('RGB', (Wc, Hc), (74, 60, 50)); y = 10
for r in rows:
    x = 10
    for c in r:
        c2 = c.resize((c.width * S, c.height * S), Image.NEAREST); cv.paste(c2, (x, y), c2); x += c2.width + 6
    y += max(c.height for c in r) * S + 10
cv.save(sys.argv[3])
