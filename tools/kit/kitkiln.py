# Builds client/hd2d/kitkiln.ts: the five heroes and the Kiln's foes in the glaze palette (tools/kit/glaze.py), art
# direction "fired clay, one hand" (11 Dec 2026). Heroes are mapped into their class glaze; Court foes get the clay glaze
# pass (terracotta ramp, a glaze sheen on their lit edge, ember cracks that stay put from frame to frame) and the packs'
# full frame sets (walk, idle, wind-up, strike and hit frames as the artists drew them). Every figure gets a 1 px ink
# outline. Credits in docs/art/credits.md. Packs are not in the repo: download each with tools/kit/itch.cjs and unzip into
# <packs>/<slug>/x (folders: free-fantasy-knight, martial-hero-2, evil-wizard, wizard-pack, pixel-musketeer, skull-wolf,
# monsters-creatures-fantasy, monsters-creatures-fantasy-2, fire-worm).
# usage: python3 -I tools/kit/kitkiln.py <packs dir> client/hd2d/kitkiln.ts <contact-sheet.png>
# It reuses kitsprites.py's helpers (strip, frames_dir, build, hero_anims, pick, ...) by running everything above its
# `sets = []` line, as kitbosses.py does. Later places move here one at a time as they get the same pass.
import sys, os, json, random, colorsys
_here = os.path.dirname(os.path.abspath(__file__))
_src = open(os.path.join(_here, 'kitsprites.py')).read()
exec(_src[:_src.index('\nsets = []')])
sys.path.insert(0, _here)
from glaze import RG, INK, to_ramp, nearest_ramp, hot, lum
from PIL import Image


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


def fire(c):
    """Fire on a hero (the Emberwright's flame, the musket's blast): fully saturated and lit. Cloth, even orange cloth,
    is never this saturated, so it keeps its class glaze and red stays off heroes."""
    h, l, s = colorsys.rgb_to_hls(*[x / 255 for x in c])
    return s >= 0.95 and l >= 0.4


def hero_glaze(f, ramps):
    f = solid(f.copy()); p = f.load()
    for y in range(f.height):
        for x in range(f.width):
            c = p[x, y]
            if c[3]: p[x, y] = (to_ramp(c[:3], 'ember', 1.0) if fire(c[:3]) else nearest_ramp(c[:3], ramps)) + (255,)
    return outline(f)


def crack_template(seed, n):
    """Ember cracks as short walks in the figure's own box (0-1 across, 0-1 down), so they ride the body frame to frame."""
    r = random.Random(seed); out = []
    for _ in range(n):
        u, v = r.uniform(0.3, 0.7), r.uniform(0.3, 0.6); pts = []
        for _ in range(r.randint(5, 8)):
            pts.append((u, v)); u += r.choice((-1, 0, 1)) * 0.04; v += 0.05
        out.append(pts)
    return out


def clay_glaze(f, cracks):
    """The clay glaze pass: terracotta ramp (fire and eyes stay ember), a sheen on the upper-left lit edge, ember cracks."""
    f = solid(f.copy()); p = f.load(); w, h = f.size
    for y in range(h):
        for x in range(w):
            c = p[x, y]
            if c[3]: p[x, y] = (to_ramp(c[:3], 'ember', 1.0) if hot(c[:3]) else to_ramp(c[:3], 'clay', 1.25)) + (255,)
    ins = lambda x, y: inside(p, w, h, x, y)
    sheen = [(x, y) for y in range(h) for x in range(w) if ins(x, y) and not ins(x - 1, y - 1) and ins(x + 1, y + 1)]
    for x, y in sheen: p[x, y] = RG['clay'][5] + (255,)
    b = f.getbbox()
    if b:
        bw, bh = b[2] - b[0], b[3] - b[1]
        for pts in cracks:
            for k, (u, v) in enumerate(pts):
                x, y = int(b[0] + u * bw), int(b[1] + v * bh)
                # only well inside the body, so a crack never draws on the outline or in a gap between limbs
                if all(ins(x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)):
                    p[x, y] = (RG['ember'][4] if k % 3 == 0 else RG['ember'][3]) + (255,)
                    if ins(x + 1, y): p[x + 1, y] = RG['ember'][1] + (255,)
    return outline(f)


def foe_full(walk, atk, impact, idle=None, hit=None, n_walk=8):
    """Every frame the pack has, under named keys: walk 0..n-1, idle0-3, wind0.. (the attack before the blow lands),
    atk0.. (the blow and its follow-through), hit0... `wind` and `atk` stay as the one-frame poses older code asks for."""
    a = {}
    for i, f in enumerate(pick(walk, min(n_walk, len(walk)))): a[str(i)] = f
    if idle:
        for i, f in enumerate(pick(idle, 4)): a['idle%d' % i] = f
    wind, blow = atk[1:impact], atk[impact:]
    for i, f in enumerate(wind): a['wind%d' % i] = f
    for i, f in enumerate(blow): a['atk%d' % i] = f
    a['wind'] = atk[impact - 1]; a['atk'] = atk[impact]
    for i, f in enumerate(hit or []): a['hit%d' % i] = f
    return a


def glazed(name, anims, fn, k=1):
    """Glaze each frame at the pack's own size (k must be a whole number: no uneven pixels), then encode with build()."""
    fr = {key: fn(scale(solid(f.convert('RGBA')), k)) for key, f in anims.items()}
    return build(name, fr, [])


HERO_RAMPS = {
    'bw': ['cobalt', 'gold', 'ash'], 'db': ['plum', 'ash'], 'ew': ['gold', 'ash', 'sand'],
    'lu': ['celadon', 'gold', 'ash'], 'sb': ['olive', 'gold', 'ash'],
}
# Each class's cloth rule from kitsprites.py runs first (class colour, and red off heroes since red is the foe colour).
HERO_RULES = {
    'bw': [(hue(195, 250, 0.08, 0.2), CLOTH['bulwark'], 1.1), (hue(340, 30, 0.25, 0.2), '#c9a24a', 1.1)],
    'db': [(hue(200, 260, 0.25), CLOTH['duskblade'], 1.25)],
    'ew': [(lambda h, s, v: (h >= 340 or h <= 12) and s > 0.45 and 0.25 < v < 0.75, CLOTH['emberwright'], 1.15)],
    'lu': [(hue(250, 320, 0.3), CLOTH['lumen'], 1.35), (hue(180, 200, 0.4), '#ffd27a', 1.1)],
    'sb': [(hue(160, 215, 0.25), CLOTH['slagbinder'], 1.1), (hue(345, 22, 0.45, 0.15), '#7a5232', 0.72)],
}
hg = lambda key: (lambda f: hero_glaze(recolour(solid(f.convert('RGBA')), HERO_RULES[key]), HERO_RAMPS[key]))
sets = []
# Heroes: every frame of their packs (hero_full), in their class glaze with the ink outline.
def hero_full(idle, run, atk, impact, hit, death=None, guard=None, down=None, cast=None, n_idle=8):
    """Every frame the pack has (11 Dec, Steve: the heroes looked thin and flat next to the full Kiln sets).
    idle0.. and walk0.. play in loops; wind0.. are the attack's frames before `impact`, strike0.. the impact on (the
    renderer holds strike0 for the blow, then plays the rest through the settle); hit0.. a flinch; cast0.. a cast.
    The old single keys (wind, atk0, atk1, atk, settle, hit, idle) stay for any code that names them."""
    a = {}
    idle = pick(idle, n_idle) if len(idle) > n_idle else idle
    for i, f in enumerate(idle): a['idle%d' % i] = f
    a['idle'] = idle[0]
    for i, f in enumerate(run): a['walk%d' % i] = f
    for i, f in enumerate(pick(run, 4)): a['roll%d' % i] = f
    wind, strike = atk[:impact], atk[impact:]
    for i, f in enumerate(wind): a['wind%d' % i] = f
    for i, f in enumerate(strike): a['strike%d' % i] = f
    a['wind'] = wind[-1] if wind else atk[0]; a['atk0'] = strike[0]; a['atk1'] = strike[min(1, len(strike) - 1)]
    a['atk'] = a['atk1']; a['settle'] = strike[-1]
    for i, f in enumerate(hit): a['hit%d' % i] = f
    a['hit'] = hit[0]; a['down'] = down or (death or idle)[-1]; a['guard'] = guard or idle[0]
    if cast:
        for i, f in enumerate(cast): a['cast%d' % i] = f
    return a


hero = lambda key, anims, k=None: build(key, {n: hg(key)(scale(solid(f), k, box=k != 0.5) if k else f) for n, f in anims.items()}, [])
sets.append(('BW_KIT', hero('bw', hero_full(strip(FK + 'Idle.png', 128), strip(FK + 'Walk.png', 128), strip(FK + 'Attack 2.png', 128), 2,
                                         strip(FK + 'Hurt.png', 128), strip(FK + 'Dead.png', 128), guard=strip(FK + 'Defend.png', 128)[0]))))
sets.append(('DB_KIT', hero('db', hero_full(strip(MH + 'Idle.png', 200), strip(MH + 'Run.png', 200), strip(MH + 'Attack1.png', 200), 2,
                                         strip(MH + 'Take hit.png', 200), strip(MH + 'Death.png', 200)))))
# Emberwright: the pack's one attack is a fire breath from the first frame, so it is the strike and the cast both.
_ea = strip(EW + 'Attack.png', 150)
sets.append(('EW_KIT', hero('ew', hero_full(strip(EW + 'Idle.png', 150), strip(EW + 'Move.png', 150), _ea, 1,
                                         strip(EW + 'Take Hit.png', 150), strip(EW + 'Death.png', 150), cast=_ea))))
# Lumen: the Wizard Pack figure is drawn big, so it keeps the 0.62 shrink (native it would stand 1.6x the others).
# Attack1 (staff swing) is the strike, Attack2 (the light burst) the cast.
sets.append(('LU_KIT', hero('lu', hero_full(strip(WP + 'Idle.png', 231), strip(WP + 'Run.png', 231), strip(WP + 'Attack1.png', 231), 3,
                                         strip(WP + 'Hit.png', 231), strip(WP + 'Death.png', 231), cast=strip(WP + 'Attack2.png', 231)), 0.62)))
# Slagbinder: the musketeer at half size (exact 2x2 average); the shot fires on attack frame 7 of 15.
_mi, _mr, _ma = frames_dir(MU + 'idle'), frames_dir(MU + 'run'), frames_dir(MU + 'attack')
sets.append(('SB_KIT', hero('sb', hero_full(_mi, _mr, _ma, 7, [_ma[0]], down=lying(_mi[0])), 0.5)))

# Kiln foes: the clay glaze and full frame sets, at the pack's own pixel size.
cg = lambda seed, n=2: (lambda f, c=crack_template(seed, n): clay_glaze(f, c))
_sw = lambda row: strip(SW, 64, row, 64)
# Hound: Skull Wolf. Row 0 is its prowl (it has no other walk), row 1 the lunge, row 2 a hit flinch.
sets.append(('HOUND_KIT', glazed('cinderhound', foe_full(_sw(0), _sw(1), 2, idle=_sw(0), hit=_sw(2)[2:4]), cg(11, 1))))
# Urn Warden: Skeleton (shield and blade); its attack lands on frame 6 of 8.
sets.append(('URN_KIT', glazed('husk', foe_full(strip(MC + 'Skeleton/Walk.png', 150), strip(MC + 'Skeleton/Attack.png', 150), 6, idle=strip(MC + 'Skeleton/Idle.png', 150), hit=strip(MC + 'Skeleton/Take Hit.png', 150)), cg(12))))
# Crock: Mushroom (Ground Pound is its cast); the slam lands on frame 6 of 8.
sets.append(('CROCK_KIT', glazed('cinderBrute', foe_full(strip(MC + 'Mushroom/Run.png', 150), strip(MC + 'Mushroom/Attack.png', 150), 6, idle=strip(MC + 'Mushroom/Idle.png', 150), hit=strip(MC + 'Mushroom/Take Hit.png', 150)), cg(13, 3))))
# Spout: Fire Worm (it lobs fire); the spit leaves on frame 10 of 16.
sets.append(('SPOUT_KIT', glazed('emberSpitter', foe_full(strip(FW + 'Walk.png', 90), strip(FW + 'Attack.png', 90), 10, idle=strip(FW + 'Idle.png', 90), hit=strip(FW + 'Get Hit.png', 90)), cg(14))))
# Censer: Flying Eye (it hovers, so its flight is its walk and its idle).
sets.append(('CENSER_KIT', glazed('acolyte', foe_full(strip(MC + 'Flying eye/Flight.png', 150), strip(MC + 'Flying eye/Attack.png', 150), 6, idle=strip(MC + 'Flying eye/Flight.png', 150), hit=strip(MC + 'Flying eye/Take Hit.png', 150)), cg(15, 1))))
# Sherds: Bat (MCF 2).
sets.append(('SHERD_KIT', glazed('ashling', foe_full(strip(M2 + 'Bat/fly.png', 87), strip(M2 + 'Bat/attack.png', 87), 8, idle=strip(M2 + 'Bat/fly.png', 87), hit=strip(M2 + 'Bat/hurt.png', 87)), cg(16, 1))))

ts = ['// Generated by tools/kit/kitkiln.py, do not edit. Free sprites by LuizMelo, Atari Boy, CraftPix, Peter Zhang (docs/art/credits.md),',
      '// in the glaze palette (tools/kit/glaze.py). Two chars a pixel (palette index in KIT_CH), "~" + two chars = a run of transparent pixels.',
      "import type { KitSet } from './kit';"]
sheet = []
for var, (name, W, H, pal, out) in sets:
    ts.append('export const %s: KitSet = %s;' % (var, json.dumps({'w': W, 'h': H, 'pal': pal, 'frames': {k: v[0] for k, v in out.items()}})))
    sheet.append((var, out)); print(var, W, H, len(pal), len(out))
open(sys.argv[2], 'w').write('\n'.join(ts) + '\n')
# contact sheet: every frame of every set, 2x, on a mid clay floor
S = 2; rows = [[c for _, (_, c) in out.items()] for _, out in sheet]
Wc = max(sum(c.width * S + 6 for c in r) for r in rows) + 10; Hc = sum(max(c.height for c in r) * S + 10 for r in rows) + 10
cv = Image.new('RGB', (Wc, Hc), (74, 60, 50)); y = 10
for r in rows:
    x = 10
    for c in r:
        c2 = c.resize((c.width * S, c.height * S), Image.NEAREST); cv.paste(c2, (x, y), c2); x += c2.width + 6
    y += max(c.height for c in r) * S + 10
cv.save(sys.argv[3])
